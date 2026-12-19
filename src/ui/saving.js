import { translate } from '../i18n/index.js';
import { createPlanId, writePlan } from '../storage/plans.js';
import { writeOpenPlanId } from '../storage/saved.js';
import { byId } from './dom.js';
import { state } from './state.js';

let statusKey = null;

export function drawStatus() {
  byId('save-state').textContent = statusKey ? translate(statusKey) : '';
}

export function setStatus(key) {
  statusKey = key;
  drawStatus();
}

export async function save() {
  state.planId ??= createPlanId();
  writeOpenPlanId(state.planId);
  const { planId: id, text, ticks } = state;
  try {
    await writePlan({ id, text, ticks: [...ticks], changedAt: Date.now() });
    setStatus(null);
  } catch {
    setStatus('status.notSaved');
  }
}
