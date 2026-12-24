const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const { UnauthorizedError, ValidationError } = require('../shared/errors');

const ALGORITHM = 'HS256';

/** Compares two strings in constant time, whatever their lengths. */
function safeEqual(a, b) {
  const digest = (text) => crypto.createHash('sha256').update(text).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

function createAuthRouter({ manager, jwtSecret, jwtExpiresIn }) {
  const router = express.Router();

  const limitFailedLogins = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts. Try again in 15 minutes.' },
    },
  });

  router.post('/login', limitFailedLogins, (req, res) => {
    const { username, password } = req.body ?? {};
    const errors = {};
    if (typeof username !== 'string' || !username) errors.username = 'Enter your username.';
    if (typeof password !== 'string' || !password) errors.password = 'Enter your password.';
    if (Object.keys(errors).length > 0) throw new ValidationError(errors);

    // Check both every time, so the response doesn't reveal which one was wrong.
    const usernameMatches = safeEqual(username, manager.username);
    const passwordMatches = safeEqual(password, manager.password);
    if (!usernameMatches || !passwordMatches) {
      throw new UnauthorizedError('Wrong username or password.');
    }

    const token = jwt.sign({ role: 'manager' }, jwtSecret, {
      subject: username,
      expiresIn: jwtExpiresIn,
      algorithm: ALGORITHM,
    });
    res.json({ data: { token, username } });
  });

  return router;
}

function requireAuth(jwtSecret) {
  return (req, res, next) => {
    const [scheme, token] = (req.get('authorization') ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedError();
    try {
      req.user = jwt.verify(token, jwtSecret, { algorithms: [ALGORITHM] });
    } catch {
      throw new UnauthorizedError('Your session has ended. Please sign in again.');
    }
    next();
  };
}

module.exports = { createAuthRouter, requireAuth };
