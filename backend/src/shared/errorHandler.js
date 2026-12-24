const { AppError } = require('./errors');

/** Turns body-parser errors (bad JSON, body too large) into the API's own error shape. */
function normalise(error) {
  if (error instanceof AppError) return error;
  if (error.type === 'entity.parse.failed') {
    return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (error.type === 'entity.too.large') {
    return new AppError(413, 'BODY_TOO_LARGE', 'The request body is too large.');
  }
  return null;
}

// Express recognises error handlers by their four arguments, so `next` has to stay.
// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  const known = normalise(error);
  if (!known) console.error(error);

  const { status, code, message, details } =
    known || new AppError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
  res.status(status).json({ error: { code, message, ...(details && { details }) } });
}

module.exports = { errorHandler };
