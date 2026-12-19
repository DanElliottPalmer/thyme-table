import { LANGUAGE_CODES } from './language-codes.js';

const UNITS = ['hour', 'minute'];
const STYLES = ['narrow', 'short', 'long'];
// Words change with the number in many languages, and between them these cover
// every form: Polish has "godzina", "godziny" and "godzin".
const SAMPLE_NUMBERS = [0, 1, 1.5, 2, 3, 5, 11, 21, 100];

function wordsFor(language, unit) {
  return STYLES.flatMap((unitDisplay) => {
    const format = new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay });
    return SAMPLE_NUMBERS.flatMap((number) => format.formatToParts(number))
      .filter((part) => part.type === 'unit')
      .map((part) => part.value);
  });
}

function normalise(word) {
  return word.trim().replace(/\s+/g, ' ').toLowerCase();
}

// Every language is included, not just the one on screen, so that a plan reads
// the same on anyone's computer.
export function buildUnitWords(extraWords) {
  const unitWords = new Map([['h', 'hour'], ['m', 'minute']]);

  function add(written, unit) {
    const word = normalise(written);
    const withoutDot = word.replace(/\.$/, '');
    for (const spelling of [word, withoutDot]) {
      if (spelling && !unitWords.has(spelling)) unitWords.set(spelling, unit);
    }
  }

  for (const unit of UNITS) {
    for (const extra of extraWords) (extra[unit] ?? []).forEach((word) => add(word, unit));
  }
  for (const language of Intl.NumberFormat.supportedLocalesOf(LANGUAGE_CODES)) {
    for (const unit of UNITS) wordsFor(language, unit).forEach((word) => add(word, unit));
  }
  return unitWords;
}
