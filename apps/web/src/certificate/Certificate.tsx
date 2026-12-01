// "Learned SDEV Basics": name → number from the server → PDF + PNG on the phone.
import { apiUrl } from '../sync/api';
import { useEffect, useRef, useState } from 'react';
import config from '@content/config.json';
import { useLang, useT, type TKey } from '../i18n';
import { checkName, cleanName, MAX_NAME, type NameProblem } from '../shared/names';
import { canvasToBlob, drawCertificate, makePdf } from './render';
import { useProgress } from '../progress/progress';

interface Issued { id: string; name: string; date: string }

const PROBLEM: Record<NameProblem, TKey> = { empty: 'certNameEmpty', long: 'certNameLong', chars: 'certNameChars', rude: 'certNameRude' };
const ISSUED_KEY = 'sdev-live:certs';

function deviceId(): string {
  try {
    let id = localStorage.getItem('sdev-live:device');
    if (!id) {
      id = crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem('sdev-live:device', id);
    }
    return id;
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}
function loadIssued(): Issued[] {
  try { return JSON.parse(localStorage.getItem(ISSUED_KEY) ?? '[]'); } catch { return []; }
}
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const today = () => config.defenseDate || new Date().toISOString().slice(0, 10);

export default function Certificate({ unlocked }: { unlocked: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const [name, setName] = useState('');
  const [issued, setIssued] = useState<Issued[]>(loadIssued);
  const [current, setCurrent] = useState<Issued | null>(() => loadIssued().slice(-1)[0] ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const { badges } = useProgress();

  const problem = checkName(name);
  const shown: Issued = current && !name ? current : { id: '', name: cleanName(name), date: today() };

  // Live preview (debounced).
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (previewRef.current) drawCertificate(previewRef.current, { name: shown.name, id: shown.id || null, date: shown.date, lang, badges });
    }, 120);
    return () => window.clearTimeout(id);
  }, [shown.name, shown.id, shown.date, lang, badges]);

  if (!unlocked) return <p className="muted center">{t('certLocked')}</p>;

  const issue = async () => {
    setTouched(true);
    if (problem) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/cert'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: cleanName(name), device: deviceId() }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (body.error === 'limit') setError(t('certLimit', { n: config.maxCertsPerDevice }));
        else if (typeof body.error === 'string' && body.error.startsWith('name:')) setError(t(PROBLEM[body.error.slice(5) as NameProblem] ?? 'certError'));
        else setError(t('certError'));
        return;
      }
      const cert: Issued = { id: body.id, name: body.name, date: body.date };
      const list = [...issued, cert];
      setIssued(list);
      setCurrent(cert);
      setName('');
      setTouched(false);
      try { localStorage.setItem(ISSUED_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    } catch {
      setError(t('certError'));
    } finally {
      setBusy(false);
    }
  };

  const render = async (c: Issued) => {
    const canvas = document.createElement('canvas');
    await drawCertificate(canvas, { name: c.name, id: c.id, date: c.date, lang, badges });
    return canvasToBlob(canvas);
  };

  const save = async (c: Issued, kind: 'pdf' | 'png') => {
    // iPhone: open in a new tab (downloads of blobs are unreliable there).
    const tab = isIOS() ? window.open('', '_blank') : null;
    const png = await render(c);
    const blob = kind === 'pdf' ? await makePdf(png, `Learned SDEV Basics — ${c.name}`) : png;
    const url = URL.createObjectURL(blob);
    if (tab) {
      tab.location.href = url;
      setIosHint(true);
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = `${c.id}.${kind}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const share = async (c: Issued) => {
    const file = new File([await render(c)], `${c.id}.png`, { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Learned SDEV Basics' });
      else await save(c, 'png');
    } catch { /* cancelled */ }
  };

  const canShare = typeof navigator.share === 'function';
  const left = config.maxCertsPerDevice - issued.length;

  return (
    <div className="cert">
      <div className="cert-hero">
        <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
        <h2>{t('certSurprise')}</h2>
        <p>{t('certSurpriseSub')}</p>
      </div>

      <canvas ref={previewRef} className="cert-preview" aria-label="preview" />

      {current && !name && (
        <div className="cert-actions">
          <button className="btn btn-primary btn-big" onClick={() => save(current, 'pdf')}>{t('certPdf')}</button>
          <button className="btn" onClick={() => save(current, 'png')}>{t('certPng')}</button>
          {canShare && <button className="btn" onClick={() => share(current)}>{t('certShare')}</button>}
        </div>
      )}
      {iosHint && <p className="note">{t('certIosHint')}</p>}

      {left > 0 && (
        <form className="cert-form" onSubmit={(e) => { e.preventDefault(); issue(); }}>
          <label htmlFor="cert-name">{t('certName')}</label>
          <input id="cert-name" value={name} maxLength={MAX_NAME + 10} autoComplete="name" onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && !!problem} />
          <div className="field-foot">
            <span className="field-err">{touched && name && problem ? t(PROBLEM[problem]) : ''}</span>
            <span className="count">{[...cleanName(name)].length}/{MAX_NAME}</span>
          </div>
          <button className="btn btn-primary btn-big" disabled={busy || !!problem} type="submit">{busy ? t('certIssuing') : t('certIssue')}</button>
          {error && <p className="output-error">{error}</p>}
        </form>
      )}
      {left <= 0 && <p className="note">{t('certLimit', { n: config.maxCertsPerDevice })}</p>}

      {issued.length > 1 && (
        <section>
          <h3>{t('certYours')}</h3>
          <ul className="cert-list">
            {issued.map((c) => (
              <li key={c.id}><button className="btn btn-ghost" onClick={() => { setCurrent(c); setName(''); }}>{c.name} · <span className="mono">{c.id}</span></button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
