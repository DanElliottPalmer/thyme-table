import { CLOCK, DURATION } from './units.js';

const SEPARATORS = String.raw`\s,():!#@=`;
// "下ゆで15分" has no space before its number, so a word also ends where
// non-English letters meet a digit.
const WORD = String.raw`[^${SEPARATORS}](?:(?!(?<=[^\x00-\x7f])\d)[^${SEPARATORS}])*`;

const LINE_START_RULES = [
  { type: 'comment', pattern: /\/\/.*/y },
  { type: 'serve', pattern: />/y },
];

// Order matters: "09:00" must be tried as a time before "09" becomes a word.
const RULES = [
  { type: 'clock', pattern: new RegExp(CLOCK, 'iy') },
  { type: 'duration', pattern: new RegExp(DURATION, 'iy') },
  { type: 'beforeEnd', pattern: /@\s*-/y },
  { type: 'afterStart', pattern: /@/y },
  { type: 'lock', pattern: /![\p{L}\p{N}_-]+/uy },
  { type: 'colour', pattern: /#[^\s#!,()=]*/y },
  { type: 'colon', pattern: /:/y },
  { type: 'comma', pattern: /,/y },
  { type: 'open', pattern: /\(/y },
  { type: 'close', pattern: /\)/y },
  { type: 'equals', pattern: /=/y },
  { type: 'word', pattern: new RegExp(WORD, 'y') },
  { type: 'word', pattern: /./y },
];

// East Asian keyboards type full-width symbols and digits. Each is swapped for
// exactly one plain character, so positions still match the original text.
function plainSymbols(text) {
  return text.replace(/[！-～、−\u3000]/g, (character) => {
    const special = { '、': ',', '−': '-', '\u3000': ' ' }[character];
    return special ?? String.fromCharCode(character.charCodeAt(0) - 0xfee0);
  });
}

function matchAt(text, position, rules) {
  for (const { type, pattern } of rules) {
    pattern.lastIndex = position;
    const match = pattern.exec(text);
    if (match) return { type, text: match[0] };
  }
  return null;
}

function skipSpace(text, position) {
  const spaces = text.slice(position).match(/^\s*/)[0];
  return position + spaces.length;
}

function tokeniseLine(text, offset) {
  const tokens = [];
  let position = skipSpace(text, 0);
  while (position < text.length) {
    const rules = tokens.length ? RULES : [...LINE_START_RULES, ...RULES];
    const found = matchAt(text, position, rules);
    const end = position + found.text.length;
    tokens.push({ ...found, from: offset + position, to: offset + end });
    position = skipSpace(text, end);
  }
  return tokens;
}

export function tokenise(source) {
  let offset = 0;
  return source.split('\n').map((line, index) => {
    const from = offset;
    const to = from + line.length;
    offset = to + 1;
    return { number: index + 1, from, to, indented: /^\s/.test(line), tokens: tokeniseLine(plainSymbols(line), from) };
  });
}
