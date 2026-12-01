// "Предизвикателства": small coding tasks, checked by running real SDEV.
import { useEffect, useRef, useState } from 'react';
import type { EditorView } from '@codemirror/view';
import { pick, useLang } from '../../i18n';
import { playSdev, prewarm } from '../../sdev/client';
import type { PlayResult } from '../../sdev/types';
import { createEditor, insertText, setDoc } from '../sandbox/editor';
import { canvasSize, drawCommands } from '../../cards/canvasDraw';
import { CHALLENGES, codeToRun, verdict, type Challenge, type Verdict } from './check';
import { noteRun, solveChallenge, useProgress } from '../../progress/progress';
import { Burst } from '../../progress/Burst';

const STORE = (id: string) => `sdev-live:challenge:${id}`;

export default function Challenges({ initial }: { initial?: string }) {
  const { lang } = useLang();
  const progress = useProgress();
  const [open, setOpen] = useState<Challenge | null>(() => CHALLENGES.find((c) => c.id === initial) ?? null);
  if (open) return <ChallengeView c={open} onBack={() => setOpen(null)} onNext={() => {
    const i = CHALLENGES.findIndex((x) => x.id === open.id);
    setOpen(CHALLENGES[(i + 1) % CHALLENGES.length]);
  }} />;
  const done = progress.challenges.length;
  return (
    <div className="challenges">
      <div className="ch-head">
        <span className="label">§ {lang === 'bg' ? 'Предизвикателства' : 'Challenges'}</span>
        <div className="ch-meter" aria-label={`${done} / ${CHALLENGES.length}`}>
          <span style={{ width: `${(done / CHALLENGES.length) * 100}%` }} />
        </div>
        <p className="muted">{lang === 'bg' ? `Решени ${done} от ${CHALLENGES.length}. Всяко решение се проверява от истинския SDEV.` : `${done} of ${CHALLENGES.length} solved. Every answer is checked by the real SDEV.`}</p>
      </div>
      <ol className="ch-list">
        {CHALLENGES.map((c, i) => {
          const solved = progress.challenges.includes(c.id);
          return (
            <li key={c.id}>
              <button className={`ch-item ${solved ? 'solved' : ''}`} onClick={() => setOpen(c)}>
                <span className="ch-n">{solved ? '✓' : String(i + 1).padStart(2, '0')}</span>
                <span className="ch-main"><b>{pick(c.title, lang)}</b><small>{pick(c.goal, lang)}</small></span>
                <span aria-hidden="true">→</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ChallengeView({ c, onBack, onNext }: { c: Challenge; onBack: () => void; onNext: () => void }) {
  const { lang } = useLang();
  const progress = useProgress();
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [res, setRes] = useState<PlayResult | null>(null);
  const [v, setV] = useState<Verdict | null>(null);
  const [fails, setFails] = useState(0);
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const runRef = useRef<() => void>(() => {});

  const run = async () => {
    const code = viewRef.current?.state.doc.toString() ?? '';
    setBusy(true);
    const r = await playSdev(codeToRun(c, code));
    const verdictNow = verdict(c, code, r);
    setRes(r);
    setV(verdictNow);
    setBusy(false);
    noteRun({ ok: !r.error && !r.timeout, canvas: r.commands.length > 0 });
    if (verdictNow.ok) solveChallenge(c.id);
    else setFails((f) => f + 1);
  };
  runRef.current = run;

  useEffect(() => {
    prewarm();
    let saved: string | null = null;
    try { saved = localStorage.getItem(STORE(c.id)); } catch { /* ignore */ }
    const view = createEditor(hostRef.current!, saved ?? c.starter, (code) => {
      try { localStorage.setItem(STORE(c.id), code); } catch { /* ignore */ }
      setV(null);
    }, () => runRef.current());
    viewRef.current = view;
    setRes(null); setV(null); setFails(0); setHint(false);
    return () => view.destroy();
  }, [c]);

  useEffect(() => {
    if (res?.commands.length && canvasRef.current) {
      const s = canvasSize(res.commands);
      canvasRef.current.width = s.width; canvasRef.current.height = s.height;
      drawCommands(canvasRef.current, res.commands);
    }
  }, [res]);

  const reason = (x: Verdict) => {
    if (x.ok) return '';
    const bg = { error: 'Програмата спря с грешка:', output: 'Изходът още не е какъвто трябва. Получи се:', canvas: 'Не виждам кръг на платното.', mustUse: 'Използвай:', mustNotUse: 'Не използвай:' };
    const en = { error: 'The program stopped with an error:', output: 'The output is not right yet. You got:', canvas: "I don't see a circle on the canvas.", mustUse: 'Use:', mustNotUse: "Don't use:" };
    return (lang === 'bg' ? bg : en)[x.reason];
  };

  return (
    <div className="challenge">
      <button className="btn btn-ghost btn-small" onClick={onBack}>← {lang === 'bg' ? 'Всички' : 'All'}</button>
      <h2 className="display ch-title">{pick(c.title, lang)}{progress.challenges.includes(c.id) && <span className="badge">✓ {lang === 'bg' ? 'решено' : 'solved'}</span>}</h2>
      <p className="ch-goal">{pick(c.goal, lang)}</p>
      <div className="play-frame">
        <div className="play-bar">
          <span className="play-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="play-edition">{c.id}.sdev</span>
          <button className="play-run" disabled={busy} onClick={run}>{busy ? '…' : lang === 'bg' ? '▶ Провери' : '▶ Check'}</button>
        </div>
        <div ref={hostRef} className="play-editor" />
        <div className="symbol-bar ink">
          {['::', ';;', '"', '(', ')', '+'].map((s) => (
            <button key={s} className="sym" onMouseDown={(e) => e.preventDefault()} onClick={() => viewRef.current && insertText(viewRef.current, s)}>{s}</button>
          ))}
        </div>
        {res && (
          <div className="play-out">
            {res.commands.length > 0 && <canvas ref={canvasRef} className="play-canvas" />}
            {res.lines.length > 0 && <pre className="output-lines">{res.lines.map((l, i) => <span key={i} className="ol">{l}</span>)}</pre>}
          </div>
        )}
      </div>
      {v && v.ok && (
        <div className="ch-win" role="status">
          <Burst />
          <strong>{lang === 'bg' ? 'Браво! Решено.' : 'Well done! Solved.'}</strong>
          <button className="btn btn-primary" onClick={onNext}>{lang === 'bg' ? 'Следващото →' : 'Next →'}</button>
        </div>
      )}
      {v && !v.ok && (
        <div className="output-error ch-fail" role="status">
          <strong>{reason(v)}</strong>
          {v.detail && <code>{v.detail}</code>}
        </div>
      )}
      <div className="ch-help">
        <button className="btn btn-small" onClick={() => setHint(true)}>💡 {lang === 'bg' ? 'Подсказка' : 'Hint'}</button>
        <button className="btn btn-small btn-ghost" onClick={() => viewRef.current && setDoc(viewRef.current, c.starter)}>↺ {lang === 'bg' ? 'Начало' : 'Reset'}</button>
        {fails >= 2 && <button className="btn btn-small btn-ghost" onClick={() => viewRef.current && setDoc(viewRef.current, c.solution)}>{lang === 'bg' ? 'Покажи решение' : 'Show solution'}</button>}
      </div>
      {hint && <p className="note ch-hint">{pick(c.hint, lang)}</p>}
    </div>
  );
}
