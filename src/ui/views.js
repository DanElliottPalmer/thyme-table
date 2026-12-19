// Switches between editing and the preview, and shows or hides the plan text.
import { t } from '../i18n/index.js';
import { allSteps } from '../plan/queries.js';
import { readTextOpen, writeTextOpen } from '../storage/saved.js';
import { $ } from './dom.js';
import { refresh, state } from './state.js';

const EDITING = ['edit-view', 'toggle-text', 'edit-tools'];

export const isPreviewing = () => document.body.classList.contains('app--previewing');

function setPreviewing(previewing, byKeyboard) {
  document.body.classList.toggle('app--previewing', previewing);
  for (const id of EDITING) $(id).hidden = previewing;
  $('sheet-tools').hidden = !previewing;
  refresh();
  // The button just used is now hidden, so keyboard users need a new focus.
  if (byKeyboard) $(previewing ? 'edit' : 'preview').focus();
  window.scrollTo(0, 0);
}

function showText(open) {
  const label = t(open ? 'toolbar.text.hide' : 'toolbar.text.show');
  const keys = /Mac/.test(navigator.platform) ? '⌘\\' : 'Ctrl+\\';
  const button = $('toggle-text');
  $('writing').hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  button.setAttribute('aria-label', label);
  button.title = t('toolbar.shortcut', { label, keys });
  writeTextOpen(open);
}

export const toggleText = () => showText($('writing').hidden);

function selectText(from, to) {
  const editor = $('plan-text');
  editor.focus();
  // Browsers scroll to the cursor but not always to a selection.
  editor.setSelectionRange(from, from);
  editor.blur();
  editor.focus();
  editor.setSelectionRange(from, to);
}

// Shows where a step is written.
export function revealText(id) {
  showText(true);
  const { range } = allSteps(state.plan).find((step) => step.id === id).node;
  selectText(range.from, range.to);
}

// Selects the whole line, so it is easy to spot.
function revealError({ range }) {
  const from = state.text.lastIndexOf('\n', range.from - 1) + 1;
  const end = state.text.indexOf('\n', range.to);
  selectText(from, end < 0 ? state.text.length : end);
}

export function enableViews() {
  showText(readTextOpen());
  $('toggle-text').addEventListener('click', toggleText);
  $('errors').addEventListener('click', (event) => {
    const item = event.target.closest('li');
    if (item) revealError(state.plan.errors[[...$('errors').children].indexOf(item)]);
  });
  // A click made with the keyboard has no click count.
  $('preview').addEventListener('click', (event) => setPreviewing(true, event.detail === 0));
  $('edit').addEventListener('click', (event) => setPreviewing(false, event.detail === 0));
}
