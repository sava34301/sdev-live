// The presentation: 15 slides that tell one story (see slides/story.ts), in
// two designs — "classic" (the look of the original Claude Slides deck) and
// "live" (sdev.codes). Every piece of code on a slide really runs on the
// presenter's laptop: the SDEV engine in a Web Worker.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import config from '@content/config.json';
import { journeyFor, playSdev } from '../sdev/client';
import type { JNode, JourneyData, PlayResult } from '../sdev/types';
import { CodeBlock } from '../cards/CodeBlock';
import { highlightLine } from '../sdev/highlight';
import { canvasSize, drawCommands } from '../cards/canvasDraw';
import { ALL_EXAMPLES } from '../experiences/playground/examples';
import { WORLD_LAND_PATH } from '../experiences/languages/worldLand';
import { BG_NAMES, COORDS, LANGS, SAMPLE, project, reverseTable, translateTo } from '../experiences/languages/LanguageMap';
import { ENGLISH, PROGRAM, SLOTS, translate, type Words } from '../experiences/dialect/dialect';
import { STORY } from '../slides/story';
import type { SlideId } from '../shared/state';
import './live-deck.css';

export type DeckTheme = 'live' | 'classic';
const ThemeCtx = createContext<DeckTheme>('live');

const TOTAL = STORY.length;
const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;
const example = (id: string) => ALL_EXAMPLES.find((e) => e.id === id)!.code;

// ---- Live runs (cached per code, so revisiting a slide is instant) ----------
const runs = new Map<string, Promise<PlayResult>>();
function useRun(code: string, enabled = true): PlayResult | null {
  const [r, setR] = useState<PlayResult | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    if (!runs.has(code)) runs.set(code, playSdev(code));
    runs.get(code)!.then((x) => { if (alive) setR(x); });
    return () => { alive = false; };
  }, [code, enabled]);
  return r;
}

const journeys = new Map<string, Promise<JourneyData | null>>();
function useJourney(code: string): JourneyData | null {
  const [j, setJ] = useState<JourneyData | null>(null);
  useEffect(() => {
    let alive = true;
    if (!journeys.has(code)) journeys.set(code, journeyFor(code));
    journeys.get(code)!.then((x) => { if (alive) setJ(x); });
    return () => { alive = false; };
  }, [code]);
  return j;
}

/** Counts 0, 1, 2… every `ms` while the slide is shown (for step animations). */
function useTicker(ms: number, max: number, startAfter = 0) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let id = 0;
    const t = window.setTimeout(() => { id = window.setInterval(() => setN((x) => (x < max ? x + 1 : x)), ms); }, startAfter);
    return () => { window.clearTimeout(t); window.clearInterval(id); };
  }, [ms, max, startAfter]);
  return n;
}

function LiveCanvas({ result, className }: { result: PlayResult | null; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!result?.commands.length || !ref.current) return;
    const s = canvasSize(result.commands);
    ref.current.width = s.width;
    ref.current.height = s.height;
    drawCommands(ref.current, result.commands);
  }, [result]);
  return <canvas ref={ref} className={`ld-canvas ${result?.commands.length ? 'in' : ''} ${className ?? ''}`} />;
}

function Out({ result, delay = 0, max = 99 }: { result: PlayResult | null; delay?: number; max?: number }) {
  if (!result) return <div className="ld-out wait">▍</div>;
  const lines = result.lines.slice(0, max);
  return (
    <div className="ld-out">
      {lines.map((l, i) => <div key={i} className="ld-line" style={d(delay + i * 260)}>› {l}</div>)}
      {result.error && <div className="ld-line err" style={d(delay)}>{result.error}</div>}
      {!result.error && <div className="ld-ok" style={d(delay + lines.length * 260)}>✓ {result.ms.toFixed(1)} ms</div>}
    </div>
  );
}

function Count({ to, delay = 0, group = false }: { to: number; delay?: number; group?: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const dur = 1400;
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - start) / dur));
      setN(Math.round(to * (1 - Math.pow(1 - k, 4))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay]);
  return <>{group ? n.toLocaleString('bg-BG').replace(/\s/g, ' ') : n}</>;
}

