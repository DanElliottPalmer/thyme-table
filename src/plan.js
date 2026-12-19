// The plan text is the single source of truth. This file turns it into timed
// actions, and turns drags back into the smallest possible edits to the text,
// so the user's own spacing and wording survive.
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./colours.js') : root.Colours);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Plan = api;
})(typeof self !== 'undefined' ? self : this, function (Colours) {
  const DAY = 24 * 60;
  const DEFAULT_SERVE = 14 * 60;
  const DEFAULT_COLOUR = 1;

  // Every language's units always work, so a shared plan reads the same for all.
  const HOURS = String.raw`(?:hours?|hrs?|h|時間|שעות|שעה|שע['׳])`;
  const MINUTES = String.raw`(?:minutes?|mins?|m|分間|分|דקות|דקה|דק['׳])`;
  const duration = (hours, extra, minutes) => String.raw`(?:(${hours}\d+(?:\.\d+)?)\s*${HOURS}(?:\s*(?:ו[-־]?\s*)?(${extra}\d+)\s*${MINUTES}?)?|(${minutes}\d+)\s*${MINUTES})(?![\w\u0590-\u05ff])`;
  const DURATION = duration('?:', '?:', '?:');
  const DURATION_PARTS = new RegExp(`^${duration('?<hours>', '?<extra>', '?<minutes>')}$`, 'i');
  const CLOCK = String.raw`\d{1,2}:\d{2}(?:\s*[ap]m)?(?!\w)`;
  // Languages written without spaces can run a time straight into a word.
  const UNSPACED = String.raw`[^\x00-\x7f]`;

  // Swaps the full-width symbols and digits that East Asian keyboards type for
  // the plain ones. Always one for one, so positions in the text still match.
  function plainSymbols(text) {
    return text.replace(/[！-～、−\u3000]/g, (c) => (
      { '、': ',', '−': '-', '\u3000': ' ' }[c] ?? String.fromCharCode(c.charCodeAt(0) - 0xfee0)
    ));
  }

  function parseDuration(text) {
    const parts = text.trim().match(DURATION_PARTS)?.groups;
    return parts ? Math.round(Number(parts.hours ?? 0) * 60) + Number(parts.extra ?? parts.minutes ?? 0) : null;
  }

  function parseClock(text) {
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

  function formatClock(mins) {
    const m = ((Math.round(mins) % DAY) + DAY) % DAY;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  function formatDuration(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
  }

  const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const blank = (s) => ' '.repeat(s.length);

  // Splits on commas that are not inside brackets, keeping each part's offset.
  function splitParts(text, offset) {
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

  function parseAction(part, fail, names) {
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

  // An action with no time starts when the one before it ends. If the first
  // actions have no time, they finish at the next fixed time, or at serving.
  function resolveStarts(actions, serveAt) {
    const firstTimed = actions.findIndex((a) => a.time !== null);
    const lead = firstTimed < 0 ? actions : actions.slice(0, firstTimed);
    const leadEnd = firstTimed < 0 ? serveAt : actions[firstTimed].time;
    let clock = leadEnd - lead.reduce((sum, a) => sum + a.duration, 0);
    return actions.map((a) => {
      const start = a.time !== null ? a.time : clock;
      clock = start + a.duration;
      return start;
    });
  }

  // A line across the whole plan, like "guests arrive 12:30" or "12:30 guests arrive".
  function parseMoment(text) {
    const last = text.match(new RegExp(`^([^:]+?)(?:\\s*:\\s*|\\s+|(?<=${UNSPACED}))(${CLOCK})$`, 'i'));
    if (last) return { name: last[1], clock: last[2] };
    const first = text.match(new RegExp(`^(${CLOCK})(?:\\s+|(?=${UNSPACED}))(.+)$`, 'i'));
    if (first && !new RegExp(DURATION, 'i').test(first[2])) return { name: first[2], clock: first[1] };
    return null;
  }

  // The time everything counts back to: "> serve 14:00". Any name will do.
  function parseServe(text) {
    const clock = text.match(new RegExp(`(?<![\\w:])${CLOCK}`, 'i'));
    return clock && { name: text.replace(clock[0], '').replace(/\s+/g, ' ').trim().replace(/\s*:$/, ''), clock: clock[0] };
  }

  // Colours for the whole plan: "#default1", "#3 = tomato" or "#3 = #ff6347".
  function readSetting(text, plan) {
    const preset = text.match(/^#default(\d)$/i);
    if (preset) plan.defaultColour = Number(preset[1]);
    const swatch = text.match(/^#(\d)\s*=\s*(.+)$/);
    const value = swatch && Colours.parse(swatch[2]);
    if (value) plan.palette[swatch[1]] = value;
    return Boolean(preset || value);
  }

  // `names` are the words for things the plan leaves unnamed.
  function parsePlan(source, names = { step: 'Cook', serve: 'Serve' }) {
    const plan = {
      title: '', serveAt: DEFAULT_SERVE, serveName: names.serve, defaultColour: DEFAULT_COLOUR, palette: [...Colours.PALETTE],
      moments: [], dishes: [], errors: [],
    };
    const text = plainSymbols(source);
    let dish = null;
    let served = false;
    let started = false;
    let offset = 0;

    text.split('\n').forEach((line, i) => {
      const lineFrom = offset;
      offset += line.length + 1;
      const trimmed = line.trim();
      // Errors carry a code and details; the wording lives with the interface.
      const fail = (code, values = {}) => { plan.errors.push({ line: i + 1, code, values }); return null; };
      if (!trimmed) return;
      if (trimmed.startsWith('//')) return;
      const first = !started;
      started = true;

      const inDish = dish && /^\s/.test(line);
      if (trimmed.startsWith('#') && (!inDish || /^#(default|\d\s*=)/i.test(trimmed))) {
        if (!readSetting(trimmed, plan)) fail('badSetting', { text: trimmed });
        return;
      }
      if (trimmed.startsWith('>')) {
        const serve = parseServe(trimmed.slice(1));
        const time = serve && parseClock(serve.clock);
        if (served) fail('twoServes');
        else if (!serve) fail('serveTime');
        else if (time === null) fail('badTime', { text: serve.clock });
        else {
          plan.serveAt = time;
          if (serve.name) plan.serveName = capitalise(serve.name);
          served = true;
        }
        return;
      }

      let body = line;
      let bodyFrom = lineFrom;
      if (!inDish) {
        const moment = parseMoment(trimmed);
        if (moment) {
          const time = parseClock(moment.clock);
          if (time === null) fail('badTime', { text: moment.clock });
          else plan.moments.push({ name: capitalise(moment.name), time, key: `line/${moment.name}/${plan.moments.length}` });
          return;
        }
        const colon = line.indexOf(':');
        if (first && colon < 0) {
          plan.title = source.slice(lineFrom, lineFrom + line.length).trim();
          return;
        }
        if (colon < 1 || /^\s*\d{1,2}:\d{2}/.test(line)) {
          fail('noDish', { text: trimmed });
          return;
        }
        dish = { name: source.slice(lineFrom, lineFrom + colon).trim(), line: i + 1, lines: [], parts: [], actions: [] };
        plan.dishes.push(dish);
        body = line.slice(colon + 1);
        bodyFrom = lineFrom + colon + 1;
      }
      dish.lines.push({ from: lineFrom, to: lineFrom + line.length });
      for (const part of splitParts(body, bodyFrom)) {
        const action = parseAction(part, fail, names);
        if (action) dish.actions.push({ ...action, line: i + 1 });
        dish.parts.push({ from: part.from, to: part.from + part.text.length, line: dish.lines.length - 1, index: action ? dish.actions.length - 1 : null });
      }
    });

    plan.dishes.forEach((d, di) => {
      const starts = resolveStarts(d.actions, plan.serveAt);
      const seen = {};
      d.actions.forEach((a, ai) => {
        a.id = `${di}.${ai}`;
        a.dish = d.name;
        // Names the step for ticking off, so ticks survive other dishes changing.
        seen[a.name] = (seen[a.name] || 0) + 1;
        a.key = `${d.name}/${a.name}/${seen[a.name]}`;
        a.colour ??= plan.defaultColour;
        a.start = starts[ai];
        a.end = a.start + a.duration;
        if (a.start < 0 || a.end > DAY) {
          plan.errors.push({ line: a.line, code: 'pastMidnight', values: { dish: d.name, step: a.name } });
        }
      });
    });
    plan.errors.sort((a, b) => a.line - b.line);
    return plan;
  }

  const allActions = (plan) => plan.dishes.flatMap((d) => d.actions);

  function splice(text, edits) {
    return [...edits].sort((a, b) => b.from - a.from)
      .reduce((out, e) => out.slice(0, e.from) + e.text + out.slice(e.to), text);
  }

  // Everything that should move when these ids are dragged, including locks.
  function movingSet(plan, ids) {
    const tags = new Set(allActions(plan).filter((a) => ids.has(a.id) && a.tag).map((a) => a.tag));
    return new Set(allActions(plan).filter((a) => ids.has(a.id) || tags.has(a.tag)).map((a) => a.id));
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

  function moveActions(text, plan, ids, delta) {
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
  function removeItems(text, plan, dishes, ids) {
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

  function setDuration(text, plan, id, duration) {
    const dish = plan.dishes.find((d) => d.actions.some((a) => a.id === id));
    const action = dish.actions.find((a) => a.id === id);
    if (duration === action.duration) return text;
    const edits = [{ ...action.durationRange, text: formatDuration(duration) }];
    // Pin a line that was counting back from serving, so its start stays put.
    const first = dish.actions[0];
    if (first.time === null) edits.push({ from: first.from, to: first.from, text: `${formatClock(first.start)} ` });
    return splice(text, edits);
  }

  function setTag(text, plan, ids, tag) {
    const edits = [];
    for (const a of allActions(plan)) {
      if (!ids.has(a.id)) continue;
      if (a.tagRange) {
        edits.push(tag ? { ...a.tagRange, text: `!${tag}` } : { from: a.tagRange.from - (a.tagRange.from > a.from ? 1 : 0), to: a.tagRange.to, text: '' });
      } else if (tag) {
        edits.push({ from: a.to, to: a.to, text: ` !${tag}` });
      }
    }
    return splice(text, edits);
  }

  // A short random name for a new lock. No vowels, so it never spells a word.
  function nextTag(plan, random = Math.random) {
    const letters = 'bcdfghjkmnpqrstvwxz';
    const used = new Set(allActions(plan).map((a) => a.tag));
    for (let tries = 0; ; tries++) {
      const length = 3 + Math.floor(tries / 50);
      const tag = Array.from({ length }, () => letters[Math.floor(random() * letters.length)]).join('');
      if (!used.has(tag)) return tag;
    }
  }

  // Nearest whole step of the clock, so 5-minute steps land on :00, :05, :10.
  const snapTime = (time, step) => Math.round(time / step) * step;

  // Moves in whole steps and reports any edge the moved actions line up with.
  function snapMove(plan, ids, anchorId, raw, step) {
    const moving = allActions(plan).filter((a) => ids.has(a.id));
    const still = allActions(plan).filter((a) => !ids.has(a.id));
    const targets = [plan.serveAt, ...plan.moments.map((m) => m.time), ...still.flatMap((a) => [a.start, a.end])];
    const anchor = moving.find((a) => a.id === anchorId);
    const low = -Math.min(...moving.map((a) => a.start));
    const high = DAY - 1 - Math.max(...moving.map((a) => a.end));
    const delta = Math.max(low, Math.min(high, snapTime(anchor.start + raw, step) - anchor.start));
    const guide = targets.find((t) => moving.some((a) => a.start + delta === t || a.end + delta === t));
    return { delta, guide: guide === undefined ? null : guide };
  }

  function runningOrder(plan) {
    const events = [];
    for (const dish of plan.dishes) {
      for (const a of dish.actions) {
        const { key } = a;
        events.push({ key, time: a.start, type: 'start', dish: dish.name, step: a.name, duration: a.duration, end: a.end });
        a.reminders.forEach((r, i) => events.push({ key: `${key}/${i}`, time: a.start + r.offset, type: 'reminder', dish: dish.name, step: r.name }));
        // The next step already says "stop this one" when it follows directly.
        if (!dish.actions.some((b) => b.start === a.end)) {
          events.push({ key: `${key}/end`, time: a.end, type: 'end', dish: dish.name, step: a.name });
        }
      }
    }
    for (const m of plan.moments) events.push({ key: m.key, time: m.time, type: 'moment', name: m.name });
    events.push({ key: 'serve', time: plan.serveAt, type: 'serve', name: plan.serveName });
    return events.sort((x, y) => x.time - y.time);
  }

  function timeWindow(plan, padding) {
    const actions = allActions(plan);
    const moments = plan.moments.map((m) => m.time);
    const from = Math.min(plan.serveAt - 60, ...moments, ...actions.map((a) => a.start));
    const to = Math.max(plan.serveAt, ...moments, ...actions.map((a) => a.end));
    return {
      from: Math.max(0, Math.floor((from - padding) / 30) * 30),
      to: Math.min(DAY, Math.ceil((to + padding) / 30) * 30),
    };
  }

  return {
    DURATION, parseDuration, parseClock, formatClock, formatDuration, parsePlan, splitParts, allActions, movingSet,
    moveActions, removeItems, setDuration, setTag, nextTag, snapTime, snapMove, runningOrder, timeWindow,
  };
});
