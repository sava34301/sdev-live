/// <reference lib="webworker" />
// Runs SDEV off the main thread. The page kills this worker if a program runs
// for more than 3 seconds, so an endless loop can never freeze the phone.
import { buildJourney, runProgram, translatePrism } from './engine';
import { play } from './playground';

export type WorkerRequest =
  | { id: number; kind: 'run'; code: string }
  | { id: number; kind: 'journey'; code: string; custom?: Record<string, string> }
  | { id: number; kind: 'prism'; code: string }
  | { id: number; kind: 'play'; code: string; exact?: boolean }
  | { id: number; kind: 'ping' };

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  try {
    if (req.kind === 'play') {
      (self as DedicatedWorkerGlobalScope).postMessage({ id: req.id, result: await play(req.code, { exact: req.exact }) });
      return;
    }
    if (req.kind === 'run') (self as DedicatedWorkerGlobalScope).postMessage({ id: req.id, result: runProgram(req.code) });
    else if (req.kind === 'journey') (self as DedicatedWorkerGlobalScope).postMessage({ id: req.id, result: buildJourney(req.code, req.custom) });
    else if (req.kind === 'prism') (self as DedicatedWorkerGlobalScope).postMessage({ id: req.id, result: translatePrism(req.code) });
    else (self as DedicatedWorkerGlobalScope).postMessage({ id: req.id, result: 'pong' });
  } catch (err) {
    (self as DedicatedWorkerGlobalScope).postMessage({ id: req.id, error: String((err as Error)?.message ?? err) });
  }
};