// ---- Chrome ---------------------------------------------------------------
function Logo({ big }: { big?: boolean }) {
  const theme = useContext(ThemeCtx);
  return theme === 'classic'
    ? <span className={`ld-logo dots ${big ? 'big' : ''}`}><b /><b /><b />sdev</span>
    : <span className={`ld-logo ${big ? 'big' : ''}`}><i>S.</i>sdev</span>;
}

function Frame({ id, right, tone = 'paper', children }: { id: SlideId; right?: string; tone?: 'paper' | 'ink' | 'lime'; children: ReactNode }) {
  const s = STORY.find((x) => x.id === id)!;
  const theme = useContext(ThemeCtx);
  return (
    <div className={`ld-slide ${theme} tone-${tone} ld-s-${id}`}>
      <header className="ld-eyebrow">
        <span className="ld-label ld-section">{theme === 'classic' ? String(s.index).padStart(2, '0') + ' · ' + s.section : `§${String(s.index).padStart(2, '0')} — ${s.section}`}</span>
        {right && <span className="ld-label">{right}</span>}
      </header>
      {children}
      <footer className="ld-foot">
        <Logo />
        <span className="ld-label">{String(s.index + 1).padStart(2, '0')} / {TOTAL}</span>
      </footer>
    </div>
  );
}

function H({ children, size = 128, className }: { children: ReactNode; size?: number; className?: string }) {
  return <h1 className={`ld-h ${className ?? ''}`} style={{ fontSize: size }}>{children}</h1>;
}
const Ser = ({ children }: { children: ReactNode }) => <span className="ld-serif">{children}</span>;
const Line = ({ i, children }: { i: number; children: ReactNode }) => <span className="ld-mask"><span style={d(i * 110)}>{children}</span></span>;
/** "Now on your phone: …" — the moment the presenter unlocks something. */
const PhoneCue = ({ children, delay = 1200 }: { children: ReactNode; delay?: number }) => (
  <span className="ld-cue ldrv" style={d(delay)}><i aria-hidden="true" />{children}</span>
);

// ---- 01 Cover --------------------------------------------------------------
const FORGE = ['forjar', 'forger', 'schmieden', 'forgiare', 'smeden', 'ковать', '铸造', '鍛造', '단조', 'dövmek', 'kuć', 'smida', 'σφυρηλατώ', 'кувати', 'kovat', 'forja', 'kovácsol', 'изкова'];

function Cover() {
  const theme = useContext(ThemeCtx);
  return (
    <div className={`ld-slide ${theme} tone-paper ld-cover ld-s-cover`}>
      <header className="ld-eyebrow">
        <Logo big />
        <span className="ld-pill">{config.eventName.bg}</span>
      </header>
      <div className="ld-cover-main">
        <H size={176}>
          <Line i={0}>Пиши код</Line>
          <Line i={1}>така, както</Line>
          <Line i={2}><Ser>говориш.</Ser><span className="ld-cursor" /></Line>
        </H>
      </div>
      <p className="ld-sub ldrv" style={d(380)}>Езикът за програмиране, който разбира и български.</p>
      <div className="ld-ticker"><div className="ld-ticker-track">{[...FORGE, ...FORGE].map((w, i) => <span key={i}>{w}<i>/</i></span>)}</div></div>
      <footer className="ld-foot"><span className="ld-who">Сава Миланов · VII а клас</span><span className="ld-label">ПМГ „Христо Смирненски“, гр. Перник</span></footer>
    </div>
  );
}

/** Before the start ("preshow: soon"): a calm waiting screen, no slide content. */
export function SoonSlide({ theme = 'live' }: { theme?: DeckTheme }) {
  return (
    <ThemeCtx.Provider value={theme}>
      <div className={`ld-slide ${theme} tone-ink ld-cover ld-soon`}>
        <header className="ld-eyebrow">
          <Logo big />
          <span className="ld-pill">{config.eventName.bg}</span>
        </header>
        <div className="ld-cover-main">
          <H size={220}>
            <Line i={0}>Започваме</Line>
            <Line i={1}><Ser>скоро.</Ser><span className="ld-cursor" /></Line>
          </H>
        </div>
        <div className="ld-ticker"><div className="ld-ticker-track">{[...FORGE, ...FORGE].map((w, i) => <span key={i}>{w}<i>/</i></span>)}</div></div>
        <footer className="ld-foot"><span className="ld-who">Сава Миланов · SDEV</span><span className="ld-label">ПМГ „Христо Смирненски“, гр. Перник</span></footer>
      </div>
    </ThemeCtx.Provider>
  );
}

