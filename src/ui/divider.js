import { readTextWidth, writeTextWidth } from '../storage/saved.js';
import { byId } from './dom.js';

const FINE_PIXELS = 10;
const COARSE_PIXELS = 50;

let drag = null;

function currentWidth() {
  return byId('writing').offsetWidth;
}

// The stylesheet sets these, as the widest depends on the window.
function widthLimits() {
  const { maxWidth, minWidth } = getComputedStyle(byId('writing'));
  return { max: parseFloat(maxWidth), min: parseFloat(minWidth) };
}

function describeWidth() {
  const { max, min } = widthLimits();
  const divider = byId('divider');
  divider.setAttribute('aria-valuemin', Math.round(min));
  divider.setAttribute('aria-valuemax', Math.round(max));
  divider.setAttribute('aria-valuenow', currentWidth());
}

function setWidth(wanted) {
  const { max, min } = widthLimits();
  const width = Math.round(Math.max(min, Math.min(max, wanted)));
  byId('edit-view').style.setProperty('--writing-width', `${width}px`);
  describeWidth();
}

function changeWidth(wanted) {
  setWidth(wanted);
  writeTextWidth(currentWidth());
}

function resetWidth() {
  byId('edit-view').style.removeProperty('--writing-width');
  describeWidth();
  writeTextWidth(currentWidth());
}

function onPointerDown(event) {
  if (event.button !== 0) return;
  // Otherwise dragging would select the text it passes over.
  event.preventDefault();
  byId('divider').setPointerCapture(event.pointerId);
  drag = { grabOffset: event.clientX - currentWidth(), hasMoved: false };
}

function onPointerMove(event) {
  if (!drag) return;
  drag.hasMoved = true;
  setWidth(event.clientX - drag.grabOffset);
}

function onRelease() {
  // A small window can be squeezing the text, and a click shouldn't save that.
  if (drag?.hasMoved) writeTextWidth(currentWidth());
  drag = null;
}

function widthFor({ key, shiftKey }) {
  const increment = shiftKey ? COARSE_PIXELS : FINE_PIXELS;
  switch (key) {
    case 'ArrowLeft':
      return currentWidth() - increment;
    case 'ArrowRight':
      return currentWidth() + increment;
    case 'Home':
      return widthLimits().min;
    case 'End':
      return widthLimits().max;
    default:
      return null;
  }
}

function onKeyDown(event) {
  const width = widthFor(event);
  const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
  if (width === null || hasModifier) return;
  event.preventDefault();
  // The arrow keys would also move any picked steps.
  event.stopPropagation();
  changeWidth(width);
}

export function enableDivider() {
  const divider = byId('divider');
  const saved = readTextWidth();
  // Left as it was saved, so that a small window doesn't shrink it for good.
  if (saved) byId('edit-view').style.setProperty('--writing-width', `${saved}px`);
  describeWidth();
  divider.addEventListener('pointerdown', onPointerDown);
  divider.addEventListener('pointermove', onPointerMove);
  divider.addEventListener('lostpointercapture', onRelease);
  divider.addEventListener('dblclick', resetWidth);
  divider.addEventListener('keydown', onKeyDown);
  divider.addEventListener('focus', describeWidth);
}
