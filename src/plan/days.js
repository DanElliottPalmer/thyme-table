import { MINUTES_IN_DAY } from '../syntax/units.js';

// One date is enough to work out the rest.
function withDates(days) {
  const dated = firstDated(days);
  const first = dated < 0 ? null : days[dated].node.date.value - dated;
  return days.map((day, index) => ({ ...day, date: first === null ? null : first + index }));
}

// Everything below a day line belongs to that day. What comes before the first
// one is a day too if it has any steps or moments, but usually it is only the
// title and settings.
export function splitDays(nodes) {
  const days = [{ contents: [], name: '', node: null }];
  for (const node of nodes) {
    if (node.type === 'day') days.push({ contents: [], name: node.name, node });
    if (node.type === 'dish' || node.type === 'moment') days.at(-1).contents.push(node);
  }
  const startsWithDayLine = days.length > 1 && days[0].contents.length === 0;
  return withDates(startsWithDayLine ? days.slice(1) : days);
}

export function firstDated(days) {
  return days.findIndex(({ node }) => node?.date);
}

// Times count from the first day's midnight, so that a step can run on into
// the next day.
export function startOfDay(day) {
  return day * MINUTES_IN_DAY;
}

export function dayOf(time) {
  return Math.floor(time / MINUTES_IN_DAY);
}
