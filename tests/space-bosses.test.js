import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE, STEP, RULES, ALIEN, SQUAD, LAUNCH, METEOR } from '../src/config.js';
import { roomIndex } from '../src/core/level.js';
import { createEnemy } from '../src/core/enemies.js';
import { createGame } from '../src/core/game.js';
import { spaceDef, runSteps, types, near } from './helpers.js';

const IDLE = { left: false, right: false, jumpHeld: false, jumpPressed: false };
const FLOOR = 11 * TILE;
const CALM = { feet: { 8: '.', 10: '.', 45: '.', 80: '.', 84: '.' } };
const BOSSES = new Set(['alien', 'squad']);

const moonDef = (id = 'moon') => spaceDef({ id, marks: CALM });
const ofType = (events, type) => events.filter((e) => e.type === type);
const alienOf = (world) => world.enemies.find((e) => e.kind === 'alien');
const squadsOf = (world) => world.enemies.filter((e) => e.kind === 'squad' && e.alive);
const ready = (e) => e.alive && !e.hidden && !e.inert && e.onGround && e.dizzy === 0;
const stomps = (events, kind) => events.filter((e) => e.type === 'stomp' && e.kind === kind);

function standAt(p, x, y = FLOOR) {
  Object.assign(p, { x, y, prevBottom: y, vx: 0, vy: 0, onGround: true, jumping: false });
}

function dropOnto(p, e) {
  const y = e.y - e.h + 4;
  Object.assign(p, { x: e.x, y, prevBottom: y, vx: 0, vy: 120, onGround: false, jumping: false, invuln: 99 });
}

function begin(defs = [moonDef()]) {
  const game = createGame(defs);
  game.confirm();
  game.lives = RULES.maxLives;
  const run = { game, events: [] };
  while (game.state === 'intro') run.events.push(...game.tick(STEP, IDLE));
  assert.equal(game.state, 'playing');
  return run;
}

function tick(run) {
  const events = run.game.tick(STEP, IDLE);
  run.events.push(...events);
  const bosses = run.game.world.enemies.filter((e) => e.alive && BOSSES.has(e.kind));
  assert.ok(bosses.length <= 1, `never two bosses at once: ${bosses.map((e) => e.kind)}`);
  return events;
}

function tickUntil(run, done, what, limit = 2400) {
  const events = [];
  for (let i = 0; i < limit && !done(); i++) events.push(...tick(run));
  assert.ok(done(), what);
  return events;
}

function park(run, x) {
  const p = run.game.world.player;
  standAt(p, x);
  p.invuln = 99;
}

function warp(run, index) {
  const gate = run.game.world.portals[index];
  gate.open = true;
  park(run, gate.x);
  const events = tick(run);
  assert.equal(ofType(events, 'warp').length, 1, `portal ${index + 1} warps`);
  return events;
}

function dieAndRespawn(run) {
  const { game } = run;
  const p = game.world.player;
  standAt(p, p.x, game.level.height + RULES.fallLimit + 1);
  const events = tick(run);
  assert.ok(types(events).includes('hit'), 'the chicken is lost');
  events.push(...tickUntil(run, () => game.state !== 'dying', 'the respawn'));
  assert.equal(game.state, 'playing');
  return events;
}

function stompOnce(run, e) {
  dropOnto(run.game.world.player, e);
  const events = tick(run);
  const hit = events.find((ev) => ev.type === 'stomp' && ev.kind === e.kind);
  assert.ok(hit, `the ${e.kind} at x ${e.x} is stomped`);
  return { events, result: hit.result };
}

function kill(run, e) {
  if (e.lives > 1) e.lives = 1;
  const { events, result } = stompOnce(run, e);
  assert.equal(result, 'defeated', `the ${e.kind} is defeated`);
  return events;
}

