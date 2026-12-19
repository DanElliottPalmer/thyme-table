// The preview and printout: a chart to cross off, then a running order.
import { clock, duration, lower, t } from '../i18n/index.js';
import { runningOrder, timeWindow } from '../plan/queries.js';
import { readTicks, writeTicks } from '../storage/saved.js';
import { $, el } from './dom.js';
import { drawTimeline } from './timeline/index.js';
import { isPreviewing } from './views.js';

// A4 landscape at 96dpi, less 10mm margins, with room for the heading.
const PAGE_WIDTH = 1045;
const CONTENT_HEIGHT = 670;
// Smaller than this is hard to read at arm's length, so run onto another page.
const SMALLEST = 0.7;
const CLOCK_REFRESH = 30000;

const done = readTicks();
let current = null;

function minutesNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

// Hidden elements have no height, so lay the sheet out invisibly if it isn't
// on screen.
function heightOf(node) {
  document.body.classList.add('app--measuring');
  const { offsetHeight } = node;
  document.body.classList.remove('app--measuring');
  return offsetHeight;
}

// How much to shrink something to keep it on one page.
const fit = (node) => Math.min(1, CONTENT_HEIGHT / heightOf(node));

function drawChart() {
  const holder = $('sheet-chart');
  const draw = (zoom) => {
    holder.style.zoom = zoom;
    drawTimeline(holder, current, {
      width: PAGE_WIDTH / zoom, nameWidth: 130, span: timeWindow(current, 0), sheet: true, done, now: minutesNow(),
    });
  };
  draw(1);
  const zoom = fit(holder.firstElementChild);
  if (zoom < 1) draw(zoom);
}

function describe({ type, name, dish, step }) {
  if (type === 'serve' || type === 'moment') return name;
  return t(type === 'end' ? 'sheet.item.end' : 'sheet.item', { dish, step: lower(step) });
}

function orderItem(event) {
  const item = el('li', `order__item order__item--${event.type}`);
  const label = el('label', 'order__label');
  const box = el('input', 'tick');
  box.type = 'checkbox';
  box.checked = done.has(event.key);
  box.dataset.tick = event.key;
  label.append(box, el('time', 'order__time', clock(event.time)), el('span', 'order__text', describe(event)));
  if (event.type === 'start') {
    label.append(el('small', 'order__until', t('sheet.until', { duration: duration(event.duration), end: clock(event.end) })));
  }
  item.append(label);
  return item;
}

function drawOrder() {
  const list = $('sheet-order');
  list.style.zoom = 1;
  list.replaceChildren(...runningOrder(current).map(orderItem));
  list.style.zoom = Math.max(SMALLEST, fit(list));
}

export function drawSheet(plan) {
  current = plan;
  $('sheet-title').textContent = t('sheet.title', { title: plan.title || t('app.untitled'), time: clock(plan.serveAt) });
  drawChart();
  drawOrder();
}

function onTick({ target }) {
  const { tick } = target.dataset;
  if (!tick) return;
  if (target.checked) done.add(tick); else done.delete(tick);
  // The same step has a box in the chart and in the running order.
  for (const box of $('sheet-view').querySelectorAll('[data-tick]')) {
    if (box.dataset.tick === tick) box.checked = target.checked;
  }
  writeTicks(done);
}

export function enableTicks() {
  $('sheet-view').addEventListener('change', onTick);
  $('clear-ticks').addEventListener('click', () => {
    done.clear();
    writeTicks(done);
    drawSheet(current);
  });
  // Move the line showing the time now, unless that would take focus away.
  setInterval(() => {
    if (current && isPreviewing() && !$('sheet-view').contains(document.activeElement)) drawChart();
  }, CLOCK_REFRESH);
}
