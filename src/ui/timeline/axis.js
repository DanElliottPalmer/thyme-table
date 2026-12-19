// The hours along the top, and the lines that run down the whole plan.
import { clock, t } from '../../i18n/index.js';
import { el } from '../dom.js';
import { measure } from './labels.js';

const HOURS_HEIGHT = 28;
const FLAG_HEIGHT = 20;

export function drawAxis(plan, { span, x, chart, guide, dragTime, now }) {
  const axis = el('div', 'axis');
  const hours = el('div', 'hours');
  const grid = el('div', 'grid');
  axis.append(el('div', 'corner'), hours);

  const line = (tag, className, mins) => {
    const node = el(tag, className);
    node.style.left = `${x(mins)}px`;
    grid.append(node);
  };
  const label = (className, mins, text) => {
    const node = el('span', className, text);
    node.style.left = `${x(mins)}px`;
    hours.append(node);
  };

  for (let mins = span.from; mins <= span.to; mins += 30) {
    line('i', mins % 60 ? 'half' : 'hour', mins);
    if (mins % 60 === 0 && mins < span.to) label('', mins, clock(mins));
  }

  // Labels for nearby times go on separate levels above the hours.
  const flags = [
    ...plan.moments.map(({ name, time }) => ({ name, time, className: 'moment-line' })),
    { name: plan.serveName, time: plan.serveAt, className: 'serve-line' },
  ].sort((a, b) => a.time - b.time);
  const levels = [];
  for (const { name, time, className } of flags) {
    const text = t('timeline.mark', { name, time: clock(time) });
    const half = measure(text) / 2 + 8;
    const centre = Math.max(half, Math.min(chart - half, x(time)));
    let level = levels.findIndex((edge) => edge <= centre - half);
    if (level < 0) level = levels.length;
    levels[level] = centre + half;
    line('b', className, time);
    const flag = el('span', `flag ${className}`, text);
    flag.style.cssText = `left:${centre}px;bottom:${HOURS_HEIGHT - 2 + level * FLAG_HEIGHT}px`;
    hours.append(flag);
  }

  if (guide !== null) line('b', 'guide-line', guide);
  if (dragTime !== null) {
    line('b', 'drag-line', dragTime);
    label('flag drag-line', dragTime, clock(dragTime));
  }
  if (now !== null && now >= span.from && now <= span.to) {
    line('b', 'now-line', now);
    label('flag now-line', now, t('timeline.now'));
  }
  return { axis, grid, height: HOURS_HEIGHT + levels.length * FLAG_HEIGHT };
}
