import type { Badge } from './badges';

export function Medal({ badge, earned = true, size = 56 }: { badge: Badge; earned?: boolean; size?: number }) {
  return (
    <span className={`medal ${earned ? 'earned' : 'locked'}`} style={{ width: size, height: size, fontSize: size * (badge.glyph.length > 2 ? 0.26 : 0.36) }} aria-hidden="true">
      {badge.glyph}
    </span>
  );
}
