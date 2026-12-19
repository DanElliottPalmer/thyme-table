import { displayTime, translate } from '../i18n/index.js';
import { minutesNow } from './clock.js';
import { createElement } from './dom.js';

function describeNow(now) {
  return translate('timeline.mark', { name: translate('timeline.now'), time: displayTime(now) });
}

// These move the line without redrawing anything else, so that someone's place
// in the list or among the tick boxes is never lost.

export function drawNowInList(list) {
  const now = minutesNow();
  list.querySelector('.now')?.remove();
  const next = [...list.children].find((item) => Number(item.dataset.time) > now);
  list.insertBefore(createElement('li', 'now', describeNow(now)), next ?? null);
}

export function drawNowOnTimeline(timeline, span) {
  const now = minutesNow();
  for (const old of timeline.querySelectorAll('.timeline__line--now, .timeline__flag--now')) old.remove();
  if (now < span.from || now > span.to) return;

  const line = createElement('i', 'timeline__line timeline__line--now');
  const flag = createElement('span', 'timeline__flag timeline__flag--now', describeNow(now));
  for (const mark of [line, flag]) mark.style.left = `${(now - span.from) * timeline.dataset.scale}px`;
  timeline.querySelector('.timeline__grid').append(line);
  timeline.querySelector('.timeline__hours').append(flag);
}
