const Booking = require('../models/Booking');
const GatewayIncomingLog = require('../models/GatewayIncomingLog');
const PaymentTransaction = require('../models/PaymentTransaction');
const { HttpError, TXN_RE, isObjectId } = require('../utils/helpers');
const { tokenCandidate, MAX_TOKEN_ATTEMPTS } = require('../utils/tokenGenerator');

const PROVIDERS = ['BKASH', 'NAGAD'];
const providerLabel = (p) => (p === 'BKASH' ? 'bKash' : 'Nagad');

/**
 * Where "did the money really arrive?" is answered.
 *
 * Default: looks in GatewayIncomingLog, which is filled by the seed script (testing)
 * and by POST /api/v1/payments/webhook/:provider (live bKash/Nagad notifications).
 * To use a pull-based provider API instead, replace this function: call the provider,
 * upsert the result into GatewayIncomingLog, and return that document.
 */
async function findIncomingPayment(provider, transactionId) {
  return GatewayIncomingLog.findOne({ provider, transactionId }).lean();
}

function validateVerifyBody(body) {
  const provider = typeof body?.provider === 'string' ? body.provider.toUpperCase() : '';
  if (!PROVIDERS.includes(provider)) throw new HttpError(400, 'Please choose bKash or Nagad.', 'VALIDATION_ERROR');
  const transactionId = typeof body?.transactionId === 'string' ? body.transactionId.replace(/\s/g, '').toUpperCase() : '';
  if (!TXN_RE.test(transactionId)) {
    throw new HttpError(400, 'Transaction ID must be 8–20 letters or digits, exactly as shown in your SMS.', 'VALIDATION_ERROR');
  }
  return { provider, transactionId };
}

/** Best-effort audit row for a failed attempt (never blocks the error response). */
async function recordFailedAttempt(booking, provider, transactionId, receivedAmount) {
  try {
    await PaymentTransaction.findOneAndUpdate(
      { booking: booking._id },
      {
        $set: {
          restaurant: booking.restaurant,
          provider,
          transactionId,
          expectedAmount: booking.advanceRequired,
          receivedAmount,
          verificationStatus: 'INVALID_OR_UNPAID',
          verifiedAt: null,
        },
      },
      { upsert: true },
    );
  } catch (err) {
    // 11000 = this TxnID is already stored on another booking; the audit row is optional.
    if (err.code !== 11000) console.error('Failed to record payment attempt:', err);
  }
}

/**
 * Verifies a customer's Transaction ID and confirms the booking.
 *
 *  1. Booking exists and is PENDING_PAYMENT.
 *  2. TxnID was not already VERIFIED for any booking.
 *  3. TxnID exists in the gateway log for the SELECTED provider.
 *  4. Amount received >= advanceRequired.
 *  5. The gateway record is claimed with ONE atomic update (isClaimed false → true),
 *     so the same money can never confirm two bookings, even with simultaneous requests.
 *  6. A unique TKN-XXXX token is set and the booking becomes CONFIRMED.
 *     If that fails, the claim is released so the customer can retry.
 *
 * Works on a plain (standalone) MongoDB — no replica set needed.
 * Returns the token code; throws HttpError(400) when payment is invalid/unpaid.
 */
