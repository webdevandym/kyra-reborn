import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE } from '../src/config.js';
import { parseLevel, tileAt } from '../src/core/level.js';
import levels from '../src/levels/index.js';
import { spaceDef, testLevel } from './helpers.js';

const space = (options) => parseLevel(spaceDef(options));

function rejects(options, pattern) {
  assert.throws(() => space(options), (err) => {
    assert.match(err.message, /^moon: /);
    assert.match(err.message, pattern);
    return true;
  });
}

const feetOf = (col, row = 10) => ({ x: (col + 0.5) * TILE, y: (row + 1) * TILE });

test('a valid space map parses with three rooms, two portals, two savepoints, an alien, a saucer, two red balls, a staircase and a bubble', () => {
  const level = space();
  assert.equal(level.theme, 'space');
  assert.deepEqual(level.rooms, [
    { left: 0, right: 36 * TILE, kind: null },
    { left: 37 * TILE, right: 73 * TILE, kind: null },
    { left: 74 * TILE, right: 110 * TILE, kind: null },
  ]);
  assert.deepEqual(level.portals, [feetOf(34), feetOf(70)]);
  assert.deepEqual(level.savepoints, [feetOf(38), feetOf(75)]);
  assert.equal(level.checkpoint, null);
  assert.equal(level.portal, null);
  assert.deepEqual(level.spawn, feetOf(1));
  assert.deepEqual(level.goal, feetOf(108));
  assert.deepEqual(level.saucer, feetOf(95));
  assert.deepEqual(level.enemies.filter((e) => e.kind === 'alien'), [{ kind: 'alien', ...feetOf(55) }]);
  assert.deepEqual(level.enemies.filter((e) => e.kind === 'redball').map((e) => e.x), [32.5 * TILE, 60.5 * TILE]);
  assert.deepEqual(level.enemies.filter((e) => e.kind === 'worm').map((e) => e.x), [8.5 * TILE, 80.5 * TILE]);
  assert.equal(level.enemies.some((e) => e.kind === 'squad'), false);
  assert.deepEqual(level.bubbles, [{ id: '29,9', x: 29.5 * TILE, y: 9.5 * TILE }]);
  assert.deepEqual(level.teals, [{ id: '4,10', x: 4.5 * TILE, y: 10.5 * TILE }]);
  assert.deepEqual(level.steps, [
    { id: '14,10', col: 14, row: 10, x: 14 * TILE, y: 10 * TILE, w: 2 * TILE },
    { id: '17,9', col: 17, row: 9, x: 17 * TILE, y: 9 * TILE, w: 2 * TILE },
  ]);
  assert.deepEqual(level.planets, []);
});

test('space steps are listed left to right even when the second one is on a higher row', () => {
  const level = space();
  assert.ok(level.steps[0].x < level.steps[1].x);
  assert.ok(level.steps[1].y < level.steps[0].y);
});

test('each run of F is one falling step and F is not a tile', () => {
  const level = space({ marks: { air: { 19: 'F' } } });
  assert.deepEqual(level.steps.find((s) => s.id === '17,9'), { id: '17,9', col: 17, row: 9, x: 17 * TILE, y: 9 * TILE, w: 3 * TILE });
  for (const col of [17, 18, 19]) assert.equal(tileAt(level, col, 9), 'empty');
  assert.equal(tileAt(level, 14, 10), 'empty');
});

test('x reads as a square microbe, X as a tall one, B as a red ball, Y as a floating one and A as an alien, all on the bottom edge of their tile', () => {
  const level = space({ marks: { feet: { 10: 'X', 12: 'x', 32: 'Y', 55: '.', 56: 'A' } } });
  const micro = level.enemies.filter((e) => e.kind === 'microbe');
  assert.deepEqual(micro.find((e) => e.x === 10.5 * TILE), { kind: 'microbe', ...feetOf(10), shape: 'tall' });
  assert.deepEqual(micro.find((e) => e.x === 12.5 * TILE), { kind: 'microbe', ...feetOf(12), shape: 'square' });
  const balls = level.enemies.filter((e) => e.kind === 'redball');
  assert.deepEqual(balls[0], { kind: 'redball', ...feetOf(32), fly: true });
  assert.deepEqual(balls[1], { kind: 'redball', ...feetOf(60) });
  assert.deepEqual(level.enemies.find((e) => e.kind === 'alien'), { kind: 'alien', ...feetOf(56) });
});

