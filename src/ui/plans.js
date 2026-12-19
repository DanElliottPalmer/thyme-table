import SAMPLE_PLAN from '../sample.js';
import { bringOverOldPlan } from '../storage/old-plan.js';
import { deletePlan, readPlans } from '../storage/plans.js';
import { readOpenPlanId } from '../storage/saved.js';
import { byId } from './dom.js';
import { clearHistory } from './history.js';
import { rememberOpenPlan, save, setStatus } from './saving.js';
import { scrollToNow } from './schedule.js';
import { forgetSharedPlan, readSharedPlan } from './sharing.js';
import { select, show, state } from './state.js';
import { isShowingSchedule, startPreviewing, startWriting } from './views.js';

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
  rememberOpenPlan();
  setStatus(null);
}

// Nothing is stored until something is typed, so this leaves no empty plans.
export function startNew() {
  open({ id: null, text: '', ticks: [] });
  forgetSharedPlan();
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

async function openLast(plans) {
  const lastId = readOpenPlanId();
  const plan = plans.find(({ id }) => id === lastId) ?? plans[0];
  if (plan) {
    openSaved(plan);
  } else {
    open({ id: null, text: SAMPLE_PLAN, ticks: [] });
    await save();
  }
}

// Stored only once it is changed or saved, so that a look at someone's plan
// doesn't add it to your own.
function openShared(text, plans) {
  const samePlan = plans.find((plan) => plan.text === text);
  if (samePlan) {
    openSaved(samePlan);
  } else {
    open({ id: null, text, ticks: [] });
    setStatus('status.shared');
  }
  startPreviewing();
}

export async function openFirstPlan() {
  const plans = await findPlans();
  let shared = null;
  let isDamaged = false;
  try {
    shared = await readSharedPlan();
  } catch {
    isDamaged = true;
  }
  if (shared === null) await openLast(plans);
  else openShared(shared, plans);
  if (isDamaged) setStatus('status.damagedLink');
}

export async function deleteOpenPlan() {
  await deletePlan(state.planId);
  const [latest] = await findPlans();
  if (latest) openSaved(latest);
  else startNew();
}
