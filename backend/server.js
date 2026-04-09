require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const http = require('http');
const WebSocket = require('ws');
const rateLimit = require('express-rate-limit');

const { connect } = require('./config/cassandra');
const routes = require('./routes/index');

const app = express();
const server = http.createServer(app);

// ── WebSocket Server (real-time updates) ─────────────────────
const wss = new WebSocket.Server({ server, path: '/ws' });
const clients = new Map(); // userId -> Set of WS connections

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const userId = url.searchParams.get('userId') || 'anon';

  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId).add(ws);

  ws.on('close', () => {
    clients.get(userId)?.delete(ws);
    if (!clients.get(userId)?.size) clients.delete(userId);
  });

  ws.send(JSON.stringify({ type: 'CONNECTED', message: 'Real-time updates active' }));
});

// Broadcast to specific user
app.locals.broadcast = (userId, payload) => {
  const userSockets = clients.get(userId?.toString());
  if (userSockets) {
    const msg = JSON.stringify(payload);
    userSockets.forEach(ws => ws.readyState === WebSocket.OPEN && ws.send(msg));
  }
};

// ── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 500, message: { error: 'Too many requests' } }));

// ── Routes ────────────────────────────────────────────────────
app.use('/api', routes);
app.get('/health', (req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Boot ──────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

async function boot() {
  await connect();

  server.on('error', (err) => {
    console.error('[Server] Startup error:', err.message);
    if (err.code === 'EADDRINUSE') {
      console.error(`[Server] Port ${PORT} is already in use. Stop the other process or set a different PORT.`);
    }
    process.exit(1);
  });

  server.listen(PORT, () => {
    console.log(`[Server] HTTP  → http://localhost:${PORT}`);
    console.log(`[Server] WS    → ws://localhost:${PORT}/ws`);
  });
}

boot().catch((err) => {
  console.error('[Server] Boot failed:', err.message);
  process.exit(1);
});
