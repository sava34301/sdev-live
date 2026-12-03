// The same runner as the sdev.codes home page playground
// (sdev-org/sdev: src/components/home/engine.ts), running in the phone's
// worker: Classic v1 with Canvas 2D, No-Syntax via understander.sdev, sdev:ai
// (!#ai), Prism v2 on the WebAssembly seed VM, and `board` blocks → Arduino C++.
import { Lexer } from '@/lang/core/lexer';
import { Parser } from '@/lang/core/parser';
import { Interpreter } from '@/lang/runtime/interpreter';
import { executeV2 } from '@/lang/runtime/executor';
import { SdevError } from '@/lang/core/errors';
import { understand, isAiDialect, aiToSdev, asWritten, parses } from '@/lang/agent';
import { stripBoardBlocks } from '@/lang/hardware/strip';
import { extractBoardBlock, transpileBoard } from '@/lang/hardware/transpile';
import { findBoardById, BOARDS } from '@/lang/hardware/board-db';
import { createGraphicsBuiltins, type TurtleState } from '@/lang/stdlib/graphics';
import type { Edition, PlayResult, PlayNote, GfxCommand } from './types';

const MAX_LINES = 500;
const MAX_COMMANDS = 20_000;

function v1(source: string): { lines: string[]; commands: GfxCommand[]; error?: string } {
  const lines: string[] = [];
  const commands: GfxCommand[] = [];
  let turtle: TurtleState = { x: 200, y: 200, angle: -90, penDown: true, color: '#0A714E', width: 2 };
  try {
    const cleaned = stripBoardBlocks(source);
    if (!cleaned.trim()) return { lines, commands };
    const ast = new Parser(new Lexer(cleaned, { sourceLanguage: 'auto' }).tokenize()).parse();
    const it = new Interpreter((msg: string) => {
      if (lines.length < MAX_LINES) lines.push(msg);
    });
    const env = it.getGlobalEnv();
    createGraphicsBuiltins(
      (c) => { if (commands.length < MAX_COMMANDS) commands.push(c as GfxCommand); },
      () => turtle,
      (s) => { turtle = { ...turtle, ...s }; },
    ).forEach((fn, name) => env.define(name, fn));
    it.interpret(ast);
    return { lines, commands };
  } catch (e) {
    return { lines, commands, error: e instanceof SdevError || e instanceof Error ? e.message : String(e) };
  }
}

function boardCpp(source: string): { ino: string | null; board: string | null } {
  const blk = extractBoardBlock(source);
  if (!blk) return { ino: null, board: null };
  const board = findBoardById(blk.boardId) ?? BOARDS[0];
  return board ? { ino: transpileBoard(blk, board).ino, board: board.label } : { ino: null, board: null };
}

const aiNote: PlayNote = { line: 1, from: '!#ai', to: 'canonical sdev', why: 'translated deterministically by lang/agent/ai-dialect.sdev' };

function finish(r: { lines: string[]; commands: GfxCommand[]; error?: string }, t0: number, extra: Partial<PlayResult>): PlayResult {
  return { lines: r.lines, commands: r.commands, error: r.error, ms: performance.now() - t0, edition: 'v1', canonical: null, changed: false, notes: [], ...extra };
}

/** Runs any edition. Prism v2 is async (self-hosted compiler on the seed VM). */
export async function play(code: string, opts: { exact?: boolean } = {}): Promise<PlayResult> {
  const t0 = performance.now();
  const hw = boardCpp(code);
  const extra = { ino: hw.ino, board: hw.board };
  if (code.trimStart().startsWith('#!sdev v2')) {
    try {
      const r = await executeV2(code, { agent: false });
      return { lines: r.output.slice(0, MAX_LINES), commands: [], error: r.success ? undefined : (r.error ?? 'Prism v2 execution failed'), ms: performance.now() - t0, edition: 'v2', canonical: null, changed: false, notes: [], ...extra };
    } catch (e) {
      return { lines: [], commands: [], error: e instanceof Error ? e.message : String(e), ms: performance.now() - t0, edition: 'v2', canonical: null, changed: false, notes: [], ...extra };
    }
  }
  // Exact (Classic v1 sandbox): run the file as written, so errors point at the author's own lines.
  if (opts.exact) return finish(v1(code), t0, { edition: 'v1', canonical: code, ...extra });
  const ai = isAiDialect(code);
  if (ai) {
    const canon = aiToSdev(code);
    const r = v1(canon);
    if (!r.error) return finish(r, t0, { edition: 'ai', canonical: canon, changed: true, notes: [aiNote], ...extra });
  }
  const written = asWritten(code);
  const u = understand(code);
  const notes: PlayNote[] = (u.notes ?? []).map((n: { line: number; from: string; to: string; why: string }) => ({ line: n.line, from: n.from, to: n.to, why: n.why }));
  if (!ai && !u.changed) return finish(v1(written), t0, { edition: 'v1', canonical: written, ...extra });
  const first = v1(u.source);
  if (!first.error) return finish(first, t0, { edition: ai ? 'ai' : 'nosyntax', canonical: u.source, changed: true, notes, ...extra });
  // asWritten(): if the rule reading broke a valid program, run the author's file.
  if (!ai && parses(written)) {
    const fallback = v1(written);
    if (!fallback.error) return finish(fallback, t0, { edition: 'v1', canonical: written, ...extra });
  }
  return finish(first, t0, { edition: ai ? 'ai' : u.changed ? 'nosyntax' : 'v1', canonical: u.source, changed: u.changed || ai, notes, ...extra });
}

export function detectEdition(code: string): Edition {
  if (code.trimStart().startsWith('#!sdev v2')) return 'v2';
  if (isAiDialect(code)) return 'ai';
  return understand(code).changed ? 'nosyntax' : 'v1';
}
