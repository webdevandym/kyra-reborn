import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE, STEP, RULES, STEPS } from '../src/config.js';
import { parseLevel, tileAt } from '../src/core/level.js';
import { createWorld } from '../src/core/world.js';
import { createGame } from '../src/core/game.js';
import { createStep, updateSteps, touchSteps, standingSteps } from '../src/core/steps.js';
import { spaceDef, types } from './helpers.js';

const IDLE = { left: false, right: false, jumpHeld: false, jumpPressed: false };
const FLOOR = 11 * TILE;
const LEDGE_X = 12.5 * TILE;

const space = () => parseLevel(spaceDef());
const ofType = (events, type) => events.filter((e) => e.type === type);

function calmWorld(level = space()) {
  const world = createWorld(level);
  world.enemies = [];
  world.projectiles = [];
  world.player.invuln = 99;
  return world;
}

function standAt(p, x, y) {
  Object.assign(p, { x, y, prevBottom: y, vx: 0, vy: 0, onGround: true, jumping: false, invuln: 99 });
}

const standOn = (p, step) => standAt(p, step.x + step.w / 2, step.y);

function run(world, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    world.player.invuln = 99;
    events.push(...world.step(STEP, IDLE));
  }
  return events;
}

function hopOnto(world, x) {
  const p = world.player;
  const events = world.step(STEP, { ...IDLE, right: p.x < x, left: p.x > x, jumpHeld: true, jumpPressed: true });
  for (let i = 0; i < 240 && !p.onGround; i++) {
    events.push(...world.step(STEP, { ...IDLE, right: p.x < x - 4, left: p.x > x + 4, jumpHeld: true }));
  }
  assert.equal(p.onGround, true, 'the chicken landed');
  return events;
}

function startGame(def) {
  const game = createGame([def]);
  game.confirm();
  while (game.state === 'intro') game.tick(STEP, IDLE);
  assert.equal(game.state, 'playing');
  return game;
}

function dieAndRespawn(game) {
  const p = game.world.player;
  standAt(p, p.x, game.level.height + RULES.fallLimit + 1);
  const events = game.tick(STEP, IDLE);
  assert.equal(game.state, 'dying');
  for (let i = 0; game.state === 'dying' && i < 1000; i++) events.push(...game.tick(STEP, IDLE));
  assert.equal(game.state, 'playing');
  return events;
}

test('a step wobbles for STEPS.wobble after the chicken lands on it, then falls faster and faster', () => {
  const world = calmWorld();
  const p = world.player;
  const [step] = world.steps;
  standOn(p, step);

  const shakes = ofType(world.step(STEP, IDLE), 'stepShake');
  assert.deepEqual(shakes, [{ type: 'stepShake', x: step.x + step.w / 2, y: step.y }]);
  assert.equal(p.ride, step);
  assert.equal(step.state, 'wobble');
  assert.equal(step.timer, STEPS.wobble);

  const later = [];
  let frames = 0;
  while (step.state === 'wobble' && frames < 1000) {
    assert.equal(step.y, step.homeY, 'a wobbling step stays in place');
    later.push(...world.step(STEP, IDLE));
    frames++;
  }
  assert.equal(step.state, 'falling');
  assert.ok(Math.abs(frames * STEP - STEPS.wobble) <= STEP + 1e-9, `fell after ${frames} frames`);

  const drops = [];
  for (let i = 0; i < 30; i++) {
    const before = step.y;
    later.push(...world.step(STEP, IDLE));
    drops.push(step.y - before);
    assert.equal(step.dy, drops[i]);
  }
  for (let i = 1; i < drops.length; i++) {
    assert.ok(drops[i] > drops[i - 1], `drop ${i} (${drops[i]}) is bigger than drop ${i - 1} (${drops[i - 1]})`);
    assert.ok(Math.abs(drops[i] - drops[i - 1] - STEPS.fallAccel * STEP * STEP) < 1e-9);
  }
  assert.deepEqual(ofType(later, 'stepShake'), [], 'a step shakes once');
});

