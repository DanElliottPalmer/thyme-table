import test from 'node:test';
import assert from 'node:assert/strict';
import SAMPLE from '../src/sample.js';
import { decodeLink, encodeLink } from '../src/storage/link.js';

test('plans survive the trip through a link', async () => {
  for (const text of [SAMPLE, '', 'Crème brûlée: chill 2h 🎄\n\tPeas: boil 5m']) {
    const hash = await encodeLink(text);
    assert.match(hash, /^#p=[\w-]*$/);
    assert.equal(await decodeLink(hash), text);
  }
});

test('links are shorter than the plan', async () => {
  const { length } = await encodeLink(SAMPLE);
  assert.ok(length < SAMPLE.length * 0.8, `${length} of ${SAMPLE.length}`);
});

test('other fragments are ignored and damaged links are refused', async () => {
  assert.equal(await decodeLink(''), null);
  assert.equal(await decodeLink('#elsewhere'), null);
  const hash = await encodeLink(SAMPLE);
  await assert.rejects(decodeLink(hash.slice(0, -40)));
  await assert.rejects(decodeLink('#p=%%%'));
});

test('links in the first syntax are converted', async () => {
  const hash = await encodeLink('# Xmas\nserve 13:00\nPeas: boil 5m (stir at 2m) #a');
  assert.equal(await decodeLink(hash.replace('#p=', '#plan=')), 'Xmas\n> serve 13:00\nPeas: boil 5m (stir @2m) !a');
});
