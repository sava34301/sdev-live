// The audience's phone: a personal second screen that follows the talk.
// Nothing done here ever leaves the phone (except a certificate request).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { pick, useLang, useT, type TKey } from '../i18n';
import { useLiveState } from '../sync/useLiveState';
import { SLIDE_IDS, type Experience, type LiveState, type PushedCard } from '../shared/state';
import { SLIDE_TITLES } from '../slides/titles';
import { PUSH, SCENES, pushCard, type PushSource } from '../scenes/types';
import { CardView, type CardEnv } from '../cards/Cards';
import { LangSwitch } from './LangSwitch';
import { Logo } from './Logo';
import { ErrorBoundary } from './ErrorBoundary';
import { AccentTitle, HeroTitle, Marquee, Stats } from './Hero';
import { LEARN_LINKS } from '../cards/SiteCards';
import { QuizCard, hasQuiz } from '../cards/Quiz';
import { BadgeToast } from '../progress/BadgeToast';
import { award, useProgress } from '../progress/progress';
import config from '@content/config.json';
import './phone.css';

const Sandbox = lazy(() => import('../experiences/sandbox/Sandbox'));
const Modules = lazy(() => import('../experiences/journey/Modules'));
const DialectStudio = lazy(() => import('../experiences/dialect/DialectStudio'));
const Certificate = lazy(() => import('../certificate/Certificate'));
const Challenges = lazy(() => import('../experiences/challenges/Challenges'));
const ProgressPanel = lazy(() => import('../progress/ProgressPanel'));
const Glossary = lazy(() => import('./Glossary'));

type Overlay = Experience | 'certificate' | 'timeline' | 'challenges' | 'progress' | 'glossary' | null;
const EXP_LABEL: Record<Experience, TKey> = { sandbox: 'tryCode', dialectStudio: 'makeDialect', compilerJourney: 'compilerJourney' };
const EXP_TITLE: Record<Experience, TKey> = { sandbox: 'sandboxTitle', dialectStudio: 'makeDialect', compilerJourney: 'compilerJourney' };

function useStored<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s === null ? initial : JSON.parse(s); } catch { return initial; }
  });
  return [v, (nv: T) => { setV(nv); try { localStorage.setItem(key, JSON.stringify(nv)); } catch { /* ignore */ } }];
}

