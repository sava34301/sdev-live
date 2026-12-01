// Renders the cards of a phone scene (see content/scenes.json).
import { lazy, Suspense, useState } from 'react';
import { pick, useLang, useT } from '../i18n';
import type { Card } from '../scenes/types';
import type { Experience } from '../shared/state';
import { CodeBlock } from './CodeBlock';
import { RunnableCode } from './RunnableCode';
import { Led } from './Led';
import { CountUp, Editions, LEARN_LINKS, Rosetta, Targets } from './SiteCards';
import { GlossaryTerms } from '../phone/Glossary';
import { CHALLENGES } from '../experiences/challenges/check';

const SelfHost = lazy(() => import('../experiences/journey/SelfHost'));
const Playground = lazy(() => import('../experiences/playground/Playground'));
const LanguageMap = lazy(() => import('../experiences/languages/LanguageMap'));
const GuessLang = lazy(() => import('../experiences/languages/GuessLang'));
const TimeTravel = lazy(() => import('../experiences/journey/TimeTravel'));
const BoardSim = lazy(() => import('../experiences/board/BoardSim'));
const OceSensor = lazy(() => import('../experiences/board/OceSensor'));

export interface CardEnv {
  /** Sandbox unlocked: code cards get a "Run" button. */
  canRun: boolean;
  /** Experiences currently available to open. */
  available: Record<Experience, boolean>;
  openExperience: (e: Experience) => void;
  /** Opens other phone overlays (challenges, progress, glossary). */
  open?: (o: 'challenges' | 'progress' | 'glossary', arg?: string) => void;
}

