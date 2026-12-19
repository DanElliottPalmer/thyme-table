import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { locales } from '../src/i18n/index.js';
import { setDuration } from '../src/plan/edits.js';
import { tokenise } from '../src/syntax/lexer.js';
import { parse } from '../src/syntax/parser.js';
import { language, readPlan } from './read-plan.js';

test('the lexer names each piece of a line and where it is', () => {
  const source = 'Turkey: 09:00 roast 1h 15m (foil off @-30m) #3 !kfm';
  const [{ tokens }] = tokenise(source);
  assert.deepEqual(tokens.map((token) => token.type),
    ['word', 'colon', 'clock', 'word', 'duration', 'open', 'word', 'word', 'beforeEnd', 'duration', 'close', 'colour', 'lock']);
  for (const token of tokens) assert.equal(source.slice(token.from, token.to), token.text);
});

test('the tree holds every part of a step with its place in the text', () => {
  const source = 'Feast\nPeas:\n  09:00 boil 5m #3 !a (stir @2m)';
  const [title, dish] = parse(source, language.examples).nodes;
  const [step] = dish.lines[1].parts;
  assert.deepEqual([title.text, dish.name, step.name], ['Feast', 'Peas', 'boil']);
  assert.deepEqual([step, step.time, step.duration, step.colour, step.lock, step.reminders[0]].map(({ range }) => source.slice(range.from, range.to)),
    ['09:00 boil 5m #3 !a (stir @2m)', '09:00', '5m', '#3', '!a', 'stir @2m']);
});

test('a line of dashes starts a day, however a phone writes it', () => {
  for (const dashes of ['---', '-----', '—', '—-', '——', '–--', '−−−', '－－－']) {
    const { nodes, errors } = parse(`Bread\n${dashes} Feed day: one\nStarter: 09:00 feed 10m\n${dashes}`, language.examples);
    assert.deepEqual(errors, [], dashes);
    assert.deepEqual(nodes.map(({ type, name }) => [type, name]), [['title', undefined], ['day', 'Feed day: one'], ['dish', 'Starter'], ['day', '']], dashes);
  }
  const { nodes } = parse('A: boil 5m\n--- Friday\n  fry 5m', language.examples);
  assert.equal(nodes[0].lines.length, 1);
  assert.deepEqual(readPlan('- A: boil 5m').errors, []);
});

