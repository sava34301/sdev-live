// Module 3: Time-Travel slider. Move it and see the variables at every step.
import { useEffect, useState } from 'react';
import { useLang } from '../../i18n';
import { journeyFor } from '../../sdev/client';
import type { JourneyData } from '../../sdev/types';
import { CodeBlock } from '../../cards/CodeBlock';

const PROGRAM = 'forge n be 1\ncycle n <= 8 ::\n  n be n * 2\n;;\nspeak(n)';

export default function TimeTravel() {
  const { lang } = useLang();
  const [data, setData] = useState<JourneyData | null>(null);
  const [pos, setPos] = useState(0);
  useEffect(() => { journeyFor(PROGRAM).then((d) => d && setData(d)); }, []);
  if (!data) return <div className="skeleton" style={{ height: 240 }} />;
  const step = data.steps[pos];
  const ins = data.instructions.find((i) => i.fn === step?.fn && i.ip === step?.ip);
  const line = ins?.line ?? 0;
  const outs = data.steps.slice(0, pos + 1).filter((s) => s.out !== undefined).map((s) => s.out);
  return (
    <div className="card timetravel">
      <div className="tt-code">
        {PROGRAM.split('\n').map((l, i) => (
          <div key={i} className={`tt-line ${i + 1 === line ? 'cur' : ''}`}><span className="ln-no">{i + 1}</span><CodeBlock code={l} /></div>
        ))}
      </div>
      <label className="tt-slider">
        <span>{lang === 'bg' ? 'Стъпка' : 'Step'} {pos + 1} / {data.steps.length}</span>
        <input type="range" min={0} max={data.steps.length - 1} value={pos} onChange={(e) => setPos(Number(e.target.value))} />
      </label>
      <dl className="tt-vars">
        {Object.entries(step?.vars ?? {}).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        {ins && <div><dt>{lang === 'bg' ? 'инструкция' : 'instruction'}</dt><dd className="mono">{ins.op} {ins.operand}</dd></div>}
      </dl>
      {outs.length > 0 && <pre className="output-lines">{outs.join('\n')}</pre>}
      <p className="note">{lang === 'bg' ? 'Като Time-Travel дебъгера в sdev.codes: връщаш се назад и виждаш стойностите във всяка стъпка.' : 'Like the Time-Travel debugger on sdev.codes: go back and see the values at every step.'}</p>
    </div>
  );
}
