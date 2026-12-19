export const MINUTES_IN_DAY = 24 * 60;

const HOURS = String.raw`(?:hours?|hrs?|h|時間|שעות|שעה|שע['׳])`;
const MINUTES = String.raw`(?:minutes?|mins?|m|分間|分|דקות|דקה|דק['׳])`;

// JavaScript's \b and \w only know English letters, so Hebrew is spelled out.
// Japanese is left off because it puts no space between a unit and a word.
const UNIT_END = String.raw`(?![\w\u0590-\u05ff])`;

// The optional ו is Hebrew's "and", as in "2 שעות ו-30 דקות".
const HOURS_AND_MINUTES = String.raw`(?<hours>\d+(?:\.\d+)?)\s*${HOURS}(?:\s*(?:ו[-־]?\s*)?(?<extra>\d+)(?:\s*${MINUTES})?)?`;
const ONLY_MINUTES = String.raw`(?<minutes>\d+)\s*${MINUTES}`;

export const DURATION = `(?:${HOURS_AND_MINUTES}|${ONLY_MINUTES})${UNIT_END}`;
export const CLOCK = String.raw`\d{1,2}:\d{2}(?:\s*[ap]m)?(?!\w)`;

const WHOLE_DURATION = new RegExp(`^${DURATION}$`, 'i');
const WHOLE_CLOCK = /^(?<hours>\d{1,2}):(?<minutes>\d{2})\s*(?<half>[ap]m)?$/i;

export function parseDuration(text) {
  const parts = text.trim().match(WHOLE_DURATION)?.groups;
  if (!parts) return null;
  return Math.round(Number(parts.hours ?? 0) * 60) + Number(parts.extra ?? parts.minutes ?? 0);
}

function toTwentyFourHours(hours, half) {
  if (hours < 1 || hours > 12) return null;
  const afternoon = half.toLowerCase() === 'pm';
  return (hours % 12) + (afternoon ? 12 : 0);
}

export function parseClock(text) {
  const parts = text.trim().match(WHOLE_CLOCK)?.groups;
  if (!parts) return null;
  const written = Number(parts.hours);
  const minutes = Number(parts.minutes);
  const hours = parts.half ? toTwentyFourHours(written, parts.half) : written;
  if (hours === null || hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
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
