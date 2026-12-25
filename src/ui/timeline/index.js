import { rowsOnDay } from '../../plan/queries.js';
import { createElement } from '../dom.js';
import { followNow } from '../now.js';
import { toRem } from '../text-size.js';
import { drawAxis } from './axis.js';
import { placeNowLine } from './now-line.js';
import { drawRow } from './row.js';

const DEFAULTS = {
  dragTime: null,
  guide: null,
  heading: '',
  isSheet: false,
  lockedSteps: new Set(),
  selectedDishes: new Set(),
  selectedSteps: new Set(),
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
  timeline.style.width = toRem(width);
  timeline.style.setProperty('--name-width', toRem(nameWidth));
  timeline.style.setProperty('--axis-height', toRem(height));
  timeline.dataset.scale = pixelsPerMinute;
  timeline.append(axis, grid, ...rowsOnDay(plan, day).map((row) => drawRow(row, view)));
  if (view.heading) {
    timeline.setAttribute('role', 'group');
    timeline.setAttribute('aria-label', view.heading);
  }
  if (view.isSheet) followNow(timeline, plan, (now) => placeNowLine(timeline, view, now));
  return timeline;
}
