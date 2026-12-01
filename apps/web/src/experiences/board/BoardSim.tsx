// P2 · Virtual board: runs a `board` block on SDEV's own in-browser hardware
// simulator (sdev-org/sdev: src/lang/hardware/simulator.ts) — real setup()/
// loop() steps, real pin states, real delay timing and Serial output.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createHardwareSimState, stepHardwareSimulator, type HardwareSimState } from '@/lang/hardware/simulator';
import { extractBoardBlock, transpileBoard } from '@/lang/hardware/transpile';
import { findBoardById, BOARDS } from '@/lang/hardware/board-db';
import { useLang } from '../../i18n';
import { CodeBlock } from '../../cards/CodeBlock';
import { award, noteRun } from '../../progress/progress';

const PROGRAMS = {
  blink: {
    name: { bg: 'Мигащ светодиод', en: 'Blink' },
    leds: [{ pin: '13', color: '#FF3B30', label: 'D13' }],
    code: (ms: number) => `board "uno" {
  conjure setup() {
    pin 13 be output
    serial begin 9600
  }

  conjure loop() {
    pin 13 write high
    serial println "ON"
    wait ${ms}
    pin 13 write low
    serial println "OFF"
    wait ${ms}
  }
}`,
  },
  traffic: {
    name: { bg: 'Светофар', en: 'Traffic light' },
    leds: [{ pin: '13', color: '#FF3B30', label: 'D13' }, { pin: '12', color: '#FFC21A', label: 'D12' }, { pin: '11', color: '#1DD15F', label: 'D11' }],
    code: (ms: number) => `board "uno" {
  conjure setup() {
    pin 13 be output
    pin 12 be output
    pin 11 be output
    serial begin 9600
  }

  conjure loop() {
    pin 13 write high
    serial println "СТОП"
    wait ${ms * 2}
    pin 13 write low
    pin 12 write high
    serial println "ВНИМАНИЕ"
    wait ${Math.round(ms * 0.8)}
    pin 12 write low
    pin 11 write high
    serial println "ТРЪГВАЙ"
    wait ${ms * 2}
    pin 11 write low
  }
}`,
  },
} as const;
type ProgId = keyof typeof PROGRAMS;

export default function BoardSim() {
  const { lang } = useLang();
  const [prog, setProg] = useState<ProgId>('blink');
  const [ms, setMs] = useState(500);
  const [running, setRunning] = useState(true);
  const [showCpp, setShowCpp] = useState(false);
  const code = PROGRAMS[prog].code(ms);
  const [sim, setSim] = useState<HardwareSimState>(() => createHardwareSimState(code));
  const simRef = useRef(sim);
  simRef.current = sim;

  const cpp = useMemo(() => {
    const blk = extractBoardBlock(code);
    const board = blk ? findBoardById(blk.boardId) ?? BOARDS[0] : null;
    return blk && board ? transpileBoard(blk, board).ino : '';
  }, [code]);

  useEffect(() => {
    setSim(createHardwareSimState(code));
    noteRun({ ok: true, ino: true });
    award('maker');
  }, [code]);

  // Step in real time: a delay(…) instruction really waits that long.
  useEffect(() => {
    if (!running) return;
    let t = 0;
    const tick = () => {
      const prev = simRef.current;
      const next = stepHardwareSimulator(prev);
      setSim(next);
      const waited = next.elapsedMs - prev.elapsedMs;
      t = window.setTimeout(tick, waited > 0 ? waited : 140);
    };
    t = window.setTimeout(tick, 200);
    return () => window.clearTimeout(t);
  }, [running, code]);

  const cursor = sim.setupDone ? (sim.loopCursor + sim.loopInstructions.length - 1) % Math.max(1, sim.loopInstructions.length) : -1;
  const current = cursor >= 0 ? sim.loopInstructions[cursor]?.raw : 'setup()';
  return (
    <div className="boardsim">
      <div className="chips">
        {(Object.keys(PROGRAMS) as ProgId[]).map((id) => (
          <button key={id} className={`chip ${prog === id ? 'on' : ''}`} onClick={() => setProg(id)}>{PROGRAMS[id].name[lang]}</button>
        ))}
      </div>
      <div className="pcb" role="img" aria-label={sim.boardLabel}>
        <div className="pcb-top"><span>{sim.boardLabel}</span><span className="pcb-usb" /></div>
        <div className="pcb-leds">
          {PROGRAMS[prog].leds.map((l) => {
            const on = !!sim.pins[l.pin]?.digital;
            return (
              <div key={l.pin} className={`pcb-led ${on ? 'on' : ''}`} style={{ '--led': l.color } as React.CSSProperties}>
                <i /><span>{l.label}</span>
              </div>
            );
          })}
        </div>
        <div className="pcb-chip">ATmega328P</div>
        <div className="pcb-meta">
          <span>⏱ {(sim.elapsedMs / 1000).toFixed(1)} s</span>
          <span>loop #{sim.cycleCount}</span>
          <code>{current}</code>
        </div>
      </div>
      <label className="tt-slider">
        <span>wait {ms} ms</span>
        <input type="range" min={100} max={1000} step={50} value={ms} onChange={(e) => setMs(Number(e.target.value))} />
      </label>
      <div className="serial">
        <div className="output-head">Serial · 9600 baud</div>
        <pre className="output-lines">{sim.serialLog.slice(-6).map((l, i) => <span key={`${sim.serialLog.length}-${i}`} className="ol">{l}</span>)}</pre>
      </div>
      <div className="chips">
        <button className="btn btn-small" onClick={() => setRunning((r) => !r)}>{running ? '❚❚' : '▶'} {running ? (lang === 'bg' ? 'Пауза' : 'Pause') : (lang === 'bg' ? 'Пусни' : 'Run')}</button>
        <button className="btn btn-small" onClick={() => { setRunning(false); setSim(stepHardwareSimulator(simRef.current)); }}>{lang === 'bg' ? 'Стъпка' : 'Step'} ⏭</button>
        <button className="btn btn-small btn-ghost" onClick={() => setShowCpp((v) => !v)}>{showCpp ? 'SDEV' : 'Arduino C++'}</button>
      </div>
      {showCpp ? <pre className="code play-cpp">{cpp}</pre> : <CodeBlock code={code} />}
      <p className="note">{lang === 'bg' ? 'Това е симулаторът на SDEV от sdev.codes — същият код може да се качи на истинска платка през браузъра.' : 'This is SDEV’s simulator from sdev.codes — the same code can be uploaded to a real board from the browser.'}</p>
    </div>
  );
}
