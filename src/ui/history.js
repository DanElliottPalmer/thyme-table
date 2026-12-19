// Every change to the plan goes through here, so it can be undone and saved.
import { t } from '../i18n/index.js';
import { announce } from './dom.js';
import { save } from './saving.js';
import { select, show, state } from './state.js';

const TYPING_PAUSE = 800;

let undoStack = [];
let redoStack = [];
let lastTyped = 0;

export const canUndo = () => undoStack.length > 0;
export const canRedo = () => redoStack.length > 0;

export function clearHistory() {
  undoStack = [];
  redoStack = [];
  lastTyped = 0;
}

export function commit(text, before = state.text) {
  if (text !== before) {
    undoStack.push(before);
    redoStack = [];
    lastTyped = 0;
  }
  show(text);
  save();
}

// A burst of typing is undone in one go.
export function typed(text) {
  const now = Date.now();
  if (now - lastTyped > TYPING_PAUSE) undoStack.push(state.text);
  lastTyped = now;
  redoStack = [];
  select([]);
  show(text);
  save();
}

function travel(from, to, message) {
  if (!from.length) return;
  to.push(state.text);
  lastTyped = 0;
  // Steps are known by position, which undoing can change.
  select([]);
  show(from.pop());
  save();
  announce(message);
}

export const undo = () => travel(undoStack, redoStack, t('announce.undone'));
export const redo = () => travel(redoStack, undoStack, t('announce.redone'));
