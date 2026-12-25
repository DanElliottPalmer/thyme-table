import { displayDuration, lowerCase, translate } from '../i18n/index.js';
import { withMovingSteps } from '../plan/queries.js';
import { canLock, canUnlock } from './actions.js';
import { byId, createElement, focusDish, focusStep, setFill } from './dom.js';
import { dayNames } from './day-names.js';
import { canRedo, canUndo } from './history.js';
import { state } from './state.js';
import { drawTimeline } from './timeline/index.js';
import { view } from './views.js';

function explain({ code, line, values }) {
  const message = translate(`error.${code}`, {
    ...values,
    duration: displayDuration(values.duration ?? 0),
    step: lowerCase(values.step || translate('plan.step')),
  });
  return translate('error.line', { line, message });
}

function createError(message) {
  const item = createElement('li', 'writing__error');
  const button = createElement('button', 'writing__error-button', message);
  button.type = 'button';
  item.append(button);
  return item;
}

function drawErrors(errors) {
  const messages = errors.map(explain);
  const shown = [...byId('errors').children].map((item) => item.textContent);
  // Rewriting the list would make screen readers read it all again.
  if (messages.join('\n') !== shown.join('\n')) byId('errors').replaceChildren(...messages.map(createError));
  byId('plan-text').setAttribute('aria-invalid', String(errors.length > 0));
}

function createSwatch(fill, number) {
  const swatch = createElement('span', 'help__swatch', String(number));
  setFill(swatch, fill);
  return swatch;
}

function drawText({ errors, palette, title }) {
  // Setting the same text again would still move the cursor.
  if (byId('plan-text').value !== state.text) byId('plan-text').value = state.text;
  document.title = title || translate('app.untitled');
  byId('title').textContent = document.title;
  byId('swatches').replaceChildren(...palette.map(createSwatch));
  drawErrors(errors);
}

function drawChart(plan) {
  const { drag, selectedDishes, selectedSteps } = state;
  // Redrawing replaces the focused button, so find it again afterwards.
  const { day: focusedDay, dish, id } = document.activeElement?.dataset ?? {};
  const headings = dayNames(plan);
  const timelines = headings.map((heading, day) => drawTimeline(plan, day, {
    dragTime: drag?.time ?? null,
    guide: drag?.guide ?? null,
    heading,
    lockedSteps: withMovingSteps(plan, selectedSteps),
    mode: 'editor',
    room: byId('stage').clientWidth,
    // Steps stay under the pointer while they are dragged.
    scalePlan: drag?.plan ?? plan,
    selectedDishes,
    selectedSteps,
  }));
  byId('chart').replaceChildren(...timelines);
  if (id) focusStep(id, focusedDay);
  if (dish) focusDish(dish);
}

export function drawEditor() {
  drawText(state.plan);
  if (view.is('editor')) drawChart(state.plan);
  byId('undo').disabled = !canUndo();
  byId('redo').disabled = !canRedo();
  byId('lock').disabled = !canLock();
  byId('unlock').disabled = !canUnlock();
}
