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

function createStepButton({ id, key }) {
  const button = createElement('button', 'schedule__content');
  button.type = 'button';
  button.dataset.step = id;
  button.dataset.row = key;
  button.setAttribute('aria-pressed', String(state.selectedSteps.has(id)));
  return button;
}

function createItem(event) {
  const step = event.type === 'start' ? allSteps(state.plan).find(({ id }) => id === event.id) : null;
  const item = createElement('li', `schedule__item schedule__item--${event.type}`);
  item.dataset.time = event.time;
  const tick = createTick(event.key);
  tick.setAttribute('aria-label', translate('timeline.tick', { name: describeEvent(event) }));
  const check = createElement('label', 'schedule__check');
  check.append(tick);
  const content = event.id ? createStepButton(event) : createElement('div', 'schedule__content');
  content.append(createStripe(step), createElement('time', 'schedule__time', displayTime(event.time)), createText(event));
  item.append(check, content);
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

function findButton(isWanted) {
  return [...byId('schedule-list').querySelectorAll('[data-step]')].find(isWanted);
}

export function focusScheduleStep(id) {
  findButton((button) => button.dataset.step === id)?.focus({ preventScroll: true });
}

export function drawSchedule() {
  // Redrawing replaces the focused button, so find it again afterwards.
  const { row } = document.activeElement?.dataset ?? {};
  byId('schedule-errors').hidden = state.plan.errors.length === 0;
  byId('schedule-list').replaceChildren(...runningOrder(state.plan).map(createItem));
  drawNow();
  if (row) findButton((button) => button.dataset.row === row)?.focus({ preventScroll: true });
  // A step changes place in the list as its time changes.
  findButton((button) => button.getAttribute('aria-pressed') === 'true')?.scrollIntoView({ block: 'nearest' });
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
