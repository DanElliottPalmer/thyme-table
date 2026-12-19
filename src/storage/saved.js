// What this browser remembers. Storage can be blocked, so reading falls back
// to nothing and writing reports whether it worked.
import { upgrade } from '../plan/legacy.js';

const PLAN = 'food-prep-schedule.plan-2';
// Plans saved in the first syntax. Read once, then kept as a backup.
const OLD_PLAN = 'food-prep-schedule.plan';
const TICKS = 'food-prep-schedule.done';
const TEXT_OPEN = 'food-prep-schedule.text-open';
const OWN_LINK = 'food-prep-schedule.own-link';

function read(storage, key) {
  try { return globalThis[storage].getItem(key); } catch { return null; }
}

function write(storage, key, value) {
  try {
    globalThis[storage].setItem(key, value);
    return true;
  } catch { return false; }
}

export function readPlan() {
  const old = read('localStorage', OLD_PLAN);
  return read('localStorage', PLAN) ?? (old === null ? null : upgrade(old));
}
export const writePlan = (text) => write('localStorage', PLAN, text);

export function readTicks() {
  try { return new Set(JSON.parse(read('localStorage', TICKS)) ?? []); } catch { return new Set(); }
}
export const writeTicks = (ticks) => write('localStorage', TICKS, JSON.stringify([...ticks]));

export const readTextOpen = () => read('localStorage', TEXT_OPEN) !== 'no';
export const writeTextOpen = (open) => write('localStorage', TEXT_OPEN, open ? 'yes' : 'no');

// The last link this tab made for its own plan, to tell it from someone else's.
export const readOwnLink = () => read('sessionStorage', OWN_LINK);
export const writeOwnLink = (hash) => write('sessionStorage', OWN_LINK, hash);