function stompOut(run, e, parkX, times = e.lives) {
  for (let i = 1; i <= times; i++) {
    park(run, parkX);
    tickUntil(run, () => ready(e), `the ${e.kind} is ready for stomp ${i}`);
    const expected = e.lives > 1 ? 'hurt' : 'defeated';
    assert.equal(stompOnce(run, e).result, expected, `stomp ${i} on the ${e.kind}`);
  }
}

function wakeAlien(run) {
  const a = alienOf(run.game.world);
  assert.equal(a.mode, 'asleep');
  park(run, a.x - 3 * TILE);
  tickUntil(run, () => a.mode === 'awake' && a.onGround, 'the alien wakes');
  return a;
}

function alienArrival(run) {
  const a = alienOf(run.game.world);
  assert.equal(a.mode, 'arriving');
  run.game.world.player.invuln = 99;
  tickUntil(run, () => a.mode === 'awake' && !a.hidden, 'the alien arrives');
  return a;
}

function armAlien(run) {
  const a = wakeAlien(run);
  tickUntil(run, () => a.cooldown <= ALIEN.windup, 'the alien is winding up for a shot');
  return a;
}

function ticksToPlasma(run) {
  let ticks = 0;
  while (ticks < 1000) {
    const events = tick(run);
    ticks++;
    if (ofType(events, 'plasma').length) return ticks;
  }
  assert.fail('the alien never fired');
}

function nextSquad(run) {
  const { world } = run.game;
  park(run, world.saucer.x - 3 * TILE);
  const events = tickUntil(run, () => squadsOf(world).length === 1, 'a squad alien comes out');
  assert.equal(ofType(events, 'squadOut').length, 1);
  return squadsOf(world)[0];
}

function openRocket(run) {
  const { game } = run;
  warp(run, 0);
  warp(run, 1);
  stompOut(run, alienArrival(run), game.level.rooms[2].left + 2 * TILE);
  for (let n = 1; n <= SQUAD.count; n++) {
    const e = nextSquad(run);
    stompOut(run, e, game.world.saucer.x - 3 * TILE);
  }
  assert.equal(game.world.saucer.waiting, 0);
  assert.equal(game.world.goal.locked, false, 'every boss is beaten');
}

function launch(run) {
  const { world } = run.game;
  park(run, world.goal.x);
  const touch = tick(run);
  assert.deepEqual(ofType(touch, 'launch'), [{ type: 'launch', x: world.goal.x, y: world.goal.y }]);
  return [...touch, ...tickUntil(run, () => run.game.state !== 'playing', 'the rocket lifts off')];
}

function sleepsThrough(run, a, x, y) {
  run.game.world.player.invuln = 99;
  const waiting = [];
  runSteps(Math.round(2 / STEP), () => waiting.push(...tick(run)));
  assert.deepEqual([a.mode, a.hidden, a.inert, a.x, a.y], ['asleep', false, true, x, y], 'it keeps sleeping in its UFO');
  assert.deepEqual(ofType(waiting, 'alienState'), []);
}

test('after a respawn in part 2 an awake alien is back asleep in its UFO with the lives it had left, and wakes as at the first meeting', () => {
  const run = begin();
  const { game } = run;
  const spec = game.level.enemies.find((e) => e.kind === 'alien');
  warp(run, 0);
  assert.equal(stompOnce(run, wakeAlien(run)).result, 'hurt');
  assert.deepEqual(game.alien, { state: 'awake', lives: ALIEN.lives - 1 });

  const respawn = dieAndRespawn(run);
  const { world, level } = game;
  const back = alienOf(world);
  assert.equal(roomIndex(level, world.player.x), 1);
  assert.deepEqual([back.mode, back.hidden, back.inert, back.lives, back.x, back.y], ['asleep', false, true, ALIEN.lives - 1, spec.x, spec.y]);
  assert.ok(Math.abs(back.x - world.player.x) > ALIEN.wakeRange * TILE, 'the savepoint is outside the wake range');
  assert.deepEqual(ofType(respawn, 'alienState'), []);
  sleepsThrough(run, back, spec.x, spec.y);

  const woke = run.events.length;
  wakeAlien(run);
  assert.deepEqual(ofType(run.events.slice(woke), 'alienState'), [{ type: 'alienState', state: 'awake', lives: ALIEN.lives - 1, woke: true }]);
});