// ---- 02 Problem -------------------------------------------------------------
const HELLO = [
  { n: '01', lang: 'HTML+CSS', what: 'за сайт', code: '<p>Здравей</p>' },
  { n: '02', lang: 'JavaScript', what: 'за логика', code: 'console.log("Здравей");' },
  { n: '03', lang: 'C++', what: 'за платки', code: '#include <iostream>\nint main() {\n  std::cout << "Здравей";\n}' },
  { n: '04', lang: 'Python', what: 'за данни', code: 'print("Здравей")' },
];
function Problem() {
  const r = useRun('кажи("Здравей")');
  return (
    <Frame id="problem" right="днес">
      <H size={120}><Line i={0}>Пет езика за <Ser>една идея?</Ser></Line></H>
      <div className="ld-grid4">
        {HELLO.map((h, i) => (
          <div key={h.n} className="ld-card ldrv" style={d(250 + i * 120)}>
            <span className="ld-label">{h.n} · {h.what}</span>
            <b className="ld-strike">{h.lang}</b>
            <CodeBlock code={h.code} />
          </div>
        ))}
      </div>
      <div className="ld-answer ldrv" style={d(900)}>
        <span className="ld-chip">Scratch</span>
        <span>Помага в началото, но бързо удря таван и не води до истински проекти.</span>
        <span className="ld-sdev"><CodeBlock code={'кажи("Здравей")'} /><Out result={r} delay={1300} /></span>
      </div>
    </Frame>
  );
}

// ---- 03 Idea ----------------------------------------------------------------
function Idea() {
  const canvas = useRun(example('canvas'));
  const pipe = useRun(example('pipe'));
  const blink = useRun(example('blink'));
  return (
    <Frame id="idea" tone="lime" right="уеб · игри · данни · платки">
      <H size={116}><Line i={0}>Един език. <Ser>Една среда.</Ser></Line></H>
      <div className="ld-grid4 tall">
        <div className="ld-card ldrv" style={d(300)}><span className="ld-label">01</span><b>Сайтове</b><small>страници и приложения</small><CodeBlock code={'#!sdev v2\nset _ to page("Hello Web")\nset html to endpage()'} /></div>
        <div className="ld-card ink ldrv" style={d(420)}><span className="ld-label">02 · на живо</span><b>Игри</b><small>2D графика</small><LiveCanvas result={canvas} /></div>
        <div className="ld-card ldrv" style={d(540)}><span className="ld-label">03 · на живо</span><b>Данни</b><small>филтри и потоци</small><CodeBlock code={'suites\n  |> sift(s -> s.pct >= 95)\n  |> each(…)'} /><Out result={pipe} delay={900} max={3} /></div>
        <div className="ld-card ink ldrv" style={d(660)}><span className="ld-label">04 · на живо</span><b>Платки</b><small>SDEV → C++ за Arduino</small><pre className="ld-cpp">{blink?.ino?.split('\n').filter((l) => /pinMode|digitalWrite|delay/.test(l)).slice(0, 4).join('\n') ?? '▍'}</pre></div>
      </div>
    </Frame>
  );
}

