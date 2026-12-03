// Main-thread side of the SDEV worker: one warm worker, a 3 s time limit per
// request, and a fresh worker after a timeout.
import type { JourneyData, PlayResult, RunResult } from './types';

export const TIME_LIMIT_MS = 3000;

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function spawn(): Worker {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    if (e.data.error) p.reject(new Error(e.data.error));
    else p.resolve(e.data.result);
  };
  w.onerror = (e) => {
    for (const p of pending.values()) p.reject(new Error(e.message || 'worker error'));
    pending.clear();
    worker = null;
  };
  return w;
}

function call<T>(msg: { kind: string; code?: string; custom?: Record<string, string>; exact?: boolean }, limit = TIME_LIMIT_MS): Promise<T | 'timeout'> {
  worker ??= spawn();
  const w = worker;
  const id = nextId++;
  return new Promise<T | 'timeout'>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      w.terminate();
      if (worker === w) worker = null;
      for (const p of pending.values()) p.reject(new Error('restarted'));
      pending.clear();
      resolve('timeout');
    }, limit);
    pending.set(id, {
      resolve: (v) => { window.clearTimeout(timer); resolve(v as T); },
      reject: (e) => { window.clearTimeout(timer); reject(e); },
    });
    w.postMessage({ id, ...msg });
  });
}

/** Loads and parses the SDEV engine ahead of time so "Run" answers instantly. */
export function prewarm(): void {
  call<string>({ kind: 'ping' }, 15_000).catch(() => {});
}

export async function runSdev(code: string): Promise<RunResult> {
  try {
    const r = await call<RunResult>({ kind: 'run', code });
    if (r === 'timeout') return { ok: false, output: [], truncated: false, timeout: true };
    return r;
  } catch (e) {
    return { ok: false, output: [], truncated: false, error: { message: String((e as Error).message) } };
  }
}

export async function journeyFor(code: string, custom?: Record<string, string>): Promise<JourneyData | null> {
  try {
    const r = await call<JourneyData>({ kind: 'journey', code, custom });
    return r === 'timeout' ? null : r;
  } catch {
    return null;
  }
}

/** Prism v2 compiles with the self-hosted compiler first — give it longer. */
export const V2_LIMIT_MS = 12_000;

export async function playSdev(code: string, opts: { exact?: boolean } = {}): Promise<PlayResult> {
  const v2 = code.trimStart().startsWith('#!sdev v2');
  const empty: PlayResult = { lines: [], commands: [], ms: 0, edition: v2 ? 'v2' : 'v1', canonical: null, changed: false, notes: [] };
  try {
    const r = await call<PlayResult>({ kind: 'play', code, exact: opts.exact }, v2 ? V2_LIMIT_MS : TIME_LIMIT_MS);
    return r === 'timeout' ? { ...empty, timeout: true } : r;
  } catch (e) {
    return { ...empty, error: String((e as Error).message) };
  }
}

export async function prismTranslate(code: string): Promise<{ translated: string; language: string | null; pairs: { from: string; to: string }[] } | null> {
  try {
    const r = await call<{ translated: string; language: string | null; pairs: { from: string; to: string }[] }>({ kind: 'prism', code });
    return r === 'timeout' ? null : r;
  } catch {
    return null;
  }
}
