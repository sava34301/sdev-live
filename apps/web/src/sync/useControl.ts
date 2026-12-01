// The presenter's side: /control owns the state. Every change goes to
// /present over BroadcastChannel (works offline) and to the server for the
// phones (with the secret key on every write).
import { useCallback, useEffect, useRef, useState } from 'react';
import config from '@content/config.json';
import { initialState, sanitizeState, type LiveState } from '../shared/state';
import { LiveSocket, syncUrl, type ConnStatus } from './socket';
import { openChannel } from './channel';

const STATE_KEY = 'sdev-live:control-state';
const KEY_KEY = 'sdev-live:control-key';

function load<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
function store(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ }
}

export type AuthStatus = 'unknown' | 'ok' | 'bad';

export function useControl(onNav?: (dir: 1 | -1) => void) {
  const navRef = useRef(onNav);
  navRef.current = onNav;
  const [key, setKeyState] = useState<string>(() => load(KEY_KEY, ''));
  const [state, setState] = useState<LiveState>(() => sanitizeState(load(STATE_KEY, null)) ?? initialState(config.sessionId));
  const [conn, setConn] = useState<ConnStatus>('connecting');
  const [auth, setAuth] = useState<AuthStatus>('unknown');
  const [phones, setPhones] = useState(0);
  const stateRef = useRef(state);
  const keyRef = useRef(key);
  const sockRef = useRef<LiveSocket | null>(null);
  const chanRef = useRef<ReturnType<typeof openChannel> | null>(null);
  stateRef.current = state;
  keyRef.current = key;

  const publish = useCallback((s: LiveState) => {
    store(STATE_KEY, s);
    chanRef.current?.post({ t: 'state', state: s });
    if (keyRef.current) sockRef.current?.send({ t: 'set', key: keyRef.current, state: s });
  }, []);

  useEffect(() => {
    const chan = openChannel((m) => {
      if (m.t === 'hello') chan.post({ t: 'state', state: stateRef.current });
      else if (m.t === 'nav') navRef.current?.(m.dir);
    });
    chanRef.current = chan;
    chan.post({ t: 'state', state: stateRef.current });

    const sock = new LiveSocket(
      syncUrl(),
      (m) => {
        if (m.t === 'state') {
          // The server knows a newer state (e.g. this laptop's browser was
          // cleared): take it over instead of overwriting it.
          const s = sanitizeState(m.state);
          if (s && s.updatedAt > stateRef.current.updatedAt) {
            setState(s);
            store(STATE_KEY, s);
            chan.post({ t: 'state', state: s });
          }
        } else if (m.t === 'auth') {
          setAuth(m.ok ? 'ok' : 'bad');
          // After (re)connecting, make sure the phones see what the projector shows.
          if (m.ok) sock.send({ t: 'set', key: keyRef.current, state: stateRef.current });
        } else if (m.t === 'stats') {
          setPhones(m.phones);
        }
      },
      setConn,
      (s) => { if (keyRef.current) s.send({ t: 'auth', key: keyRef.current }); },
    );
    sockRef.current = sock;
    return () => {
      sock.close();
      chan.close();
    };
  }, []);

  const update = useCallback((fn: (s: LiveState) => LiveState) => {
    const next = { ...fn(stateRef.current), updatedAt: Math.max(Date.now(), stateRef.current.updatedAt + 1) };
    stateRef.current = next;
    setState(next);
    publish(next);
  }, [publish]);

  const setKey = useCallback((k: string) => {
    keyRef.current = k;
    setKeyState(k);
    store(KEY_KEY, k);
    setAuth('unknown');
    if (k) sockRef.current?.send({ t: 'auth', key: k });
  }, []);

  return { state, update, key, setKey, conn, auth, phones };
}
