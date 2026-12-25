import { displayTime, translate } from '../../i18n/index.js';
import { createElement } from '../dom.js';
import { toRem } from '../text-size.js';
import { findLane, measureText } from './labels.js';
import { createLine } from './lines.js';
import { timeMarks } from './marks.js';

const HOURS_HEIGHT = 28;
const FLAG_HEIGHT = 20;
const FLAG_PADDING = 8;
const FLAG_OVERLAP = 2;

function flagsOf(plan) {
  return [
    ...plan.moments.map(({ name, time }) => ({ kind: 'moment', name, time })),
    { kind: 'serve', name: plan.serveName, time: plan.serveAt },
  ].sort((left, right) => left.time - right.time);
}

export function drawAxis(heading, view) {
  const { chartWidth, isShown, pixelsPerMinute, plan, span, toPixels } = view;
  const axis = createElement('div', 'timeline__axis');
  const hours = createElement('div', 'timeline__hours');
  const grid = createElement('div', 'timeline__grid');
  const corner = createElement('div', 'timeline__corner', heading);
  corner.dir = 'auto';
  axis.append(corner, hours);

  function drawTime(kind, time) {
    const label = createElement('span', `timeline__time timeline__time--${kind}`, displayTime(time));
    label.setAttribute('aria-hidden', 'true');
    label.dataset.time = time;
    label.style.left = toRem(toPixels(time));
    hours.append(label);
  }

  function drawFlags(flags) {
    const levelEnds = [];
    for (const { kind, name, time } of flags) {
      const text = translate('timeline.mark', { name, time: displayTime(time) });
      const halfWidth = measureText(text) / 2 + FLAG_PADDING;
      const centre = Math.max(halfWidth, Math.min(chartWidth - halfWidth, toPixels(time)));
      const level = findLane(levelEnds, (end) => end <= centre - halfWidth);
      levelEnds[level] = centre + halfWidth;

      const flag = createElement('span', `timeline__flag timeline__flag--${kind}`, text);
      flag.style.left = toRem(centre);
      flag.style.bottom = toRem(HOURS_HEIGHT - FLAG_OVERLAP + level * FLAG_HEIGHT);
      hours.append(flag);
      grid.append(createLine(kind, time, view));
    }
    return levelEnds.length;
  }

  for (const time of timeMarks(span, pixelsPerMinute)) {
    const kind = time % 60 === 0 ? 'hour' : 'minute';
    grid.append(createLine(kind, time, view));
    if (time < span.to) drawTime(kind, time);
  }
  const levelCount = drawFlags(flagsOf(plan).filter(({ time }) => isShown(time)));
  return { axis, grid, height: HOURS_HEIGHT + levelCount * FLAG_HEIGHT };
}
