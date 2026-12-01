// QR code for the audience address, drawn on top of the cover and the last
// slide (same size and position on /present and in the control panel).
import config from '@content/config.json';
import type { SlideId } from '../shared/state';
import { QrCode } from './QrCode';

const PLACEMENT: Partial<Record<SlideId, { left: number; top: number; size: number; dark: string; light: string; label: string }>> = {
  cover: { left: 902, top: 392, size: 270, dark: '#141414', light: '#FAFAF7', label: '#141414' },
  thanks: { left: 1312, top: 250, size: 480, dark: '#141414', light: '#FAFAF7', label: '#141414' },
};

export function slideOverlay(id: SlideId) {
  const p = PLACEMENT[id];
  if (!p) return null;
  return (
    <div className="slide-overlay" style={{ left: p.left, top: p.top, width: p.size, color: p.label }}>
      <QrCode text={config.publicUrl.toUpperCase()} size={p.size} dark={p.dark} light={p.light} />
      <span>{config.qrText}</span>
    </div>
  );
}
