// auth-service/src/middleware/auth.js
// JWT verification + RBAC middleware

const { verifyAccessToken } = require('../utils/jwt');

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      error: 'Unauthorized', 
      message: 'Missing or malformed Authorization header. Use: Bearer <token>' 
    });
  }
  
  const token = authHeader.substring(7);
  
  try {
    const payload = verifyAccessToken(token);
    
    if (payload.type !== 'access') {
      return res.status(401).json({ error: 'Invalid token type' });
    }
    
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role
    };
    
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', message: 'Please refresh your access token' });
    }
    return res.status(401).json({ error: 'Invalid token', message: err.message });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    
    if (!allowedRoles.includes(req.user.role)) {
      console.log(`🚫 Access denied: ${req.user.email} (${req.user.role}) tried to access ${allowedRoles.join('/')} endpoint`);
      return res.status(403).json({ 
        error: 'Forbidden', 
        message: `Requires one of these roles: ${allowedRoles.join(', ')}` 
      });
    }
    
    next();
  };
}

module.exports = { requireAuth, requireRole };