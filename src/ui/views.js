// Switches between editing and the preview, and shows or hides the plan text.
import { t } from '../i18n/index.js';
import { allActions } from '../plan/query.js';
import { readTextOpen, writeTextOpen } from '../storage/saved.js';
import { $ } from './dom.js';
import { refresh, state } from './state.js';

const EDITING = ['edit-view', 'toggle-text', 'undo', 'redo', 'lock', 'unlock', 'preview'];
const PREVIEWING = ['edit', 'clear-ticks', 'print'];

export const isPreviewing = () => document.body.classList.contains('previewing');

function setPreviewing(previewing, byKeyboard) {
  document.body.classList.toggle('previewing', previewing);
  for (const node of [...EDITING.map($), ...document.querySelectorAll('.divider')]) node.hidden = previewing;
  for (const id of PREVIEWING) $(id).hidden = !previewing;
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

// Shows where a step is written.
export function revealText(id) {
  showText(true);
  const { from, to } = allActions(state.plan).find((a) => a.id === id);
  $('plan-text').focus();
  $('plan-text').setSelectionRange(from, to);
}

export function enableViews() {
  showText(readTextOpen());
  $('toggle-text').addEventListener('click', toggleText);
  // A click made with the keyboard has no click count.
  $('preview').addEventListener('click', (event) => setPreviewing(true, event.detail === 0));
  $('edit').addEventListener('click', (event) => setPreviewing(false, event.detail === 0));
}
