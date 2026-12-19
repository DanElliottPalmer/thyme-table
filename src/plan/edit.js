// Turns drags, deletions and locks into the smallest possible edits to the
// plan text, so the user's own spacing and wording survive.
import { resolveStarts } from './parse.js';
import { allActions } from './query.js';
import { formatClock, formatDuration } from './units.js';

function splice(text, edits) {
  return [...edits].sort((a, b) => b.from - a.from)
    .reduce((out, e) => out.slice(0, e.from) + e.text + out.slice(e.to), text);
}

// Edits that make a dish's actions start at the wanted times, writing a time
// only where the text would otherwise resolve differently.
function timeEdits(actions, wanted, serveAt) {
  const next = actions.map((a, i) => ({ duration: a.duration, time: a.time === null ? null : wanted[i] }));
  // Pinning one action can shift the untimed ones before it, so re-check.
  const firstWrong = () => resolveStarts(next, serveAt).findIndex((start, i) => start !== wanted[i]);
  for (let i = firstWrong(); i >= 0; i = firstWrong()) next[i].time = wanted[i];
  return actions.flatMap((a, i) => {
    if (next[i].time === a.time) return [];
    const time = formatClock(next[i].time);
    return [a.timeRange ? { ...a.timeRange, text: time } : { from: a.from, to: a.from, text: `${time} ` }];
  });
}

export function moveActions(text, plan, ids, delta) {
  if (!delta) return text;
  const touched = plan.dishes.filter((d) => d.actions.some((a) => ids.has(a.id)));
  return splice(text, touched.flatMap((d) => timeEdits(
    d.actions, d.actions.map((a) => a.start + (ids.has(a.id) ? delta : 0)), plan.serveAt,
  )));
}

function removeLines(text, lines) {
  return lines.map(({ from, to }, i) => {
    let end = Math.min(text.length, to + 1);
    // Don't leave a double gap where a dish used to be.
    const gapBefore = /(^|\n[ \t]*\n)$/.test(text.slice(0, lines[0].from));
    const gapAfter = text.slice(end).match(/^[ \t]*\n/);
    if (i === lines.length - 1 && gapBefore && gapAfter) end += gapAfter[0].length;
    return { from, to: end, text: '' };
  });
}

// Deletes whole dishes by index and single actions by id. What is left keeps
// its start times. A dish with nothing left on its line goes too.
export function removeItems(text, plan, dishes, ids) {
  const edits = [];
  plan.dishes.forEach((dish, di) => {
    const gone = (part) => part.index !== null && ids.has(dish.actions[part.index].id);
    if (dishes.has(di) || (dish.parts.length && dish.parts.every(gone))) {
      edits.push(...removeLines(text, dish.lines));
      return;
    }
    if (!dish.parts.some(gone)) return;
    dish.lines.forEach((line, li) => {
      const parts = dish.parts.filter((p) => p.line === li);
      if (li > 0 && parts.length && parts.every(gone)) {
        edits.push({ from: line.from, to: Math.min(text.length, line.to + 1), text: '' });
        return;
      }
      // Take each run of deleted parts along with one neighbouring comma.
      for (let i = 0; i < parts.length; i++) {
        if (!gone(parts[i])) continue;
        let last = i;
        while (last + 1 < parts.length && gone(parts[last + 1])) last++;
        const before = parts[i - 1];
        const after = parts[last + 1];
        if (after) edits.push({ from: parts[i].from, to: after.from, text: '' });
        else edits.push({ from: before ? before.to : parts[i].from, to: parts[last].to, text: '' });
        i = last;
      }
    });
    const kept = dish.actions.filter((a) => !ids.has(a.id));
    edits.push(...timeEdits(kept, kept.map((a) => a.start), plan.serveAt));
  });
  return splice(text, edits);
}

export function setDuration(text, plan, id, duration) {
  const dish = plan.dishes.find((d) => d.actions.some((a) => a.id === id));
  const action = dish.actions.find((a) => a.id === id);
  if (duration === action.duration) return text;
  const edits = [{ ...action.durationRange, text: formatDuration(duration) }];
  // Pin a line that was counting back from serving, so its start stays put.
  const first = dish.actions[0];
  if (first.time === null) edits.push({ from: first.from, to: first.from, text: `${formatClock(first.start)} ` });
  return splice(text, edits);
}

// Writes a mark like "!kfm" or "#3" on each step, or takes it off if null.
// `range` names where a step keeps the mark it already has.
function setMark(text, plan, ids, range, mark) {
  const steps = allActions(plan).filter((a) => ids.has(a.id));
  return splice(text, steps.flatMap((a) => {
    const old = a[range];
    if (!old) return mark ? [{ from: a.to, to: a.to, text: ` ${mark}` }] : [];
    if (mark) return [{ ...old, text: mark }];
    // Take one space with it: the one before, or after if it comes first.
    if (old.from > a.from) return [{ from: old.from - (/\s/.test(text[old.from - 1]) ? 1 : 0), to: old.to, text: '' }];
    return [{ from: old.from, to: old.to + (/\s/.test(text[old.to]) ? 1 : 0), text: '' }];
  }));
}

export const setTag = (text, plan, ids, tag) => setMark(text, plan, ids, 'tagRange', tag && `!${tag}`);
// A null colour goes back to the plan's default.
export const setColour = (text, plan, ids, colour) => setMark(text, plan, ids, 'colourRange', colour === null ? null : `#${colour}`);

// A short random name for a new lock. No vowels, so it never spells a word.
export function nextTag(plan, random = Math.random) {
  const letters = 'bcdfghjkmnpqrstvwxz';
  const used = new Set(allActions(plan).map((a) => a.tag));
  for (let tries = 0; ; tries++) {
    const length = 3 + Math.floor(tries / 50);
    const tag = Array.from({ length }, () => letters[Math.floor(random() * letters.length)]).join('');
    if (!used.has(tag)) return tag;
  }
}
