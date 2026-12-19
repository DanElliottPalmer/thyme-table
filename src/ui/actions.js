import { translate } from '../i18n/index.js';
import { moveSteps, newLockName, removeItems, setColour, setDuration, setLock } from '../plan/edits.js';
import { allSteps, findMove, roundTo, withLockedSteps, withMovingSteps } from '../plan/queries.js';
import { announce, focusDish } from './dom.js';
import { commit } from './history.js';
import { select, state } from './state.js';

function selectedAndLockedIds() {
  return withLockedSteps(state.plan, state.selectedSteps);
}

export function selectedSteps() {
  return allSteps(state.plan).filter((step) => state.selectedSteps.has(step.id));
}

export function canLock() {
  return state.selectedSteps.size > 1;
}

export function canUnlock() {
  return selectedSteps().some((step) => step.lock);
}

export function lock() {
  commit(setLock(state.text, state.plan, selectedAndLockedIds(), newLockName(state.plan)));
}

export function lockSelectedWith(id) {
  const ids = withLockedSteps(state.plan, new Set([...state.selectedSteps, id]));
  commit(setLock(state.text, state.plan, ids, newLockName(state.plan)));
}

export function unlock() {
  commit(setLock(state.text, state.plan, selectedAndLockedIds(), null));
}

// Locked steps move together but needn't match, so this leaves them alone.
export function colourSelected(number) {
  commit(setColour(state.text, state.plan, state.selectedSteps, number));
}

export function useDefaultColour() {
  commit(setColour(state.text, state.plan, state.selectedSteps, null));
}

export function moveSelected(direction, increment) {
  const ids = withMovingSteps(state.plan, state.selectedSteps);
  const [firstId] = state.selectedSteps;
  const { delta } = findMove(state.plan, ids, firstId, direction * increment, increment);
  commit(moveSteps(state.text, state.plan, ids, delta));
}

export function resizeSelected(direction, increment) {
  if (state.selectedSteps.size !== 1) return;
  const [{ id, start, end }] = selectedSteps();
  const newEnd = Math.max(start + increment, roundTo(end + direction * increment, increment));
  commit(setDuration(state.text, state.plan, id, newEnd - start));
}

function focusedDishIndex() {
  const { id, dish } = document.activeElement?.dataset ?? {};
  if (dish) return Number(dish);
  return id ? Number(id.split('.')[0]) : 0;
}

export function removeSelected() {
  const index = focusedDishIndex();
  const text = removeItems(state.text, state.plan, state.selectedDishes, state.selectedSteps);
  select([]);
  commit(text);
  // The focused button is gone, which would send keyboard users back to the
  // top of the page.
  focusDish(Math.min(index, state.plan.dishes.length - 1));
  announce(translate('announce.deleted'));
}
