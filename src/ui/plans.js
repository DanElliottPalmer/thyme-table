import SAMPLE_PLAN from '../sample.js';
import { bringOverOldPlan } from '../storage/old-plan.js';
import { deletePlan, readPlans } from '../storage/plans.js';
import { readOpenPlanId, writeOpenPlanId } from '../storage/saved.js';
import { byId } from './dom.js';
import { clearHistory } from './history.js';
import { save, setStatus } from './saving.js';
import { scrollToNow } from './schedule.js';
import { select, show, state } from './state.js';
import { isShowingSchedule, startWriting } from './views.js';

function open({ id, text, ticks }) {
  state.planId = id;
  state.ticks = new Set(ticks);
  clearHistory();
  select([]);
  show(text);
  if (!isShowingSchedule()) return;
  byId('schedule').scrollTop = 0;
  scrollToNow();
}

export function openSaved(plan) {
  open(plan);
  writeOpenPlanId(plan.id);
  setStatus(null);
}

// Nothing is stored until something is typed, so this leaves no empty plans.
export function startNew() {
  open({ id: null, text: '', ticks: [] });
  setStatus(null);
  startWriting();
}

export async function findPlans() {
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
    openSaved(plan);
  } else {
    open({ id: null, text: SAMPLE_PLAN, ticks: [] });
    await save();
  }
}

export async function deleteOpenPlan() {
  await deletePlan(state.planId);
  const [latest] = await findPlans();
  if (latest) openSaved(latest);
  else startNew();
}
