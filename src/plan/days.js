import { MINUTES_IN_DAY } from '../syntax/units.js';

// Everything below a day line belongs to that day. What comes before the first
// one is a day too if it has any steps or moments, but usually it is only the
// title and settings.
export function splitDays(nodes) {
  const days = [{ name: '', contents: [] }];
  for (const node of nodes) {
    if (node.type === 'day') days.push({ name: node.name, contents: [] });
    if (node.type === 'dish' || node.type === 'moment') days.at(-1).contents.push(node);
  }
  const startsWithDayLine = days.length > 1 && days[0].contents.length === 0;
  return startsWithDayLine ? days.slice(1) : days;
}

// Times count from the first day's midnight, so that a step can run on into
// the next day.
export function startOfDay(day) {
  return day * MINUTES_IN_DAY;
}

export function dayOf(time) {
  return Math.floor(time / MINUTES_IN_DAY);
}
