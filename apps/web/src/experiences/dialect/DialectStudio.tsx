// Big scene 2 (P1): make your own programming language in about a minute.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLang, useT } from '../../i18n';
import { runSdev, prewarm } from '../../sdev/client';
import type { RunResult } from '../../sdev/types';
import { OutputPanel } from '../sandbox/OutputPanel';
import { award, noteRun } from '../../progress/progress';
import { TranslationLines } from './TranslationLines';
import { BULGARIAN, ENGLISH, PROGRAM, SLOTS, SLOT_HELP, fileFor, pieces, translate, validate, type Slot, type Words } from './dialect';

const STORE = 'sdev-live:dialect';
type Base = { id: string; label: string; words: Words };

function load(): { name: string; words: Words } {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null');
    if (v?.words && SLOTS.every((s) => typeof v.words[s] === 'string')) return v;
  } catch { /* ignore */ }
  return { name: 'Моят SDEV', words: { ...BULGARIAN } };
}

export default function DialectStudio() {
  const t = useT();
  const { lang } = useLang();
  const initial = useMemo(load, []);
  const [name, setName] = useState(initial.name);
  const [words, setWords] = useState<Words>(initial.words);
  const [bases, setBases] = useState<Base[]>([
    { id: 'en', label: 'English', words: ENGLISH },
    { id: 'bg', label: 'Български', words: BULGARIAN },
  ]);
  const [flash, setFlash] = useState<Slot | null>(null);
  const [showTr, setShowTr] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const flashTimer = useRef<number>();

  useEffect(() => { prewarm(); }, []);

  // Other built-in languages, from SDEV's own keyword tables (loaded lazily).
  useEffect(() => {
    import('../../../../../vendor/sdev/src/lang/tools/translator').then(({ KEYWORD_TABLES }) => {
      const extra: Base[] = [];
      for (const [langName, table] of Object.entries(KEYWORD_TABLES as Record<string, Record<string, string>>)) {
        if (langName === 'Bulgarian') continue;
        const w = { ...ENGLISH };
        let ok = true;
        for (const s of SLOTS) {
          const found = Object.keys(table).find((k) => table[k] === s && /^[\p{L}_][\p{L}\p{N}_]*$/u.test(k));
          if (found) w[s] = found; else ok = false;
        }
        if (ok && Object.keys(validate(w)).length === 0) extra.push({ id: langName, label: langName, words: w });
      }
      setBases((b) => [...b.slice(0, 2), ...extra]);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify({ name, words })); } catch { /* ignore */ }
  }, [name, words]);

  const problems = validate(words);
  const valid = Object.keys(problems).length === 0;
  const program = translate(PROGRAM, ENGLISH, words);
  const english = translate(program, words, ENGLISH);

  const setWord = (s: Slot, v: string) => {
    setWords({ ...words, [s]: v });
    setResult(null);
    setFlash(s);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 900);
  };

  const run = async () => {
    setBusy(true);
    const r = await runSdev(english);
    setResult(r);
    setBusy(false);
    if (r.ok) { noteRun({ ok: true }); award('lang-maker'); }
  };

  const download = () => {
    const blob = new Blob([fileFor(name.trim() || 'my-sdev', words)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(name.trim() || 'my-sdev').replace(/[^\p{L}\p{N}_-]+/gu, '-')}.sdev`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  return (
    <div className="dialect">
      <section>
        <h3><span className="stepno">1</span> {t('dialectStep1')}</h3>
        <div className="chips scroll">
          {bases.map((b) => (
            <button key={b.id} className={`chip ${SLOTS.every((s) => words[s] === b.words[s]) ? 'on' : ''}`} onClick={() => { setWords({ ...b.words }); setResult(null); }}>{b.label}</button>
          ))}
        </div>
      </section>

      <section>
        <h3><span className="stepno">2</span> {t('dialectStep2')}</h3>
        <label className="dl-name">{t('dialectName')}<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
        <div className="word-cards">
          {SLOTS.map((s) => (
            <label key={s} className={`word-card ${problems[s] ? 'bad' : ''}`}>
              <span className="wc-top"><code>{s}</code><small>{SLOT_HELP[s][lang]}</small></span>
              <input value={words[s]} onChange={(e) => setWord(s, e.target.value)} maxLength={24} autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-invalid={!!problems[s]} />
              <span className="field-err" role="alert">{problems[s] ? t(problems[s]!) : ''}</span>
            </label>
          ))}
        </div>
      </section>

      <section>
        <h3><span className="stepno">3</span> {t('dialectStep3')}</h3>
        <label className="toggle"><input type="checkbox" checked={showTr} onChange={(e) => setShowTr(e.target.checked)} /> {t('showTranslation')}</label>
        <div className="dl-code">
          {showTr ? <TranslationLines code={program} words={words} /> : <Code code={program} words={words} flash={flash} />}
        </div>
      </section>

      <section>
        <h3><span className="stepno">4</span> {t('dialectStep4')}</h3>
        <button className="btn btn-run btn-big" disabled={!valid || busy} onClick={run}>▶ {busy ? t('running') : t('run')}</button>
        {result && <OutputPanel result={result} />}
      </section>

      <section>
        <h3><span className="stepno">5</span> {t('dialectStep5')}</h3>
        <button className="btn" disabled={!valid} onClick={download}>⤓ {t('download')}</button>
      </section>
    </div>
  );
}

function Code({ code, words, flash }: { code: string; words: Words; flash: Slot | null }) {
  return (
    <pre className="code">
      <code>
        {pieces(code, words).map((p, i) => p.slot
          ? <span key={i} className={`kw-slot s-${p.slot} ${flash === p.slot ? 'flash' : ''}`}>{p.text}</span>
          : <span key={i}>{p.text}</span>)}
      </code>
    </pre>
  );
}
