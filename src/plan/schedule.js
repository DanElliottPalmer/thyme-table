import { parse } from '../syntax/parser.js';
import { formatClock, formatDate } from '../syntax/units.js';
import { PALETTE } from './colours.js';
import { firstDated, splitDays, startOfDay } from './days.js';

const DEFAULT_SERVE = 14 * 60;
const DEFAULT_COLOUR = 1;
const DEFAULT_START = 9 * 60;

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function totalDuration(steps) {
  return steps.reduce((total, step) => total + step.duration, 0);
}

// A step with no time starts when the one before it ends. If the first steps
// have no time, they finish at the next fixed time, or at serving. Only the last
// day has a serving time, so a dish on any other has a place to start instead.
export function resolveStarts(steps, { finishAt, startAt }) {
  const firstTimed = steps.findIndex((step) => step.time !== null);
  const untimed = firstTimed < 0 ? steps : steps.slice(0, firstTimed);
  const deadline = firstTimed < 0 ? finishAt : steps[firstTimed].time;
  let clock = deadline === undefined ? startAt : deadline - totalDuration(untimed);
  return steps.map((step) => {
    const start = step.time ?? clock;
    clock = start + step.duration;
    return start;
  });
}

function resolveReminders(node) {
  return node.reminders
    .map(({ fromEnd, minutes, name }) => ({ name: capitalise(name), offset: fromEnd ? node.duration.value - minutes : minutes }))
    .sort((left, right) => left.offset - right.offset);
}

function scheduleSteps({ anchor, day, node: dishNode }, dishIndex, plan, names) {
  const nodes = dishNode.lines.flatMap((line) => line.parts).filter((part) => part.type === 'step');
  const timings = nodes.map((node) => ({ duration: node.duration.value, time: node.time && startOfDay(day) + node.time.value }));
  const starts = resolveStarts(timings, anchor);
  // The same dish can come back on several days, each with its own ticks. Days
  // are counted from the end so that adding an earlier one changes none.
  const daysBefore = plan.days.length - 1 - day;
  const keyPrefix = daysBefore > 0 ? `-${daysBefore}/` : '';
  const timesUsed = new Map();

  return nodes.map((node, index) => {
    const name = capitalise(node.name || names.step);
    const count = (timesUsed.get(name) ?? 0) + 1;
    timesUsed.set(name, count);
    const { duration, time } = timings[index];
    return {
      colour: node.colour?.value ?? plan.defaultColour,
      day,
      dish: dishNode.name,
      duration,
      end: starts[index] + duration,
      hasOwnColour: node.colour !== null,
      id: `${dishIndex}.${index}`,
      // Ticks are saved against this, so unlike the id it mustn't change when
      // other dishes come and go.
      key: `${keyPrefix}${dishNode.name}/${name}/${count}`,
      lock: node.lock?.value ?? null,
      name,
      node,
      reminders: resolveReminders(node),
      start: starts[index],
      time,
    };
  });
}

function scheduleError(step, code, values = {}) {
  return { code, line: step.node.line, range: step.node.range, values: { dish: step.dish, step: step.name, ...values } };
}

function stepErrors(step, dayCount) {
  if (step.start < startOfDay(step.day)) return [scheduleError(step, 'beforeMidnight')];
  if (step.end > startOfDay(dayCount)) return [scheduleError(step, 'pastMidnight')];
  return [];
}

function dishErrors({ anchor, steps }, source, dayCount) {
  const errors = steps.flatMap((step) => stepErrors(step, dayCount));
  const needsTime = anchor.startAt !== undefined && steps.length > 0 && steps.every((step) => step.time === null);
  if (!needsTime) return errors;
  const { from, to } = steps[0].node.range;
  const text = source.slice(from, to);
  return [scheduleError(steps[0], 'dayNeedsTime', { fix: `${formatClock(DEFAULT_START)} ${text}`, text }), ...errors];
}

function dateErrors(days, source) {
  const first = days[firstDated(days)]?.node.line;
  return days.filter(({ date, node }) => node?.date && node.date.value !== date).map(({ date, node }) => {
    const { range } = node.date;
    const values = { first, fix: formatDate(date), text: source.slice(range.from, range.to) };
    return { code: 'datesDisagree', line: node.line, range, values };
  });
}

function scheduleDishes(plan, names) {
  const lastDay = plan.days.length - 1;
  const dishes = plan.days.flatMap(({ contents }, day) => contents.filter(({ type }) => type === 'dish').map((node) => {
    const anchor = day === lastDay ? { finishAt: plan.serveAt } : { startAt: startOfDay(day) + DEFAULT_START };
    return { anchor, day, name: node.name, node };
  }));
  return dishes.map((dish, index) => ({ ...dish, steps: scheduleSteps(dish, index, plan, names) }));
}

function readMoments(days) {
  const moments = days.flatMap(({ contents }, day) => contents
    .filter(({ type }) => type === 'moment')
    .map(({ name, time }) => ({ name, time: startOfDay(day) + time })));
  return moments.map(({ name, time }, index) => ({ key: `line/${name}/${index}`, name: capitalise(name), time }));
}

export function parsePlan(source, { examples, names }) {
  const { errors, nodes } = parse(source, examples);

  function nodesOf(type) {
    return nodes.filter((node) => node.type === type);
  }

  const [title] = nodesOf('title');
  const [serve] = nodesOf('serve');
  const palette = [...PALETTE];
  for (const { colour, number } of nodesOf('palette')) palette[number] = colour;

  const days = splitDays(nodes);

  const plan = {
    days,
    defaultColour: nodesOf('default').at(-1)?.number ?? DEFAULT_COLOUR,
    moments: readMoments(days),
    palette,
    serveAt: startOfDay(days.length - 1) + (serve?.time ?? DEFAULT_SERVE),
    serveName: capitalise(serve?.name || names.serve),
    title: title?.text ?? '',
  };
  const dishes = scheduleDishes(plan, names);
  const allErrors = [...errors, ...dateErrors(days, source), ...dishes.flatMap((dish) => dishErrors(dish, source, days.length))].sort((left, right) => left.line - right.line);
  return { ...plan, dishes, errors: allErrors };
}
