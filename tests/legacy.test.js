const test = require('node:test');
const assert = require('node:assert/strict');
const { upgrade } = require('../src/legacy.js');

test('plans in the first syntax are rewritten', () => {
  assert.equal(upgrade(`# Christmas dinner
# a note
serve at 14:00
guests arrive at 12:30

Turkey: 09:00 prep 30m, roast 3h (baste at 1h, foil off after 2h 30m), rest 1h 15m #lock2
Spuds:
  peel 10m #a
  # another note
  oops
`), `Christmas dinner
// a note
> serve 14:00
guests arrive 12:30

Turkey: 09:00 prep 30m #3, roast 3h (baste @1h, foil off @2h 30m), rest 1h 15m !lock2 #6
Spuds:
  peel 10m !a #3
// another note
  oops
`);
});

test('titles move to the top and lose their colons', () => {
  assert.equal(upgrade('serve 13:00\n# Xmas: eat 13:00\nPeas: boil 5m'), 'Xmas – eat 13.00\n> serve 13:00\nPeas: boil 5m');
});

test('a second serving time stays a plain line', () => {
  assert.equal(upgrade('12:00 serve\nserve 16:00'), '> 12:00 serve\nserve 16:00');
});
