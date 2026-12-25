import { nowInPlan, onClockChange } from './clock.js';
import { dayNames } from './day-names.js';
import { byId, createElement } from './dom.js';
import { drawNowInList } from './now.js';
import { createRunningOrder } from './running-order.js';
import { state } from './state.js';

// Steps open the step panel. Moments and serving have nothing to change.
function createStepButton({ id, key }) {
  if (!id) return null;
  const button = createElement('button', 'order__content');
  button.type = 'button';
  button.dataset.step = id;
  button.dataset.row = key;
  button.setAttribute('aria-pressed', String(state.selectedSteps.has(id)));
  return button;
}

function createDay(name, day) {
  const list = createRunningOrder(state.plan, day, { createButton: createStepButton, modifier: 'phone', withStripes: true });
  if (!name) return [list];
  const heading = createElement('h2', 'schedule__day', name);
  heading.dir = 'auto';
  return [heading, list];
}

function drawNow() {
  const now = nowInPlan(state.plan);
  byId('schedule-days').querySelectorAll('.order').forEach((list, day) => drawNowInList(list, day, now));
}

function findButton(isWanted) {
  return [...byId('schedule-days').querySelectorAll('[data-step]')].find(isWanted);
}

export function focusScheduleStep(id) {
  findButton((button) => button.dataset.step === id)?.focus({ preventScroll: true });
}

export function drawSchedule() {
  // Redrawing replaces the focused button, so find it again afterwards.
  const { row } = document.activeElement?.dataset ?? {};
  byId('schedule-errors').hidden = state.plan.errors.length === 0;
  byId('schedule-days').replaceChildren(...dayNames(state.plan).flatMap(createDay));
  drawNow();
  if (row) findButton((button) => button.dataset.row === row)?.focus({ preventScroll: true });
  // A step changes place in the list as its time changes.
  findButton((button) => button.getAttribute('aria-pressed') === 'true')?.scrollIntoView({ block: 'nearest' });
}

export function scrollToNow() {
  const rows = [...byId('schedule-days').querySelectorAll('li')];
  const line = rows.findIndex((row) => row.classList.contains('now'));
  // Before cooking starts, or once it's over, the top of the list is the place
  // to be.
  const isCooking = line > 0 && line < rows.length - 1;
  if (isCooking) rows[line].scrollIntoView({ block: 'center' });
}

export function enableSchedule() {
  onClockChange(drawNow);
}
