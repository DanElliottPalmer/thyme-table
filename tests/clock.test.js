import test from 'node:test';
import assert from 'node:assert/strict';
import { displayDay, setLocale } from '../src/i18n/index.js';
import { dayNames } from '../src/ui/day-names.js';
import { nowInPlan } from '../src/ui/clock.js';
import { readPlan } from './read-plan.js';

function nowAt(context, year, month, day, hour, minute) {
  context.mock.timers.enable({ apis: ['Date'], now: new Date(year, month - 1, day, hour, minute) });
}

test('one date is enough to know every day', () => {
  const plan = readPlan('--- Christmas Eve\n---\n--- Boxing Day 2026-12-26\n---');
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(dayNames(plan), ['Christmas Eve', 'Friday 25 December', 'Boxing Day', 'Sunday 27 December']);
  const newYear = readPlan('--- 2026-12-31\n---');
  assert.deepEqual(dayNames(newYear), ['Thursday 31 December', 'Friday 1 January']);
  setLocale('fr-FR');
  assert.equal(displayDay(newYear.days[0].date), 'jeudi 31 décembre');
  setLocale('en-GB');
});

test('days with no name or date are numbered, unless there is only one', () => {
  assert.deepEqual(dayNames(readPlan('---\n--- Friday')), ['Day 1', 'Friday']);
  assert.deepEqual(dayNames(readPlan('A: boil 5m')), ['']);
});

test('the current time falls on the right day', (context) => {
  nowAt(context, 2026, 12, 25, 0, 30);
  assert.equal(nowInPlan(readPlan('--- 2026-12-24\n---')), 1440 + 30);
  assert.equal(nowInPlan(readPlan('---\n--- 2026-12-24')), 2 * 1440 + 30);
  assert.equal(nowInPlan(readPlan('--- 2026-12-26')), 30 - 1440);
  assert.equal(nowInPlan(readPlan('A: boil 5m')), 30);
  assert.equal(nowInPlan(readPlan('---\n---')), null);
});

test('without dates, a day named after the weekday is today', (context) => {
  nowAt(context, 2026, 12, 25, 9, 30);
  const christmas = '--- Thursday\nTurkey: 18:00 salt 5m\n--- Friday\n> serve 14:00\nTurkey: roast 3h';
  assert.equal(nowInPlan(readPlan(christmas)), 1440 + 9 * 60 + 30);
  assert.equal(nowInPlan(readPlan('--- jeudi\n--- Vendredi soir')), 1440 + 9 * 60 + 30);
  assert.equal(nowInPlan(readPlan('--- Friday\n--- Friday')), null);
  assert.equal(nowInPlan(readPlan('--- Fridays\n--- Saturday')), null);
});
