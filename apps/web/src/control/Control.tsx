// /control — the presenter's panel on the laptop screen. The only place that
// changes anything. Keys: ← → Space PageUp PageDown (clicker), B blackout.
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import config from '@content/config.json';
import { useControl } from '../sync/useControl';
import { STORY, type StorySlide } from '../slides/story';
import type { DeckTheme } from '../live-deck/LiveDeck';
import { EXPERIENCE_SLIDE, NOTE_MAX, SLIDE_IDS, initialState, type Experience, type LiveState, type Preshow, type SlideId } from '../shared/state';
import { PUSH, cardLabel, type PushSource } from '../scenes/types';
import { pick } from '../i18n';
import { Stage } from '../slides/Stage';
import '../slides/deck.css';

const LiveSlide = lazy(() => import('../live-deck/LiveDeck').then((m) => ({ default: m.LiveSlide })));
const SoonSlide = lazy(() => import('../live-deck/LiveDeck').then((m) => ({ default: m.SoonSlide })));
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
  const { state, update, key, setKey, conn, auth, phones, notes, setNote, notesSynced } = ctl;
  const deck = STORY;
  // Bonus cards already sent in this session (only for the presenter's overview).
  const sentKey = `sdev-live:sent:${state.sessionId}:${state.startedAt ?? 0}`;
  const [sent, setSent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(sentKey) ?? '[]'); } catch { return []; } });
  useEffect(() => { try { setSent(JSON.parse(localStorage.getItem(sentKey) ?? '[]')); } catch { setSent([]); } }, [sentKey]);
  const markSent = (k: string) => setSent((list) => { const next = list.includes(k) ? list : [...list, k]; try { localStorage.setItem(sentKey, JSON.stringify(next)); } catch { /* ignore */ } return next; });

  useEffect(() => { document.title = 'SDEV — контролен панел'; }, []);

  // With a "starting soon" or blank screen before the talk, the first "next"
  // starts the talk on the cover instead of skipping it.
  const nav = useCallback((d: 1 | -1) => update((s) => (
    d === 1 && s.status === 'waiting' && s.preshow !== 'cover' && s.slideIndex === 0
      ? { ...s, status: 'live', startedAt: Date.now() }
      : goTo(s, s.slideIndex + d)
  )), [update]);
  useEffect(() => { setNavDir(() => nav); }, [nav]);

  useEffect(() => {
    if (!key) return;
    const onKey = (e: KeyboardEvent) => {
      // While typing (e.g. editing notes) only the clicker keys still navigate.
      if ((e.target as HTMLElement)?.closest('input, textarea') && e.key !== 'PageDown' && e.key !== 'PageUp') return;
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
  const theme: DeckTheme = state.deck === 'live' ? 'live' : 'classic';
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
          <div className="ctl-label">Сега · {state.slideIndex + 1} / {SLIDE_IDS.length} · {slide && pick(slide.title, 'bg')}</div>
          <div className="ctl-thumb big">
            {state.status === 'waiting' && state.preshow === 'soon' ? <Suspense fallback={null}><Stage><SoonSlide theme={theme} /></Stage></Suspense>
              : state.status === 'waiting' && state.preshow === 'blank' ? <div className="ctl-black">ПРАЗЕН ЕКРАН — до „Започни“</div>
              : slide && <Thumb theme={theme} slide={slide} />}
            {state.blackout && <div className="ctl-black">ЗАТЪМНЕНО (B)</div>}
          </div>
          <div className="ctl-nav">
            <button className="cbtn" onClick={() => nav(-1)} disabled={state.slideIndex === 0}>← Предишен</button>
            {state.status === 'waiting' && <button className="cbtn primary" onClick={() => update((s) => ({ ...s, status: 'live', startedAt: Date.now() }))}>▶ Започни</button>}
            <button className="cbtn primary" onClick={() => nav(1)} disabled={state.slideIndex === SLIDE_IDS.length - 1}>Следващ →</button>
          </div>
          <div className="ctl-strip" role="list" aria-label="Всички слайдове">
            {deck?.map((d) => (
              <button key={d.id} role="listitem" className={`ctl-mini ${d.index === state.slideIndex ? 'on' : ''}`} title={`${d.index + 1}. ${pick(d.title, "bg")}`}
                onClick={() => update((s) => goTo(s, d.index))}>
                <Thumb theme={theme} slide={d} />
                <span className="ctl-mini-n">{d.index + 1}</span>
                {Object.values(EXPERIENCE_SLIDE).includes(d.id) && <span className="ctl-mini-dot" aria-label="голямо преживяване" />}
              </button>
            ))}
          </div>
        </section>

        <section className="ctl-side">
          <div className="ctl-label">След това</div>
          <div className="ctl-thumb small">{next ? <Thumb theme={theme} slide={next} /> : <div className="ctl-end">Край</div>}</div>
          {slide && <NotesPanel id={slide.id} original={slide.notes} edited={notes.text[slide.id]} onSave={setNote}
            where={conn === 'open' && auth === 'ok' && notesSynced ? 'server' : 'local'} />}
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
            <button role="radio" aria-checked={state.deck === 'original'} className={state.deck === 'original' ? 'on' : ''} onClick={() => update((s) => ({ ...s, deck: 'original' }))}>Класически <small>стилът на Claude Slides</small></button>
            <button role="radio" aria-checked={state.deck === 'live'} className={state.deck === 'live' ? 'on' : ''} onClick={() => update((s) => ({ ...s, deck: 'live' }))}>Live <small>sdev.codes стил, код на живо</small></button>
          </div>
        </div>

        <div className="ctl-group">
          <div className="ctl-label">Проекторът преди началото</div>
          <div className="deck-switch three" role="radiogroup">
            {PRESHOW.map(([v, a, b]) => (
              <button key={v} role="radio" aria-checked={state.preshow === v} className={state.preshow === v ? 'on' : ''} onClick={() => update((s) => ({ ...s, preshow: v }))}>{a} <small>{b}</small></button>
            ))}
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

const PRESHOW: [Preshow, string, string][] = [
  ['soon', '„Започваме скоро“', 'надпис до „Започни“'],
  ['blank', 'Празен екран', 'черно до „Започни“'],
  ['cover', 'Корицата', 'слайд 1 веднага'],
];

/** Speaker notes for the current slide; the presenter can edit and save them. */
function NotesPanel({ id, original, edited, onSave, where }: { id: SlideId; original: string; edited?: string; onSave: (id: SlideId, text: string | null) => void; where: 'server' | 'local' }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(edited ?? original);
  const timer = useRef<number | undefined>(undefined);
  // Another slide (or new text from the server) while not typing: show it.
  useEffect(() => { if (!editing) setDraft(edited ?? original); }, [id, edited, original, editing]);
  useEffect(() => { setEditing(false); }, [id]);
  const flush = (text: string) => {
    window.clearTimeout(timer.current);
    onSave(id, text === original ? null : text);
  };
  const change = (text: string) => {
    setDraft(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onSave(id, text === original ? null : text), 600);
  };
  const isEdited = edited !== undefined;
  return (
    <>
      <div className="ctl-label ctl-notes-head">
        <span>Бележки{isEdited && <em className="ctl-edited">редактирани</em>}</span>
        <span className="ctl-notes-tools">
          {editing
            ? <button className="cbtn small primary" onClick={() => { flush(draft); setEditing(false); }}>✓ Готово</button>
            : <button className="cbtn small" onClick={() => setEditing(true)}>✎ Редактирай</button>}
          {isEdited && <button className="cbtn small ghost" onClick={() => { if (confirm('Да върна оригиналните бележки за този слайд?')) { window.clearTimeout(timer.current); onSave(id, null); setDraft(original); setEditing(false); } }}>↺ Оригинал</button>}
        </span>
      </div>
      {editing
        ? <textarea className="ctl-notes edit" value={draft} maxLength={NOTE_MAX} autoFocus onChange={(e) => change(e.target.value)} onBlur={() => flush(draft)} aria-label="Бележки за слайда" />
        : <div className="ctl-notes" onDoubleClick={() => setEditing(true)} title="Двоен клик — редактирай">{edited ?? original}</div>}
      <div className="ctl-notes-where">{editing || isEdited ? (where === 'server' ? '✓ пази се на сървъра — вижда се и на друг компютър' : '● пази се на този лаптоп — ще се качи, когато има връзка') : 'Двоен клик върху текста — редактирай'}</div>
    </>
  );
}

function Thumb({ slide, theme }: { slide: StorySlide; theme: DeckTheme }): ReactNode {
  return <Suspense fallback={null}><Stage><LiveSlide index={slide.index} theme={theme} /></Stage></Suspense>;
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
