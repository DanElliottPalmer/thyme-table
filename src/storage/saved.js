const OPEN_PLAN = 'food-prep-schedule.open-plan';
const TEXT_OPEN = 'food-prep-schedule.text-open';
const LANGUAGE = 'food-prep-schedule.language';
const PREVIEW_SCROLL = 'food-prep-schedule.preview-scroll';
const SHARED_TICKS = 'food-prep-schedule.shared-ticks';
const TEXT_WIDTH = 'food-prep-schedule.text-width';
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

function readCookie(name) {
  try {
    const cookie = document.cookie.split('; ').find((pair) => pair.startsWith(`${name}=`));
    return cookie?.slice(name.length + 1) ?? null;
  } catch {
    return null;
  }
}

function writeCookie(name, value) {
  try {
    document.cookie = `${name}=${value}; max-age=${SECONDS_IN_YEAR}; samesite=lax`;
  } catch {
    // The choice still applies until the page is closed.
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

// Each tab keeps its own place in the preview, for when it is refreshed.
export function readPreviewScroll() {
  return Number(read('sessionStorage', PREVIEW_SCROLL)) || 0;
}

export function writePreviewScroll(position) {
  write('sessionStorage', PREVIEW_SCROLL, position);
}

// Each tab keeps the ticks of the last shared plan ticked in it.
export function readSharedTicks(text) {
  const shared = JSON.parse(read('sessionStorage', SHARED_TICKS));
  return shared?.text === text ? shared.ticks : [];
}

export function writeSharedTicks(text, ticks) {
  write('sessionStorage', SHARED_TICKS, JSON.stringify({ text, ticks }));
}

export function readTextOpen() {
  return read('localStorage', TEXT_OPEN) !== 'no';
}

export function writeTextOpen(isOpen) {
  return write('localStorage', TEXT_OPEN, isOpen ? 'yes' : 'no');
}

// Null until someone changes it, or if the cookie makes no sense.
export function readTextWidth() {
  return Number.parseInt(readCookie(TEXT_WIDTH), 10) || null;
}

export function writeTextWidth(width) {
  writeCookie(TEXT_WIDTH, width);
}

export function readLanguage() {
  return readCookie(LANGUAGE);
}

export function writeLanguage(language) {
  writeCookie(LANGUAGE, language);
}
