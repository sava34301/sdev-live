// Big scene 3 (P0): one line of code travels the whole way — dialect, source,
// lexer, parser, compiler, run — driven by SDEV's real implementation.
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useLang, useT, type TKey } from '../../i18n';
import { journeyFor } from '../../sdev/client';
import type { JourneyData, JNode, JToken } from '../../sdev/types';
import { NODE_EXPLAIN, OP_EXPLAIN, TOKEN_EXPLAIN, pickBoth } from './explain';
import { Tree, preorder } from './Tree';
import { JOURNEY_EXAMPLES } from './examples';
import { award } from '../../progress/progress';
import { ENGLISH, BULGARIAN, SLOTS, translate as dialectTranslate, type Words } from '../dialect/dialect';

/** The person's own dialect from the dialect studio (if they changed any word). */
function savedDialect(): { name: string; words: Words } | null {
  try {
    const v = JSON.parse(localStorage.getItem('sdev-live:dialect') ?? 'null');
    if (!v?.words || !SLOTS.every((k) => typeof v.words[k] === 'string')) return null;
    const same = (w: Words) => SLOTS.every((k) => v.words[k] === w[k]);
    return same(ENGLISH) || same(BULGARIAN) ? null : v;
  } catch {
    return null;
  }
}
export { JOURNEY_EXAMPLES };

const SelfHost = lazy(() => import('./SelfHost'));


type Stage = 'dialect' | 'source' | 'lexer' | 'parser' | 'compiler' | 'run';
const STAGE_LABEL: Record<Stage, TKey> = { dialect: 'stageDialect', source: 'stageSource', lexer: 'stageLexer', parser: 'stageParser', compiler: 'stageCompiler', run: 'stageRun' };
const SPEEDS = [0.5, 1, 2];

