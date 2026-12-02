const mongoose = require('mongoose');
const { HttpError } = require('../utils/helpers');

function notFoundHandler(req, res) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.originalUrl}`, code: 'NOT_FOUND' } });
}


function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({ error: { message: err.message, code: err.code, details: err.details } });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const first = Object.values(err.errors)[0];
    return res.status(400).json({ error: { message: first ? first.message : 'Invalid input.', code: 'VALIDATION_ERROR' } });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(404).json({ error: { message: 'Record not found.', code: 'NOT_FOUND' } });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ error: { message: 'A record with the same unique value already exists. Please retry.', code: 'CONFLICT' } });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: { message: 'Malformed JSON body.', code: 'BAD_JSON' } });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ error: { message: 'Something went wrong. Please try again.', code: 'INTERNAL_ERROR' } });
}

module.exports = { notFoundHandler, errorHandler };
