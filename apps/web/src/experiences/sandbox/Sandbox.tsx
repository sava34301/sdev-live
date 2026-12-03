// Big scene 1: the sandbox. Four modes, each run by the real SDEV in a Web
// Worker — Classic v1, Prism v2 (self-hosted compiler on the WebAssembly seed
// VM), No-Syntax (understander.sdev) and, once dialects are unlocked, the
// person's own dialect from the dialect studio.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { EditorView } from '@codemirror/view';
import { useLang, useT } from '../../i18n';
import { playSdev, prewarm } from '../../sdev/client';
import type { PlayResult } from '../../sdev/types';
import { createEditor, insertText, markErrorLine, setDoc, setKeywords } from './editor';
import { hintFor } from './OutputPanel';
import { MODES, STARTERS, dialectFiles, loadDialect, type File, type Mode } from './modes';
import { canvasSize, drawCommands } from '../../cards/canvasDraw';
import { CodeBlock } from '../../cards/CodeBlock';
import { award, noteRun } from '../../progress/progress';
import { ENGLISH, SLOTS, translate } from '../dialect/dialect';

const key = (m: Mode, f: string) => `sdev-live:sandbox:${m}:${f}`;
const load = (m: Mode, f: File) => { try { return localStorage.getItem(key(m, f.name)) ?? f.code; } catch { return f.code; } };
const errorLine = (msg?: string) => { const m = msg && /line (\d+)/i.exec(msg); return m ? Number(m[1]) : null; };

type Tab = 'out' | 'canon' | 'tr';