test('after a respawn in part 3 an awake alien sleeps in its UFO ALIEN.napTiles before the big saucer, out of the wake range of the restart', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  assert.equal(stompOnce(run, wakeAlien(run)).result, 'hurt');
  warp(run, 1);
  alienArrival(run);

  dieAndRespawn(run);
  const { world, level } = game;
  const back = alienOf(world);
  const x = level.saucer.x - ALIEN.napTiles * TILE;
  assert.equal(roomIndex(level, world.player.x), 2);
  assert.deepEqual([back.mode, back.hidden, back.inert, back.lives, back.x, back.y], ['asleep', false, true, ALIEN.lives - 1, x, level.saucer.y]);
  assert.ok(Math.abs(back.x - world.player.x) > ALIEN.wakeRange * TILE, 'the savepoint is outside the wake range');
  sleepsThrough(run, back, x, level.saucer.y);
  assert.deepEqual(squadsOf(world), [], 'the squad stays in the saucer while the alien sleeps beside it');
});

test('a sleeping alien stays asleep after a respawn in part 2, and a beaten alien stays beaten', () => {
  const run = begin();
  const { game } = run;
  const spec = game.level.enemies.find((e) => e.kind === 'alien');
  warp(run, 0);
  dieAndRespawn(run);
  const a = alienOf(game.world);
  const p = game.world.player;
  assert.deepEqual([a.mode, a.hidden, a.inert, a.lives, a.x, a.y], ['asleep', false, true, ALIEN.lives, spec.x, spec.y]);
  assert.deepEqual(game.alien, { state: 'asleep', lives: ALIEN.lives });
  assert.ok(Math.abs(a.x - p.x) > ALIEN.wakeRange * TILE, 'the savepoint is outside the wake range');
  p.invuln = 99;
  const waiting = [];
  runSteps(Math.round(2 / STEP), () => waiting.push(...tick(run)));
  assert.deepEqual([a.mode, a.x, a.y], ['asleep', spec.x, spec.y]);
  assert.deepEqual(ofType(waiting, 'alienState'), []);

  kill(run, wakeAlien(run));
  assert.deepEqual(game.alien, { state: 'dead', lives: 0 });
  for (const part of [1, 2]) {
    if (part === 2) warp(run, 1);
    dieAndRespawn(run);
    assert.equal(roomIndex(game.level, game.world.player.x), part);
    assert.equal(alienOf(game.world), undefined, `part ${part + 1}: the beaten alien is not rebuilt`);
    assert.deepEqual(game.alien, { state: 'dead', lives: 0 });
  }
});

test('portal 1 leaves the sleeping alien asleep in part 2', () => {
  const run = begin();
  const { game } = run;
  const spec = game.level.enemies.find((e) => e.kind === 'alien');
  const a = alienOf(game.world);
  const through = warp(run, 0);
  assert.deepEqual(ofType(through, 'alienState'), []);
  assert.deepEqual([a.mode, a.hidden, a.inert, a.x, a.y], ['asleep', false, true, spec.x, spec.y]);
  assert.deepEqual(game.alien, { state: 'asleep', lives: ALIEN.lives });

  const later = [];
  runSteps(Math.round(2 / STEP), () => later.push(...tick(run)));
  assert.equal(a.mode, 'asleep');
  assert.deepEqual(ofType(later, 'alienState'), []);
});

test('after portal 2 an awake alien arrives 8 tiles in front of the chicken, out of plasma range', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  wakeAlien(run);
  warp(run, 1);
  const a = alienArrival(run);
  const p = game.world.player;
  assert.equal(ALIEN.arriveTiles, 8);
  assert.equal(a.x - p.x, ALIEN.arriveTiles * TILE, 'in front of her, since behind her is the wall');
  assert.ok(a.x - p.x > ALIEN.maxRange * TILE, 'too far away to shoot when it lands');
  assert.equal(roomIndex(game.level, a.x), 2);
});

