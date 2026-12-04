// SDEV Live on Cloudflare: one Worker serves the built site (static assets)
// and routes /ws and /api/* to a Durable Object, which holds the live session,
// fans state out to every phone over (hibernating) WebSockets, and stores the
// certificates in its own SQLite storage.
import { DurableObject } from 'cloudflare:workers';
import config from '../content/config.json';
import { emptyNotes, initialState, sanitizeNotes, sanitizeState, type ClientMessage, type LiveState, type Notes, type ServerMessage } from '../apps/web/src/shared/state';
import { checkName, cleanName } from '../apps/web/src/shared/names';

export interface Env {
  LIVE: DurableObjectNamespace<LiveSession>;
  ASSETS: Fetcher;
  /** Secret: the key for /control (wrangler secret put CONTROL_KEY). */
  CONTROL_KEY?: string;
  /** Optional secret salt for hashing device ids (defaults to CONTROL_KEY). */
  CERT_SALT?: string;
}

type Role = 'phone' | 'present' | 'control';
const DAY = 86_400_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function sha256(s: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/ws' || url.pathname.startsWith('/api/')) {
      // One session object for the whole talk.
      const stub = env.LIVE.get(env.LIVE.idFromName(config.sessionId));
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

export class LiveSession extends DurableObject<Env> {
  private state: LiveState = initialState(config.sessionId);
  private statsTimer: ReturnType<typeof setTimeout> | null = null;
  private hits = new Map<string, { n: number; reset: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS certs (id TEXT PRIMARY KEY, name TEXT NOT NULL, date TEXT NOT NULL, issued_at INTEGER NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS devices (k TEXT PRIMARY KEY, n INTEGER NOT NULL)');
    const saved = this.meta('state');
    this.state = (saved && sanitizeState(JSON.parse(saved))) || initialState(config.sessionId);
    // Phones send "ping" every 25 s; answered without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + 6 * 3600_000);
    });
  }

  // ---- storage helpers ----------------------------------------------------
  private meta(k: string): string | null {
    const row = this.ctx.storage.sql.exec<{ v: string }>('SELECT v FROM meta WHERE k = ?', k).toArray()[0];
    return row ? row.v : null;
  }
  private setMeta(k: string, v: string) {
    this.ctx.storage.sql.exec('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v);
  }

  private async keyOk(key: unknown): Promise<boolean> {
    const secret = this.env.CONTROL_KEY;
    if (!secret || typeof key !== 'string') return false;
    const [a, b] = await Promise.all([sha256(key), sha256(secret)]);
    return crypto.subtle.timingSafeEqual(a, b);
  }

  private role(ws: WebSocket): Role {
    return ((ws.deserializeAttachment() as { role?: Role } | null)?.role) ?? 'phone';
  }
  private phoneCount(): number {
    return this.ctx.getWebSockets().filter((ws) => this.role(ws) === 'phone').length;
  }
  private send(ws: WebSocket, m: ServerMessage) {
    try { ws.send(JSON.stringify(m)); } catch { /* closed */ }
  }
  private broadcastState() {
    const data = JSON.stringify({ t: 'state', state: this.state } satisfies ServerMessage);
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(data); } catch { /* closed */ }
    }
  }
  private scheduleStats() {
    if (this.statsTimer) return;
    this.statsTimer = setTimeout(() => {
      this.statsTimer = null;
      const m: ServerMessage = { t: 'stats', phones: this.phoneCount() };
      for (const ws of this.ctx.getWebSockets()) if (this.role(ws) === 'control') this.send(ws, m);
    }, 500);
  }
  private allow(ip: string, limit: number): boolean {
    const now = Date.now();
    const h = this.hits.get(ip);
    if (!h || now >= h.reset) { this.hits.set(ip, { n: 1, reset: now + 60_000 }); return true; }
    h.n++;
    return h.n <= limit;
  }

  // ---- HTTP + WebSocket upgrade -------------------------------------------
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const p = url.pathname;
    const ip = request.headers.get('CF-Connecting-IP') ?? '?';

    if (p === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ role: 'phone' });
      // Late joiners get the current state immediately.
      this.send(server, { t: 'state', state: this.state });
      this.scheduleStats();
      return new Response(null, { status: 101, webSocket: client });
    }

    if (p === '/api/health') return json({ ok: true, phones: this.phoneCount(), status: this.state.status, runtime: 'cloudflare' });
    if (p === '/api/state' && request.method === 'GET') return json(this.state);

    if (p === '/api/cert' && request.method === 'POST') {
      if (!this.allow(`c:${ip}`, 10)) return json({ error: 'rate' }, 429);
      if (!this.state.unlocked.certificate) return json({ error: 'locked' }, 403);
      let body: { name?: unknown; device?: unknown };
      try { body = await request.json(); } catch { return json({ error: 'bad' }, 400); }
      const rawName = String(body.name ?? '').slice(0, 200);
      const device = String(body.device ?? '');
      const problem = checkName(rawName);
      if (problem) return json({ error: `name:${problem}` }, 400);
      if (device.length < 8 || device.length > 64) return json({ error: 'device' }, 400);
      const dk = [...new Uint8Array(await sha256((this.env.CERT_SALT ?? this.env.CONTROL_KEY ?? '') + device))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
      const used = this.ctx.storage.sql.exec<{ n: number }>('SELECT n FROM devices WHERE k = ?', dk).toArray()[0]?.n ?? 0;
      if (used >= config.maxCertsPerDevice) return json({ error: 'limit' }, 429);
      const seq = Number(this.meta('seq') ?? '0') + 1;
      const date = config.defenseDate || new Date().toISOString().slice(0, 10);
      const year = (config.defenseDate || new Date().toISOString()).slice(0, 4);
      const id = `SDEV-${year}-${String(seq).padStart(4, '0')}`;
      const name = cleanName(rawName);
      this.ctx.storage.transactionSync(() => {
        this.setMeta('seq', String(seq));
        this.ctx.storage.sql.exec('INSERT INTO certs (id, name, date, issued_at) VALUES (?, ?, ?, ?)', id, name, date, Date.now());
        this.ctx.storage.sql.exec('INSERT INTO devices (k, n) VALUES (?, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1', dk);
      });
      return json({ id, name, date });
    }

    const m = /^\/api\/cert\/([A-Za-z0-9-]{4,32})$/.exec(p);
    if (m && request.method === 'GET') {
      if (!this.allow(`v:${ip}`, 60)) return json({ error: 'rate' }, 429);
      const row = this.ctx.storage.sql.exec<{ id: string; name: string; date: string }>('SELECT id, name, date FROM certs WHERE id = ?', m[1].toUpperCase()).toArray()[0];
      return row ? json(row) : json({ error: 'not_found' }, 404);
    }
    return json({ error: 'not_found' }, 404);
  }

  // ---- WebSocket events (the object may have hibernated in between) --------
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > 96 * 1024) return;
    let m: ClientMessage;
    try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello') {
      if (m.role === 'present') ws.serializeAttachment({ role: 'present' });
      this.scheduleStats();
    } else if (m.t === 'auth') {
      const ok = await this.keyOk(m.key);
      if (ok) ws.serializeAttachment({ role: 'control' });
      this.send(ws, { t: 'auth', ok });
      if (ok) {
        this.send(ws, { t: 'stats', phones: this.phoneCount() });
        this.send(ws, { t: 'notes', notes: this.notes() });
      }
      this.scheduleStats();
    } else if (m.t === 'set') {
      // The key is checked on every write.
      if (!(await this.keyOk(m.key))) return this.send(ws, { t: 'auth', ok: false });
      const next = sanitizeState(m.state);
      if (!next) return this.send(ws, { t: 'error', message: 'invalid state' });
      this.state = next;
      this.setMeta('state', JSON.stringify(next));
      this.broadcastState();
    } else if (m.t === 'notes') {
      if (!(await this.keyOk(m.key))) return this.send(ws, { t: 'auth', ok: false });
      const notes = sanitizeNotes(m.notes);
      if (!notes || notes.updatedAt <= this.notes().updatedAt) return;
      this.setMeta('notes', JSON.stringify(notes));
      for (const c of this.ctx.getWebSockets()) if (this.role(c) === 'control') this.send(c, { t: 'notes', notes });
    }
  }

  /** The presenter's edited speaker notes (only ever sent to control panels). */
  private notes(): Notes {
    const raw = this.meta('notes');
    try { return (raw && sanitizeNotes(JSON.parse(raw))) || emptyNotes(); } catch { return emptyNotes(); }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    try { ws.close(code, reason); } catch { /* already closed */ }
    this.scheduleStats();
  }

  async webSocketError() {
    this.scheduleStats();
  }

  // Daily: delete certificates older than the retention period.
  async alarm() {
    const cutoff = Date.now() - config.certRetentionDays * DAY;
    this.ctx.storage.sql.exec('DELETE FROM certs WHERE issued_at < ?', cutoff);
    await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
}
