import { displayDuration, displayTime, lowerCase, translate } from '../i18n/index.js';
import { isFaint } from '../plan/colours.js';
import { allSteps } from '../plan/queries.js';
import { colourSelected, lockSelectedWith, moveSelected, removeSelected, resizeSelected, selectedSteps, unlock, useDefaultColour } from './actions.js';
import { byId, createElement, setFill } from './dom.js';
import { focusScheduleStep } from './schedule.js';
import { clearSelection, pickStep, state } from './state.js';
import { highlightStep, isShowingSchedule } from './views.js';

const CURRENT_LOCK = 'current';
const PALETTE_SIZE = 10;

function nameOf({ dish, name }) {
  return translate('sheet.item', { dish, step: lowerCase(name) });
}

function drawChanges(attribute, less, more) {
  for (const button of byId('step-panel').querySelectorAll(`[data-${attribute}]`)) {
    const minutes = Number(button.dataset[attribute]);
    const label = translate(minutes < 0 ? less : more, { duration: displayDuration(Math.abs(minutes)) });
    button.setAttribute('aria-label', label);
  }
}

function drawSwatches(step) {
  [...byId('panel-colours').children].forEach((swatch, number) => {
    const fill = state.plan.palette[number];
    setFill(swatch, fill);
    swatch.classList.toggle('panel__swatch--faint', isFaint(fill));
    swatch.setAttribute('aria-label', translate('menu.colour', { number }));
    swatch.setAttribute('aria-pressed', String(step.hasOwnColour && step.colour === number));
  });
  byId('panel-default').setAttribute('aria-pressed', String(!step.hasOwnColour));
}

function createOption(value, text) {
  const option = createElement('option', '', text);
  option.value = value;
  return option;
}

function drawLock(step) {
  const others = allSteps(state.plan).filter(({ id }) => id !== step.id);
  const partners = others.filter(({ lock }) => step.lock && lock === step.lock);
  const options = [createOption('', translate('panel.unlocked'))];
  if (partners.length) options.push(createOption(CURRENT_LOCK, partners.map(nameOf).join(', ')));
  for (const other of others.filter((candidate) => !partners.includes(candidate))) options.push(createOption(other.id, nameOf(other)));
  byId('panel-lock').replaceChildren(...options);
  byId('panel-lock').value = partners.length ? CURRENT_LOCK : '';
}

export function drawPanel() {
  const steps = selectedSteps();
  const isOpen = isShowingSchedule() && steps.length === 1;
  byId('step-panel').hidden = !isOpen;
  if (!isOpen) return;

  const [step] = steps;
  byId('panel-title').textContent = nameOf(step);
  byId('panel-start').textContent = displayTime(step.start);
  byId('panel-duration').textContent = displayDuration(step.duration);
  drawChanges('move', 'panel.earlier', 'panel.later');
  drawChanges('resize', 'panel.shorter', 'panel.longer');
  drawSwatches(step);
  drawLock(step);
}

function createSwatch(number) {
  const swatch = createElement('button', 'panel__swatch', String(number));
  swatch.type = 'button';
  swatch.addEventListener('click', () => colourSelected(number));
  return swatch;
}

function onAmountClick({ target }) {
  const { move, resize } = target.dataset;
  const minutes = Number(move ?? resize);
  if (!minutes) return;
  // Dragging by five snaps to :00 and :05, but a button has to do what it says.
  if (move) moveSelected(minutes, 1);
  else resizeSelected(minutes, 1);
}

function onLockChange({ target }) {
  if (target.value === '') unlock();
  else if (target.value !== CURRENT_LOCK) lockSelectedWith(target.value);
}

function closePanel() {
  const [id] = state.selectedSteps;
  clearSelection();
  focusScheduleStep(id);
}

function onDelete() {
  removeSelected();
  byId('schedule').focus();
}

function onStepClick(event) {
  const button = event.target.closest('[data-step]');
  if (!button) return;
  pickStep(button.dataset.step);
  byId('step-panel').focus();
}

export function enablePanel() {
  byId('panel-colours').append(...Array.from({ length: PALETTE_SIZE }, (_, number) => createSwatch(number)));
  byId('schedule-days').addEventListener('click', onStepClick);
  byId('step-panel').addEventListener('click', onAmountClick);
  byId('panel-default').addEventListener('click', useDefaultColour);
  byId('panel-lock').addEventListener('change', onLockChange);
  byId('panel-edit').addEventListener('click', () => highlightStep(...state.selectedSteps));
  byId('panel-delete').addEventListener('click', onDelete);
  byId('panel-close').addEventListener('click', closePanel);
}
