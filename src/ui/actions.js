// The things you can do to whatever is picked.
import { t } from '../i18n/index.js';
import { moveSteps, newLockName, removeItems, setColour, setDuration, setLock } from '../plan/edits.js';
import { allSteps, findMove, roundTo, withLockedSteps } from '../plan/queries.js';
import { announce, focusDish } from './dom.js';
import { commit } from './history.js';
import { select, state } from './state.js';

// Picked steps, plus any locked to them.
const pickedWithLocks = () => withLockedSteps(state.plan, state.selected);

export const pickedSteps = () => allSteps(state.plan).filter((a) => state.selected.has(a.id));
export const canLock = () => state.selected.size > 1;
export const canUnlock = () => pickedSteps().some((a) => a.lock);

// Null goes back to the plan's default. Leaves steps that are only locked to
// the picked ones alone, since they move together but needn't match.
export const colour = (number) => commit(setColour(state.text, state.plan, state.selected, number));

export function lock() {
  commit(setLock(state.text, state.plan, pickedWithLocks(), newLockName(state.plan)));
}

export function unlock() {
  commit(setLock(state.text, state.plan, pickedWithLocks(), null));
}

export function nudge(direction, step) {
  const ids = pickedWithLocks();
  const { delta } = findMove(state.plan, ids, [...state.selected][0], direction * step, step);
  commit(moveSteps(state.text, state.plan, ids, delta));
}

export function resize(direction, step) {
  if (state.selected.size !== 1) return;
  const [{ id, start, end }] = pickedSteps();
  const to = Math.max(start + step, roundTo(end + direction * step, step));
  commit(setDuration(state.text, state.plan, id, to - start));
}

export function removeSelected() {
  const { id, dish } = document.activeElement?.dataset ?? {};
  const index = Number(dish ?? id?.split('.')[0] ?? 0);
  const text = removeItems(state.text, state.plan, state.picked, state.selected);
  select([]);
  commit(text);
  // Stay near what was deleted, so keyboard users keep their place.
  focusDish(Math.min(index, state.plan.dishes.length - 1));
  announce(t('announce.deleted'));
}
