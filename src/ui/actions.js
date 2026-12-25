import { translate } from '../i18n/index.js';
import { moveSelection, newLockName, removeItems, resizeStep, setColour, setLock } from '../plan/edits.js';
import { allSteps, withLockedSteps } from '../plan/queries.js';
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
  const [leadId] = state.selectedSteps;
  commit(moveSelection(state.text, state.plan, state.selectedSteps, leadId, direction * increment, increment).text);
}

export function resizeSelected(direction, increment) {
  if (state.selectedSteps.size !== 1) return;
  const [id] = state.selectedSteps;
  commit(resizeStep(state.text, state.plan, id, direction * increment, increment).text);
}

function focusedDishIndex() {
  const { dish, id } = document.activeElement?.dataset ?? {};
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
