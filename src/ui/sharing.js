import { translate } from '../i18n/index.js';
import { decodePlan, encodePlan } from '../storage/link.js';

const SHARE = 'share';

// Null when the page wasn't opened from a share link.
export async function readSharedPlan() {
  const encoded = new URLSearchParams(location.search).get(SHARE);
  return encoded === null ? null : decodePlan(encoded);
}

export function forgetSharedPlan() {
  if (location.search || location.hash) history.replaceState(null, '', location.pathname);
}

async function createShareLink(text) {
  return `${location.origin}${location.pathname}?${SHARE}=${await encodePlan(text)}`;
}

export async function copyShareLink(text) {
  const link = createShareLink(text);
  const contents = link.then((address) => new Blob([address], { type: 'text/plain' }));
  try {
    // Safari only allows copying straight after a click, so it is handed the
    // promise of a link rather than waiting for one.
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': contents })]);
    return true;
  } catch {
    window.prompt(translate('plans.share.copy'), await link);
    return false;
  }
}
