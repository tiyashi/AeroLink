const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'aerolink-secret-key';

// Public routes that do not require a JWT token
// Note: req.path inside app.use('/api', ...) has the /api prefix stripped
const PUBLIC_ROUTES = [
  { method: 'POST', path: '/auth/login' },
  { method: 'POST', path: '/auth/register' },
  { method: 'POST', path: '/auth/refresh' },
  { method: 'GET',  path: '/flights/search' },
  { method: 'GET',  path: '/health' },
  { method: 'GET',  path: '/operations/departures' },
  { method: 'GET',  path: '/operations/arrivals' },
  { method: 'GET',  path: '/baggage/track' },
  { method: 'GET',  path: '/checkin/seats' },
];

function isPublicRoute(method, path) {
  return PUBLIC_ROUTES.some(route =>
    route.method === method && path.startsWith(route.path)
  );
}

function gatewayAuth(req, res, next) {
  if (isPublicRoute(req.method, req.path)) {
    return next();
  }

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required', path: req.path });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    // Forward user info to downstream services via headers
    req.headers['x-user-id'] = decoded.id;
    req.headers['x-user-role'] = decoded.role;
    req.headers['x-user-email'] = decoded.email;
    next();
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { gatewayAuth };
