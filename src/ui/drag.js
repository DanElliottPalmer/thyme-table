// Picking, moving and resizing steps with the pointer.
import { moveSteps, setDuration } from '../plan/edits.js';
import { allSteps, findMove, roundTo, timeWindow, withLockedSteps } from '../plan/queries.js';
import { $, focusStep } from './dom.js';
import { MARGIN } from './editor.js';
import { commit } from './history.js';
import { clearSelection, hasSelection, pickDish, pickStep, select, show, state } from './state.js';
import { revealText } from './views.js';

// Minutes moved at a time, without and with Shift.
export const FINE = 1;
export const COARSE = 5;
const DRAG_PX = 4;
const DOUBLE_CLICK = 400;

let lastClick = { id: null, time: 0 };

function start(event) {
  // On a Mac, Control-click is a right-click.
  if (event.button !== 0 || event.ctrlKey) return;
  const name = event.target.closest('[data-dish]');
  const bar = event.target.closest('[data-id]');
  if (!name && !bar) {
    if (!event.shiftKey && hasSelection()) clearSelection();
    return;
  }
  event.preventDefault();
  if (name) {
    // Take focus from the text box, or Delete would edit the text instead.
    name.focus({ preventScroll: true });
    pickDish(Number(name.dataset.dish), event.shiftKey);
    return;
  }
  state.drag = {
    id: bar.dataset.id,
    x: event.clientX,
    scroll: $('stage').scrollLeft,
    pointer: event.pointerId,
    shift: event.shiftKey,
    resize: 'grip' in event.target.dataset,
    scale: Number(bar.closest('[data-scale]').dataset.scale),
    span: timeWindow(state.plan, MARGIN),
    plan: state.plan,
    text: state.text,
    moved: false,
    guide: null,
    time: null,
  };
  focusStep(bar.dataset.id);
}

function beginMove(drag) {
  drag.moved = true;
  document.body.classList.add(drag.resize ? 'app--resizing' : 'app--moving');
  if (drag.resize || !state.selected.has(drag.id)) select([drag.id]);
  drag.ids = withLockedSteps(state.plan, state.selected);
}

function move(event) {
  const { drag } = state;
  if (event.pointerId !== drag?.pointer) return;
  const distance = event.clientX - drag.x + $('stage').scrollLeft - drag.scroll;
  if (!drag.moved) {
    if (Math.abs(distance) < DRAG_PX) return;
    beginMove(drag);
  }
  const raw = distance / drag.scale;
  const step = event.shiftKey ? COARSE : FINE;
  // Always work from the text as it was, so small moves don't add up to drift.
  const action = allSteps(drag.plan).find((a) => a.id === drag.id);
  if (drag.resize) {
    drag.time = Math.max(action.start + step, roundTo(action.end + raw, step));
    show(setDuration(drag.text, drag.plan, drag.id, drag.time - action.start));
  } else {
    const { delta, guide } = findMove(drag.plan, drag.ids, drag.id, raw, step);
    drag.guide = guide;
    drag.time = action.start + delta;
    show(moveSteps(drag.text, drag.plan, drag.ids, delta));
  }
}

function finish() {
  const { drag } = state;
  state.drag = null;
  document.body.classList.remove('app--moving', 'app--resizing');
  return drag;
}

export const cancelDrag = () => show(finish().text);

function end(event) {
  if (event.pointerId !== state.drag?.pointer) return;
  if (event.type === 'pointercancel') { cancelDrag(); return; }
  const { id, moved, shift, text } = finish();
  if (moved) { commit(state.text, text); return; }
  // Redrawing replaces the block between clicks, so the browser's own
  // double-click event never reaches it.
  const again = lastClick.id === id && event.timeStamp - lastClick.time < DOUBLE_CLICK;
  lastClick = { id, time: event.timeStamp };
  pickStep(id, shift);
  if (again && !shift) revealText(id);
}

export function enableDragging() {
  $('stage').addEventListener('pointerdown', start);
  // Screen readers and voice control press things without a pointer, which
  // shows as a click with no click count.
  $('stage').addEventListener('click', (event) => {
    const target = event.target.closest('[data-id], [data-dish]');
    if (!target || event.detail !== 0) return;
    const { id, dish } = target.dataset;
    if (id) pickStep(id, event.shiftKey); else pickDish(Number(dish), event.shiftKey);
  });
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}
