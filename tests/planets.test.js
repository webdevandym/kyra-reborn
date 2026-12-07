import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE, STEP, RULES, PLAYER, PLANET } from '../src/config.js';
import { parseLevel } from '../src/core/level.js';
import { createWorld } from '../src/core/world.js';
import { createGame } from '../src/core/game.js';
import { createPlanet, updatePlanets, planetHits } from '../src/core/planets.js';
import { spaceDef, types, near } from './helpers.js';

const IDLE = { left: false, right: false, jumpHeld: false, jumpPressed: false };
const FLOOR = 11 * TILE;
const SPEC = { id: '6,9', col: 6, x: 6.5 * TILE, restY: 9.5 * TILE };
const REACH = PLANET.triggerTiles * TILE;

const body = (x, y) => ({ x, y, w: PLAYER.w, h: PLAYER.h });

function lowered(spec = SPEC) {
  const planet = createPlanet(spec);
  const close = { x: spec.x };
  for (let i = 0; i < 1000 && planet.state !== 'swinging'; i++) updatePlanets([planet], STEP, close);
  assert.equal(planet.state, 'swinging');
  return planet;
}

function standAt(p, x, y) {
  Object.assign(p, { x, y, prevBottom: y, vx: 0, vy: 0, onGround: true, jumping: false, invuln: 99 });
}

function planetWorld() {
  const world = createWorld(parseLevel(spaceDef({ marks: { air: { 6: '@' } } })));
  world.enemies = [];
  world.projectiles = [];
  const [planet] = world.planets;
  for (let i = 0; i < 1000 && planet.state !== 'swinging'; i++) {
    world.player.invuln = 99;
    world.step(STEP, IDLE);
  }
  assert.equal(planet.state, 'swinging');
  return { world, planet };
}

function dropOntoPlanet(world, planet) {
  const next = { ...planet };
  updatePlanets([next], STEP, world.player);
  const y = next.by - PLANET.radius + 6;
  Object.assign(world.player, { x: next.bx, y, prevBottom: y - 2, vx: 0, vy: 120, onGround: false, jumping: false, invuln: 0 });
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
  game.tick(STEP, IDLE);
  assert.equal(game.state, 'dying');
  for (let i = 0; game.state === 'dying' && i < 1000; i++) game.tick(STEP, IDLE);
  assert.equal(game.state, 'playing');
}

test('a planet stays up until the chicken is within PLANET.triggerTiles tiles, then lowers over PLANET.lowerTime', () => {
  const planet = createPlanet(SPEC);
  assert.deepEqual(planet, { id: SPEC.id, x: SPEC.x, length: SPEC.restY, rope: 0, state: 'up', t: 0, bx: SPEC.x, by: 0 });

  const far = { x: SPEC.x - REACH - 1 };
  for (const chicken of [far, { x: SPEC.x + REACH + 1 }]) {
    for (let i = 0; i < 600; i++) updatePlanets([planet], STEP, chicken);
    assert.equal(planet.state, 'up');
    assert.equal(planet.rope, 0);
    assert.equal(planet.by, 0);
  }
  assert.equal(planetHits([planet], body(SPEC.x, PLAYER.h)), false, 'a planet that is up never hits');

  updatePlanets([planet], STEP, { x: SPEC.x + REACH });
  assert.equal(planet.state, 'lowering');
  let frames = 1;
  while (planet.state === 'lowering' && frames < 1000) {
    assert.ok(near(planet.rope, (planet.length * frames * STEP) / PLANET.lowerTime, 1e-6), `rope ${planet.rope} at frame ${frames}`);
    assert.ok(planet.rope <= planet.length);
    assert.equal(planet.bx, planet.x);
    assert.equal(planet.by, planet.rope);
    updatePlanets([planet], STEP, far);
    frames++;
  }
  assert.equal(planet.state, 'swinging', 'it keeps lowering after the chicken walks away');
  assert.ok(Math.abs(frames * STEP - PLANET.lowerTime) <= STEP + 1e-9, `lowered in ${frames} frames`);
  assert.equal(planet.rope, planet.length);
  assert.equal(planet.bx, SPEC.x);
  assert.equal(planet.by, SPEC.restY);
});

