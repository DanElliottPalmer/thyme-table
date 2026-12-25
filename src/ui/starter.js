import { translate } from '../i18n/index.js';
import { byId } from './dom.js';
import { commit } from './history.js';
import { isPhone } from './screen.js';
import { state } from './state.js';
import { startWriting } from './writing.js';

function useExample() {
  commit(translate('starter.example'));
  // The button just used is now hidden, so keyboard users need a new focus.
  if (isPhone()) byId('schedule').focus();
  else startWriting();
}

// Each layout has its own copy, like the language menu. It stays until the
// first dish, so that it can be followed while typing.
export function drawStarter() {
  const isBlank = state.text.trim() === '';
  const hasDishes = state.plan.dishes.length > 0;
  const isStarting = !hasDishes && state.plan.days.length === 1;
  for (const starter of document.querySelectorAll('.starter')) starter.hidden = !isStarting;
  // It would replace whatever has been written so far.
  for (const button of document.querySelectorAll('.starter__button--use')) button.hidden = !isBlank;
  byId('chart').hidden = isBlank;
  byId('schedule-days').hidden = isBlank;
  byId('schedule-clear').hidden = isBlank;
  byId('schedule-print').hidden = !hasDishes;
  byId('hints').hidden = !hasDishes;
  byId('preview').disabled = !hasDishes;
}

export function enableStarter() {
  for (const button of document.querySelectorAll('.starter__button--use')) button.addEventListener('click', useExample);
  for (const button of document.querySelectorAll('.starter__button--write')) button.addEventListener('click', startWriting);
}
