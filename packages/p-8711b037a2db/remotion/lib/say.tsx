import React, { createContext, useContext } from 'react';
import { painted } from './painted';
import { fonts } from './fonts';
import { fitLine, writing } from './writing';

// Words drawn inside the scenes made of code: a chart, a note on a door. The episode says its language; Russian and
// English stand in the scene, the other languages in painted.ts by the English text.

export const Tongue = createContext('ru');

/** What a scene says in a language. Right to left, the words are kept together: a number stays where it is read. */
const said = (lang: string, ru: string, en: string, after = '') => {
  const text = (lang === 'ru' ? ru : painted(en, lang)) + after;
  return writing(lang).dir === 'rtl' ? `\u2067${text}\u2069` : text;
};

/** A scene's own font that has not all the letters gives way whole: half a word in another font is seen at once. */
function faceOf(lang: string, style: React.CSSProperties = {}): React.CSSProperties {
  const { own, joined, fonts: letters } = writing(lang);
  if (own) return style;
  const hand = lang === 'vi' && style.fontFamily === fonts.hand;
  return { ...style, fontFamily: letters.ui, ...(joined ? { letterSpacing: 0 } : {}), ...(hand ? { fontStyle: 'italic' } : {}) };
}

/** Words inside an SVG `<text>`. */
export const Say: React.FC<{ ru: string; en: string }> = ({ ru, en }) => {
  const lang = useContext(Tongue);
  return writing(lang).own ? <>{said(lang, ru, en)}</> : <tspan style={faceOf(lang)}>{said(lang, ru, en)}</tspan>;
};

/**
 * A line on a paper `w` wide from `x`: it begins on the side the language reads from and takes a smaller letter when the
 * words are longer than the paper. `even` is the mean width of a letter of the face in parts of its size, `step` how far
 * a second line of the same thought stands from the edge, `line` how far the next line is: a tall writing takes a smaller
 * letter there, `after` what is the same in every language (an hour).
 */
export const Written: React.FC<{ x: number; y: number; w: number; size: number; ru: string; en: string; after?: string; even?: number; step?: number; line?: number; style?: React.CSSProperties; fill?: string; opacity?: number }> = ({ x, y, w, size, ru, en, after = '', even = 0.58, step = 0, line, style, ...paint }) => {
  const lang = useContext(Tongue);
  const { dir, own, tall } = writing(lang);
  const right = dir === 'rtl';
  // The letters that stand in for a narrow hand are wider than it.
  const each = own || !even ? even : Math.max(even, 0.58);
  const words = (lang === 'ru' ? ru : painted(en, lang)) + after;
  return (
    <text x={right ? x + w - step : x + step} y={y} textAnchor={right ? 'end' : 'start'} fontSize={fitLine(words, line ? Math.min(size, line / tall) : size, w - step, each, 0)} style={faceOf(lang, style)} {...paint}>
      {said(lang, ru, en, after)}
    </text>
  );
};
