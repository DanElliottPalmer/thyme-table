import { decodePlan } from '../storage/link.js';

const SHARE = 'share';

// Null when the page wasn't opened from a share link.
export async function readSharedPlan() {
  const encoded = new URLSearchParams(location.search).get(SHARE);
  return encoded === null ? null : decodePlan(encoded);
}

export function forgetSharedPlan() {
  if (location.search || location.hash) history.replaceState(null, '', location.pathname);
}
