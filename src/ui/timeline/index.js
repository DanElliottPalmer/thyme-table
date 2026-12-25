import { rowsOnDay } from '../../plan/queries.js';
import { createElement } from '../dom.js';
import { followNow } from '../now.js';
import { textScale, toRem } from '../text-size.js';
import { drawAxis } from './axis.js';
import { placeNowLine } from './now-line.js';
import { drawRow } from './row.js';
import { fitDay } from './scale.js';

const DEFAULTS = {
  dragTime: null,
  guide: null,
  heading: '',
  lockedSteps: new Set(),
  selectedDishes: new Set(),
  selectedSteps: new Set(),
};

// The mode is 'editor' or 'preview', and the room is the width there is on the
// page. The scale is worked out from scalePlan, which holds it still while the
// plan is changing under someone's pointer.
export function drawTimeline(plan, day, { mode, room, scalePlan = plan, ...options }) {
  const scale = fitDay(scalePlan, day, mode, room / textScale());
  const view = { ...DEFAULTS, ...options, ...scale, day, isSheet: mode === 'preview', palette: plan.palette };
  const { axis, grid, height } = drawAxis(plan, view);
  const timeline = createElement('div', view.isSheet ? 'timeline timeline--sheet' : 'timeline');
  timeline.style.width = toRem(view.width);
  timeline.style.setProperty('--name-width', toRem(view.nameWidth));
  timeline.style.setProperty('--axis-height', toRem(height));
  timeline.dataset.scale = view.pixelsPerMinute;
  timeline.append(axis, grid, ...rowsOnDay(plan, day).map((row) => drawRow(row, view)));
  if (view.heading) {
    timeline.setAttribute('role', 'group');
    timeline.setAttribute('aria-label', view.heading);
  }
  if (view.isSheet) followNow(timeline, plan, (now) => placeNowLine(timeline, view, now));
  return timeline;
}

// Turns distances on the page into minutes, for dragging something that is on
// a timeline.
export function minutesAcross(element) {
  const { scale } = element.closest('[data-scale]').dataset;
  const pixelsPerMinute = Number(scale) * textScale();
  return (pixels) => pixels / pixelsPerMinute;
}
