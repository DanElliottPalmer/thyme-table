import { createElement } from './dom.js';
import { save } from './saving.js';
import { state } from './state.js';

export function createTick(key) {
  const box = createElement('input', 'tick');
  box.type = 'checkbox';
  box.checked = state.ticks.has(key);
  box.dataset.tick = key;
  return box;
}

// The same step can have a box in several places.
function syncBoxes() {
  for (const box of document.querySelectorAll('[data-tick]')) box.checked = state.ticks.has(box.dataset.tick);
}

function onTick({ target }) {
  const { tick } = target.dataset;
  if (!tick) return;
  if (target.checked) state.ticks.add(tick);
  else state.ticks.delete(tick);
  save();
  syncBoxes();
}

export function clearTicks() {
  state.ticks.clear();
  save();
  syncBoxes();
}

export function enableTicks() {
  document.addEventListener('change', onTick);
}
