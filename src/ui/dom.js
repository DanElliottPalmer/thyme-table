import { textOn } from '../plan/colours.js';

export function byId(id) {
  return document.getElementById(id);
}

export function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

export function setFill(element, fill) {
  element.style.setProperty('--fill', fill);
  element.style.setProperty('--text', textOn(fill));
}

export function announce(message) {
  // Screen readers skip a message that is the same as the last one.
  byId('announcer').textContent = '';
  requestAnimationFrame(() => {
    byId('announcer').textContent = message;
  });
}

function focusInChart(selector) {
  byId('chart').querySelector(selector)?.focus({ preventScroll: true });
}

// An overnight step is on two days, so it takes both to find the right one.
export function focusStep(id, day) {
  const isOnDay = byId('chart').querySelector(`[data-id="${id}"][data-day="${day}"]`) !== null;
  focusInChart(isOnDay ? `[data-id="${id}"][data-day="${day}"]` : `[data-id="${id}"]`);
}

export function focusDish(index) {
  focusInChart(`[data-dish="${index}"]`);
}
