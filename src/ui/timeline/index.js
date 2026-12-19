import { rowsOnDay } from '../../plan/queries.js';
import { createElement } from '../dom.js';
import { drawAxis } from './axis.js';
import { drawRow } from './row.js';

const DEFAULTS = {
  dragTime: null,
  guide: null,
  heading: '',
  isSheet: false,
  lockedSteps: new Set(),
  selectedDishes: new Set(),
  selectedSteps: new Set(),
  ticks: new Set(),
};

export function drawTimeline(plan, day, options) {
  const { minutesAcross, nameWidth, span, width } = options;
  const chartWidth = width - nameWidth;
  const pixelsPerMinute = chartWidth / minutesAcross;

  function toPixels(time) {
    return (time - span.from) * pixelsPerMinute;
  }

  const view = { ...DEFAULTS, ...options, chartWidth, day, palette: plan.palette, pixelsPerMinute, toPixels };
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
