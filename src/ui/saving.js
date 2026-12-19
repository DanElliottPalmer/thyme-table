import { translate } from '../i18n/index.js';
import { decodeLink, encodeLink } from '../storage/link.js';
import { readOwnLink, readPlan, writeOwnLink, writePlan } from '../storage/saved.js';
import { byId } from './dom.js';
import { state } from './state.js';

const LINK_PAUSE = 250;

// While showing a plan from someone's link, edits go to the link only, so
// opening one never replaces the plan saved in this browser.
let isBorrowed = false;
let linkTimer = 0;
let statusKey = null;

export function drawStatus() {
  byId('save-state').textContent = statusKey ? translate(statusKey) : '';
  byId('keep').hidden = !isBorrowed;
}

function setStatus(key) {
  statusKey = key;
  drawStatus();
}

async function writeLink() {
  const { text } = state;
  try {
    const hash = await encodeLink(text);
    // Encoding takes a moment, and the plan may have changed since.
    if (text !== state.text) return;
    history.replaceState(null, '', hash);
    if (!isBorrowed) writeOwnLink(hash);
  } catch {
    setStatus('status.noLinks');
  }
}

function savePlan() {
  if (isBorrowed) return 'status.borrowed';
  return writePlan(state.text) ? null : 'status.notSaved';
}

export function save() {
  clearTimeout(linkTimer);
  linkTimer = setTimeout(writeLink, LINK_PAUSE);
  setStatus(savePlan());
}

export function keep() {
  isBorrowed = false;
  save();
}

async function readLink() {
  try {
    return { text: await decodeLink(location.hash), isDamaged: false };
  } catch {
    return { text: null, isDamaged: true };
  }
}

export async function findPlan() {
  const saved = readPlan();
  // After a quick refresh the link can lag behind the saved plan. It is still
  // this tab's own plan, so the saved copy wins.
  const isOwnLink = saved !== null && location.hash === readOwnLink();
  const linked = isOwnLink ? { text: null, isDamaged: false } : await readLink();
  isBorrowed = linked.text !== null && saved !== null && linked.text !== saved;
  return { text: linked.text ?? saved, isDamaged: linked.isDamaged };
}

export function reportDamagedLink() {
  setStatus('status.damagedLink');
}
