import { displayDuration, displayTime, translate } from '../i18n/index.js';
import { allSteps, runningOrder } from '../plan/queries.js';
import { minutesNow, onClockChange } from './clock.js';
import { byId, createElement, setFill } from './dom.js';
import { describeEvent } from './sheet.js';
import { state } from './state.js';
import { createTick } from './ticks.js';

function createStripe(step) {
  const stripe = createElement('span', 'schedule__stripe');
  if (step) setFill(stripe, state.plan.palette[step.colour]);
  return stripe;
}

function createText(event) {
  const text = createElement('span', 'schedule__text', describeEvent(event));
  text.dir = 'auto';
  if (event.type === 'start') {
    const until = translate('sheet.until', { duration: displayDuration(event.duration), end: displayTime(event.end) });
    text.append(createElement('small', 'schedule__until', until));
  }
  return text;
}

function createItem(event) {
  const step = event.type === 'start' ? allSteps(state.plan).find(({ id }) => id === event.id) : null;
  const item = createElement('li', `schedule__item schedule__item--${event.type}`);
  item.dataset.time = event.time;
  const label = createElement('label', 'schedule__label');
  const time = createElement('time', 'schedule__time', displayTime(event.time));
  label.append(createTick(event.key), createStripe(step), time, createText(event));
  item.append(label);
  return item;
}

function drawNow() {
  const list = byId('schedule-list');
  const now = minutesNow();
  list.querySelector('.schedule__now')?.remove();
  const line = createElement('li', 'schedule__now', translate('timeline.mark', { name: translate('timeline.now'), time: displayTime(now) }));
  const next = [...list.children].find((item) => Number(item.dataset.time) > now);
  list.insertBefore(line, next ?? null);
}

export function drawSchedule() {
  byId('schedule-errors').hidden = state.plan.errors.length === 0;
  byId('schedule-list').replaceChildren(...runningOrder(state.plan).map(createItem));
  drawNow();
}

export function scrollToNow() {
  const line = byId('schedule-list').querySelector('.schedule__now');
  // Before cooking starts, the top of the list is the place to be.
  const hasStarted = line.previousElementSibling !== null;
  const hasFinished = line.nextElementSibling === null;
  if (hasStarted && !hasFinished) line.scrollIntoView({ block: 'center' });
}

export function enableSchedule() {
  onClockChange(drawNow);
}
