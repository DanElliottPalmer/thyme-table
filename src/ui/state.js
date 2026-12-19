import { translate } from '../i18n/index.js';
import { allSteps } from '../plan/queries.js';
import { parsePlan } from '../plan/schedule.js';

function readPlan(text) {
  return parsePlan(text, {
    names: { step: translate('plan.step'), serve: translate('plan.serve') },
    examples: {
      dish: translate('example.dish'),
      step: translate('example.step'),
      reminder: translate('example.reminder'),
      serve: translate('example.serve'),
    },
  });
}

export const state = {
  text: '',
  plan: readPlan(''),
  // Null until the plan is first saved.
  planId: null,
  ticks: new Set(),
  selectedSteps: new Set(),
  // Kept apart from steps so that a dish with no steps can be picked too.
  selectedDishes: new Set(),
  drag: null,
};

let redraw = () => {};

export function onRefresh(callback) {
  redraw = callback;
}

export function titleOf(text) {
  return readPlan(text).title || translate('app.untitled');
}

export function refresh() {
  redraw();
}

function idsOf(steps) {
  return steps.map((step) => step.id);
}

function isWhollySelected(dishIndex) {
  const dish = state.plan.dishes[dishIndex];
  return dish !== undefined && dish.steps.every((step) => state.selectedSteps.has(step.id));
}

function dropPartlySelectedDishes() {
  state.selectedDishes = new Set([...state.selectedDishes].filter(isWhollySelected));
}

export function show(text) {
  // Text boxes only keep plain line breaks, and positions have to match.
  state.text = text.replace(/\r\n?/g, '\n');
  state.plan = readPlan(state.text);
  const ids = new Set(idsOf(allSteps(state.plan)));
  state.selectedSteps = new Set([...state.selectedSteps].filter((id) => ids.has(id)));
  dropPartlySelectedDishes();
  refresh();
}

export function select(stepIds, dishIndexes = []) {
  state.selectedSteps = new Set(stepIds);
  state.selectedDishes = new Set(dishIndexes);
}

export function hasSelection() {
  return state.selectedSteps.size > 0 || state.selectedDishes.size > 0;
}

export function pickStep(id, keepOthers = false) {
  if (!keepOthers) {
    select([id]);
  } else if (state.selectedSteps.has(id)) {
    state.selectedSteps.delete(id);
    dropPartlySelectedDishes();
  } else {
    state.selectedSteps.add(id);
  }
  refresh();
}

export function pickDish(index, keepOthers = false) {
  const { selectedSteps, selectedDishes } = state;
  const ids = idsOf(state.plan.dishes[index].steps);
  if (!keepOthers) {
    select(ids, [index]);
  } else if (selectedDishes.has(index)) {
    select([...selectedSteps].filter((id) => !ids.includes(id)), [...selectedDishes].filter((other) => other !== index));
  } else {
    select([...selectedSteps, ...ids], [...selectedDishes, index]);
  }
  refresh();
}

export function pickAll() {
  select(idsOf(allSteps(state.plan)), state.plan.dishes.keys());
  refresh();
}

export function clearSelection() {
  select([]);
  refresh();
}
