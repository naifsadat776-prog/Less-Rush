const bcrypt = require('bcryptjs');
const express = require('express');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const OwnerUser = require('../models/OwnerUser');
const PaymentTransaction = require('../models/PaymentTransaction');
const Restaurant = require('../models/Restaurant');
const { requireOwner, signOwnerToken } = require('../middleware/auth');
const { sortLines, paymentDto } = require('../services/bookingService');
const { HttpError, asyncHandler, escapeRegex, isObjectId, isValidDate, todayInDhaka } = require('../utils/helpers');

const router = express.Router();

/** PENDING_PAYMENT bookings are never shown to owners. */
const VISIBLE_STATUSES = ['CONFIRMED', 'ARRIVED', 'COMPLETED', 'CANCELLED'];
const SETTABLE_STATUSES = ['ARRIVED', 'COMPLETED', 'CANCELLED'];
const ALLOWED_TRANSITIONS = {
  PENDING_PAYMENT: [],
  CONFIRMED: ['ARRIVED', 'CANCELLED'],
  ARRIVED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const visibleFilter = (restaurantId) => ({
  restaurant: new mongoose.Types.ObjectId(restaurantId),
  tokenCode: { $type: 'string' },
  status: { $in: VISIBLE_STATUSES },
});

function toOwnerBookingDto(b, payment) {
  const advancePaid = payment ? payment.receivedAmount || 0 : 0;
  return {
    id: String(b._id),
    tokenCode: b.tokenCode,
    customerName: b.customerName,
    customerPhone: b.customerPhone,
    bookingDate: b.bookingDate,
    arrivalTime: b.arrivalTime,
    guestsCount: b.guestsCount,
    status: b.status,
    totalBill: b.totalBill,
    advanceRequired: b.advanceRequired,
    advancePaid,
    remainingDue: Math.max(b.totalBill - advancePaid, 0),
    payment: paymentDto(payment),
    items: sortLines(b.items),
    createdAt: b.createdAt.toISOString(),
    allowedNextStatuses: ALLOWED_TRANSITIONS[b.status] || [],
  };
}

/* ------------------------------- login ------------------------------- */

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Too many login attempts. Please wait a few minutes.', code: 'RATE_LIMITED' } },
});

// Keeps response time similar whether or not the username exists.
const DUMMY_HASH = bcrypt.hashSync('less-rush-dummy-password', 10);

// POST /api/v1/owner/login
router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (username.length < 3 || password.length < 6 || password.length > 128) {
      throw new HttpError(400, 'Please enter your username and password.', 'VALIDATION_ERROR');
    }

    const owner = await OwnerUser.findOne({ username }).populate('restaurant', 'name').lean();
    const ok = await bcrypt.compare(password, owner ? owner.passwordHash : DUMMY_HASH);
    if (!owner || !ok || !owner.restaurant) throw new HttpError(401, 'Incorrect username or password.', 'INVALID_CREDENTIALS');

    const restaurantId = String(owner.restaurant._id);
    res.json({
      token: signOwnerToken(String(owner._id), restaurantId),
      owner: { id: String(owner._id), username: owner.username },
      restaurant: { id: restaurantId, name: owner.restaurant.name },
    });
  }),
);

/* -------------------- everything below is protected -------------------- */

router.use(requireOwner);

