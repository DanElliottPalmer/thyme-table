const PLAN = 'food-prep-schedule.plan-2';
const TICKS = 'food-prep-schedule.done';
const TEXT_OPEN = 'food-prep-schedule.text-open';
const OWN_LINK = 'food-prep-schedule.own-link';
const LANGUAGE = 'food-prep-schedule.language';
const SECONDS_IN_YEAR = 365 * 24 * 60 * 60;

// Browsers can block storage, and then even looking at it throws.
function read(storage, key) {
  try {
    return globalThis[storage].getItem(key);
  } catch {
    return null;
  }
}

function write(storage, key, value) {
  try {
    globalThis[storage].setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function readPlan() {
  return read('localStorage', PLAN);
}

export function writePlan(text) {
  return write('localStorage', PLAN, text);
}

export function readTicks() {
  try {
    return new Set(JSON.parse(read('localStorage', TICKS)) ?? []);
  } catch {
    return new Set();
  }
}

export function writeTicks(ticks) {
  return write('localStorage', TICKS, JSON.stringify([...ticks]));
}

export function readTextOpen() {
  return read('localStorage', TEXT_OPEN) !== 'no';
}

export function writeTextOpen(isOpen) {
  return write('localStorage', TEXT_OPEN, isOpen ? 'yes' : 'no');
}

export function readOwnLink() {
  return read('sessionStorage', OWN_LINK);
}

export function writeOwnLink(hash) {
  return write('sessionStorage', OWN_LINK, hash);
}

export function readLanguage() {
  try {
    const cookie = document.cookie.split('; ').find((pair) => pair.startsWith(`${LANGUAGE}=`));
    return cookie?.slice(LANGUAGE.length + 1) ?? null;
  } catch {
    return null;
  }
}

export function writeLanguage(language) {
  try {
    document.cookie = `${LANGUAGE}=${language}; max-age=${SECONDS_IN_YEAR}; samesite=lax`;
  } catch {
    // The choice still applies until the page is closed.
  }
}