test('a lowered planet swings with PLANET.period and its lowest point is its rest point', () => {
  const planet = lowered();
  const chicken = { x: SPEC.x };
  const perPeriod = Math.round(PLANET.period / STEP);
  const xs = [];
  const ys = [];
  for (let i = 0; i < 2 * perPeriod; i++) {
    updatePlanets([planet], STEP, chicken);
    xs.push(planet.bx);
    ys.push(planet.by);
    assert.equal(planet.state, 'swinging');
    assert.equal(planet.rope, planet.length);
    assert.ok(near(Math.hypot(planet.bx - planet.x, planet.by), planet.length, 1e-9), 'the planet stays on its rope');
  }
  assert.ok(Math.max(...ys) <= SPEC.restY + 1e-9, 'it never dips below its rest point');
  assert.ok(Math.max(...ys) > SPEC.restY - 0.05, 'it passes through its rest point');
  const sway = SPEC.restY * Math.sin(PLANET.swingAngle);
  assert.ok(near(Math.max(...xs), SPEC.x + sway, 0.5), `swings right to ${Math.max(...xs)}`);
  assert.ok(near(Math.min(...xs), SPEC.x - sway, 0.5), `swings left to ${Math.min(...xs)}`);
  for (let i = 0; i < perPeriod; i += 13) {
    assert.ok(near(xs[i + perPeriod], xs[i], 1e-6) && near(ys[i + perPeriod], ys[i], 1e-6), `frame ${i} repeats one period later`);
  }
});

test('touching a planet costs a life, or the shield when one is up, and it cannot be stomped', () => {
  const bare = planetWorld();
  dropOntoPlanet(bare.world, bare.planet);
  assert.ok(bare.world.player.vy > 0, 'the chicken comes down on the planet from above');
  const hit = types(bare.world.step(STEP, IDLE));
  assert.ok(!hit.includes('stomp'));
  assert.deepEqual(hit.filter((t) => t === 'hit'), ['hit']);
  assert.equal(bare.world.done, true);
  assert.equal(bare.world.player.dead, true);

  const shielded = planetWorld();
  const p = shielded.world.player;
  p.shield = true;
  p.shieldAll = true;
  dropOntoPlanet(shielded.world, shielded.planet);
  const popped = types(shielded.world.step(STEP, IDLE));
  assert.ok(!popped.includes('stomp'));
  assert.ok(!popped.includes('hit'));
  assert.deepEqual(popped.filter((t) => t === 'shieldPop'), ['shieldPop']);
  assert.equal(p.shield, false);
  assert.equal(p.shieldAll, false);
  assert.equal(p.invuln, PLAYER.spawnGrace);
  assert.ok(p.vy > 0, 'no stomp bounce');
  assert.equal(shielded.world.done, false);
});

test('the rope never hits', () => {
  const half = createPlanet(SPEC);
  for (let i = 0; i < Math.round(PLANET.lowerTime / STEP / 2); i++) updatePlanets([half], STEP, { x: SPEC.x });
  assert.equal(half.state, 'lowering');
  assert.equal(planetHits([half], body(half.bx, half.by - PLANET.radius - 1)), false);
  assert.equal(planetHits([half], body(half.bx, half.by - PLANET.radius + 1)), true);

  const planet = lowered();
  assert.equal(planetHits([planet], body(planet.x, planet.by - PLANET.radius - 1)), false);
  assert.equal(planetHits([planet], body(planet.x, planet.by - PLANET.radius + 1)), true);

  for (let i = 0; i < Math.round(PLANET.period / 4 / STEP); i++) updatePlanets([planet], STEP, { x: SPEC.x });
  assert.ok(planet.bx > planet.x + TILE, 'the planet has swung out');
  const midX = (planet.x + planet.bx) / 2;
  const midY = planet.by / 2 + PLAYER.h / 2;
  assert.equal(planetHits([planet], body(midX, midY)), false);
  assert.equal(planetHits([planet], body(planet.bx, planet.by - PLANET.radius + 1)), true);
});

test('planets are back up after a lost life', () => {
  const def = spaceDef({ marks: { upper: { 28: '@' } } });
  const game = startGame(def);
  const world = game.world;
  world.enemies = [];
  const [planet] = world.planets;
  standAt(world.player, 26.5 * TILE, FLOOR);
  for (let i = 0; i < 1000 && planet.state !== 'swinging'; i++) {
    world.player.invuln = 99;
    game.tick(STEP, IDLE);
  }
  assert.equal(planet.state, 'swinging');

  dieAndRespawn(game);
  assert.notEqual(game.world, world);
  assert.deepEqual(game.world.planets, game.level.planets.map(createPlanet));
  for (let i = 0; i < 60; i++) {
    game.world.player.invuln = 99;
    game.tick(STEP, IDLE);
  }
  assert.deepEqual(game.world.planets.map((pl) => pl.state), ['up'], 'it stays up while the chicken is far away');
});
