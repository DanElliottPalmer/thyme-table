import { parse } from '../syntax/parser.js';
import { MINUTES_IN_DAY } from '../syntax/units.js';
import { PALETTE } from './colours.js';

const DEFAULT_SERVE = 14 * 60;
const DEFAULT_COLOUR = 1;
const DEFAULT_NAMES = { step: 'Cook', serve: 'Serve' };

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function totalDuration(steps) {
  return steps.reduce((total, step) => total + step.duration, 0);
}

// A step with no time starts when the one before it ends. If the first steps
// have no time, they finish at the next fixed time, or at serving.
export function resolveStarts(steps, serveAt) {
  const firstTimed = steps.findIndex((step) => step.time !== null);
  const untimed = firstTimed < 0 ? steps : steps.slice(0, firstTimed);
  const deadline = firstTimed < 0 ? serveAt : steps[firstTimed].time;
  let clock = deadline - totalDuration(untimed);
  return steps.map((step) => {
    const start = step.time ?? clock;
    clock = start + step.duration;
    return start;
  });
}

function resolveReminders(node) {
  return node.reminders
    .map(({ name, minutes, fromEnd }) => ({ name: capitalise(name), offset: fromEnd ? node.duration.value - minutes : minutes }))
    .sort((left, right) => left.offset - right.offset);
}

function scheduleSteps(dishNode, dishIndex, plan, names) {
  const nodes = dishNode.lines.flatMap((line) => line.parts).filter((part) => part.type === 'step');
  const timings = nodes.map((node) => ({ time: node.time?.value ?? null, duration: node.duration.value }));
  const starts = resolveStarts(timings, plan.serveAt);
  const timesUsed = new Map();

  return nodes.map((node, index) => {
    const name = capitalise(node.name || names.step);
    const count = (timesUsed.get(name) ?? 0) + 1;
    timesUsed.set(name, count);
    const { time, duration } = timings[index];
    return {
      id: `${dishIndex}.${index}`,
      // Ticks are saved against this, so unlike the id it mustn't change when
      // other dishes come and go.
      key: `${dishNode.name}/${name}/${count}`,
      dish: dishNode.name,
      name,
      time,
      duration,
      start: starts[index],
      end: starts[index] + duration,
      colour: node.colour?.value ?? plan.defaultColour,
      hasOwnColour: node.colour !== null,
      lock: node.lock?.value ?? null,
      reminders: resolveReminders(node),
      node,
    };
  });
}

function outsideDay(step) {
  if (step.start < 0) return 'beforeMidnight';
  if (step.end > MINUTES_IN_DAY) return 'pastMidnight';
  return null;
}

function scheduleErrors(dishes) {
  return dishes.flatMap((dish) => dish.steps).filter(outsideDay).map((step) => ({
    line: step.node.line,
    range: step.node.range,
    code: outsideDay(step),
    values: { dish: step.dish, step: step.name },
  }));
}

export function parsePlan(source, names = DEFAULT_NAMES) {
  const { nodes, errors } = parse(source);

  function nodesOf(type) {
    return nodes.filter((node) => node.type === type);
  }

  const [title] = nodesOf('title');
  const [serve] = nodesOf('serve');
  const palette = [...PALETTE];
  for (const { number, colour } of nodesOf('palette')) palette[number] = colour;

  const plan = {
    title: title?.text ?? '',
    serveAt: serve?.time ?? DEFAULT_SERVE,
    serveName: capitalise(serve?.name || names.serve),
    defaultColour: nodesOf('default').at(-1)?.number ?? DEFAULT_COLOUR,
    palette,
    moments: nodesOf('moment').map(({ name, time }, index) => ({ name: capitalise(name), time, key: `line/${name}/${index}` })),
  };
  const dishes = nodesOf('dish').map((node, index) => ({ name: node.name, node, steps: scheduleSteps(node, index, plan, names) }));
  const allErrors = [...errors, ...scheduleErrors(dishes)].sort((left, right) => left.line - right.line);
  return { ...plan, dishes, errors: allErrors };
}
