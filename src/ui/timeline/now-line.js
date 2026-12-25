import { createElement } from '../dom.js';
import { describeNow } from '../now.js';
import { toRem } from '../text-size.js';

// Moves the line without redrawing anything else, so that someone's place among
// the tick boxes is never lost.
export function placeNowLine(timeline, { span, toPixels }, now) {
  for (const old of timeline.querySelectorAll('.timeline__line--now, .timeline__flag--now')) old.remove();
  if (now === null || now < span.from || now > span.to) return;

  const line = createElement('i', 'timeline__line timeline__line--now');
  const flag = createElement('span', 'timeline__flag timeline__flag--now', describeNow(now));
  for (const mark of [line, flag]) mark.style.left = toRem(toPixels(now));
  timeline.querySelector('.timeline__grid').append(line);
  timeline.querySelector('.timeline__hours').append(flag);
}
