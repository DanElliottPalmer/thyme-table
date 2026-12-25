import test from 'node:test';
import assert from 'node:assert/strict';
import { moveSelection, moveSteps, newLockName, removeItems, resizeStep, setColour, setDuration, setLock } from '../src/plan/edits.js';
import { allSteps, findMove, runningOrder, timeWindow, withLockedSteps } from '../src/plan/queries.js';
import { formatClock } from '../src/syntax/units.js';
import { readPlan } from './read-plan.js';

function times(text) {
  return allSteps(readPlan(text)).map(({ dish, end, name, start }) => `${dish} ${name} ${formatClock(start)}-${formatClock(end)}`);
}

function describeErrors(plan) {
  return plan.errors.map((error) => `${error.line} ${error.code}`);
}

function readDuration(text) {
  return allSteps(readPlan(`A: boil ${text}`))[0]?.duration ?? null;
}

test('durations use h and m', () => {
  const cases = [['30m', 30], ['30 m', 30], ['2h', 120], ['2 H', 120], ['1h30', 90], ['1h 30', 90], ['1h 30m', 90], ['1h30m', 90], ['1.5h', 90], ['1,5 h', 90]];
  for (const [text, minutes] of cases) assert.equal(readDuration(text), minutes, text);
  for (const text of ['soon', '30 minutes', '30min', '2 hours', '2時間', '10 minced', '2 hot']) assert.equal(readDuration(text), null, text);
});

test('durations sit next to other words, times and numbers', () => {
  const steps = allSteps(readPlan('A: 15m蒸す, 下ゆで15m, 10 minced pies 5m, 1h 2up, 1h 2-3 trays, 12:00 rest 1h'));
  assert.deepEqual(steps.map(({ duration, name }) => [name, duration]),
    [['蒸す', 15], ['下ゆで', 15], ['10 minced pies', 5], ['2up', 60], ['2-3 trays', 60], ['Rest', 60]]);
});

test('untimed lines finish at serving time', () => {
  assert.deepEqual(times('> serve 14:00\nturkey: prep 30m, cook 2h'),
    ['turkey Prep 11:30-12:00', 'turkey Cook 12:00-14:00']);
});

test('later steps follow on; leading ones meet the next fixed time', () => {
  assert.deepEqual(times('A: peel 10m, 12:00 roast 1h, rest 5m, 13:30 carve 10m'),
    ['A Peel 11:50-12:00', 'A Roast 12:00-13:00', 'A Rest 13:00-13:05', 'A Carve 13:30-13:40']);
});

test('indented lines, title, reminders and locks', () => {
  const plan = readPlan('// note\nXmas\n> serve 13:00\n\nSpuds:\n  09:00 peel 20m !a\n  // note\n  roast 1h (toss @30m, shake @45m, foil off @-5m) !a');
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.title, 'Xmas');
  const roast = plan.dishes[0].steps[1];
  assert.deepEqual(roast.reminders, [{ name: 'Toss', offset: 30 }, { name: 'Shake', offset: 45 }, { name: 'Foil off', offset: 55 }]);
  assert.equal(roast.start, 560);
  assert.deepEqual([...withLockedSteps(plan, new Set(['0.0']))], ['0.0', '0.1']);
});

test('extra lines across the plan', () => {
  const plan = readPlan('> serve 14:00\ntest 10:00\nguests arrive 12:30\n13:00 open the wine\nserve starters: 13:30\nPeas: boil 5m');
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.serveAt, 840);
  assert.deepEqual(plan.moments.map((moment) => `${moment.name} ${formatClock(moment.time)}`),
    ['Test 10:00', 'Guests arrive 12:30', 'Open the wine 13:00', 'Serve starters 13:30']);
  assert.equal(plan.dishes.length, 1);
  assert.deepEqual(timeWindow(plan, 0, 0), { from: 600, to: 840 });
  assert.deepEqual(describeErrors(readPlan('lunch 25:00\n> serve later\n09:00 prep 30m\n> eat 13:00\n> eat 14:00\nhello')), ['1 badTime', '2 serveNeedsTime', '3 needsDishName', '5 twoServes', '6 unknownLine']);
});

