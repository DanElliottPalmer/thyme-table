// Draws a plan as one row per dish. Used by both the editor and the printout.
import { el } from '../dom.js';
import { drawAxis } from './axis.js';
import { drawRow } from './row.js';

const DEFAULTS = {
  sheet: false, selected: new Set(), picked: new Set(), linked: new Set(), done: new Set(), guide: null, dragTime: null, now: null,
};

export function drawTimeline(container, plan, options) {
  const { width, nameWidth, span, sheet } = { ...DEFAULTS, ...options };
  const chart = width - nameWidth;
  const scale = chart / (span.to - span.from);
  const view = { ...DEFAULTS, ...options, palette: plan.palette, chart, scale, x: (mins) => (mins - span.from) * scale };

  const root = el('div', sheet ? 'timeline timeline--sheet' : 'timeline');
  const { axis, grid, height } = drawAxis(plan, view);
  root.style.width = `${width}px`;
  root.style.setProperty('--name-width', `${nameWidth}px`);
  root.style.setProperty('--axis-height', `${height}px`);
  root.dataset.scale = scale;
  root.append(axis, grid, ...plan.dishes.map((dish, i) => drawRow(dish, i, view)));
  container.replaceChildren(root);
}
