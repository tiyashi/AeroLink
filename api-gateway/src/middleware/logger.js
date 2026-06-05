const morgan = require('morgan');

// Structured JSON request logger for CloudWatch compatibility
morgan.token('user-id', (req) => req.headers['x-user-id'] || 'anonymous');
morgan.token('user-role', (req) => req.headers['x-user-role'] || 'none');

const requestLogger = morgan((tokens, req, res) => {
  return JSON.stringify({
    level: 'info',
    type: 'request',
    method: tokens.method(req, res),
    path: tokens.url(req, res),
    status: parseInt(tokens.status(req, res)),
    responseTimeMs: parseFloat(tokens['response-time'](req, res)),
    userId: tokens['user-id'](req, res),
    userRole: tokens['user-role'](req, res),
    timestamp: new Date().toISOString()
  });
});

module.exports = { requestLogger };