test('mistakes are reported by line and do not stop the rest', () => {
  const plan = readPlan('Turkey: roast\nhello\nPeas: 25:00 boil 5m\nHam: bake 1h (glaze @2h, baste @-2h)\nSauce: stir 5m (taste)');
  assert.deepEqual(plan.errors.map((error) => error.line), [1, 2, 3, 4, 4, 5]);
  assert.equal(plan.dishes.at(-1).steps.length, 1);
});

test('moving one step leaves its neighbours and the wording alone', () => {
  const text = '> serve 14:00\nTurkey:  prep 30 m,   roast 2 h (baste @1h)  , rest 30m';
  const plan = readPlan(text);
  const moved = moveSteps(text, plan, new Set(['0.1']), 10);
  assert.equal(moved, '> serve 14:00\nTurkey:  11:00 prep 30 m,   11:40 roast 2 h (baste @1h)  , 13:30 rest 30m');
});

test('every single or grouped move lands exactly where asked', () => {
  const text = '> serve 14:00\nA: prep 30m, 12:00 roast 1h, rest 5m\nB: peel 10m, boil 20m, 13:00 fry 5m, dry 5m';
  const plan = readPlan(text);
  const all = allSteps(plan);
  for (let mask = 1; mask < 1 << all.length; mask += 1) {
    const ids = new Set(all.filter((step, index) => mask & (1 << index)).map((step) => step.id));
    const after = allSteps(readPlan(moveSteps(text, plan, ids, -35)));
    assert.deepEqual(after.map((step) => step.start), all.map((step) => step.start + (ids.has(step.id) ? -35 : 0)));
  }
});

function remove(text, dishes, ids) {
  return removeItems(text, readPlan(text), new Set(dishes), new Set(ids));
}

test('deleting a dish takes its lines and one gap', () => {
  const text = '> serve 14:00\n\nA: boil 5m\n\nB:\n  10:00 peel 5m\n  fry 5m\n\nC: bake 1h\n';
  assert.equal(remove(text, [1], []), '> serve 14:00\n\nA: boil 5m\n\nC: bake 1h\n');
  assert.equal(remove(text, [0, 2], []), '> serve 14:00\n\nB:\n  10:00 peel 5m\n  fry 5m\n\n');
  assert.equal(remove('A: boil 5m\nB:\nC: bake 1h', [1], []), 'A: boil 5m\nC: bake 1h');
  assert.equal(remove('A: boil 5m\nC: bake 1h', [1], []), 'A: boil 5m\n');
});

test('deleting steps leaves tidy text, and no steps means no dish', () => {
  const text = 'A: 09:00 prep 5m, 10:00 fry 5m (toss @2m, turn @3m), 11:00 rest 5m';
  assert.equal(remove(text, [], ['0.0']), 'A: 10:00 fry 5m (toss @2m, turn @3m), 11:00 rest 5m');
  assert.equal(remove(text, [], ['0.1']), 'A: 09:00 prep 5m, 11:00 rest 5m');
  assert.equal(remove(text, [], ['0.1', '0.2']), 'A: 09:00 prep 5m');
  assert.equal(remove(text, [], ['0.0', '0.1', '0.2']), '');
  assert.equal(remove('A:\n  09:00 prep 5m\n  10:00 fry 5m', [], ['0.0']), 'A:\n  10:00 fry 5m');
  assert.equal(remove('A: 09:00 prep 5m, oops', [], ['0.0']), 'A: oops');
});

test('steps left behind never move, whatever is deleted', () => {
  const text = '> serve 14:00\nA: prep 30m, 12:00 roast 1h, rest 5m, carve 5m\nB: peel 10m, boil 20m\n  13:00 fry 5m, dry 5m';
  const all = allSteps(readPlan(text));
  for (let mask = 0; mask < 1 << all.length; mask += 1) {
    const ids = all.filter((step, index) => mask & (1 << index)).map((step) => step.id);
    const after = readPlan(remove(text, [], ids));
    assert.deepEqual(after.errors, []);
    assert.deepEqual(allSteps(after).map((step) => [step.dish, step.name, step.start]),
      all.filter((step) => !ids.includes(step.id)).map((step) => [step.dish, step.name, step.start]));
  }
});

