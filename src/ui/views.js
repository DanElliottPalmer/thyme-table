import { translate } from '../i18n/index.js';
import { allSteps } from '../plan/queries.js';
import { readTextOpen, writeTextOpen } from '../storage/saved.js';
import { byId } from './dom.js';
import { refresh, state } from './state.js';

const EDITING_ONLY = ['edit-view', 'toggle-text', 'edit-tools'];

export function isPreviewing() {
  return document.body.classList.contains('app--previewing');
}

function setPreviewing(previewing, event) {
  document.body.classList.toggle('app--previewing', previewing);
  for (const id of EDITING_ONLY) byId(id).hidden = previewing;
  byId('sheet-tools').hidden = !previewing;
  refresh();
  // A click made with the keyboard has no click count. The button just used is
  // now hidden, so keyboard users need a new focus.
  const usedKeyboard = event.detail === 0;
  if (usedKeyboard) byId(previewing ? 'edit' : 'preview').focus();
  window.scrollTo(0, 0);
}

export function drawTextToggle() {
  const isOpen = !byId('writing').hidden;
  const button = byId('toggle-text');
  const label = translate(isOpen ? 'toolbar.text.hide' : 'toolbar.text.show');
  const keys = /Mac/.test(navigator.platform) ? '⌘\\' : 'Ctrl+\\';
  button.setAttribute('aria-expanded', String(isOpen));
  button.setAttribute('aria-label', label);
  button.title = translate('toolbar.shortcut', { label, keys });
}

function showText(isOpen) {
  byId('writing').hidden = !isOpen;
  drawTextToggle();
  writeTextOpen(isOpen);
}

export function toggleText() {
  showText(byId('writing').hidden);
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

export function highlightStep(id) {
  const { range } = allSteps(state.plan).find((step) => step.id === id).node;
  showText(true);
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

export function enableViews() {
  showText(readTextOpen());
  byId('toggle-text').addEventListener('click', toggleText);
  byId('errors').addEventListener('click', onErrorClick);
  byId('preview').addEventListener('click', (event) => setPreviewing(true, event));
  byId('edit').addEventListener('click', (event) => setPreviewing(false, event));
}
