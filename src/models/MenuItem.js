const { Schema, model } = require('mongoose');

const menuItemSchema = new Schema({
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  // Price in whole Taka (integer) — exact money math, no floating-point errors
  price: { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: 'price must be a whole number of Taka' } },
  isAvailable: { type: Boolean, default: true },
});

module.exports = model('MenuItem', menuItemSchema);
