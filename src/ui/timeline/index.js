import { rowsOnDay } from '../../plan/queries.js';
import { createElement } from '../dom.js';
import { textScale, toRem } from '../text-size.js';
import { drawAxis } from './axis.js';
import { createEditorParts } from './editor-parts.js';
import { createPreviewParts } from './preview-parts.js';
import { drawRow } from './row.js';
import { fitDay } from './scale.js';

const PARTS = { editor: createEditorParts, preview: createPreviewParts };

// The mode is 'editor' or 'preview', and the room is the width there is on the
// page. The scale is worked out from scalePlan, which holds it still while the
// plan is changing under someone's pointer. Anything else is for the mode's own
// parts.
export function drawTimeline(plan, day, { heading = '', mode, room, scalePlan = plan, ...options }) {
  const scale = fitDay(scalePlan, day, mode, room / textScale());
  const parts = PARTS[mode](options);
  const view = { ...scale, day, parts, plan };
  const { axis, grid, height } = drawAxis(heading, view);
  const timeline = createElement('div', parts.className);
  timeline.style.width = toRem(view.width);
  timeline.style.setProperty('--name-width', toRem(view.nameWidth));
  timeline.style.setProperty('--axis-height', toRem(height));
  timeline.dataset.scale = view.pixelsPerMinute;
  timeline.append(axis, grid, ...rowsOnDay(plan, day).map((row) => drawRow(row, view)));
  if (heading) {
    timeline.setAttribute('role', 'group');
    timeline.setAttribute('aria-label', heading);
  }
  parts.finish(timeline, view);
  return timeline;
}

// Turns distances on the page into minutes, for dragging something that is on
// a timeline.
export function minutesAcross(element) {
  const { scale } = element.closest('[data-scale]').dataset;
  const pixelsPerMinute = Number(scale) * textScale();
  return (pixels) => pixels / pixelsPerMinute;
}
