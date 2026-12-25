import { displayDuration, displayTime, lowerCase, translate } from '../i18n/index.js';
import { allSteps, runningOrder } from '../plan/queries.js';
import { createElement, setFill } from './dom.js';
import { createTick } from './ticks.js';

// A day of the running order, as phones and the preview both show it. Each
// item has a tick, the time, what happens and, for a step, until when.

export function describeStep({ dish, name }) {
  return translate('sheet.item', { dish, step: lowerCase(name) });
}

export function describeEvent({ dish, name, step, type }) {
  if (type === 'serve' || type === 'moment') return name;
  return describeStep({ dish, name: step });
}

function createStripe(plan, { id, type }) {
  const stripe = createElement('span', 'order__stripe');
  const step = type === 'start' ? allSteps(plan).find((candidate) => candidate.id === id) : null;
  if (step) setFill(stripe, plan.palette[step.colour]);
  return stripe;
}

function createText(event) {
  const text = createElement('span', 'order__text', describeEvent(event));
  text.dir = 'auto';
  if (event.type === 'start') {
    const until = translate('sheet.until', { duration: displayDuration(event.duration), end: displayTime(event.end) });
    text.append(createElement('small', 'order__until', until));
  }
  return text;
}

function createParts(plan, event, withStripes) {
  const parts = [createElement('time', 'order__time', displayTime(event.time)), createText(event)];
  return withStripes ? [createStripe(plan, event), ...parts] : parts;
}

// Where the list gives a step a button, its tick needs a label of its own
// beside it. Otherwise the whole item is the tick's label.
function createItem(plan, event, { createButton, withStripes }) {
  const item = createElement('li', `order__item order__item--${event.type}`);
  item.dataset.time = event.time;
  const tick = createTick(event.key, describeEvent(event));
  const parts = createParts(plan, event, withStripes);
  if (!createButton) {
    const label = createElement('label', 'order__content');
    label.append(tick, ...parts);
    item.append(label);
    return item;
  }
  const check = createElement('label', 'order__check');
  check.append(tick);
  const content = createButton(event) ?? createElement('div', 'order__content');
  content.append(...parts);
  item.append(check, content);
  return item;
}

export function createRunningOrder(plan, day, { createButton = null, modifier, withStripes = false }) {
  const list = createElement('ol', `order order--${modifier}`);
  list.append(...runningOrder(plan, day).map((event) => createItem(plan, event, { createButton, withStripes })));
  return list;
}
