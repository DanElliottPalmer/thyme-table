import test from 'node:test';
import assert from 'node:assert/strict';
import { readLanguage, readTextWidth, writeTextWidth } from '../src/storage/saved.js';

test('the width of the text is read from its own cookie', () => {
  globalThis.document = { cookie: 'food-prep-schedule.language=fr-FR; food-prep-schedule.text-width=420' };
  assert.equal(readTextWidth(), 420);
  assert.equal(readLanguage(), 'fr-FR');
});

test('a missing, damaged or blocked cookie means no saved width', () => {
  for (const cookie of ['', 'food-prep-schedule.text-width=', 'food-prep-schedule.text-width=wide']) {
    globalThis.document = { cookie };
    assert.equal(readTextWidth(), null, cookie);
  }
  globalThis.document = { get cookie() { throw new Error('blocked'); }, set cookie(value) { throw new Error('blocked'); } };
  assert.equal(readTextWidth(), null);
  assert.doesNotThrow(() => writeTextWidth(400));
});
