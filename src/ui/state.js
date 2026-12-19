// What the editor is showing and what is picked. Change it through these
// functions, then call `refresh` to redraw.
import { t } from '../i18n/index.js';
import { parsePlan } from '../plan/parse.js';
import { allActions } from '../plan/query.js';

const names = { step: t('plan.step'), serve: t('plan.serve') };
let redraw = () => {};

export const state = {
  text: '',
  plan: parsePlan('', names),
  // Ids of the picked steps.
  selected: new Set(),
  // Dishes picked by name, by index. Kept apart from steps so that a dish with
  // no steps can be picked, and deleted, too.
  picked: new Set(),
  // The drag in progress, if any.
  drag: null,
};

export function onRefresh(callback) { redraw = callback; }
export const refresh = () => redraw();

export function show(text) {
  // Text boxes only keep plain line breaks, and positions have to match.
  state.text = text.replace(/\r\n?/g, '\n');
  state.plan = parsePlan(state.text, names);
  const { dishes } = state.plan;
  const ids = new Set(allActions(state.plan).map((a) => a.id));
  state.selected = new Set([...state.selected].filter((id) => ids.has(id)));
  state.picked = new Set([...state.picked].filter((i) => dishes[i]?.actions.every((a) => state.selected.has(a.id))));
  refresh();
}

export function select(ids, dishes = []) {
  state.selected = new Set(ids);
  state.picked = new Set(dishes);
}

export const hasSelection = () => state.selected.size > 0 || state.picked.size > 0;

export function pickStep(id, add) {
  if (!add) select([id]);
  else if (!state.selected.delete(id)) state.selected.add(id);
  // A dish stops being picked once one of its steps isn't.
  const { dishes } = state.plan;
  state.picked = new Set([...state.picked].filter((i) => dishes[i].actions.every((a) => state.selected.has(a.id))));
  refresh();
}

export function pickDish(index, add) {
  const { selected, picked } = state;
  const ids = state.plan.dishes[index].actions.map((a) => a.id);
  if (!add) select(ids, [index]);
  else if (picked.has(index)) select([...selected].filter((id) => !ids.includes(id)), [...picked].filter((i) => i !== index));
  else select([...selected, ...ids], [...picked, index]);
  refresh();
}

export function pickAll() {
  select(allActions(state.plan).map((a) => a.id), state.plan.dishes.keys());
  refresh();
}

export function clearSelection() {
  select([]);
  refresh();
}