test('an at-sign is a ringed planet standing at its rest height on the column centre', () => {
  const level = space({ marks: { upper: { 5: '@', 12: '@' } } });
  assert.deepEqual(level.planets, [
    { id: '5,8', col: 5, x: 5.5 * TILE, restY: 8.5 * TILE },
    { id: '12,8', col: 12, x: 12.5 * TILE, restY: 8.5 * TILE },
  ]);
  assert.equal(tileAt(level, 5, 8), 'empty');
});

test('a space level needs exactly three rooms', () => {
  rejects({ walls: [36] }, /exactly three rooms/);
  rejects({ walls: [36, 73, 90] }, /exactly three rooms/);
});

test('a space level needs exactly two red balls', () => {
  rejects({ marks: { feet: { 32: '.' } } }, /exactly two red balls/);
  rejects({ marks: { feet: { 100: 'B' } } }, /exactly two red balls/);
});

test('the red balls stand one in the first room and one in the second, none in the third', () => {
  rejects({ marks: { feet: { 32: '.', 100: 'B' } } }, /one red ball in each of the first two rooms and none in the third/);
  rejects({ marks: { feet: { 60: '.', 30: 'B' } } }, /one red ball in each of the first two rooms and none in the third/);
  rejects({ marks: { feet: { 32: '.', 62: 'B' } } }, /one red ball in each of the first two rooms and none in the third/);
});

test('a red ball may not stand in the first or last column of a room', () => {
  const rule = /red ball must not stand in the first or last column of a room/;
  rejects({ marks: { feet: { 32: '.', 35: 'B' } } }, rule);
  rejects({ marks: { feet: { 32: '.', 0: 'B' } } }, rule);
  rejects({ marks: { feet: { 60: '.', 37: 'B' } } }, rule);
  rejects({ marks: { feet: { 60: '.', 72: 'Y' } } }, rule);
  assert.equal(space({ marks: { feet: { 32: '.', 33: 'B', 60: '.', 71: 'Y' } } }).enemies.filter((e) => e.kind === 'redball').length, 2);
});

test('a space level needs exactly two portals', () => {
  rejects({ marks: { feet: { 34: '.' } } }, /exactly two portals 'O'/);
  rejects({ marks: { feet: { 20: 'O' } } }, /exactly two portals 'O'/);
});

test('space portals must be one in the first room and one in the second room', () => {
  const rule = /one portal 'O' in the first room and one in the second room/;
  rejects({ marks: { feet: { 70: '.', 90: 'O' } } }, rule);
  rejects({ marks: { feet: { 34: '.', 50: 'O' } } }, rule);
  rejects({ marks: { feet: { 34: '.', 70: '.', 50: 'O', 62: 'O' } } }, rule);
});

test('space portals are listed left to right even when the second one is on a higher row', () => {
  const level = space({ marks: { feet: { 70: '#' }, air: { 70: 'O' } } });
  assert.deepEqual(level.portals, [feetOf(34), feetOf(70, 9)]);
});

test('a space level needs exactly one alien', () => {
  rejects({ marks: { feet: { 55: '.' } } }, /exactly one alien 'A'/);
  rejects({ marks: { feet: { 56: 'A' } } }, /exactly one alien 'A'/);
});

test('the space alien must be in the second room', () => {
  rejects({ marks: { feet: { 55: '.', 5: 'A' } } }, /alien 'A' must be in the second room/);
  rejects({ marks: { feet: { 55: '.', 90: 'A' } } }, /alien 'A' must be in the second room/);
});

test('a space level needs exactly two savepoints', () => {
  rejects({ marks: { feet: { 38: '.' } } }, /exactly two savepoints 'K'/);
  rejects({ marks: { feet: { 40: 'K' } } }, /exactly two savepoints 'K'/);
});

test('the savepoints stand 1.5 tiles inside the second and third rooms, where the portals drop the chicken', () => {
  const rule = /savepoints 'K' must stand 1\.5 tiles inside the second and third rooms/;
  rejects({ marks: { feet: { 38: '.', 39: 'K' } } }, rule);
  rejects({ marks: { feet: { 38: '.', 37: 'K' } } }, rule);
  rejects({ marks: { feet: { 75: '.', 76: 'K' } } }, rule);
  rejects({ marks: { feet: { 75: '.', 20: 'K' } } }, rule);
  const level = space();
  assert.equal(level.savepoints[0].x, level.rooms[1].left + 1.5 * TILE);
  assert.equal(level.savepoints[1].x, level.rooms[2].left + 1.5 * TILE);
});

