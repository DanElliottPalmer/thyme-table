import { displayTime, translate } from '../../i18n/index.js';
import { createElement } from '../dom.js';
import { findLane, measureText } from './labels.js';

const HOURS_HEIGHT = 28;
const FLAG_HEIGHT = 20;
const FLAG_PADDING = 8;
const FLAG_OVERLAP = 2;

function wholeHours(span) {
  const hours = [];
  for (let time = Math.ceil(span.from / 60) * 60; time <= span.to; time += 60) hours.push(time);
  return hours;
}

function flagsOf(plan) {
  return [
    ...plan.moments.map(({ name, time }) => ({ name, time, kind: 'moment' })),
    { name: plan.serveName, time: plan.serveAt, kind: 'serve' },
  ].sort((left, right) => left.time - right.time);
}

export function drawAxis(plan, { heading, span, toPixels, chartWidth, guide, dragTime }) {
  const axis = createElement('div', 'timeline__axis');
  const hours = createElement('div', 'timeline__hours');
  const grid = createElement('div', 'timeline__grid');
  const corner = createElement('div', 'timeline__corner', heading);
  corner.dir = 'auto';
  axis.append(corner, hours);

  function isShown(time) {
    return time >= span.from && time <= span.to;
  }

  function drawLine(kind, time) {
    const line = createElement('i', `timeline__line timeline__line--${kind}`);
    line.style.left = `${toPixels(time)}px`;
    grid.append(line);
  }

  function drawLabel(className, time, text) {
    const label = createElement('span', className, text);
    label.setAttribute('aria-hidden', 'true');
    label.style.left = `${toPixels(time)}px`;
    hours.append(label);
  }

  function drawFlags(flags) {
    const levelEnds = [];
    for (const { name, time, kind } of flags) {
      const text = translate('timeline.mark', { name, time: displayTime(time) });
      const halfWidth = measureText(text) / 2 + FLAG_PADDING;
      const centre = Math.max(halfWidth, Math.min(chartWidth - halfWidth, toPixels(time)));
      const level = findLane(levelEnds, (end) => end <= centre - halfWidth);
      levelEnds[level] = centre + halfWidth;

      const flag = createElement('span', `timeline__flag timeline__flag--${kind}`, text);
      flag.style.left = `${centre}px`;
      flag.style.bottom = `${HOURS_HEIGHT - FLAG_OVERLAP + level * FLAG_HEIGHT}px`;
      hours.append(flag);
      drawLine(kind, time);
    }
    return levelEnds.length;
  }

  for (const time of wholeHours(span)) {
    drawLine('hour', time);
    if (time < span.to) drawLabel('timeline__hour', time, displayTime(time));
  }
  const levelCount = drawFlags(flagsOf(plan).filter(({ time }) => isShown(time)));

  if (guide !== null && isShown(guide)) drawLine('guide', guide);
  if (dragTime !== null && isShown(dragTime)) {
    drawLine('drag', dragTime);
    drawLabel('timeline__flag timeline__flag--drag', dragTime, displayTime(dragTime));
  }
  return { axis, grid, height: HOURS_HEIGHT + levelCount * FLAG_HEIGHT };
}