export function CardView({ card, env }: { card: Card; env: CardEnv }) {
  const { lang } = useLang();
  const t = useT();
  switch (card.type) {
    case 'text':
      return (
        <article className="card">
          {card.title && <h3>{pick(card.title, lang)}</h3>}
          <p className="prose">{pick(card.body, lang)}</p>
        </article>
      );
    case 'image':
      return (
        <figure className="card card-media">
          <img src={card.src} alt={pick(card.alt, lang)} loading="lazy" decoding="async" />
          {card.caption && <figcaption>{pick(card.caption, lang)}</figcaption>}
        </figure>
      );
    case 'gallery':
      return (
        <div className="card card-gallery" role="list">
          {card.images.map((im) => (
            <figure key={im.src} role="listitem">
              <img src={im.src} alt={pick(im.alt, lang)} loading="lazy" decoding="async" />
              {im.alt && <figcaption>{pick(im.alt, lang)}</figcaption>}
            </figure>
          ))}
        </div>
      );
    case 'video':
      return <VideoCard card={card} />;
    case 'codeCompare':
      return <CodeCompare items={card.items} />;
    case 'code':
      return (
        <article className="card">
          {card.title && <h3 className="mono">{pick(card.title, lang)}</h3>}
          {env.canRun ? <RunnableCode code={card.code} /> : <CodeBlock code={card.code} />}
        </article>
      );
    case 'link':
      return (
        <a className="card card-link" href={card.url} target="_blank" rel="noopener noreferrer">
          <span>
            <strong>{pick(card.title, lang)}</strong>
            {card.body && <small>{pick(card.body, lang)}</small>}
          </span>
          <span aria-hidden="true" className="arrow">↗</span>
        </a>
      );
    case 'facts':
      return (
        <dl className="card card-facts">
          {card.items.map((f, i) => (
            <div key={i}>
              <dt><CountUp value={f.value} /></dt>
              <dd>{pick(f.label, lang)}</dd>
            </div>
          ))}
        </dl>
      );
    case 'expandable':
      return (
        <details className="card card-expand">
          <summary>{pick(card.title, lang)}</summary>
          <div className="expand-body">
            <p className="prose">{pick(card.body, lang)}</p>
            {card.code && (card.runnable && env.canRun ? <RunnableCode code={card.code} /> : <CodeBlock code={card.code} />)}
          </div>
        </details>
      );
    case 'experience': {
      if (!env.available[card.experience]) return null;
      const label = { sandbox: t('tryCode'), dialectStudio: t('makeDialect'), compilerJourney: t('compilerJourney') }[card.experience];
      return (
        <button className="card card-cta" onClick={() => env.openExperience(card.experience)}>
          <span>{label}</span>
          <span aria-hidden="true">→</span>
        </button>
      );
    }
    case 'selfhost':
      return (
        <div className="card">
          <Suspense fallback={<div className="skeleton" style={{ height: 320 }} />}>
            <SelfHost />
          </Suspense>
        </div>
      );
    case 'led':
      return <Led />;
    case 'playground':
      return (
        <div className="card card-play">
          <span className="label">§ {lang === 'bg' ? 'Истински компилатор. Тук.' : 'Real compiler. Right here.'}</span>
          {card.title && <h3>{pick(card.title, lang)}</h3>}
          <Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}><Playground ids={card.examples} /></Suspense>
        </div>
      );
    case 'languages':
      return (
        <div className="card">
          <span className="label">§ {lang === 'bg' ? 'Един език, 26 начина да го пишеш' : 'One language, twenty-six ways to write it'}</span>
          <Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}><LanguageMap /></Suspense>
        </div>
      );
    case 'editions':
      return <Editions />;
    case 'guessLang':
      return <Suspense fallback={<div className="skeleton" style={{ height: 260 }} />}><GuessLang /></Suspense>;
    case 'challenge': {
      const c = CHALLENGES.find((x) => x.id === card.id);
      if (!c) return null;
      return (
        <div className="card ch-push">
          <span className="label">§ {lang === 'bg' ? 'Бонус предизвикателство' : 'Bonus challenge'}</span>
          <h3>{pick(c.title, lang)}</h3>
          <p className="prose">{pick(c.goal, lang)}</p>
          {env.available.sandbox && env.open
            ? <button className="btn btn-primary" onClick={() => env.open?.('challenges', c.id)}>{lang === 'bg' ? 'Реши го →' : 'Solve it →'}</button>
            : <p className="note">{lang === 'bg' ? 'Отваря се, когато Сава отключи пясъчника.' : 'Opens once Sava unlocks the sandbox.'}</p>}
        </div>
      );
    }
    case 'glossary':
      return <div className="card"><span className="label">§ {lang === 'bg' ? 'Речник' : 'Glossary'}</span><GlossaryTerms terms={card.terms} /></div>;
    case 'timeTravel':
      return <div className="card"><span className="label">§ Time-Travel</span><Suspense fallback={<div className="skeleton" style={{ height: 260 }} />}><TimeTravel /></Suspense></div>;
    case 'board':
      return <div className="card"><span className="label">§ {lang === 'bg' ? 'Виртуална платка' : 'Virtual board'}</span><Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}><BoardSim /></Suspense></div>;
    case 'oceSensor':
      return <div className="card"><span className="label">§ {lang === 'bg' ? 'Мини OCE · виртуален сензор' : 'Mini OCE · virtual sensor'}</span><Suspense fallback={<div className="skeleton" style={{ height: 300 }} />}><OceSensor /></Suspense></div>;
    case 'challenges':
      if (!env.available.sandbox || !env.open) return null;
      return (
        <button className="card card-cta lime" onClick={() => env.open?.('challenges')}>
          <span>{lang === 'bg' ? 'Предизвикателства: реши 7 задачи' : 'Challenges: solve 7 tasks'}</span><span aria-hidden="true">→</span>
        </button>
      );
    case 'rosetta':
      return <Rosetta />;
    case 'targets':
      return <Targets />;
    case 'learn':
      return (
        <div className="card learn">
          <span className="label">§ {lang === 'bg' ? 'Всичко е отворено за четене' : 'Everything is open to read'}</span>
          {LEARN_LINKS.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer"><span>{pick(l.title, lang)}</span><span aria-hidden="true">↗</span></a>
          ))}
        </div>
      );
  }
}

function VideoCard({ card }: { card: Extract<Card, { type: 'video' }> }) {
  const { lang } = useLang();
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <figure className="card card-media">
      {open ? (
        // Short clips: muted, with subtitles, loaded only when opened.
        <video src={card.src} poster={card.poster} controls autoPlay muted playsInline preload="none">
          {card.captions && <track kind="subtitles" src={card.captions} srcLang={lang} default />}
        </video>
      ) : (
        <button className="video-poster" onClick={() => setOpen(true)} style={card.poster ? { backgroundImage: `url(${card.poster})` } : undefined}>
          <span aria-hidden="true">▶</span> {t('tapToPlay')}
        </button>
      )}
      {card.title && <figcaption>{pick(card.title, lang)}</figcaption>}
    </figure>
  );
}

function CodeCompare({ items }: { items: { lang: string; code: string; note?: import('../i18n').Localized }[] }) {
  const { lang } = useLang();
  const [tab, setTab] = useState(items.length - 1);
  const cur = items[tab];
  return (
    <div className="card card-compare">
      <div className="tabs" role="tablist">
        {items.map((it, i) => (
          <button key={it.lang} role="tab" aria-selected={i === tab} className={i === tab ? 'on' : ''} onClick={() => setTab(i)}>
            {it.lang}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        <CodeBlock code={cur.code} />
        {cur.note && <p className="note">{pick(cur.note, lang)}</p>}
      </div>
    </div>
  );
}
