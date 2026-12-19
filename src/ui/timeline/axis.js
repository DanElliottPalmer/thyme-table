// The hours along the top, and the lines that run down the whole plan.
import { clock, t } from '../../i18n/index.js';
import { el } from '../dom.js';
import { measure } from './labels.js';

const HOURS_HEIGHT = 28;
const FLAG_HEIGHT = 20;

export function drawAxis(plan, { span, x, chart, guide, dragTime, now }) {
  const axis = el('div', 'timeline__axis');
  const hours = el('div', 'timeline__hours');
  const grid = el('div', 'timeline__grid');
  axis.append(el('div', 'timeline__corner'), hours);

  const line = (kind, mins) => {
    const node = el('i', `timeline__line timeline__line--${kind}`);
    node.style.left = `${x(mins)}px`;
    grid.append(node);
  };
  const label = (className, mins, text) => {
    const node = el('span', className, text);
    node.setAttribute('aria-hidden', 'true');
    node.style.left = `${x(mins)}px`;
    hours.append(node);
  };

  for (let mins = Math.ceil(span.from / 60) * 60; mins <= span.to; mins += 60) {
    line('hour', mins);
    if (mins < span.to) label('timeline__hour', mins, clock(mins));
  }

  // Labels for nearby times go on separate levels above the hours.
  const flags = [
    ...plan.moments.map(({ name, time }) => ({ name, time, kind: 'moment' })),
    { name: plan.serveName, time: plan.serveAt, kind: 'serve' },
  ].sort((a, b) => a.time - b.time);
  const levels = [];
  for (const { name, time, kind } of flags) {
    const text = t('timeline.mark', { name, time: clock(time) });
    const half = measure(text) / 2 + 8;
    const centre = Math.max(half, Math.min(chart - half, x(time)));
    let level = levels.findIndex((edge) => edge <= centre - half);
    if (level < 0) level = levels.length;
    levels[level] = centre + half;
    line(kind, time);
    const flag = el('span', `timeline__flag timeline__flag--${kind}`, text);
    flag.style.cssText = `left:${centre}px;bottom:${HOURS_HEIGHT - 2 + level * FLAG_HEIGHT}px`;
    hours.append(flag);
  }

  if (guide !== null) line('guide', guide);
  if (dragTime !== null) {
    line('drag', dragTime);
    label('timeline__flag timeline__flag--drag', dragTime, clock(dragTime));
  }
  if (now !== null && now >= span.from && now <= span.to) {
    line('now', now);
    label('timeline__flag timeline__flag--now', now, t('timeline.now'));
  }
  return { axis, grid, height: HOURS_HEIGHT + levels.length * FLAG_HEIGHT };
}
