// Checks a challenge by running the person's code with the real SDEV.
import type { Localized } from '../../i18n';
import type { PlayResult } from '../../sdev/types';
import data from '@content/challenges.json';

export interface Challenge {
  id: string;
  title: Localized;
  goal: Localized;
  starter: string;
  hint: Localized;
  solution: string;
  check: { output?: string[]; append?: string; canvas?: string; mustUse?: string[]; mustNotUse?: string[] };
}
export const CHALLENGES = (data as { challenges: Challenge[] }).challenges;

/** The code that is actually run (some challenges append a call). */
export const codeToRun = (c: Challenge, code: string) => code + (c.check.append ?? '');

export type Verdict = { ok: true } | { ok: false; reason: 'error' | 'output' | 'canvas' | 'mustUse' | 'mustNotUse'; detail?: string };

export function verdict(c: Challenge, code: string, r: PlayResult): Verdict {
  if (r.error || r.timeout) return { ok: false, reason: 'error', detail: r.error ?? 'timeout' };
  const words = code.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  for (const alt of c.check.mustUse ?? []) {
    if (!alt.split('|').some((w) => new RegExp(`(^|[^\\p{L}_])${w}([^\\p{L}_]|$)`, 'u').test(words))) return { ok: false, reason: 'mustUse', detail: alt.replace(/\|/g, ' / ') };
  }
  for (const w of c.check.mustNotUse ?? []) {
    if (new RegExp(`(^|[^\\p{L}_])${w}([^\\p{L}_]|$)`, 'u').test(words)) return { ok: false, reason: 'mustNotUse', detail: w };
  }
  if (c.check.output && JSON.stringify(r.lines.map((l) => l.trimEnd())) !== JSON.stringify(c.check.output)) {
    return { ok: false, reason: 'output', detail: r.lines.join('\n') };
  }
  if (c.check.canvas && !r.commands.some((cmd) => cmd.type === c.check.canvas)) return { ok: false, reason: 'canvas' };
  return { ok: true };
}