test('with the alien still asleep, portal 2 wakes it and it follows; after a death in part 3 it sleeps by the big saucer and the level can be finished', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  const a = alienOf(game.world);
  assert.equal(a.mode, 'asleep');

  const through = warp(run, 1);
  assert.deepEqual(ofType(through, 'alienState'), [{ type: 'alienState', state: 'awake', lives: ALIEN.lives, woke: true }]);
  assert.deepEqual(game.alien, { state: 'awake', lives: ALIEN.lives });
  assert.deepEqual([a.mode, a.hidden, a.inert], ['arriving', true, true]);
  alienArrival(run);
  assert.equal(roomIndex(game.level, a.x), 2, 'it followed her into part 3');

  dieAndRespawn(run);
  assert.deepEqual([game.world.player.x, game.world.player.y], [game.level.savepoints[1].x, game.level.savepoints[1].y]);
  const back = alienOf(game.world);
  assert.deepEqual([back.mode, back.x], ['asleep', game.level.saucer.x - ALIEN.napTiles * TILE], 'after the respawn it sleeps by the big saucer');
  assert.equal(back.lives, ALIEN.lives);

  wakeAlien(run);
  stompOut(run, back, game.world.saucer.x - 3 * TILE);
  for (let n = 1; n <= SQUAD.count; n++) stompOut(run, nextSquad(run), game.world.saucer.x - 3 * TILE);
  assert.equal(game.world.goal.locked, false);
  launch(run);
  assert.equal(game.state, 'victory');
  assert.equal(ofType(run.events, 'goalOpen').length, 1);
  assert.equal(ofType(run.events, 'launch').length, 1);
  assert.equal(ofType(run.events, 'squadOut').length, SQUAD.count);
  assert.equal(stomps(run.events, 'alien').length, ALIEN.lives);
  assert.equal(stomps(run.events, 'squad').length, SQUAD.count * SQUAD.lives);
  assert.equal(ofType(run.events, 'death').length, 1);
});

test('the squad waits in the saucer while the alien lives, and the first comes out when the chicken is within SQUAD.releaseTiles', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  warp(run, 1);
  const { world, level } = game;
  const s = world.saucer;
  assert.deepEqual(s, { x: level.saucer.x, y: level.saucer.y, waiting: SQUAD.count, nextLives: SQUAD.lives, timer: 0 });
  assert.equal(world.goal.locked, true);

  park(run, s.x - 2 * TILE);
  const meanwhile = [];
  runSteps(Math.round(3 / STEP), () => meanwhile.push(...tick(run)));
  const a = alienOf(world);
  assert.deepEqual([a.alive, a.mode], [true, 'awake'], 'the alien is at the saucer');
  assert.deepEqual(ofType(meanwhile, 'squadOut'), [], 'no squad alien while the alien lives');
  assert.deepEqual(squadsOf(world), []);
  assert.equal(s.waiting, SQUAD.count);

  kill(run, a);
  const away = [];
  for (const side of [-1, 1]) {
    park(run, s.x + side * (SQUAD.releaseTiles + 0.5) * TILE);
    runSteps(Math.round(1 / STEP), () => away.push(...tick(run)));
  }
  assert.deepEqual(ofType(away, 'squadOut'), [], 'not while the chicken is further than SQUAD.releaseTiles');
  assert.equal(s.waiting, SQUAD.count);

  park(run, s.x - SQUAD.releaseTiles * TILE);
  const out = tick(run);
  assert.deepEqual(ofType(out, 'squadOut'), [{ type: 'squadOut', x: s.x, y: s.y }]);
  assert.deepEqual([s.waiting, s.nextLives], [SQUAD.count - 1, SQUAD.lives]);
  const [e] = squadsOf(world);
  assert.deepEqual([e.lives, e.emerging, e.inert], [SQUAD.lives, true, true]);
  assert.ok(e.vx > 0 && e.x > s.x, 'it hops out away from the chicken');
  assert.equal(world.goal.locked, true);
});

