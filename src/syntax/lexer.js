const SEPARATORS = String.raw`\s,():!#@=`;
// These scripts put no spaces between words, so "下ゆで15m" has to be split
// where the writing changes instead.
const UNSPACED = String.raw`\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Thai}\p{scx=Lao}\p{scx=Khmer}\p{scx=Myanmar}`;
const SPACED_LETTER = String.raw`(?![${UNSPACED}])[\p{L}\p{M}]`;

const WORD = String.raw`[^${SEPARATORS}](?:(?!(?<=[${UNSPACED}])\d)[^${SEPARATORS}])*`;
// Letters stuck to a time are kept with it, so that "2:15pm" is reported as a
// mistake rather than read as 02:15.
const CLOCK = String.raw`\d{1,2}:\d{2}(?!\d)(?:${SPACED_LETTER})*`;

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
const WHOLE_WORD = `(?=[${SEPARATORS}${UNSPACED}]|$)`;
// The minutes in "1h30" can go without their "m". In "1h 12:30" they are a time.
const EXTRA_MINUTES = String.raw`\s*(?:\d+\s*m(?!${SPACED_LETTER})|\d+(?!:)${WHOLE_WORD})`;
// Otherwise "10 minced" would be ten minutes.
const DURATION = String.raw`${NUMBER}\s*(?:h(?:${EXTRA_MINUTES})?|m)(?!${SPACED_LETTER})`;

const LINE_START_RULES = [
  { pattern: /\/\/.*/y, type: 'comment' },
  { pattern: />/y, type: 'serve' },
  // iPhones turn typed hyphens into long dashes.
  { pattern: /—[-–—]*|[-–—]{3,}/y, type: 'day' },
];

// Order matters: "09:00" must be tried as a time before "09" becomes a word.
const RULES = [
  { pattern: new RegExp(CLOCK, 'uy'), type: 'clock' },
  { pattern: new RegExp(DURATION, 'iuy'), type: 'duration' },
  { pattern: /@\s*-/y, type: 'beforeEnd' },
  { pattern: /@/y, type: 'afterStart' },
  { pattern: /![\p{L}\p{N}_-]+/uy, type: 'lock' },
  { pattern: /#[^\s#!,()=]*/y, type: 'colour' },
  { pattern: /:/y, type: 'colon' },
  { pattern: /,/y, type: 'comma' },
  { pattern: /\(/y, type: 'open' },
  { pattern: /\)/y, type: 'close' },
  { pattern: /=/y, type: 'equals' },
  { pattern: new RegExp(WORD, 'uy'), type: 'word' },
  { pattern: /./uy, type: 'word' },
];

const PLAIN_SYMBOLS = { '،': ',', '٫': '.', '−': '-', '\u3000': ' ', '、': ',' };

// Unicode keeps each script's digits together in order from zero, so counting
// back to the first gives the value without listing any scripts.
function digitValue(character) {
  let before = 0;
  while (/\p{Nd}/u.test(String.fromCharCode(character.charCodeAt(0) - before - 1))) before += 1;
  return String(before % 10);
}

function plainCharacter(character) {
  if (character in PLAIN_SYMBOLS) return PLAIN_SYMBOLS[character];
  // A few rare digits take up two positions, and swapping them for one would
  // move everything after them.
  if (/\p{Nd}/u.test(character)) return character.length === 1 ? digitValue(character) : character;
  // East Asian keyboards type wide copies of the plain symbols.
  return String.fromCharCode(character.charCodeAt(0) - 0xfee0);
}

// Each character is swapped for exactly one other, so positions still match
// the original text.
function plainText(text) {
  return text.replace(/[！-～、،٫−\u3000]|(?![0-9])\p{Nd}/gu, plainCharacter);
}

function matchAt(text, position, rules) {
  for (const { pattern, type } of rules) {
    pattern.lastIndex = position;
    const match = pattern.exec(text);
    if (match) return { text: match[0], type };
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
    return { from, indented: /^\s/.test(line), number: index + 1, to, tokens: tokeniseLine(plainText(line), from) };
  });
}
