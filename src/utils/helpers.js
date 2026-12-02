const DHAKA_TZ = 'Asia/Dhaka';

class HttpError extends Error {
  constructor(statusCode, message, code = 'APP_ERROR', details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/** Passes errors from async route handlers to the error middleware. */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

const PHONE_RE = /^01[3-9]\d{8}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const TXN_RE = /^[A-Z0-9]{8,20}$/;
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

const isObjectId = (v) => typeof v === 'string' && OBJECT_ID_RE.test(v);

/** Escape a user string so it can be used safely inside a RegExp. */
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function todayInDhaka(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: DHAKA_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function nowTimeInDhaka(now = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: DHAKA_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
}

/** True for a real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
function isValidDate(date) {
  if (typeof date !== 'string' || !DATE_RE.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 01712345678 → 017****5678 */
const maskPhone = (phone) => (phone && phone.length >= 7 ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone);

module.exports = {
  HttpError,
  asyncHandler,
  PHONE_RE,
  DATE_RE,
  TIME_RE,
  TXN_RE,
  isObjectId,
  escapeRegex,
  todayInDhaka,
  nowTimeInDhaka,
  isValidDate,
  addDays,
  maskPhone,
};