test('resizing holds the start and pushes what follows', () => {
  const text = '> serve 14:00\nA: prep 30m, roast 1h';
  assert.deepEqual(times(setDuration(text, readPlan(text), '0.0', 45)), ['A Prep 12:30-13:15', 'A Roast 13:15-14:15']);
});

test('locking and unlocking round-trips the text', () => {
  const text = 'A: prep 30m, roast 1h (turn @5m)\nB: boil 10m';
  const ids = new Set(['0.1', '1.0']);
  const locked = setLock(text, readPlan(text), ids, 'kfm');
  assert.equal(locked, 'A: prep 30m, roast 1h (turn @5m) !kfm\nB: boil 10m !kfm');
  assert.equal(setLock(locked, readPlan(locked), ids, null), text);
});

test('new locks get three random letters, or more once those run out', () => {
  assert.match(newLockName(readPlan('')), /^[a-z]{3}$/);
  assert.equal(newLockName(readPlan('A: boil 5m !bbb'), () => 0), 'bbbb');
});

test('moves by the minute or to five-minute marks, and stays in the day', () => {
  const plan = readPlan('A: 10:00 roast 33m\nB: 12:02 boil 10m');
  const ids = new Set(['1.0']);
  assert.deepEqual(findMove(plan, ids, '1.0', 1.2, 1), { delta: 1, guide: null });
  assert.deepEqual(findMove(plan, ids, '1.0', 6, 5), { delta: 8, guide: null });
  assert.deepEqual(findMove(plan, ids, '1.0', -89, 1), { delta: -89, guide: 633 });
  assert.equal(findMove(plan, ids, '1.0', -9999, 5).delta, -722);
});

test('resizing moves the end of one step, snapped, down to a minute', () => {
  const text = 'A: 10:00 roast 33m, rest 10m';
  const plan = readPlan(text);
  assert.deepEqual(resizeStep(text, plan, '0.0', 1.4, 1), { text: 'A: 10:00 roast 34m, rest 10m', time: 634 });
  assert.deepEqual(resizeStep(text, plan, '0.0', 6, 5), { text: 'A: 10:00 roast 40m, rest 10m', time: 640 });
  assert.equal(resizeStep(text, plan, '0.0', -999, 1).text, 'A: 10:00 roast 1m, rest 10m');
  assert.equal(resizeStep(text, plan, '0.0', -999, 5).text, 'A: 10:00 roast 1m, rest 10m');
  const short = 'A: 10:03 boil 3m';
  assert.equal(resizeStep(short, readPlan(short), '0.0', -2, 5).text, 'A: 10:03 boil 2m');
});

test('moving takes locked steps along and reports where the lead step lands', () => {
  const text = 'A: 10:00 roast 30m !ovn\nB: 10:00 bake 20m !ovn\nC: 12:02 boil 10m';
  const plan = readPlan(text);
  const { guide, text: moved, time } = moveSelection(text, plan, new Set(['0.0']), '0.0', 5.4, 5);
  assert.equal(moved, 'A: 10:05 roast 30m !ovn\nB: 10:05 bake 20m !ovn\nC: 12:02 boil 10m');
  assert.deepEqual({ guide, time }, { guide: null, time: 605 });
  assert.equal(moveSelection(text, plan, new Set(['2.0']), '2.0', -92, 1).guide, 630);
  assert.equal(moveSelection(text, plan, new Set(['2.0']), '2.0', 0.2, 1).text, text);
});

test('running order is sorted, with each step once at its start', () => {
  const plan = readPlan('> serve 14:00\nA: 12:00 roast 1h (toss @30m), rest 10m\nB: 12:10 boil 10m');
  assert.deepEqual(runningOrder(plan, 0).map((event) => [formatClock(event.time), event.type, event.step].filter(Boolean).join(' ')),
    ['12:00 start Roast', '12:10 start Boil', '12:30 reminder Toss', '13:00 start Rest', '14:00 serve']);
});

