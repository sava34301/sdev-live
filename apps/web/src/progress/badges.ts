// Personal achievements. They live only on the phone (localStorage) and on
// the person's own certificate — nothing is sent anywhere or shown to others.
import type { Localized } from '../i18n';

export type BadgeId =
  | 'early-bird' | 'first-run' | 'artist' | 'physicist' | 'maker' | 'prism' | 'polyglot'
  | 'lang-maker' | 'compiler' | 'curious' | 'quiz-master' | 'bug-hunter' | 'linguist';

export interface Badge { id: BadgeId; glyph: string; name: Localized; how: Localized }

export const BADGES: Badge[] = [
  { id: 'early-bird', glyph: '01', name: { bg: 'Тук от началото', en: 'Here from the start' }, how: { bg: 'Влезе преди презентацията да започне.', en: 'Joined before the talk started.' } },
  { id: 'first-run', glyph: '▶', name: { bg: 'Първа програма', en: 'First program' }, how: { bg: 'Пусна първата си програма на SDEV.', en: 'Ran your first SDEV program.' } },
  { id: 'artist', glyph: '◐', name: { bg: 'Художник', en: 'Artist' }, how: { bg: 'Нарисува нещо на 2D платното.', en: 'Drew something on the 2D canvas.' } },
  { id: 'physicist', glyph: 'g', name: { bg: 'Физик', en: 'Physicist' }, how: { bg: 'Остави OCE да открие закона за гравитацията.', en: 'Let OCE discover the law of gravity.' } },
  { id: 'maker', glyph: 'C++', name: { bg: 'Хардуерист', en: 'Maker' }, how: { bg: 'Превърна SDEV в Arduino C++.', en: 'Turned SDEV into Arduino C++.' } },
  { id: 'prism', glyph: 'v2', name: { bg: 'Prism пилот', en: 'Prism pilot' }, how: { bg: 'Пусна Prism v2 на WebAssembly seed VM.', en: 'Ran Prism v2 on the WebAssembly seed VM.' } },
  { id: 'polyglot', glyph: '26', name: { bg: 'Полиглот', en: 'Polyglot' }, how: { bg: 'Пусна една програма на 3 различни езика.', en: 'Ran one program in 3 different languages.' } },
  { id: 'lang-maker', glyph: 'Аа', name: { bg: 'Създател на език', en: 'Language maker' }, how: { bg: 'Направи свой диалект и го пусна.', en: 'Made your own dialect and ran it.' } },
  { id: 'compiler', glyph: '{}', name: { bg: 'Компилаторен инженер', en: 'Compiler engineer' }, how: { bg: 'Мина целия път през компилатора.', en: 'Went all the way through the compiler.' } },
  { id: 'curious', glyph: '?', name: { bg: 'Любопитен', en: 'Curious' }, how: { bg: 'Отговори на 5 въпроса.', en: 'Answered 5 questions.' } },
  { id: 'quiz-master', glyph: '10', name: { bg: 'Отличник', en: 'Top of the class' }, how: { bg: 'Отговори вярно на всички въпроси.', en: 'Got every question right.' } },
  { id: 'bug-hunter', glyph: 'fix', name: { bg: 'Ловец на бъгове', en: 'Bug hunter' }, how: { bg: 'Реши 3 предизвикателства.', en: 'Solved 3 challenges.' } },
  { id: 'linguist', glyph: 'abc', name: { bg: 'Лингвист', en: 'Linguist' }, how: { bg: 'Позна поне 6 от 8 езика.', en: 'Guessed at least 6 of 8 languages.' } },
];
export const badgeById = (id: BadgeId) => BADGES.find((b) => b.id === id)!;
