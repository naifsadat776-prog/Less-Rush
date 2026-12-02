const express = require('express');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const { HttpError, asyncHandler, escapeRegex, isObjectId } = require('../utils/helpers');

const router = express.Router();

// GET /api/v1/restaurants?search=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const filter = { isActive: true };
    if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

    const restaurants = await Restaurant.find(filter).sort({ name: 1 }).limit(50).lean();
    const counts = await MenuItem.aggregate([
      { $match: { restaurant: { $in: restaurants.map((r) => r._id) }, isAvailable: true } },
      { $group: { _id: '$restaurant', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

    res.json({
      restaurants: restaurants.map((r) => ({
        id: String(r._id),
        name: r.name,
        address: r.address,
        advancePercentage: r.advancePercentage,
        timeSlots: r.timeSlots,
        menuItemCount: countMap.get(String(r._id)) || 0,
      })),
    });
  }),
);

// GET /api/v1/restaurants/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isObjectId(req.params.id)) throw new HttpError(404, 'Restaurant not found.', 'RESTAURANT_NOT_FOUND');
    const r = await Restaurant.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!r) throw new HttpError(404, 'Restaurant not found.', 'RESTAURANT_NOT_FOUND');

    const menuItems = await MenuItem.find({ restaurant: r._id, isAvailable: true }).sort({ category: 1, name: 1 }).lean();

    res.json({
      restaurant: {
        id: String(r._id),
        name: r.name,
        address: r.address,
        phone: r.phone,
        advancePercentage: r.advancePercentage,
        bkashNumber: r.bkashNumber,
        nagadNumber: r.nagadNumber,
        timeSlots: r.timeSlots,
        menuItems: menuItems.map((m) => ({
          id: String(m._id),
          name: m.name,
          category: m.category,
          price: m.price,
          isAvailable: m.isAvailable,
        })),
      },
    });
  }),
);

module.exports = router;
