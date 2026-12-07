import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, TILE, ROWS, FLYER, PLAYER, SKELETON, BONE, MONKEY, GRANDMA, STICK, BALL } from '../src/config.js';
import { parseLevel, roomAt } from '../src/core/level.js';
import { recipe, inRoom } from '../src/core/recipe.js';
import { walker } from '../src/core/parts/body.js';
import { flyer, withDizzy, patrol } from '../src/core/parts/moves.js';
import { shrinkState, shrinks, twoLivesState, twoLives, livesState, severalLives } from '../src/core/parts/toughness.js';
import { chaser, chase, startArriving, reportChase } from '../src/core/parts/chase.js';
import { shooterState, volleyTick } from '../src/core/shooter.js';
import { aimedShot, sidewaysShot } from '../src/core/parts/shots.js';
import { lobState, lobsBones } from '../src/core/parts/lob.js';
import { fighter, holdSpan } from '../src/core/parts/span.js';
import { stickState, sticksThenBalls } from '../src/core/parts/sticks.js';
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

test('volleyTick fires without touching facing, anim or dizzy', () => {
  const cfg = { lives: 2, fireEvery: 0.1, windup: 0.05, volleyGap: 0.1, dizzyTime: 1, overheadDelay: 0 };
  const rules = { cfg, minVolley: 1, maxVolley: 1, inRange: () => true, shoot: () => ({ kind: 'test' }) };
  const chicken = { x: 100, y: 450, h: 40, dead: false };
  const e = { ...shooterState(cfg, 1), x: 0, y: 450, w: 40, h: 40, dir: 1, anim: 3, dizzy: 0.3, room: null };
  let shot = null;
  for (let step = 0; step < 20 && !shot; step++) shot = volleyTick(e, STEP, null, chicken, rules);
  assert.deepEqual(shot, { kind: 'test' });
  assert.equal(e.dir, 1);
  assert.equal(e.anim, 3);
  assert.equal(e.dizzy, 0.3);
  volleyTick(e, STEP, null, { ...chicken, x: -100 }, rules);
  assert.equal(e.dir, 1);
});

test('aimedShot leaves from the body edge toward the target', () => {
  assert.deepEqual(aimedShot({ x: 100, y: 200, w: 40, h: 60 }, { x: 100, y: 400, h: 40 }, 'cone', { size: 18, speed: 260 }), { kind: 'cone', x: 100, y: 209, vx: 0, vy: 260 });
});

test('sidewaysShot fires from the facing side at the volley height', () => {
  assert.deepEqual(sidewaysShot({ x: 100, y: 200, w: 64, dir: -1, volleyHigh: true }, 'fireball', { size: 22, speed: 220, lowY: 14, highY: 64 }), { kind: 'fireball', x: 57, y: 136, vx: -220 });
});

test('lobsBones takes its timing from its config', () => {
  const cfg = { ...SKELETON, throwEvery: 0.5, throwWindup: 0.1 };
  const floor = (ROWS - 1) * TILE;
  const level = parseLevel({ id: 'lob', map: castleMap(['C' + '.'.repeat(18) + 'G', '#'.repeat(20)]) });
  const update = inRoom(lobsBones(cfg, BONE, withDizzy(patrol)));
  const e = { ...walker(cfg)({ kind: 'skeleton', x: 6.5 * TILE, y: floor }), ...twoLivesState(), ...lobState(cfg) };
  const chicken = { x: 9.5 * TILE, y: floor, h: PLAYER.h, dead: false };
  const bones = [];
  for (let step = 1; step <= 66; step++) {
    const shot = update(e, STEP, level, chicken);
    if (step <= 40) assert.equal(e.winding, false, `winding at step ${step}`);
    if (shot) {
      bones.push(step);
      assert.equal(e.throwTimer, cfg.throwEvery);
    }
  }
  assert.equal(e.room, level.rooms[0]);
  assert.ok(bones.every((step) => step > 48), `bone too early: ${bones}`);
  assert.ok(bones.length > 0, 'no bone by step 66');
});

const chaseFloor = (ROWS - 1) * TILE;
const chaseLevel = () => parseLevel({ id: 'chase', map: castleMap(['C' + '.'.repeat(18) + 'G', '#'.repeat(20)]) });
const chaseChicken = (x) => ({ x, y: chaseFloor, w: PLAYER.w, h: PLAYER.h, facing: 1, onGround: true, dead: false });
const chaseRecipe = (cfg) => recipe({ body: chaser(cfg), parts: [() => livesState(MONKEY)], update: chase(cfg), onStomp: severalLives(MONKEY) });

