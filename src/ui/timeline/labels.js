import { createElement } from '../dom.js';

const FONT = '500 13px ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
const NOTE_GAP = 8;

const canvas = document.createElement('canvas').getContext('2d');

export function measureText(text) {
  canvas.font = FONT;
  return canvas.measureText(text).width;
}

export function fillLabel(label, { lead, name, detail, isLocked }) {
  if (isLocked) label.append(createElement('span', 'lock-icon'));
  if (lead) label.append(createElement('span', 'detail', `${lead}\u00a0`));
  label.append(name);
  if (detail) label.append(createElement('span', 'detail', `\u00a0${detail}`));
}

export function findLane(lanes, isFree) {
  const lane = lanes.findIndex(isFree);
  return lane < 0 ? lanes.length : lane;
}

export function stackSteps(steps) {
  const laneEnds = [];
  const laneOf = new Map();
  for (const step of [...steps].sort((left, right) => left.start - right.start)) {
    const lane = findLane(laneEnds, (end) => end <= step.start);
    laneEnds[lane] = step.end;
    laneOf.set(step.id, lane);
  }
  return { laneOf, laneCount: Math.max(1, laneEnds.length) };
}

// Working right to left means a label is only ever pushed below ones that start
// further right, so its leader line never crosses their text.
export function stackNotes(notes, chartWidth) {
  const laneStarts = [];
  const placed = [...notes].sort((left, right) => right.anchor - left.anchor).map((note) => {
    const left = Math.max(0, Math.min(note.anchor, chartWidth - note.width));
    const lane = findLane(laneStarts, (start) => left + note.width + NOTE_GAP <= start);
    laneStarts[lane] = left;
    return { ...note, left, lane };
  });
  return { placed, laneCount: laneStarts.length };
}
