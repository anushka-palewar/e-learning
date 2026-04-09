const jwt = require('jsonwebtoken');
const { client } = require('../config/cassandra');

const authenticate = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader?.startsWith('Bearer '))
    return res.status(401).json({ error: 'No token provided' });

  const token = authHeader.split(' ')[1];
  try {
    const jwtSecret = process.env.JWT_SECRET || 'dev_secret_change_me';
    if (!process.env.JWT_SECRET) {
      console.warn('[Auth] Warning: JWT_SECRET not set. Using development fallback secret.');
    }
    const decoded = jwt.verify(token, jwtSecret);
    // Fetch fresh user data (role may have changed)
    const result = await client.execute(
      'SELECT user_id, email, "user_role", username, full_name FROM users_by_id WHERE user_id = ?',
      [decoded.user_id],
      { prepare: true }
    );
    if (!result.rows.length) return res.status(401).json({ error: 'User not found' });
    req.user = { ...result.rows[0], role: result.rows[0].user_role };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role))
    return res.status(403).json({ error: 'Access denied' });
  next();
};

module.exports = { authenticate, authorize };
