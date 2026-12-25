import { formatClock, formatDuration } from '../syntax/units.js';
import { allSteps, findMove, roundTo, startsOnOwnDay, withMovingSteps } from './queries.js';
import { resolveStarts } from './schedule.js';

const LOCK_LETTERS = 'bcdfghjkmnpqrstvwxz';
const LOCK_LENGTH = 3;
const TRIES_PER_LENGTH = 50;
const SHORTEST_STEP = 1;

function applyEdits(text, edits) {
  // Last first, so each edit leaves the positions of the others alone.
  return [...edits]
    .sort((left, right) => right.from - left.from)
    .reduce((result, edit) => result.slice(0, edit.from) + edit.text + result.slice(edit.to), text);
}

function insertion(position, text) {
  return { from: position, text, to: position };
}

function deletion(from, to) {
  return { from, text: '', to };
}

function timeEdit(step, start) {
  const clock = formatClock(start);
  if (step.node.time) return { ...step.node.time.range, text: clock };
  return insertion(step.node.range.from, `${clock} `);
}

// A time in the text means one on the dish's own day, so a step that follows on
// past midnight can only ever follow on.
function canWriteTime(step, start) {
  return startsOnOwnDay({ ...step, start });
}

function timeEdits(steps, starts, anchor) {
  const timings = steps.map((step, index) => ({ duration: step.duration, time: step.time === null ? null : starts[index] }));

  function firstWrong() {
    return resolveStarts(timings, anchor).findIndex((start, index) => start !== starts[index] && canWriteTime(steps[index], starts[index]));
  }

  // Pinning one step can shift the untimed ones before it, so re-check.
  for (let wrong = firstWrong(); wrong >= 0; wrong = firstWrong()) timings[wrong].time = starts[wrong];

  return steps
    .map((step, index) => ({ step, time: timings[index].time }))
    .filter(({ step, time }) => time !== step.time)
    .map(({ step, time }) => timeEdit(step, time));
}

export function moveSteps(text, plan, ids, delta) {
  if (delta === 0) return text;
  const moved = plan.dishes.filter((dish) => dish.steps.some((step) => ids.has(step.id)));
  return applyEdits(text, moved.flatMap(({ anchor, steps }) => {
    const starts = steps.map((step) => (ids.has(step.id) ? step.start + delta : step.start));
    return timeEdits(steps, starts, anchor);
  }));
}

export function setDuration(text, plan, id, duration) {
  const { steps } = plan.dishes.find((dish) => dish.steps.some((step) => step.id === id));
  const step = steps.find((candidate) => candidate.id === id);
  if (duration === step.duration) return text;
  const edits = [{ ...step.node.duration.range, text: formatDuration(duration) }];
  // Untimed steps count back from serving, so without this the start would move.
  if (steps[0].time === null && startsOnOwnDay(steps[0])) edits.push(timeEdit(steps[0], steps[0].start));
  return applyEdits(text, edits);
}

function findStep(plan, id) {
  return allSteps(plan).find((step) => step.id === id);
}

// Snapping moves the end to whole or five-minute marks, but a step can always
// shrink to a minute. Time is where the step now ends, for showing while it is
// dragged.
export function resizeStep(text, plan, id, minutes, increment) {
  const { end, start } = findStep(plan, id);
  const time = Math.max(start + SHORTEST_STEP, roundTo(end + minutes, increment));
  return { text: setDuration(text, plan, id, time - start), time };
}

// Everything locked or tied to the selection moves with it. Time is where the
// lead step now starts, and guide is a time that one of its edges lines up with.
export function moveSelection(text, plan, selected, leadId, minutes, increment) {
  const ids = withMovingSteps(plan, selected);
  const { delta, guide } = findMove(plan, ids, leadId, minutes, increment);
  return { guide, text: moveSteps(text, plan, ids, delta), time: findStep(plan, leadId).start + delta };
}

