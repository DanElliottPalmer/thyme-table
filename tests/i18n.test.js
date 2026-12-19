import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as I18n from '../src/i18n/index.js';
import { readPlan } from './read-plan.js';

const root = new URL('../', import.meta.url);

function read(file) {
  return fs.readFileSync(new URL(file, root), 'utf8');
}

const english = I18n.locales['en-GB'];

function readAll(folder) {
  const files = fs.readdirSync(new URL(folder, root), { recursive: true }).filter((file) => file.endsWith('.js'));
  return files.map((file) => read(`${folder}${file}`)).join('\n');
}

function captures(text, pattern) {
  return [...text.matchAll(pattern)].map(([, captured]) => captured);
}

test('every message used exists, and every message is used', () => {
  const inPage = captures(read('index.html'), /data-i18n(?:-[\w-]+)?="([^"]+)"/g);
  const inCode = captures(readAll('src/ui/') + read('src/i18n/index.js'), /'((?:app|plan|plans|example|menu|announce|toolbar|status|timeline|sheet|schedule|view|panel|day|duration|error)\.[\w.]+)'/g);
  // Error codes are plain words, so tests/syntax.test.js checks each has a message.
  const inParser = captures(readAll('src/syntax/') + read('src/plan/schedule.js'), /'(\w+)'/g)
    .map((code) => `error.${code}`).filter((key) => key in english);
  assert.deepEqual([...new Set([...inPage, ...inCode, ...inParser])].sort(), Object.keys(english).sort());
});

function holes(text) {
  return (text.match(/\{\w+\}/g) ?? []).sort();
}

test('every language has the same messages and placeholders as British English', () => {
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
  assert.equal(I18n.displayTime(0), '00:00');
  assert.equal(I18n.displayTime(9 * 60 + 5), '09:05');
  assert.equal(I18n.displayTime(14 * 60), '14:00');
  assert.deepEqual([5, 60, 135].map(I18n.displayDuration), ['5m', '1h', '2h 15m']);
  assert.equal(I18n.translate('timeline.selectDish', { dish: '{odd} $& name' }), 'Select all of {odd} $& name');
});

test('switching language changes wording, times and durations', () => {
  I18n.setLocale('fr-FR');
  assert.equal(I18n.translate('toolbar.undo'), 'Annuler');
  assert.equal(I18n.displayTime(14 * 60 + 5), '14:05');
  assert.equal(I18n.displayDuration(135), '2\u00a0h 15\u00a0min');
  I18n.setLocale('en-GB');
  assert.equal(I18n.translate('toolbar.undo'), 'Undo');
});

test('examples in the help are valid plans in every language', () => {
  const titled = ['sequence', 'start', 'moment', 'serve', 'day', 'note', 'palette', 'default'];
  for (const [name, messages] of Object.entries(I18n.locales)) {
    for (const key of Object.keys(messages).filter((other) => /^help\..*\.example$/.test(other))) {
      const isWholeLine = titled.includes(key.split('.')[1]);
      const line = isWholeLine ? messages[key] : `A: ${messages[key]}`;
      assert.deepEqual(readPlan(`Title\n${line}`).errors, [], `${name} ${line}`);
    }
  }
});

test('the example for an empty plan is a valid plan in every language', () => {
  for (const [name, messages] of Object.entries(I18n.locales)) {
    const plan = readPlan(messages['starter.example']);
    assert.deepEqual(plan.errors, [], name);
    assert.equal(plan.dishes.length, 2, name);
    assert.equal(plan.serveAt, 13 * 60, name);
  }
});
