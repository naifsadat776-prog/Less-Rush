const { Schema, model } = require('mongoose');

const paymentTransactionSchema = new Schema({
  booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
  // Stored for fast owner-scoped totals
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  provider: { type: String, enum: ['BKASH', 'NAGAD'], required: true },
  transactionId: { type: String, required: true, unique: true },
  expectedAmount: { type: Number, required: true },
  receivedAmount: { type: Number, default: null },
  verificationStatus: { type: String, enum: ['VERIFIED', 'INVALID_OR_UNPAID'], required: true },
  verifiedAt: { type: Date, default: null },
});

module.exports = model('PaymentTransaction', paymentTransactionSchema);
