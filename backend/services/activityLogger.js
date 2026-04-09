const { client } = require('../config/cassandra');
const { v4: uuidv4 } = require('uuid');

/**
 * Log a user action into the time-bucketed activity_log table.
 * Uses eventual consistency — fire-and-forget, non-blocking.
 */
async function logActivity(userId, action, metadata = {}) {
  if (!userId) return;
  const bucket = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  try {
    await client.execute(
      `INSERT INTO activity_log (user_id, bucket, event_time, event_id, action, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, bucket, new Date(), uuidv4(), action, metadata],
      { prepare: true }
    );
  } catch (err) {
    // Non-critical — log but don't break the request
    console.error('[ActivityLog] Failed:', err.message);
  }
}

// Express middleware factory
function activityMiddleware(action, getMetadata = () => ({})) {
  return (req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode < 400 && req.user?.user_id) {
        logActivity(req.user.user_id, action, getMetadata(req));
      }
    });
    next();
  };
}

module.exports = { logActivity, activityMiddleware };