test('the next squad alien comes out SQUAD.nextDelay after the one before is beaten, never two at once', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  warp(run, 1);
  kill(run, alienArrival(run));
  const { world } = game;
  const s = world.saucer;

  const one = nextSquad(run);
  const meanwhile = [];
  runSteps(Math.round(4 / STEP), () => meanwhile.push(...tick(run)));
  assert.equal(one.alive, true);
  assert.deepEqual(ofType(meanwhile, 'squadOut'), [], 'the second waits while the first lives');
  assert.equal(s.waiting, SQUAD.count - 1);

  tickUntil(run, () => ready(one), 'squad alien 1 is ready');
  const beaten = kill(run, one);
  assert.deepEqual(ofType(beaten, 'squadOut'), []);
  assert.equal(s.timer, SQUAD.nextDelay);
  park(run, s.x - 3 * TILE);
  let ticks = 0;
  let out = [];
  while (!out.length && ticks < 1000) {
    out = ofType(tick(run), 'squadOut');
    ticks++;
  }
  assert.equal(out.length, 1);
  assert.ok(Math.abs(ticks - Math.round(SQUAD.nextDelay / STEP)) <= 1, `came out ${ticks} ticks after`);
  assert.equal(s.waiting, 0);

  const two = squadsOf(world)[0];
  assert.notEqual(two, one);
  tickUntil(run, () => ready(two), 'squad alien 2 is ready');
  assert.deepEqual(ofType(kill(run, two), 'goalOpen'), [{ type: 'goalOpen', x: world.goal.x, y: world.goal.y }]);
  park(run, s.x - 3 * TILE);
  const after = [];
  runSteps(Math.round(3 / STEP), () => after.push(...tick(run)));
  assert.deepEqual(ofType(after, 'squadOut'), [], 'the saucer is empty');
});

test('after portal 2 the alien fires no sooner than ALIEN.fireEvery after it appears', () => {
  const run = begin();
  warp(run, 0);
  const a = armAlien(run);
  warp(run, 1);
  assert.equal(a.mode, 'arriving');
  alienArrival(run);
  const wait = ticksToPlasma(run) * STEP;
  assert.ok(wait >= ALIEN.fireEvery - 1e-9, `first plasma ${wait} s after it appears`);
});

test('after falling into a pit the alien fires no sooner than ALIEN.fireEvery after it appears', () => {
  const run = begin();
  warp(run, 0);
  const a = armAlien(run);
  Object.assign(a, { y: run.game.level.height + a.h + 5, vy: 0, onGround: false });
  tick(run);
  assert.equal(a.mode, 'arriving');
  alienArrival(run);
  const wait = ticksToPlasma(run) * STEP;
  assert.ok(wait >= ALIEN.fireEvery - 1e-9, `first plasma ${wait} s after it appears`);
});

test('after a respawn the alien woken again takes as long to fire its first plasma as at the first meeting', () => {
  const first = begin();
  warp(first, 0);
  wakeAlien(first);
  const fresh = ticksToPlasma(first);

  const run = begin();
  warp(run, 0);
  armAlien(run);
  dieAndRespawn(run);
  wakeAlien(run);
  assert.equal(ticksToPlasma(run), fresh);
});

