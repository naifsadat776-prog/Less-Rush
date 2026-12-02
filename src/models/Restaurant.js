const { Schema, model } = require('mongoose');

const restaurantSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    address: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    // Advance payment percentage of the total bill (30–40)
    advancePercentage: { type: Number, required: true, min: 30, max: 40 },
    bkashNumber: { type: String, required: true, trim: true },
    nagadNumber: { type: String, required: true, trim: true },
    // Arrival slots in 24h "HH:mm" format, e.g. ["12:30", "19:00"]
    timeSlots: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

module.exports = model('Restaurant', restaurantSchema);