test('only the first line can be a title', () => {
  assert.equal(readPlan('\n// note\nFeast\nPeas: boil 5m').title, 'Feast');
  for (const text of ['guests arrive 12:30', 'Peas: boil 5m', '> eat 14:00', '#default1']) assert.equal(readPlan(`${text}\n`).title, '');
});

test('the serving line can use any word', () => {
  for (const [line, name] of [['> lunch 13:00', 'Lunch'], ['>13:00 à table', 'À table'], ['> 13:00', 'Serve'], ['> serve: 13:00', 'Serve']]) {
    const plan = readPlan(line);
    assert.deepEqual([plan.serveAt, plan.errors], [780, []], line);
    assert.equal(plan.serveName, name);
  }
});

test('colours: numbers, the default and the palette', () => {
  const plan = readPlan('#default2\n#3 = Tomato\n#4=#0aF\nA: prep 5m #3, fry 5m !x #4 (stir @1m), rest 5m');
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(plan.dishes[0].steps.map((step) => [step.name, step.colour, step.lock]), [['Prep', 3, null], ['Fry', 4, 'x'], ['Rest', 2, null]]);
  assert.deepEqual([plan.palette[3], plan.palette[4], plan.palette[0]], ['#ff6347', '#00aaff', readPlan('').palette[0]]);
  const bad = readPlan('#default12\n#3 = blurple\n#12 = red\n#4 = #12345\nA: boil 5m #red, fry 5m #12, dry 5m #');
  assert.deepEqual(describeErrors(bad),
    ['1 badDefault', '2 misspeltColour', '3 badColour', '4 unknownColour', '5 colourNeedsNumber', '5 badColour', '5 badColour']);
  assert.deepEqual(bad.dishes[0].steps.map((step) => [step.name, step.colour]), [['Boil', 1], ['Fry', 1], ['Dry', 1]]);
});

test('reminders from the end stay put when a step is resized', () => {
  const text = 'A: 09:00 roast 3h (baste @1h, foil off @-30m)';
  const plan = readPlan(setDuration(text, readPlan(text), '0.0', 210));
  assert.deepEqual(plan.dishes[0].steps[0].reminders.map((reminder) => reminder.offset), [60, 180]);
});

function summarise(text) {
  const { dishes, errors, moments, serveAt, serveName, title } = readPlan(text);
  const steps = dishes.flatMap((dish) => dish.steps);
  return [errors, title, serveAt, serveName, moments.map(({ name, time }) => [name, time]),
    steps.map((step) => [step.dish, step.name, step.start, step.duration, step.colour, step.lock, step.reminders])];
}

test('Japanese, with or without full-width symbols and spaces', () => {
  const plain = 'ごちそう！\n> 食事 14:00\n来客 12:30\nじゃがいも: 12:15 下ゆで 15m #3, ロースト 1h 15m (混ぜる @30m, 外す @-10m) !あ';
  assert.deepEqual(summarise(plain), [[], 'ごちそう！', 840, '食事', [['来客', 750]],
    [['じゃがいも', '下ゆで', 735, 15, 3, null, []], ['じゃがいも', 'ロースト', 750, 75, 1, 'あ', [{ name: '混ぜる', offset: 30 }, { name: '外す', offset: 65 }]]]]);
  const wide = 'ごちそう！\n＞食事１４：００\n来客１２：３０\nじゃがいも：１２：１５　下ゆで１５ｍ＃３、ロースト１ｈ１５ｍ（混ぜる＠３０ｍ、外す＠−１０ｍ）！あ';
  assert.deepEqual(summarise(wide), summarise(plain));
  const [first] = allSteps(readPlan(wide));
  assert.equal(wide.slice(first.node.duration.range.from, first.node.duration.range.to), '１５ｍ');
  assert.equal(allSteps(readPlan(moveSteps(wide, readPlan(wide), new Set(['0.0']), 5)))[0].start, 740);
});

