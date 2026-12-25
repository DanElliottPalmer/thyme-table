import test from 'node:test';
import assert from 'node:assert/strict';
import { fitDay } from '../src/ui/timeline/scale.js';
import { readPlan } from './read-plan.js';

const SOUP = readPlan('> serve 14:00\nSoup: simmer 2h');

test('the editor leaves half an hour free at each end, and the preview none', () => {
  assert.deepEqual(fitDay(SOUP, 0, 'editor', 2000).span, { from: 11.5 * 60, to: 14.5 * 60 });
  assert.deepEqual(fitDay(SOUP, 0, 'preview', 2000).span, { from: 12 * 60, to: 14 * 60 });
});

test('a day fills the room there is beside the names', () => {
  const { nameWidth, span, toPixels, width } = fitDay(SOUP, 0, 'preview', 1000);
  assert.equal(width, 1000);
  assert.equal(toPixels(span.from), 0);
  assert.equal(nameWidth + toPixels(span.to), 1000);
});

test('the editor grows wider than its room before an hour gets too small', () => {
  const { pixelsPerMinute, width } = fitDay(SOUP, 0, 'editor', 300);
  assert.equal(pixelsPerMinute * 60, 104);
  assert.ok(width > 300);
  assert.equal(fitDay(SOUP, 0, 'preview', 300).width, 300);
});

test('every day is drawn to the scale of the longest', () => {
  const plan = readPlan('---\nTurkey: 18:00 salt 5m\n---\n> serve 14:00\nTurkey: roast 5h');
  const [short, long] = [0, 1].map((day) => fitDay(plan, day, 'preview', 1000));
  assert.equal(short.pixelsPerMinute, long.pixelsPerMinute);
  assert.ok(short.span.to - short.span.from < long.span.to - long.span.from);
});
