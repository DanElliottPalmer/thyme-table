import { dayOf } from '../../plan/days.js';
import { createElement } from '../dom.js';
import { describeNow } from '../now.js';
import { toRem } from '../text-size.js';
import { measureText } from './labels.js';

const FLAG_ROOM = 28;
const LABEL_ROOM = 8;

function createFlag(now, left, modifier = null) {
  const classes = ['timeline__flag', 'timeline__flag--now'];
  if (modifier) classes.push(`timeline__flag--${modifier}`);
  const flag = createElement('span', classes.join(' '), describeNow(now));
  flag.style.left = toRem(left);
  return flag;
}

function drawLine(timeline, { toPixels }, now) {
  const line = createElement('i', 'timeline__line timeline__line--now');
  line.style.left = toRem(toPixels(now));
  timeline.querySelector('.timeline__grid').append(line);
}

// After the last time if the page has room there. Otherwise it goes over the
// last times, which are hidden rather than cut in half.
function createLaterFlag(labels, { chartWidth, span, toPixels }, now) {
  const left = Math.min(toPixels(span.to), chartWidth - measureText(describeNow(now)) - FLAG_ROOM);
  for (const label of labels) {
    const end = toPixels(Number(label.dataset.time)) + measureText(label.textContent) + LABEL_ROOM;
    label.classList.toggle('timeline__time--covered', end > left);
  }
  return createFlag(now, left, 'later');
}

// Moves the line without redrawing anything else, so that someone's place among
// the tick boxes is never lost. Earlier or later in the day than the timeline
// goes, the flag waits at that end with no line.
export function placeNowLine(timeline, view, now) {
  const { day, span, toPixels } = view;
  const hours = timeline.querySelector('.timeline__hours');
  const labels = hours.querySelectorAll('.timeline__time');
  for (const old of timeline.querySelectorAll('.timeline__line--now, .timeline__flag--now')) old.remove();
  for (const label of labels) label.classList.remove('timeline__time--covered');
  if (now === null || dayOf(now) !== day) return;

  if (now < span.from) {
    hours.append(createFlag(now, toPixels(span.from), 'earlier'));
  } else if (now > span.to) {
    hours.append(createLaterFlag(labels, view, now));
  } else {
    drawLine(timeline, view, now);
    hours.append(createFlag(now, toPixels(now)));
  }
}
