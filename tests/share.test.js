const test = require('node:test');
const assert = require('node:assert/strict');
const Share = require('../src/share.js');

const SAMPLE = (() => { global.window = {}; require('../src/sample.js'); return global.window.SAMPLE_PLAN; })();

test('plans survive the trip through a link', async () => {
  for (const text of [SAMPLE, '', 'Crème brûlée: chill 2h 🎄\n\tPeas: boil 5m']) {
    const hash = await Share.encode(text);
    assert.match(hash, /^#plan=[\w-]*$/);
    assert.equal(await Share.decode(hash), text);
  }
});

test('links are shorter than the plan', async () => {
  const { length } = await Share.encode(SAMPLE);
  assert.ok(length < SAMPLE.length * 0.8, `${length} of ${SAMPLE.length}`);
});

test('other fragments are ignored and damaged links are refused', async () => {
  assert.equal(await Share.decode(''), null);
  assert.equal(await Share.decode('#elsewhere'), null);
  const hash = await Share.encode(SAMPLE);
  await assert.rejects(Share.decode(hash.slice(0, -40)));
  await assert.rejects(Share.decode('#plan=%%%'));
});
