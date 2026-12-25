import { translate } from '../i18n/index.js';
import { byId } from './dom.js';
import { drawEditor } from './editor.js';
import { drawPanel } from './panel.js';
import { drawSchedule, scrollToNow } from './schedule.js';
import { isPhone } from './screen.js';
import { drawSheet } from './sheet.js';
import { drawStarter } from './starter.js';
import { onRefresh, refresh, state } from './state.js';
import { view } from './views.js';

export function drawTextToggle() {
  const button = byId('toggle-text');
  const label = translate(view.isTextOpen() ? 'toolbar.text.hide' : 'toolbar.text.show');
  const keys = /Mac/.test(navigator.platform) ? '⌘\\' : 'Ctrl+\\';
  button.setAttribute('aria-expanded', String(view.isTextOpen()));
  button.setAttribute('aria-label', label);
  button.title = translate('toolbar.shortcut', { keys, label });
}

function drawLayout() {
  const isEditor = view.is('editor');
  const isPreview = view.is('preview');
  const isPhoneText = view.is('phoneText');
  const isPhoneOrder = view.is('phoneOrder');
  document.body.classList.toggle('app--phone', isPhone());
  document.body.classList.toggle('app--previewing', isPreview);

  byId('edit-view').hidden = isPreview;
  byId('edit-tools').hidden = isPreview;
  byId('sheet-tools').hidden = !isPreview;
  byId('toggle-text').hidden = !isEditor;
  byId('timeline-tools').hidden = !isEditor;

  const isTextBeside = isEditor && view.isTextOpen();
  byId('writing').hidden = !isTextBeside && !isPhoneText;
  byId('divider').hidden = !isTextBeside;
  byId('board').hidden = !isEditor;
  byId('schedule').hidden = !isPhoneOrder;
  byId('symbols').hidden = !isPhoneText;
  byId('views').hidden = !isPhone();
  byId('view-text').setAttribute('aria-pressed', String(isPhoneText));
  byId('view-schedule').setAttribute('aria-pressed', String(isPhoneOrder));
  drawTextToggle();
}

function drawPlan() {
  drawStarter();
  drawEditor();
  // The panel takes room from the schedule, which has to keep a step in view.
  drawPanel();
  if (view.is('phoneOrder')) drawSchedule();
  if (view.is('preview')) drawSheet(state.plan);
}

// The button just used is now hidden, so keyboard users need a new focus. A
// click made with the keyboard has no click count.
function moveFocus({ detail }, id) {
  if (detail === 0) byId(id).focus();
}

function onPreviewClick(event) {
  view.openPreview();
  moveFocus(event, 'edit');
}

function onEditClick(event) {
  view.closePreview();
  moveFocus(event, 'preview');
}

function onOrderClick() {
  view.openOrder();
  scrollToNow();
}

export function enableLayout() {
  onRefresh(drawPlan);
  // The plan is drawn to fit the room the layout leaves it.
  view.onChange(() => {
    drawLayout();
    refresh();
  });
  drawLayout();
  // The plan is drawn after it loads, too late for the browser to put the page
  // back where it was.
  history.scrollRestoration = 'manual';
  window.addEventListener('pagehide', view.rememberPlace);
  // Phones can close a page in the background without another word.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) view.rememberPlace();
  });
  byId('view-text').addEventListener('click', view.openText);
  byId('view-schedule').addEventListener('click', onOrderClick);
  byId('toggle-text').addEventListener('click', view.toggleText);
  byId('preview').addEventListener('click', onPreviewClick);
  byId('edit').addEventListener('click', onEditClick);
}
