import { nudge, removeSelected } from './actions.js';
import { $ } from './dom.js';
import { COARSE, FINE, cancelDrag } from './drag.js';
import { redo, undo } from './history.js';
import { openMenu } from './menu.js';
import { clearSelection, hasSelection, pickAll, pickDish, pickStep, state } from './state.js';
import { isPreviewing, toggleText } from './views.js';

// What a key does, or undefined to leave it to the browser.
function commandFor(event) {
  const key = event.key.toLowerCase();
  const { id, dish } = event.target.dataset ?? {};
  const shift = event.shiftKey;

  if (event.metaKey || event.ctrlKey) {
    if (key === '\\') return toggleText;
    if (key === 'z') return () => { if (!state.drag) (shift ? redo : undo)(); };
    if (key === 'a' && !state.drag && event.target !== $('plan-text')) return pickAll;
    return undefined;
  }
  if (state.drag) return key === 'escape' ? cancelDrag : undefined;
  if (event.target === $('plan-text')) return undefined;

  switch (key) {
    // Macs have no menu key, so make sure this works everywhere.
    case 'f10': return shift && (id || dish) ? () => openMenu(event.target) : undefined;
    case 'escape': return clearSelection;
    case 'delete':
    case 'backspace': return hasSelection() ? removeSelected : undefined;
    case 'enter':
    case ' ':
      if (id) return () => pickStep(id, shift);
      if (dish) return () => pickDish(Number(dish), shift);
      return undefined;
    case 'arrowleft':
    case 'arrowright':
      if (!state.selected.size) return undefined;
      return () => nudge(key === 'arrowleft' ? -1 : 1, shift ? COARSE : FINE);
    default: return undefined;
  }
}

export function enableKeyboard() {
  window.addEventListener('keydown', (event) => {
    const command = isPreviewing() ? undefined : commandFor(event);
    if (!command) return;
    event.preventDefault();
    command();
  });
}
