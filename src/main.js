import SAMPLE_PLAN from './sample.js';
import { lock, unlock } from './ui/actions.js';
import { byId } from './ui/dom.js';
import { enableDragging } from './ui/drag.js';
import { drawEditor } from './ui/editor.js';
import { clearHistory, commitTyping, redo, undo } from './ui/history.js';
import { enableKeyboard } from './ui/keyboard.js';
import { enableLanguages } from './ui/language.js';
import { enableMenu } from './ui/menu.js';
import { findPlan, keep, reportDamagedLink, save } from './ui/saving.js';
import { drawPanel, enablePanel } from './ui/panel.js';
import { drawSheet, enableSheetClock } from './ui/sheet.js';
import { onRefresh, refresh, select, show, state } from './ui/state.js';
import { drawSchedule, enableSchedule, scrollToNow } from './ui/schedule.js';
import { clearTicks, enableTicks } from './ui/ticks.js';
import { enableTyping } from './ui/typing.js';
import { enableViews, isPreviewing, isShowingSchedule } from './ui/views.js';

async function openPlan() {
  const { text, isDamaged } = await findPlan();
  clearHistory();
  select([]);
  show(text ?? SAMPLE_PLAN);
  if (isDamaged) reportDamagedLink();
  else save();
}

function draw() {
  drawEditor();
  // The panel takes room from the schedule, which has to keep a step in view.
  drawPanel();
  if (isShowingSchedule()) drawSchedule();
  if (isPreviewing()) drawSheet(state.plan);
}

function redrawToFit() {
  if (!state.drag) refresh();
}

function enableToolbar() {
  const commands = { undo, redo, lock, unlock, keep };
  for (const [id, command] of Object.entries(commands)) byId(id).addEventListener('click', command);
  for (const id of ['clear-ticks', 'schedule-clear']) byId(id).addEventListener('click', clearTicks);
  for (const id of ['print', 'schedule-print']) byId(id).addEventListener('click', () => window.print());
}

enableLanguages();
onRefresh(draw);

enableToolbar();
enableViews();
enableDragging();
enableKeyboard();
enableMenu();
enableTicks();
enableSheetClock();
enableSchedule();
enablePanel();
enableTyping();

byId('plan-text').addEventListener('input', (event) => commitTyping(event.target.value));
window.addEventListener('beforeprint', () => drawSheet(state.plan));
window.addEventListener('hashchange', openPlan);
new ResizeObserver(redrawToFit).observe(byId('stage'));

await openPlan();
if (isShowingSchedule()) scrollToNow();
