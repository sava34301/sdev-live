// Sandbox modes and their starter files (kept apart from the editor so the
// tests can run every starter with the real SDEV).
import { EXAMPLES } from './examples';
import { ALL_EXAMPLES } from '../playground/examples';
import { ENGLISH, PROGRAM, SLOTS, translate, validate, type Words } from '../dialect/dialect';

export type Mode = 'v1' | 'v2' | 'nosyntax' | 'dialect';
export interface File { name: string; code: string }

const example = (id: string) => ALL_EXAMPLES.find((e) => e.id === id)!.code;

export const MODES: Record<Mode, { label: { bg: string; en: string }; badge: string; about: { bg: string; en: string }; symbols: string[] }> = {
  v1: {
    label: { bg: 'Classic v1', en: 'Classic v1' }, badge: 'CLASSIC V1 · INTERPRETER',
    about: { bg: 'Блокове с :: и ;; — ключовите думи могат да са на английски или български.', en: 'Blocks with :: and ;; — keywords in English or Bulgarian.' },
    symbols: ['::', ';;', '"', '(', ')', '+', '->'],
  },
  v2: {
    label: { bg: 'Prism v2', en: 'Prism v2' }, badge: 'PRISM V2 · WASM SEED VM',
    about: { bg: 'Чист английски: to … with … end, без скоби и ;;. Компилира се от самохостващия се компилатор и върви на sdev-seed.wasm.', en: 'Plain English: to … with … end, no braces or ;;. Compiled by the self-hosted compiler, run on sdev-seed.wasm.' },
    symbols: ['set ', 'to ', 'say ', 'end', '"', '+', '(', ')'],
  },
  nosyntax: {
    label: { bg: 'Без синтаксис', en: 'No-Syntax' }, badge: 'NO-SYNTAX · UNDERSTANDER.SDEV',
    about: { bg: 'Пиши свободно — на обикновен английски или по навик от Python/JS. understander.sdev го превръща в истински код; виж „Как го разбра SDEV“.', en: 'Write freely — plain English or Python/JS habits. understander.sdev turns it into real code; see “How SDEV read it”.' },
    symbols: ['"', '(', ')', ':', '=', '+'],
  },
  dialect: {
    label: { bg: 'Моят диалект', en: 'My dialect' }, badge: 'PERSONAL DIALECT · → SDEV',
    about: { bg: 'Твоите думи от „Създай свой диалект“. Преди пускане се превеждат по точни правила към SDEV — виж „Превод“.', en: 'Your words from “Make your own dialect”. Before running they are translated by exact rules to SDEV — see “Translation”.' },
    symbols: ['::', ';;', '"', '(', ')', '+'],
  },
};

export const STARTERS: Record<Exclude<Mode, 'dialect'>, File[]> = {
  v1: [
    { name: EXAMPLES[0].file, code: EXAMPLES[0].code },
    { name: EXAMPLES[1].file, code: EXAMPLES[1].code },
    { name: 'canvas.sdev', code: example('canvas') },
  ],
  v2: [
    { name: 'greet.sdev', code: example('slide5-v2') },
    { name: 'factorial.sdev', code: example('v2-factorial') },
    { name: 'prism-bg.sdev', code: example('bg-v2') },
  ],
  nosyntax: [
    { name: 'plain.sdev', code: 'output Hello\nname1 will be Twenty\nterminal name1' },
    { name: 'python-habits.sdev', code: example('no-syntax') },
    { name: 'sdev-ai.sdev', code: example('compact-ai') },
  ],
};

export function loadDialect(): { name: string; words: Words } | null {
  try {
    const v = JSON.parse(localStorage.getItem('sdev-live:dialect') ?? 'null');
    if (v?.words && SLOTS.every((k) => typeof v.words[k] === 'string') && Object.keys(validate(v.words)).length === 0) return v;
  } catch { /* ignore */ }
  return null;
}
export function dialectFiles(words: Words): File[] {
  return [
    { name: 'моят-диалект.sdev', code: translate(PROGRAM, ENGLISH, words) },
    { name: 'нова.sdev', code: `${words.forge} x ${words.be} 6\n${words.forge} y ${words.be} 7\n${words.speak}("x * y = " + x * y)\n` },
  ];
}