test('mistakes say what is wrong, where, and how to fix it', () => {
  const cases = [
    ['A: boil', 'needsDuration', 'boil', 'boil 30m'],
    ['A: boil 10', 'durationNeedsUnit', 'boil 10', 'boil 10m'],
    ['A: 09:00 boil 10 #3', 'durationNeedsUnit', '09:00 boil 10 #3', '09:00 boil 10m #3'],
    ['A: boil 15 minutes', 'durationNeedsSymbol', 'boil 15 minutes'],
    ['A: 下ゆで15分', 'durationNeedsSymbol', '下ゆで15分'],
    ['A: boil 0m', 'zeroDuration', 'boil 0m'],
    ['A: 14h00 boil 15m', 'timeNeedsColon', '14h00', '14:00'],
    ['A: 9h30 boil 15m', 'timeNeedsColon', '9h30', '09:30'],
    ['A: 12.15 boil 15m', 'timeNeedsColon', '12.15', '12:15'],
    ['A: ١٢.١٥ boil 15m', 'timeNeedsColon', '١٢.١٥', '12:15'],
    ['> lunch 14h00', 'timeNeedsColon', '14h00', '14:00'],
    ['Feast\nguests arrive 14h00', 'timeNeedsColon', '14h00', '14:00'],
    ['Feast\nguests arrive 9.30', 'timeNeedsColon', '9.30', '09:30'],
    ['Feast\nTurkey roast 1h30', 'needsDishName', 'Turkey roast 1h30', 'Turkey: roast 1h30'],
    ['A: 25:00 boil 5m', 'badTime', '25:00'],
    ['A: 2:15pm boil 5m', 'badTime', '2:15pm'],
    ['A: roast 1h (toss 30m)', 'reminderNeedsMarker', 'toss 30m', 'toss @30m'],
    ['A: roast 1h (toss @30)', 'reminderNeedsMoment', 'toss @30', 'toss @30m'],
    ['A: roast 1h (foil off @-30)', 'reminderNeedsMoment', 'foil off @-30', 'foil off @-30m'],
    ['A: roast 1h (toss)', 'reminderNeedsMoment', 'toss', 'toss @30m'],
    ['A: roast 1h (@30m)', 'reminderNeedsName', '@30m', 'stir @30m'],
    ['A: roast 1h (toss @2h)', 'reminderOutsideStep', 'toss @2h'],
    ['A: roast 1h (toss @30m, rest 10m', 'unclosedBracket', '(toss @30m, rest 10m', '(toss @30m, rest 10m)'],
    ['A: boil 5m #red', 'colourNeedsNumber', '#red'],
    ['A: boil 5m #12', 'badColour', '#12'],
    ['> lunch', 'serveNeedsTime', '> lunch', '> lunch 14:00'],
    ['Feast\nhello', 'unknownLine', 'hello'],
    ['Feast\nTurkey roast 3h', 'needsDishName', 'Turkey roast 3h', 'Turkey: roast 3h'],
    ['Feast\n09:00 roast 3h', 'needsDishName', '09:00 roast 3h', 'Turkey: 09:00 roast 3h'],
    ['10:00 prep 5m', 'needsDishName', '10:00 prep 5m', 'Turkey: 10:00 prep 5m'],
    ['#3 = tomatoe', 'misspeltColour', 'tomatoe', '#3 = tomato'],
    ['#3 = xyzzyplugh', 'unknownColour', 'xyzzyplugh'],
    ['#3 =', 'unknownColour', '#3 ='],
    ['#default', 'badDefault', '#default'],
    ['# buy milk', 'strayHash', '# buy milk', '// buy milk'],
    ['A: roast 15h', 'beforeMidnight', 'roast 15h'],
    ['A: 23:00 roast 2h', 'pastMidnight', '23:00 roast 2h'],
    ['--- Friday 2026-02-30', 'badDate', '2026-02-30'],
    ['--- 25/12/2026', 'badDate', '25/12/2026'],
    ['--- 2026-12-25\n--- Saturday\n--- 2026-12-26', 'datesDisagree', '2026-12-26', '2026-12-27'],
    ['--- Friday\nA: feed 10m, rest 5m\n--- Saturday', 'dayNeedsTime', 'feed 10m', '09:00 feed 10m'],
    ['--- Friday\n--- Saturday\nA: roast 15h', 'beforeMidnight', 'roast 15h'],
  ];
  for (const [source, code, where, fix] of cases) {
    const { errors } = readPlan(source);
    assert.deepEqual(errors.map((error) => error.code), [code], source);
    const [{ range, values }] = errors;
    assert.equal(source.slice(range.from, range.to), where, source);
    assert.equal(values.fix, fix, source);
    for (const [, hole] of locales['en-GB'][`error.${code}`].matchAll(/\{(\w+)\}/g)) assert.ok(hole in values, `${code} needs ${hole}`);
  }
});

test('every example in the documentation works', () => {
  for (const file of ['README.md', 'SYNTAX.md']) {
    const text = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const blocks = [...text.matchAll(/^```(\w*)\n([^]*?)^```$/gm)];
    const examples = blocks.filter(([, language]) => language === '').map(([, , example]) => example);
    assert.ok(examples.length > 0, file);
    for (const example of examples) assert.deepEqual(readPlan(example).errors, [], example);
  }
});

test('every suggested fix works', () => {
  const broken = ['--- 2026-12-31\n--- 2026-01-01', '--- Friday\nA: feed 10m, rest 5m\n--- Saturday', 'A: 14h00 boil 15m', '> lunch 12.15', 'Feast\nguests arrive 14h00', 'A: boil', 'A: boil 10', 'A: roast 1h (toss 30m)', 'A: roast 1h (toss @30)', 'A: roast 1h (@30m)', 'A: roast 1h (toss @30m', '> lunch', 'Feast\nTurkey roast 3h', 'Feast\n09:00 roast 3h', '# buy milk'];
  for (const source of broken) {
    const [{ range, values }] = readPlan(source).errors;
    const fixed = source.slice(0, range.from) + values.fix + source.slice(range.to);
    assert.deepEqual(readPlan(fixed).errors, [], fixed);
  }
});

test('a second serving time points back to the first', () => {
  const { errors } = readPlan('Feast\n> lunch 13:00\n> dinner 18:00');
  assert.deepEqual(errors.map(({ line, code, values }) => [line, code, values.first]), [[3, 'twoServes', 2]]);
});

test('resizing a step keeps the marks after a bare number of minutes', () => {
  const source = 'A: 09:00 roast 1h30 !kfm #3';
  assert.equal(setDuration(source, readPlan(source), '0.0', 60), 'A: 09:00 roast 1h !kfm #3');
});
