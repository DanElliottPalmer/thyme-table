import { translate } from '../i18n/index.js';
import { createPlanId, writePlan } from '../storage/plans.js';
import { writeOpenPlanId } from '../storage/saved.js';
import { byId } from './dom.js';
import { forgetSharedPlan } from './sharing.js';
import { state } from './state.js';

let statusKey = null;

export function drawStatus() {
  byId('save-state').textContent = statusKey ? translate(statusKey) : '';
  byId('keep').hidden = statusKey !== 'status.shared';
}

export function setStatus(key) {
  statusKey = key;
  drawStatus();
}

// A refresh should bring back the plan that is open, not the link it came from.
export function rememberOpenPlan() {
  writeOpenPlanId(state.planId);
  forgetSharedPlan();
}

export async function save() {
  state.planId ??= createPlanId();
  rememberOpenPlan();
  const { planId: id, text, ticks } = state;
  try {
    await writePlan({ id, text, ticks: [...ticks], changedAt: Date.now() });
    setStatus(null);
  } catch {
    setStatus('status.notSaved');
  }
}
