import { moveSteps, setDuration } from '../plan/edits.js';
import { allSteps, findMove, roundTo, timeWindow, withMovingSteps } from '../plan/queries.js';
import { byId, focusStep } from './dom.js';
import { MARGIN_MINUTES } from './editor.js';
import { commit } from './history.js';
import { clearSelection, hasSelection, pickDish, pickStep, select, show, state } from './state.js';
import { textScale } from './text-size.js';
import { highlightStep } from './views.js';

export const FINE_MINUTES = 1;
export const COARSE_MINUTES = 5;

const DRAG_THRESHOLD = 4;
const DOUBLE_CLICK_TIME = 400;

let lastClick = { id: null, time: 0 };

function pressDish(name, event) {
  // Take focus from the text box, or Delete would edit the text instead.
  name.focus({ preventScroll: true });
  pickDish(Number(name.dataset.dish), event.shiftKey);
}

function pressStep(bar, event) {
  state.drag = {
    guide: null,
    hasMoved: false,
    id: bar.dataset.id,
    ids: new Set(),
    isResize: 'grip' in event.target.dataset,
    pixelsPerMinute: Number(bar.closest('[data-scale]').dataset.scale) * textScale(),
    plan: state.plan,
    pointerId: event.pointerId,
    spans: state.plan.days.map((_, day) => timeWindow(state.plan, day, MARGIN_MINUTES)),
    startScroll: byId('stage').scrollLeft,
    startX: event.clientX,
    text: state.text,
    time: null,
    withShift: event.shiftKey,
  };
  focusStep(bar.dataset.id, bar.dataset.day);
}

function onPointerDown(event) {
  // On a Mac, Control-click is a right-click.
  if (event.button !== 0 || event.ctrlKey) return;
  const name = event.target.closest('[data-dish]');
  const bar = event.target.closest('[data-id]');
  if (name || bar) event.preventDefault();

  if (name) pressDish(name, event);
  else if (bar) pressStep(bar, event);
  else if (!event.shiftKey && hasSelection()) clearSelection();
}

function beginMove(drag) {
  drag.hasMoved = true;
  document.body.classList.add(drag.isResize ? 'app--resizing' : 'app--moving');
  if (drag.isResize || !state.selectedSteps.has(drag.id)) select([drag.id]);
  drag.ids = withMovingSteps(state.plan, state.selectedSteps);
}

function dragEnd(drag, step, minutes, increment) {
  drag.time = Math.max(step.start + increment, roundTo(step.end + minutes, increment));
  show(setDuration(drag.text, drag.plan, drag.id, drag.time - step.start));
}

function dragStep(drag, step, minutes, increment) {
  const { delta, guide } = findMove(drag.plan, drag.ids, drag.id, minutes, increment);
  drag.guide = guide;
  drag.time = step.start + delta;
  show(moveSteps(drag.text, drag.plan, drag.ids, delta));
}

function onPointerMove(event) {
  const { drag } = state;
  if (event.pointerId !== drag?.pointerId) return;
  const distance = event.clientX - drag.startX + byId('stage').scrollLeft - drag.startScroll;
  if (!drag.hasMoved && Math.abs(distance) < DRAG_THRESHOLD) return;
  if (!drag.hasMoved) beginMove(drag);

  const minutes = distance / drag.pixelsPerMinute;
  const increment = event.shiftKey ? COARSE_MINUTES : FINE_MINUTES;
  // Always work from the plan as it was, so small moves don't add up to drift.
  const step = allSteps(drag.plan).find((candidate) => candidate.id === drag.id);
  if (drag.isResize) dragEnd(drag, step, minutes, increment);
  else dragStep(drag, step, minutes, increment);
}

function finishDrag() {
  const { drag } = state;
  state.drag = null;
  document.body.classList.remove('app--moving', 'app--resizing');
  return drag;
}

export function cancelDrag() {
  show(finishDrag().text);
}

function clickStep(id, withShift, time) {
  // Redrawing replaces the step between clicks, so the browser's own
  // double-click event never reaches it.
  const isDoubleClick = lastClick.id === id && time - lastClick.time < DOUBLE_CLICK_TIME;
  lastClick = { id, time };
  pickStep(id, withShift);
  if (isDoubleClick && !withShift) highlightStep(id);
}

function onPointerUp(event) {
  if (event.pointerId !== state.drag?.pointerId) return;
  const { hasMoved, id, text, withShift } = finishDrag();
  if (hasMoved) commit(state.text, text);
  else clickStep(id, withShift, event.timeStamp);
}

function onPointerCancel(event) {
  if (event.pointerId === state.drag?.pointerId) cancelDrag();
}

function onClick(event) {
  // Keyboards, screen readers and voice control press things without a
  // pointer, which shows as a click with no click count.
  const usedPointer = event.detail !== 0;
  const target = event.target.closest('[data-id], [data-dish]');
  if (!target || usedPointer) return;
  const { dish, id } = target.dataset;
  if (id) pickStep(id, event.shiftKey);
  else pickDish(Number(dish), event.shiftKey);
}

export function enableDragging() {
  byId('stage').addEventListener('pointerdown', onPointerDown);
  byId('stage').addEventListener('click', onClick);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
}
