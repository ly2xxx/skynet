'use strict';

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

const PORT = Number(process.env.PORT || 8000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(process.env.TMPDIR || '/tmp', 'skynet-data');
const STORE_FILE = path.join(DATA_DIR, 'subscribers.jsonl');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Entity too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readSubscribers() {
  try {
    const raw = await fsp.readFile(STORE_FILE, 'utf8');
    return raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

async function addSubscriber(email, source) {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  const existing = await readSubscribers();
  const normalized = email.toLowerCase();
  const known = new Set(existing.map((entry) => String(entry.email).toLowerCase()));

  if (!known.has(normalized)) {
    const record = { email: normalized, source: source || 'landing', created_at: new Date().toISOString() };
    await fsp.appendFile(STORE_FILE, JSON.stringify(record) + '\n', 'utf8');
    return { total: known.size + 1, duplicate: false };
  }
  return { total: known.size, duplicate: true };
}

async function handleSubscribe(req, res) {
  let payload;
  try {
    const raw = await readBody(req, 8 * 1024);
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid request body' });
    return;
  }

  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const source = typeof payload.source === 'string' ? payload.source.slice(0, 64) : 'landing';

  if (!EMAIL_RE.test(email) || email.length > 254) {
    sendJson(res, 422, { ok: false, error: 'Please provide a valid email address' });
    return;
  }

  try {
    const result = await addSubscriber(email, source);
    sendJson(res, 200, {
      ok: true,
      duplicate: result.duplicate,
      position: result.total
    });
  } catch (err) {
    console.error('subscribe failed:', err.message);
    sendJson(res, 500, { ok: false, error: 'Could not save your email, please try again' });
  }
}

async function handleStats(res) {
  try {
    const subscribers = await readSubscribers();
    sendJson(res, 200, { ok: true, total: subscribers.length });
  } catch (err) {
    console.error('stats failed:', err.message);
    sendJson(res, 500, { ok: false, error: 'Stats unavailable' });
  }
}

async function serveStatic(req, res, pathname) {
  let clean;
  try {
    clean = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }
  const target = path.normalize(path.join(PUBLIC_DIR, clean));

  if (!target.startsWith(PUBLIC_DIR + path.sep) && target !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let filePath = target;
  let stat = null;
  try {
    stat = await fsp.stat(filePath);
    if (stat.isDirectory()) filePath = path.join(filePath, 'index.html');
  } catch {
    stat = null;
  }

  if (!stat || !stat.isFile()) {
    // Single-page app fallback for page routes, 404 for asset requests.
    if (path.extname(clean)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    filePath = path.join(PUBLIC_DIR, 'index.html');
    try {
      stat = await fsp.stat(filePath);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const isHtml = ext === '.html';
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': isHtml ? 'no-store' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff'
  };

  if (req.method === 'HEAD') {
    res.writeHead(200, headers);
    res.end();
    return;
  }

  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = url.pathname;

  if (pathname === '/api/subscribe') {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    await handleSubscribe(req, res);
    return;
  }

  if (pathname === '/api/stats') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }
    await handleStats(res);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  await serveStatic(req, res, pathname === '/' ? '/index.html' : pathname);
});

server.on('error', (err) => {
  console.error('server error:', err.message);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Skynet landing listening on 0.0.0.0:' + PORT);
});
