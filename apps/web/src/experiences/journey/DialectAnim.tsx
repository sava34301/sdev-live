// Module 2 (P2): a line in Bulgarian becomes canonical Prism v2, word by word
// (SDEV's translator, exact rules, no AI) — then it runs on the WebAssembly
// seed VM through the self-hosted compiler.
import { useEffect, useState } from 'react';
import { useLang } from '../../i18n';
import { playSdev, prismTranslate } from '../../sdev/client';
import type { PlayResult } from '../../sdev/types';
import { noteRun } from '../../progress/progress';

export const PRISM_BG = [
  { label: { bg: 'Поздрав', en: 'Greeting' }, code: 'нека име бъде "Ана"\nкажи "Здравей, " + име' },
  { label: { bg: 'Цикъл', en: 'Loop' }, code: 'нека n бъде 1\nдокато n <= 3\n  кажи n * 2\n  нека n бъде n + 1\nкрай' },
  { label: { bg: 'Условие', en: 'Condition' }, code: 'нека t бъде 28\nако t > 25\n  кажи "горещо"\nиначе\n  кажи "приятно"\nкрай' },
];

type Tr = { translated: string; pairs: { from: string; to: string }[] };

export default function DialectAnim() {
  const { lang } = useLang();
  const [i, setI] = useState(0);
  const [tr, setTr] = useState<Tr | null>(null);
  const [sub, setSub] = useState(0);
  const [res, setRes] = useState<PlayResult | null>(null);
  const src = PRISM_BG[i].code;

  useEffect(() => {
    let alive = true;
    setTr(null); setSub(0); setRes(null);
    prismTranslate(src).then((t) => { if (alive && t) setTr(t); });
    return () => { alive = false; };
  }, [src]);

  const total = tr?.pairs.length ?? 0;
  useEffect(() => {
    if (!tr || sub > total) return;
    if (sub === total) {
      // All words translated: run it on the seed VM.
      playSdev(`#!sdev v2\n${src}`).then((r) => { setRes(r); noteRun({ ok: !r.error, v2: true }); });
      setSub(total + 1);
      return;
    }
    const id = window.setTimeout(() => setSub(sub + 1), sub === 0 ? 700 : 850);
    return () => window.clearTimeout(id);
  }, [tr, sub, total, src]);

  const done = new Map((tr?.pairs ?? []).slice(0, sub).map((p) => [p.from, p.to]));
  const current = tr?.pairs[sub - 1]?.from;
  const parts = src.split(/("(?:[^"\\]|\\.)*"|[\p{L}_][\p{L}\p{N}_]*)/u);
  return (
    <div className="card dialect-anim">
      <div className="chips">
        {PRISM_BG.map((ex, k) => <button key={k} className={`chip ${k === i ? 'on' : ''}`} onClick={() => setI(k)}>{k + 1}. {ex.label[lang]}</button>)}
      </div>
      <div className="da-label"><span className="label">Български</span><span className="label">→ Prism v2</span></div>
      <pre className="code big-code">
        {parts.map((w, k) => {
          const to = !w.startsWith('"') ? done.get(w) : undefined;
          return to ? <span key={k} className={`swap ${w === current ? 'flash' : ''}`}>{to}</span> : <span key={k}>{w}</span>;
        })}
      </pre>
      <ul className="pairs">
        {(tr?.pairs ?? []).map((p, k) => <li key={p.from} className={k < sub ? 'in' : 'out'}><span className="from">{p.from}</span><span aria-hidden="true">→</span><span className="to">{p.to}</span></li>)}
      </ul>
      {sub > total && tr && (
        <>
          <span className="label">↑ #!sdev v2 · {lang === 'bg' ? 'каноничен Prism v2' : 'canonical Prism v2'}</span>
          <div className="output">
            <div className="output-head">{lang === 'bg' ? 'WASM seed VM · изход' : 'WASM seed VM · output'}{res && <span className="ms">{res.ms.toFixed(0)} ms</span>}</div>
            {res ? <pre className="output-lines">{res.lines.map((l, k) => <span key={k} className="ol" style={{ animationDelay: `${k * 90}ms` }}>{l}</span>)}</pre> : <p className="muted">{lang === 'bg' ? 'Компилира се…' : 'Compiling…'}</p>}
            {res?.error && <p className="play-err">{res.error}</p>}
          </div>
          <button className="btn btn-ghost btn-small" onClick={() => { setSub(0); setRes(null); }}>↺ {lang === 'bg' ? 'Още веднъж' : 'Again'}</button>
        </>
      )}
      <p className="note">{lang === 'bg' ? 'Преводът е по точни правила — от таблицата на българския език в SDEV, без ИИ. После истинският компилатор на Prism v2 го пуска.' : 'The translation follows exact rules — SDEV’s Bulgarian table, no AI. Then the real Prism v2 compiler runs it.'}</p>
    </div>
  );
}