test('chase reports the event name it is given', () => {
  const built = chaseRecipe({ ...MONKEY, arriveTiles: 4, event: 'testState' });
  const e = built.create({ kind: 'monkey', x: 6.5 * TILE, y: chaseFloor });
  built.update(e, STEP, chaseLevel(), chaseChicken(8.5 * TILE));
  assert.equal(e.mode, 'awake');
  assert.deepEqual(e.pending, [{ type: 'testState', state: 'awake', lives: e.lives, woke: true }]);
});

test('chase runs at the speed it is given', () => {
  const built = chaseRecipe({ ...MONKEY, speed: 50, arriveTiles: 4, event: 'testState' });
  const e = built.create({ kind: 'monkey', x: 6.5 * TILE, y: chaseFloor });
  Object.assign(e, { mode: 'awake', inert: false });
  built.update(e, STEP, chaseLevel(), chaseChicken(11.5 * TILE));
  assert.equal(e.dir, 1);
  assert.equal(e.vx, 50);
});

test('startArriving uses the arrive delay it is given', () => {
  const e = { mode: 'awake', hidden: false, inert: false, arriveTimer: 0, dizzy: 0.5, vx: 50, vy: -20 };
  startArriving(e, { arriveDelay: 2 });
  assert.deepEqual(e, { mode: 'arriving', hidden: true, inert: true, arriveTimer: 2, dizzy: 0, vx: 0, vy: 0 });
});

test('reportChase reports hits under the event name it is given', () => {
  const e = { lives: 3, pending: [] };
  const report = reportChase({ event: 'testState' });
  report(e, 'hurt');
  e.lives = 0;
  report(e, 'defeated');
  assert.deepEqual(e.pending, [
    { type: 'testState', state: 'awake', lives: 3 },
    { type: 'testState', state: 'dead', lives: 0 },
  ]);
});

test('severalLives bounces while dizzy, hurts, and defeats at zero', () => {
  const e = { ...livesState({ lives: 2 }), alive: true };
  assert.deepEqual(e, { lives: 2, dizzy: 0, alive: true });
  const hits = [];
  const stomp = severalLives({ dizzyTime: 0.4 }, { onHit: (who, result) => hits.push([who, result]) });
  assert.equal(stomp(e), 'hurt');
  assert.equal(e.lives, 1);
  assert.equal(e.dizzy, 0.4);
  assert.equal(stomp(e), 'bounce');
  assert.equal(e.lives, 1);
  assert.equal(e.alive, true);
  e.dizzy = 0;
  assert.equal(stomp(e), 'defeated');
  assert.equal(e.lives, 0);
  assert.equal(e.alive, false);
  assert.deepEqual(hits, [[e, 'hurt'], [e, 'defeated']]);
});

const fightCfg = (extra) => ({ ...GRANDMA, keepTiles: 4, giveUp: 1, arrive: 0.5, ...extra });
const fightRecipe = (cfg) =>
  recipe({ body: fighter(cfg), parts: [() => livesState(cfg), () => stickState(cfg)], update: holdSpan(cfg, sticksThenBalls(cfg, STICK, BALL)) });

test('holdSpan keeps the distance it is given', () => {
  for (const [keepTiles, vx] of [[2, GRANDMA.speed], [4, 0]]) {
    const built = fightRecipe(fightCfg({ keepTiles }));
    const e = built.create({ kind: 'grandma', x: 6.5 * TILE, y: chaseFloor });
    built.update(e, STEP, chaseLevel(), chaseChicken(9.5 * TILE));
    assert.equal(e.winding, false);
    assert.equal(e.vx, vx, `keepTiles ${keepTiles}`);
  }
});

test('sticksThenBalls throws as many sticks as its config says', () => {
  const built = fightRecipe(fightCfg({ sticks: 1 }));
  const level = chaseLevel();
  const chicken = chaseChicken(9.5 * TILE);
  const e = built.create({ kind: 'grandma', x: 6.5 * TILE, y: chaseFloor });
  const nextShot = () => {
    for (let step = 0; step < 300; step++) {
      const shot = built.update(e, STEP, level, chicken);
      if (shot) return shot;
    }
    return null;
  };
  assert.equal(nextShot()?.kind, 'stick');
  assert.equal(e.phase, 'balls');
  e.stickAt = { x: 2.5 * TILE, y: chaseFloor };
  built.update(e, STEP, level, chicken);
  assert.equal(e.stickAt, null);
  assert.equal(e.vx, 0);
  assert.equal(nextShot()?.kind, 'ball');
});
