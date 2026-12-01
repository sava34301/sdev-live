// Animation of the slide "Компилира сам себе си": seed → stage1 → stage2 →
// cmp, then a counter to 88 passing checks. Nothing is executed here.
import { useEffect, useState } from 'react';
import { useLang, useT } from '../../i18n';

const STEPS = [
  { tag: { bg: 'Етап 0', en: 'Stage 0' }, cmd: 'sdev-seed.wasm', note: { bg: 'семенна VM на WebAssembly Text', en: 'seed VM in WebAssembly Text' } },
  { tag: { bg: 'Етап 1', en: 'Stage 1' }, cmd: 'sdev build compiler.sdev', note: { bg: 'компилира собствения си код', en: 'compiles its own code' } },
  { tag: { bg: 'Етап 2', en: 'Stage 2' }, cmd: './stage1 compiler.sdev', note: { bg: 'новият компилатор го прави отново', en: 'the new compiler does it again' } },
  { tag: { bg: 'Проверка', en: 'Check' }, cmd: 'cmp stage1 stage2', note: { bg: 'идентични — всеки байт', en: 'identical — every byte' } },
];
const TOTAL = 88;

export default function SelfHost() {
  const t = useT();
  const { lang } = useLang();
  const [step, setStep] = useState(0);
  const [checks, setChecks] = useState(0);
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (reduced) { setStep(STEPS.length); setChecks(TOTAL); return; }
    if (step < STEPS.length) {
      const id = window.setTimeout(() => setStep(step + 1), step === 0 ? 300 : 1100);
      return () => window.clearTimeout(id);
    }
    if (checks < TOTAL) {
      const id = window.setTimeout(() => setChecks(Math.min(TOTAL, checks + 2)), 28);
      return () => window.clearTimeout(id);
    }
  }, [step, checks, reduced]);

  return (
    <div className="selfhost">
      <h3>{t('selfCompileTitle')}</h3>
      <ol className="sh-steps">
        {STEPS.map((s, i) => (
          <li key={i} className={`${i < step ? 'in' : 'out'} ${i === STEPS.length - 1 && step >= STEPS.length ? 'ok' : ''}`}>
            <span className="sh-tag">{s.tag[lang]}</span>
            <code>{s.cmd}</code>
            <span className="sh-note">{s.note[lang]}</span>
          </li>
        ))}
      </ol>
      <div className={`sh-count ${checks === TOTAL ? 'done' : ''}`} aria-live="polite">
        <span className="num">{checks}</span>
        <span>/ {TOTAL} {t('checksPassed')}</span>
      </div>
      <p className="sh-targets">→ WebAssembly · Linux · Windows .exe · WASI 0.2</p>
    </div>
  );
}