test('Hebrew', () => {
  const plan = readPlan('ארוחת חג\n> ארוחה 14:00\nתפוחי אדמה: 12:15 בישול 15m #3, צלייה 2h 30m (לערבב @30m) !kfm');
  assert.deepEqual(plan.errors, []);
  assert.deepEqual([plan.title, plan.serveName, plan.dishes[0].name], ['ארוחת חג', 'ארוחה', 'תפוחי אדמה']);
  assert.deepEqual(plan.dishes[0].steps.map((step) => [step.name, step.duration, step.lock]), [['בישול', 15, null], ['צלייה', 150, 'kfm']]);
  assert.deepEqual(plan.dishes[0].steps[1].reminders, [{ name: 'לערבב', offset: 30 }]);
});

function colour(text, ids, number) {
  return setColour(text, readPlan(text), new Set(ids), number);
}

test('setting and clearing colours changes nothing else', () => {
  const text = 'A: 09:00 prep 30m #3, roast 1h (turn @5m) !x\nB: #2 boil 10m, fry 5m #red !y';
  assert.equal(colour(text, ['0.0', '0.1'], 0), 'A: 09:00 prep 30m #0, roast 1h (turn @5m) !x #0\nB: #2 boil 10m, fry 5m #red !y');
  assert.equal(colour(text, ['0.0', '0.1', '1.0', '1.1'], null), 'A: 09:00 prep 30m, roast 1h (turn @5m) !x\nB: boil 10m, fry 5m !y');
  assert.equal(colour('A：下ゆで１５ｍ＃３', ['0.0'], 4), 'A：下ゆで１５ｍ#4');
  assert.equal(colour('A：下ゆで１５ｍ＃３', ['0.0'], null), 'A：下ゆで１５ｍ');
});

test('Arabic, with its own digits and commas', () => {
  const plain = 'بطاطس: 12:15 سلق 15m #3, شوي 1.5h (تقليب @30m) !kfm';
  const arabic = 'بطاطس: ١٢:١٥ سلق ١٥m #٣، شوي ١٫٥h (تقليب @٣٠m) !kfm';
  const [boil, roast] = allSteps(readPlan(arabic));
  assert.deepEqual([boil.name, boil.start, boil.duration, boil.colour], ['سلق', 735, 15, 3]);
  assert.deepEqual([roast.name, roast.duration, roast.lock], ['شوي', 90, 'kfm']);
  assert.deepEqual(summarise(arabic), summarise(plain));
  assert.equal(arabic.slice(boil.node.duration.range.from, boil.node.duration.range.to), '١٥m');
});

test('digits from every script the browser can write', () => {
  const systems = Intl.supportedValuesOf('numberingSystem');
  const tested = systems.filter((numberingSystem) => {
    const format = new Intl.NumberFormat('en', { numberingSystem, useGrouping: false });
    const digits = [...'0123456789'].map((digit) => format.format(Number(digit)));
    if (!digits.every((digit) => /^\p{Nd}$/u.test(digit) && digit.length === 1)) return false;
    const plan = readPlan(`A: boil ${digits[1]}${digits[7]}m, ${digits[2]}${digits[0]}:${digits[3]}${digits[9]} fry ${digits[8]}h #${digits[4]}`);
    assert.deepEqual(allSteps(plan).map((step) => [step.name, step.duration, step.time, step.colour]),
      [['Boil', 17, null, 1], ['Fry', 480, 1239, 4]], numberingSystem);
    return true;
  });
  assert.ok(tested.includes('arab') && tested.includes('deva') && tested.length > 20, `${tested.length} scripts`);
});

test('durations that look a little like times are left alone', () => {
  const steps = allSteps(readPlan('A: 1h30 roast, 1.5h rest, 2h dough 10m, 1h30'));
  assert.deepEqual(steps.map(({ duration, name }) => [name, duration]), [['Roast', 90], ['Rest', 90], ['2h dough', 10], ['Cook', 90]]);
});
