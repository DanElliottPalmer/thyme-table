import { moveSelected, removeSelected, resizeSelected } from './actions.js';
import { byId } from './dom.js';
import { COARSE_MINUTES, FINE_MINUTES, cancelDrag } from './drag.js';
import { redo, undo } from './history.js';
import { openMenu } from './menu.js';
import { clearSelection, hasSelection, pickAll, state } from './state.js';
import { isPreviewing, toggleText } from './views.js';

function undoOrRedo(event) {
  if (state.drag) return;
  if (event.shiftKey) redo();
  else undo();
}

function moveOrResize(event, direction) {
  const increment = event.shiftKey ? COARSE_MINUTES : FINE_MINUTES;
  if (event.altKey) resizeSelected(direction, increment);
  else moveSelected(direction, increment);
}

function shortcutFor(key, event) {
  const isTyping = event.target === byId('plan-text');
  if (key === '\\') return toggleText;
  if (key === 'z') return () => undoOrRedo(event);
  if (key === 'a' && !state.drag && !isTyping) return pickAll;
  return null;
}

function timelineCommandFor(key, event) {
  const { dish, id } = event.target.dataset ?? {};
  switch (key) {
    case 'f10': {
      // Macs have no menu key, so Shift+F10 has to work everywhere.
      const canOpenMenu = event.shiftKey && (id || dish);
      return canOpenMenu ? () => openMenu(event.target) : null;
    }
    case 'escape':
      return clearSelection;
    case 'delete':
    case 'backspace':
      return hasSelection() ? removeSelected : null;
    case 'arrowleft':
      return state.selectedSteps.size ? () => moveOrResize(event, -1) : null;
    case 'arrowright':
      return state.selectedSteps.size ? () => moveOrResize(event, 1) : null;
    default:
      return null;
  }
}

function commandFor(event) {
  const key = event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey) return shortcutFor(key, event);
  if (state.drag) return key === 'escape' ? cancelDrag : null;
  // Text boxes and lists of choices need these keys for themselves.
  if (event.target.matches?.('textarea, select')) return null;
  return timelineCommandFor(key, event);
}

function onKeyDown(event) {
  if (isPreviewing()) return;
  const command = commandFor(event);
  if (!command) return;
  event.preventDefault();
  command();
}

export function enableKeyboard() {
  window.addEventListener('keydown', onKeyDown);
}