test('no squad alien comes out before SQUAD.nextDelay after the alien is beaten next to the saucer, and one does after it', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  warp(run, 1);
  const a = alienArrival(run);
  const { world } = game;
  const s = world.saucer;
  Object.assign(a, { x: s.x - 2 * TILE, y: s.y, prevBottom: s.y, vx: 0, vy: 0, onGround: true, dizzy: 0 });
  kill(run, a);
  assert.equal(s.timer, SQUAD.nextDelay);

  let ticks = 0;
  let out = [];
  while (!out.length && ticks < 1000) {
    out = ofType(tick(run), 'squadOut');
    ticks++;
  }
  assert.equal(out.length, 1, 'a squad alien comes out');
  assert.ok(Math.abs(ticks - Math.round(SQUAD.nextDelay / STEP)) <= 1, `came out ${ticks} ticks after the alien was beaten`);
  assert.equal(squadsOf(world).length, 1);
});

test('beating the alien while the chicken stands at the saucer gives no hit, and the squad alien that comes out SQUAD.nextDelay later lands clear of her', () => {
  for (const offset of [-1, 0, 1]) {
    const run = begin();
    const { game } = run;
    warp(run, 0);
    warp(run, 1);
    const a = alienArrival(run);
    const { world } = game;
    const s = world.saucer;
    Object.assign(a, { x: s.x + offset * TILE, y: s.y, prevBottom: s.y, vx: 0, vy: 0, onGround: true, dizzy: 0 });
    kill(run, a);
    const p = world.player;
    assert.ok(Math.abs(p.x - s.x) <= TILE, `offset ${offset}: the chicken is at the saucer`);
    world.projectiles = [];
    p.invuln = 0;
    const side = Math.sign(s.x - p.x) || 1;

    const after = [];
    let squad = null;
    let landed = 0;
    for (let i = 1; i <= Math.round((SQUAD.nextDelay + 1.5) / STEP); i++) {
      after.push(...tick(run));
      squad ??= squadsOf(world)[0] ?? null;
      if (!squad) continue;
      if (squad.emerging) assert.equal(squad.inert, true, `offset ${offset}: harmless until it lands`);
      else landed ||= i;
    }
    assert.deepEqual(ofType(after, 'hit'), [], `offset ${offset}: no hit`);
    assert.deepEqual([p.dead, game.state], [false, 'playing']);
    assert.equal(ofType(after, 'squadOut').length, 1, `offset ${offset}: one squad alien came out`);
    assert.ok(landed > 0, `offset ${offset}: it landed`);
    assert.equal(Math.sign(squad.x - s.x), side, `offset ${offset}: it hopped out away from her`);
    assert.ok(Math.abs(squad.x - p.x) > (squad.w + p.w) / 2, `offset ${offset}: it lands clear of her`);
  }
});

test('after a death in the squad fight, beaten squad aliens stay beaten and the current one comes back with its hits kept; the rocket stays locked between them and exactly one goalOpen fires, after the last', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  warp(run, 1);
  kill(run, alienArrival(run));
  assert.deepEqual(game.alien, { state: 'dead', lives: 0 });
  assert.equal(game.world.goal.locked, true, 'the squad in the saucer holds the lock');
  const at = () => game.world.saucer.x - 3 * TILE;

  stompOut(run, nextSquad(run), at());
  assert.deepEqual(game.squad, { beaten: 1, lives: SQUAD.lives });
  assert.equal(game.world.goal.locked, true, 'locked between squad alien 1 and 2');
  assert.deepEqual(ofType(run.events, 'goalOpen'), []);

  const two = nextSquad(run);
  stompOut(run, two, at(), 2);
  assert.equal(two.lives, SQUAD.lives - 2);
  assert.deepEqual(game.squad, { beaten: 1, lives: SQUAD.lives - 2 });

  dieAndRespawn(run);
  const { world, level } = game;
  assert.deepEqual(world.saucer, { x: level.saucer.x, y: level.saucer.y, waiting: SQUAD.count - 1, nextLives: SQUAD.lives - 2, timer: 0 });
  assert.deepEqual(squadsOf(world), []);
  assert.equal(alienOf(world), undefined);
  assert.equal(world.goal.locked, true, 'still locked after the respawn');

  const from = run.events.length;
  const back = nextSquad(run);
  assert.equal(back.lives, SQUAD.lives - 2, 'it comes back with its hits kept');
  assert.deepEqual([world.saucer.waiting, world.saucer.nextLives], [0, SQUAD.lives]);
  assert.equal(world.goal.locked, true);
  stompOut(run, back, at());
  assert.equal(world.goal.locked, false);

  const opens = ofType(run.events, 'goalOpen');
  assert.deepEqual(opens, [{ type: 'goalOpen', x: world.goal.x, y: world.goal.y }]);
  const last = run.events.findLastIndex((ev) => ev.type === 'stomp' && ev.kind === 'squad');
  assert.equal(run.events[last].result, 'defeated');
  assert.deepEqual(run.events.slice(last, last + 3).map((ev) => ev.type), ['stomp', 'squadState', 'goalOpen'], 'it opens on the last defeat');
  park(run, at());
  runSteps(Math.round(3 / STEP), () => tick(run));
  assert.equal(ofType(run.events.slice(from), 'squadOut').length, 1, 'the beaten one stays beaten');
});

