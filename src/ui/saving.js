import { translate } from '../i18n/index.js';
import SAMPLE_PLAN from '../sample.js';
import { createSession } from '../session.js';
import * as plans from '../storage/plans.js';
import * as saved from '../storage/saved.js';
import { byId } from './dom.js';
import * as sharing from './sharing.js';
import { state } from './state.js';

const STATUS_WORDING = {
  damagedLink: 'status.damagedLink',
  notSaved: 'status.notSaved',
  shared: 'status.shared',
};

let status = null;

export function drawStatus() {
  byId('save-state').textContent = status ? translate(STATUS_WORDING[status]) : '';
  byId('keep').hidden = status !== 'shared';
}

function onStatus(newStatus) {
  status = newStatus;
  drawStatus();
}

export const session = createSession({ plans, saved, sharing }, { onStatus, sample: SAMPLE_PLAN });

export function save() {
  return session.keep(state);
}

export function saveTicks() {
  return session.keepTicks(state);
}
