const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../src/locales/en-GB.js');
const I18n = require('../src/i18n.js');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const english = globalThis.Locales['en-GB'];

test('every message used exists, and every message is used', () => {
  const html = read('index.html');
  const code = ['app', 'sheet', 'timeline', 'i18n'].map((f) => read(`src/${f}.js`)).join('\n');
  const used = new Set([...html.matchAll(/data-i18n(?:-[\w-]+)?="([^"]+)"/g)].map((m) => m[1]));
  for (const [, key] of code.matchAll(/'((?:app|plan|toolbar|status|timeline|sheet|duration|error)\.[\w.]+)'/g)) used.add(key);
  const parser = read('src/plan.js');
  for (const [, code2] of parser.matchAll(/fail\('(\w+)'|code: '(\w+)'/g)) if (code2) used.add(`error.${code2}`);
  for (const [, code2] of parser.matchAll(/code: '(\w+)'/g)) used.add(`error.${code2}`);
  assert.deepEqual([...used].sort(), Object.keys(english).sort());
});

test('every language has the same messages and placeholders as British English', () => {
  const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const [name, messages] of Object.entries(globalThis.Locales)) {
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(english).sort(), name);
    for (const key of Object.keys(english)) assert.deepEqual(holes(messages[key]), holes(english[key]), `${name} ${key}`);
  }
});

test('choosing a language', () => {
  const available = ['en-GB', 'fr-FR', 'pt-BR'];
  assert.equal(I18n.choose(['fr-FR', 'en-GB'], available), 'fr-FR');
  assert.equal(I18n.choose(['pt'], available), 'pt-BR');
  assert.equal(I18n.choose(['ja-JP', 'fr-CA'], available), 'fr-FR');
  assert.equal(I18n.choose(['ja-JP'], available), 'en-GB');
});

test('times, durations and filled-in wording', () => {
  assert.equal(I18n.clock(0), '00:00');
  assert.equal(I18n.clock(9 * 60 + 5), '09:05');
  assert.equal(I18n.clock(14 * 60), '14:00');
  assert.deepEqual([5, 60, 135].map(I18n.duration), ['5m', '1h', '2h 15m']);
  assert.equal(I18n.t('timeline.selectDish', { dish: '{odd} $& name' }), 'Select all of {odd} $& name');
});
