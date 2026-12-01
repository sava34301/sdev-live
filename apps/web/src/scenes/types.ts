import type { Localized } from '../i18n';
import type { Experience, SlideId } from '../shared/state';
import scenesJson from '@content/scenes.json';

export type Card =
  | { type: 'text'; title?: Localized; body: Localized }
  | { type: 'image'; src: string; alt?: Localized; caption?: Localized }
  | { type: 'gallery'; images: { src: string; alt?: Localized }[] }
  | { type: 'video'; src: string; captions?: string; poster?: string; title?: Localized }
  | { type: 'codeCompare'; items: { lang: string; code: string; note?: Localized }[] }
  | { type: 'code'; title?: Localized; code: string }
  | { type: 'link'; title: Localized; body?: Localized; url: string }
  | { type: 'facts'; items: { value: string; label: Localized }[] }
  | { type: 'expandable'; title: Localized; body: Localized; code?: string; runnable?: boolean }
  | { type: 'experience'; experience: Experience }
  | { type: 'selfhost' }
  | { type: 'led' }
  | { type: 'playground'; examples?: string[]; title?: Localized }
  | { type: 'languages' }
  | { type: 'editions' }
  | { type: 'rosetta' }
  | { type: 'targets' }
  | { type: 'learn' }
  | { type: 'guessLang' }
  | { type: 'challenges' };

export type Scenes = Record<SlideId, Card[]>;
export const SCENES = scenesJson as unknown as Scenes;

/** Short label for a card (control panel's "Send material" list). */
export function cardLabel(card: Card): Localized {
  switch (card.type) {
    case 'text': case 'link': case 'expandable': return card.title ?? card.type;
    case 'code': return card.title ?? 'code';
    case 'video': return card.title ?? 'video';
    case 'image': return card.alt ?? 'image';
    case 'gallery': return { bg: `Галерия (${card.images.length})`, en: `Gallery (${card.images.length})` };
    case 'codeCompare': return card.items.map((i) => i.lang).join(' · ');
    case 'facts': return card.items.map((i) => i.value).join(' · ');
    case 'experience': return card.experience;
    case 'selfhost': return { bg: 'Самокомпилиране (анимация)', en: 'Self-compilation (animation)' };
    case 'led': return { bg: 'Светодиод', en: 'LED' };
    case 'playground': return card.title ?? { bg: 'Пусни истински код', en: 'Run real code' };
    case 'languages': return { bg: '26 езика (карта)', en: '26 languages (map)' };
    case 'editions': return { bg: 'Петте издания', en: 'The five editions' };
    case 'rosetta': return { bg: 'v1 → Prism v2', en: 'v1 → Prism v2' };
    case 'targets': return { bg: 'Шест цели', en: 'Six targets' };
    case 'learn': return { bg: 'Връзки към sdev.codes', en: 'Links to sdev.codes' };
    case 'guessLang': return { bg: 'Игра: познай езика', en: 'Game: guess the language' };
    case 'challenges': return { bg: 'Предизвикателства', en: 'Challenges' };
  }
}
