import test from 'node:test';
import assert from 'node:assert/strict';
import { moveSteps, removeItems, setDuration } from '../src/plan/edits.js';
import { allSteps, findMove, longestWindow, rowsOnDay, runningOrder, timeWindow, withMovingSteps } from '../src/plan/queries.js';
import { formatClock } from '../src/syntax/units.js';
import { readPlan } from './read-plan.js';

const SOURDOUGH = `Sourdough
> eat 11:00

--- Thursday
Starter: 09:00 feed 10m, 21:00 feed 10m

--- Friday
Starter: 09:00 feed 10m
Dough: 17:00 mix 30m, prove 4h (fold @1h), 22:00 shape 15m, chill 10h, warm up 15m

--- Saturday
baker wakes 08:00
Bread: heat oven 45m, bake 45m, cool 1h`;

function dayAndTime(time) {
  return `${Math.floor(time / 1440)} ${formatClock(time)}`;
}

function times(text) {
  return allSteps(readPlan(text)).map(({ name, start, end }) => `${name} ${dayAndTime(start)}-${dayAndTime(end)}`);
}

test('steps run on across days, and only the last counts back from serving', () => {
  const plan = readPlan(SOURDOUGH);
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(plan.days.map(({ name }) => name), ['Thursday', 'Friday', 'Saturday']);
  assert.equal(dayAndTime(plan.serveAt), '2 11:00');
  assert.equal(dayAndTime(plan.moments[0].time), '2 08:00');
  assert.deepEqual(times(SOURDOUGH), [
    'Feed 0 09:00-0 09:10', 'Feed 0 21:00-0 21:10', 'Feed 1 09:00-1 09:10',
    'Mix 1 17:00-1 17:30', 'Prove 1 17:30-1 21:30', 'Shape 1 22:00-1 22:15', 'Chill 1 22:15-2 08:15', 'Warm up 2 08:15-2 08:30',
    'Heat oven 2 08:30-2 09:15', 'Bake 2 09:15-2 10:00', 'Cool 2 10:00-2 11:00',
  ]);
});

test('anything before the first day line is a day of its own', () => {
  assert.equal(readPlan('A: boil 5m').days.length, 1);
  assert.equal(readPlan('Title\n#default2\n---\nA: boil 5m').days.length, 1);
  assert.equal(readPlan('A: 09:00 boil 5m\n---\nA: boil 5m').days.length, 2);
  assert.equal(readPlan('---\n---\n---').days.length, 3);
});

test('each day has its own ticks, which an earlier day leaves alone', () => {
  const before = allSteps(readPlan(SOURDOUGH)).map(({ key }) => key);
  assert.equal(new Set(before).size, before.length);
  const after = allSteps(readPlan(SOURDOUGH.replace('--- Thursday', '---\nStarter: 09:00 feed 5m\n--- Thursday'))).map(({ key }) => key);
  assert.deepEqual(after.slice(1), before);
  assert.equal(before.at(-1), 'Bread/Cool/1');
});

test('the timeline covers each day, with only the edge of an overnight step', () => {
  const plan = readPlan(SOURDOUGH);
  const windows = plan.days.map((_, day) => timeWindow(plan, day, 0)).map(({ from, to }) => `${dayAndTime(from)}-${dayAndTime(to)}`);
  assert.deepEqual(windows, ['0 09:00-0 21:30', '1 09:00-1 23:30', '2 07:00-2 11:00']);
  const empty = readPlan('A: 23:00 rest 1h\n---\n---');
  assert.deepEqual(timeWindow(empty, 0, 30), { from: 1350, to: 1440 });
  assert.deepEqual(timeWindow(empty, 1, 0), { from: 1440 + 540, to: 1440 + 1020 });
});

