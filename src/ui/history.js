import { translate } from '../i18n/index.js';
import { announce } from './dom.js';
import { save } from './saving.js';
import { select, show, state } from './state.js';

const TYPING_PAUSE = 800;

let undoStack = [];
let redoStack = [];
let lastTypedAt = 0;

export function canUndo() {
  return undoStack.length > 0;
}

export function canRedo() {
  return redoStack.length > 0;
}

export function clearHistory() {
  undoStack = [];
  redoStack = [];
  lastTypedAt = 0;
}

export function commit(text, previousText = state.text) {
  if (text !== previousText) {
    undoStack.push(previousText);
    redoStack = [];
    lastTypedAt = 0;
  }
  show(text);
  save();
}

export function commitTyping(text) {
  const now = Date.now();
  // A burst of typing is undone in one go.
  if (now - lastTypedAt > TYPING_PAUSE) undoStack.push(state.text);
  lastTypedAt = now;
  redoStack = [];
  select([]);
  show(text);
  save();
}

function travel(from, to, message) {
  if (!from.length) return;
  to.push(state.text);
  lastTypedAt = 0;
  // Steps are known by position, which undoing can change.
  select([]);
  show(from.pop());
  save();
  announce(message);
}

export function undo() {
  travel(undoStack, redoStack, translate('announce.undone'));
}

export function redo() {
  travel(redoStack, undoStack, translate('announce.redone'));
}
