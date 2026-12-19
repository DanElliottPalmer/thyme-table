// Starts the app and connects the toolbar, text box, timeline and printout.
import { applyWording } from './i18n/index.js';
import SAMPLE_PLAN from './sample.js';
import { lock, unlock } from './ui/actions.js';
import { $ } from './ui/dom.js';
import { enableDragging } from './ui/drag.js';
import { drawEditor } from './ui/editor.js';
import { clearHistory, redo, typed, undo } from './ui/history.js';
import { enableKeyboard } from './ui/keyboard.js';
import { enableMenu } from './ui/menu.js';
import { findPlan, keep, reportDamagedLink, save } from './ui/saving.js';
import { drawSheet, enableTicks } from './ui/sheet.js';
import { onRefresh, refresh, select, show, state } from './ui/state.js';
import { enableViews, isPreviewing } from './ui/views.js';

async function openPlan() {
  const { text, damaged } = await findPlan();
  clearHistory();
  select([]);
  show(text ?? SAMPLE_PLAN);
  if (damaged) reportDamagedLink(); else save();
}

applyWording(document);
onRefresh(() => {
  drawEditor();
  if (isPreviewing()) drawSheet(state.plan);
});

enableViews();
enableDragging();
enableKeyboard();
enableMenu();
enableTicks();

$('plan-text').addEventListener('input', (event) => typed(event.target.value));
for (const [id, command] of Object.entries({ undo, redo, lock, unlock, keep })) $(id).addEventListener('click', command);
$('print').addEventListener('click', () => window.print());
window.addEventListener('beforeprint', () => drawSheet(state.plan));
window.addEventListener('hashchange', openPlan);
new ResizeObserver(() => { if (!state.drag) refresh(); }).observe($('stage'));

openPlan();