export default function Sandbox({ dialects = false, onMakeDialect }: { dialects?: boolean; onMakeDialect?: () => void }) {
  const t = useT();
  const { lang } = useLang();
  const [mode, setMode] = useState<Mode>(() => {
    try { const m = localStorage.getItem('sdev-live:sandbox:mode') as Mode | null; return m && m in MODES && (m !== 'dialect' || dialects) ? m : 'v1'; } catch { return 'v1'; }
  });
  const [dialect, setDialect] = useState(loadDialect);
  const files = useMemo(() => (mode === 'dialect' ? (dialect ? dialectFiles(dialect.words) : []) : STARTERS[mode]), [mode, dialect]);
  const [fileIdx, setFileIdx] = useState(0);
  const file = files[Math.min(fileIdx, files.length - 1)];
  const [res, setRes] = useState<PlayResult | null>(null);
  const [english, setEnglish] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('out');
  const [busy, setBusy] = useState(false);
  const [errLine, setErrLine] = useState<number | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctx = useRef({ mode, file, dialect });
  ctx.current = { mode, file, dialect };
  const runRef = useRef<() => void>(() => {});

  const run = async () => {
    const view = viewRef.current;
    if (!view) return;
    const { mode: m, dialect: d } = ctx.current;
    let code = view.state.doc.toString();
    let offset = 0;
    let tr: string | null = null;
    if (m === 'v2' && !code.trimStart().startsWith('#!sdev v2')) { code = `#!sdev v2\n${code}`; offset = 1; }
    if (m === 'dialect' && d) { tr = translate(code, d.words, ENGLISH); code = tr; }
    setBusy(true);
    markErrorLine(view, null);
    const r = await playSdev(code, { exact: m === 'v1' || m === 'dialect' });
    setBusy(false);
    setRes(r);
    setEnglish(tr);
    setTab('out');
    const line = errorLine(r.error);
    const shown = line ? Math.max(1, line - offset) : null;
    setErrLine(shown);
    if (shown) markErrorLine(view, shown);
    const ok = !r.error && !r.timeout;
    noteRun({ ok, canvas: r.commands.length > 0, v2: r.edition === 'v2', ino: !!r.ino });
    if (ok && m === 'dialect') award('lang-maker');
  };
  runRef.current = run;

  // One editor; its content follows the selected mode and file.
  useEffect(() => {
    prewarm();
    const view = createEditor(hostRef.current!, file ? load(mode, file) : '', (code) => {
      const { mode: m, file: f } = ctx.current;
      if (f) { try { localStorage.setItem(key(m, f.name), code); } catch { /* ignore */ } }
    }, () => runRef.current());
    viewRef.current = view;
    return () => view.destroy();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    setDoc(view, file ? load(mode, file) : '');
    setKeywords(view, new Set(mode === 'dialect' && dialect ? SLOTS.map((s) => dialect.words[s]) : []));
    markErrorLine(view, null);
    setRes(null);
    setEnglish(null);
  }, [mode, file?.name, dialect]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tab === 'out' && res?.commands.length && canvasRef.current) {
      const s = canvasSize(res.commands);
      canvasRef.current.width = s.width;
      canvasRef.current.height = s.height;
      drawCommands(canvasRef.current, res.commands);
    }
  }, [res, tab]);

  const pickMode = (m: Mode) => {
    if (m === 'dialect' && !dialects) return;
    if (m === 'dialect') setDialect(loadDialect());
    setMode(m);
    setFileIdx(0);
    try { localStorage.setItem('sdev-live:sandbox:mode', m); } catch { /* ignore */ }
  };

  const reset = () => {
    if (!viewRef.current || !file) return;
    setDoc(viewRef.current, file.code);
    try { localStorage.removeItem(key(mode, file.name)); } catch { /* ignore */ }
    setRes(null);
  };

  const symbols = mode === 'dialect' && dialect ? [`${dialect.words.forge} `, `${dialect.words.be} `, `${dialect.words.speak}(`, ...MODES.dialect.symbols] : MODES[mode].symbols;
  const noDialect = mode === 'dialect' && !dialect;

  return (
    <div className="sandbox">
      <div className="mode-switch" role="tablist" aria-label={lang === 'bg' ? 'Издание' : 'Edition'}>
        {(Object.keys(MODES) as Mode[]).map((m) => {
          const locked = m === 'dialect' && !dialects;
          return (
            <button key={m} role="tab" aria-selected={mode === m} className={`${mode === m ? 'on' : ''} ${locked ? 'locked' : ''}`} onClick={() => pickMode(m)} disabled={locked} title={locked ? (lang === 'bg' ? 'Отключва се със „Създай свой диалект“' : 'Unlocks with “Make your own dialect”') : undefined}>
              {locked && <span aria-hidden="true">🔒 </span>}{MODES[m].label[lang]}
            </button>
          );
        })}
      </div>
      <p className="mode-about">{MODES[mode].about[lang]}</p>

      {noDialect ? (
        <div className="card ch-push">
          <h3>{lang === 'bg' ? 'Още нямаш диалект' : 'No dialect yet'}</h3>
          <p className="prose">{lang === 'bg' ? 'Направи си го за минута: избери основа, преименувай думите и се върни тук, за да пишеш на него.' : 'Make one in a minute: pick a base, rename the words, then come back to write in it.'}</p>
          {onMakeDialect && <button className="btn btn-primary" onClick={onMakeDialect}>{lang === 'bg' ? 'Създай свой диалект →' : 'Make your dialect →'}</button>}
        </div>
      ) : (
        <>
          {mode === 'dialect' && dialect && (
            <div className="dialect-words">
              <span className="label">{dialect.name}</span>
              {SLOTS.map((s) => <span key={s} className={`kw-slot s-${s}`}>{dialect.words[s]} <small>= {s}</small></span>)}
            </div>
          )}
          <div className="tabs file-tabs" role="tablist">
            {files.map((f, i) => (
              <button key={f.name} role="tab" aria-selected={f.name === file?.name} className={f.name === file?.name ? 'on' : ''} onClick={() => setFileIdx(i)}>{f.name}</button>
            ))}
          </div>
        </>
      )}

      <div className="play-frame" hidden={noDialect}>
        <div className="play-bar">
          <span className="play-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="play-edition">{MODES[mode].badge}</span>
          <button className="play-run" disabled={busy} onClick={run}>{busy ? '…' : `▶ ${t('run')}`}</button>
        </div>
        <div ref={hostRef} className="editor-host" />
        <div className="symbol-bar ink" aria-label="symbols">
          {symbols.map((s) => (
            <button key={s} className="sym" onMouseDown={(e) => e.preventDefault()} onClick={() => viewRef.current && insertText(viewRef.current, s)}>{s.trim() || s}</button>
          ))}
        </div>
        {busy && mode === 'v2' && <div className="play-status">{lang === 'bg' ? 'Самохостващият се компилатор компилира програмата…' : 'The self-hosted compiler is compiling…'}</div>}
        {res && (
          <div className="play-out">
            <div className="play-out-tabs">
              <button className={tab === 'out' ? 'on' : ''} onClick={() => setTab('out')}>{lang === 'bg' ? 'ИЗХОД' : 'OUTPUT'}</button>
              {res.changed && res.canonical && <button className={tab === 'canon' ? 'on' : ''} onClick={() => setTab('canon')}>{lang === 'bg' ? 'КАК ГО РАЗБРА SDEV' : 'HOW SDEV READ IT'}</button>}
              {english && <button className={tab === 'tr' ? 'on' : ''} onClick={() => setTab('tr')}>{lang === 'bg' ? 'ПРЕВОД' : 'TRANSLATION'}</button>}
              <span className="play-ms">{res.timeout ? '' : `${res.ms.toFixed(1)} ms`}</span>
            </div>
            {tab === 'out' && (
              <>
                {res.commands.length > 0 && <canvas ref={canvasRef} className="play-canvas" aria-label="canvas" />}
                {res.lines.length > 0 && <pre className="output-lines">{res.lines.map((l, i) => <span key={i} className="ol" style={{ animationDelay: `${Math.min(i, 20) * 40}ms` }}>{l}</span>)}</pre>}
                {res.lines.length >= 500 && <p className="muted">{t('outputCut', { n: 500 })}</p>}
                {res.timeout && <p className="play-err">{t('tooLong')}</p>}
                {res.error && (
                  <div className="output-error">
                    <strong>{errLine ? t('errorOnLine', { line: errLine }) : t('error')}</strong>
                    <code>{res.error.replace(/^\[line \d+(, col \d+)?\]\s*/, '')}</code>
                    <span>{t(/infinite loop|iterations exceeded/i.test(res.error) ? 'tooLong' : hintFor(res.error))}</span>
                  </div>
                )}
                {!res.error && !res.timeout && res.lines.length === 0 && res.commands.length === 0 && <p className="output-ok">{t('noOutput')}</p>}
                {!res.error && !res.timeout && <p className="output-ok">✓ {lang === 'bg' ? 'изпълнена за' : 'ran in'} {res.ms.toFixed(1)} ms{res.edition === 'nosyntax' ? (lang === 'bg' ? ' · разбрана от understander.sdev' : ' · read by understander.sdev') : ''}</p>}
              </>
            )}
            {tab === 'canon' && res.canonical && (
              <>
                <CodeBlock code={res.canonical} className="play-canon" />
                {res.notes.length > 0 && <ul className="play-notes">{res.notes.slice(0, 10).map((n, i) => <li key={i}><b>L{n.line}</b> {n.why}</li>)}</ul>}
              </>
            )}
            {tab === 'tr' && english && <CodeBlock code={english} className="play-canon" />}
          </div>
        )}
      </div>

      {!noDialect && (
        <div className="sandbox-actions">
          <button className="btn btn-run btn-big" disabled={busy} onClick={run}>▶ {busy ? t('running') : t('run')}</button>
          <button className="btn btn-ghost" onClick={reset}>{t('resetExample')}</button>
        </div>
      )}
      {!res && !noDialect && <p className="muted center">{t('pressRun')} <span className="kbd-hint">Ctrl + Enter</span></p>}
    </div>
  );
}
