// Questions about a parsed plan. Nothing here changes it.
import { DAY } from './units.js';

export const allActions = (plan) => plan.dishes.flatMap((d) => d.actions);

// Everything that should move when these ids are dragged, including locks.
export function movingSet(plan, ids) {
  const tags = new Set(allActions(plan).filter((a) => ids.has(a.id) && a.tag).map((a) => a.tag));
  return new Set(allActions(plan).filter((a) => ids.has(a.id) || tags.has(a.tag)).map((a) => a.id));
}

// Nearest whole step of the clock, so 5-minute steps land on :00, :05, :10.
export const snapTime = (time, step) => Math.round(time / step) * step;

// Moves in whole steps and reports any edge the moved actions line up with.
export function snapMove(plan, ids, anchorId, raw, step) {
  const moving = allActions(plan).filter((a) => ids.has(a.id));
  const still = allActions(plan).filter((a) => !ids.has(a.id));
  const targets = [plan.serveAt, ...plan.moments.map((m) => m.time), ...still.flatMap((a) => [a.start, a.end])];
  const anchor = moving.find((a) => a.id === anchorId);
  const low = -Math.min(...moving.map((a) => a.start));
  const high = DAY - 1 - Math.max(...moving.map((a) => a.end));
  const delta = Math.max(low, Math.min(high, snapTime(anchor.start + raw, step) - anchor.start));
  const guide = targets.find((t) => moving.some((a) => a.start + delta === t || a.end + delta === t));
  return { delta, guide: guide === undefined ? null : guide };
}

export function runningOrder(plan) {
  const events = [];
  for (const dish of plan.dishes) {
    for (const a of dish.actions) {
      const { key } = a;
      events.push({ key, time: a.start, type: 'start', dish: dish.name, step: a.name, duration: a.duration, end: a.end });
      a.reminders.forEach((r, i) => events.push({ key: `${key}/${i}`, time: a.start + r.offset, type: 'reminder', dish: dish.name, step: r.name }));
      // The next step already says "stop this one" when it follows directly.
      if (!dish.actions.some((b) => b.start === a.end)) {
        events.push({ key: `${key}/end`, time: a.end, type: 'end', dish: dish.name, step: a.name });
      }
    }
  }
  for (const m of plan.moments) events.push({ key: m.key, time: m.time, type: 'moment', name: m.name });
  events.push({ key: 'serve', time: plan.serveAt, type: 'serve', name: plan.serveName });
  return events.sort((x, y) => x.time - y.time);
}

export function timeWindow(plan, padding) {
  const actions = allActions(plan);
  const moments = plan.moments.map((m) => m.time);
  const from = Math.min(plan.serveAt - 60, ...moments, ...actions.map((a) => a.start));
  const to = Math.max(plan.serveAt, ...moments, ...actions.map((a) => a.end));
  return {
    from: Math.max(0, Math.floor((from - padding) / 30) * 30),
    to: Math.min(DAY, Math.ceil((to + padding) / 30) * 30),
  };
}
