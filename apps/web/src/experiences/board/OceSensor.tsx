// P2 · Mini OCE: a virtual temperature sensor. OCE (oce_sequence_rule /
// oce_sequence_next, the same calls as sdev-org/sdev examples/oce/
// arduino-temp-oce.sdev) finds the rule in the readings and predicts the next.
import { useEffect, useState } from 'react';
import { useLang } from '../../i18n';
import { playSdev } from '../../sdev/client';
import { CodeBlock } from '../../cards/CodeBlock';
import { award, noteRun } from '../../progress/progress';

const PRESETS = [
  { name: { bg: 'Затопля се', en: 'Warming' }, unit: '°C', values: [20, 23, 26, 29, 32, 35] },
  { name: { bg: 'Изстива', en: 'Cooling' }, unit: '°C', values: [30, 28, 26, 24, 22] },
  { name: { bg: 'Бактерии ×2', en: 'Bacteria ×2' }, unit: '', values: [2, 4, 8, 16, 32] },
  { name: { bg: 'Без ред', en: 'No pattern' }, unit: '°C', values: [18, 19, 21, 24, 28] },
];

const programFor = (vals: number[]) => `forge readings be [${vals.join(', ')}]
forge rule be oce_sequence_rule(readings)
forge nextTemp be oce_sequence_next(readings, rule)
speak(str(rule))
speak(str(nextTemp))`;

export default function OceSensor() {
  const { lang } = useLang();
  const [preset, setPreset] = useState(0);
  const [text, setText] = useState(PRESETS[0].values.join(', '));
  const [rule, setRule] = useState<string | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const vals = text.split(/[,\s]+/).map(Number).filter((n) => Number.isFinite(n)).slice(0, 12);

  useEffect(() => {
    if (vals.length < 3) { setRule(null); setNext(null); return; }
    let alive = true;
    setBusy(true);
    const id = window.setTimeout(async () => {
      const r = await playSdev(programFor(vals));
      if (!alive) return;
      setBusy(false);
      if (r.error || r.lines.length < 2) { setRule(null); setNext(null); return; }
      setRule(r.lines[0]);
      const found = !/none/.test(r.lines[0]);
      setNext(found ? Number(r.lines[1]) : null);
      noteRun({ ok: true });
      if (found) award('physicist');
    }, 250);
    return () => { alive = false; window.clearTimeout(id); };
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = next !== null ? [...vals, next] : vals;
  const min = Math.min(...all, 0);
  const max = Math.max(...all, 1);
  const W = 320, H = 150, P = 18;
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, all.length - 1);
  const y = (v: number) => H - P - ((v - min) * (H - 2 * P - 14)) / Math.max(1, max - min);
  const human = (r: string | null) => {
    if (!r) return lang === 'bg' ? 'Нужни са поне 3 отчитания.' : 'At least 3 readings are needed.';
    const m = /\[(add|mul|const),?\s*(-?[\d.]+)?\]/.exec(r);
    if (!m) return lang === 'bg' ? 'OCE не намери правило в тези числа — и честно казва това.' : 'OCE found no rule in these numbers — and says so honestly.';
    if (m[1] === 'add') return lang === 'bg' ? `Всяко отчитане е с ${m[2]} повече от предишното.` : `Each reading is ${m[2]} more than the one before.`;
    if (m[1] === 'mul') return lang === 'bg' ? `Всяко отчитане е ${m[2]} пъти предишното.` : `Each reading is ${m[2]} times the one before.`;
    return lang === 'bg' ? 'Стойността не се променя.' : 'The value does not change.';
  };

  return (
    <div className="oce">
      <div className="chips">
        {PRESETS.map((p, i) => <button key={i} className={`chip ${preset === i ? 'on' : ''}`} onClick={() => { setPreset(i); setText(p.values.join(', ')); }}>{p.name[lang]}</button>)}
      </div>
      <label className="dl-name">{lang === 'bg' ? 'Отчитания на сензора' : 'Sensor readings'}
        <input value={text} onChange={(e) => { setPreset(-1); setText(e.target.value); }} inputMode="decimal" />
      </label>
      <svg viewBox={`0 0 ${W} ${H}`} className="oce-chart" role="img" aria-label="chart">
        <polyline points={vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')} className="oce-line" />
        {next !== null && <line x1={x(vals.length - 1)} y1={y(vals[vals.length - 1])} x2={x(vals.length)} y2={y(next)} className="oce-pred-line" />}
        {vals.map((v, i) => <g key={i}><circle cx={x(i)} cy={y(v)} r={4.5} className="oce-dot" /><text x={x(i)} y={y(v) - 9} className="oce-t">{v}</text></g>)}
        {next !== null && <g className="oce-next"><circle cx={x(vals.length)} cy={y(next)} r={7} /><text x={x(vals.length)} y={y(next) - 12} className="oce-t strong">{next}</text></g>}
      </svg>
      <div className={`oce-result ${next !== null ? 'found' : ''}`} aria-live="polite">
        <span className="label">OCE {busy ? '…' : rule ?? ''}</span>
        <b>{human(rule)}</b>
        {next !== null && <span>{lang === 'bg' ? 'Предсказание за следващото:' : 'Prediction for the next one:'} <strong>{next}{PRESETS[preset]?.unit ?? ''}</strong></span>}
      </div>
      <CodeBlock code={programFor(vals)} />
      <p className="note">{lang === 'bg' ? 'Без обучение и без формули на ръка — OCE търси най-простото правило, което обяснява данните.' : 'No training and no hand-written formulas — OCE looks for the simplest rule that explains the data.'}</p>
    </div>
  );
}
