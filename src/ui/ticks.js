import { readTicks, writeTicks } from '../storage/saved.js';
import { createElement } from './dom.js';

export const ticks = readTicks();

export function createTick(key) {
  const box = createElement('input', 'tick');
  box.type = 'checkbox';
  box.checked = ticks.has(key);
  box.dataset.tick = key;
  return box;
}

// The same step can have a box in several places.
function syncBoxes() {
  for (const box of document.querySelectorAll('[data-tick]')) box.checked = ticks.has(box.dataset.tick);
}

function onTick({ target }) {
  const { tick } = target.dataset;
  if (!tick) return;
  if (target.checked) ticks.add(tick);
  else ticks.delete(tick);
  writeTicks(ticks);
  syncBoxes();
}

export function clearTicks() {
  ticks.clear();
  writeTicks(ticks);
  syncBoxes();
}

export function enableTicks() {
  document.addEventListener('change', onTick);
}
