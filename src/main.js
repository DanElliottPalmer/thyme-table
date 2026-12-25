import { lock, unlock } from './ui/actions.js';
import { byId } from './ui/dom.js';
import { enableDivider } from './ui/divider.js';
import { enableDragging } from './ui/drag.js';
import { drawEditor } from './ui/editor.js';
import { commitTyping, redo, undo } from './ui/history.js';
import { enableKeyboard } from './ui/keyboard.js';
import { enableLanguages } from './ui/language.js';
import { enableMenu } from './ui/menu.js';
import { drawPanel, enablePanel } from './ui/panel.js';
import { openFirstPlan } from './ui/plans.js';
import { enablePlansMenu } from './ui/plans-menu.js';
import { save } from './ui/saving.js';
import { drawSheet, enableSheetClock } from './ui/sheet.js';
import { onRefresh, refresh, state } from './ui/state.js';
import { drawSchedule, enableSchedule } from './ui/schedule.js';
import { drawStarter, enableStarter } from './ui/starter.js';
import { clearTicks, enableTicks } from './ui/ticks.js';
import { enableTyping } from './ui/typing.js';
import { enableViews, isPreviewing, isShowingSchedule, resumePreviewing } from './ui/views.js';

function draw() {
  drawStarter();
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
  const commands = { keep: save, lock, redo, undo, unlock };
  for (const [id, command] of Object.entries(commands)) byId(id).addEventListener('click', command);
  for (const id of ['clear-ticks', 'schedule-clear']) byId(id).addEventListener('click', clearTicks);
  for (const id of ['print', 'schedule-print']) byId(id).addEventListener('click', () => window.print());
}

enableLanguages();
onRefresh(draw);

enableToolbar();
enableViews();
enableDivider();
enableDragging();
enableKeyboard();
enableMenu();
enablePlansMenu();
enableTicks();
enableSheetClock();
enableSchedule();
enablePanel();
enableStarter();
enableTyping();

byId('plan-text').addEventListener('input', (event) => commitTyping(event.target.value));
window.addEventListener('beforeprint', () => drawSheet(state.plan));
new ResizeObserver(redrawToFit).observe(byId('stage'));

await openFirstPlan();
resumePreviewing();
