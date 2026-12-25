import { displayDate, translate } from '../i18n/index.js';
import { announce, byId, createElement } from './dom.js';
import { deleteOpenPlan, openSaved, startNew } from './plans.js';
import { session } from './saving.js';
import { copyShareLink } from './sharing.js';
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
  if (session.isOpen(plan.id)) button.setAttribute('aria-current', 'true');
  const name = createElement('span', 'plans__name', titleOf(plan.text));
  name.dir = 'auto';
  button.append(name, createElement('small', 'plans__date', displayDate(plan.changedAt)));
  button.addEventListener('click', () => closeAndRun(() => openSaved(plan)));
  item.append(button);
  return item;
}

async function drawMenu() {
  byId('plans-share').textContent = translate('plans.share');
  byId('plans-share').disabled = state.text.trim() === '';
  byId('plans-delete').disabled = !session.isSaved();
  byId('plans-list').replaceChildren(...(await session.list()).map(createItem));
}

function placeMenu() {
  const { bottom, left } = byId('plans-button').getBoundingClientRect();
  byId('plans').style.left = `${left}px`;
  byId('plans').style.top = `${bottom + GAP}px`;
}

function onToggle(event) {
  if (event.newState !== 'open') return;
  placeMenu();
  drawMenu();
}

async function share() {
  if (!await copyShareLink(state.text)) return;
  byId('plans-share').textContent = translate('plans.share.done');
  announce(translate('plans.share.done'));
}

function confirmDelete() {
  if (window.confirm(translate('plans.confirmDelete', { title: titleOf(state.text) }))) deleteOpenPlan();
}

export function enablePlansMenu() {
  byId('plans').addEventListener('beforetoggle', onToggle);
  // Keeps Delete, Escape and the arrows from reaching the timeline.
  byId('plans').addEventListener('keydown', (event) => event.stopPropagation());
  byId('plans-new').addEventListener('click', () => closeAndRun(startNew));
  byId('plans-share').addEventListener('click', share);
  byId('plans-delete').addEventListener('click', () => closeAndRun(confirmDelete));
}
