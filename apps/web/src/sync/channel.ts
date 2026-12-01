// Local link between /control and /present on the same laptop. Works with no
// network at all, so the presentation never depends on the server.
import type { LiveState } from '../shared/state';

export type LocalMessage =
  | { t: 'state'; state: LiveState }
  | { t: 'hello' }
  | { t: 'nav'; dir: 1 | -1 };

const NAME = 'sdev-live';

export function openChannel(onMessage: (m: LocalMessage) => void): { post: (m: LocalMessage) => void; close: () => void } {
  if (typeof BroadcastChannel === 'undefined') return { post: () => {}, close: () => {} };
  const ch = new BroadcastChannel(NAME);
  ch.onmessage = (e) => onMessage(e.data as LocalMessage);
  return { post: (m) => ch.postMessage(m), close: () => ch.close() };
}
