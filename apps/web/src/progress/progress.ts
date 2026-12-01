// A tiny store for the person's own progress (badges, quiz answers, solved
// challenges, languages tried). Saved in localStorage only.
import { useSyncExternalStore } from 'react';
import type { BadgeId } from './badges';

export interface Progress {
  badges: BadgeId[];
  /** quiz id → chosen option index and whether it was right */
  quiz: Record<string, { pick: number; ok: boolean }>;
  challenges: string[];
  langsRun: string[];
  /** Newest badge first, for the toast. */
  fresh: BadgeId[];
}

const KEY = 'sdev-live:progress';
const empty: Progress = { badges: [], quiz: {}, challenges: [], langsRun: [], fresh: [] };

function load(): Progress {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && Array.isArray(v.badges)) return { ...empty, ...v, fresh: [] };
  } catch { /* ignore */ }
  return empty;
}

let state: Progress = typeof localStorage === 'undefined' ? empty : load();
const listeners = new Set<() => void>();

function set(next: Progress) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify({ ...next, fresh: [] })); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}

export function useProgress(): Progress {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => state);
}

export function award(id: BadgeId) {
  if (state.badges.includes(id)) return;
  set({ ...state, badges: [...state.badges, id], fresh: [id, ...state.fresh] });
  try { navigator.vibrate?.([20, 40, 30]); } catch { /* ignore */ }
}

export function dismissFresh(id: BadgeId) {
  set({ ...state, fresh: state.fresh.filter((f) => f !== id) });
}

export function answerQuiz(id: string, pick: number, ok: boolean, total: number) {
  if (state.quiz[id]) return;
  const quiz = { ...state.quiz, [id]: { pick, ok } };
  set({ ...state, quiz });
  const answered = Object.values(quiz);
  if (answered.length >= 5) award('curious');
  if (answered.length >= total && answered.every((a) => a.ok)) award('quiz-master');
}

export function solveChallenge(id: string) {
  if (state.challenges.includes(id)) return;
  const challenges = [...state.challenges, id];
  set({ ...state, challenges });
  if (challenges.length >= 3) award('bug-hunter');
}

export function ranLanguage(lang: string) {
  if (state.langsRun.includes(lang)) return;
  const langsRun = [...state.langsRun, lang];
  set({ ...state, langsRun });
  if (langsRun.length >= 3) award('polyglot');
}

/** Awards for any successful run, based on what the program did. */
export function noteRun(r: { ok: boolean; canvas?: boolean; ino?: boolean; v2?: boolean; oce?: boolean }) {
  if (!r.ok) return;
  award('first-run');
  if (r.canvas) award('artist');
  if (r.ino) award('maker');
  if (r.v2) award('prism');
  if (r.oce) award('physicist');
}
