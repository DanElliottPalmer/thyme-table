import test from 'node:test';
import assert from 'node:assert/strict';
import * as Edit from '../src/plan/edit.js';
import { parsePlan } from '../src/plan/parse.js';
import * as Query from '../src/plan/query.js';
import * as Units from '../src/plan/units.js';

const P = { ...Edit, ...Query, ...Units, parsePlan };

const times = (text) => P.allActions(P.parsePlan(text)).map((a) => `${a.dish} ${a.name} ${P.formatClock(a.start)}-${P.formatClock(a.end)}`);

test('durations in the ways people write them', () => {
  for (const [s, n] of [['30m', 30], ['30 mins', 30], ['2h', 120], ['2 hours', 120], ['1h30', 90], ['1h 30m', 90], ['1.5 hours', 90], ['1 hour 15 minutes', 75]]) {
    assert.equal(P.parseDuration(s), n, s);
  }
  assert.equal(P.parseDuration('soon'), null);
});

test('untimed lines finish at serving time', () => {
  assert.deepEqual(times('> serve 14:00\nturkey: prep duration 30 mins, cook duration 2 hours'),
    ['turkey Prep 11:30-12:00', 'turkey Cook 12:00-14:00']);
});

test('later actions follow on; leading ones meet the next fixed time', () => {
  assert.deepEqual(times('A: peel 10m, 12:00 roast 1h, rest 5m, 1:30pm carve 10m'),
    ['A Peel 11:50-12:00', 'A Roast 12:00-13:00', 'A Rest 13:00-13:05', 'A Carve 13:30-13:40']);
});

test('indented lines, title, reminders and locks', () => {
  const p = P.parsePlan('// note\nXmas\n> serve 13:00\n\nSpuds:\n  09:00 peel 20m !a\n  // note\n  roast 1h (toss @30m, shake @45m, foil off @-5m) !a');
  assert.deepEqual(p.errors, []);
  assert.equal(p.title, 'Xmas');
  const roast = p.dishes[0].actions[1];
  assert.deepEqual(roast.reminders, [{ name: 'Toss', offset: 30 }, { name: 'Shake', offset: 45 }, { name: 'Foil off', offset: 55 }]);
  assert.equal(roast.start, 560);
  assert.deepEqual([...P.movingSet(p, new Set(['0.0']))], ['0.0', '0.1']);
});

test('extra lines across the plan', () => {
  const p = P.parsePlan('> serve 14:00\ntest 10:00\nguests arrive 12:30pm\n13:00 open the wine\nserve starters: 13:30\nPeas: boil 5m');
  assert.deepEqual(p.errors, []);
  assert.equal(p.serveAt, 840);
  assert.deepEqual(p.moments.map((m) => `${m.name} ${P.formatClock(m.time)}`),
    ['Test 10:00', 'Guests arrive 12:30', 'Open the wine 13:00', 'Serve starters 13:30']);
  assert.equal(p.dishes.length, 1);
  assert.deepEqual(P.timeWindow(p, 0), { from: 600, to: 840 });
  assert.deepEqual(P.parsePlan('lunch 25:00\n> serve later\n09:00 prep 30m\n> eat 13:00\n> eat 14:00\nhello').errors.map((e) => `${e.line} ${e.code}`), ['1 badTime', '2 serveTime', '3 noDish', '5 twoServes', '6 noDish']);
});

test('mistakes are reported by line and do not stop the rest', () => {
  const p = P.parsePlan('Turkey: roast\nhello\nPeas: 25:00 boil 5m\nHam: bake 1h (glaze @2h, baste @-2h)\nSauce: stir 5m (taste)');
  assert.deepEqual(p.errors.map((e) => e.line), [1, 2, 3, 4, 4, 5]);
  assert.equal(p.dishes.at(-1).actions.length, 1);
});

test('moving one action leaves its neighbours and the wording alone', () => {
  const text = '> serve 14:00\nTurkey:  prep 30 mins,   roast 2 hours (baste @1h)  , rest 30m';
  const p = P.parsePlan(text);
  const moved = P.moveActions(text, p, new Set(['0.1']), 10);
  assert.equal(moved, '> serve 14:00\nTurkey:  11:00 prep 30 mins,   11:40 roast 2 hours (baste @1h)  , 13:30 rest 30m');
});

