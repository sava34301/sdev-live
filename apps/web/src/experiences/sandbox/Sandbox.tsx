// Big scene 1: a phone-friendly SDEV editor with the two examples from slide 7.
import { useEffect, useRef, useState } from 'react';
import type { EditorView } from '@codemirror/view';
import { useT } from '../../i18n';
import { runSdev, prewarm } from '../../sdev/client';
import type { RunResult } from '../../sdev/types';
import { createEditor, insertText, setDoc } from './editor';
import { OutputPanel } from './OutputPanel';
import { EXAMPLES } from './examples';
import { noteRun } from '../../progress/progress';

const SYMBOLS = ['::', ';;', '"', '(', ')', '+'];
const storeKey = (i: number) => `sdev-live:sandbox:${i}`;

function loadCode(i: number): string {
  try { return localStorage.getItem(storeKey(i)) ?? EXAMPLES[i].code; } catch { return EXAMPLES[i].code; }
}

export default function Sandbox() {
  const t = useT();
  const [tab, setTab] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const run = async () => {
    const code = viewRef.current?.state.doc.toString() ?? '';
    setBusy(true);
    const r = await runSdev(code);
    setResult(r);
    noteRun({ ok: r.ok });
    setBusy(false);
  };
  const runRef = useRef(run);
  runRef.current = run;

  useEffect(() => {
    prewarm();
    const view = createEditor(hostRef.current!, loadCode(0), (code) => {
      try { localStorage.setItem(storeKey(tabRef.current), code); } catch { /* ignore */ }
    }, () => runRef.current());
    viewRef.current = view;
    return () => view.destroy();
  }, []);

  const switchTab = (i: number) => {
    if (i === tab || !viewRef.current) return;
    setTab(i);
    tabRef.current = i;
    setDoc(viewRef.current, loadCode(i));
    setResult(null);
  };

  const reset = () => {
    if (!viewRef.current) return;
    setDoc(viewRef.current, EXAMPLES[tab].code);
    try { localStorage.removeItem(storeKey(tab)); } catch { /* ignore */ }
    setResult(null);
  };

  return (
    <div className="sandbox">
      <div className="tabs file-tabs" role="tablist">
        {EXAMPLES.map((ex, i) => (
          <button key={ex.file} role="tab" aria-selected={i === tab} className={i === tab ? 'on' : ''} onClick={() => switchTab(i)}>
            {ex.file}
          </button>
        ))}
      </div>
      <div ref={hostRef} className="editor-host" />
      <div className="symbol-bar" aria-label="symbols">
        {SYMBOLS.map((s) => (
          <button key={s} className="sym" onMouseDown={(e) => e.preventDefault()} onClick={() => viewRef.current && insertText(viewRef.current, s)}>
            {s}
          </button>
        ))}
      </div>
      <div className="sandbox-actions">
        <button className="btn btn-run btn-big" disabled={busy} onClick={run}>▶ {busy ? t('running') : t('run')}</button>
        <button className="btn btn-ghost" onClick={reset}>{t('resetExample')}</button>
      </div>
      {result ? <OutputPanel result={result} /> : <p className="muted center">{t('pressRun')}</p>}
    </div>
  );
}
