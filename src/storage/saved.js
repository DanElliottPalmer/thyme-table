const OPEN_PLAN = 'food-prep-schedule.open-plan';
const TEXT_OPEN = 'food-prep-schedule.text-open';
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

// Each tab keeps its own plan open, and a new tab starts on the last one used.
export function readOpenPlanId() {
  return read('sessionStorage', OPEN_PLAN) ?? read('localStorage', OPEN_PLAN);
}

export function writeOpenPlanId(id) {
  write('sessionStorage', OPEN_PLAN, id);
  write('localStorage', OPEN_PLAN, id);
}

export function readTextOpen() {
  return read('localStorage', TEXT_OPEN) !== 'no';
}

export function writeTextOpen(isOpen) {
  return write('localStorage', TEXT_OPEN, isOpen ? 'yes' : 'no');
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
