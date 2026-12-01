// Name rules for certificates, shared by the phone (instant feedback) and the
// server (the actual check).

export const MAX_NAME = 40;

// Short block list of rude words (Bulgarian and English). STRONG stems are
// unambiguous and match anywhere (also across spaces: "f u c k"); PREFIX stems
// only match at the start of a word, so ordinary names that merely contain
// the letters ("Ребека", "Dickens", "Matsushita") are not blocked.
const STRONG = ['fuck', 'cunt', 'bitch', 'whore', 'nigg', 'porn', 'путк', 'хуй', 'курв', 'педераст', 'ебан', 'шибан'];
const PREFIX = [
  'пушка', 'кур', 'еба', 'ебал', 'шиб', 'педал', 'гъз', 'задник', 'мамкат', 'лайн', 'серя', 'тъпанар', 'копел',
  'дебил', 'идиот', 'кретен', 'простак', 'shit', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'fag',
  'retard', 'sex', 'nazi', 'hitler',
];
// Real names that start like a PREFIX stem.
const ALLOWED_WORDS = ['кура', 'курт', 'курти', 'куртев', 'курчатов', 'курков', 'шибилев', 'шибил', 'sexton', 'dickens', 'dickinson', 'cocker'];

// Latin letters that look like Cyrillic ones, and digit substitutions.
const LOOKALIKE: Record<string, string> = {
  a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', y: 'у', x: 'х', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в',
  '0': 'о', '3': 'з', '4': 'ч', '6': 'б', '@': 'а', '$': 's', '1': 'i', '!': 'i',
};
const toCyr = (s: string) => [...s].map((ch) => LOOKALIKE[ch] ?? ch).join('');

export function isRude(name: string): boolean {
  const lower = name.toLowerCase().normalize('NFKC');
  const squashed = lower.replace(/[^\p{L}\p{N}@$!]+/gu, '');
  for (const v of [squashed, toCyr(squashed)]) {
    if (STRONG.some((w) => v.includes(w))) return true;
  }
  const words = lower.split(/[^\p{L}\p{N}@$!]+/u).filter(Boolean);
  for (const word of words) {
    for (const v of [word, toCyr(word)]) {
      if (ALLOWED_WORDS.some((ok) => v.startsWith(ok))) continue;
      if (PREFIX.some((w) => v.startsWith(w))) return true;
    }
  }
  return false;
}

/** Collapses whitespace and strips control characters. */
export function cleanName(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim();
}

export type NameProblem = 'empty' | 'long' | 'chars' | 'rude';

export function checkName(raw: string): NameProblem | null {
  const name = cleanName(raw);
  if (!name) return 'empty';
  if ([...name].length > MAX_NAME) return 'long';
  // Letters of any alphabet, marks, spaces, and - ' . only.
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(name)) return 'chars';
  if (isRude(name)) return 'rude';
  return null;
}
