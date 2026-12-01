// Read-only subscription used by the phones and by /present.
import { useEffect, useState } from 'react';
import config from '@content/config.json';
import { initialState, sanitizeState, type LiveState } from '../shared/state';
import { LiveSocket, syncUrl, type ConnStatus } from './socket';
import { openChannel } from './channel';

const CACHE_KEY = 'sdev-live:last-state';

function cached(): LiveState {
  try {
    const s = sanitizeState(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null'));
    if (s) return s;
  } catch {
    /* storage blocked */
  }
  return initialState(config.sessionId, 0);
}

/**
 * @param local also listen to /control over BroadcastChannel (for /present).
 */
export function useLiveState(role: 'phone' | 'present', local = false): { state: LiveState; conn: ConnStatus } {
  const [state, setState] = useState<LiveState>(cached);
  const [conn, setConn] = useState<ConnStatus>('connecting');

  useEffect(() => {
    // Newest write wins, whichever path it came in on.
    const accept = (raw: unknown) => {
      const s = sanitizeState(raw);
      if (!s) return;
      setState((prev) => {
        if (s.updatedAt < prev.updatedAt && s.sessionId === prev.sessionId) return prev;
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
        return s;
      });
    };
    const sock = new LiveSocket(syncUrl(), (m) => { if (m.t === 'state') accept(m.state); }, setConn, (s) => s.send({ t: 'hello', role }));
    const ch = local ? openChannel((m) => { if (m.t === 'state') accept(m.state); }) : null;
    ch?.post({ t: 'hello' });
    return () => {
      sock.close();
      ch?.close();
    };
  }, [role, local]);

  return { state, conn };
}
