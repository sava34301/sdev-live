// /control — the presenter's panel on the laptop screen. The only place that
// changes anything. Keys: ← → Space PageUp PageDown (clicker), B blackout.
import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import config from '@content/config.json';
import { useControl } from '../sync/useControl';
import { loadDeck, type Slide } from '../slides/deck';
import { SlideView } from '../slides/SlideView';
import { slideOverlay } from '../slides/overlays';
import { EXPERIENCE_SLIDE, SLIDE_IDS, initialState, type Experience, type LiveState } from '../shared/state';
import { PUSH, cardLabel, type PushSource } from '../scenes/types';
import { pick } from '../i18n';
import { Stage } from '../slides/Stage';
import '../slides/deck.css';

const LiveSlide = lazy(() => import('../live-deck/LiveDeck').then((m) => ({ default: m.LiveSlide })));
import './control.css';

const EXP_NAMES: Record<Experience, string> = { sandbox: 'пясъчника', dialectStudio: 'диалектите', compilerJourney: 'компилатора' };

function goTo(s: LiveState, idx: number): LiveState {
  const i = Math.max(0, Math.min(SLIDE_IDS.length - 1, idx));
  const startNow = s.status === 'waiting' && i > 0;
  return {
    ...s,
    slideIndex: i,
    slide: SLIDE_IDS[i],
    step: 0,
    status: startNow ? 'live' : s.status,
    startedAt: startNow ? Date.now() : s.startedAt,
  };
}

