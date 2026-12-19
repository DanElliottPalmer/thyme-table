// Measuring labels and finding room for them.
import { el } from '../dom.js';

const FONT = '500 13px ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
const pen = document.createElement('canvas').getContext('2d');

export function measure(text) {
  pen.font = FONT;
  return pen.measureText(text).width;
}

// Step names read slightly heavier than their times and durations.
export function fillLabel(node, { lead, name, detail, locked }) {
  if (locked) node.append(el('span', 'lock-icon'));
  if (lead) node.append(el('span', 'detail', `${lead}\u00a0`));
  node.append(name);
  if (detail) node.append(el('span', 'detail', `\u00a0${detail}`));
}

// Overlapping actions in one dish stack instead of hiding each other.
export function stackBars(actions) {
  const ends = [];
  const lanes = new Map();
  for (const a of [...actions].sort((x, y) => x.start - y.start)) {
    let lane = ends.findIndex((end) => end <= a.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = a.end;
    lanes.set(a.id, lane);
  }
  return { lanes, count: Math.max(1, ends.length) };
}

// Labels that don't fit hang below the bar. Working right to left means a
// label is only ever pushed below ones that start further right, so its
// leader line never crosses their text.
export function stackNotes(notes, width) {
  const lanes = [];
  for (const note of notes.sort((a, b) => b.x - a.x)) {
    note.left = Math.max(0, Math.min(note.x, width - note.width));
    let lane = lanes.findIndex((edge) => note.left + note.width + 8 <= edge);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = note.left;
    note.lane = lane;
  }
  return lanes.length;
}
