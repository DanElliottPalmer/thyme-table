import test from 'node:test';
import assert from 'node:assert/strict';
import { timeMarks } from '../src/ui/timeline/marks.js';

function marksAcross(hours, width) {
  const span = { from: 17 * 60 + 30, to: (17.5 + hours) * 60 };
  return timeMarks(span, width / (hours * 60));
}

test('time marks get closer together when there is room', () => {
  assert.deepEqual(marksAcross(1, 800), [1050, 1055, 1060, 1065, 1070, 1075, 1080, 1085, 1090, 1095, 1100, 1105, 1110]);
  assert.deepEqual(marksAcross(2, 600), [1050, 1065, 1080, 1095, 1110, 1125, 1140, 1155, 1170]);
  assert.deepEqual(marksAcross(4, 800), [1050, 1080, 1110, 1140, 1170, 1200, 1230, 1260, 1290]);
});

test('time marks fall on whole hours when a plan is long', () => {
  assert.deepEqual(marksAcross(4, 416), [1080, 1140, 1200, 1260]);
  assert.deepEqual(timeMarks({ from: 0, to: 24 * 60 }, 900 / (24 * 60)).map((time) => time / 60), [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24]);
});
