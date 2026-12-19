// The plan text is the single source of truth. This turns it into dishes with
// timed actions, noting where in the text each piece came from.
import { PALETTE, parseColour } from './colours.js';
import { capitalise, parseStep, splitParts } from './step.js';
import { CLOCK, DAY, DURATION, UNSPACED, parseClock, plainSymbols } from './units.js';

const DEFAULT_SERVE = 14 * 60;
const DEFAULT_COLOUR = 1;

// An action with no time starts when the one before it ends. If the first
// actions have no time, they finish at the next fixed time, or at serving.
export function resolveStarts(actions, serveAt) {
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
function readServe(text, plan, fail, names) {
  const clock = text.match(new RegExp(`(?<![\\w:])${CLOCK}`, 'i'))?.[0];
  const time = clock && parseClock(clock);
  if (plan.serveName !== null) fail('twoServes');
  else if (!clock) fail('serveTime');
  else if (time === null) fail('badTime', { text: clock });
  else {
    const name = text.replace(clock, '').replace(/\s+/g, ' ').trim().replace(/\s*:$/, '');
    plan.serveAt = time;
    plan.serveName = name ? capitalise(name) : names.serve;
  }
}

// Colours for the whole plan: "#default1", "#3 = tomato" or "#3 = #ff6347".
function readSetting(text, plan, fail) {
  const preset = text.match(/^#default(\d)$/i);
  const swatch = text.match(/^#(\d)\s*=\s*(.+)$/);
  const colour = swatch && parseColour(swatch[2]);
  if (preset) plan.defaultColour = Number(preset[1]);
  else if (colour) plan.palette[swatch[1]] = colour;
  else fail('badSetting', { text });
}

// Reads the steps on one line of a dish, starting after its name if it has one.
function readSteps(dish, line, start, fail, names) {
  dish.lines.push({ from: line.from, to: line.from + line.text.length });
  for (const part of splitParts(line.text.slice(start), line.from + start)) {
    const action = parseStep(part, fail, names);
    if (action) dish.actions.push({ ...action, line: line.number });
    dish.parts.push({
      from: part.from, to: part.from + part.text.length, line: dish.lines.length - 1, index: action ? dish.actions.length - 1 : null,
    });
  }
}

// Works out when each step runs, and gives it an id and a lasting key.
function schedule(dish, di, plan) {
  const starts = resolveStarts(dish.actions, plan.serveAt);
  const seen = {};
  dish.actions.forEach((a, ai) => {
    a.id = `${di}.${ai}`;
    a.dish = dish.name;
    // Names the step for ticking off, so ticks survive other dishes changing.
    seen[a.name] = (seen[a.name] ?? 0) + 1;
    a.key = `${dish.name}/${a.name}/${seen[a.name]}`;
    a.colour ??= plan.defaultColour;
    a.start = starts[ai];
    a.end = a.start + a.duration;
    if (a.start < 0 || a.end > DAY) {
      plan.errors.push({ line: a.line, code: 'pastMidnight', values: { dish: dish.name, step: a.name } });
    }
  });
}

// Every line that says something, with its place in the text. `raw` is as
// typed; `text` has plain symbols, at the same positions.
function readLines(source) {
  let from = 0;
  return source.split('\n').map((raw, i) => {
    const line = { number: i + 1, from, raw, text: plainSymbols(raw) };
    from += raw.length + 1;
    return line;
  }).filter(({ text }) => text.trim() && !text.trim().startsWith('//'));
}

// `names` are the words for things the plan leaves unnamed.
export function parsePlan(source, names = { step: 'Cook', serve: 'Serve' }) {
  const plan = {
    title: '', serveAt: DEFAULT_SERVE, serveName: null, defaultColour: DEFAULT_COLOUR, palette: [...PALETTE],
    moments: [], dishes: [], errors: [],
  };
  let dish = null;

  readLines(source).forEach((line, i) => {
    const text = line.text.trim();
    const indented = dish && /^\s/.test(line.text);
    // Errors carry a code and details; the wording lives with the interface.
    const fail = (code, values = {}) => { plan.errors.push({ line: line.number, code, values }); return null; };

    if (text.startsWith('>')) return readServe(text.slice(1), plan, fail, names);
    // An indented step may start with its colour, like "#3 prep 30m".
    if (text.startsWith('#') && (!indented || /^#(default|\d\s*=)/i.test(text))) return readSetting(text, plan, fail);
    if (indented) return readSteps(dish, line, 0, fail, names);

    const moment = parseMoment(text);
    if (moment) {
      const time = parseClock(moment.clock);
      if (time === null) return fail('badTime', { text: moment.clock });
      return plan.moments.push({ name: capitalise(moment.name), time, key: `line/${moment.name}/${plan.moments.length}` });
    }

    const colon = line.text.indexOf(':');
    if (i === 0 && colon < 0) {
      plan.title = line.raw.trim();
      return null;
    }
    if (colon < 1 || /^\d{1,2}:\d{2}/.test(text)) return fail('noDish', { text });
    dish = { name: line.raw.slice(0, colon).trim(), line: line.number, lines: [], parts: [], actions: [] };
    plan.dishes.push(dish);
    return readSteps(dish, line, colon + 1, fail, names);
  });

  plan.serveName ??= names.serve;
  plan.dishes.forEach((d, di) => schedule(d, di, plan));
  plan.errors.sort((a, b) => a.line - b.line);
  return plan;
}