async function verifyPayment(bookingId, body) {
  if (!isObjectId(bookingId)) throw new HttpError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');
  const { provider, transactionId } = validateVerifyBody(body);

  const booking = await Booking.findById(bookingId).lean();
  if (!booking) throw new HttpError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');
  if (booking.status !== 'PENDING_PAYMENT') {
    throw new HttpError(
      409,
      booking.tokenCode ? `This booking is already confirmed with token ${booking.tokenCode}.` : 'This booking can no longer be paid.',
      'BOOKING_NOT_PAYABLE',
      booking.tokenCode ? { tokenCode: booking.tokenCode } : undefined,
    );
  }

  const reject = async (message, receivedAmount = null) => {
    await recordFailedAttempt(booking, provider, transactionId, receivedAmount);
    throw new HttpError(400, message, 'PAYMENT_NOT_VERIFIED');
  };

  const alreadyVerified = await PaymentTransaction.exists({ transactionId, verificationStatus: 'VERIFIED' });
  if (alreadyVerified) return reject('This Transaction ID has already been used for another booking.');

  const incoming = await findIncomingPayment(provider, transactionId);
  if (!incoming) {
    return reject(
      `Payment not received or Transaction ID is invalid. We could not find a ${providerLabel(provider)} payment with this Transaction ID. Please check and try again.`,
    );
  }
  if (incoming.isClaimed) return reject('This Transaction ID has already been used.');
  if (incoming.amount < booking.advanceRequired) {
    return reject(`Insufficient payment: received ৳${incoming.amount} but the required advance is ৳${booking.advanceRequired}.`, incoming.amount);
  }

  // Atomic claim — only one request can flip isClaimed from false to true.
  const claimed = await GatewayIncomingLog.findOneAndUpdate(
    { _id: incoming._id, isClaimed: false, amount: { $gte: booking.advanceRequired } },
    { $set: { isClaimed: true, claimedBy: booking._id } },
    { new: true },
  ).lean();
  if (!claimed) return reject('This Transaction ID has already been used.');

  const releaseClaim = () =>
    GatewayIncomingLog.updateOne({ _id: incoming._id, claimedBy: booking._id }, { $set: { isClaimed: false, claimedBy: null } });

  // Confirm booking with a unique token (retry on the rare duplicate token).
  let confirmed = null;
  try {
    for (let attempt = 0; attempt < MAX_TOKEN_ATTEMPTS && !confirmed; attempt += 1) {
      try {
        confirmed = await Booking.findOneAndUpdate(
          { _id: booking._id, status: 'PENDING_PAYMENT' },
          { $set: { status: 'CONFIRMED', tokenCode: tokenCandidate(attempt) } },
          { new: true },
        ).lean();
        if (!confirmed) break; // booking changed under us (e.g. paid by a parallel request)
      } catch (err) {
        if (err.code !== 11000) throw err; // 11000 = token already exists → try another
      }
    }
  } catch (err) {
    await releaseClaim();
    throw err;
  }

  if (!confirmed) {
    await releaseClaim();
    const fresh = await Booking.findById(booking._id).select('tokenCode').lean();
    if (fresh && fresh.tokenCode) {
      throw new HttpError(409, `This booking is already confirmed with token ${fresh.tokenCode}.`, 'BOOKING_NOT_PAYABLE', {
        tokenCode: fresh.tokenCode,
      });
    }
    throw new HttpError(503, 'Could not generate a booking token right now. Please try again.', 'TOKEN_GENERATION_FAILED');
  }

  // Store the verified payment (remove stale failed attempts of other bookings using this TxnID first).
  await PaymentTransaction.deleteMany({ transactionId, booking: { $ne: booking._id } });
  await PaymentTransaction.findOneAndUpdate(
    { booking: booking._id },
    {
      $set: {
        restaurant: booking.restaurant,
        provider,
        transactionId,
        expectedAmount: booking.advanceRequired,
        receivedAmount: incoming.amount,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date(),
      },
    },
    { upsert: true },
  );

  return confirmed.tokenCode;
}

/** Idempotently stores an incoming payment pushed by a bKash/Nagad webhook. */
async function recordIncomingPayment(providerParam, body) {
  const provider = String(providerParam || '').toUpperCase();
  if (!PROVIDERS.includes(provider)) throw new HttpError(400, 'Unknown provider.', 'VALIDATION_ERROR');
  const transactionId = typeof body?.transactionId === 'string' ? body.transactionId.trim().toUpperCase() : '';
  if (!TXN_RE.test(transactionId)) throw new HttpError(400, 'Invalid transactionId.', 'VALIDATION_ERROR');
  if (typeof body.amount !== 'number' || !(body.amount > 0) || body.amount > 10_000_000) {
    throw new HttpError(400, 'Invalid amount.', 'VALIDATION_ERROR');
  }
  const senderPhone = typeof body.senderPhone === 'string' ? body.senderPhone.trim() : '';
  if (senderPhone.length < 6 || senderPhone.length > 20) throw new HttpError(400, 'Invalid senderPhone.', 'VALIDATION_ERROR');
  const receivedAt = body.receivedAt ? new Date(body.receivedAt) : new Date();
  if (Number.isNaN(receivedAt.getTime())) throw new HttpError(400, 'Invalid receivedAt.', 'VALIDATION_ERROR');

  // $setOnInsert: never overwrite amount/claim state of an existing notification.
  return GatewayIncomingLog.findOneAndUpdate(
    { transactionId },
    {
      $setOnInsert: {
        provider,
        transactionId,
        // Whole Taka; paisa dropped so a payment is never rounded up.
        amount: Math.floor(body.amount),
        senderPhone,
        receivedAt,
        isClaimed: false,
      },
    },
    { upsert: true, new: true },
  ).lean();
}

module.exports = { verifyPayment, recordIncomingPayment };
