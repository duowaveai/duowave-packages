// How the episode's language is written: which way, with what letters, how much room a line needs. Latin and Cyrillic
// have the looks' own fonts. Every other writing has one family for all looks, after Inter with its numbers and quotes:
// a word half in one font and half in another is worse than a look without its own letters.

import { fonts } from './fonts';

export type Writing = {
  dir: 'ltr' | 'rtl';
  fonts: typeof fonts;
  /** The looks' own fonts have these letters. */
  own: boolean;
  /** How much taller a line is than one of Latin letters: marks stand above and below. */
  tall: number;
  /** Letters hold on to each other: never set apart. */
  joined: boolean;
  /** How many words the subtitles show at once: a word of Vietnamese is one syllable. */
  words: number;
};

const one = (family: string) => Object.fromEntries(Object.keys(fonts).map((name) => [name, family])) as typeof fonts;
const LATIN: Writing = { dir: 'ltr', fonts, own: true, tall: 1, joined: false, words: 3 };
const OTHERS: Record<string, Writing> = {
  // Letters with two marks over each other: of our fonts only Inter has them.
  vi: { dir: 'ltr', fonts: one("'Inter', sans-serif"), own: false, tall: 1.1, joined: false, words: 5 },
  hi: { dir: 'ltr', fonts: one("'Inter', 'Noto Sans Devanagari', 'Kohinoor Devanagari', 'Nirmala UI', sans-serif"), own: false, tall: 1.25, joined: true, words: 4 },
  bn: { dir: 'ltr', fonts: one("'Inter', 'Noto Sans Bengali', 'Kohinoor Bangla', 'Nirmala UI', sans-serif"), own: false, tall: 1.25, joined: true, words: 4 },
  ur: { dir: 'rtl', fonts: one("'Inter', 'Noto Nastaliq Urdu', 'Urdu Typesetting', 'Geeza Pro', 'Segoe UI', serif"), own: false, tall: 1.75, joined: true, words: 4 },
};

export const writing = (lang?: string): Writing => OTHERS[lang ?? ''] ?? LATIN;

/** How many letters a text takes on the screen: marks above and below them take no room. */
export const lettersIn = (text: string) => [...text.normalize('NFC').replace(/\p{M}/gu, '')].length;

/** Letters set apart by so much of their size, or not at all where they hold on to each other. */
export const spaced = (lang: string | undefined, by: string) => (writing(lang).joined ? 0 : by);

/** About how wide capital letters of a heavy face stand, in parts of their size: counted, so it is the same on every frame. */
function wide(text: string, apart: number, even?: number) {
  let sum = 0;
  for (const letter of text.normalize('NFC').toUpperCase().replace(/\p{M}/gu, '')) {
    sum += apart + (even ?? (letter === ' ' ? 0.27 : /[IІЇ1.,:;!|'’‘"”“„·।۔،]/u.test(letter) ? 0.37 : /[MWЖШЩЮФМЫ]/u.test(letter) ? 1.03 : /[EFLSTZJГЕСТЗ]/u.test(letter) ? 0.7 : 0.82));
  }
  return sum || 1;
}
/**
 * The size a heading takes so that its longest word stays in `width`: German and Tagalog have words that a card of
 * Russian and English never saw. `even` is for a face whose letters are all of one width.
 */
export const fit = (text: string, size: number, width: number, even?: number) => Math.min(size, Math.floor(width / Math.max(...text.split(/\s+/).map((word) => wide(word, 0.02, even)))));
/** The same for a line that is not broken at all. */
export const fitLine = (text: string, size: number, width: number, even?: number, apart = 0.04) => Math.min(size, Math.floor(width / wide(text, apart, even)));