test('the launch hides the chicken, ignores a shot in flight and a walking worm, and emits goal after LAUNCH.time with no hit', () => {
  const run = begin();
  const { game } = run;
  openRocket(run);
  const { world } = game;
  const { goal } = world;
  const p = world.player;
  standAt(p, goal.x, goal.y);
  Object.assign(p, { invuln: 0, shield: false, shieldAll: false });
  const worm = createEnemy({ kind: 'worm', x: goal.x + TILE, y: goal.y });
  const meteor = { kind: 'meteor', x: goal.x - 3 * TILE, y: goal.y - 20, vx: METEOR.speed, vy: 0 };
  world.enemies.push(worm);
  world.projectiles.push(meteor);

  const touch = tick(run);
  assert.deepEqual(ofType(touch, 'launch'), [{ type: 'launch', x: goal.x, y: goal.y }]);
  assert.deepEqual(ofType(touch, 'goal'), []);
  assert.deepEqual(ofType(touch, 'hit'), []);
  assert.deepEqual(world.launch, { t: 0 });
  assert.equal(goal.launch, 0);
  assert.equal(p.inRocket, true, 'the chicken is inside the rocket');
  assert.deepEqual([world.done, p.won, game.state], [false, false, 'playing']);

  const still = { p: [p.x, p.y], worm: [worm.x, worm.y], meteor: [meteor.x, meteor.y] };
  const start = world.time;
  const flight = [];
  let ticks = 0;
  let finished = false;
  while (!finished && ticks < 1000) {
    const events = tick(run);
    flight.push(...events);
    ticks++;
    finished = events.some((ev) => ev.type === 'goal');
    if (finished) break;
    assert.equal(game.state, 'playing', 'no card during the lift-off');
    assert.ok(near(goal.launch, ticks * STEP, 1e-9), `goal.launch follows the lift-off at tick ${ticks}`);
    assert.equal(world.launch.t, goal.launch);
  }
  assert.deepEqual(ofType(flight, 'hit'), [], 'no hit during the launch');
  assert.ok(Math.abs(ticks - Math.round(LAUNCH.time / STEP)) <= 1, `goal after ${ticks} ticks`);
  assert.ok(ticks * STEP >= LAUNCH.time - 1e-9, 'never before LAUNCH.time');
  assert.deepEqual(ofType(flight, 'goal'), [{ type: 'goal', x: goal.x, y: goal.y }]);
  assert.ok(near(world.time - start, ticks * STEP, 1e-9), 'world time keeps running');
  assert.deepEqual({ p: [p.x, p.y], worm: [worm.x, worm.y], meteor: [meteor.x, meteor.y] }, still, 'nothing else moves');
  assert.deepEqual([world.done, p.won, p.dead, p.inRocket], [true, true, false, true]);
  assert.equal(game.state, 'victory');
  assert.equal(ofType(run.events, 'launch').length, 1);
});

