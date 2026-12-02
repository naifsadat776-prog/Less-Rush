const Booking = require('../models/Booking');
const MenuItem = require('../models/MenuItem');
const PaymentTransaction = require('../models/PaymentTransaction');
const Restaurant = require('../models/Restaurant');
const {
  HttpError,
  PHONE_RE,
  TIME_RE,
  isObjectId,
  isValidDate,
  addDays,
  todayInDhaka,
  nowTimeInDhaka,
  maskPhone,
} = require('../utils/helpers');

const MAX_DAYS_AHEAD = 60;

/** Validates and normalises the POST /bookings body. Throws HttpError(400) on bad input. */
function validateCreateBooking(body) {
  const b = body || {};
  const bad = (msg) => new HttpError(400, msg, 'VALIDATION_ERROR');

  if (!isObjectId(b.restaurantId)) throw bad('Invalid restaurant.');
  const customerName = typeof b.customerName === 'string' ? b.customerName.trim() : '';
  if (customerName.length < 2 || customerName.length > 80) throw bad('Please enter your name (2–80 characters).');
  const customerPhone = typeof b.customerPhone === 'string' ? b.customerPhone.trim() : '';
  if (!PHONE_RE.test(customerPhone)) throw bad('Enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX).');
  if (!isValidDate(b.bookingDate)) throw bad('Invalid booking date.');
  if (typeof b.arrivalTime !== 'string' || !TIME_RE.test(b.arrivalTime)) throw bad('Please select an arrival time slot.');
  if (!Number.isInteger(b.guestsCount) || b.guestsCount < 1 || b.guestsCount > 50) throw bad('Guests must be between 1 and 50.');
  if (!Array.isArray(b.items) || b.items.length === 0) throw bad('Please pre-order at least one item.');
  if (b.items.length > 50) throw bad('Too many items.');

  // Merge duplicate lines for the same menu item.
  const quantities = new Map();
  for (const line of b.items) {
    if (!line || !isObjectId(line.menuItemId)) throw bad('Invalid menu item.');
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) throw bad('Item quantity must be between 1 and 50.');
    quantities.set(line.menuItemId, (quantities.get(line.menuItemId) || 0) + line.quantity);
  }
  for (const q of quantities.values()) if (q > 50) throw bad('Item quantity must be between 1 and 50.');

  return {
    restaurantId: b.restaurantId,
    customerName,
    customerPhone,
    bookingDate: b.bookingDate,
    arrivalTime: b.arrivalTime,
    guestsCount: b.guestsCount,
    quantities,
  };
}

function validateDateAndSlot(bookingDate, arrivalTime, timeSlots) {
  const today = todayInDhaka();
  if (bookingDate < today) throw new HttpError(400, 'Booking date cannot be in the past.', 'INVALID_DATE');
  if (bookingDate > addDays(today, MAX_DAYS_AHEAD)) {
    throw new HttpError(400, `Bookings can be made up to ${MAX_DAYS_AHEAD} days in advance.`, 'INVALID_DATE');
  }
  if (!timeSlots.includes(arrivalTime)) {
    throw new HttpError(400, 'Selected time slot is not offered by this restaurant.', 'INVALID_SLOT');
  }
  if (bookingDate === today && arrivalTime <= nowTimeInDhaka()) {
    throw new HttpError(400, 'That time slot has already passed today. Please choose a later slot.', 'INVALID_SLOT');
  }
}

/**
 * Creates a PENDING_PAYMENT booking. Bill and advance are calculated ONLY from
 * database menu prices — amounts sent by the browser are never trusted.
 */
