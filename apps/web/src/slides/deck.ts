// The 15 slides, imported from the Claude Slides export by
// scripts/extract-slides.mjs. Loaded lazily: phones never download them.
import type { SlideId } from '../shared/state';

export interface Slide {
  id: SlideId;
  index: number;
  title: string;
  notes: string;
  bg: string;
  html: string;
}

let deck: Promise<Slide[]> | null = null;
export function loadDeck(): Promise<Slide[]> {
  deck ??= import('./deck.json').then((m) => m.default as Slide[]);
  return deck;
}
