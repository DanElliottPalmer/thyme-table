import { writePlan } from './plans.js';

// Before there were several plans, the only one was kept here.
const TEXT = 'food-prep-schedule.plan-2';
const TICKS = 'food-prep-schedule.done';

export async function bringOverOldPlan() {
  const text = localStorage.getItem(TEXT);
  if (text === null) return;
  const ticks = JSON.parse(localStorage.getItem(TICKS)) ?? [];
  // A fixed id means two tabs doing this at once still make one plan.
  await writePlan({ id: 'first', text, ticks, changedAt: Date.now() });
  localStorage.removeItem(TEXT);
  localStorage.removeItem(TICKS);
}
