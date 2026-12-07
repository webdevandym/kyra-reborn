import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE, STEP, RULES, PORTAL, BUBBLE, ALIEN, SQUAD, METEOR, PLASMA, LASER } from '../src/config.js';
import { parseLevel } from '../src/core/level.js';
import { createWorld, goalBlocked } from '../src/core/world.js';
import { createEnemy } from '../src/core/enemies.js';
import { createGame } from '../src/core/game.js';
import { spaceDef, testLevel, runSteps, types } from './helpers.js';

const IDLE = { left: false, right: false, jumpHeld: false, jumpPressed: false };
const RIGHT = { ...IDLE, right: true };
const HOP = { ...IDLE, jumpHeld: true, jumpPressed: true };
const FLOOR = 11 * TILE;

const space = (options) => parseLevel(spaceDef(options));
const feetOf = (col, row = 10) => ({ x: (col + 0.5) * TILE, y: (row + 1) * TILE });
const ofType = (events, type) => events.filter((e) => e.type === type);
const ballsOf = (world) => world.enemies.filter((e) => e.kind === 'redball');
const alienOf = (world) => world.enemies.find((e) => e.kind === 'alien');

function standAt(p, x, y = FLOOR) {
  Object.assign(p, { x, y, prevBottom: y, vx: 0, vy: 0, onGround: true, jumping: false });
}

function hangAt(p, x, y) {
  Object.assign(p, { x, y, prevBottom: y, vx: 0, vy: 0, onGround: false, jumping: false });
}

function dropOnto(p, e) {
  const y = e.y - e.h + 4;
  Object.assign(p, { x: e.x, y, prevBottom: y, vx: 0, vy: 120, onGround: false, jumping: false, invuln: 99 });
}

function wakeAlien(world) {
  const a = alienOf(world);
  const p = world.player;
  standAt(p, a.x - 3 * TILE);
  p.invuln = 99;
  for (let i = 0; i < 240 && !(a.mode === 'awake' && a.onGround); i++) world.step(STEP, IDLE);
  assert.equal(a.mode, 'awake');
  assert.equal(a.onGround, true);
  return a;
}

function stomp(world, e) {
  dropOnto(world.player, e);
  const events = world.step(STEP, IDLE);
  const hit = events.find((ev) => ev.type === 'stomp' && ev.kind === e.kind);
  assert.ok(hit, `the ${e.kind} at x ${e.x} is stomped`);
  return { events, result: hit.result };
}

function kill(world, e) {
  if (e.lives > 1) e.lives = 1;
  const { events, result } = stomp(world, e);
  assert.equal(result, 'defeated', `the ${e.kind} at x ${e.x} is defeated`);
  return events;
}

function startGame(def) {
  const game = createGame([def]);
  game.confirm();
  while (game.state === 'intro') game.tick(STEP, IDLE);
  assert.equal(game.state, 'playing');
  return game;
}

