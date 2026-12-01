// "Make your own dialect": six keyword slots, exact token-by-token
// translation (no AI), validation rules from the spec.
import { BUILTINS, KEYWORDS } from '../../sdev/highlight';

export const SLOTS = ['forge', 'be', 'speak', 'iterate', 'through', 'conjure', 'yield'] as const;
export type Slot = (typeof SLOTS)[number];
export type Words = Record<Slot, string>;

export const ENGLISH: Words = { forge: 'forge', be: 'be', speak: 'speak', iterate: 'iterate', through: 'through', conjure: 'conjure', yield: 'yield' };
export const BULGARIAN: Words = { forge: 'изкова', be: 'бъде', speak: 'кажи', iterate: 'обходи', through: 'през', conjure: 'извикай', yield: 'върни' };

/** The program from scene 1 (main.sdev on slide 7). */
export const PROGRAM = 'conjure greet(who) ::\n  yield "Hello, " + who + "!"\n;;\nforge team be ["Ada", "Linus"]\niterate name through team ::\n  speak(greet(name))\n;;';
export const PROGRAM_NAMES = ['greet', 'who', 'team', 'name'];

export const SLOT_HELP: Record<Slot, { bg: string; en: string }> = {
  forge: { bg: 'създава променлива', en: 'creates a variable' },
  be: { bg: 'присвоява стойност', en: 'assigns a value' },
  speak: { bg: 'извежда текст', en: 'prints text' },
  iterate: { bg: 'обхожда списък…', en: 'goes through a list…' },
  through: { bg: '…през (кой списък)', en: '…through (which list)' },
  conjure: { bg: 'дефинира функция', en: 'defines a function' },
  yield: { bg: 'връща резултат', en: 'returns a result' },
};

// Words a dialect may not take: SDEV's English keywords and built-ins (the
// program is translated back to these before it runs) and the program's names.
const RESERVED = new Set([...KEYWORDS, ...BUILTINS].filter((w) => /^[a-z_]+$/.test(w)));

export type WordProblem = 'invalidEmpty' | 'invalidLong' | 'invalidChars' | 'invalidDuplicate' | 'invalidReserved';

export function validate(words: Words): Partial<Record<Slot, WordProblem>> {
  const out: Partial<Record<Slot, WordProblem>> = {};
  const seen = new Map<string, Slot>();
  for (const s of SLOTS) {
    const w = words[s].trim();
    if (!w) { out[s] = 'invalidEmpty'; continue; }
    if ([...w].length > 20) { out[s] = 'invalidLong'; continue; }
    if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(w)) { out[s] = 'invalidChars'; continue; }
    const lower = w.toLowerCase();
    if (seen.has(lower)) { out[s] = 'invalidDuplicate'; out[seen.get(lower)!] ??= 'invalidDuplicate'; continue; }
    seen.set(lower, s);
    const isOwn = lower === s;
    if (!isOwn && (RESERVED.has(lower) || PROGRAM_NAMES.includes(lower))) out[s] = 'invalidReserved';
  }
  return out;
}

export interface Piece { text: string; slot?: Slot }

/** Splits code into pieces, marking the six keyword slots (never inside strings). */
export function pieces(code: string, words: Words): Piece[] {
  const lookup = new Map<string, Slot>();
  for (const s of SLOTS) lookup.set(words[s], s);
  const out: Piece[] = [];
  const re = /("(?:[^"\\]|\\.)*")|([\p{L}_][\p{L}\p{N}_]*)|([^"\p{L}_]+)/gu;
  for (const m of code.matchAll(re)) {
    if (m[2] && lookup.has(m[2])) out.push({ text: m[2], slot: lookup.get(m[2]) });
    else out.push({ text: m[0] });
  }
  return out;
}

/** Rewrites code from one set of words to another, token by token. */
export function translate(code: string, from: Words, to: Words): string {
  return pieces(code, from).map((p) => (p.slot ? to[p.slot] : p.text)).join('');
}

export function fileFor(name: string, words: Words): string {
  const table = SLOTS.map((s) => `//   ${s.padEnd(8)} → ${words[s]}`).join('\n');
  return `#!dialect ${name}\n// ${name} — made at SDEV Live\n// Words:\n${table}\n\n${translate(PROGRAM, ENGLISH, words)}\n`;
}
