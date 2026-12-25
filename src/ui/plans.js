import { byId } from './dom.js';
import { clearHistory } from './history.js';
import { session } from './saving.js';
import { scrollToNow } from './schedule.js';
import { select, show, state } from './state.js';
import { view } from './views.js';
import { startWriting } from './writing.js';

function showPlan({ text, ticks }) {
  state.ticks = new Set(ticks);
  clearHistory();
  select([]);
  show(text);
  if (!view.is('phoneOrder')) return;
  byId('schedule').scrollTop = 0;
  scrollToNow();
}

function showNew() {
  showPlan({ text: '', ticks: [] });
  startWriting();
}

export function openSaved(plan) {
  session.open(plan);
  showPlan(plan);
}

export function startNew() {
  session.startNew();
  showNew();
}

export async function openFirstPlan() {
  const { opensInPreview, plan } = await session.start();
  showPlan(plan);
  return { opensInPreview };
}

export async function deleteOpenPlan() {
  const next = await session.deleteOpen();
  if (next) showPlan(next);
  else showNew();
}
