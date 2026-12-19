import { displayDate, translate } from '../i18n/index.js';
import { byId, createElement } from './dom.js';
import { deleteOpenPlan, findPlans, openSaved, startNew } from './plans.js';
import { state, titleOf } from './state.js';

const GAP = 4;

function closeAndRun(command) {
  byId('plans').hidePopover();
  command();
}

function createItem(plan) {
  const item = createElement('li');
  const button = createElement('button', 'menu__item plans__item');
  button.type = 'button';
  if (plan.id === state.planId) button.setAttribute('aria-current', 'true');
  const name = createElement('span', 'plans__name', titleOf(plan.text));
  name.dir = 'auto';
  button.append(name, createElement('small', 'plans__date', displayDate(plan.changedAt)));
  button.addEventListener('click', () => closeAndRun(() => openSaved(plan)));
  item.append(button);
  return item;
}

async function drawMenu() {
  byId('plans-delete').disabled = state.planId === null;
  byId('plans-list').replaceChildren(...(await findPlans()).map(createItem));
}

function placeMenu() {
  const { left, bottom } = byId('plans-button').getBoundingClientRect();
  byId('plans').style.left = `${left}px`;
  byId('plans').style.top = `${bottom + GAP}px`;
}

function onToggle(event) {
  if (event.newState !== 'open') return;
  placeMenu();
  drawMenu();
}

function confirmDelete() {
  if (window.confirm(translate('plans.confirmDelete', { title: titleOf(state.text) }))) deleteOpenPlan();
}

export function enablePlansMenu() {
  byId('plans').addEventListener('beforetoggle', onToggle);
  // Keeps Delete, Escape and the arrows from reaching the timeline.
  byId('plans').addEventListener('keydown', (event) => event.stopPropagation());
  byId('plans-new').addEventListener('click', () => closeAndRun(startNew));
  byId('plans-delete').addEventListener('click', () => closeAndRun(confirmDelete));
}
