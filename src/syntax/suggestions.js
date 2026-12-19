import { formatClock, parseClock } from './units.js';

// "boil 10" was probably meant to be "boil 10m".
export function withUnit(text) {
  const fixed = text.replace(/(^|[\s@-])(\p{Nd}+)(?=\s*(?:[#!(]|$))/u, '$1$2m');
  return fixed === text ? null : fixed;
}

// "14h00" and "12.15" are how French and Finnish write times.
export function withColon(text) {
  const parts = text.match(/^(\d{1,2})[h.](\d{2})$/i);
  if (!parts) return null;
  const time = parseClock(`${parts[1]}:${parts[2]}`);
  return time === null ? null : formatClock(time);
}

// Counts the letters to add, drop or change to turn one word into another.
function editDistance(left, right) {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const change = previous[column - 1] + Number(left[row - 1] !== right[column - 1]);
      current.push(Math.min(change, previous[column] + 1, current[column - 1] + 1));
    }
    previous = current;
  }
  return previous.at(-1);
}

export function closestWord(written, words) {
  if (written.length < 3) return null;
  const ranked = words
    .map((word) => ({ distance: editDistance(written, word), word }))
    .sort((left, right) => left.distance - right.distance);
  return ranked[0].distance <= 2 ? ranked[0].word : null;
}
