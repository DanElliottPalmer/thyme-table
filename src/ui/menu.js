import { translate } from '../i18n/index.js';
import { isFaint } from '../plan/colours.js';
import { canLock, canUnlock, colourSelected, lock, removeSelected, selectedSteps, unlock, useDefaultColour } from './actions.js';
import { byId, createElement, focusDish, focusStep, setFill } from './dom.js';
import { hasSelection, pickDish, pickStep, state } from './state.js';

const EDGE = 8;

let rows = [];
let returnFocus = () => {};

function closeMenu() {
  const menu = byId('menu');
  if (menu.hidden) return;
  const hadFocus = menu.contains(document.activeElement);
  menu.hidden = true;
  if (hadFocus) returnFocus();
}

function createItem(label, command, isEnabled) {
  const item = createElement('button', 'menu__item', label);
  item.type = 'button';
  item.setAttribute('role', 'menuitem');
  item.disabled = !isEnabled;
  item.addEventListener('click', () => {
    closeMenu();
    command();
  });
  return item;
}

function createChoice(label, command, isEnabled, isChecked) {
  const choice = createItem(label, command, isEnabled);
  choice.setAttribute('role', 'menuitemradio');
  choice.setAttribute('aria-checked', String(isChecked));
  return choice;
}

function createSwatch(fill, number, steps) {
  const isChecked = steps.length > 0 && steps.every((step) => step.hasOwnColour && step.colour === number);
  const swatch = createChoice(String(number), () => colourSelected(number), steps.length > 0, isChecked);
  swatch.className = isFaint(fill) ? 'menu__swatch menu__swatch--faint' : 'menu__swatch';
  swatch.title = translate('menu.colour', { number });
  swatch.setAttribute('aria-label', swatch.title);
  setFill(swatch, fill);
  return swatch;
}

function createSwatchGroup(swatches) {
  const group = createElement('div', 'menu__swatches');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', translate('menu.colours'));
  group.append(...swatches);
  return group;
}

function createDivider() {
  return createElement('hr', 'menu__divider');
}

function drawMenu() {
  const steps = selectedSteps();
  const usesDefault = steps.length > 0 && steps.every((step) => !step.hasOwnColour);
  const swatches = state.plan.palette.map((fill, number) => createSwatch(fill, number, steps));
  const defaultItem = createChoice(translate('menu.default'), useDefaultColour, steps.length > 0, usesDefault);
  const lockItem = createItem(translate('toolbar.lock'), lock, canLock());
  const unlockItem = createItem(translate('toolbar.unlock'), unlock, canUnlock());
  const deleteItem = createItem(translate('menu.delete'), removeSelected, hasSelection());

  byId('menu').replaceChildren(createSwatchGroup(swatches), defaultItem, createDivider(), lockItem, unlockItem, createDivider(), deleteItem);
  rows = [swatches, [defaultItem], [lockItem], [unlockItem], [deleteItem]]
    .map((row) => row.filter((item) => !item.disabled))
    .filter((row) => row.length);
}

function keepOnScreen(position, size, screenSize) {
  return Math.max(EDGE, Math.min(position, screenSize - size - EDGE));
}

function placeMenu({ left, top }) {
  const menu = byId('menu');
  menu.style.left = `${keepOnScreen(left, menu.offsetWidth, window.innerWidth)}px`;
  menu.style.top = `${keepOnScreen(top, menu.offsetHeight, window.innerHeight)}px`;
}

function belowFocus() {
  const box = document.activeElement.getBoundingClientRect();
  return { left: box.left + EDGE, top: box.bottom };
}

function pickTarget({ dish, id }) {
  if (id && !state.selectedSteps.has(id)) pickStep(id);
  if (dish && !state.selectedDishes.has(Number(dish))) pickDish(Number(dish));
}

export function openMenu(target, position) {
  const { day, dish, id } = target.dataset;
  pickTarget({ dish, id });
  returnFocus = () => (id ? focusStep(id, day) : focusDish(dish));
  // Picking redraws the chart, so focus the new copy of the target.
  returnFocus();
  const place = position ?? belowFocus();

  drawMenu();
  byId('menu').hidden = false;
  placeMenu(place);
  rows[0][0].focus({ preventScroll: true });
}

function itemAt(list, index) {
  return list[(index + list.length) % list.length];
}

function nextItem(key) {
  const row = rows.findIndex((items) => items.includes(document.activeElement));
  if (row < 0) return null;
  const column = rows[row].indexOf(document.activeElement);
  switch (key) {
    case 'ArrowDown':
      return itemAt(rows, row + 1)[0];
    case 'ArrowUp':
      return itemAt(rows, row - 1)[0];
    case 'ArrowRight':
      return itemAt(rows[row], column + 1);
    case 'ArrowLeft':
      return itemAt(rows[row], column - 1);
    default:
      return null;
  }
}

function onKeyDown(event) {
  // Keep Delete, Escape and the arrows from reaching the timeline.
  event.stopPropagation();
  const isClosing = event.key === 'Escape' || event.key === 'Tab';
  const item = nextItem(event.key);
  if (isClosing || item) event.preventDefault();
  if (isClosing) closeMenu();
  else item?.focus();
}

function onContextMenu(event) {
  const target = event.target.closest('[data-id], [data-dish]');
  if (!target || state.drag) return;
  event.preventDefault();
  // The menu key sends this event too, but with no position worth using.
  const usedPointer = event.button === 2 || event.ctrlKey;
  openMenu(target, usedPointer ? { left: event.clientX, top: event.clientY } : undefined);
}

function onPressOutside(event) {
  if (!byId('menu').contains(event.target)) closeMenu();
}

export function enableMenu() {
  byId('stage').addEventListener('contextmenu', onContextMenu);
  byId('stage').addEventListener('scroll', closeMenu);
  byId('menu').addEventListener('keydown', onKeyDown);
  byId('menu').addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('pointerdown', onPressOutside, { capture: true });
  window.addEventListener('blur', closeMenu);
  window.addEventListener('resize', closeMenu);
}
