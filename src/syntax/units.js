export const MINUTES_IN_DAY = 24 * 60;

export function parseClock(text) {
  const parts = text.match(/^(\d{1,2}):(\d{2})$/);
  if (!parts) return null;
  const hours = Number(parts[1]);
  const minutes = Number(parts[2]);
  return hours > 23 || minutes > 59 ? null : hours * 60 + minutes;
}

export function parseDuration(text) {
  const [, hours = '0', minutes = '0'] = text.replace(',', '.').match(/^(?:([\d.]+)\s*h)?\s*(?:([\d.]+)\s*m?)?$/i);
  return Math.round(Number(hours) * 60 + Number(minutes));
}

export function formatClock(time) {
  const wrapped = ((Math.round(time) % MINUTES_IN_DAY) + MINUTES_IN_DAY) % MINUTES_IN_DAY;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function formatDuration(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const parts = [];
  if (hours) parts.push(`${hours}h`);
  if (minutes || !hours) parts.push(`${minutes}m`);
  return parts.join(' ');
}

const MILLISECONDS_IN_DAY = MINUTES_IN_DAY * 60 * 1000;

// Dates are whole days counted in UTC, so that a change of the clocks can't
// make one a day long or short.
export function dayNumber(year, month, day) {
  return Date.UTC(year, month - 1, day) / MILLISECONDS_IN_DAY;
}

export function dateOf(number) {
  return new Date(number * MILLISECONDS_IN_DAY);
}

export function formatDate(number) {
  return dateOf(number).toISOString().slice(0, 10);
}

export function parseDate(text) {
  const parts = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parts) return null;
  const number = dayNumber(...parts.slice(1).map(Number));
  // A date like 30 February would quietly become one in March.
  return formatDate(number) === text ? number : null;
}
