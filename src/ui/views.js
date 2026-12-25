import { translate } from '../i18n/index.js';
import { allSteps } from '../plan/queries.js';
import { readPreviewScroll, readTextOpen, writePreviewScroll, writeTextOpen } from '../storage/saved.js';
import { readQuery, writeQuery } from './address.js';
import { byId } from './dom.js';
import { scrollToNow } from './schedule.js';
import { isPhone, onScreenChange } from './screen.js';
import { refresh, state } from './state.js';

let isTextOpen = readTextOpen();
// Laptops show the text and the timeline side by side. Phones show one thing
// at a time, and open on the one for cooking from.
let isWritingOnPhone = false;

// Kept in the address, so that a refresh stays on the preview.
const PREVIEW = 'preview';
const wasPreviewing = readQuery(PREVIEW) !== null;

export function isPreviewing() {
  return document.body.classList.contains('app--previewing');
}

function drawLayout() {
  const onPhone = isPhone();
  const previewing = isPreviewing();
  document.body.classList.toggle('app--phone', onPhone);
  writeQuery(PREVIEW, previewing ? '' : null);

  byId('edit-view').hidden = previewing;
  byId('edit-tools').hidden = previewing;
  byId('sheet-tools').hidden = !previewing;
  byId('toggle-text').hidden = previewing || onPhone;
  byId('timeline-tools').hidden = previewing || onPhone;

  byId('writing').hidden = onPhone ? !isWritingOnPhone : !isTextOpen;
  byId('divider').hidden = onPhone || !isTextOpen;
  byId('board').hidden = onPhone;
  byId('schedule').hidden = !onPhone || isWritingOnPhone;
  byId('symbols').hidden = !onPhone || !isWritingOnPhone;
  byId('views').hidden = !onPhone;
  byId('view-text').setAttribute('aria-pressed', String(isWritingOnPhone));
  byId('view-schedule').setAttribute('aria-pressed', String(!isWritingOnPhone));
}

export function isShowingSchedule() {
  return !byId('schedule').hidden;
}

function setPreviewing(previewing, event = null) {
  document.body.classList.toggle('app--previewing', previewing);
  drawLayout();
  refresh();
  // A click made with the keyboard has no click count. The button just used is
  // now hidden, so keyboard users need a new focus.
  const usedKeyboard = event?.detail === 0;
  if (usedKeyboard) byId(previewing ? 'edit' : 'preview').focus();
  window.scrollTo(0, 0);
}

export function drawTextToggle() {
  const button = byId('toggle-text');
  const label = translate(isTextOpen ? 'toolbar.text.hide' : 'toolbar.text.show');
  const keys = /Mac/.test(navigator.platform) ? '⌘\\' : 'Ctrl+\\';
  button.setAttribute('aria-expanded', String(isTextOpen));
  button.setAttribute('aria-label', label);
  button.title = translate('toolbar.shortcut', { keys, label });
}

function showText(isOpen) {
  isTextOpen = isOpen;
  drawLayout();
  drawTextToggle();
  writeTextOpen(isOpen);
}

export function toggleText() {
  if (!isPhone()) showText(!isTextOpen);
}

function showOnPhone(isWriting) {
  isWritingOnPhone = isWriting;
  drawLayout();
  refresh();
  if (!isWriting) scrollToNow();
}

function highlight(from, to) {
  const editor = byId('plan-text');
  // Browsers scroll to the cursor when a text box gains focus, but not to a
  // selection made once it has it.
  editor.blur();
  editor.setSelectionRange(from, from);
  editor.focus();
  editor.setSelectionRange(from, to);
}

function openText() {
  if (isPhone()) showOnPhone(true);
  else showText(true);
}

// Phones have no preview, and open on the schedule anyway.
function startPreviewing() {
  if (!isPhone()) setPreviewing(true);
}

export function startOnView({ opensInPreview }) {
  if (!opensInPreview && !wasPreviewing) return;
  startPreviewing();
  if (wasPreviewing) window.scrollTo(0, readPreviewScroll());
}

function rememberScroll() {
  if (isPreviewing()) writePreviewScroll(Math.round(window.scrollY));
}

export function startWriting() {
  document.body.classList.remove('app--previewing');
  openText();
  byId('plan-text').focus();
}

export function highlightStep(id) {
  const { range } = allSteps(state.plan).find((step) => step.id === id).node;
  openText();
  highlight(range.from, range.to);
}

function highlightLine({ range }) {
  const lineStart = state.text.lastIndexOf('\n', range.from - 1) + 1;
  const lineBreak = state.text.indexOf('\n', range.to);
  highlight(lineStart, lineBreak < 0 ? state.text.length : lineBreak);
}

function onErrorClick(event) {
  const item = event.target.closest('li');
  if (!item) return;
  const index = [...byId('errors').children].indexOf(item);
  highlightLine(state.plan.errors[index]);
}

function onFirstErrorClick() {
  showOnPhone(true);
  highlightLine(state.plan.errors[0]);
}

function onLayoutChange() {
  // Phones have no preview, as a whole page would be too small to read.
  if (isPhone()) document.body.classList.remove('app--previewing');
  drawLayout();
  refresh();
}

export function enableViews() {
  drawLayout();
  drawTextToggle();
  onScreenChange(onLayoutChange);
  // The preview is drawn after the plan loads, too late for the browser to put
  // the page back where it was.
  history.scrollRestoration = 'manual';
  window.addEventListener('pagehide', rememberScroll);
  byId('view-text').addEventListener('click', () => showOnPhone(true));
  byId('view-schedule').addEventListener('click', () => showOnPhone(false));
  byId('schedule-errors').addEventListener('click', onFirstErrorClick);
  byId('toggle-text').addEventListener('click', toggleText);
  byId('errors').addEventListener('click', onErrorClick);
  byId('preview').addEventListener('click', (event) => setPreviewing(true, event));
  byId('edit').addEventListener('click', (event) => setPreviewing(false, event));
}
