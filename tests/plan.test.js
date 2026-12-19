const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/plan.js');

const times = (text) => P.allActions(P.parsePlan(text)).map((a) => `${a.dish} ${a.name} ${P.formatClock(a.start)}-${P.formatClock(a.end)}`);

test('durations in the ways people write them', () => {
  for (const [s, n] of [['30m', 30], ['30 mins', 30], ['2h', 120], ['2 hours', 120], ['1h30', 90], ['1h 30m', 90], ['1.5 hours', 90], ['1 hour 15 minutes', 75]]) {
    assert.equal(P.parseDuration(s), n, s);
  }
  assert.equal(P.parseDuration('soon'), null);
});

test('untimed lines finish at serving time', () => {
  assert.deepEqual(times('serve 14:00\nturkey: prep duration 30 mins, cook duration 2 hours'),
    ['turkey Prep 11:30-12:00', 'turkey Cook 12:00-14:00']);
});

test('later actions follow on; leading ones meet the next fixed time', () => {
  assert.deepEqual(times('A: peel 10m, 12:00 roast 1h, rest 5m, 1:30pm carve 10m'),
    ['A Peel 11:50-12:00', 'A Roast 12:00-13:00', 'A Rest 13:00-13:05', 'A Carve 13:30-13:40']);
});

test('indented lines, title, reminders and locks', () => {
  const p = P.parsePlan('# Xmas\nserve at 13:00\n\nSpuds:\n  09:00 peel 20m #a\n  roast 1h (toss at 30m, shake after 45m) #a');
  assert.deepEqual(p.errors, []);
  assert.equal(p.title, 'Xmas');
  const roast = p.dishes[0].actions[1];
  assert.deepEqual(roast.reminders, [{ name: 'Toss', offset: 30 }, { name: 'Shake', offset: 45 }]);
  assert.equal(roast.start, 560);
  assert.deepEqual([...P.movingSet(p, new Set(['0.0']))], ['0.0', '0.1']);
});

test('extra lines across the plan', () => {
  const p = P.parsePlan('serve 14:00\ntest 10:00\nguests arrive at 12:30pm\n13:00 open the wine\nserve starters: 13:30\nserve 16:00\nPeas: boil 5m');
  assert.deepEqual(p.errors, []);
  assert.equal(p.serveAt, 840);
  assert.deepEqual(p.moments.map((m) => `${m.name} ${P.formatClock(m.time)}`),
    ['Test 10:00', 'Guests arrive 12:30', 'Open the wine 13:00', 'Serve starters 13:30', 'Serve 16:00']);
  assert.equal(p.dishes.length, 1);
  assert.deepEqual(P.timeWindow(p, 0), { from: 600, to: 960 });
  assert.deepEqual(P.parsePlan('lunch 25:00\nserve later\n09:00 prep 30m').errors.map((e) => e.line), [1, 2, 3]);
});

test('mistakes are reported by line and do not stop the rest', () => {
  const p = P.parsePlan('Turkey: roast\nhello\nPeas: 25:00 boil 5m\nHam: bake 1h (glaze at 2h)\nSauce: stir 5m (taste)');
  assert.deepEqual(p.errors.map((e) => e.line), [1, 2, 3, 4, 5]);
  assert.equal(p.dishes.at(-1).actions.length, 1);
});

test('moving one action leaves its neighbours and the wording alone', () => {
  const text = 'serve 14:00\nTurkey:  prep 30 mins,   roast 2 hours (baste at 1h)  , rest 30m';
  const p = P.parsePlan(text);
  const moved = P.moveActions(text, p, new Set(['0.1']), 10);
  assert.equal(moved, 'serve 14:00\nTurkey:  11:00 prep 30 mins,   11:40 roast 2 hours (baste at 1h)  , 13:30 rest 30m');
});

test('every single or grouped move lands exactly where asked', () => {
  const text = 'serve 14:00\nA: prep 30m, 12:00 roast 1h, rest 5m\nB: peel 10m, boil 20m, 13:00 fry 5m, dry 5m';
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
  const text = 'serve 14:00\n\nA: boil 5m\n\nB:\n  10:00 peel 5m\n  fry 5m\n\nC: bake 1h\n';
  assert.equal(remove(text, [1], []), 'serve 14:00\n\nA: boil 5m\n\nC: bake 1h\n');
  assert.equal(remove(text, [0, 2], []), 'serve 14:00\n\nB:\n  10:00 peel 5m\n  fry 5m\n\n');
  assert.equal(remove('A: boil 5m\nB:\nC: bake 1h', [1], []), 'A: boil 5m\nC: bake 1h');
  assert.equal(remove('A: boil 5m\nC: bake 1h', [1], []), 'A: boil 5m\n');
});

test('deleting steps leaves tidy text, and no steps means no dish', () => {
  const text = 'A: 09:00 prep 5m, 10:00 fry 5m (toss at 2m, turn at 3m), 11:00 rest 5m';
  assert.equal(remove(text, [], ['0.0']), 'A: 10:00 fry 5m (toss at 2m, turn at 3m), 11:00 rest 5m');
  assert.equal(remove(text, [], ['0.1']), 'A: 09:00 prep 5m, 11:00 rest 5m');
  assert.equal(remove(text, [], ['0.1', '0.2']), 'A: 09:00 prep 5m');
  assert.equal(remove(text, [], ['0.0', '0.1', '0.2']), '');
  assert.equal(remove('A:\n  09:00 prep 5m\n  10:00 fry 5m', [], ['0.0']), 'A:\n  10:00 fry 5m');
  assert.equal(remove('A: 09:00 prep 5m, oops', [], ['0.0']), 'A: oops');
});

test('steps left behind never move, whatever is deleted', () => {
  const text = 'serve 14:00\nA: prep 30m, 12:00 roast 1h, rest 5m, carve 5m\nB: peel 10m, boil 20m\n  13:00 fry 5m, dry 5m';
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
  const text = 'serve 14:00\nA: prep 30m, roast 1h';
  assert.deepEqual(times(P.setDuration(text, P.parsePlan(text), '0.0', 45)), ['A Prep 12:30-13:15', 'A Roast 13:15-14:15']);
});

test('locking and unlocking round-trips the text', () => {
  const text = 'A: prep 30m, roast 1h (turn at 5m)\nB: boil 10m';
  const ids = new Set(['0.1', '1.0']);
  const locked = P.setTag(text, P.parsePlan(text), ids, 'lock1');
  assert.equal(locked, 'A: prep 30m, roast 1h (turn at 5m) #lock1\nB: boil 10m #lock1');
  assert.equal(P.nextTag(P.parsePlan(locked)), 'lock2');
  assert.equal(P.setTag(locked, P.parsePlan(locked), ids, null), text);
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
  const p = P.parsePlan('serve 14:00\nA: 12:00 roast 1h (toss at 30m), rest 10m\nB: 12:10 boil 10m');
  assert.deepEqual(P.runningOrder(p).map((e) => [P.formatClock(e.time), e.type, e.step].filter(Boolean).join(' ')),
    ['12:00 start Roast', '12:10 start Boil', '12:20 end Boil', '12:30 reminder Toss', '13:00 start Rest', '14:00 serve']);
});
