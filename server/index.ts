// SDEV Live server: relays the session state from /control to every phone
// over WebSocket, issues certificate numbers, and serves the built web app.
//
//   CONTROL_KEY=...  PORT=8787  npx tsx server/index.ts
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { loadEnv } from './env.ts';
import { JsonFile } from './store.ts';
import { CertService } from './certs.ts';
import { RateLimiter } from './ratelimit.ts';
import { emptyNotes, initialState, sanitizeNotes, sanitizeState, type ClientMessage, type Notes, type LiveState, type ServerMessage } from '../apps/web/src/shared/state.ts';
import config from '../content/config.json' with { type: 'json' };

loadEnv();
const PORT = Number(process.env.PORT ?? 8787);
const DATA_DIR = path.resolve(process.env.DATA_DIR ?? 'data');
const DIST = path.resolve(process.env.WEB_DIST ?? 'dist');
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
// When the site is hosted elsewhere (e.g. Cloudflare Pages), allow it to call
// /api from the browser: ALLOWED_ORIGINS=https://sdev-live.pages.dev,https://live.sdev.codes
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
let CONTROL_KEY = process.env.CONTROL_KEY ?? '';
if (!CONTROL_KEY) {
  if (process.env.NODE_ENV === 'production') {
    console.error('CONTROL_KEY is not set. Put it in .env (see .env.example).');
    process.exit(1);
  }
  CONTROL_KEY = 'dev';
  console.warn('[sdev-live] CONTROL_KEY not set — using "dev" (development only).');
}

// ---- State ---------------------------------------------------------------
const stateFile = new JsonFile<LiveState>(path.join(DATA_DIR, 'state.json'), initialState(config.sessionId));
// The presenter's edited speaker notes (only ever sent to the control panel).
const notesFile = new JsonFile<Notes>(path.join(DATA_DIR, 'notes.json'), emptyNotes());
let state: LiveState = sanitizeState(stateFile.data) ?? initialState(config.sessionId);

function today(): string {
  return config.defenseDate || new Date().toISOString().slice(0, 10);
}
const certs = new CertService(path.join(DATA_DIR, 'certs.json'), {
  year: Number((config.defenseDate || new Date().toISOString()).slice(0, 4)),
  retentionDays: config.certRetentionDays,
  maxPerDevice: config.maxCertsPerDevice,
  date: today,
  salt: process.env.CERT_SALT ?? CONTROL_KEY,
});
setInterval(() => certs.purge(), 6 * 3600_000).unref();

function keyOk(key: unknown): boolean {
  if (typeof key !== 'string') return false;
  const a = crypto.createHash('sha256').update(key).digest();
  const b = crypto.createHash('sha256').update(CONTROL_KEY).digest();
  return crypto.timingSafeEqual(a, b);
}

// ---- HTTP ----------------------------------------------------------------
const certLimiter = new RateLimiter(10, 60_000);
const verifyLimiter = new RateLimiter(60, 60_000);

function clientIp(req: http.IncomingMessage): string {
  if (TRUST_PROXY) {
    const xff = req.headers['x-forwarded-for'];
    const first = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.socket.remoteAddress ?? '?';
}

function send(res: http.ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(data);
}

function readBody(req: http.IncomingMessage, limit = 4096): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.vtt': 'text/vtt; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
};
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
};

function serveStatic(req: http.IncomingMessage, res: http.ServerResponse, pathname: string) {
  let rel = decodeURIComponent(pathname);
  let file = path.join(DIST, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(DIST)) return send(res, 403, 'forbidden');
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // SPA routes: /, /present, /control, /cert/<id>, /materials
    if (path.extname(rel)) return send(res, 404, 'not found');
    file = path.join(DIST, 'index.html');
    rel = '/index.html';
  }
  if (!fs.existsSync(file)) return send(res, 503, 'Web app not built yet. Run: npm run build');
  const ext = path.extname(file);
  const immutable = rel.startsWith('/assets/');
  const headers: Record<string, string> = {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : ext === '.html' || rel === '/sw.js' ? 'no-cache' : 'public, max-age=3600',
    ...SECURITY_HEADERS,
  };
  const accept = String(req.headers['accept-encoding'] ?? '');
  if (accept.includes('gzip') && fs.existsSync(`${file}.gz`)) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    file = `${file}.gz`;
  }
  res.writeHead(200, headers);
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://local');
  const p = url.pathname;
  const origin = String(req.headers.origin ?? '');
  if (p.startsWith('/api/') && origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  }
  try {
    if (p === '/api/health') return send(res, 200, { ok: true, phones: phoneCount(), status: state.status });
    if (p === '/api/state' && req.method === 'GET') return send(res, 200, state);
    if (p === '/api/cert' && req.method === 'POST') {
      if (!certLimiter.allow(clientIp(req))) return send(res, 429, { error: 'rate' });
      if (!state.unlocked.certificate) return send(res, 403, { error: 'locked' });
      let body: { name?: unknown; device?: unknown };
      try { body = JSON.parse(await readBody(req)); } catch { return send(res, 400, { error: 'bad' }); }
      const r = certs.issue(String(body.name ?? ''), String(body.device ?? ''));
      if (!r.ok) return send(res, r.error === 'limit' ? 429 : 400, { error: r.error });
      return send(res, 200, r.cert);
    }
    const m = /^\/api\/cert\/([A-Za-z0-9-]{4,32})$/.exec(p);
    if (m && req.method === 'GET') {
      if (!verifyLimiter.allow(clientIp(req))) return send(res, 429, { error: 'rate' });
      const c = certs.get(m[1]);
      return c ? send(res, 200, { id: c.id, name: c.name, date: c.date }) : send(res, 404, { error: 'not_found' });
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not_found' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
    return serveStatic(req, res, p);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: 'server' });
  }
});

