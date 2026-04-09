const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { client } = require('../config/cassandra');
const { logActivity } = require('../services/activityLogger');

const jwtSecret = process.env.JWT_SECRET || 'dev_secret_change_me';
if (!process.env.JWT_SECRET) {
  console.warn('[Auth] Warning: JWT_SECRET not set. Using development fallback secret.');
}

const generateToken = (user) =>
  jwt.sign(
    { user_id: user.user_id.toString(), role: user.role || user.user_role, email: user.email },
    jwtSecret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

exports.register = async (req, res) => {
  try {
    const { email, username, password, role = 'student', full_name } = req.body;

    // Check email uniqueness via index
    const existing = await client.execute(
      'SELECT user_id FROM users_by_id WHERE email = ?',
      [email],
      { prepare: true }
    );
    if (existing.rows.length > 0)
      return res.status(409).json({ error: 'Email already registered' });

    const userId = uuidv4();
    const hashed = await bcrypt.hash(password, 10);
    const now = new Date();

    await client.execute(
      `INSERT INTO users_by_id
         (user_id, email, username, password, "user_role", full_name, avatar_url, bio, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, email, username, hashed,
       ['admin', 'instructor', 'student'].includes(role) ? role : 'student',
       full_name, `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
       '', now, now],
      { prepare: true }
    );

    const user = { user_id: userId, email, username, user_role: role, role, full_name };
    await logActivity(userId, 'REGISTER', { email });
    res.status(201).json({ token: generateToken(user), user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await client.execute(
      'SELECT * FROM users_by_id WHERE email = ?',
      [email],
      { prepare: true }
    );

    if (!result.rows.length)
      return res.status(401).json({ error: 'Invalid credentials' });

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    await logActivity(user.user_id, 'LOGIN', { ip: req.ip });

    const { password: _, ...safeUser } = user;
    const userWithRole = { ...safeUser, role: safeUser.user_role };
    res.json({ token: generateToken(userWithRole), user: userWithRole });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const result = await client.execute(
      'SELECT user_id, email, username, "user_role", full_name, avatar_url, bio, created_at FROM users_by_id WHERE user_id = ?',
      [req.user.user_id],
      { prepare: true }
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });
    const profile = { ...result.rows[0], role: result.rows[0].user_role };
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { full_name, bio, avatar_url } = req.body;
    await client.execute(
      'UPDATE users_by_id SET full_name = ?, bio = ?, avatar_url = ?, updated_at = ? WHERE user_id = ?',
      [full_name, bio, avatar_url, new Date(), req.user.user_id],
      { prepare: true }
    );
    res.json({ message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ error: 'Update failed' });
  }
};