function stagesOf(d: JourneyData): Stage[] {
  return [...(d.dialect ? (['dialect'] as Stage[]) : []), 'source', 'lexer', 'parser', 'compiler', 'run'];
}
function brokenStage(d: JourneyData): Stage | null {
  if (!d.error) return null;
  return d.error.stage === 'run' ? 'run' : d.error.stage;
}
function countFor(d: JourneyData, s: Stage): number {
  switch (s) {
    case 'dialect': return d.dialect?.pairs.length ?? 0;
    case 'source': return Math.ceil(d.code.length / 2);
    case 'lexer': return d.tokens.length;
    case 'parser': return d.tree ? preorder(d.tree).length : 0;
    case 'compiler': return d.instructions.length;
    case 'run': return Math.max(d.steps.length, 1);
  }
}
const TICK: Record<Stage, number> = { dialect: 700, source: 45, lexer: 380, parser: 420, compiler: 420, run: 650 };

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export default function CompilerJourney({ initialBg }: { initialBg?: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const [bgCode, setBgCode] = useState(initialBg ?? lang === 'bg');
  const [example, setExample] = useState(0);
  const [own, setOwn] = useState('');
  const [source, setSource] = useState(JOURNEY_EXAMPLES[0][bgCode ? 'bg' : 'en']);
  const [data, setData] = useState<JourneyData | null>(null);
  const [stageIdx, setStageIdx] = useState(0);
  const [sub, setSub] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [explain, setExplain] = useState<string | null>(null);
  const [selfHost, setSelfHost] = useState(false);
  const [mine] = useState(savedDialect);
  const [custom, setCustom] = useState<Record<string, string> | undefined>();

  useEffect(() => {
    let alive = true;
    setData(null);
    journeyFor(source, custom).then((d) => {
      if (!alive || !d) return;
      setData(d);
      setStageIdx(0);
      setSub(reducedMotion() ? countFor(d, stagesOf(d)[0]) : 0);
      setPlaying(!reducedMotion());
      setExplain(null);
    });
    return () => { alive = false; };
  }, [source, custom]);

  const stages = data ? stagesOf(data) : [];
  const stage = stages[stageIdx];
  const broken = data ? brokenStage(data) : null;
  const lastEnabled = broken && broken !== 'run' ? stages.indexOf(broken) : stages.length - 1;
  const count = data && stage ? countFor(data, stage) : 0;
  useEffect(() => { if (stage === 'run') award('compiler'); }, [stage]);

  const forward = useCallback(() => {
    if (!data) return false;
    if (sub < count) { setSub(sub + 1); return true; }
    if (stageIdx < lastEnabled) {
      const nextStage = stages[stageIdx + 1];
      setStageIdx(stageIdx + 1);
      setSub(reducedMotion() ? countFor(data, nextStage) : 0);
      setExplain(null);
      return true;
    }
    return false;
  }, [data, sub, count, stageIdx, lastEnabled, stages]);

  const backward = () => {
    if (!data) return;
    if (sub > 0) setSub(sub - 1);
    else if (stageIdx > 0) {
      const prev = stages[stageIdx - 1];
      setStageIdx(stageIdx - 1);
      setSub(countFor(data, prev));
    }
    setExplain(null);
  };

  useEffect(() => {
    if (!playing || !stage) return;
    // Pause a moment at the end of each stage before moving on.
    const delay = (sub >= count ? 900 : TICK[stage]) / speed;
    const id = window.setTimeout(() => { if (!forward()) setPlaying(false); }, delay);
    return () => window.clearTimeout(id);
  }, [playing, stage, sub, count, speed, forward]);

  const jump = (i: number) => {
    if (!data || i > lastEnabled) return;
    setStageIdx(i);
    setSub(reducedMotion() || i < stageIdx ? countFor(data, stages[i]) : 0);
    setExplain(null);
  };

  const pickExample = (i: number, bg = bgCode) => {
    setExample(i);
    setCustom(undefined);
    setSource(JOURNEY_EXAMPLES[i][bg ? 'bg' : 'en']);
  };
  const pickMine = () => {
    if (!mine) return;
    const map: Record<string, string> = {};
    for (const k of SLOTS) map[mine.words[k]] = k;
    setExample(-1);
    setCustom(map);
    setSource(dialectTranslate(JOURNEY_EXAMPLES[2].en, ENGLISH, mine.words));
  };

  return (
    <div className="journey">
      <div className="journey-pickers">
        <div className="chips" role="radiogroup" aria-label={t('example')}>
          {JOURNEY_EXAMPLES.map((ex, i) => (
            <button key={i} role="radio" aria-checked={example === i && source === ex[bgCode ? 'bg' : 'en']} className={`chip ${example === i && source === ex[bgCode ? 'bg' : 'en'] ? 'on' : ''}`} onClick={() => pickExample(i)}>
              {i + 1}. {ex.label[lang]}
            </button>
          ))}
          {mine && <button className={`chip ${custom ? 'on' : ''}`} onClick={pickMine}>★ {mine.name}</button>}
          <button className={`chip chip-lang ${bgCode ? 'on' : ''}`} aria-pressed={bgCode} onClick={() => { const v = !bgCode; setBgCode(v); pickExample(example, v); }}>
            БГ
          </button>
        </div>
        <form className="own-line" onSubmit={(e) => { e.preventDefault(); if (own.trim()) { setCustom(undefined); setSource(own); } }}>
          <input value={own} onChange={(e) => setOwn(e.target.value)} placeholder={t('ownLinePlaceholder')} aria-label={t('ownLine')} maxLength={160} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <button className="btn" type="submit">{t('tryIt')}</button>
        </form>
      </div>

      <ol className="stage-bar">
        {stages.map((s, i) => (
          <li key={s}>
            <button className={`${i === stageIdx ? 'on' : ''} ${i < stageIdx ? 'done' : ''} ${broken === s ? 'broken' : ''}`} disabled={i > lastEnabled} onClick={() => jump(i)}>
              {t(STAGE_LABEL[s])}
            </button>
          </li>
        ))}
      </ol>

      <div className="stage-view" key={`${source}-${stage}`}>
        {!data && <div className="skeleton" style={{ height: 220 }} />}
        {data && stage === 'dialect' && <DialectStage data={data} sub={sub} />}
        {data && stage === 'source' && <SourceStage code={data.code} chars={sub * 2} />}
        {data && stage === 'lexer' && <LexerStage data={data} sub={sub} onTap={(tk) => setExplain(pickBoth(TOKEN_EXPLAIN[tk.cls], lang))} />}
        {data && stage === 'parser' && <ParserStage data={data} sub={sub} onTap={(n) => setExplain(pickBoth(NODE_EXPLAIN[n.kind], lang))} />}
        {data && stage === 'compiler' && <CompilerStage data={data} sub={sub} onTapOp={(op) => setExplain(pickBoth(OP_EXPLAIN[op], lang) || op)} />}
        {data && stage === 'run' && <RunStage data={data} sub={sub} />}
        {data && broken === stage && sub >= count && data.error && (
          <div className="output-error stage-error">
            <strong>{t('breaksHere')}{data.error.line ? ` · ${t('errorOnLine', { line: data.error.line })}` : ''}</strong>
            <code>{data.error.message}</code>
          </div>
        )}
        {explain && (
          <div className="explain" role="note">
            <p>{explain}</p>
            <button className="btn btn-ghost btn-small" onClick={() => setExplain(null)}>{t('close')}</button>
          </div>
        )}
      </div>

      <div className="player" role="group" aria-label="player">
        <button className="btn btn-icon" onClick={() => { setPlaying(false); backward(); }} aria-label={t('stepBack')}>⏮</button>
        <button className="btn btn-icon btn-primary" onClick={() => setPlaying((p) => !p)} aria-label={playing ? t('pause') : t('play')}>{playing ? '❚❚' : '▶'}</button>
        <button className="btn btn-icon" onClick={() => { setPlaying(false); forward(); }} aria-label={t('stepForward')}>⏭</button>
        <div className="speed" role="radiogroup" aria-label={t('speed')}>
          {SPEEDS.map((s) => (
            <button key={s} role="radio" aria-checked={speed === s} className={speed === s ? 'on' : ''} onClick={() => setSpeed(s)}>{String(s).replace('.', ',')}×</button>
          ))}
        </div>
      </div>

      {data && (stage === 'run' || (stage === 'compiler' && sub >= count)) && !selfHost && (
        <button className="card card-cta" onClick={() => setSelfHost(true)}>
          <span>{t('selfCompileBtn')}</span><span aria-hidden="true">→</span>
        </button>
      )}
      {selfHost && (
        <div className="card">
          <Suspense fallback={<div className="skeleton" style={{ height: 320 }} />}><SelfHost /></Suspense>
        </div>
      )}
      <p className="note">{t('realEngine')}</p>
    </div>
  );
}

// ---- Stages --------------------------------------------------------------

export function DialectStage({ data, sub }: { data: JourneyData; sub: number }) {
  const pairs = data.dialect?.pairs ?? [];
  const done = new Map(pairs.slice(0, sub).map((p) => [p.from, p.to]));
  const current = pairs[sub - 1]?.from;
  const words = data.source.split(/([\p{L}_][\p{L}\p{N}_]*)/u);
  return (
    <div className="dialect-stage">
      <pre className="code big-code">
        {words.map((w, i) => {
          const to = done.get(w);
          if (!to) return <span key={i}>{w}</span>;
          return <span key={i} className={`swap ${w === current ? 'flash' : ''}`}>{to}</span>;
        })}
      </pre>
      <ul className="pairs">
        {pairs.map((p, i) => (
          <li key={p.from} className={i < sub ? 'in' : 'out'}><span className="from">{p.from}</span><span aria-hidden="true">→</span><span className="to">{p.to}</span></li>
        ))}
      </ul>
    </div>
  );
}

function SourceStage({ code, chars }: { code: string; chars: number }) {
  return (
    <pre className="code big-code typing">
      {code.slice(0, chars)}
      <span className="caret" aria-hidden="true" />
      <span className="ghost">{code.slice(chars)}</span>
    </pre>
  );
}

function LexerStage({ data, sub, onTap }: { data: JourneyData; sub: number; onTap: (t: JToken) => void }) {
  return (
    <div>
      <pre className="code dim-code">{data.code}</pre>
      <div className="tokens">
        {data.tokens.map((tk, i) => (
          <button key={i} className={`token c-${tk.cls} ${i < sub ? 'in' : 'out'}`} onClick={() => onTap(tk)} tabIndex={i < sub ? 0 : -1}>
            <span className="tv">{tk.text}</span>
            <span className="tl">{tk.cls}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ParserStage({ data, sub, onTap }: { data: JourneyData; sub: number; onTap: (n: JNode) => void }) {
  const visible = useMemo(() => new Set(data.tree ? preorder(data.tree).slice(0, sub).map((n) => n.id) : []), [data, sub]);
  if (!data.tree) return null;
  return <Tree node={data.tree} visible={visible} onTap={onTap} />;
}

function CompilerStage({ data, sub, onTapOp }: { data: JourneyData; sub: number; onTapOp: (op: string) => void }) {
  const t = useT();
  const shown = data.instructions.slice(0, sub);
  const active = new Set<string>();
  const cur = shown[shown.length - 1];
  if (cur?.node) active.add(cur.node);
  return (
    <div className="compiler-stage">
      {data.tree && <Tree node={data.tree} active={active} compact />}
      <ol className="instrs">
        {shown.map((ins, i) => (
          <li key={i} className={`${i === shown.length - 1 ? 'cur' : ''}`}>
            {ins.header && <div className="fn-header">conjure {ins.header}</div>}
            <button onClick={() => onTapOp(ins.op)}><span className="op">{ins.op}</span> <span className="arg">{ins.operand}</span></button>
          </li>
        ))}
      </ol>
      <p className="note">{t('bytecodeNote')}</p>
    </div>
  );
}

function RunStage({ data, sub }: { data: JourneyData; sub: number }) {
  const t = useT();
  const step = data.steps[Math.min(sub, data.steps.length) - 1];
  const outs = data.steps.slice(0, sub).filter((s) => s.out !== undefined).map((s) => s.out!);
  const finished = sub >= countFor(data, 'run');
  const output = finished && (!data.traceComplete || outs.length === 0) ? data.output : outs;
  return (
    <div className="run-stage">
      <div className="run-grid">
        <ol className="instrs run">
          {data.instructions.map((ins, i) => (
            <li key={i} className={step && step.fn === ins.fn && step.ip === ins.ip ? 'cur' : ''}>
              {ins.header && <div className="fn-header">conjure {ins.header}</div>}
              <span className="op">{ins.op}</span> <span className="arg">{ins.operand}</span>
            </li>
          ))}
        </ol>
        <div className="vm-side">
          <div className="stack-box">
            <div className="label">{t('stack')}</div>
            <ul className="stack">
              {[...(step?.stack ?? [])].reverse().map((v, i) => <li key={`${i}-${v}`}>{v}</li>)}
            </ul>
          </div>
          {step && Object.keys(step.vars).length > 0 && (
            <div className="vars-box">
              <div className="label">{t('variables')}</div>
              <dl>{Object.entries(step.vars).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            </div>
          )}
        </div>
      </div>
      <div className="output">
        <div className="output-head">{t('result')}</div>
        <pre className="output-lines">{output.join('\n')}</pre>
      </div>
    </div>
  );
}
