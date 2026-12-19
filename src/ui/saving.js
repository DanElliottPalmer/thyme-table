// Keeps the plan in this browser and in the page's link.
import { t } from '../i18n/index.js';
import { decodeLink, encodeLink } from '../storage/link.js';
import { readOwnLink, readPlan, writeOwnLink, writePlan } from '../storage/saved.js';
import { $ } from './dom.js';
import { state } from './state.js';

const LINK_PAUSE = 250;

// True while showing a plan from someone's link. Edits then go to the link
// only, so opening one never replaces the plan saved in this browser.
let borrowed = false;
let linkTimer = 0;

function setStatus(message) {
  $('save-state').textContent = message;
  $('keep').hidden = !borrowed;
}

function updateLink() {
  clearTimeout(linkTimer);
  linkTimer = setTimeout(async () => {
    const { text } = state;
    try {
      const hash = await encodeLink(text);
      if (text !== state.text) return;
      history.replaceState(null, '', hash);
      if (!borrowed) writeOwnLink(hash);
    } catch {
      setStatus(t('status.noLinks'));
    }
  }, LINK_PAUSE);
}

export function save() {
  updateLink();
  if (borrowed) setStatus(t('status.borrowed'));
  else setStatus(writePlan(state.text) ? '' : t('status.notSaved'));
}

export function keep() {
  borrowed = false;
  save();
}

// Finds the plan to open, from the link or this browser. The text is null if
// there isn't one yet.
export async function findPlan() {
  const own = readPlan();
  // After a quick refresh the link can lag behind the saved plan. It is still
  // this tab's own plan, so the saved copy wins.
  const ownLink = own !== null && location.hash === readOwnLink();
  let linked = null;
  let damaged = false;
  if (!ownLink) {
    try { linked = await decodeLink(location.hash); } catch { damaged = true; }
  }
  borrowed = linked !== null && own !== null && linked !== own;
  return { text: linked ?? own, damaged };
}

export const reportDamagedLink = () => setStatus(t('status.damagedLink'));
