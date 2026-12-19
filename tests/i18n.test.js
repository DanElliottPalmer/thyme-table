import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as I18n from '../src/i18n/index.js';

const root = new URL('../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');
const readAll = (folder) => fs.readdirSync(new URL(folder, root), { recursive: true })
  .filter((file) => file.endsWith('.js')).map((file) => read(`${folder}${file}`)).join('\n');
const english = I18n.locales['en-GB'];

test('every message used exists, and every message is used', () => {
  const html = read('index.html');
  const code = readAll('src/ui/') + read('src/i18n/index.js');
  const used = new Set([...html.matchAll(/data-i18n(?:-[\w-]+)?="([^"]+)"/g)].map((m) => m[1]));
  for (const [, key] of code.matchAll(/'((?:app|plan|menu|announce|toolbar|status|timeline|sheet|duration|error)\.[\w.]+)'/g)) used.add(key);
  const errorCodes = /(?:report\([^']*|return |\? )'(\w+)'/g;
  const syntax = readAll('src/syntax/') + read('src/plan/schedule.js');
  for (const [, code] of syntax.matchAll(errorCodes)) if (`error.${code}` in english) used.add(`error.${code}`);
  for (const [, first, second] of syntax.matchAll(/fix \? '(\w+)' : '(\w+)'/g)) used.add(`error.${first}`).add(`error.${second}`);
  assert.deepEqual([...used].sort(), Object.keys(english).sort());
});

test('every language has the same messages and placeholders as British English', () => {
  const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const [name, messages] of Object.entries(I18n.locales)) {
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(english).sort(), name);
    for (const key of Object.keys(english)) assert.deepEqual(holes(messages[key]), holes(english[key]), `${name} ${key}`);
  }
});

test('choosing a language', () => {
  const available = ['en-GB', 'fr-FR', 'pt-BR'];
  assert.equal(I18n.chooseLocale(['fr-FR', 'en-GB'], available), 'fr-FR');
  assert.equal(I18n.chooseLocale(['pt'], available), 'pt-BR');
  assert.equal(I18n.chooseLocale(['ja-JP', 'fr-CA'], available), 'fr-FR');
  assert.equal(I18n.chooseLocale(['ja-JP'], available), 'en-GB');
});

test('times, durations and filled-in wording', () => {
  assert.equal(I18n.clock(0), '00:00');
  assert.equal(I18n.clock(9 * 60 + 5), '09:05');
  assert.equal(I18n.clock(14 * 60), '14:00');
  assert.deepEqual([5, 60, 135].map(I18n.duration), ['5m', '1h', '2h 15m']);
  assert.equal(I18n.t('timeline.selectDish', { dish: '{odd} $& name' }), 'Select all of {odd} $& name');
});
