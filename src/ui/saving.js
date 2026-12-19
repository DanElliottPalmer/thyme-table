import { translate } from '../i18n/index.js';
import { writePlan } from '../storage/saved.js';
import { byId } from './dom.js';
import { state } from './state.js';

let statusKey = null;

export function drawStatus() {
  byId('save-state').textContent = statusKey ? translate(statusKey) : '';
}

function setStatus(key) {
  statusKey = key;
  drawStatus();
}

export function save() {
  setStatus(writePlan(state.text) ? null : 'status.notSaved');
}
