// Draws the editing view: the plan text, its mistakes and the timeline.
import { duration, lower, t } from '../i18n/index.js';
import { timeWindow, withLockedSteps } from '../plan/queries.js';
import { canLock, canUnlock } from './actions.js';
import { $, el, focusDish, focusStep, setFill } from './dom.js';
import { canRedo, canUndo } from './history.js';
import { state } from './state.js';
import { drawTimeline } from './timeline/index.js';

const NAME_WIDTH = 148;
const MIN_HOUR = 104;
// Minutes to leave either side of the plan.
export const MARGIN = 30;

function explain({ line, code, values }) {
  const step = lower(values.step || t('plan.step'));
  const length = duration(values.duration ?? 0);
  return t('error.line', { line, message: t(`error.${code}`, { ...values, step, duration: length }) });
}

function errorItem(message) {
  const item = el('li', 'writing__error');
  const button = el('button', 'writing__error-button', message);
  button.type = 'button';
  item.append(button);
  return item;
}

function drawText({ title, errors, palette }) {
  const editor = $('plan-text');
  // Setting the same text again would still move the cursor.
  if (editor.value !== state.text) editor.value = state.text;
  document.title = title || t('app.untitled');
  $('title').textContent = document.title;
  const mistakes = errors.map(explain);
  // Rewriting the list would make screen readers read it all again.
  if (mistakes.join('\n') !== [...$('errors').children].map((item) => item.textContent).join('\n')) {
    $('errors').replaceChildren(...mistakes.map(errorItem));
  }
  editor.setAttribute('aria-invalid', String(errors.length > 0));
  $('swatches').replaceChildren(...palette.map((fill, i) => {
    const swatch = el('span', 'help__swatch', String(i));
    setFill(swatch, fill);
    return swatch;
  }));
}

function drawChart(plan) {
  const { drag, selected, picked } = state;
  // Redrawing replaces the focused block, so find it again afterwards.
  const { id, dish } = document.activeElement?.dataset ?? {};
  // Hold the scale still mid-drag so blocks stay under the pointer.
  const span = drag?.span ?? timeWindow(plan, MARGIN);
  const width = Math.max($('stage').clientWidth, NAME_WIDTH + ((span.to - span.from) / 60) * MIN_HOUR);
  drawTimeline($('chart'), plan, {
    width, nameWidth: NAME_WIDTH, span, selected, picked, linked: withLockedSteps(plan, selected), guide: drag?.guide ?? null, dragTime: drag?.time ?? null,
  });
  if (id) focusStep(id);
  if (dish) focusDish(dish);
}

export function drawEditor() {
  const { plan } = state;
  drawText(plan);
  drawChart(plan);
  $('undo').disabled = !canUndo();
  $('redo').disabled = !canRedo();
  $('lock').disabled = !canLock();
  $('unlock').disabled = !canUnlock();
}
