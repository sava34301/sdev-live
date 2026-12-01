// P2 · Time-Travel slider: pick a program, play it or drag through time and
// see the variables, the current line and the output at every step.
import { useEffect, useState } from 'react';
import { useLang } from '../../i18n';
import { journeyFor } from '../../sdev/client';
import type { JourneyData } from '../../sdev/types';
import { CodeBlock } from '../../cards/CodeBlock';

export const TT_PROGRAMS = [
  { name: { bg: 'Удвояване', en: 'Doubling' }, code: 'forge n be 1\ncycle n <= 8 ::\n  n be n * 2\n;;\nspeak(n)' },
  { name: { bg: 'Функция', en: 'Function' }, code: 'conjure square(x) ::\n  yield x * x\n;;\nforge total be 0\nforge i be 1\ncycle i <= 3 ::\n  total be total + square(i)\n  i be i + 1\n;;\nspeak(total)' },
  { name: { bg: 'На български', en: 'In Bulgarian' }, code: 'изкова сума бъде 0\nизкова k бъде 1\nцикъл k <= 4 ::\n  сума бъде сума + k\n  k бъде k + 1\n;;\nкажи(сума)' },
];

export default function TimeTravel() {
  const { lang } = useLang();
  const [p, setP] = useState(0);
  const [data, setData] = useState<JourneyData | null>(null);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const program = TT_PROGRAMS[p].code;

  useEffect(() => {
    let alive = true;
    setData(null); setPos(0); setPlaying(false);
    journeyFor(program).then((d) => { if (alive && d) setData(d); });
    return () => { alive = false; };
  }, [program]);

  useEffect(() => {
    if (!playing || !data) return;
    if (pos >= data.steps.length - 1) { setPlaying(false); return; }
    const id = window.setTimeout(() => setPos(pos + 1), 260);
    return () => window.clearTimeout(id);
  }, [playing, pos, data]);

  const step = data?.steps[pos];
  const ins = data?.instructions.find((i) => i.fn === step?.fn && i.ip === step?.ip);
  const line = ins?.line ?? 0;
  const outs = data ? data.steps.slice(0, pos + 1).filter((s) => s.out !== undefined).map((s) => s.out) : [];
  return (
    <div className="timetravel">
      <div className="chips">
        {TT_PROGRAMS.map((t, i) => <button key={i} className={`chip ${i === p ? 'on' : ''}`} onClick={() => setP(i)}>{t.name[lang]}</button>)}
      </div>
      {!data ? <div className="skeleton" style={{ height: 220 }} /> : (
        <>
          <div className="tt-code">
            {program.split('\n').map((l, i) => (
              <div key={i} className={`tt-line ${i + 1 === line ? 'cur' : ''}`}><span className="ln-no">{i + 1}</span><CodeBlock code={l} /></div>
            ))}
          </div>
          <div className="tt-controls">
            <button className="btn btn-icon" onClick={() => { setPlaying(false); setPos(Math.max(0, pos - 1)); }} aria-label="back">⏮</button>
            <button className="btn btn-icon btn-primary" onClick={() => { if (pos >= data.steps.length - 1) setPos(0); setPlaying(!playing); }} aria-label={playing ? 'pause' : 'play'}>{playing ? '❚❚' : '▶'}</button>
            <button className="btn btn-icon" onClick={() => { setPlaying(false); setPos(Math.min(data.steps.length - 1, pos + 1)); }} aria-label="forward">⏭</button>
            <label className="tt-slider">
              <span>{lang === 'bg' ? 'Стъпка' : 'Step'} {pos + 1} / {data.steps.length}</span>
              <input type="range" min={0} max={data.steps.length - 1} value={pos} onChange={(e) => { setPlaying(false); setPos(Number(e.target.value)); }} />
            </label>
          </div>
          <dl className="tt-vars">
            {Object.entries(step?.vars ?? {}).map(([k, v]) => <div key={k}><dt>{k}</dt><dd key={`${k}-${v}`} className="tt-val">{v}</dd></div>)}
            {ins && <div><dt>{lang === 'bg' ? 'инструкция' : 'instruction'}</dt><dd className="mono">{ins.op} {ins.operand}</dd></div>}
            {step && step.fn !== 'main' && <div><dt>{lang === 'bg' ? 'вътре във' : 'inside'}</dt><dd className="mono">{data.instructions.find((i) => i.fn === step.fn && i.header)?.header ?? step.fn}()</dd></div>}
          </dl>
          <div className="output">
            <div className="output-head">{lang === 'bg' ? 'Изход до тази стъпка' : 'Output up to this step'}</div>
            <pre className="output-lines">{outs.map((o, i) => <span key={i} className="ol">{o}</span>)}</pre>
          </div>
        </>
      )}
      <p className="note">{lang === 'bg' ? 'Като Time-Travel дебъгера в sdev.codes: връщаш се назад и виждаш стойностите във всяка стъпка.' : 'Like the Time-Travel debugger on sdev.codes: go back and see the values at every step.'}</p>
    </div>
  );
}
