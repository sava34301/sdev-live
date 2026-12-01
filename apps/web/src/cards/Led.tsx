// Personal LED simulator: three lines of SDEV, one button, one LED.
import { useState } from 'react';
import { useLang } from '../i18n';
import { CodeBlock } from './CodeBlock';

export function Led() {
  const { lang } = useLang();
  const [on, setOn] = useState(false);
  const code = `board "uno" {\n  conjure setup() {\n    pin 13 be output\n    pin 13 write ${on ? 'high' : 'low'}\n  }\n}`;
  return (
    <article className="card card-led">
      <h3>{lang === 'bg' ? 'Твоят светодиод' : 'Your LED'}</h3>
      <div className="led-row">
        <div className={`led ${on ? 'on' : ''}`} aria-label={on ? 'LED on' : 'LED off'} role="img">
          <span className="led-bulb" />
          <span className="led-legs" />
        </div>
        <button className="btn" aria-pressed={on} onClick={() => setOn((v) => !v)}>
          {on ? (lang === 'bg' ? 'Изгаси' : 'Turn off') : (lang === 'bg' ? 'Запали' : 'Turn on')}
        </button>
      </div>
      <CodeBlock code={code} />
      <p className="note">{lang === 'bg' ? 'Симулация — в SDEV същите думи управляват истинска платка (pin 13 на Arduino Uno).' : 'A simulation — in SDEV the same words drive a real board (pin 13 on an Arduino Uno).'}</p>
    </article>
  );
}
