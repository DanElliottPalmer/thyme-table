import { displayTime, locales, translate } from '../i18n/index.js';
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

// In every language the app has, so that "Friday" works with French chosen.
function todaysNames() {
  return Object.keys(locales).map((tag) => new Intl.DateTimeFormat(tag, { weekday: 'long' }).format(new Date()).toLowerCase());
}

function isNamedForToday({ name }, names) {
  const [firstWord = ''] = name.toLowerCase().split(/\s+/);
  return names.includes(firstWord);
}

// Without a date, a day called "Friday", say, is today on a Friday.
function dayNamedForToday(days) {
  const names = todaysNames();
  const matches = days.filter((day) => isNamedForToday(day, names));
  return matches.length === 1 ? days.indexOf(matches[0]) : -1;
}

// Where the current time falls in a plan. Without a date or a weekday's name, a
// single day could be today, but with several there is no telling which one is.
export function nowInPlan({ days }) {
  const [{ date }] = days;
  if (date !== null) return startOfDay(today() - date) + minutesNow();
  if (days.length === 1) return minutesNow();
  const named = dayNamedForToday(days);
  return named < 0 ? null : startOfDay(named) + minutesNow();
}

export function describeNow(now) {
  return translate('timeline.mark', { name: translate('timeline.now'), time: displayTime(now) });
}

const placers = new WeakMap();
let timer = null;

function isOnScreen(element) {
  return element.getClientRects().length > 0;
}

function onTick() {
  const onScreen = [...document.querySelectorAll('[data-shows-now]')].filter(isOnScreen);
  for (const element of onScreen) placers.get(element)();
  if (onScreen.length) return;
  clearInterval(timer);
  timer = null;
}

// Calls place with where now falls in the plan, straight away and then as time
// passes. The clock stops once nothing that shows now is on screen, and views
// are drawn again when they come back, which starts it again.
export function followNow(element, plan, place) {
  function placeNow() {
    place(nowInPlan(plan));
  }

  element.dataset.showsNow = '';
  placers.set(element, placeNow);
  placeNow();
  timer ??= setInterval(onTick, CLOCK_REFRESH);
}
