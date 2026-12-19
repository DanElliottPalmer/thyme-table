// Reads one step of a dish, like "09:00 roast 3h (baste @1h) #1 !kfm".
import { CLOCK, DURATION, parseClock, parseDuration } from './units.js';

export const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const blank = (s) => ' '.repeat(s.length);

// Splits on commas that are not inside brackets, keeping each part's offset.
export function splitParts(text, offset) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    if (c === ')') depth = Math.max(0, depth - 1);
    if (i === text.length || (c === ',' && depth === 0)) {
      const raw = text.slice(from, i);
      const lead = raw.length - raw.trimStart().length;
      if (raw.trim()) parts.push({ text: raw.trim(), from: offset + from + lead });
      from = i + 1;
    }
  }
  return parts;
}

export function parseStep(part, fail, names) {
  const action = { from: part.from, to: part.from + part.text.length, reminders: [], tag: null, colour: null, time: null };
  const at = (m) => ({ from: part.from + m.index, to: part.from + m.index + m[0].length });
  let rest = part.text;

  const brackets = [];
  rest = rest.replace(/\(([^)]*)\)?/g, (all, inner) => { brackets.push(inner); return blank(all); });

  const tag = rest.match(/!([\p{L}\p{N}_-]+)/u);
  if (tag) {
    action.tag = tag[1].toLowerCase();
    action.tagRange = at(tag);
    rest = rest.replace(tag[0], blank(tag[0]));
  }

  const colour = rest.match(/#([^\s#!]*)/);
  if (colour) {
    action.colourRange = at(colour);
    if (/^\d$/.test(colour[1])) action.colour = Number(colour[1]);
    else fail('badColour', { text: colour[0] });
    rest = rest.replace(colour[0], blank(colour[0]));
  }

  const clock = rest.match(new RegExp(`^${CLOCK}`, 'i'));
  if (clock) {
    action.time = parseClock(clock[0]);
    if (action.time === null) return fail('badTime', { text: clock[0] });
    action.timeRange = at(clock);
    rest = rest.replace(clock[0], blank(clock[0]));
  }

  const found = [...rest.matchAll(new RegExp(`(?<![\\w.:])${DURATION}`, 'gi'))].pop();
  if (!found) return fail('noDuration', { text: part.text });
  action.duration = parseDuration(found[0]);
  if (!action.duration) return fail('zeroDuration', { text: part.text });
  action.durationRange = at(found);
  rest = rest.slice(0, found.index) + blank(found[0]) + rest.slice(found.index + found[0].length);

  const name = rest.replace(/\s+/g, ' ').trim().replace(/\s+(duration|for)$/i, '');
  action.name = capitalise(name || names.step);

  for (const note of brackets.join(',').split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = note.match(new RegExp(`^(.*[^\\s@])\\s*@\\s*(-?)\\s*(${DURATION})$`, 'i'));
    if (!m) { fail('badReminder', { text: note }); continue; }
    // "@30m" counts from the start of the step, "@-30m" back from its end.
    const offset = m[2] ? action.duration - parseDuration(m[3]) : parseDuration(m[3]);
    if (offset < 0 || offset > action.duration) { fail('strayReminder', { text: note, step: action.name }); continue; }
    action.reminders.push({ name: capitalise(m[1]), offset });
  }
  action.reminders.sort((a, b) => a.offset - b.offset);
  return action;
}
