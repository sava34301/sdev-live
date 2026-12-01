// /cert/<number> — public check page linked from the certificate's QR code.
import { apiUrl } from '../sync/api';
import { useEffect, useState } from 'react';
import { useLang, useT } from '../i18n';
import { formatDate } from '../certificate/render';
import { Logo } from '../phone/Logo';
import { LangSwitch } from '../phone/LangSwitch';
import config from '@content/config.json';
import '../phone/phone.css';

export default function VerifyCert({ id }: { id: string }) {
  const t = useT();
  const { lang } = useLang();
  const [state, setState] = useState<'loading' | 'missing' | { name: string; date: string; id: string }>('loading');
  useEffect(() => {
    fetch(apiUrl(`/api/cert/${encodeURIComponent(id)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => setState(c ? c : 'missing'))
      .catch(() => setState('missing'));
  }, [id]);
  return (
    <div className="phone verify">
      <header className="topbar"><Logo small /><div className="topbar-title"><span className="title">{t('verifyTitle')}</span></div><LangSwitch /></header>
      <main className="verify-body">
        <p className="mono">{id}</p>
        {state === 'loading' && <p>{t('verifyChecking')}</p>}
        {state === 'missing' && <div className="verify-card bad"><h1>✕</h1><p>{t('verifyNotFound')}</p></div>}
        {typeof state === 'object' && (
          <div className="verify-card ok">
            <h1>✓ {t('verifyValid')}</h1>
            <p className="big">Learned SDEV Basics</p>
            <p>{t('verifyIssuedTo', { name: state.name, date: formatDate(state.date, lang) })}</p>
          </div>
        )}
        <a className="btn btn-ghost" href={config.sdevSite} target="_blank" rel="noopener noreferrer">{t('visitSdev')} ↗</a>
      </main>
    </div>
  );
}