// GET /api/v1/owner/dashboard/summary
router.get(
  '/dashboard/summary',
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.owner;
    const restaurant = await Restaurant.findById(restaurantId).select('name advancePercentage').lean();
    if (!restaurant) throw new HttpError(404, 'Restaurant not found.', 'RESTAURANT_NOT_FOUND');

    const base = visibleFilter(restaurantId);
    const [grouped, todayTokens, advanceAgg] = await Promise.all([
      Booking.aggregate([
        { $match: base },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            bill: { $sum: { $cond: [{ $ne: ['$status', 'CANCELLED'] }, '$totalBill', 0] } },
          },
        },
      ]),
      Booking.countDocuments({ ...base, bookingDate: todayInDhaka() }),
      PaymentTransaction.aggregate([
        { $match: { restaurant: base.restaurant, verificationStatus: 'VERIFIED' } },
        { $group: { _id: null, total: { $sum: '$receivedAmount' } } },
      ]),
    ]);

    const byStatus = { CONFIRMED: 0, ARRIVED: 0, COMPLETED: 0, CANCELLED: 0 };
    let totalTokens = 0;
    let totalPreOrderValue = 0;
    for (const g of grouped) {
      byStatus[g._id] = g.count;
      totalTokens += g.count;
      totalPreOrderValue += g.bill;
    }

    res.json({
      summary: {
        restaurant: { id: restaurantId, name: restaurant.name, advancePercentage: restaurant.advancePercentage },
        totalTokens,
        todayTokens,
        byStatus,
        totalAdvanceCollected: advanceAgg[0] ? advanceAgg[0].total : 0,
        totalPreOrderValue,
      },
    });
  }),
);

// GET /api/v1/owner/bookings?status=&date=&search=
router.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const filter = visibleFilter(req.owner.restaurantId);
    const { status, date, search } = req.query;

    if (status) {
      if (!VISIBLE_STATUSES.includes(status)) throw new HttpError(400, 'Invalid status filter.', 'VALIDATION_ERROR');
      filter.status = status;
    }
    if (date) {
      if (!isValidDate(date)) throw new HttpError(400, 'date must be YYYY-MM-DD.', 'VALIDATION_ERROR');
      filter.bookingDate = date;
    }
    if (typeof search === 'string' && search.trim()) {
      const re = { $regex: escapeRegex(search.trim().slice(0, 50)), $options: 'i' };
      filter.$or = [{ tokenCode: re }, { customerName: re }, { customerPhone: re }];
    }

    const bookings = await Booking.find(filter).sort({ bookingDate: 1, arrivalTime: 1, createdAt: 1 }).limit(500).lean();
    const payments = await PaymentTransaction.find({
      booking: { $in: bookings.map((b) => b._id) },
      verificationStatus: 'VERIFIED',
    }).lean();
    const paymentMap = new Map(payments.map((p) => [String(p.booking), p]));

    res.json({ bookings: bookings.map((b) => toOwnerBookingDto(b, paymentMap.get(String(b._id)))) });
  }),
);

// PATCH /api/v1/owner/bookings/:id/status   body: { status: ARRIVED | COMPLETED | CANCELLED }
router.patch(
  '/bookings/:id/status',
  asyncHandler(async (req, res) => {
    const nextStatus = req.body?.status;
    if (!SETTABLE_STATUSES.includes(nextStatus)) {
      throw new HttpError(400, 'status must be ARRIVED, COMPLETED or CANCELLED.', 'VALIDATION_ERROR');
    }
    if (!isObjectId(req.params.id)) throw new HttpError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');

    // Scoped lookup: another restaurant's booking looks exactly like "not found".
    const scope = { _id: req.params.id, ...visibleFilter(req.owner.restaurantId) };
    const booking = await Booking.findOne(scope).lean();
    if (!booking || String(booking.restaurant) !== req.owner.restaurantId) {
      throw new HttpError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');
    }

    if (!ALLOWED_TRANSITIONS[booking.status].includes(nextStatus)) {
      throw new HttpError(400, `Cannot change status from ${booking.status} to ${nextStatus}.`, 'INVALID_STATUS_TRANSITION');
    }

    const updated = await Booking.findOneAndUpdate(
      { ...scope, status: booking.status },
      { $set: { status: nextStatus } },
      { new: true },
    ).lean();
    if (!updated) throw new HttpError(409, 'Booking was updated by someone else. Please refresh.', 'CONCURRENT_UPDATE');

    const payment = await PaymentTransaction.findOne({ booking: updated._id, verificationStatus: 'VERIFIED' }).lean();
    res.json({ booking: toOwnerBookingDto(updated, payment) });
  }),
);

module.exports = router;