test('the chicken riding a falling step goes down with it and loses a life in the pit', () => {
  const world = calmWorld();
  const p = world.player;
  const [step] = world.steps;
  standOn(p, step);
  const events = [];
  let rode = 0;
  for (let i = 0; i < 1200 && !world.done; i++) {
    events.push(...world.step(STEP, IDLE));
    if (world.done || step.state !== 'falling') continue;
    assert.equal(p.ride, step, `the chicken rides the step at frame ${i}`);
    assert.ok(Math.abs(p.y - step.y) < 1, `the chicken stays on the step (${p.y} vs ${step.y})`);
    rode++;
  }
  assert.ok(rode > 10, `rode the falling step for ${rode} frames`);
  assert.deepEqual(types(events).filter((t) => t === 'hit'), ['hit']);
  assert.equal(world.done, true);
  assert.equal(p.dead, true);
  assert.ok(step.y > world.level.height, 'the step left the screen');
  assert.ok(p.y > world.level.height + RULES.fallLimit);
});

test('a chicken who jumps on in time reaches the next step', () => {
  const world = calmWorld();
  const p = world.player;
  const [one, two] = world.steps;
  standOn(p, one);
  run(world, STEPS.wobble / 2);
  assert.equal(one.state, 'wobble', 'step 1 has not fallen yet');

  const onTwo = hopOnto(world, two.x + two.w / 2);
  assert.equal(p.ride, two);
  assert.equal(p.y, two.y);
  assert.deepEqual(ofType(onTwo, 'stepShake'), [{ type: 'stepShake', x: two.x + two.w / 2, y: two.y }]);
  assert.equal(two.state, 'wobble');

  hopOnto(world, 21 * TILE);
  assert.equal(p.ride, null);
  assert.equal(p.y, 8 * TILE, 'the chicken stands on the third step');

  run(world, 3);
  assert.equal(world.done, false);
  assert.equal(p.onGround, true);
  assert.equal(p.y, 8 * TILE, 'the third step holds');
  assert.deepEqual(world.steps.map((s) => s.state), ['gone', 'gone']);
  assert.deepEqual(standingSteps(world.steps), []);
});

test('a step that is not touched never moves', () => {
  const level = space();
  const fresh = () => level.steps.map(createStep);
  const world = calmWorld(level);
  run(world, 5);
  assert.deepEqual(world.steps, fresh());

  const alone = fresh();
  for (let i = 0; i < 600; i++) updateSteps(alone, STEP, level);
  assert.deepEqual(alone, fresh());
  assert.equal(touchSteps(alone, { ride: null }), null);
  assert.deepEqual(alone, fresh());

  const [one, two] = world.steps;
  standOn(world.player, one);
  run(world, STEP);
  assert.equal(one.state, 'wobble');
  standAt(world.player, LEDGE_X, FLOOR);
  run(world, 3);
  assert.equal(one.state, 'gone');
  assert.deepEqual(two, fresh()[1], 'step 2 never moves while step 1 falls');
});

test('a fallen step stays gone in the same life and is back in place after a lost life', () => {
  const def = spaceDef();
  const game = startGame(def);
  const level = game.level;
  const world = game.world;
  world.enemies = [];
  const [one, two] = world.steps;
  standOn(world.player, one);
  run(world, STEP);
  assert.equal(one.state, 'wobble');
  standAt(world.player, LEDGE_X, FLOOR);
  run(world, 3);
  assert.equal(one.state, 'gone');
  const goneY = one.y;

  run(world, 5);
  assert.equal(one.state, 'gone', 'a fallen step does not come back in the same life');
  assert.equal(one.y, goneY);
  assert.deepEqual(standingSteps(world.steps), [two]);

  dieAndRespawn(game);
  assert.notEqual(game.world, world);
  assert.deepEqual(game.world.steps, level.steps.map(createStep));
  assert.deepEqual(game.world.steps.map((s) => s.state), ['still', 'still']);
  assert.equal(standingSteps(game.world.steps).length, 2);
});

test('level.tiles is never changed by steps', () => {
  const level = space();
  const before = structuredClone(level.tiles);
  const world = calmWorld(level);
  const [one, two] = world.steps;
  standOn(world.player, one);
  run(world, STEP);
  standAt(world.player, LEDGE_X, FLOOR);
  run(world, 3);
  standOn(world.player, two);
  for (let i = 0; i < 1200 && !world.done; i++) world.step(STEP, IDLE);
  assert.equal(world.done, true);
  assert.deepEqual(world.steps.map((s) => s.state), ['gone', 'gone']);
  assert.deepEqual(level.tiles, before);
  for (const spec of level.steps) {
    for (let col = spec.col; col < spec.col + spec.w / TILE; col++) assert.equal(tileAt(level, col, spec.row), 'empty');
  }
  const again = calmWorld(level);
  assert.deepEqual(again.steps, level.steps.map(createStep));
});
