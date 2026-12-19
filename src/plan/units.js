// Times of day and durations: how people write them, and how we do.
export const DAY = 24 * 60;

// Every language's units always work, so a shared plan reads the same for all.
const HOURS = String.raw`(?:hours?|hrs?|h|時間|שעות|שעה|שע['׳])`;
const MINUTES = String.raw`(?:minutes?|mins?|m|分間|分|דקות|דקה|דק['׳])`;
const duration = (hours, extra, minutes) => String.raw`(?:(${hours}\d+(?:\.\d+)?)\s*${HOURS}(?:\s*(?:ו[-־]?\s*)?(${extra}\d+)\s*${MINUTES}?)?|(${minutes}\d+)\s*${MINUTES})(?![\w\u0590-\u05ff])`;
export const DURATION = duration('?:', '?:', '?:');
const DURATION_PARTS = new RegExp(`^${duration('?<hours>', '?<extra>', '?<minutes>')}$`, 'i');
export const CLOCK = String.raw`\d{1,2}:\d{2}(?:\s*[ap]m)?(?!\w)`;
// Languages written without spaces can run a time straight into a word.
export const UNSPACED = String.raw`[^\x00-\x7f]`;

// Swaps the full-width symbols and digits that East Asian keyboards type for
// the plain ones. Always one for one, so positions in the text still match.
export function plainSymbols(text) {
  return text.replace(/[！-～、−\u3000]/g, (c) => (
    { '、': ',', '−': '-', '\u3000': ' ' }[c] ?? String.fromCharCode(c.charCodeAt(0) - 0xfee0)
  ));
}

export function parseDuration(text) {
  const parts = text.trim().match(DURATION_PARTS)?.groups;
  return parts ? Math.round(Number(parts.hours ?? 0) * 60) + Number(parts.extra ?? parts.minutes ?? 0) : null;
}

export function parseClock(text) {
  const m = text.trim().match(/^(\d{1,2}):(\d{2})\s*([ap]m)?$/i);
  if (!m) return null;
  let hours = Number(m[1]);
  const mins = Number(m[2]);
  if (m[3]) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0);
  }
  return hours > 23 || mins > 59 ? null : hours * 60 + mins;
}

export function formatClock(mins) {
  const m = ((Math.round(mins) % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}
