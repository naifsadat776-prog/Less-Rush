const { randomInt } = require('node:crypto');

/**
 * Returns a human-readable token candidate such as `TKN-8492`.
 * The first attempts use 4 digits; later attempts widen to 6 digits.
 * Uniqueness is guaranteed by the partial unique index on Booking.tokenCode —
 * the caller retries with a new candidate on a duplicate-key error.
 */
function tokenCandidate(attempt = 0) {
  const digits = attempt < 15 ? 4 : 6;
  return `TKN-${randomInt(10 ** (digits - 1), 10 ** digits)}`;
}

const MAX_TOKEN_ATTEMPTS = 25;

module.exports = { tokenCandidate, MAX_TOKEN_ATTEMPTS };
