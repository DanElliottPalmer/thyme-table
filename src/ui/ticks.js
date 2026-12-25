import { translate } from '../i18n/index.js';
import { createElement } from './dom.js';
import { saveTicks } from './saving.js';
import { state } from './state.js';

export function createTick(key, name) {
  const box = createElement('input', 'tick');
  box.type = 'checkbox';
  box.checked = state.ticks.has(key);
  box.dataset.tick = key;
  box.setAttribute('aria-label', translate('timeline.tick', { name }));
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
  saveTicks();
  syncBoxes();
}

export function clearTicks() {
  state.ticks.clear();
  saveTicks();
  syncBoxes();
}

export function enableTicks() {
  document.addEventListener('change', onTick);
}
