/** The SDEV mark in the presentation's style: blue "S." tile + "sdev". */
export function Logo({ small }: { small?: boolean }) {
  return (
    <span className={`logo ${small ? 'small' : ''}`} aria-label="sdev">
      <span className="logo-tile" aria-hidden="true">S.</span>
      <span className="logo-word" aria-hidden="true">sdev</span>
    </span>
  );
}
