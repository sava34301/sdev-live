// "Real compiler. Right here." — the sdev.codes home-page playground, on the
// phone: every run goes through the real toolchain in a Web Worker.
import { useEffect, useRef, useState } from 'react';
import type { EditorView } from '@codemirror/view';
import { useLang } from '../../i18n';
import { playSdev, prewarm } from '../../sdev/client';
import type { Edition, PlayResult } from '../../sdev/types';
import { createEditor, setDoc } from '../sandbox/editor';
import { CodeBlock } from '../../cards/CodeBlock';
import { canvasSize, drawCommands } from '../../cards/canvasDraw';
import { ALL_EXAMPLES, type SiteExample } from './examples';
import { noteRun } from '../../progress/progress';

const EDITION: Record<Edition, { label: string; bg: string; en: string }> = {
  v1: { label: 'CLASSIC V1 · INTERPRETER', bg: 'Класически v1 — интерпретаторът на SDEV.', en: 'Classic v1 — the SDEV interpreter.' },
  v2: { label: 'PRISM V2 · WASM SEED VM', bg: 'Компилира се от самохостващия се компилатор (lexer.sdev → parser.sdev → codegen.sdev) и върви на sdev-seed.wasm.', en: 'Compiled by the self-hosted compiler (lexer.sdev → parser.sdev → codegen.sdev) and run on sdev-seed.wasm.' },
  nosyntax: { label: 'NO-SYNTAX · UNDERSTANDER.SDEV', bg: 'Без синтаксис: understander.sdev превежда намерението в истински SDEV, локално.', en: 'No syntax: understander.sdev turns intent into canonical SDEV, locally.' },
  ai: { label: 'SDEV:AI · COMPACT (!#AI)', bg: 'sdev:ai — кратък диалект за ИИ, превежда се по точни правила.', en: 'sdev:ai — a compact dialect for AI, translated by exact rules.' },
};

type Tab = 'out' | 'canon' | 'cpp';

export default function Playground({ ids, extra }: { ids?: string[]; extra?: SiteExample[] }) {
  const { lang } = useLang();
  const examples = [...(extra ?? []), ...(ids ? ids.map((id) => ALL_EXAMPLES.find((e) => e.id === id)).filter((e): e is SiteExample => !!e) : ALL_EXAMPLES)];
  const [idx, setIdx] = useState(0);
  const [res, setRes] = useState<PlayResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('out');
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<() => void>(() => {});
  const ex = examples[idx];

  const run = async () => {
    const code = viewRef.current?.state.doc.toString() ?? ex.code;
    setBusy(true);
    const r = await playSdev(code);
    setRes(r);
    noteRun({ ok: !r.error && !r.timeout, canvas: r.commands.length > 0, ino: !!r.ino, v2: r.edition === 'v2', oce: /oce_create\(/.test(code) });
    setTab(r.ino && !r.lines.length && !r.commands.length ? 'cpp' : 'out');
    setBusy(false);
  };
  runRef.current = run;

  useEffect(() => {
    prewarm();
    const v = createEditor(hostRef.current!, examples[0].code, () => setRes(null), () => runRef.current());
    viewRef.current = v;
    return () => v.destroy();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (res && res.commands.length && canvasRef.current) {
      const { width, height } = canvasSize(res.commands);
      canvasRef.current.width = width;
      canvasRef.current.height = height;
      drawCommands(canvasRef.current, res.commands);
    }
  }, [res]);

  const pick = (i: number) => {
    setIdx(i);
    setRes(null);
    if (viewRef.current) setDoc(viewRef.current, examples[i].code);
  };

  const isBoard = /^\s*board\s+"/m.test(ex.code);
  const ed = isBoard ? { label: 'HARDWARE · ARDUINO C++', bg: 'Блокът board се превежда от четеца за хардуер в Arduino C++ (.ino), готов за качване на платката.', en: 'The board block is translated by the hardware reader into Arduino C++ (.ino), ready to upload.' } : EDITION[res?.edition ?? ex.edition];
  return (
    <div className="play">
      <div className="play-tabs" role="tablist">
        {examples.map((e, i) => (
          <button key={e.id} role="tab" aria-selected={i === idx} className={i === idx ? 'on' : ''} onClick={() => pick(i)}>{e.file}</button>
        ))}
      </div>
      <div className="play-frame">
        <div className="play-bar">
          <span className="play-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="play-edition">{ed.label}</span>
          <button className="play-run" disabled={busy} onClick={run}>{busy ? '…' : '▶ Run'}</button>
        </div>
        <div ref={hostRef} className="play-editor" />
        {busy && ex.edition === 'v2' && <div className="play-status">{lang === 'bg' ? 'Самохостващият се компилатор компилира програмата…' : 'The self-hosted compiler is compiling…'}</div>}
        {res && (
          <div className="play-out">
            <div className="play-out-tabs">
              <button className={tab === 'out' ? 'on' : ''} onClick={() => setTab('out')}>OUTPUT</button>
              {res.changed && res.canonical && <button className={tab === 'canon' ? 'on' : ''} onClick={() => setTab('canon')}>CANONICAL</button>}
              {res.ino && <button className={tab === 'cpp' ? 'on' : ''} onClick={() => setTab('cpp')}>ARDUINO C++</button>}
              <span className="play-ms">{res.timeout ? '' : `${res.ms.toFixed(1)} ms`}</span>
            </div>
            {tab === 'out' && (
              <>
                {res.commands.length > 0 && <canvas ref={canvasRef} className="play-canvas" aria-label="canvas" />}
                <pre className="output-lines">{res.lines.map((l, i) => <span key={i} className="ol" style={{ animationDelay: `${Math.min(i, 20) * 40}ms` }}>{l}</span>)}</pre>
                {res.timeout && <p className="play-err">{lang === 'bg' ? 'Програмата работи твърде дълго, може би има безкраен цикъл?' : 'The program ran too long — an endless loop?'}</p>}
                {res.error && <p className="play-err">{res.error}</p>}
                {!res.error && !res.timeout && <p className="output-ok">✓ {lang === 'bg' ? 'изпълнена за' : 'ran in'} {res.ms.toFixed(1)} ms</p>}
              </>
            )}
            {tab === 'canon' && res.canonical && (
              <>
                <CodeBlock code={res.canonical} className="play-canon" />
                {res.notes.length > 0 && (
                  <ul className="play-notes">{res.notes.slice(0, 8).map((n, i) => <li key={i}><b>L{n.line}</b> {n.why}</li>)}</ul>
                )}
              </>
            )}
            {tab === 'cpp' && res.ino && <pre className="code play-cpp">{res.ino}</pre>}
          </div>
        )}
      </div>
      <p className="note">{lang === 'bg' ? ed.bg : ed.en}</p>
    </div>
  );
}
