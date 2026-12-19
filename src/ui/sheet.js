import { displayDuration, displayTime, lowerCase, translate } from '../i18n/index.js';
import { runningOrder, timeWindow } from '../plan/queries.js';
import { onClockChange } from './clock.js';
import { byId, createElement } from './dom.js';
import { drawNowInList, drawNowOnTimeline } from './now.js';
import { state } from './state.js';
import { createTick } from './ticks.js';
import { drawTimeline } from './timeline/index.js';
import { isPreviewing } from './views.js';

// A4 landscape at 96dpi, less 10mm margins, with room for the heading.
const PAGE_WIDTH = 1045;
const CONTENT_HEIGHT = 670;
const NAME_WIDTH = 130;
// Smaller than this is hard to read at arm's length, so run onto another page.
const SMALLEST_ZOOM = 0.7;

let currentPlan = null;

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
  const timeline = drawTimeline(currentPlan, 0, {
    width: PAGE_WIDTH / zoom,
    nameWidth: NAME_WIDTH,
    span: timeWindow(currentPlan, 0, 0),
    isSheet: true,
    ticks: state.ticks,
  });
  byId('sheet-chart').replaceChildren(timeline);
}

function drawChart() {
  drawChartAt(1);
  const zoom = zoomToFitPage(byId('sheet-chart').firstElementChild);
  if (zoom < 1) drawChartAt(zoom);
}

export function describeEvent({ type, name, dish, step }) {
  if (type === 'serve' || type === 'moment') return name;
  return translate(type === 'end' ? 'sheet.item.end' : 'sheet.item', { dish, step: lowerCase(step) });
}

function createOrderItem(event) {
  const item = createElement('li', `order__item order__item--${event.type}`);
  item.dataset.time = event.time;
  const label = createElement('label', 'order__label');
  const time = createElement('time', 'order__time', displayTime(event.time));
  label.append(createTick(event.key), time, createElement('span', 'order__text', describeEvent(event)));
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

function drawNow() {
  drawNowOnTimeline(byId('sheet-chart').firstElementChild, timeWindow(currentPlan, 0, 0));
  drawNowInList(byId('sheet-order'));
}

export function drawSheet(plan) {
  currentPlan = plan;
  const title = plan.title || translate('app.untitled');
  byId('sheet-title').textContent = translate('sheet.title', { title, time: displayTime(plan.serveAt) });
  drawChart();
  drawOrder();
  drawNow();
}

export function enableSheetClock() {
  onClockChange(() => {
    if (currentPlan && isPreviewing()) drawNow();
  });
}
