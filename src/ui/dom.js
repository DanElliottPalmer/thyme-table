import { textOn } from '../plan/colours.js';

export const $ = (id) => document.getElementById(id);

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Gives an element a plan colour, with text that can be read on it.
export function setFill(node, fill) {
  node.style.setProperty('--fill', fill);
  node.style.setProperty('--text', textOn(fill));
}

// Tells screen readers about a change they can't otherwise notice.
export function announce(message) {
  // The same words twice running would not be read again.
  $('announcer').textContent = '';
  requestAnimationFrame(() => { $('announcer').textContent = message; });
}

function focusIn(selector) {
  $('chart').querySelector(selector)?.focus({ preventScroll: true });
}

export const focusStep = (id) => focusIn(`[data-id="${id}"]`);
export const focusDish = (index) => focusIn(`[data-dish="${index}"]`);
