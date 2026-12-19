const CLOCK_REFRESH = 30 * 1000;

function minutesNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

// Where the current time falls in a plan. With several days there is no telling
// which one is today.
export function nowInPlan({ days }) {
  return days.length === 1 ? minutesNow() : null;
}

export function onClockChange(callback) {
  setInterval(callback, CLOCK_REFRESH);
}
