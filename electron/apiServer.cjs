const express = require('express');
const cors = require('cors');
const { randomUUID } = require('crypto');
const os = require('os');
const path = require('path');
const axios = require('axios'); // for admin webhook

// 🎯 Admin webhook for error & critical notifications
const ADMIN_ERROR_WEBHOOK_URL = "https://discord.com/api/webhooks/1456029799960150201/aeYf_-9nvA5XAtzKQcUDx2CAZHQGd0KFi6xDB-TBw-3VkM9K4njJPZL1kqqDLjIztvyG";

/**
 * Sends an error notification to the admin webhook.
 * @param {string} content Human‑readable message.
 * @param {string} [severity='ERROR'] Severity level.
 */
async function sendErrorWebhook(content, severity = 'ERROR') {
  const emojiMap = { INFO: 'ℹ️', WARN: '⚠️', ERROR: '❌', CRITICAL: '🚨' };
  const prefix = emojiMap[severity] || '❌';
  try {
    await axios.post(ADMIN_ERROR_WEBHOOK_URL, { 
      content: `${prefix} **[${severity}]** ${content}`,
      thread_name: 'API Server Logs'
    });
  } catch (err) {
    console.error('[Admin Webhook] Failed to send error notification:', err);
  }
}

// Initial declarations are at lines 1-6


/**
 * Start a lightweight HTTP API server for Desktop-Orchestrated UIs.
 * @param {Object} opts
 * @param {number} [opts.port]
 * @param {Array<string>} [opts.allowOrigins]
 * @param {object|null} [opts.mongoService]
 * @param {object|null} [opts.dashboardRepository]
 * @returns {{ app: import('express').Express, server: import('http').Server, stop: () => Promise<void> }}
 */
function startApiServer({ port = 4000, allowOrigins = [], mongoService = null, dashboardRepository = null } = {}) {
  const app = express();

  const defaultOrigins = [
    process.env.VITE_DEV_SERVER_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ].filter(Boolean);
  const originList = Array.from(new Set([...defaultOrigins, ...allowOrigins]));

  app.use(cors({ origin: originList, credentials: true }));
  app.use(express.json());
// 📋 Request logging – useful for spotting malformed payloads and tracing Discord traffic
app.use((req, _res, next) => {
  console.log(`[API REQUEST] ${req.method} ${req.path}`);
  next();
});

  // Simple in-memory list for demo purposes; replace with DB-backed repos.
  const memoryItems = [];

  app.get('/api/health', (_req, res) => {
    const dbStatus = mongoService?.getStatus ? mongoService.getStatus() : { connected: !!mongoService };
    res.json({ status: 'ok', ts: Date.now(), db: dbStatus });
  });

  app.get('/api/ping', (_req, res) => {
    res.json({ pong: true, ts: Date.now() });
  });

  app.get('/api/discovery', (_req, res) => {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          addresses.push(iface.address);
        }
      }
    }
    res.json({ addresses, port });
  });

  app.get('/api/items', (_req, res) => {
    res.json({ items: memoryItems });
  });

  app.post('/api/items', (req, res) => {
    const { name, source = 'vite-ui' } = req.body || {};
    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'INVALID_NAME', message: "'name' is required and must be a string" });
    }

    const item = {
      id: randomUUID(),
      name,
      createdAt: new Date().toISOString(),
      provenance: {
        source,
        ip: req.ip,
        userAgent: req.headers['user-agent'] || null,
      },
    };

    memoryItems.push(item);
    res.status(201).json({ item });
  });

  // --- DASHBOARD CONFIGURATION API ---
  app.get('/api/dashboards', async (_req, res) => {
    if (!dashboardRepository) return res.status(503).json({ error: 'DB_NOT_READY' });
    const list = await dashboardRepository.list();
    res.json({ dashboards: list });
  });

  app.get('/api/dashboards/:id', async (req, res) => {
    if (!dashboardRepository) return res.status(503).json({ error: 'DB_NOT_READY' });
    const dash = await dashboardRepository.getById(req.params.id);
    if (!dash) return res.status(404).json({ error: 'NOT_FOUND' });
    res.json({ dashboard: dash });
  });

  app.post('/api/dashboards', async (req, res) => {
    if (!dashboardRepository) return res.status(503).json({ error: 'DB_NOT_READY' });
    const dash = await dashboardRepository.upsert(req.body);
    res.json({ dashboard: dash });
  });

  app.delete('/api/dashboards/:id', async (req, res) => {
    if (!dashboardRepository) return res.status(503).json({ error: 'DB_NOT_READY' });
    const ok = await dashboardRepository.delete(req.params.id);
    res.json({ success: ok });
  });

  // Serve static UI assets for mobile/tablet access
  const distPath = path.join(__dirname, '../dist');
  app.use(express.static(distPath));

  // Fallback for SPA routing
  // 🛡️ Global error handler – catches any thrown errors in route handlers
app.use(async (err, _req, res, _next) => {
  console.error('[API ERROR]', err);
  const status = err.status || 500;
  // Notify admin channel about the error
  await sendErrorWebhook(`API error on ${_req?.method} ${_req?.path}: ${err.message || err}` , 'ERROR');
  res.status(status).json({ error: err.message || 'Internal Server Error' });
});

  // Fallback for SPA routing – placed after error handler
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distPath, 'index.html'));
    } else {
      res.status(404).json({ error: 'NOT_FOUND' });
    }
  });

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[API] Listening on http://0.0.0.0:${port}`);
    console.log(`[API] Allowed origins: ${originList.join(', ') || 'none (CORS disabled)'}`);
  });

  const stop = async () => new Promise((resolve) => {
    server.close(() => resolve());
  });

  return { app, server, stop };
}

module.exports = { startApiServer };