export default function Phone({ preview = false }: { preview?: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const { state, conn } = useLiveState(preview ? 'present' : 'phone', preview);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [followFrom, setFollowFrom] = useState<number | null>(null);
  const [sheet, setSheet] = useState<PushedCard | null>(null);
  const [challengeId, setChallengeId] = useState<string | undefined>();
  const [pushed, setPushed] = useStored<PushedCard[]>(`sdev-live:${state.sessionId}:pushed`, []);
  const [maxSeen, setMaxSeen] = useStored<number>(`sdev-live:${state.sessionId}:maxSeen`, 0);
  const [certSeen, setCertSeen] = useStored<boolean>(`sdev-live:${state.sessionId}:certSeen`, false);
  const lastSlide = useRef(state.slideIndex);
  const sceneRef = useRef<HTMLDivElement>(null);

  const ended = state.status === 'ended';
  const available: Record<Experience, boolean> = useMemo(() => ({
    sandbox: ended || (state.unlocked.sandbox && !state.panic),
    dialectStudio: ended || (state.unlocked.dialectStudio && !state.panic),
    compilerJourney: ended || (state.unlocked.compilerJourney && !state.panic),
  }), [ended, state.unlocked, state.panic]);

  // Slide changes: follow, unless the person is inside a big experience.
  useEffect(() => {
    if (state.slideIndex > maxSeen) setMaxSeen(state.slideIndex);
    if (state.slideIndex !== lastSlide.current) {
      const inExperience = overlay === 'sandbox' || overlay === 'dialectStudio' || overlay === 'compilerJourney';
      if (inExperience) setFollowFrom(state.slideIndex);
      else {
        if (overlay === 'timeline') setOverlay(null);
        sceneRef.current?.scrollTo?.({ top: 0 });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      lastSlide.current = state.slideIndex;
    }
  }, [state.slideIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pushed material slides up from the bottom (once per push).
  useEffect(() => {
    const p = state.pushedCard;
    if (!p || pushed.some((x) => x.id === p.id) || state.status === 'waiting') return;
    setPushed([...pushed, p].slice(-30));
    setSheet(p);
  }, [state.pushedCard?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Panic: everyone back to the simple view.
  useEffect(() => {
    if (state.panic && overlay && overlay !== 'certificate' && overlay !== 'timeline') {
      setOverlay(null);
      setFollowFrom(null);
    }
  }, [state.panic]); // eslint-disable-line react-hooks/exhaustive-deps

  // The certificate surprise, once.
  useEffect(() => {
    if (state.unlocked.certificate && !certSeen && !preview) {
      setCertSeen(true);
      setOverlay('certificate');
    }
  }, [state.unlocked.certificate]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { document.title = 'SDEV Live'; document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (state.status === 'waiting' && !preview && state.updatedAt > 0) award('early-bird'); }, [state.status, state.updatedAt, preview]);

  const env: CardEnv = { canRun: available.sandbox, available, openExperience: (e) => setOverlay(e), open: (o, arg) => { setChallengeId(arg); setSheet(null); setOverlay(o); } };
  const isExperience = overlay === 'sandbox' || overlay === 'dialectStudio' || overlay === 'compilerJourney';

  return (
    <div className={`phone ${overlay ? 'has-overlay' : ''}`}>
      <TopBar state={state} conn={conn} onOpen={(o) => setOverlay(o)} />

      {state.status === 'waiting' && <Waiting />}

      {state.status === 'live' && (
        <main className="scene" ref={sceneRef} key={state.slide} aria-live="polite">
          <header className="scene-head">
            <span className="label">§{String(state.slideIndex + 1).padStart(2, '0')} — {lang === 'bg' ? 'слайд' : 'slide'} {state.slideIndex + 1} / {SLIDE_IDS.length}</span>
            <AccentTitle text={pick(SLIDE_TITLES[state.slide], lang)} />
          </header>
          {SCENES[state.slide].map((card, i) => <ErrorBoundary key={`${state.slide}-${i}`}><CardView card={card} env={env} /></ErrorBoundary>)}
          {hasQuiz(state.slide) && <QuizCard slide={state.slide} />}
        </main>
      )}

      {ended && <Ended env={env} onCertificate={() => setOverlay('certificate')} />}

      {state.status !== 'waiting' && (
        <nav className="bottom-bar">
          {(Object.keys(available) as Experience[]).filter((e) => available[e]).map((e) => (
            <button key={e} className="btn btn-exp" onClick={() => setOverlay(e)}>{t(EXP_LABEL[e])}</button>
          ))}
          {available.sandbox && <button className="btn btn-exp" onClick={() => { setChallengeId(undefined); setOverlay('challenges'); }}>{lang === 'bg' ? 'Предизвикателства' : 'Challenges'}</button>}
          {state.unlocked.certificate && <button className="btn btn-exp btn-cert" onClick={() => setOverlay('certificate')}>{t('getCertificate')}</button>}
          {state.status === 'live' && <button className="btn btn-ghost" onClick={() => setOverlay('timeline')}>{t('missedSomething')}</button>}
        </nav>
      )}

      <Privacy />
      {!preview && <BadgeToast />}

      {overlay && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={overlay}>
          <header className="overlay-head">
            <button className="btn btn-ghost btn-small" onClick={() => { setOverlay(null); setFollowFrom(null); }}>← {t('back')}</button>
            <h2>{isExperience ? t(EXP_TITLE[overlay as Experience]) : overlay === 'timeline' ? t('timeline') : overlay === 'challenges' ? (lang === 'bg' ? 'Предизвикателства' : 'Challenges') : overlay === 'progress' ? (lang === 'bg' ? 'Моят напредък' : 'My progress') : overlay === 'glossary' ? (lang === 'bg' ? 'Речник' : 'Glossary') : t('getCertificate')}</h2>
          </header>
          {followFrom !== null && isExperience && (
            <div className="follow-toast" role="status">
              <span>{t('followToast', { n: followFrom + 1 })}</span>
              <button className="btn btn-small" onClick={() => { setOverlay(null); setFollowFrom(null); }}>{t('follow')}</button>
              <button className="btn btn-ghost btn-small" aria-label={t('stay')} onClick={() => setFollowFrom(null)}>✕</button>
            </div>
          )}
          <div className="overlay-body">
            <ErrorBoundary key={overlay}>
            <Suspense fallback={<div className="skeleton" style={{ height: 320 }} />}>
              {overlay === 'sandbox' && <Sandbox dialects={available.dialectStudio} onMakeDialect={() => setOverlay('dialectStudio')} />}
              {overlay === 'compilerJourney' && <Modules />}
              {overlay === 'dialectStudio' && <DialectStudio />}
              {overlay === 'certificate' && <Certificate unlocked={state.unlocked.certificate} />}
              {overlay === 'challenges' && <Challenges initial={challengeId} />}
              {overlay === 'progress' && <ProgressPanel onChallenges={available.sandbox ? () => setOverlay('challenges') : undefined} />}
              {overlay === 'glossary' && <Glossary />}
              {overlay === 'timeline' && <Timeline upTo={Math.max(maxSeen, state.slideIndex)} pushed={pushed} env={env} />}
            </Suspense>
            </ErrorBoundary>
          </div>
        </div>
      )}

      {sheet && (
        <div className="sheet" role="dialog" aria-label={t('pushed')}>
          <div className="sheet-head">
            <strong>{t('pushed')}</strong>
            <button className="btn btn-ghost btn-small" onClick={() => setSheet(null)} aria-label={t('close')}>✕</button>
          </div>
          {pushCard(sheet.slide, sheet.card) && <ErrorBoundary><CardView card={pushCard(sheet.slide, sheet.card)!} env={env} /></ErrorBoundary>}
        </div>
      )}
    </div>
  );

}

function TopBar({ state, conn, onOpen }: { state: LiveState; conn: string; onOpen: (o: 'progress' | 'glossary') => void }) {
  const t = useT();
  const { lang } = useLang();
  const { badges } = useProgress();
  const live = state.status === 'live';
  return (
    <header className="topbar">
      <Logo small />
      <div className="topbar-title">
        {live ? (
          <>
            <span className="num">{String(state.slideIndex + 1).padStart(2, '0')} / {SLIDE_IDS.length}</span>
            <span className="title">{pick(SLIDE_TITLES[state.slide], lang)}</span>
          </>
        ) : <span className="title">SDEV Live</span>}
      </div>
      <span className={`conn conn-${conn}`} title={conn === 'open' ? t('connected') : t('connecting')} aria-label={conn === 'open' ? t('connected') : t('connecting')} />
      <button className="icon-btn" onClick={() => onOpen('glossary')} aria-label={lang === 'bg' ? 'Речник' : 'Glossary'} title={lang === 'bg' ? 'Речник' : 'Glossary'}>Аа</button>
      <button className="badge-chip" onClick={() => onOpen('progress')} aria-label={lang === 'bg' ? 'Моят напредък' : 'My progress'}>
        <span className="star" aria-hidden="true">★</span><span key={badges.length} className="count">{badges.length}</span>
      </button>
      <LangSwitch />
      {conn !== 'open' && <div className="conn-banner" role="status">{conn === 'connecting' ? t('connecting') : t('reconnecting')}</div>}
      {state.panic && live && <div className="panic-banner" role="status">{t('panicNote')}</div>}
      {live && <span className="slide-progress" style={{ width: `${((state.slideIndex + 1) / SLIDE_IDS.length) * 100}%` }} aria-hidden="true" />}
    </header>
  );
}

function Waiting() {
  const t = useT();
  const { lang } = useLang();
  return (
    <main className="waiting">
      <div className="eyebrow"><span className="label">SDEV 5.1.0</span><span className="label">{lang === 'bg' ? '26 езика · WebAssembly' : '26 languages · WebAssembly'}</span></div>
      {lang === 'bg'
        ? <HeroTitle lines={['Пиши код', 'така, както']} accent="говориш." />
        : <HeroTitle lines={['Write code', 'the way you']} accent="speak." />}
      <p className="hero-sub">{lang === 'bg' ? 'SDEV е език за програмиране, който се чете като обикновен език, работи веднага в браузъра и се компилира до бързи програми. Дори компилаторът му е написан на SDEV.' : 'sdev is a programming language that reads like everyday language, runs instantly in your browser, and compiles to fast native programs. Even its own compiler is written in sdev.'}</p>
      <div className="hero-wait" role="status">
        <span className="pulse-dot" aria-hidden="true" />
        <div><strong>{t('waitingTitle')}</strong><p>{t('waitingBody')}</p></div>
      </div>
      <Marquee />
      <Stats />
      <p className="label">{pick(config.eventName, lang)}</p>
      <LangSwitch big />
    </main>
  );
}

function Timeline({ upTo, pushed, env }: { upTo: number; pushed: PushedCard[]; env: CardEnv }) {
  const t = useT();
  const { lang } = useLang();
  const slides = SLIDE_IDS.slice(0, upTo + 1).map((id, i) => ({ id, i })).reverse();
  return (
    <div className="timeline">
      {pushed.length > 0 && (
        <section>
          <h3 className="tl-head">{t('pushed')}</h3>
          {[...pushed].reverse().map((p) => { const c = pushCard(p.slide, p.card); return c && <ErrorBoundary key={p.id}><CardView card={c} env={env} /></ErrorBoundary>; })}
        </section>
      )}
      {slides.map(({ id, i }) => (
        <details key={id} className="tl-slide" open={i === upTo}>
          <summary><span className="num">{String(i + 1).padStart(2, '0')}</span> {pick(SLIDE_TITLES[id], lang)}</summary>
          {SCENES[id].map((card, k) => <CardView key={k} card={card} env={env} />)}
          {hasQuiz(id) && <QuizCard slide={id} />}
        </details>
      ))}
    </div>
  );
}

function Ended({ env, onCertificate }: { env: CardEnv; onCertificate: () => void }) {
  const t = useT();
  const { lang } = useLang();
  return (
    <main className="ended">
      <section className="ended-hero">
        <span className="label">§15 — {lang === 'bg' ? 'край' : 'the end'}</span>
        <h1 className="display">{lang === 'bg' ? <>Първата ти програма е <span className="serif-i">на един клик.</span></> : <>Your first program is <span className="serif-i">one click away.</span></>}</h1>
        <p>{t('endedBody')}</p>
        <div className="ended-actions">
          <button className="btn btn-primary btn-big" onClick={onCertificate}>{t('getCertificate')}</button>
          <a className="btn btn-ghost" href={`${config.sdevSite}/ide`} target="_blank" rel="noopener noreferrer">{lang === 'bg' ? 'Отвори IDE-то' : 'Open the IDE'} ↗</a>
        </div>
      </section>
      <div className="section-head"><span className="label">§ {t('endedTitle')}</span></div>
      {SLIDE_IDS.map((id, i) => (
        <details key={id} className="tl-slide">
          <summary><span className="num">{String(i + 1).padStart(2, '0')}</span> {pick(SLIDE_TITLES[id], lang)}</summary>
          {SCENES[id].map((card, k) => <ErrorBoundary key={k}><CardView card={card} env={env} /></ErrorBoundary>)}
          {hasQuiz(id) && <QuizCard slide={id} />}
        </details>
      ))}
      <div className="section-head"><span className="label">§ {lang === 'bg' ? 'Бонус материали от Сава' : 'Bonus material from Sava'}</span></div>
      {(Object.keys(PUSH).filter((k) => !k.startsWith('_')) as PushSource[]).map((src) => (
        <details key={`push-${src}`} className="tl-slide">
          <summary><span className="num">{src === 'general' ? '★' : String(SLIDE_IDS.indexOf(src as never) + 1).padStart(2, '0')}</span> {src === 'general' ? (lang === 'bg' ? 'Общо' : 'General') : pick(SLIDE_TITLES[src as keyof typeof SLIDE_TITLES], lang)} <span className="badge">{lang === 'bg' ? 'бонус' : 'bonus'}</span></summary>
          {PUSH[src].map((card, k) => <ErrorBoundary key={k}><CardView card={card} env={env} /></ErrorBoundary>)}
        </details>
      ))}
      <footer className="footer">
        <span className="logo"><span className="logo-tile">S.</span><span className="logo-word">sdev</span></span>
        <p>{lang === 'bg' ? 'Самохостващ се език за програмиране. Пиши с обикновени думи, пускай го в браузъра или като нативна програма.' : 'A self-hosting programming language. Write in plain words, run it in the browser or as a native program.'}</p>
        <div className="footer-cols">
          <div><span className="label">{lang === 'bg' ? 'Научи' : 'Learn'}</span><ul>{LEARN_LINKS.slice(0, 6).map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{pick(l.title, lang)}</a></li>)}</ul></div>
          <div><span className="label">{lang === 'bg' ? 'Екосистема' : 'Ecosystem'}</span><ul>{LEARN_LINKS.slice(6).map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer">{pick(l.title, lang)}</a></li>)}</ul></div>
        </div>
        <p className="big-serif">{lang === 'bg' ? 'Компилиран от самия себе си, байт по байт.' : 'Compiled by itself, byte for byte.'}</p>
      </footer>
    </main>
  );
}

function Privacy() {
  const t = useT();
  return (
    <details className="privacy">
      <summary>{t('whatWeKeep')}</summary>
      <p>{t('whatWeKeepBody')}</p>
    </details>
  );
}