async function createBooking(body) {
  const input = validateCreateBooking(body);

  const restaurant = await Restaurant.findOne({ _id: input.restaurantId, isActive: true }).lean();
  if (!restaurant) throw new HttpError(404, 'Restaurant not found.', 'RESTAURANT_NOT_FOUND');

  validateDateAndSlot(input.bookingDate, input.arrivalTime, restaurant.timeSlots);

  const menuItems = await MenuItem.find({
    _id: { $in: [...input.quantities.keys()] },
    restaurant: restaurant._id,
    isAvailable: true,
  }).lean();
  if (menuItems.length !== input.quantities.size) {
    throw new HttpError(400, 'One or more selected items are unavailable. Please refresh the menu.', 'INVALID_ITEMS');
  }

  const items = menuItems.map((m) => {
    const quantity = input.quantities.get(String(m._id));
    return { menuItem: m._id, itemNameSnapshot: m.name, unitPrice: m.price, quantity, subtotal: m.price * quantity };
  });
  const totalBill = items.reduce((sum, i) => sum + i.subtotal, 0);
  // Advance rounded UP to the nearest whole Taka.
  const advanceRequired = Math.ceil((totalBill * restaurant.advancePercentage) / 100);

  const booking = await Booking.create({
    restaurant: restaurant._id,
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    bookingDate: input.bookingDate,
    arrivalTime: input.arrivalTime,
    guestsCount: input.guestsCount,
    items,
    totalBill,
    advanceRequired,
    status: 'PENDING_PAYMENT',
  });

  return getBookingById(String(booking._id));
}

const toLine = (i) => ({
  menuItemId: String(i.menuItem),
  name: i.itemNameSnapshot,
  unitPrice: i.unitPrice,
  quantity: i.quantity,
  subtotal: i.subtotal,
});

const sortLines = (items) => [...items].sort((a, b) => a.itemNameSnapshot.localeCompare(b.itemNameSnapshot)).map(toLine);

const paymentDto = (p) =>
  p ? { provider: p.provider, transactionId: p.transactionId, verifiedAt: p.verifiedAt ? p.verifiedAt.toISOString() : null } : null;

async function getBookingById(bookingId) {
  if (!isObjectId(bookingId)) throw new HttpError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');
  const b = await Booking.findById(bookingId).populate('restaurant').lean();
  if (!b || !b.restaurant) throw new HttpError(404, 'Booking not found.', 'BOOKING_NOT_FOUND');

  return {
    id: String(b._id),
    status: b.status,
    tokenCode: b.tokenCode || null,
    restaurant: {
      id: String(b.restaurant._id),
      name: b.restaurant.name,
      bkashNumber: b.restaurant.bkashNumber,
      nagadNumber: b.restaurant.nagadNumber,
      advancePercentage: b.restaurant.advancePercentage,
    },
    customerName: b.customerName,
    customerPhone: maskPhone(b.customerPhone),
    bookingDate: b.bookingDate,
    arrivalTime: b.arrivalTime,
    guestsCount: b.guestsCount,
    items: sortLines(b.items),
    totalBill: b.totalBill,
    advanceRequired: b.advanceRequired,
    createdAt: b.createdAt.toISOString(),
  };
}

async function getTokenPass(tokenCode) {
  const code = String(tokenCode || '').trim().toUpperCase();
  if (!/^TKN-\d{4,6}$/.test(code)) throw new HttpError(404, 'Token not found.', 'TOKEN_NOT_FOUND');

  const b = await Booking.findOne({ tokenCode: code }).populate('restaurant').lean();
  if (!b || !b.restaurant) throw new HttpError(404, 'Token not found.', 'TOKEN_NOT_FOUND');

  const payment = await PaymentTransaction.findOne({ booking: b._id, verificationStatus: 'VERIFIED' }).lean();
  const advancePaid = payment ? payment.receivedAmount || 0 : 0;

  return {
    tokenCode: b.tokenCode,
    status: b.status,
    restaurant: { name: b.restaurant.name, address: b.restaurant.address, phone: b.restaurant.phone },
    customerName: b.customerName,
    customerPhone: maskPhone(b.customerPhone),
    bookingDate: b.bookingDate,
    arrivalTime: b.arrivalTime,
    guestsCount: b.guestsCount,
    items: sortLines(b.items),
    totalBill: b.totalBill,
    advanceRequired: b.advanceRequired,
    advancePaid,
    remainingDue: Math.max(b.totalBill - advancePaid, 0),
    payment: paymentDto(payment),
  };
}

module.exports = { createBooking, getBookingById, getTokenPass, sortLines, paymentDto };
