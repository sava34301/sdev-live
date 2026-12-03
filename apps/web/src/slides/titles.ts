// Slide titles for the phone's top bar.
import type { SlideId } from '../shared/state';
import type { Localized } from '../i18n';
import { STORY } from './story';

export const SLIDE_TITLES = Object.fromEntries(STORY.map((s) => [s.id, s.title])) as Record<SlideId, Localized>;
