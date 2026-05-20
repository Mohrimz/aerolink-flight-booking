const jwt = require('jsonwebtoken');
const User = require('../models/user');

class AuthService {
  login(credentials) {
    if (!credentials.username || !credentials.password) {
      throw new Error('Missing username or password');
    }
    
    const user = new User(1, credentials.username, credentials.email || '');
    const token = jwt.sign(
      { userId: user.id, username: user.username },
      process.env.JWT_SECRET || 'secret-key',
      { expiresIn: '24h' }
    );
    return token;
  }

  verifyToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret-key');
      return decoded;
    } catch (err) {
      throw new Error('Invalid token');
    }
  }
}

module.exports = new AuthService();
