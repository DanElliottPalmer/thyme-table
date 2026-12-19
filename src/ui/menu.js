// The right-click menu: colour, lock or delete whatever is picked.
import { t } from '../i18n/index.js';
import { isFaint } from '../plan/colours.js';
import { canLock, canUnlock, colour, lock, pickedSteps, removeSelected, unlock } from './actions.js';
import { $, el, focusDish, focusStep, setFill } from './dom.js';
import { hasSelection, pickDish, pickStep, state } from './state.js';

const EDGE = 8;

// Buttons as laid out, for moving between them with the arrow keys.
let rows = [];
let returnFocus = () => {};

const isOpen = () => !$('menu').hidden;

function close() {
  if (!isOpen()) return;
  const hadFocus = $('menu').contains(document.activeElement);
  $('menu').hidden = true;
  if (hadFocus) returnFocus();
}

function button(label, command, enabled = true) {
  const node = el('button', 'menu__item', label);
  node.type = 'button';
  node.setAttribute('role', 'menuitem');
  node.disabled = !enabled;
  node.addEventListener('click', () => {
    close();
    command();
  });
  return node;
}

function choice(label, command, enabled, checked) {
  const node = button(label, command, enabled);
  node.setAttribute('role', 'menuitemradio');
  node.setAttribute('aria-checked', String(checked));
  return node;
}

function swatch(fill, number, steps) {
  const checked = steps.length > 0 && steps.every((a) => a.hasOwnColour && a.colour === number);
  const node = choice(String(number), () => colour(number), steps.length > 0, checked);
  node.className = isFaint(fill) ? 'menu__swatch menu__swatch--faint' : 'menu__swatch';
  setFill(node, fill);
  node.title = t('menu.colour', { number });
  node.setAttribute('aria-label', node.title);
  return node;
}

function build() {
  const steps = pickedSteps();
  const swatches = state.plan.palette.map((fill, i) => swatch(fill, i, steps));
  const usesDefault = steps.length > 0 && steps.every((a) => !a.hasOwnColour);
  const preset = choice(t('menu.default'), () => colour(null), steps.length > 0, usesDefault);
  const locking = [button(t('toolbar.lock'), lock, canLock()), button(t('toolbar.unlock'), unlock, canUnlock())];
  const remove = button(t('menu.delete'), removeSelected, hasSelection());

  const colours = el('div', 'menu__swatches');
  colours.setAttribute('role', 'group');
  colours.setAttribute('aria-label', t('menu.colours'));
  colours.append(...swatches);
  $('menu').replaceChildren(colours, preset, el('hr', 'menu__divider'), ...locking, el('hr', 'menu__divider'), remove);
  rows = [swatches, [preset], ...locking.map((node) => [node]), [remove]]
    .map((row) => row.filter((node) => !node.disabled))
    .filter((row) => row.length);
}

// Opens for a step or a dish's name, at the pointer or just below it.
export function openMenu(target, point) {
  const { id, dish } = target.dataset;
  if (id) {
    if (!state.selected.has(id)) pickStep(id);
  } else if (!state.picked.has(Number(dish))) pickDish(Number(dish));
  returnFocus = () => (id ? focusStep(id) : focusDish(dish));

  // Picking redraws the chart, so find the place on the new one.
  returnFocus();
  const box = document.activeElement.getBoundingClientRect();
  const { x, y } = point ?? { x: box.left + EDGE, y: box.bottom };
  const menu = $('menu');
  build();
  menu.hidden = false;
  menu.style.left = `${Math.max(EDGE, Math.min(x, window.innerWidth - menu.offsetWidth - EDGE))}px`;
  menu.style.top = `${Math.max(EDGE, Math.min(y, window.innerHeight - menu.offsetHeight - EDGE))}px`;
  rows[0][0].focus({ preventScroll: true });
}

function onKey(event) {
  const { key } = event;
  // Keep Delete, Escape and the arrows from reaching the timeline.
  event.stopPropagation();
  if (key === 'Escape' || key === 'Tab') {
    event.preventDefault();
    close();
    return;
  }
  const row = rows.findIndex((nodes) => nodes.includes(document.activeElement));
  if (row < 0) return;
  const wrap = (list, i) => list[(i + list.length) % list.length];
  const column = rows[row].indexOf(document.activeElement);
  const next = {
    ArrowDown: () => wrap(rows, row + 1)[0],
    ArrowUp: () => wrap(rows, row - 1)[0],
    ArrowRight: () => wrap(rows[row], column + 1),
    ArrowLeft: () => wrap(rows[row], column - 1),
  }[key];
  if (!next) return;
  event.preventDefault();
  next().focus();
}

export function enableMenu() {
  $('stage').addEventListener('contextmenu', (event) => {
    const target = event.target.closest('[data-id], [data-dish]');
    if (!target || state.drag) return;
    event.preventDefault();
    // The menu key reports no pointer position worth using.
    openMenu(target, event.button === 2 || event.ctrlKey ? { x: event.clientX, y: event.clientY } : undefined);
  });
  $('menu').addEventListener('keydown', onKey);
  $('menu').addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('pointerdown', (event) => { if (!$('menu').contains(event.target)) close(); }, true);
  for (const type of ['blur', 'resize']) window.addEventListener(type, close);
  $('stage').addEventListener('scroll', close);
}