function warpThrough(game, index) {
  const gate = game.world.portals[index];
  gate.open = true;
  standAt(game.world.player, gate.x, gate.y);
  game.world.player.invuln = 99;
  return game.tick(STEP, IDLE);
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

function calmSpace(options) {
  const world = createWorld(space(options));
  world.enemies = [];
  world.projectiles = [];
  return world;
}

function touchBubble(world) {
  const [bubble] = world.bubbles;
  hangAt(world.player, bubble.x, bubble.y + 20);
  world.player.invuln = 99;
  const events = world.step(STEP, IDLE);
  assert.ok(types(events).includes('bubble'), 'the chicken touched the bubble');
  assert.equal(world.player.bubble, true);
  return events;
}

test('each space savepoint is reached once when the chicken passes it and emits savepoint', () => {
  const level = space();
  const world = calmSpace();
  const p = world.player;
  const saves = (events) => ofType(events, 'savepoint');
  assert.deepEqual(world.savepoints, [
    { ...feetOf(38), reached: false },
    { ...feetOf(75), reached: false },
  ]);
  assert.deepEqual(world.savepoints.map(({ x, y }) => ({ x, y })), level.savepoints);

  for (const [index, flag] of world.savepoints.entries()) {
    standAt(p, flag.x - 1);
    p.invuln = 99;
    assert.deepEqual(saves(world.step(STEP, IDLE)), []);
    assert.equal(flag.reached, false);

    standAt(p, flag.x);
    assert.deepEqual(saves(world.step(STEP, IDLE)), [{ type: 'savepoint', x: flag.x, y: flag.y }]);
    assert.deepEqual(world.savepoints.map((s) => s.reached), [true, index === 1]);

    standAt(p, flag.x - TILE);
    const later = [];
    runSteps(Math.round(1 / STEP), () => later.push(...world.step(STEP, RIGHT)));
    assert.ok(p.x > flag.x + 2 * TILE, `walked back past the flag to x ${p.x}`);
    assert.deepEqual(saves(later), []);
  }
  assert.equal(world.checkpointReached, false, 'the forest flag is not used in space');
});

test('restarting at savepoint 2 marks both savepoints reached', () => {
  const level = space();
  const [one, two] = level.savepoints;
  const reached = (world) => world.savepoints.map((s) => s.reached);
  assert.deepEqual(reached(createWorld(level)), [false, false]);
  assert.deepEqual(reached(createWorld(level, new Set(), { start: one })), [true, false]);
  assert.deepEqual(reached(createWorld(level, new Set(), { start: two })), [true, true]);

  const game = startGame(spaceDef());
  const moves = (events) => types(events).filter((t) => t === 'warp' || t === 'savepoint');
  assert.deepEqual(moves(warpThrough(game, 0)), ['warp', 'savepoint'], 'portal 1 drops her on savepoint 1');
  assert.deepEqual(game.checkpoint, one);
  assert.deepEqual(moves(warpThrough(game, 1)), ['warp', 'savepoint'], 'portal 2 drops her on savepoint 2');
  assert.deepEqual(game.checkpoint, two);

  dieAndRespawn(game);
  const world = game.world;
  assert.deepEqual([world.player.x, world.player.y], [two.x, two.y]);
  assert.deepEqual(reached(world), [true, true]);
  const after = [];
  runSteps(10, () => after.push(...game.tick(STEP, IDLE)));
  assert.equal(game.state, 'playing');
  assert.deepEqual(ofType(after, 'savepoint'), [], 'standing on the flag again fires nothing');
});

test('beating a red ball opens the portal of its part and never calls the grandmother', () => {
  const world = createWorld(space());
  assert.deepEqual(world.portals, [
    { ...feetOf(34), w: PORTAL.w, h: PORTAL.h, open: false, openedAt: 0, room: 0 },
    { ...feetOf(70), w: PORTAL.w, h: PORTAL.h, open: false, openedAt: 0, room: 1 },
  ]);
  world.house = { x: 20 * TILE, y: FLOOR };
  const [one, two] = ballsOf(world);
  const worm = world.enemies.find((e) => e.kind === 'worm');
  const opened = (e) => ofType(kill(world, e), 'portalOpen');

  assert.deepEqual(opened(worm), [], 'a worm opens nothing');
  assert.deepEqual(opened(two), [{ type: 'portalOpen', ...feetOf(70) }]);
  assert.deepEqual(world.portals.map((g) => g.open), [false, true], 'only the portal of its own part');
  assert.equal(world.portals[1].openedAt, world.time);
  assert.deepEqual(opened(one), [{ type: 'portalOpen', ...feetOf(34) }]);
  assert.deepEqual(world.portals.map((g) => g.open), [true, true]);
  assert.equal(world.portals[0].openedAt, world.time);

  assert.equal(world.grandmaOut, false);
  assert.equal(world.enemies.some((e) => e.kind === 'grandma'), false);
});

test('stomping the alien or a squad alien without beating it throws the chicken back', () => {
  const world = createWorld(space());
  const p = world.player;
  const a = wakeAlien(world);
  const first = stomp(world, a);
  assert.equal(first.result, 'hurt');
  assert.equal(a.lives, ALIEN.lives - 1);
  assert.equal(p.vx, a.dir * ALIEN.knockback);
  assert.notEqual(p.vx, 0);

  const squad = createEnemy({ kind: 'squad', ...feetOf(85) });
  world.enemies.push(squad);
  const second = stomp(world, squad);
  assert.equal(second.result, 'hurt');
  assert.equal(squad.lives, SQUAD.lives - 1);
  assert.equal(p.vx, squad.dir * SQUAD.knockback);
  assert.notEqual(p.vx, 0);

  const last = createEnemy({ kind: 'squad', ...feetOf(90) });
  world.enemies.push(last);
  kill(world, last);
  assert.equal(p.vx, 0, 'the beating stomp is a plain bounce');
});

test('goalBlocked holds while the alien or a squad alien lives', () => {
  for (const kind of ['alien', 'squad']) {
    assert.equal(goalBlocked({ enemies: [{ kind, alive: true }] }), true, kind);
    assert.equal(goalBlocked({ enemies: [{ kind, alive: false }] }), false, `a defeated ${kind}`);
  }
  assert.equal(goalBlocked({ enemies: ['redball', 'worm', 'microbe'].map((kind) => ({ kind, alive: true })) }), false);

  const world = createWorld(space());
  world.saucer.waiting = 0;
  assert.equal(world.goal.locked, true, 'the rocket starts locked by the alien');
  const squad = createEnemy({ kind: 'squad', ...feetOf(85) });
  world.enemies.push(squad);
  const a = wakeAlien(world);
  assert.deepEqual(ofType(kill(world, a), 'goalOpen'), []);
  assert.equal(world.goal.locked, true, 'the squad alien still holds the lock');
  assert.equal(ballsOf(world).length, 2);
  assert.deepEqual(ofType(kill(world, squad), 'goalOpen'), [{ type: 'goalOpen', x: world.goal.x, y: world.goal.y }]);
  assert.equal(world.goal.locked, false, 'the red balls play no part in the lock');
});

test('the space bubble lasts BUBBLE.spaceTime, survives landings and pops in mid-air at time', () => {
  const world = calmSpace();
  const p = world.player;
  assert.equal(p.bubbleTime, 0);
  touchBubble(world);
  assert.equal(p.bubbleTime, BUBBLE.spaceTime);

  standAt(p, 28.5 * TILE);
  let ticks = 0;
  const events = [];
  while (p.bubbleTime > 0.5) {
    p.invuln = 99;
    events.push(...world.step(STEP, HOP));
    ticks += 1;
  }
  assert.ok(ofType(events, 'land').length >= 3, `landed ${ofType(events, 'land').length} times`);
  assert.deepEqual(ofType(events, 'bubblePop'), []);
  assert.equal(p.bubble, true);

  hangAt(p, 28.5 * TILE, 3 * TILE);
  let popped = null;
  for (let i = 0; i < Math.round(2 / STEP) && !popped; i++) {
    p.invuln = 99;
    const tick = world.step(STEP, IDLE);
    ticks += 1;
    popped = tick.find((e) => e.type === 'bubblePop') ?? null;
  }
  assert.ok(popped, 'the bubble popped');
  assert.equal(p.onGround, false, 'it pops in mid-air');
  assert.equal(p.bubble, false);
  assert.equal(p.bubbleTime, 0);
  assert.ok(Math.abs(ticks * STEP - BUBBLE.spaceTime) <= STEP + 1e-9, `popped after ${ticks * STEP} s`);

  let fastest = 0;
  runSteps(Math.round(0.3 / STEP), () => {
    p.invuln = 99;
    world.step(STEP, IDLE);
    fastest = Math.max(fastest, p.vy);
  });
  assert.ok(fastest > BUBBLE.fallSpeed * 2, `falls freely again at ${fastest}`);
});

test('the sea bubble still pops on the first landing', () => {
  const level = testLevel(['....o.........', '..............', '..............', 'C.........H..G', '##############'], { theme: 'sea' });
  const world = createWorld(level);
  world.enemies = [];
  const p = world.player;
  touchBubble(world);
  assert.equal(p.bubbleTime, 0, 'the sea bubble has no timer');

  let landing = null;
  for (let i = 0; i < Math.round(6 / STEP) && !landing; i++) {
    p.invuln = 99;
    const tick = world.step(STEP, IDLE);
    if (tick.some((e) => e.type === 'land')) landing = tick;
    else assert.equal(p.bubble, true, 'still in the bubble before landing');
  }
  assert.ok(landing, 'the chicken landed');
  assert.ok(types(landing).includes('bubblePop'));
  assert.equal(p.bubble, false);
});

test('the space bubble caps falls at BUBBLE.fallSpeed and does not stop a hit', () => {
  const world = calmSpace();
  const p = world.player;
  touchBubble(world);
  hangAt(p, 28.5 * TILE, 3 * TILE);
  let fastest = 0;
  for (let i = 0; i < Math.round(1 / STEP); i++) {
    p.invuln = 99;
    world.step(STEP, IDLE);
    fastest = Math.max(fastest, p.vy);
  }
  assert.equal(p.onGround, false);
  assert.ok(fastest <= BUBBLE.fallSpeed + 1e-9, `fell at ${fastest}`);
  assert.ok(fastest > BUBBLE.fallSpeed - 1, `reached the cap at ${fastest}`);

  standAt(p, 28.5 * TILE);
  p.invuln = 0;
  world.enemies.push(createEnemy({ kind: 'worm', x: p.x, y: FLOOR }));
  assert.equal(p.bubble, true);
  assert.ok(types(world.step(STEP, IDLE)).includes('hit'), 'a worm touch still costs a life');

  const shot = calmSpace();
  touchBubble(shot);
  standAt(shot.player, 28.5 * TILE);
  shot.player.invuln = 0;
  shot.projectiles.push({ kind: 'meteor', x: shot.player.x, y: FLOOR - 20, vx: -METEOR.speed, vy: 0 });
  assert.ok(types(shot.step(STEP, IDLE)).includes('hit'), 'a meteor still costs a life');
});

test('a shield stops one meteor, one plasma ball and one laser bolt', () => {
  for (const [kind, cfg] of [['meteor', METEOR], ['plasma', PLASMA], ['laser', LASER]]) {
    const world = calmSpace();
    const p = world.player;
    const [teal] = world.teals;
    standAt(p, teal.x);
    assert.ok(types(world.step(STEP, IDLE)).includes('shieldUp'), `${kind}: the turquoise crystal gives a shield`);
    assert.deepEqual([p.shield, p.shieldAll], [true, true]);

    p.invuln = 0;
    world.projectiles.push({ kind, x: p.x, y: FLOOR - 20, vx: -cfg.speed, vy: 0 });
    const events = world.step(STEP, IDLE);
    assert.ok(types(events).includes('shieldPop'), `${kind} pops the shield`);
    assert.deepEqual(ofType(events, 'hit'), [], `${kind} costs no life`);
    assert.equal(p.dead, false);
    assert.deepEqual([p.shield, p.shieldAll], [false, false]);
    assert.deepEqual(world.projectiles, [], `the ${kind} is spent`);
  }
});
