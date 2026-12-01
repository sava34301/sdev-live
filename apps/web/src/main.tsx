import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LangContext, initialLang, type Lang } from './i18n';
import './styles/fonts.css';
import './styles/site-fonts.css';
import './styles/base.css';

// Each view is its own chunk: phones never download the slides or the panel.
const Phone = lazy(() => import('./phone/Phone'));
const Present = lazy(() => import('./present/Present'));
const Control = lazy(() => import('./control/Control'));
const VerifyCert = lazy(() => import('./verify/VerifyCert'));

function route(): JSX.Element {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/present') return <Present />;
  if (path === '/control') return <Control />;
  const cert = /^\/cert\/([A-Za-z0-9-]{4,32})$/.exec(path);
  if (cert) return <VerifyCert id={cert[1]} />;
  // /?preview — the control panel's live phone preview (not counted as a phone).
  return <Phone preview={new URLSearchParams(location.search).has('preview')} />;
}

function App() {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem('sdev-live:lang', l); } catch { /* ignore */ }
  };
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <Suspense fallback={<div className="boot" />}>{route()}</Suspense>
    </LangContext.Provider>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Offline cache (production only): keeps /present and /control working without internet.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