test('every single or grouped move lands exactly where asked', () => {
  const text = '> serve 14:00\nA: prep 30m, 12:00 roast 1h, rest 5m\nB: peel 10m, boil 20m, 13:00 fry 5m, dry 5m';
  const p = P.parsePlan(text);
  const all = P.allActions(p);
  for (let mask = 1; mask < 1 << all.length; mask++) {
    const ids = new Set(all.filter((_, i) => mask & (1 << i)).map((a) => a.id));
    const after = P.allActions(P.parsePlan(P.moveActions(text, p, ids, -35)));
    assert.deepEqual(after.map((a) => a.start), all.map((a) => a.start + (ids.has(a.id) ? -35 : 0)));
  }
});

const remove = (text, dishes, ids) => P.removeItems(text, P.parsePlan(text), new Set(dishes), new Set(ids));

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
  const all = P.allActions(P.parsePlan(text));
  for (let mask = 0; mask < 1 << all.length; mask++) {
    const ids = all.filter((_, i) => mask & (1 << i)).map((a) => a.id);
    const after = P.parsePlan(remove(text, [], ids));
    assert.deepEqual(after.errors, []);
    assert.deepEqual(P.allActions(after).map((a) => [a.dish, a.name, a.start]),
      all.filter((a) => !ids.includes(a.id)).map((a) => [a.dish, a.name, a.start]));
  }
});

test('resizing holds the start and pushes what follows', () => {
  const text = '> serve 14:00\nA: prep 30m, roast 1h';
  assert.deepEqual(times(P.setDuration(text, P.parsePlan(text), '0.0', 45)), ['A Prep 12:30-13:15', 'A Roast 13:15-14:15']);
});

test('locking and unlocking round-trips the text', () => {
  const text = 'A: prep 30m, roast 1h (turn @5m)\nB: boil 10m';
  const ids = new Set(['0.1', '1.0']);
  const locked = P.setTag(text, P.parsePlan(text), ids, 'kfm');
  assert.equal(locked, 'A: prep 30m, roast 1h (turn @5m) !kfm\nB: boil 10m !kfm');
  assert.equal(P.setTag(locked, P.parsePlan(locked), ids, null), text);
});

test('new locks get three random letters, or more once those run out', () => {
  assert.match(P.nextTag(P.parsePlan('')), /^[a-z]{3}$/);
  assert.equal(P.nextTag(P.parsePlan('A: boil 5m !bbb'), () => 0), 'bbbb');
});

test('moves by the minute or to five-minute marks, and stays in the day', () => {
  const p = P.parsePlan('A: 10:00 roast 33m\nB: 12:02 boil 10m');
  const ids = new Set(['1.0']);
  assert.deepEqual(P.snapMove(p, ids, '1.0', 1.2, 1), { delta: 1, guide: null });
  assert.deepEqual(P.snapMove(p, ids, '1.0', 6, 5), { delta: 8, guide: null });
  assert.deepEqual(P.snapMove(p, ids, '1.0', -89, 1), { delta: -89, guide: 633 });
  assert.equal(P.snapMove(p, ids, '1.0', -9999, 5).delta, -722);
});

test('running order is sorted and only announces ends nothing follows', () => {
  const p = P.parsePlan('> serve 14:00\nA: 12:00 roast 1h (toss @30m), rest 10m\nB: 12:10 boil 10m');
  assert.deepEqual(P.runningOrder(p).map((e) => [P.formatClock(e.time), e.type, e.step].filter(Boolean).join(' ')),
    ['12:00 start Roast', '12:10 start Boil', '12:20 end Boil', '12:30 reminder Toss', '13:00 start Rest', '13:10 end Rest', '14:00 serve']);
});

test('only the first line can be a title', () => {
  assert.equal(P.parsePlan('\n// note\nFeast\nPeas: boil 5m').title, 'Feast');
  for (const text of ['guests arrive 12:30', 'Peas: boil 5m', '> eat 14:00', '#default1']) assert.equal(P.parsePlan(`${text}\n`).title, '');
});

test('the serving line can use any word', () => {
  for (const [line, name] of [['> lunch 13:00', 'Lunch'], ['>13:00 à table', 'À table'], ['> 13:00', 'Serve'], ['> serve: 1:00pm', 'Serve']]) {
    const p = P.parsePlan(line);
    assert.deepEqual([p.serveAt, p.errors], [780, []], line);
    assert.equal(p.serveName, name);
  }
});

