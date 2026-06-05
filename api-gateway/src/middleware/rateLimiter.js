const rateLimit = require('express-rate-limit');

const isTest = process.env.NODE_ENV === 'test';

// General rate limiter — all routes
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isTest ? 50000 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again after 15 minutes' }
});

// Stricter limiter for auth routes — prevents brute force
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, please try again after 15 minutes' }
});

// Stricter limiter for payment routes
const paymentLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: isTest ? 5000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many payment requests, please slow down' }
});

module.exports = { generalLimiter, authLimiter, paymentLimiter };
