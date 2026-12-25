import { allSteps } from '../plan/queries.js';
import { byId } from './dom.js';
import { state } from './state.js';
import { view } from './views.js';

// Opening the plan text at the right place, whichever view it is opened from.

export function startWriting() {
  view.openText();
  byId('plan-text').focus();
}

function highlight(from, to) {
  view.openText();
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

export function enableErrors() {
  byId('errors').addEventListener('click', onErrorClick);
  byId('schedule-errors').addEventListener('click', () => highlightLine(state.plan.errors[0]));
}