function deleteDish(text, lines) {
  const textBefore = text.slice(0, lines[0].range.from);
  const followsGap = /(^|\n[ \t]*\n)$/.test(textBefore);
  return lines.map(({ range }, index) => {
    const end = Math.min(text.length, range.to + 1);
    const gapAfter = text.slice(end).match(/^[ \t]*\n/);
    const isLast = index === lines.length - 1;
    // Otherwise the gaps either side of the dish would add up to a double one.
    if (isLast && followsGap && gapAfter) return deletion(range.from, end + gapAfter[0].length);
    return deletion(range.from, end);
  });
}

function deleteParts(parts, isDeleted) {
  const kept = parts.filter((part) => !isDeleted(part));
  return parts.filter(isDeleted).map((part) => {
    const next = parts[parts.indexOf(part) + 1];
    const hasKeptAfter = kept.some((other) => other.range.from > part.range.from);
    if (hasKeptAfter) return deletion(part.range.from, next.range.from);
    const previous = parts[parts.indexOf(part) - 1];
    return deletion(previous ? previous.range.to : part.range.from, part.range.to);
  });
}

function deleteSteps(text, lines, isDeleted) {
  return lines.flatMap(({ parts, range }, index) => {
    const isEmptied = parts.length > 0 && parts.every(isDeleted);
    if (index > 0 && isEmptied) return [deletion(range.from, Math.min(text.length, range.to + 1))];
    return deleteParts(parts, isDeleted);
  });
}

export function removeItems(text, plan, dishIndexes, stepIds) {
  const deletedNodes = new Set(allSteps(plan).filter((step) => stepIds.has(step.id)).map((step) => step.node));

  function isDeleted(part) {
    return deletedNodes.has(part);
  }

  return applyEdits(text, plan.dishes.flatMap(({ anchor, node, steps }, index) => {
    const parts = node.lines.flatMap((line) => line.parts);
    const isEmptied = parts.length > 0 && parts.every(isDeleted);
    if (dishIndexes.has(index) || isEmptied) return deleteDish(text, node.lines);
    if (!parts.some(isDeleted)) return [];
    const kept = steps.filter((step) => !isDeleted(step.node));
    return [
      ...deleteSteps(text, node.lines, isDeleted),
      ...timeEdits(kept, kept.map((step) => step.start), anchor),
    ];
  }));
}

function removeMark(text, step, { from, to }) {
  const isFirst = from === step.node.range.from;
  const hasSpaceBefore = /\s/.test(text.charAt(from - 1));
  const hasSpaceAfter = /\s/.test(text.charAt(to));
  if (isFirst) return deletion(from, hasSpaceAfter ? to + 1 : to);
  return deletion(hasSpaceBefore ? from - 1 : from, to);
}

function setMark(text, plan, ids, kind, mark) {
  const steps = allSteps(plan).filter((step) => ids.has(step.id));
  return applyEdits(text, steps.flatMap((step) => {
    const current = step.node[kind]?.range;
    if (current && mark) return [{ ...current, text: mark }];
    if (current) return [removeMark(text, step, current)];
    if (mark) return [insertion(step.node.range.to, ` ${mark}`)];
    return [];
  }));
}

export function setLock(text, plan, ids, lock) {
  return setMark(text, plan, ids, 'lock', lock === null ? null : `!${lock}`);
}

export function setColour(text, plan, ids, colour) {
  return setMark(text, plan, ids, 'colour', colour === null ? null : `#${colour}`);
}

// Leaves out vowels so a random name never spells a word.
export function newLockName(plan, random = Math.random) {
  const used = new Set(allSteps(plan).map((step) => step.lock));
  for (let tries = 0; ; tries += 1) {
    const length = LOCK_LENGTH + Math.floor(tries / TRIES_PER_LENGTH);
    const name = Array.from({ length }, () => LOCK_LETTERS[Math.floor(random() * LOCK_LETTERS.length)]).join('');
    if (!used.has(name)) return name;
  }
}