test('each space savepoint must stand on solid ground', () => {
  const rule = /savepoint 'K' must stand on solid ground/;
  rejects({ marks: { ground: { 38: '.' } } }, rule);
  rejects({ marks: { ground: { 38: '=' } } }, rule);
  rejects({ marks: { ground: { 75: '.' } } }, rule);
});

test('space savepoints are listed left to right even when the second one is on a higher row', () => {
  const level = space({ marks: { feet: { 75: '#' }, air: { 75: 'K' } } });
  assert.deepEqual(level.savepoints, [feetOf(38), feetOf(75, 9)]);
  assert.equal(level.checkpoint, null);
});

test('a space level needs a squad saucer and a second one is refused', () => {
  rejects({ marks: { feet: { 95: '.' } } }, /needs a squad saucer 'Q'/);
  rejects({ marks: { feet: { 100: 'Q' } } }, /more than one saucer 'Q'/);
});

test('the squad saucer and the goal must be in the third room', () => {
  rejects({ marks: { feet: { 95: '.', 50: 'Q' } } }, /saucer 'Q' must be in the third room/);
  rejects({ marks: { feet: { 108: '.', 50: 'G' } } }, /goal 'G' must be in the third room/);
});

test('the squad saucer stands on solid ground with solid ground 3 tiles either side', () => {
  const rule = /saucer 'Q' needs solid ground under it and 3 tiles either side/;
  rejects({ pits: [[14, 25], [95, 95]] }, rule);
  rejects({ marks: { ground: { 95: '=' } } }, rule);
  rejects({ pits: [[14, 25], [98, 98]] }, rule);
  rejects({ pits: [[14, 25], [92, 92]] }, rule);
  assert.deepEqual(space({ pits: [[14, 25], [99, 99]] }).saucer, feetOf(95));
  assert.deepEqual(space({ pits: [[14, 25], [91, 91]] }).saucer, feetOf(95));
});

test('a falling step run must be 2 or 3 tiles long', () => {
  rejects({ marks: { air: { 18: '.' } } }, /falling step at 17,9 must be 2–3 tiles/);
  rejects({ marks: { air: { 19: 'F', 20: 'F' } } }, /falling step at 17,9 must be 2–3 tiles/);
});

test('a space level has either no falling steps or exactly two runs, both in the first room', () => {
  const rule = /falling steps 'F' need exactly two runs, both in the first room/;
  rejects({ marks: { feet: { 14: '.', 15: '.' } } }, rule);
  rejects({ marks: { upper: { 23: 'F', 24: 'F' } } }, rule);
  rejects({ marks: { feet: { 14: '.', 15: '.', 45: 'F', 46: 'F' }, air: { 17: '.', 18: '.', 49: 'F', 50: 'F' } } }, rule);
  rejects({ marks: { feet: { 14: '.', 15: '.', 45: 'F', 46: 'F' } } }, rule);
  const none = space({ marks: { feet: { 14: '.', 15: '.' }, air: { 17: '.', 18: '.' } } });
  assert.deepEqual(none.steps, []);
});

test('the falling steps must stand over a pit', () => {
  const rule = /falling steps 'F' must stand over a pit/;
  rejects({ pits: [] }, rule);
  rejects({ pits: [[14, 15], [17, 18]] }, rule);
  rejects({ pits: [[15, 25]] }, rule);
  assert.equal(space({ pits: [[14, 18]] }).steps.length, 2);
});

test('below the highest falling step the pit must be empty, so a fall always costs a life', () => {
  const rule = /fall from the falling steps 'F' must cost a life/;
  rejects({ blocks: [[22, 10]] }, rule);
  rejects({ blocks: [[22, 10, '=']] }, rule);
  rejects({ blocks: [[16, 10]] }, rule);
  assert.equal(space({ blocks: [[22, 9]] }).steps.length, 2);
  assert.equal(space({ blocks: [[22, 8]] }).steps.length, 2);
  assert.equal(space({ pits: [[14, 18]], blocks: [[22, 10]] }).steps.length, 2);
});