// ---- WebSocket -----------------------------------------------------------
interface Client extends WebSocket {
  alive?: boolean;
  role?: 'phone' | 'present' | 'control';
}
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 96 * 1024 });

function phoneCount(): number {
  let n = 0;
  for (const c of wss.clients as Set<Client>) if (c.role === 'phone' && c.readyState === WebSocket.OPEN) n++;
  return n;
}
function msg(m: ServerMessage): string {
  return JSON.stringify(m);
}
function broadcastState() {
  const data = msg({ t: 'state', state });
  for (const c of wss.clients) if (c.readyState === WebSocket.OPEN) c.send(data);
}
let statsTimer: NodeJS.Timeout | null = null;
function scheduleStats() {
  if (statsTimer) return;
  statsTimer = setTimeout(() => {
    statsTimer = null;
    const data = msg({ t: 'stats', phones: phoneCount() });
    for (const c of wss.clients as Set<Client>) if (c.role === 'control' && c.readyState === WebSocket.OPEN) c.send(data);
  }, 500);
}

wss.on('connection', (ws: Client) => {
  ws.alive = true;
  ws.role = 'phone';
  ws.on('pong', () => { ws.alive = true; });
  // Late joiners get the current state immediately.
  ws.send(msg({ t: 'state', state }));
  scheduleStats();
  ws.on('message', (raw) => {
    if (raw.toString() === 'ping') { ws.send('pong'); return; }
    let m: ClientMessage;
    try { m = JSON.parse(raw.toString()); } catch { return; }
    if (m.t === 'hello') {
      if (m.role === 'present') ws.role = 'present';
      scheduleStats();
    } else if (m.t === 'auth') {
      const ok = keyOk(m.key);
      if (ok) ws.role = 'control';
      ws.send(msg({ t: 'auth', ok }));
      if (ok) {
        ws.send(msg({ t: 'stats', phones: phoneCount() }));
        ws.send(msg({ t: 'notes', notes: notesFile.data }));
      }
      scheduleStats();
    } else if (m.t === 'set') {
      // The key is checked on every write.
      if (!keyOk(m.key)) return ws.send(msg({ t: 'auth', ok: false }));
      const next = sanitizeState(m.state);
      if (!next) return ws.send(msg({ t: 'error', message: 'invalid state' }));
      state = next;
      stateFile.data = state;
      stateFile.save();
      broadcastState();
    } else if (m.t === 'notes') {
      if (!keyOk(m.key)) return ws.send(msg({ t: 'auth', ok: false }));
      const notes = sanitizeNotes(m.notes);
      if (!notes || notes.updatedAt <= notesFile.data.updatedAt) return;
      notesFile.data = notes;
      notesFile.save();
      const data = msg({ t: 'notes', notes });
      for (const c of wss.clients as Set<Client>) if (c.role === 'control' && c.readyState === WebSocket.OPEN) c.send(data);
    }
  });
  ws.on('close', scheduleStats);
});

const heartbeat = setInterval(() => {
  for (const c of wss.clients as Set<Client>) {
    if (!c.alive) { c.terminate(); continue; }
    c.alive = false;
    c.ping();
  }
}, 20_000);
wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, () => {
  console.log(`[sdev-live] listening on http://localhost:${PORT}  (session ${state.sessionId}, status ${state.status}, ${certs.count()} certificates)`);
});

function shutdown() {
  stateFile.flush();
  notesFile.flush();
  certs.flush();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
