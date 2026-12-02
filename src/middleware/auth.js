const jwt = require('jsonwebtoken');
const env = require('../config/env');
const OwnerUser = require('../models/OwnerUser');
const { HttpError, isObjectId } = require('../utils/helpers');

function signOwnerToken(ownerId, restaurantId) {
  return jwt.sign({ ownerId, restaurantId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN, algorithm: 'HS256' });
}


async function requireOwner(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Authentication required.', 'UNAUTHENTICATED');

    let payload;
    try {
      payload = jwt.verify(header.slice(7), env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
      throw new HttpError(401, 'Session expired or invalid. Please log in again.', 'INVALID_TOKEN');
    }
    if (!payload || !isObjectId(payload.ownerId) || !isObjectId(payload.restaurantId)) {
      throw new HttpError(401, 'Invalid session token.', 'INVALID_TOKEN');
    }

    const owner = await OwnerUser.findById(payload.ownerId).select('restaurant username').lean();
    if (!owner || String(owner.restaurant) !== payload.restaurantId) {
      throw new HttpError(401, 'Owner account no longer valid.', 'INVALID_TOKEN');
    }

    req.owner = { ownerId: String(owner._id), restaurantId: String(owner.restaurant), username: owner.username };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { signOwnerToken, requireOwner };
