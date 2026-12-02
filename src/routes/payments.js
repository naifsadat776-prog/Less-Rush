const { timingSafeEqual } = require('node:crypto');
const express = require('express');
const env = require('../config/env');
const { recordIncomingPayment } = require('../services/paymentService');
const { HttpError, asyncHandler } = require('../utils/helpers');

const router = express.Router();

function secretMatches(provided) {
  if (typeof provided !== 'string') return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(env.GATEWAY_WEBHOOK_SECRET);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * POST /api/v1/payments/webhook/:provider   (provider = bkash | nagad)
 * Entry point for live incoming-payment notifications from bKash / Nagad
 * (directly, or via a relay that verifies the provider's own signature).
 * Header:  x-webhook-secret: <GATEWAY_WEBHOOK_SECRET>
 * Body:    { "transactionId": "...", "amount": 500, "senderPhone": "017...", "receivedAt": "ISO date (optional)" }
 */
router.post(
  '/webhook/:provider',
  asyncHandler(async (req, res) => {
    if (!secretMatches(req.header('x-webhook-secret'))) {
      throw new HttpError(401, 'Invalid webhook secret.', 'INVALID_WEBHOOK_SECRET');
    }
    const log = await recordIncomingPayment(req.params.provider, req.body);
    res.status(202).json({ received: true, id: String(log._id) });
  }),
);

module.exports = router;
