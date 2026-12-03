// Reconnecting WebSocket with exponential back-off and jitter.
import type { ClientMessage, ServerMessage } from '../shared/state';

export type ConnStatus = 'connecting' | 'open' | 'closed';

export function syncUrl(): string {
  const configured = import.meta.env.VITE_SYNC_URL as string | undefined;
  if (configured) return configured;
  // Site on a static host (e.g. Cloudflare Pages) + server elsewhere: derive from VITE_API_URL.
  const api = import.meta.env.VITE_API_URL as string | undefined;
  if (api) return `${api.replace(/\/+$/, '').replace(/^http/, 'ws')}/ws`;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws`;
}

export class LiveSocket {
  private ws: WebSocket | null = null;
  private attempt = 0;
  private timer: number | undefined;
  private stopped = false;
  private keepAlive: number | undefined;
  status: ConnStatus = 'connecting';

  constructor(
    private url: string,
    private onMessage: (m: ServerMessage) => void,
    private onStatus: (s: ConnStatus) => void,
    private onOpen?: (sock: LiveSocket) => void,
  ) {
    this.connect();
    window.addEventListener('online', this.retryNow);
    document.addEventListener('visibilitychange', this.onVisible);
  }

  private setStatus(s: ConnStatus) {
    this.status = s;
    this.onStatus(s);
  }

  private connect = () => {
    if (this.stopped) return;
    this.setStatus(this.attempt === 0 ? 'connecting' : 'closed');
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.schedule();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.attempt = 0;
      // Keep-alive: proxies and hosts drop silent connections. The server
      // answers "pong" (on Cloudflare without even waking the session).
      window.clearInterval(this.keepAlive);
      this.keepAlive = window.setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send('ping'); }, 25_000);
      this.setStatus('open');
      this.onOpen?.(this);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      try {
        this.onMessage(JSON.parse(e.data));
      } catch {
        /* ignore malformed */
      }
    };
    ws.onclose = () => {
      window.clearInterval(this.keepAlive);
      if (this.ws === ws) this.ws = null;
      if (!this.stopped) this.schedule();
    };
    ws.onerror = () => ws.close();
  };

  private schedule() {
    this.setStatus('closed');
    const base = Math.min(10_000, 500 * 2 ** this.attempt);
    this.attempt = Math.min(this.attempt + 1, 6);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(this.connect, base / 2 + Math.random() * base / 2);
  }

  private retryNow = () => {
    if (this.stopped || this.ws) return;
    window.clearTimeout(this.timer);
    this.attempt = 0;
    this.connect();
  };

  private onVisible = () => {
    if (document.visibilityState === 'visible') this.retryNow();
  };

  send(m: ClientMessage): boolean {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(m));
      return true;
    }
    return false;
  }

  close() {
    this.stopped = true;
    window.clearTimeout(this.timer);
    window.clearInterval(this.keepAlive);
    window.removeEventListener('online', this.retryNow);
    document.removeEventListener('visibilitychange', this.onVisible);
    this.ws?.close();
  }
}
