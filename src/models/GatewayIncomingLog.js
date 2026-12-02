const { Schema, model } = require('mongoose');


const gatewayIncomingLogSchema = new Schema({
  provider: { type: String, enum: ['BKASH', 'NAGAD'], required: true },
  transactionId: { type: String, required: true, unique: true, uppercase: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  senderPhone: { type: String, required: true },
  isClaimed: { type: Boolean, default: false },
  claimedBy: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  receivedAt: { type: Date, default: Date.now },
});

module.exports = model('GatewayIncomingLog', gatewayIncomingLogSchema);
