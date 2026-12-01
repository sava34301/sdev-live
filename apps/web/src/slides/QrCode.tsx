import { useEffect, useState } from 'react';

/** QR code as inline SVG. Error correction H, presentation colours. */
export function QrCode({ text, size, dark = '#141414', light = '#FAFAF7' }: { text: string; size: number; dark?: string; light?: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    import('qrcode').then((QR) =>
      QR.toString(text, { type: 'svg', errorCorrectionLevel: 'H', margin: 2, color: { dark, light } }).then((s) => {
        if (alive) setSvg(s);
      }),
    );
    return () => { alive = false; };
  }, [text, dark, light]);
  return <div className="qr" style={{ width: size, height: size }} role="img" aria-label={text} dangerouslySetInnerHTML={{ __html: svg }} />;
}
