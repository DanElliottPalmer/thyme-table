import { createElement } from '../dom.js';
import { toRem } from '../text-size.js';

export function createLine(kind, time, { toPixels }) {
  const line = createElement('i', `timeline__line timeline__line--${kind}`);
  line.style.left = toRem(toPixels(time));
  return line;
}

export function drawLine(timeline, view, kind, time) {
  timeline.querySelector('.timeline__grid').append(createLine(kind, time, view));
}
