import { startOfDay } from '../plan/days.js';
import { dayNumber } from '../syntax/units.js';

const CLOCK_REFRESH = 30 * 1000;

function minutesNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function today() {
  const now = new Date();
  return dayNumber(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

// Where the current time falls in a plan. Without a date, a single day could be
// today, but with several there is no telling which one is.
export function nowInPlan({ days }) {
  const [{ date }] = days;
  if (date !== null) return startOfDay(today() - date) + minutesNow();
  return days.length === 1 ? minutesNow() : null;
}

export function onClockChange(callback) {
  setInterval(callback, CLOCK_REFRESH);
}
