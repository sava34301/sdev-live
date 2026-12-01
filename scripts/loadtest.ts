// Load test: N phones subscribe over WebSocket, the "control" changes slides,
// and we measure how long each change takes to reach every phone.
//
//   CONTROL_KEY=... npx tsx scripts/loadtest.ts [url] [phones] [changes]
//   e.g. npx tsx scripts/loadtest.ts ws://localhost:8787/ws 300 20
import WebSocket from 'ws';
import { initialState, type LiveState, type ServerMessage } from '../apps/web/src/shared/state.ts';

const url = process.argv[2] ?? 'ws://localhost:8787/ws';
const N = Number(process.argv[3] ?? 300);
const CHANGES = Number(process.argv[4] ?? 20);
const KEY = process.env.CONTROL_KEY ?? 'dev';

function open(): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

const t0 = Date.now();
const phones: WebSocket[] = [];
for (let i = 0; i < N; i += 50) {
  phones.push(...(await Promise.all(Array.from({ length: Math.min(50, N - i) }, open))));
}
console.log(`${N} phones connected in ${Date.now() - t0} ms`);

const control = await open();
const authed = new Promise<void>((resolve, reject) => {
  control.on('message', (raw) => {
    const m = JSON.parse(raw.toString()) as ServerMessage;
    if (m.t === 'auth') (m.ok ? resolve() : reject(new Error('bad CONTROL_KEY')));
    if (m.t === 'stats') console.log(`server counts ${m.phones} phones`);
  });
});
control.send(JSON.stringify({ t: 'auth', key: KEY }));
await authed;

let state: LiveState = { ...initialState('loadtest'), status: 'live' };
const latencies: number[] = [];
for (let c = 0; c < CHANGES; c++) {
  const idx = (c % 14) + 1;
  state = { ...state, slideIndex: idx, slide: (await import('../apps/web/src/shared/state.ts')).SLIDE_IDS[idx], updatedAt: Date.now() };
  const sent = performance.now();
  const arrived = phones.map((ws) => new Promise<number>((resolve) => {
    const on = (raw: WebSocket.RawData) => {
      const m = JSON.parse(raw.toString()) as ServerMessage;
      if (m.t === 'state' && m.state.updatedAt === state.updatedAt) {
        ws.off('message', on);
        resolve(performance.now() - sent);
      }
    };
    ws.on('message', on);
  }));
  control.send(JSON.stringify({ t: 'set', key: KEY, state }));
  const times = await Promise.all(arrived);
  latencies.push(Math.max(...times));
  await new Promise((r) => setTimeout(r, 100));
}
latencies.sort((a, b) => a - b);
const pct = (p: number) => latencies[Math.min(latencies.length - 1, Math.floor(p * latencies.length))].toFixed(1);
console.log(`slide change → last of ${N} phones: p50 ${pct(0.5)} ms · p95 ${pct(0.95)} ms · max ${latencies.at(-1)!.toFixed(1)} ms`);
const ok = latencies.at(-1)! < 300;
console.log(ok ? 'OK — every change reached every phone in under 300 ms' : 'SLOW — over 300 ms');

// Restore a clean session so a rehearsal doesn't start on a load-test state.
control.send(JSON.stringify({ t: 'set', key: KEY, state: initialState(process.env.SESSION_ID ?? 'jaa-2026') }));
await new Promise((r) => setTimeout(r, 200));
for (const ws of [...phones, control]) ws.close();
process.exit(ok ? 0 : 1);
