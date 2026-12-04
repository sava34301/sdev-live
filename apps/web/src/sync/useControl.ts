// The presenter's side: /control owns the state. Every change goes to
// /present over BroadcastChannel (works offline) and to the server for the
// phones (with the secret key on every write).
import { useCallback, useEffect, useRef, useState } from 'react';
import config from '@content/config.json';
import { emptyNotes, initialState, sanitizeNotes, sanitizeState, type LiveState, type Notes, type SlideId } from '../shared/state';
import { LiveSocket, syncUrl, type ConnStatus } from './socket';
import { openChannel } from './channel';

const STATE_KEY = 'sdev-live:control-state';
const KEY_KEY = 'sdev-live:control-key';
const NOTES_KEY = 'sdev-live:notes';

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
  // A browser that never ran /control starts with updatedAt 0, so the server's
  // state wins: opening the panel on a second computer never resets the talk.
  const [state, setState] = useState<LiveState>(() => sanitizeState(load(STATE_KEY, null)) ?? { ...initialState(config.sessionId), updatedAt: 0 });
  const [conn, setConn] = useState<ConnStatus>('connecting');
  const [auth, setAuth] = useState<AuthStatus>('unknown');
  const [phones, setPhones] = useState(0);
  // Edited speaker notes: kept on this laptop and on the server (so they follow
  // the presenter to another computer). The newer copy wins.
  const [notes, setNotes] = useState<Notes>(() => sanitizeNotes(load(NOTES_KEY, null)) ?? emptyNotes());
  const [notesSynced, setNotesSynced] = useState(false);
  const notesRef = useRef(notes);
  notesRef.current = notes;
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
        } else if (m.t === 'notes') {
          const n = sanitizeNotes(m.notes);
          if (!n) return;
          if (n.updatedAt > notesRef.current.updatedAt) {
            notesRef.current = n;
            setNotes(n);
            store(NOTES_KEY, n);
          } else if (n.updatedAt < notesRef.current.updatedAt) {
            // This laptop has newer edits (e.g. made offline): upload them.
            sock.send({ t: 'notes', key: keyRef.current, notes: notesRef.current });
          }
          setNotesSynced(true);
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

  /** Saves the note of one slide; null goes back to the original text. */
  const setNote = useCallback((id: SlideId, text: string | null) => {
    const prev = notesRef.current;
    const next: Notes = { updatedAt: Math.max(Date.now(), prev.updatedAt + 1), text: { ...prev.text } };
    if (text === null) delete next.text[id];
    else next.text[id] = text;
    notesRef.current = next;
    setNotes(next);
    store(NOTES_KEY, next);
    if (keyRef.current) sockRef.current?.send({ t: 'notes', key: keyRef.current, notes: next });
  }, []);

  return { state, update, key, setKey, conn, auth, phones, notes, setNote, notesSynced };
}
