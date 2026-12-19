import { displayDuration, displayTime, lowerCase, translate } from '../i18n/index.js';
import { runningOrder, timeWindow } from '../plan/queries.js';
import { readTicks, writeTicks } from '../storage/saved.js';
import { byId, createElement } from './dom.js';
import { drawTimeline } from './timeline/index.js';
import { isPreviewing } from './views.js';

// A4 landscape at 96dpi, less 10mm margins, with room for the heading.
const PAGE_WIDTH = 1045;
const CONTENT_HEIGHT = 670;
const NAME_WIDTH = 130;
// Smaller than this is hard to read at arm's length, so run onto another page.
const SMALLEST_ZOOM = 0.7;
const CLOCK_REFRESH = 30 * 1000;

const ticks = readTicks();
let currentPlan = null;

function minutesNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function heightOf(element) {
  // Hidden elements have no height, so lay the sheet out invisibly if it isn't
  // on screen.
  document.body.classList.add('app--measuring');
  const height = element.offsetHeight;
  document.body.classList.remove('app--measuring');
  return height;
}

function zoomToFitPage(element) {
  return Math.min(1, CONTENT_HEIGHT / heightOf(element));
}

function drawChartAt(zoom) {
  byId('sheet-chart').style.zoom = zoom;
  drawTimeline(byId('sheet-chart'), currentPlan, {
    width: PAGE_WIDTH / zoom,
    nameWidth: NAME_WIDTH,
    span: timeWindow(currentPlan, 0),
    isSheet: true,
    ticks,
    now: minutesNow(),
  });
}

function drawChart() {
  drawChartAt(1);
  const zoom = zoomToFitPage(byId('sheet-chart').firstElementChild);
  if (zoom < 1) drawChartAt(zoom);
}

function describe({ type, name, dish, step }) {
  if (type === 'serve' || type === 'moment') return name;
  return translate(type === 'end' ? 'sheet.item.end' : 'sheet.item', { dish, step: lowerCase(step) });
}

function createTick(key) {
  const box = createElement('input', 'tick');
  box.type = 'checkbox';
  box.checked = ticks.has(key);
  box.dataset.tick = key;
  return box;
}

function createOrderItem(event) {
  const item = createElement('li', `order__item order__item--${event.type}`);
  const label = createElement('label', 'order__label');
  const time = createElement('time', 'order__time', displayTime(event.time));
  label.append(createTick(event.key), time, createElement('span', 'order__text', describe(event)));
  if (event.type === 'start') {
    const until = translate('sheet.until', { duration: displayDuration(event.duration), end: displayTime(event.end) });
    label.append(createElement('small', 'order__until', until));
  }
  item.append(label);
  return item;
}

function drawOrder() {
  const list = byId('sheet-order');
  list.style.zoom = 1;
  list.replaceChildren(...runningOrder(currentPlan).map(createOrderItem));
  list.style.zoom = Math.max(SMALLEST_ZOOM, zoomToFitPage(list));
}

export function drawSheet(plan) {
  currentPlan = plan;
  const title = plan.title || translate('app.untitled');
  byId('sheet-title').textContent = translate('sheet.title', { title, time: displayTime(plan.serveAt) });
  drawChart();
  drawOrder();
}

function onTick({ target }) {
  const { tick } = target.dataset;
  if (!tick) return;
  if (target.checked) ticks.add(tick);
  else ticks.delete(tick);
  writeTicks(ticks);
  // The same step has a box in the chart and in the running order.
  const boxes = [...byId('sheet-view').querySelectorAll('[data-tick]')];
  for (const box of boxes.filter((other) => other.dataset.tick === tick)) box.checked = target.checked;
}

function clearTicks() {
  ticks.clear();
  writeTicks(ticks);
  drawSheet(currentPlan);
}

function refreshClock() {
  // Redrawing would take focus away from the box someone is ticking.
  const isInUse = byId('sheet-view').contains(document.activeElement);
  if (currentPlan && isPreviewing() && !isInUse) drawChart();
}

export function enableTicks() {
  byId('sheet-view').addEventListener('change', onTick);
  byId('clear-ticks').addEventListener('click', clearTicks);
  setInterval(refreshClock, CLOCK_REFRESH);
}