test('a ledge beyond the pit does not count as part of the pit', () => {
  assert.equal(space({ blocks: [[26, 10], [27, 10]] }).steps.length, 2);
  assert.equal(space({ blocks: [[13, 10]] }).steps.length, 2);
});

test('ringed planets are allowed in the first room only', () => {
  rejects({ marks: { upper: { 45: '@' } } }, /ringed planets '@' must be in the first room/);
  rejects({ marks: { upper: { 5: '@', 90: '@' } } }, /ringed planets '@' must be in the first room/);
  assert.equal(space({ marks: { upper: { 5: '@' } } }).planets.length, 1);
});

test('a space level needs exactly one bubble and one shield crystal', () => {
  rejects({ marks: { air: { 29: '.' } } }, /exactly one bubble 'o' and one shield crystal 'T'/);
  rejects({ marks: { air: { 30: 'o' } } }, /exactly one bubble 'o' and one shield crystal 'T'/);
  rejects({ marks: { feet: { 4: '.' } } }, /exactly one bubble 'o' and one shield crystal 'T'/);
  rejects({ marks: { feet: { 6: 'T' } } }, /exactly one bubble 'o' and one shield crystal 'T'/);
});

test('the bubble and the shield crystal must be in the first room', () => {
  const rule = /bubble 'o' and the shield crystal 'T' must be in the first room/;
  rejects({ marks: { air: { 29: '.', 45: 'o' } } }, rule);
  rejects({ marks: { feet: { 4: '.', 47: 'T' } } }, rule);
});

test('with a staircase the bubble keeps its whole drift at least 4 tiles right of the last step', () => {
  const rule = /bubble 'o' must stay 4 tiles clear of the falling steps/;
  rejects({ marks: { air: { 29: '.', 25: 'o' } } }, rule);
  rejects({ marks: { air: { 29: '.', 10: 'o' } } }, rule);
  assert.equal(space({ marks: { air: { 29: '.', 26: 'o' } } }).bubbles.length, 1);
});

test('without a staircase the bubble may sit anywhere in the first room', () => {
  const level = space({ marks: { feet: { 14: '.', 15: '.' }, air: { 17: '.', 18: '.', 29: '.', 14: 'o' } } });
  assert.equal(level.bubbles.length, 1);
});

test('forest characters are unknown in a space level', () => {
  rejects({ marks: { feet: { 2: 'M' } } }, /unknown character 'M' at 2,10/);
});

test('W x X B Y A Q F @ are unknown characters outside space', () => {
  for (const theme of ['meadow', 'sky', 'castle', 'sea', 'forest']) {
    for (const ch of 'WxXBYAQF@') {
      assert.throws(() => testLevel(['C' + ch + '..G', '#####'], { theme }), new RegExp(`unknown character '${ch}' at 1,10`), `${theme} ${ch}`);
    }
  }
});

test('forest and castle K and O parse exactly as before and every non-space level has empty steps, planets and savepoints and a null saucer', () => {
  const parsed = levels.map(parseLevel);
  for (const level of parsed.filter((l) => l.theme !== 'space')) {
    assert.deepEqual([level.steps, level.planets, level.savepoints, level.saucer], [[], [], [], null], level.id);
  }
  const forests = parsed.filter((l) => l.theme === 'forest');
  assert.ok(forests.length > 0);
  for (const level of forests) {
    assert.equal(level.portals.length, 2, level.id);
    assert.equal(level.portal, null, level.id);
    assert.ok(level.checkpoint, level.id);
  }
  const castles = parsed.filter((l) => l.theme === 'castle');
  assert.ok(castles.length > 0);
  for (const level of castles) {
    assert.deepEqual(level.portals, [], level.id);
    assert.ok(level.portal, level.id);
    assert.ok(level.checkpoint, level.id);
  }
  const meadow = testLevel(['CK..O.G', '#######']);
  assert.deepEqual(meadow.checkpoint, feetOf(1));
  assert.deepEqual(meadow.portal, feetOf(4));
  assert.deepEqual(meadow.savepoints, []);
  assert.throws(() => testLevel(['CK.K..G', '#######']), /more than one checkpoint 'K'/);
  assert.throws(() => testLevel(['C.O.O.G', '#######']), /more than one portal 'O'/);
});
