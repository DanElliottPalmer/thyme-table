// The things you can do to whatever is picked.
import { moveActions, nextTag, removeItems, setColour, setTag } from '../plan/edit.js';
import { allActions, movingSet, snapMove } from '../plan/query.js';
import { commit } from './history.js';
import { select, state } from './state.js';

// Picked steps, plus any locked to them.
const pickedWithLocks = () => movingSet(state.plan, state.selected);

export const pickedSteps = () => allActions(state.plan).filter((a) => state.selected.has(a.id));
export const canLock = () => state.selected.size > 1;
export const canUnlock = () => pickedSteps().some((a) => a.tag);

// Null goes back to the plan's default. Leaves steps that are only locked to
// the picked ones alone, since they move together but needn't match.
export const colour = (number) => commit(setColour(state.text, state.plan, state.selected, number));

export function lock() {
  commit(setTag(state.text, state.plan, pickedWithLocks(), nextTag(state.plan)));
}

export function unlock() {
  commit(setTag(state.text, state.plan, pickedWithLocks(), null));
}

export function nudge(direction, step) {
  const ids = pickedWithLocks();
  const { delta } = snapMove(state.plan, ids, [...state.selected][0], direction * step, step);
  commit(moveActions(state.text, state.plan, ids, delta));
}

export function removeSelected() {
  const text = removeItems(state.text, state.plan, state.picked, state.selected);
  select([]);
  // Otherwise focus would land on whatever now sits in the deleted place.
  document.activeElement?.blur();
  commit(text);
}