// ---- 04 Editions ------------------------------------------------------------
const V1 = 'forge n be 3\ncycle n > 0 ::\n  speak(n)\n  n be n - 1\n;;\nspeak("Старт!")';
const V2 = '#!sdev v2\nto greet with name\n  return "Hi, " + name\nend\nsay greet("Ana")';
const NS = 'output Hello\nname1 will be Twenty\nterminal name1';
function Editions() {
  const r1 = useRun(V1);
  const r2 = useRun(V2);
  const r3 = useRun(NS);
  const cols = [
    { tag: 'CLASSIC V1', t: 'Кратки думи', p: 'forge, speak, cycle — и блокове с :: и ;;', code: V1, r: r1 },
    { tag: 'PRISM V2 · #!sdev v2', t: 'Почти английски', p: 'Без скоби и без точка и запетая.', code: V2.replace('#!sdev v2\n', ''), r: r2 },
    { tag: 'NO-SYNTAX', t: 'Както ти дойде', p: 'SDEV разбира намерението и показва как го е прочел.', code: NS, r: r3 },
  ];
  return (
    <Frame id="editions" right="+ sdev:ai — компактен вариант за ИИ">
      <H size={110}><Line i={0}>Три начина <Ser>да пишеш.</Ser></Line></H>
      <div className="ld-cols3">
        {cols.map((c, i) => (
          <div key={c.tag} className="ld-ed ldrv" style={d(250 + i * 150)}>
            <span className="ld-label">{c.tag}</span><b>{c.t}</b><p>{c.p}</p>
            <div className="ld-term"><CodeBlock code={c.code} /><Out result={c.r} delay={1000 + i * 300} max={4} /></div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

// ---- 05 Languages -----------------------------------------------------------
function Languages() {
  const langs = useMemo(() => ['Bulgarian', ...LANGS.filter((l) => l !== 'Bulgarian')], []);
  const i = useTicker(2000, 10_000, 600) % langs.length;
  const lang = langs[i];
  const code = useMemo(() => translateTo(SAMPLE, reverseTable(lang)), [lang]);
  const r = useRun(SAMPLE);
  const vb = [0, 20, 1000, 395];
  const rad = 6;
  return (
    <Frame id="languages" right="ключовите думи на 26 езика">
      <div className="ld-langs">
        <div className="ld-langs-left">
          <H size={112}><Line i={0}><Count to={26} delay={300} /> езика.</Line><Line i={1}><Ser>Една програма.</Ser></Line></H>
          <div className="ld-mapcard ldrv" style={d(300)}>
            <svg viewBox={vb.join(' ')} className="ld-world">
              <path d={WORLD_LAND_PATH} className="ld-land" strokeWidth={0.6} />
              {LANGS.map((l) => {
                const [x, y] = project(COORDS[l]);
                const on = l === lang;
                return <g key={l}>{on && <circle cx={x} cy={y} r={rad * 2.4} className="ld-ping"><animate attributeName="r" values={`${rad};${rad * 3.4};${rad}`} dur="2s" repeatCount="indefinite" /></circle>}<circle cx={x} cy={y} r={on ? rad * 1.3 : rad * 0.8} className={on ? 'ld-dot on' : 'ld-dot'} /></g>;
              })}
            </svg>
          </div>
        </div>
        <div className="ld-editor ld-langcode ldrv" style={d(450)}>
          <div className="ld-tab"><span key={lang} className="ld-swap">{BG_NAMES[lang] ?? lang}</span><small>{i + 1} / {langs.length}</small></div>
          <div key={lang} className="ld-swap"><CodeBlock code={code} /></div>
          <Out result={r} delay={900} />
          <p className="ld-same">Същият резултат — на всеки език.</p>
        </div>
      </div>
    </Frame>
  );
}

// ---- 06 Live code -----------------------------------------------------------
// ---- 06 First program ------------------------------------------------------
// A program in Bulgarian grows in four steps; every step really runs.
const FIRST = [
  { kw: 'кажи', t: 'Кажи нещо', b: 'извежда текст', code: 'кажи("Здравей!")' },
  { kw: 'изкова', t: 'Запомни', b: 'създава променлива', code: 'изкова име бъде "Ана"\nкажи("Здравей, " + име + "!")' },
  { kw: 'цикъл', t: 'Повтори', b: 'докато условието е вярно', code: 'изкова име бъде "Ана"\nкажи("Здравей, " + име + "!")\nизкова n бъде 1\nцикъл n <= 3 ::\n  кажи(n * 2)\n  n бъде n + 1\n;;' },
  { kw: 'извикай', t: 'Своя дума', b: 'функция, която връща резултат', code: 'извикай удвои(x) ::\n  върни x * 2\n;;\nизкова име бъде "Ана"\nкажи("Здравей, " + име + "!")\nизкова n бъде 1\nцикъл n <= 3 ::\n  кажи(n + " × 2 = " + удвои(n))\n  n бъде n + 1\n;;' },
];
function Code() {
  const r0 = useRun(FIRST[0].code);
  const r1 = useRun(FIRST[1].code);
  const r2 = useRun(FIRST[2].code);
  const r3 = useRun(FIRST[3].code);
  const results = [r0, r1, r2, r3];
  // One step every 4.5 s; the finished program stays up a little longer, then it starts over.
  const tick = useTicker(4500, 100_000, 1200);
  const step = Math.min(tick % (FIRST.length + 1), FIRST.length - 1);
  const prev = new Set(step > 0 ? FIRST[step - 1].code.split('\n') : []);
  const lines = FIRST[step].code.split('\n');
  return (
    <Frame id="code" tone="ink" right="на живо · на български">
      <H size={100}><Line i={0}>Първата програма. <Ser>За минута.</Ser></Line></H>
      <div className="ld-first">
        <ol className="ld-feat ld-steps">
          {FIRST.map((f, i) => (
            <li key={f.kw} className={`ldrv ${i === step ? 'on' : i < step ? 'done' : ''}`} style={d(200 + i * 120)}>
              <span>{i < step ? '✓' : i + 1}</span><b>{f.t} <code>{f.kw}</code></b><small>{f.b}</small>
            </li>
          ))}
        </ol>
        <div className="ld-editor ld-first-code ldrv" style={d(350)}>
          <div className="ld-tab">първа.sdev <kbd>Ctrl</kbd>+<kbd className="press">Enter</kbd></div>
          <pre className="code"><code>{lines.map((l, i) => (
            <span key={`${step}-${i}`} className={`ln ${prev.has(l) ? '' : 'new'}`} style={d(i * 60)}>
              {highlightLine(l).map((t, k) => (t.kind === 'text' ? t.text : <span key={k} className={`t-${t.kind}`}>{t.text}</span>))}{'\n'}
            </span>
          ))}</code></pre>
        </div>
        <div className="ld-first-out ldrv" style={d(500)}>
          <span className="ld-label">изход</span>
          <div key={step}><Out result={results[step]} delay={500} /></div>
        </div>
      </div>
      <PhoneCue delay={1800}>Ваш ред: пясъчникът е на телефона</PhoneCue>
    </Frame>
  );
}

// ---- 07 Dialects ------------------------------------------------------------
const PIRATE: Words = { forge: 'скрий', be: 'е', speak: 'викни', iterate: 'плавай', through: 'по', conjure: 'заклинание', yield: 'дай' };
function Dialects() {
  const r = useRun(PROGRAM);
  const shown = useTicker(420, SLOTS.length, 900);
  const words = useMemo(() => {
    const w = { ...ENGLISH };
    SLOTS.slice(0, shown).forEach((s) => { w[s] = PIRATE[s]; });
    return w;
  }, [shown]);
  const mine = translate(PROGRAM, ENGLISH, words);
  return (
    <Frame id="dialects" right="Dialect Studio">
      <H size={112}><Line i={0}>Преименувай <Ser>всяка дума.</Ser></Line></H>
      <div className="ld-dia2">
        <div className="ld-editor ldrv" style={d(250)}><div className="ld-tab">main.sdev — английски</div><CodeBlock code={PROGRAM} /></div>
        <ul className="ld-map ldrv" style={d(400)}>
          {SLOTS.map((s, k) => <li key={s} className={k < shown ? 'on' : ''}><code>{s}</code><span>→</span><b>{PIRATE[s]}</b></li>)}
        </ul>
        <div className="ld-editor ldrv" style={d(550)}><div className="ld-tab">#!dialect пиратски</div><CodeBlock code={mine} /><Out result={shown >= SLOTS.length ? r : null} delay={200} /></div>
      </div>
      <div className="ld-dia-foot">
        <span className="ld-chip ink ldrv" style={d(700)}>Точен превод, дума по дума — без ИИ</span>
        <PhoneCue delay={1400}>Направи свой диалект на телефона</PhoneCue>
      </div>
    </Frame>
  );
}

// ---- 08 IDE -----------------------------------------------------------------
function Ide() {
  const F = [['Time-Travel дебъгер', 'програмата върви и назад, стъпка по стъпка'], ['Класна стая на живо', 'учител и ученици в реално време'], ['Тетрадки', 'код, смесен с обяснения'], ['Desktop · CLI · VS Code', 'и извън браузъра']];
  return (
    <Frame id="ide" right="sdev.codes/ide">
      <H size={112}><Line i={0}>Среда <Ser>без инсталация.</Ser></Line></H>
      <div className="ld-ide">
        <div className="ld-browser ldrv" style={d(250)}><div className="ld-browser-bar"><i /><i /><i /><span>sdev.codes/ide</span></div><img src="/media/ide.png" alt="" /></div>
        <div>
          <div className="ld-bignum ldrv" style={d(350)}><b><Count to={881} delay={500} /></b><span>вградени функции — със справочник и проверка, докато пишеш</span></div>
          <ol className="ld-feat small">{F.map(([a, b], i) => <li key={a} className="ldrv" style={d(500 + i * 120)}><span>{i + 1}</span><b>{a}</b><small>{b}</small></li>)}</ol>
        </div>
      </div>
    </Frame>
  );
}

// ---- 09 Pipeline ------------------------------------------------------------
const LINE = 'кажи(2 + 3 * 4)';
function TreeView({ node, depth = 0 }: { node: JNode; depth?: number }) {
  return (
    <div className="ld-tnode">
      <span className={`k-${node.kind}`} style={d(2000 + depth * 220)}>{node.kind === 'call' ? 'извикай' : node.label}</span>
      {node.children.length > 0 && <div className="ld-tkids">{node.children.map((c) => <TreeView key={c.id} node={c} depth={depth + 1} />)}</div>}
    </div>
  );
}
function Pipeline() {
  const j = useJourney(LINE);
  const tick = useTicker(650, 100_000, 4200);
  const steps = j?.steps ?? [];
  // The machine replays in a loop (with a pause on the result) while the slide is up.
  const step = steps.length ? tick % (steps.length + 4) : 0;
  const cur = steps[Math.min(step, Math.max(0, steps.length - 1))];
  const out = tick > 0 ? steps.slice(0, step + 1).find((s) => s.out)?.out : undefined;
  const call = j?.tree?.children[0];
  return (
    <Frame id="pipeline" tone="ink" right="един ред, пет етапа">
      <div className="ld-pipe-head">
        <H size={88}><Line i={0}>Какво става, когато</Line><Line i={1}>натиснеш <Ser>„Пусни“?</Ser></Line></H>
        <div className="ld-src ldrv" style={d(200)}><CodeBlock code={LINE} /></div>
      </div>
      <ol className="ld-pipe">
        <li className="ldrv" style={d(500)}>
          <span className="ld-label">1 · превод</span>
          <div className="ld-pairs">{j?.dialect?.pairs.map((p) => <div key={p.from}><code>{p.from}</code><span>→</span><b>{p.to}</b></div>) ?? '▍'}</div>
          <small>българските думи стават английски</small>
        </li>
        <li className="ldrv" style={d(1100)}>
          <span className="ld-label">2 · лексер</span>
          <div className="ld-toks">{j?.tokens.map((t, k) => <span key={k} className={`tk-${t.cls}`} style={d(1300 + k * 90)}>{t.text}</span>)}</div>
          <small>текстът се реже на думи</small>
        </li>
        <li className="ldrv" style={d(1700)}>
          <span className="ld-label">3 · парсер</span>
          <div className="ld-tree">{call ? <TreeView node={call} /> : '▍'}</div>
          <small>* е по-дълбоко — смята се първо</small>
        </li>
        <li className="ldrv" style={d(2700)}>
          <span className="ld-label">4 · байткод</span>
          <ol className="ld-bc">{j?.instructions.filter((x) => x.op !== 'HALT').map((x) => <li key={x.ip} className={cur && tick > 0 && step < steps.length && cur.ip === x.ip ? 'on' : ''}><code>{x.op}</code> <i>{x.operand}</i></li>)}</ol>
        </li>
        <li className="ldrv" style={d(3400)}>
          <span className="ld-label">5 · машина</span>
          <div className="ld-stack">{tick > 0 && step < steps.length && (cur?.stack ?? []).map((v, k) => <span key={k}>{v}</span>)}</div>
          <div className={`ld-result ${out ? 'in' : ''}`}>› {out ?? ''}</div>
          <small>стекът стъпка по стъпка</small>
        </li>
      </ol>
      <div className="ld-pipe-foot"><PhoneCue delay={3600}>Пусни свой ред през етапите — на телефона</PhoneCue></div>
    </Frame>
  );
}

// ---- 10 Compiler ------------------------------------------------------------
function Compiler() {
  const S = [['ЕТАП 0', 'sdev-seed.wasm', 'малка семенна машина на WebAssembly'], ['ЕТАП 1', 'sdev build compiler.sdev', 'компилаторът компилира собствения си код'], ['ЕТАП 2', './stage1 compiler.sdev', 'новият компилатор го прави отново'], ['ПРОВЕРКА', 'cmp stage1 stage2', 'идентични — до последния байт']];
  return (
    <Frame id="compiler" right="self-hosting" tone="ink">
      <div className="ld-comp">
        <div>
          <H size={120}><Line i={0}>Компилира</Line><Line i={1}><Ser>сам себе си.</Ser></Line></H>
          <p className="ld-p ldrv" style={d(300)}>Компилаторът на SDEV е написан на SDEV. При всяка промяна минава през два етапа и резултатите се сравняват байт по байт.</p>
          <div className="ld-88 ldrv" style={d(500)}><b><Count to={88} delay={2600} /></b><span>автоматични проверки — всички минават</span></div>
        </div>
        <ol className="ld-stages">
          {S.map(([a, b, c], i) => <li key={a} className={`ldrv ${i === 3 ? 'ok' : ''}`} style={d(500 + i * 450)}><span className="ld-label">{a}</span><code>{b}</code><small>{c}</small></li>)}
          <li className="ld-targets ldrv" style={d(2400)}>→ WebAssembly · Linux · Windows .exe · WASI 0.2</li>
        </ol>
      </div>
    </Frame>
  );
}

// ---- 11 Hardware ------------------------------------------------------------
function Hardware() {
  const oce = useRun(example('oce-ball'));
  const law = oce?.lines.join('\n').split('\n').find((l) => /vel_z \+= -/.test(l));
  return (
    <Frame id="hardware" right="платки · невронни мрежи · OCE">
      <H size={112}><Line i={0}>Отвъд <Ser>екрана.</Ser></Line></H>
      <div className="ld-hw">
        <div className="ld-card ldrv" style={d(250)}><span className="ld-big-n"><Count to={30} delay={400} /></span><b>вида платки</b><p>Arduino, ESP32, Pico и още. <strong><Count to={10232} delay={600} group /></strong> библиотеки, симулатор и качване направо от браузъра.</p><div className="ld-boards">{['Uno', 'Nano', 'Mega', 'ESP32', 'ESP8266', 'Pico', 'Pico W', 'Leonardo', '…'].map((b, k) => <span key={b} style={d(700 + k * 90)}>{b}</span>)}</div><div className="ld-led"><i /><code>pin 13 write high</code></div></div>
        <div className="ld-card ldrv" style={d(400)}><span className="ld-big-n">GPU</span><b>Невронни мрежи</b><p>Машинно обучение с автоматично диференциране и ускорение през WebGPU.</p><div className="ld-nn">{Array.from({ length: 12 }, (_, k) => <i key={k} style={d(k * 120)} />)}</div></div>
        <div className="ld-card ink ldrv" style={d(550)}><span className="ld-big-n lime">64 KB</span><b>Каузален двигател OCE</b><p>Гледа падаща топка и сам извежда закона — без обучение.</p><LiveCanvas result={oce} className="small" />{law && <code className="ld-law">{law.replace(/^law \d+ \[confidence \d+\]: /, '')}</code>}</div>
      </div>
    </Frame>
  );
}

// ---- 12 Architecture --------------------------------------------------------
function Architecture() {
  const L = [
    { p: 'web · hardware · ml · oce', t: 'Библиотеки', b: 'какво правиш с езика', c: 'card' },
    { p: 'IDE · CLI · Desktop · VS Code', t: 'Среда и инструменти', b: 'къде пишеш', c: 'green' },
    { p: 'dialect/ · agent/', t: 'Диалекти и анализатор', b: 'как те разбира', c: 'lime' },
    { p: 'lang/ · bin/', t: 'Ядро и компилатори', b: 'как се изпълнява', c: 'ink' },
  ];
  return (
    <Frame id="architecture" right="четири слоя">
      <div className="ld-arch">
        <div>
          <H size={112}><Line i={0}>Как е</Line><Line i={1}><Ser>подредено.</Ser></Line></H>
          <div className="ld-bignum ldrv" style={d(300)}><b><Count to={1024} delay={400} group />+</b><span>файла в проекта</span></div>
          <div className="ld-bignum ldrv" style={d(450)}><b>~<Count to={650} delay={600} /></b><span>от тях — написани на самия SDEV</span></div>
        </div>
        <div className="ld-layers">
          {L.map((m, i) => <div key={m.t} className={`ld-layer m-${m.c} ldrv`} style={d(1100 - i * 220)}><span className="ld-label">{m.p}</span><b>{m.t}</b><small>{m.b}</small></div>)}
          <p className="ld-layers-note ldrv" style={d(1400)}>↓ всеки слой стъпва на слоевете под него</p>
        </div>
      </div>
    </Frame>
  );
}

// ---- 13 Challenges ----------------------------------------------------------
function Challenges() {
  const C: [string, ReactNode][] = [
    ['Без чужди инструменти', 'Програми за Linux и Windows без C/C++ компилатор и без чужди библиотеки.'],
    ['Кодът ти е неприкосновен', 'No-Syntax помага, но никога не пренаписва код, който вече работи. Блоковете за платки се четат отделно.'],
    ['Еднакво навсякъде', <>Агент проверява <b className="ld-inline-n"><Count to={209} delay={900} /></b> възможности — в браузъра и на компютъра.</>],
    ['Бързо зареждане', 'Тежките части — компилатор, ИИ, симулатор — идват само когато потрябват.'],
  ];
  return (
    <Frame id="challenges" right="и как ги реших">
      <H size={112}><Line i={0}>Трудното — <Ser>и как го реших.</Ser></Line></H>
      <div className="ld-grid2">{C.map(([a, b], i) => <div key={a} className="ld-ch ldrv" style={d(250 + i * 140)}><span className="ld-big-n">{i + 1}</span><div><b>{a}</b><p>{b}</p></div></div>)}</div>
    </Frame>
  );
}

// ---- 14 Results -------------------------------------------------------------
function Results() {
  return (
    <Frame id="results" right="sdev.codes">
      <H size={120}><Line i={0}>Резултат <Ser>и какво следва.</Ser></Line></H>
      <div className="ld-res">
        <div className="ld-res-card ldrv" style={d(250)}><span className="ld-label">публикувано</span><b>sdev.codes</b><small>работи онлайн — отворете го още сега</small></div>
        <div className="ld-res-card ldrv" style={d(400)}><span className="ld-label">две книги · BG и EN</span><b><Count to={13600} delay={600} group />+</b><small>реда учебно съдържание</small></div>
        <div className="ld-res-card ldrv" style={d(550)}><span className="ld-label">сайтът</span><b><Count to={5} delay={800} /> езика</b><small>светла и тъмна тема</small></div>
        <div className="ld-res-card next ldrv" style={d(800)}><span className="ld-label">следва</span><b>ARM64</b><small>процесорите в телефоните — и нови виртуални сензори</small></div>
      </div>
    </Frame>
  );
}

// ---- 15 Thanks --------------------------------------------------------------
function Thanks() {
  const theme = useContext(ThemeCtx);
  return (
    <div className={`ld-slide ${theme} tone-lime ld-thanks ld-s-thanks`}>
      <header className="ld-eyebrow"><Logo big /><span className="ld-pill">{TOTAL} · Край</span></header>
      <div className="ld-thanks-main">
        <div>
          <H size={250}><Line i={0}><Ser>Благодаря!</Ser></Line></H>
          <div className="ld-thanks-row ldrv" style={d(400)}><span className="ld-chip ink">Въпроси?</span><span className="ld-chip">sdev.codes</span></div>
        </div>
      </div>
      <footer className="ld-foot"><span className="ld-who">Сава Миланов · VII а клас</span><span className="ld-label">ПМГ „Христо Смирненски“, гр. Перник · s.milanov2024@pmg-pernik.com</span></footer>
    </div>
  );
}

const SLIDES: Record<SlideId, () => ReactNode> = {
  cover: Cover, problem: Problem, idea: Idea, editions: Editions, languages: Languages, code: Code, dialects: Dialects,
  ide: Ide, pipeline: Pipeline, compiler: Compiler, hardware: Hardware, architecture: Architecture,
  challenges: Challenges, results: Results, thanks: Thanks,
};

/** One slide of the story on a 1920×1080 canvas (the caller scales it). */
export function LiveSlide({ index, theme = 'live' }: { index: number; theme?: DeckTheme }) {
  const id = STORY[index]?.id ?? 'cover';
  const S = SLIDES[id];
  return <ThemeCtx.Provider value={theme}><S key={`${theme}-${index}`} /></ThemeCtx.Provider>;
}
