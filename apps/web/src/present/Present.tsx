// /present — full-screen slides on the projector. Read-only: follows
// /control over BroadcastChannel (offline) and the server (if reachable).
import { lazy, Suspense, useEffect, useState } from 'react';
import { loadDeck, type Slide } from '../slides/deck';
import { SlideView } from '../slides/SlideView';
import { slideOverlay } from '../slides/overlays';
import { useLiveState } from '../sync/useLiveState';
import { openChannel } from '../sync/channel';
import { Stage } from '../slides/Stage';
import '../slides/deck.css';

const LiveSlide = lazy(() => import('../live-deck/LiveDeck').then((m) => ({ default: m.LiveSlide })));
import './present.css';

export default function Present() {
  const { state } = useLiveState('present', true);
  const [deck, setDeck] = useState<Slide[] | null>(null);
  const [localBlack, setLocalBlack] = useState(false);

  useEffect(() => { loadDeck().then(setDeck); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (e.key === 'b' || e.key === 'B' || e.key === '.') {
        setLocalBlack((b) => !b);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Arrow keys / clicker pressed while this window has focus → ask /control.
  useEffect(() => {
    const ch = openChannel(() => {});
    const onKey = (e: KeyboardEvent) => {
      const next = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key);
      const prev = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key);
      if (next || prev) {
        e.preventDefault();
        ch.post({ t: 'nav', dir: next ? 1 : -1 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); ch.close(); };
  }, []);

  useEffect(() => { document.title = 'SDEV — презентация'; }, []);

  const slide = deck?.[state.slideIndex];
  const black = localBlack || state.blackout;
  return (
    <main className="present" style={{ background: '#000' }} onDoubleClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}>
      {state.deck === 'live'
        ? <Suspense fallback={null}><Stage><LiveSlide index={state.slideIndex} /></Stage></Suspense>
        : slide && <SlideView slide={slide} animate overlay={slideOverlay(slide.id)} />}
      <div className={`present-black ${black ? 'on' : ''}`} aria-hidden={!black} />
    </main>
  );
}
