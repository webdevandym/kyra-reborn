import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, TILE, FLYER } from '../src/config.js';
import { parseLevel, roomAt } from '../src/core/level.js';
import { recipe, inRoom } from '../src/core/recipe.js';
import { walker } from '../src/core/parts/body.js';
import { flyer, withDizzy } from '../src/core/parts/moves.js';
import { shrinkState, shrinks, twoLivesState, twoLives } from '../src/core/parts/toughness.js';
import { castleMap } from './helpers.js';

test('recipe builds one flat enemy from its body, then each part in order', () => {
  const built = recipe({
    body: (s) => ({ kind: s.kind, a: 1 }),
    parts: [(e) => ({ b: e.a + 1 }), (e, s) => ({ c: s.x })],
    update: () => 'u',
    onStomp: () => 's',
  });
  assert.deepEqual(built.create({ kind: 'k', x: 5 }), { kind: 'k', a: 1, b: 2, c: 5 });
  assert.deepEqual(Object.keys(built).sort(), ['create', 'onStomp', 'update']);
  assert.equal(built.update(), 'u');
  assert.equal(built.onStomp(), 's');
});

test('walker takes size and speed from its config', () => {
  const e = walker({ w: 10, h: 20, speed: 30 })({ kind: 'x', x: 1, y: 2 });
  assert.equal(e.kind, 'x');
  assert.equal(e.x, 1);
  assert.equal(e.y, 2);
  assert.equal(e.w, 10);
  assert.equal(e.h, 20);
  assert.equal(e.speed, 30);
  assert.equal(e.dir, -1);
  assert.equal(e.onGround, true);
  assert.equal(e.alive, true);
  assert.equal(e.prevBottom, 2);
});

test('withDizzy counts dizzy down before it moves', () => {
  const seen = [];
  const move = (e, dt, level, player) => {
    seen.push(e.dizzy);
    return [dt, level, player];
  };
  const update = withDizzy(move);
  const e = { dizzy: 0.5 };
  assert.deepEqual(update(e, STEP, 'level', 'player'), [STEP, 'level', 'player']);
  assert.deepEqual(seen, [0.5 - STEP]);
  e.dizzy = 0.001;
  update(e, STEP, 'level', 'player');
  assert.deepEqual(seen, [0.5 - STEP, 0]);
  assert.equal(e.dizzy, 0);
});

test('shrinks uses the numbers it is given', () => {
  const e = { alive: true, ...shrinkState() };
  const stomp = shrinks({ smallW: 7, smallH: 8, smallSpeed: 9, dizzyTime: 1.5 });
  assert.equal(stomp(e), 'shrunk');
  assert.equal(e.size, 'small');
  assert.equal(e.w, 7);
  assert.equal(e.h, 8);
  assert.equal(e.speed, 9);
  assert.equal(e.dizzy, 1.5);
  assert.equal(stomp(e), 'defeated');
  assert.equal(e.alive, false);
});

test('twoLives hurts once, then defeats, and reports each result', () => {
  const e = { alive: true, ...twoLivesState() };
  const hits = [];
  const stomp = twoLives({ dizzyTime: 0.25, hurtSpeed: 99 }, { onHit: (who, result) => hits.push([who, result]) });
  const results = [stomp(e)];
  assert.equal(e.lives, 1);
  assert.equal(e.dizzy, 0.25);
  assert.equal(e.speed, 99);
  results.push(stomp(e));
  assert.deepEqual(results, ['hurt', 'defeated']);
  assert.equal(e.alive, false);
  assert.deepEqual(hits, [[e, 'hurt'], [e, 'defeated']]);
});

test('flyer takes range, bob and lift from its config', () => {
  const x = 4 * TILE + 10;
  const e = flyer({ w: 30, h: 20, speed: 40, range: 2, bob: 10, bobPeriod: 1, lift: 5 })({ kind: 'x', x, y: 9 * TILE });
  assert.equal(e.homeX, x);
  assert.equal(e.homeY, 9 * TILE - TILE / 2 - 5);
  assert.equal(e.range, 2 * TILE);
  assert.equal(e.bob, 10);
  assert.equal(e.bobSpeed, 2 * Math.PI);
  assert.equal(e.phase, 4 * FLYER.phasePerCol);
  assert.equal(e.onGround, false);
  assert.equal(e.y, e.homeY + 10 * Math.sin(e.phase) + 10);
  assert.equal(e.prevBottom, e.y);
});

test('inRoom finds the room once, from the enemy x', () => {
  const level = parseLevel({ id: 'two-rooms', map: castleMap(['C' + '.'.repeat(18) + 'G', '#'.repeat(20)], [10]) });
  const update = inRoom((e, dt, lvl, player) => [e.room, dt, lvl, player]);
  const e = { x: 3 * TILE };
  assert.deepEqual(update(e, STEP, level, 'player'), [level.rooms[0], STEP, level, 'player']);
  assert.equal(e.room, level.rooms[0]);
  e.x = 15 * TILE;
  assert.equal(roomAt(level, e.x), level.rooms[1]);
  update(e, STEP, level, 'player');
  assert.equal(e.room, level.rooms[0]);
});
