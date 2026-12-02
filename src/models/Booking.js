const { Schema, model } = require('mongoose');

const BOOKING_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED', 'ARRIVED', 'COMPLETED', 'CANCELLED'];

// Pre-ordered items are embedded in the booking (one read gets the whole order).
const bookingItemSchema = new Schema(
  {
    menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    itemNameSnapshot: { type: String, required: true },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true },
  },
  { _id: true },
);

const bookingSchema = new Schema(
  {
    // Set ONLY after a verified advance payment (field is absent before that)
    tokenCode: { type: String },
    restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    // "YYYY-MM-DD" (Asia/Dhaka calendar date)
    bookingDate: { type: String, required: true },
    // "HH:mm"
    arrivalTime: { type: String, required: true },
    guestsCount: { type: Number, required: true, min: 1 },
    items: { type: [bookingItemSchema], default: [] },
    totalBill: { type: Number, required: true },
    advanceRequired: { type: Number, required: true },
    status: { type: String, enum: BOOKING_STATUSES, default: 'PENDING_PAYMENT' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Unique only among bookings that actually HAVE a token.
bookingSchema.index({ tokenCode: 1 }, { unique: true, partialFilterExpression: { tokenCode: { $type: 'string' } } });
bookingSchema.index({ restaurant: 1, status: 1 });
bookingSchema.index({ restaurant: 1, bookingDate: 1 });

module.exports = model('Booking', bookingSchema);
module.exports.BOOKING_STATUSES = BOOKING_STATUSES;
