import test from 'node:test';
import assert from 'node:assert/strict';
import SAMPLE from '../src/sample.js';
import { decodePlan, encodePlan } from '../src/storage/link.js';

test('plans survive the trip through a link', async () => {
  for (const text of [SAMPLE, '', 'Crème brûlée: chill 2h 🎄\n\tPeas: boil 5m']) {
    const encoded = await encodePlan(text);
    assert.match(encoded, /^[\w-]*$/);
    assert.equal(await decodePlan(encoded), text);
  }
});

test('links are shorter than the plan', async () => {
  const { length } = await encodePlan(SAMPLE);
  assert.ok(length < SAMPLE.length * 0.8, `${length} of ${SAMPLE.length}`);
});

test('damaged links are refused', async () => {
  const encoded = await encodePlan(SAMPLE);
  await assert.rejects(decodePlan(encoded.slice(0, -40)));
  await assert.rejects(decodePlan('%%%'));
  await assert.rejects(decodePlan(''));
});
