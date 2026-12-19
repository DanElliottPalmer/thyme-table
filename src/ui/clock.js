const CLOCK_REFRESH = 30 * 1000;

export function minutesNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function onClockChange(callback) {
  setInterval(callback, CLOCK_REFRESH);
}
