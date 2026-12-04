// The single state object of a live session. Only /control writes it; the
// server stores and relays it; /present and the phones only read it.

export const SLIDE_IDS = [
  'cover', 'problem', 'idea', 'editions', 'languages', 'code', 'dialects', 'ide', 'pipeline',
  'compiler', 'hardware', 'architecture', 'challenges', 'results', 'thanks',
] as const;
export type SlideId = (typeof SLIDE_IDS)[number];

export type Experience = 'sandbox' | 'dialectStudio' | 'compilerJourney';
export type Unlockable = Experience | 'certificate';
export type Status = 'waiting' | 'live' | 'ended';
/** What the projector shows before the talk starts (status 'waiting'). */
export type Preshow = 'cover' | 'soon' | 'blank';

/** Big experiences offered on a slide (highlighted in the control panel). */
export const EXPERIENCE_SLIDE: Record<Experience, SlideId> = {
  sandbox: 'code',
  dialectStudio: 'dialects',
  compilerJourney: 'pipeline',
};

export interface PushedCard {
  /** Unique per push, so the same card can be sent twice. */
  id: string;
  /** Which list in content/push.json: a slide's bonus cards, or 'general'. */
  slide: SlideId | 'general';
  card: number;
  at: number;
}

export interface LiveState {
  sessionId: string;
  status: Status;
  slide: SlideId;
  slideIndex: number;
  step: number;
  unlocked: Record<Unlockable, boolean>;
  pushedCard: PushedCard | null;
  panic: boolean;
  /** When the talk was started (status waiting → live), for the timer. */
  startedAt: number | null;
  /** Projector blacked out (B key). */
  blackout: boolean;
  /** Which design the projector uses for the story: classic (Claude Slides look) or Live (sdev.codes look). */
  deck: 'original' | 'live';
  /** Before the start: the cover, a "starting soon" screen, or nothing. */
  preshow: Preshow;
  updatedAt: number;
}

export function initialState(sessionId: string, now = Date.now()): LiveState {
  return {
    sessionId,
    status: 'waiting',
    slide: 'cover',
    slideIndex: 0,
    step: 0,
    unlocked: { sandbox: false, dialectStudio: false, compilerJourney: false, certificate: false },
    pushedCard: null,
    panic: false,
    startedAt: null,
    blackout: false,
    deck: 'original',
    preshow: 'soon',
    updatedAt: now,
  };
}

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

/** Validates a state object received over the network. Returns null if invalid. */
export function sanitizeState(raw: unknown): LiveState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const idx = s.slideIndex;
  if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= SLIDE_IDS.length) return null;
  if (s.status !== 'waiting' && s.status !== 'live' && s.status !== 'ended') return null;
  if (typeof s.sessionId !== 'string' || s.sessionId.length > 64) return null;
  const u = s.unlocked as Record<string, unknown> | undefined;
  if (!u || !isBool(u.sandbox) || !isBool(u.dialectStudio) || !isBool(u.compilerJourney) || !isBool(u.certificate)) return null;
  let pushed: PushedCard | null = null;
  const p = s.pushedCard as Record<string, unknown> | null | undefined;
  if (p) {
    if (typeof p.id !== 'string' || p.id.length > 64 || typeof p.card !== 'number' || typeof p.at !== 'number') return null;
    // A card from a slide that no longer exists (older story) is simply dropped.
    if (SLIDE_IDS.includes(p.slide as SlideId) || p.slide === 'general') pushed = { id: p.id, slide: p.slide as SlideId | 'general', card: p.card, at: p.at };
  }
  return {
    sessionId: s.sessionId,
    status: s.status,
    slide: SLIDE_IDS[idx],
    slideIndex: idx,
    step: typeof s.step === 'number' && Number.isFinite(s.step) ? s.step : 0,
    unlocked: { sandbox: u.sandbox, dialectStudio: u.dialectStudio, compilerJourney: u.compilerJourney, certificate: u.certificate },
    pushedCard: pushed,
    panic: isBool(s.panic) ? s.panic : false,
    startedAt: typeof s.startedAt === 'number' ? s.startedAt : null,
    blackout: isBool(s.blackout) ? s.blackout : false,
    deck: s.deck === 'live' ? 'live' : 'original',
    preshow: s.preshow === 'cover' || s.preshow === 'blank' ? s.preshow : 'soon',
    updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : Date.now(),
  };
}

// ---- Speaker notes ---------------------------------------------------------
// The presenter's own edits of the notes (only the slides they changed). Sent
// only to authenticated control panels — never to phones or the projector.
export interface Notes { updatedAt: number; text: Partial<Record<SlideId, string>> }
export const NOTE_MAX = 4000;
export const emptyNotes = (): Notes => ({ updatedAt: 0, text: {} });

export function sanitizeNotes(raw: unknown): Notes | null {
  if (!raw || typeof raw !== 'object') return null;
  const n = raw as Record<string, unknown>;
  if (typeof n.updatedAt !== 'number' || !Number.isFinite(n.updatedAt)) return null;
  const t = n.text as Record<string, unknown> | undefined;
  if (!t || typeof t !== 'object') return null;
  const text: Notes['text'] = {};
  for (const id of SLIDE_IDS) {
    const v = t[id];
    if (typeof v === 'string') text[id] = v.slice(0, NOTE_MAX);
  }
  return { updatedAt: n.updatedAt, text };
}

// ---- Wire protocol -------------------------------------------------------

/** Messages sent by clients to the server. */
export type ClientMessage =
  | { t: 'hello'; role: 'phone' | 'present' }
  | { t: 'auth'; key: string }
  | { t: 'set'; key: string; state: LiveState }
  | { t: 'notes'; key: string; notes: Notes };

/** Messages sent by the server. */
export type ServerMessage =
  | { t: 'state'; state: LiveState }
  | { t: 'auth'; ok: boolean }
  | { t: 'stats'; phones: number }
  | { t: 'notes'; notes: Notes }
  | { t: 'error'; message: string };
