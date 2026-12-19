import SAMPLE_PLAN from '../sample.js';
import { bringOverOldPlan } from '../storage/old-plan.js';
import { readPlans } from '../storage/plans.js';
import { readOpenPlanId, writeOpenPlanId } from '../storage/saved.js';
import { clearHistory } from './history.js';
import { save } from './saving.js';
import { select, show, state } from './state.js';

function open({ id, text, ticks }) {
  state.planId = id;
  state.ticks = new Set(ticks);
  clearHistory();
  select([]);
  show(text);
}

async function findPlans() {
  try {
    await bringOverOldPlan();
    return await readPlans();
  } catch {
    return [];
  }
}

export async function openLastPlan() {
  const plans = await findPlans();
  const lastId = readOpenPlanId();
  const plan = plans.find(({ id }) => id === lastId) ?? plans[0];
  if (plan) {
    open(plan);
    writeOpenPlanId(plan.id);
  } else {
    open({ id: null, text: SAMPLE_PLAN, ticks: [] });
    await save();
  }
}