test('overnight steps show on both days, next to the same dish if it is back', () => {
  const plan = readPlan(SOURDOUGH);
  const rows = plan.days.map((_, day) => rowsOnDay(plan, day).map(({ name, steps }) => `${name}: ${steps.map((step) => step.name).join(', ')}`));
  assert.deepEqual(rows, [['Starter: Feed, Feed'], ['Starter: Feed', 'Dough: Mix, Prove, Shape, Chill'], ['Dough: Chill, Warm up', 'Bread: Heat oven, Bake, Cool']]);
  const sameDish = readPlan('Dough: 22:00 chill 10h\n---\nOven: heat 5m\nDough: 09:00 bake 1h');
  assert.deepEqual(rowsOnDay(sameDish, 1).map(({ name, steps }) => [name, steps.length]), [['Oven', 1], ['Dough', 2]]);
});

test('every event is in the running order of exactly one day', () => {
  const plan = readPlan(SOURDOUGH);
  const orders = plan.days.map((_, day) => runningOrder(plan, day).map(({ name, step, type }) => `${type} ${step ?? name}`));
  assert.deepEqual(orders[2], ['moment Baker wakes', 'start Warm up', 'end Warm up', 'start Heat oven', 'start Bake', 'start Cool', 'end Cool', 'serve Eat']);
  assert.ok(orders[1].includes('start Chill'));
  const midnight = readPlan('A: 23:00 rest 1h\n---\nB: 23:00 rest 1h');
  assert.deepEqual([0, 1].map((day) => runningOrder(midnight, day).filter(({ type }) => type === 'end').length), [1, 1]);
});

test('a step after an overnight one moves with it, and so do its locks', () => {
  const plan = readPlan(SOURDOUGH);
  assert.deepEqual([...withMovingSteps(plan, new Set(['2.4']))].sort(), ['2.3', '2.4']);
  assert.deepEqual([...withMovingSteps(plan, new Set(['2.2']))], ['2.2']);
  const locked = readPlan(SOURDOUGH.replace('feed 10m, 21:00', 'feed 10m !a, 21:00').replace('chill 10h', 'chill 10h !a'));
  assert.deepEqual([...withMovingSteps(locked, new Set(['2.4']))].sort(), ['0.0', '2.3', '2.4']);
});

test('every move on every day lands where asked and leaves the rest', () => {
  const plan = readPlan(SOURDOUGH);
  const all = allSteps(plan);
  for (let mask = 1; mask < 1 << all.length; mask += 1) {
    const ids = withMovingSteps(plan, new Set(all.filter((_, index) => mask & (1 << index)).map(({ id }) => id)));
    for (const delta of [-35, 35]) {
      const after = allSteps(readPlan(moveSteps(SOURDOUGH, plan, ids, delta)));
      assert.deepEqual(after.map(({ start }) => start), all.map(({ id, start }) => start + (ids.has(id) ? delta : 0)));
    }
  }
});

test('steps can be moved up to the edges of their own day', () => {
  const plan = readPlan(SOURDOUGH);
  assert.equal(findMove(plan, new Set(['1.0']), '1.0', -9999, 1).delta, -540);
  assert.equal(findMove(plan, new Set(['1.0']), '1.0', 9999, 1).delta, 899);
  assert.equal(findMove(plan, new Set(['2.3', '2.4']), '2.3', 9999, 1).delta, 104);
});

test('resizing an overnight step pushes what follows it', () => {
  const plan = readPlan(SOURDOUGH);
  assert.ok(times(setDuration(SOURDOUGH, plan, '2.3', 630)).includes('Warm up 2 08:45-2 09:00'));
});

test('deleting a day\'s steps leaves every other step where it was', () => {
  const plan = readPlan(SOURDOUGH);
  for (const step of allSteps(plan).filter(({ name }) => name !== 'Chill')) {
    const after = readPlan(removeItems(SOURDOUGH, plan, new Set(), new Set([step.id])));
    assert.deepEqual(after.errors, []);
    assert.deepEqual(allSteps(after).map(({ start }) => start), allSteps(plan).filter(({ id }) => id !== step.id).map(({ start }) => start), step.name);
  }
});

test('days share the scale of the longest one', () => {
  const plan = readPlan('---\nDough: 18:00 mix 30m\n---\n> lunch 13:00\nDough: 08:00 shape 30m, 12:00 bake 1h');
  const windows = plan.days.map((_, day) => timeWindow(plan, day, 0));
  assert.equal(longestWindow(windows), 5 * 60);
});