test('levelComplete after a space level that is not last, and victory after the last level', () => {
  const run = begin([moonDef('moon'), moonDef('moon2')]);
  const { game } = run;
  openRocket(run);
  const first = launch(run);
  assert.equal(game.state, 'levelComplete');
  assert.deepEqual(types(first).slice(-2), ['goal', 'levelComplete']);
  assert.ok(types(first).indexOf('launch') < types(first).indexOf('goal'), 'the card comes after the launch');
  assert.deepEqual(ofType(first, 'victory'), []);
  assert.equal(game.alien.state, 'dead');
  assert.deepEqual(game.squad, { beaten: SQUAD.count, lives: SQUAD.lives });

  game.confirm();
  assert.deepEqual([game.state, game.levelIndex], ['intro', 1]);
  assert.deepEqual(game.alien, { state: 'asleep', lives: ALIEN.lives }, 'a new level starts the alien asleep');
  assert.deepEqual(game.squad, { beaten: 0, lives: SQUAD.lives }, 'and the saucer full');
  assert.equal(game.world.saucer.waiting, SQUAD.count);
  while (game.state === 'intro') run.events.push(...game.tick(STEP, IDLE));

  openRocket(run);
  const second = launch(run);
  assert.equal(game.state, 'victory');
  assert.deepEqual(types(second).slice(-2), ['goal', 'victory']);
  assert.deepEqual(ofType(second, 'levelComplete'), []);

  game.quitToTitle();
  assert.deepEqual(game.alien, { state: 'asleep', lives: ALIEN.lives }, 'the title preview starts the alien asleep');
  assert.deepEqual(game.squad, { beaten: 0, lives: SQUAD.lives });
  assert.equal(game.world.saucer.waiting, SQUAD.count);
});

test('a squad alien lost below the map goes back into the saucer with its hits kept', () => {
  const run = begin();
  const { game } = run;
  warp(run, 0);
  warp(run, 1);
  kill(run, alienArrival(run));
  const { world } = game;
  const s = world.saucer;
  const e = nextSquad(run);
  tickUntil(run, () => ready(e), 'the squad alien is ready');
  assert.equal(stompOnce(run, e).result, 'hurt');
  assert.equal(s.waiting, SQUAD.count - 1);

  park(run, s.x - (SQUAD.releaseTiles + 2) * TILE);
  Object.assign(e, { y: game.level.height + RULES.fallLimit + 1, vy: 0, onGround: false });
  const lost = tick(run);
  assert.equal(e.alive, false);
  assert.deepEqual(ofType(lost, 'stomp'), []);
  assert.deepEqual([s.waiting, s.nextLives], [SQUAD.count, SQUAD.lives - 1], 'it is back in the saucer');
  assert.equal(world.goal.locked, true);
  assert.deepEqual(ofType(lost, 'goalOpen'), []);
  assert.deepEqual(squadsOf(world), []);

  const again = nextSquad(run);
  assert.equal(again.lives, SQUAD.lives - 1, 'it comes out again with its hits kept');
  assert.deepEqual([s.waiting, s.nextLives], [SQUAD.count - 1, SQUAD.lives]);
});

test('warping through a portal pops the space bubble', () => {
  const run = begin();
  const { world } = run.game;
  const p = world.player;
  const [bubble] = world.bubbles;
  Object.assign(p, { x: bubble.x, y: bubble.y + 20, prevBottom: bubble.y + 20, vx: 0, vy: 0, onGround: false, invuln: 99 });
  assert.ok(types(tick(run)).includes('bubble'));
  assert.equal(p.bubble, true);
  assert.ok(p.bubbleTime > 0);

  const through = warp(run, 0);
  assert.equal(ofType(through, 'bubblePop').length, 1, 'the bubble pops at the portal');
  assert.deepEqual([p.bubble, p.bubbleTime], [false, 0]);
  assert.deepEqual(ofType(warp(run, 1), 'bubblePop'), [], 'no pop without a bubble');
});
