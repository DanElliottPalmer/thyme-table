import { MINUTES_IN } from './units.js';

const SEPARATORS = String.raw`\s,():!#@=`;
// These scripts put no spaces between words, so "下ゆで15分蒸す" has to be split
// where the writing changes instead.
const UNSPACED = String.raw`\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Thai}\p{scx=Lao}\p{scx=Khmer}\p{scx=Myanmar}`;
const SPACED_LETTER = String.raw`(?![${UNSPACED}])[\p{L}\p{M}]`;

const WORD = String.raw`[^${SEPARATORS}](?:(?!(?<=[${UNSPACED}])\d)[^${SEPARATORS}])*`;
// Letters stuck to a time are kept with it, so that "2:15pm" is reported as a
// mistake rather than read as 02:15.
const CLOCK = String.raw`\d{1,2}:\d{2}(?!\d)(?:${SPACED_LETTER})*`;

const LONGEST_UNIT = 30;
const NUMBER = /\d+(?:[.,]\d+)?/y;
const RUNS_INTO_WORD = new RegExp(`^${SPACED_LETTER}${SPACED_LETTER}`, 'u');

const LINE_START_RULES = [
  { type: 'comment', pattern: /\/\/.*/y },
  { type: 'serve', pattern: />/y },
];

// Order matters: "09:00" must be tried as a time before "09" becomes a word.
const RULES = [
  { type: 'clock', pattern: new RegExp(CLOCK, 'uy') },
  { type: 'beforeEnd', pattern: /@\s*-/y },
  { type: 'afterStart', pattern: /@/y },
  { type: 'lock', pattern: /![\p{L}\p{N}_-]+/uy },
  { type: 'colour', pattern: /#[^\s#!,()=]*/y },
  { type: 'colon', pattern: /:/y },
  { type: 'comma', pattern: /,/y },
  { type: 'open', pattern: /\(/y },
  { type: 'close', pattern: /\)/y },
  { type: 'equals', pattern: /=/y },
  { type: 'word', pattern: new RegExp(WORD, 'uy') },
  { type: 'word', pattern: /./uy },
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

function unitAt(text, position, unitWords) {
  for (let length = LONGEST_UNIT; length > 0; length -= 1) {
    const end = position + length;
    const unit = unitWords.get(text.slice(position, end).toLowerCase());
    // Otherwise "10 minced" would be ten minutes.
    if (unit && end <= text.length && !RUNS_INTO_WORD.test(text.slice(end - 1))) return { unit, end };
  }
  return null;
}

function durationAt(text, position, unitWords) {
  NUMBER.lastIndex = position;
  const number = NUMBER.exec(text)?.[0];
  if (!number) return null;
  const found = unitAt(text, skipSpace(text, position + number.length), unitWords);
  if (!found) return null;
  const minutes = Math.round(Number(number.replace(',', '.')) * MINUTES_IN[found.unit]);
  return { type: 'duration', text: text.slice(position, found.end), unit: found.unit, minutes };
}

function tokeniseLine(text, offset, unitWords) {
  const tokens = [];
  let position = skipSpace(text, 0);
  while (position < text.length) {
    const rules = tokens.length ? RULES : [...LINE_START_RULES, ...RULES];
    const found = durationAt(text, position, unitWords) ?? matchAt(text, position, rules);
    const end = position + found.text.length;
    tokens.push({ ...found, from: offset + position, to: offset + end });
    position = skipSpace(text, end);
  }
  return tokens;
}

export function tokenise(source, unitWords) {
  let offset = 0;
  return source.split('\n').map((line, index) => {
    const from = offset;
    const to = from + line.length;
    offset = to + 1;
    return { number: index + 1, from, to, indented: /^\s/.test(line), tokens: tokeniseLine(plainSymbols(line), from, unitWords) };
  });
}
