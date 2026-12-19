import { MINUTES_IN_DAY } from '../syntax/units.js';

export function allSteps(plan) {
  return plan.dishes.flatMap((dish) => dish.steps);
}

export function withLockedSteps(plan, ids) {
  const locks = new Set(allSteps(plan).filter((step) => ids.has(step.id) && step.lock).map((step) => step.lock));
  return new Set(allSteps(plan).filter((step) => ids.has(step.id) || locks.has(step.lock)).map((step) => step.id));
}

export function roundTo(time, increment) {
  return Math.round(time / increment) * increment;
}

export function findMove(plan, ids, draggedId, distance, increment) {
  const steps = allSteps(plan);
  const moving = steps.filter((step) => ids.has(step.id));
  const still = steps.filter((step) => !ids.has(step.id));
  const dragged = moving.find((step) => step.id === draggedId);

  const earliest = -Math.min(...moving.map((step) => step.start));
  const latest = MINUTES_IN_DAY - 1 - Math.max(...moving.map((step) => step.end));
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

export function runningOrder(plan) {
  return [
    ...plan.dishes.flatMap((dish) => dish.steps.flatMap((step) => stepEvents(step, dish))),
    ...plan.moments.map(({ key, time, name }) => ({ key, time, type: 'moment', name })),
    { key: 'serve', time: plan.serveAt, type: 'serve', name: plan.serveName },
  ].sort((left, right) => left.time - right.time);
}

export function timeWindow(plan, margin) {
  const steps = allSteps(plan);
  const moments = plan.moments.map((moment) => moment.time);
  const from = Math.min(plan.serveAt - 60, ...moments, ...steps.map((step) => step.start));
  const to = Math.max(plan.serveAt, ...moments, ...steps.map((step) => step.end));
  return {
    from: Math.max(0, Math.floor((from - margin) / 30) * 30),
    to: Math.min(MINUTES_IN_DAY, Math.ceil((to + margin) / 30) * 30),
  };
}
