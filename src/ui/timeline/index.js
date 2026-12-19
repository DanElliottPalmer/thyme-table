import { rowsOnDay } from '../../plan/queries.js';
import { createElement } from '../dom.js';
import { drawAxis } from './axis.js';
import { drawRow } from './row.js';

const DEFAULTS = {
  isSheet: false,
  heading: '',
  selectedSteps: new Set(),
  selectedDishes: new Set(),
  lockedSteps: new Set(),
  ticks: new Set(),
  guide: null,
  dragTime: null,
};

export function drawTimeline(plan, day, options) {
  const { width, nameWidth, span, minutesAcross } = options;
  const chartWidth = width - nameWidth;
  const pixelsPerMinute = chartWidth / minutesAcross;

  function toPixels(time) {
    return (time - span.from) * pixelsPerMinute;
  }

  const view = { ...DEFAULTS, ...options, day, palette: plan.palette, chartWidth, pixelsPerMinute, toPixels };
  const { axis, grid, height } = drawAxis(plan, view);
  const timeline = createElement('div', view.isSheet ? 'timeline timeline--sheet' : 'timeline');
  timeline.style.width = `${width}px`;
  timeline.style.setProperty('--name-width', `${nameWidth}px`);
  timeline.style.setProperty('--axis-height', `${height}px`);
  timeline.dataset.scale = pixelsPerMinute;
  timeline.append(axis, grid, ...rowsOnDay(plan, day).map((row) => drawRow(row, view)));
  if (view.heading) {
    timeline.setAttribute('role', 'group');
    timeline.setAttribute('aria-label', view.heading);
  }
  return timeline;
}
