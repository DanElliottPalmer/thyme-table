import { dayOf, startOfDay } from './days.js';

const OVERNIGHT_SHOWN = 60;
const SHORTEST_WINDOW = 60;
const EMPTY_DAY = { from: 9 * 60, to: 17 * 60 };

export function allSteps(plan) {
  return plan.dishes.flatMap((dish) => dish.steps);
}

export function withLockedSteps(plan, ids) {
  const locks = new Set(allSteps(plan).filter((step) => ids.has(step.id) && step.lock).map((step) => step.lock));
  return new Set(allSteps(plan).filter((step) => ids.has(step.id) || locks.has(step.lock)).map((step) => step.id));
}

export function startsOnOwnDay(step) {
  return dayOf(step.start) === step.day;
}

// A step that follows an overnight one has no time of its own to change, so
// the two have to move together.
function withOvernightSteps(plan, ids) {
  const moving = new Set(ids);
  for (const { steps } of plan.dishes) {
    steps.forEach((step, index) => {
      const previous = steps[index - 1];
      const isTied = previous && dayOf(step.start) > step.day;
      if (isTied && (moving.has(step.id) || moving.has(previous.id))) moving.add(step.id).add(previous.id);
    });
  }
  return moving;
}

export function withMovingSteps(plan, ids) {
  const moving = withOvernightSteps(plan, withLockedSteps(plan, ids));
  // One step can bring in another, which can be locked to more.
  return moving.size > ids.size ? withMovingSteps(plan, moving) : moving;
}

export function roundTo(time, increment) {
  return Math.round(time / increment) * increment;
}

export function findMove(plan, ids, draggedId, distance, increment) {
  const steps = allSteps(plan);
  const moving = steps.filter((step) => ids.has(step.id));
  const still = steps.filter((step) => !ids.has(step.id));
  const dragged = moving.find((step) => step.id === draggedId);

  const timed = moving.filter((step) => dayOf(step.start) <= step.day);
  const earliest = Math.max(...timed.map((step) => startOfDay(step.day) - step.start));
  const latest = Math.min(
    ...timed.map((step) => startOfDay(step.day + 1) - 1 - step.start),
    ...moving.map((step) => startOfDay(plan.days.length) - 1 - step.end),
  );
  // Rounds the time rather than the distance, so five-minute moves land on
  // :00, :05 and :10 wherever the step began.
  const wanted = roundTo(dragged.start + distance, increment) - dragged.start;
  const delta = Math.max(earliest, Math.min(latest, wanted));

  const landmarks = [plan.serveAt, ...plan.moments.map((moment) => moment.time), ...still.flatMap((step) => [step.start, step.end])];
  const edges = new Set(moving.flatMap((step) => [step.start + delta, step.end + delta]));
  return { delta, guide: landmarks.find((time) => edges.has(time)) ?? null };
}

function stepEvents(step, dish) {
  const about = { id: step.id, dish: step.dish, step: step.name };
  const events = [{ ...about, key: step.key, time: step.start, type: 'start', duration: step.duration, end: step.end }];
  step.reminders.forEach((reminder, index) => {
    events.push({ ...about, key: `${step.key}/${index}`, time: step.start + reminder.offset, type: 'reminder', step: reminder.name });
  });
  const isFollowed = dish.steps.some((other) => other.start === step.end);
  if (!isFollowed) events.push({ ...about, key: `${step.key}/end`, time: step.end, type: 'end' });
  return events;
}

// Something that finishes at midnight still belongs to the day before.
function isEventOnDay({ type, time }, day) {
  return dayOf(type === 'end' ? time - 1 : time) === day;
}

export function runningOrder(plan, day) {
  const events = [
    ...plan.dishes.flatMap((dish) => dish.steps.flatMap((step) => stepEvents(step, dish))),
    ...plan.moments.map(({ key, time, name }) => ({ key, time, type: 'moment', name })),
    { key: 'serve', time: plan.serveAt, type: 'serve', name: plan.serveName },
  ];
  return events.filter((event) => isEventOnDay(event, day)).sort((left, right) => left.time - right.time);
}

// Steps that carry on overnight only show an hour of it, as the rest would be
// an empty stretch of timeline.
function timesOnDay(step, dayStart, dayEnd) {
  if (step.end <= dayStart || step.start >= dayEnd) return [];
  const times = [step.start, step.end, ...step.reminders.map(({ offset }) => step.start + offset)];
  if (step.start < dayStart) times.push(Math.max(dayStart, step.end - OVERNIGHT_SHOWN));
  if (step.end > dayEnd) times.push(Math.min(dayEnd, step.start + OVERNIGHT_SHOWN));
  return times;
}

function stepsOnDay(steps, day) {
  return steps.filter((step) => step.end > startOfDay(day) && step.start < startOfDay(day + 1));
}

// Steps left over from the night before join the same dish if it is back
// again, or get a row of their own.
export function rowsOnDay(plan, day) {
  const dishes = plan.dishes.map((dish, index) => ({ name: dish.name, index, day: dish.day, steps: stepsOnDay(dish.steps, day) }));
  const rows = dishes.filter((dish) => dish.day === day);
  const carriedOn = dishes.filter((dish) => dish.day !== day && dish.steps.length > 0);
  for (const dish of carriedOn.reverse()) {
    const sameDish = rows.find((row) => row.name === dish.name);
    if (sameDish) sameDish.steps = [...dish.steps, ...sameDish.steps];
    else rows.unshift(dish);
  }
  return rows;
}

export function timeWindow(plan, day, margin) {
  const dayStart = startOfDay(day);
  const dayEnd = startOfDay(day + 1);
  const isLastDay = day === plan.days.length - 1;
  const times = [
    ...plan.moments.map((moment) => moment.time).filter((time) => time < dayEnd),
    ...allSteps(plan).flatMap((step) => timesOnDay(step, dayStart, dayEnd)),
    ...(isLastDay ? [plan.serveAt - 60, plan.serveAt] : []),
  ].filter((time) => time >= dayStart && time <= dayEnd);
  if (!times.length) times.push(dayStart + EMPTY_DAY.from, dayStart + EMPTY_DAY.to);
  const from = Math.min(...times, dayEnd - SHORTEST_WINDOW);
  const to = Math.max(...times, from + SHORTEST_WINDOW);
  return {
    from: Math.max(dayStart, Math.floor((from - margin) / 30) * 30),
    to: Math.min(dayEnd, Math.ceil((to + margin) / 30) * 30),
  };
}

// Every day is drawn to the scale of the longest one, so that a step looks the
// same length whichever day it is on.
export function longestWindow(windows) {
  return Math.max(...windows.map(({ from, to }) => to - from));
}
