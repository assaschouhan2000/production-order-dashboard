/** An error the client is meant to see, with the HTTP status it maps to. */
class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

class ValidationError extends AppError {
  /** @param {Record<string, string>} details message per field */
  constructor(details) {
    super(400, 'VALIDATION_ERROR', 'Some fields need attention.', details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Please sign in.') {
    super(401, 'UNAUTHORIZED', message);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super(404, 'NOT_FOUND', message);
  }
}

class ConflictError extends AppError {
  constructor(message) {
    super(409, 'CONFLICT', message);
  }
}

module.exports = { AppError, ValidationError, UnauthorizedError, NotFoundError, ConflictError };