test('colours: numbers, the default and the palette', () => {
  const p = P.parsePlan('#default2\n#3 = Tomato\n#4=#0aF\nA: prep 5m #3, fry 5m !x #4 (stir @1m), rest 5m');
  assert.deepEqual(p.errors, []);
  assert.deepEqual(p.dishes[0].actions.map((a) => [a.name, a.colour, a.tag]), [['Prep', 3, null], ['Fry', 4, 'x'], ['Rest', 2, null]]);
  assert.deepEqual([p.palette[3], p.palette[4], p.palette[0]], ['#ff6347', '#00aaff', P.parsePlan('').palette[0]]);
  const bad = P.parsePlan('#default12\n#3 = blurple\n#12 = red\n#4 = #12345\nA: boil 5m #red, fry 5m #12, dry 5m #');
  assert.deepEqual(bad.errors.map((e) => `${e.line} ${e.code}`),
    ['1 badSetting', '2 badSetting', '3 badSetting', '4 badSetting', '5 badColour', '5 badColour', '5 badColour']);
  assert.deepEqual(bad.dishes[0].actions.map((a) => [a.name, a.colour]), [['Boil', 1], ['Fry', 1], ['Dry', 1]]);
});

test('reminders from the end stay put when a step is resized', () => {
  const text = 'A: 09:00 roast 3h (baste @1h, foil off @-30m)';
  const p = P.parsePlan(P.setDuration(text, P.parsePlan(text), '0.0', 210));
  assert.deepEqual(p.dishes[0].actions[0].reminders.map((r) => r.offset), [60, 180]);
});

test('Japanese, with or without full-width symbols and spaces', () => {
  const read = (text) => {
    const p = P.parsePlan(text);
    return [p.errors, p.title, p.serveAt, p.serveName, p.moments.map((m) => [m.name, m.time]),
      P.allActions(p).map((a) => [a.dish, a.name, a.start, a.duration, a.colour, a.tag, a.reminders])];
  };
  const plain = 'ごちそう！\n> 食事 14:00\n来客 12:30\nじゃがいも: 12:15 下ゆで 15分 #3, ロースト 1時間15分 (混ぜる @30分, 外す @-10分) !あ';
  assert.deepEqual(read(plain), [[], 'ごちそう！', 840, '食事', [['来客', 750]],
    [['じゃがいも', '下ゆで', 735, 15, 3, null, []], ['じゃがいも', 'ロースト', 750, 75, 1, 'あ', [{ name: '混ぜる', offset: 30 }, { name: '外す', offset: 65 }]]]]);
  const wide = 'ごちそう！\n＞食事１４：００\n来客１２：３０\nじゃがいも：１２：１５　下ゆで１５分間＃３、ロースト１時間１５分（混ぜる＠３０分、外す＠−１０分）！あ';
  assert.deepEqual(read(wide), read(plain));
  const [first] = P.allActions(P.parsePlan(wide));
  assert.equal(wide.slice(first.durationRange.from, first.durationRange.to), '１５分間');
  assert.equal(P.allActions(P.parsePlan(P.moveActions(wide, P.parsePlan(wide), new Set(['0.0']), 5)))[0].start, 740);
});

test('Hebrew', () => {
  const p = P.parsePlan('ארוחת חג\n> ארוחה 14:00\nתפוחי אדמה: 12:15 בישול 15 דקות #3, צלייה 2 שעות ו-30 דקות (לערבב @30 דק׳) !kfm');
  assert.deepEqual(p.errors, []);
  assert.deepEqual([p.title, p.serveName, p.dishes[0].name], ['ארוחת חג', 'ארוחה', 'תפוחי אדמה']);
  assert.deepEqual(p.dishes[0].actions.map((a) => [a.name, a.duration, a.tag]), [['בישול', 15, null], ['צלייה', 150, 'kfm']]);
  assert.deepEqual(p.dishes[0].actions[1].reminders, [{ name: 'לערבב', offset: 30 }]);
});

test('setting and clearing colours changes nothing else', () => {
  const colour = (text, ids, number) => P.setColour(text, P.parsePlan(text), new Set(ids), number);
  const text = 'A: 09:00 prep 30m #3, roast 1h (turn @5m) !x\nB: #2 boil 10m, fry 5m #red !y';
  assert.equal(colour(text, ['0.0', '0.1'], 0), 'A: 09:00 prep 30m #0, roast 1h (turn @5m) !x #0\nB: #2 boil 10m, fry 5m #red !y');
  assert.equal(colour(text, ['0.0', '0.1', '1.0', '1.1'], null), 'A: 09:00 prep 30m, roast 1h (turn @5m) !x\nB: boil 10m, fry 5m !y');
  assert.equal(colour('A：下ゆで１５分＃３', ['0.0'], 4), 'A：下ゆで１５分#4');
  assert.equal(colour('A：下ゆで１５分＃３', ['0.0'], null), 'A：下ゆで１５分');
});