export default function Control() {
  const [navDir, setNavDir] = useState<null | ((d: 1 | -1) => void)>(null);
  const ctl = useControl((d) => navDir?.(d));
  const { state, update, key, setKey, conn, auth, phones } = ctl;
  const [deck, setDeck] = useState<Slide[] | null>(null);
  // Bonus cards already sent in this session (only for the presenter's overview).
  const sentKey = `sdev-live:sent:${state.sessionId}:${state.startedAt ?? 0}`;
  const [sent, setSent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(sentKey) ?? '[]'); } catch { return []; } });
  useEffect(() => { try { setSent(JSON.parse(localStorage.getItem(sentKey) ?? '[]')); } catch { setSent([]); } }, [sentKey]);
  const markSent = (k: string) => setSent((list) => { const next = list.includes(k) ? list : [...list, k]; try { localStorage.setItem(sentKey, JSON.stringify(next)); } catch { /* ignore */ } return next; });

  useEffect(() => { loadDeck().then(setDeck); document.title = 'SDEV — контролен панел'; }, []);

  const nav = useCallback((d: 1 | -1) => update((s) => goTo(s, s.slideIndex + d)), [update]);
  useEffect(() => { setNavDir(() => nav); }, [nav]);

  useEffect(() => {
    if (!key) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea')) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); nav(1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); nav(-1); }
      else if (e.key === 'b' || e.key === 'B' || e.key === '.') update((s) => ({ ...s, blackout: !s.blackout }));
      else if (e.key === 'Home') update((s) => goTo(s, 0));
      else if (e.key === 'End') update((s) => goTo(s, SLIDE_IDS.length - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [key, nav, update]);

  if (!key || auth === 'bad') return <Login onKey={setKey} wrong={auth === 'bad'} />;

  const slide = deck?.[state.slideIndex];
  const next = deck?.[state.slideIndex + 1];
  const offered = (Object.keys(EXPERIENCE_SLIDE) as Experience[]).filter((e) => EXPERIENCE_SLIDE[e] === state.slide);
  const serverColor = conn === 'open' && auth === 'ok' ? 'green' : conn === 'open' ? 'yellow' : 'red';
  const serverText = conn !== 'open' ? 'няма връзка — само проектор' : auth === 'ok' ? 'свързан' : 'проверка на ключа…';

  return (
    <div className="control">
      <header className="ctl-top">
        <strong>SDEV Live · контролен панел</strong>
        <Timer state={state} />
        <span className={`status-pill ${serverColor}`}>● сървър: {serverText}</span>
        <span className="status-pill">📱 {phones} телефона</span>
        <span className={`status-pill state-${state.status}`}>{state.status === 'waiting' ? 'чака' : state.status === 'live' ? 'на живо' : 'край'}</span>
        <a className="ctl-link" href="/present" target="sdev-present">Отвори /present ↗</a>
      </header>

      <div className="ctl-main">
        <section className="ctl-current">
          <div className="ctl-label">Сега · {state.slideIndex + 1} / {SLIDE_IDS.length} · {slide?.title}</div>
          <div className="ctl-thumb big">{slide && <Thumb live={state.deck === 'live'} slide={slide} overlay />}{state.blackout && <div className="ctl-black">ЗАТЪМНЕНО (B)</div>}</div>
          <div className="ctl-nav">
            <button className="cbtn" onClick={() => nav(-1)} disabled={state.slideIndex === 0}>← Предишен</button>
            {state.status === 'waiting' && <button className="cbtn primary" onClick={() => update((s) => ({ ...s, status: 'live', startedAt: Date.now() }))}>▶ Започни</button>}
            <button className="cbtn primary" onClick={() => nav(1)} disabled={state.slideIndex === SLIDE_IDS.length - 1}>Следващ →</button>
          </div>
          <div className="ctl-strip" role="list" aria-label="Всички слайдове">
            {deck?.map((d) => (
              <button key={d.id} role="listitem" className={`ctl-mini ${d.index === state.slideIndex ? 'on' : ''}`} title={`${d.index + 1}. ${d.title}`}
                onClick={() => update((s) => goTo(s, d.index))}>
                <Thumb live={state.deck === 'live'} slide={d} />
                <span className="ctl-mini-n">{d.index + 1}</span>
                {Object.values(EXPERIENCE_SLIDE).includes(d.id) && <span className="ctl-mini-dot" aria-label="голямо преживяване" />}
              </button>
            ))}
          </div>
        </section>

        <section className="ctl-side">
          <div className="ctl-label">След това</div>
          <div className="ctl-thumb small">{next ? <Thumb live={state.deck === 'live'} slide={next} /> : <div className="ctl-end">Край</div>}</div>
          <div className="ctl-label">Бележки</div>
          <div className="ctl-notes">{slide?.notes}</div>
        </section>

        <section className="ctl-phone">
          <div className="ctl-label">Телефонът сега</div>
          <div className="phone-frame">
            <iframe src="/?preview" title="Какво виждат телефоните" loading="lazy" />
          </div>
        </section>
      </div>

      <section className="ctl-actions">
        <div className="ctl-group">
          <div className="ctl-label">Отключване</div>
          {(Object.keys(EXPERIENCE_SLIDE) as Experience[]).map((e) => (
            <button key={e}
              className={`cbtn ${offered.includes(e) && !state.unlocked[e] ? 'suggest' : ''} ${state.unlocked[e] ? 'done' : ''}`}
              disabled={state.unlocked[e]}
              onClick={() => update((s) => ({ ...s, unlocked: { ...s.unlocked, [e]: true }, panic: false }))}>
              {state.unlocked[e] ? '✓ ' : ''}Отключи {EXP_NAMES[e]} <small>(слайд {SLIDE_IDS.indexOf(EXPERIENCE_SLIDE[e]) + 1})</small>
            </button>
          ))}
          <button className={`cbtn ${state.slide === 'thanks' && !state.unlocked.certificate ? 'suggest' : ''} ${state.unlocked.certificate ? 'done' : ''}`}
            disabled={state.unlocked.certificate}
            onClick={() => update((s) => ({ ...s, unlocked: { ...s.unlocked, certificate: true }, status: 'ended', panic: false }))}>
            {state.unlocked.certificate ? '✓ ' : ''}Отключи сертификатите
          </button>
        </div>

        <div className="ctl-group">
          <div className="ctl-label">Изпрати бонус материал (слайд {state.slideIndex + 1}) — само тук, не е в сцената</div>
          <div className="ctl-cards">
            {(['slide', 'general'] as const).flatMap((kind) => {
              const src: PushSource = kind === 'slide' ? state.slide : 'general';
              return (PUSH[src] ?? []).map((card, i) => {
                const isSent = sent.includes(`${src}:${i}`);
                return (
                  <button key={`${src}-${i}`} className={`cbtn small ${kind === 'general' ? 'ghost' : ''} ${isSent ? 'done' : ''}`}
                    onClick={() => { markSent(`${src}:${i}`); update((s) => ({ ...s, pushedCard: { id: `${Date.now().toString(36)}-${i}`, slide: src, card: i, at: Date.now() } })); }}>
                    {isSent ? '✓' : '↑'} {pick(cardLabel(card), 'bg')}{kind === 'general' ? ' · общо' : ''}
                  </button>
                );
              });
            })}
          </div>
        </div>

        <div className="ctl-group">
          <div className="ctl-label">Презентация на проектора</div>
          <div className="deck-switch" role="radiogroup">
            <button role="radio" aria-checked={state.deck === 'original'} className={state.deck === 'original' ? 'on' : ''} onClick={() => update((s) => ({ ...s, deck: 'original' }))}>Оригинал <small>Claude Slides</small></button>
            <button role="radio" aria-checked={state.deck === 'live'} className={state.deck === 'live' ? 'on' : ''} onClick={() => update((s) => ({ ...s, deck: 'live' }))}>Live <small>sdev.codes стил, код на живо</small></button>
          </div>
        </div>

        <div className="ctl-group">
          <div className="ctl-label">Безопасност</div>
          <button className={`cbtn ${state.panic ? 'danger on' : 'danger'}`} onClick={() => update((s) => ({ ...s, panic: !s.panic }))}>
            {state.panic ? 'Паника е включена — изключи' : '⚠ Паника'}
          </button>
          <button className="cbtn" onClick={() => update((s) => ({ ...s, blackout: !s.blackout }))}>{state.blackout ? 'Покажи екрана' : 'Затъмни (B)'}</button>
          <button className="cbtn" onClick={() => {
            if (confirm('Нова сесия: всичко се заключва и се връща на корицата. Продължи?')) update(() => initialState(config.sessionId));
          }}>↺ Ресет</button>
          <button className="cbtn ghost" onClick={() => setKey('')}>Изход</button>
        </div>
      </section>
      <footer className="ctl-foot">Клавиши: ← → / интервал / PageUp PageDown (кликер) · B — затъмняване · на /present: F — цял екран</footer>
    </div>
  );
}

function Thumb({ slide, live, overlay }: { slide: Slide; live: boolean; overlay?: boolean }): ReactNode {
  if (live) return <Suspense fallback={null}><Stage><LiveSlide index={slide.index} /></Stage></Suspense>;
  return <SlideView slide={slide} overlay={overlay ? slideOverlay(slide.id) : undefined} />;
}

function Timer({ state }: { state: LiveState }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 500); return () => window.clearInterval(id); }, []);
  if (!state.startedAt) return <span className="timer">00:00 / {config.talkMinutes}:00</span>;
  const sec = Math.max(0, Math.floor((now - state.startedAt) / 1000));
  const limit = config.talkMinutes * 60;
  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const cls = sec >= limit ? 'over' : sec >= config.warnAtMinutes * 60 ? 'warn' : '';
  return (
    <span className={`timer ${cls}`} aria-live="off">
      {fmt(sec)} / {config.talkMinutes}:00{sec > limit && <b> · +{fmt(sec - limit)}</b>}
    </span>
  );
}

function Login({ onKey, wrong }: { onKey: (k: string) => void; wrong: boolean }) {
  const [v, setV] = useState('');
  return (
    <form className="ctl-login" onSubmit={(e) => { e.preventDefault(); if (v) onKey(v); }}>
      <h1>SDEV Live · контролен панел</h1>
      <label>
        Ключ за управление
        <input type="password" autoFocus value={v} onChange={(e) => setV(e.target.value)} autoComplete="current-password" />
      </label>
      {wrong && <p className="err">Грешен ключ.</p>}
      <button className="cbtn primary" type="submit">Влез</button>
      <p className="hint">Ключът е CONTROL_KEY от .env на сървъра.</p>
    </form>
  );
}
