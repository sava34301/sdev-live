// The audience's phone: a personal second screen that follows the talk.
// Nothing done here ever leaves the phone (except a certificate request).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { pick, useLang, useT, type TKey } from '../i18n';
import { useLiveState } from '../sync/useLiveState';
import { SLIDE_IDS, type Experience, type LiveState, type PushedCard } from '../shared/state';
import { SLIDE_TITLES } from '../slides/titles';
import { SCENES } from '../scenes/types';
import { CardView, type CardEnv } from '../cards/Cards';
import { LangSwitch } from './LangSwitch';
import { Logo } from './Logo';
import { ErrorBoundary } from './ErrorBoundary';
import config from '@content/config.json';
import './phone.css';

const Sandbox = lazy(() => import('../experiences/sandbox/Sandbox'));
const Modules = lazy(() => import('../experiences/journey/Modules'));
const DialectStudio = lazy(() => import('../experiences/dialect/DialectStudio'));
const Certificate = lazy(() => import('../certificate/Certificate'));

type Overlay = Experience | 'certificate' | 'timeline' | null;
const EXP_LABEL: Record<Experience, TKey> = { sandbox: 'tryCode', dialectStudio: 'makeDialect', compilerJourney: 'compilerJourney' };
const EXP_TITLE: Record<Experience, TKey> = { sandbox: 'sandboxTitle', dialectStudio: 'makeDialect', compilerJourney: 'compilerJourney' };

function useStored<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try { const s = localStorage.getItem(key); return s === null ? initial : JSON.parse(s); } catch { return initial; }
  });
  return [v, (nv: T) => { setV(nv); try { localStorage.setItem(key, JSON.stringify(nv)); } catch { /* ignore */ } }];
}

export default function Phone() {
  const t = useT();
  const { lang } = useLang();
  const { state, conn } = useLiveState('phone');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [followFrom, setFollowFrom] = useState<number | null>(null);
  const [sheet, setSheet] = useState<PushedCard | null>(null);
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
    if (state.unlocked.certificate && !certSeen) {
      setCertSeen(true);
      setOverlay('certificate');
    }
  }, [state.unlocked.certificate]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { document.title = 'SDEV Live'; document.documentElement.lang = lang; }, [lang]);

  const env: CardEnv = { canRun: available.sandbox, available, openExperience: (e) => setOverlay(e) };
  const isExperience = overlay === 'sandbox' || overlay === 'dialectStudio' || overlay === 'compilerJourney';

  return (
    <div className={`phone ${overlay ? 'has-overlay' : ''}`}>
      <TopBar state={state} conn={conn} />

      {state.status === 'waiting' && <Waiting />}

      {state.status === 'live' && (
        <main className="scene" ref={sceneRef} key={state.slide} aria-live="polite">
          {SCENES[state.slide].map((card, i) => <ErrorBoundary key={`${state.slide}-${i}`}><CardView card={card} env={env} /></ErrorBoundary>)}
        </main>
      )}

      {ended && <Ended env={env} onCertificate={() => setOverlay('certificate')} />}

      {state.status !== 'waiting' && (
        <nav className="bottom-bar">
          {(Object.keys(available) as Experience[]).filter((e) => available[e]).map((e) => (
            <button key={e} className="btn btn-exp" onClick={() => setOverlay(e)}>{t(EXP_LABEL[e])}</button>
          ))}
          {state.unlocked.certificate && <button className="btn btn-exp btn-cert" onClick={() => setOverlay('certificate')}>{t('getCertificate')}</button>}
          {state.status === 'live' && <button className="btn btn-ghost" onClick={() => setOverlay('timeline')}>{t('missedSomething')}</button>}
        </nav>
      )}

      <Privacy />

      {overlay && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={overlay}>
          <header className="overlay-head">
            <button className="btn btn-ghost btn-small" onClick={() => { setOverlay(null); setFollowFrom(null); }}>← {t('back')}</button>
            <h2>{isExperience ? t(EXP_TITLE[overlay as Experience]) : overlay === 'timeline' ? t('timeline') : t('getCertificate')}</h2>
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
              {overlay === 'sandbox' && <Sandbox />}
              {overlay === 'compilerJourney' && <Modules />}
              {overlay === 'dialectStudio' && <DialectStudio />}
              {overlay === 'certificate' && <Certificate unlocked={state.unlocked.certificate} />}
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
          {SCENES[sheet.slide]?.[sheet.card] && <ErrorBoundary><CardView card={SCENES[sheet.slide][sheet.card]} env={env} /></ErrorBoundary>}
        </div>
      )}
    </div>
  );

}

function TopBar({ state, conn }: { state: LiveState; conn: string }) {
  const t = useT();
  const { lang } = useLang();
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
      <LangSwitch />
      {conn !== 'open' && <div className="conn-banner" role="status">{conn === 'connecting' ? t('connecting') : t('reconnecting')}</div>}
      {state.panic && live && <div className="panic-banner" role="status">{t('panicNote')}</div>}
    </header>
  );
}

function Waiting() {
  const t = useT();
  const { lang } = useLang();
  return (
    <main className="waiting">
      <Logo />
      <h1>{t('waitingTitle')}</h1>
      <p>{t('waitingBody')}</p>
      <p className="event">{pick(config.eventName, lang)}</p>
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
          {[...pushed].reverse().map((p) => SCENES[p.slide]?.[p.card] && <CardView key={p.id} card={SCENES[p.slide][p.card]} env={env} />)}
        </section>
      )}
      {slides.map(({ id, i }) => (
        <details key={id} className="tl-slide" open={i === upTo}>
          <summary><span className="num">{String(i + 1).padStart(2, '0')}</span> {pick(SLIDE_TITLES[id], lang)}</summary>
          {SCENES[id].map((card, k) => <CardView key={k} card={card} env={env} />)}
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
        <h1>{t('endedTitle')}</h1>
        <p>{t('endedBody')}</p>
        <div className="ended-actions">
          <button className="btn btn-primary btn-big" onClick={onCertificate}>{t('getCertificate')}</button>
          <a className="btn btn-ghost" href={config.sdevSite} target="_blank" rel="noopener noreferrer">{t('visitSdev')} ↗</a>
        </div>
      </section>
      {SLIDE_IDS.map((id, i) => (
        <details key={id} className="tl-slide">
          <summary><span className="num">{String(i + 1).padStart(2, '0')}</span> {pick(SLIDE_TITLES[id], lang)}</summary>
          {SCENES[id].map((card, k) => <CardView key={k} card={card} env={env} />)}
        </details>
      ))}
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
