// Module 2: a Bulgarian line turns into Prism-style English SDEV, word by word.
import { useEffect, useState } from 'react';
import { useLang } from '../../i18n';
import { journeyFor } from '../../sdev/client';
import type { JourneyData } from '../../sdev/types';
import { DialectStage, JOURNEY_EXAMPLES } from './CompilerJourney';

export default function DialectAnim() {
  const { lang } = useLang();
  const [i, setI] = useState(2);
  const [data, setData] = useState<JourneyData | null>(null);
  const [sub, setSub] = useState(0);

  useEffect(() => {
    let alive = true;
    journeyFor(JOURNEY_EXAMPLES[i].bg).then((d) => { if (alive && d) { setData(d); setSub(0); } });
    return () => { alive = false; };
  }, [i]);

  useEffect(() => {
    if (!data?.dialect || sub >= data.dialect.pairs.length) return;
    const id = window.setTimeout(() => setSub(sub + 1), sub === 0 ? 600 : 900);
    return () => window.clearTimeout(id);
  }, [data, sub]);

  return (
    <div className="card">
      <div className="chips">
        {JOURNEY_EXAMPLES.map((ex, k) => (
          <button key={k} className={`chip ${k === i ? 'on' : ''}`} onClick={() => setI(k)}>{k + 1}. {ex.label[lang]}</button>
        ))}
      </div>
      {data && <DialectStage data={data} sub={sub} />}
      {data && sub >= (data.dialect?.pairs.length ?? 0) && (
        <>
          <div className="output"><div className="output-head">{lang === 'bg' ? 'Изход' : 'Output'}</div><pre className="output-lines">{data.output.join('\n')}</pre></div>
          <button className="btn btn-ghost" onClick={() => setSub(0)}>↺</button>
        </>
      )}
      <p className="note">{lang === 'bg' ? 'Преводът е по точни правила — от таблицата на българския език в SDEV, без ИИ.' : 'The translation follows exact rules — from SDEV’s Bulgarian keyword table, no AI.'}</p>
    </div>
  );
}
