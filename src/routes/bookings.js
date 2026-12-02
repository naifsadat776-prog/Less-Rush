const express = require('express');
const rateLimit = require('express-rate-limit');
const { createBooking, getBookingById, getTokenPass } = require('../services/bookingService');
const { verifyPayment } = require('../services/paymentService');
const { asyncHandler } = require('../utils/helpers');

const bookingsRouter = express.Router();
const tokensRouter = express.Router();

const limiter = (limit, message) =>
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { message, code: 'RATE_LIMITED' } },
  });

// POST /api/v1/bookings
bookingsRouter.post(
  '/',
  limiter(30, 'Too many booking attempts. Please wait a few minutes.'),
  asyncHandler(async (req, res) => {
    res.status(201).json({ booking: await createBooking(req.body) });
  }),
);

// GET /api/v1/bookings/:bookingId  (used by the payment page)
bookingsRouter.get(
  '/:bookingId',
  asyncHandler(async (req, res) => {
    res.json({ booking: await getBookingById(req.params.bookingId) });
  }),
);

// POST /api/v1/bookings/:bookingId/verify-payment
bookingsRouter.post(
  '/:bookingId/verify-payment',
  limiter(15, 'Too many verification attempts. Please wait a few minutes and try again.'),
  asyncHandler(async (req, res) => {
    const tokenCode = await verifyPayment(req.params.bookingId, req.body);
    res.json({ message: 'Payment verified. Your booking is confirmed!', tokenPass: await getTokenPass(tokenCode) });
  }),
);

// GET /api/v1/tokens/:tokenCode
tokensRouter.get(
  '/:tokenCode',
  asyncHandler(async (req, res) => {
    res.json({ tokenPass: await getTokenPass(req.params.tokenCode) });
  }),
);

module.exports = { bookingsRouter, tokensRouter };
