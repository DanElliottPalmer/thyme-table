import { displayDuration, displayTime, lowerCase, translate } from '../i18n/index.js';
import { longestWindow, runningOrder, timeWindow } from '../plan/queries.js';
import { nowInPlan, onClockChange } from './clock.js';
import { dayNames } from './day-names.js';
import { byId, createElement } from './dom.js';
import { drawNowInList, drawNowOnTimeline } from './now.js';
import { state } from './state.js';
import { textScale } from './text-size.js';
import { createTick } from './ticks.js';
import { drawTimeline } from './timeline/index.js';
import { isPreviewing } from './views.js';

// A4 landscape at 96dpi, less 10mm margins and a little to spare.
const PAGE_WIDTH = 1045;
const PAGE_HEIGHT = 705;
const HEADING_HEIGHT = 35;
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
  const room = PAGE_HEIGHT - HEADING_HEIGHT * textScale();
  return Math.min(1, room / heightOf(element));
}

function addPage(heading, content) {
  const title = createElement('h2', 'sheet__heading', heading);
  title.dir = 'auto';
  const page = createElement('article', 'sheet__page');
  page.append(title, content);
  byId('sheet-view').append(page);
}

function dayWindows() {
  return currentPlan.days.map((_, day) => timeWindow(currentPlan, day, 0));
}

function drawChartAt(zoom, chart, day) {
  const spans = dayWindows();
  chart.style.zoom = zoom;
  chart.replaceChildren(drawTimeline(currentPlan, day, {
    isSheet: true,
    minutesAcross: longestWindow(spans),
    nameWidth: NAME_WIDTH,
    span: spans[day],
    ticks: state.ticks,
    width: PAGE_WIDTH / zoom / textScale(),
  }));
}

function addChart(heading, day) {
  const chart = createElement('div', 'sheet__chart');
  addPage(heading, chart);
  drawChartAt(1, chart, day);
  const zoom = zoomToFitPage(chart.firstElementChild);
  if (zoom < 1) drawChartAt(zoom, chart, day);
}

export function describeEvent({ dish, name, step, type }) {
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

function addOrder(heading, day) {
  const list = createElement('ol', 'order');
  list.append(...runningOrder(currentPlan, day).map(createOrderItem));
  addPage(heading, list);
  list.style.zoom = Math.max(SMALLEST_ZOOM, zoomToFitPage(list));
}

function withDay(title, day) {
  return day ? translate('sheet.day', { day, title }) : title;
}

function chartHeading(name, day) {
  const title = withDay(currentPlan.title || translate('app.untitled'), name);
  const isLastDay = day === currentPlan.days.length - 1;
  return isLastDay ? translate('sheet.title', { time: displayTime(currentPlan.serveAt), title }) : title;
}

function drawNow() {
  const now = nowInPlan(currentPlan);
  const charts = byId('sheet-view').querySelectorAll('.timeline');
  const lists = byId('sheet-view').querySelectorAll('.order');
  dayWindows().forEach((span, day) => {
    drawNowOnTimeline(charts[day], span, now);
    drawNowInList(lists[day], day, now);
  });
}

export function drawSheet(plan) {
  currentPlan = plan;
  // Emptying the pages shortens the page for a moment, and Firefox then loses
  // the place in it.
  const scrolled = window.scrollY;
  byId('sheet-view').replaceChildren();
  dayNames(plan).forEach((name, day) => {
    addChart(chartHeading(name, day), day);
    addOrder(withDay(translate('sheet.order'), name), day);
  });
  drawNow();
  window.scrollTo(0, scrolled);
}

export function enableSheetClock() {
  onClockChange(() => {
    if (currentPlan && isPreviewing()) drawNow();
  });
}
