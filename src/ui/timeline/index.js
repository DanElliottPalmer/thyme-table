import { createElement } from '../dom.js';
import { drawAxis } from './axis.js';
import { drawRow } from './row.js';

const DEFAULTS = {
  isSheet: false,
  selectedSteps: new Set(),
  selectedDishes: new Set(),
  lockedSteps: new Set(),
  ticks: new Set(),
  guide: null,
  dragTime: null,
  now: null,
};

export function drawTimeline(container, plan, options) {
  const { width, nameWidth, span } = options;
  const chartWidth = width - nameWidth;
  const pixelsPerMinute = chartWidth / (span.to - span.from);

  function toPixels(time) {
    return (time - span.from) * pixelsPerMinute;
  }

  const view = { ...DEFAULTS, ...options, palette: plan.palette, chartWidth, pixelsPerMinute, toPixels };
  const { axis, grid, height } = drawAxis(plan, view);
  const timeline = createElement('div', view.isSheet ? 'timeline timeline--sheet' : 'timeline');
  timeline.style.width = `${width}px`;
  timeline.style.setProperty('--name-width', `${nameWidth}px`);
  timeline.style.setProperty('--axis-height', `${height}px`);
  timeline.dataset.scale = pixelsPerMinute;
  timeline.append(axis, grid, ...plan.dishes.map((dish, index) => drawRow(dish, index, view)));
  container.replaceChildren(timeline);
}
