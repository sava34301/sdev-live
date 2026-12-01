// Slide titles for the phone's top bar (tiny, so phones don't load the deck).
import type { SlideId } from '../shared/state';
import type { Localized } from '../i18n';

export const SLIDE_TITLES: Record<SlideId, Localized> = {
  cover: { bg: 'Пиши код така, както говориш.', en: 'Write code the way you speak.' },
  problem: { bg: 'Пет езика за една идея?', en: 'Five languages for one idea?' },
  idea: { bg: 'Един език. Една среда.', en: 'One language. One environment.' },
  pillars: { bg: 'Три стълба на проекта.', en: 'Three pillars of the project.' },
  editions: { bg: 'Три начина да пишеш.', en: 'Three ways to write.' },
  numbers: { bg: 'SDEV в числа.', en: 'SDEV in numbers.' },
  code: { bg: 'Една идея, два езика.', en: 'One idea, two languages.' },
  ide: { bg: 'Една среда за всичко.', en: 'One environment for everything.' },
  dialects: { bg: 'Преименувай всяка дума.', en: 'Rename every word.' },
  architecture: { bg: 'Четири модула. Една система.', en: 'Four modules. One system.' },
  compiler: { bg: 'Компилира сам себе си.', en: 'It compiles itself.' },
  hardware: { bg: 'Хардуер, ML и OCE.', en: 'Hardware, ML and OCE.' },
  challenges: { bg: 'Четири предизвикателства.', en: 'Four challenges.' },
  results: { bg: 'Резултат и развитие.', en: 'Results and next steps.' },
  thanks: { bg: 'Благодаря!', en: 'Thank you!' },
};
