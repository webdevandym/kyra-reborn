import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILE, STEP, ALIEN, SQUAD, BUBBLE, REDBALL } from '../src/config.js';
import { parseLevel, solidTop, roomIndex, tileAt } from '../src/core/level.js';
import { createGame } from '../src/core/game.js';
import levels from '../src/levels/index.js';

const IDLE = { left: false, right: false, jumpHeld: false, jumpPressed: false };
const STAIRS = ['level18', 'level19'];

const ofType = (events, type) => events.filter((ev) => ev.type === type);
const stomps = (events, kind) => events.filter((ev) => ev.type === 'stomp' && ev.kind === kind);

function defOf(id) {
  const def = levels.find((d) => d.id === id);
  assert.ok(def, `${id} is in the level list`);
  return def;
}

function standAt(p, x, y) {
  Object.assign(p, { x, y, prevBottom: y, vx: 0, vy: 0, onGround: true, jumping: false });
}

function startLevel(def) {
  const game = createGame(levels);
  game.selectLevel(levels.indexOf(def));
  game.confirm();
  const run = { game, events: [] };
  while (game.state === 'intro') run.events.push(...game.tick(STEP, IDLE));
  assert.equal(game.state, 'playing');
  assert.equal(game.level.id, def.id);
  return run;
}

function tickRun(run, input = IDLE) {
  const events = run.game.tick(STEP, input);
  run.events.push(...events);
  assert.ok(run.game.state === 'playing' || events.some((ev) => ev.type === 'goal'), `the game is ${run.game.state}`);
  return events;
}

function tickUntil(run, done, what, limit = 2400) {
  const events = [];
  for (let i = 0; i < limit && !done(); i++) events.push(...tickRun(run));
  assert.ok(done(), what);
  return events;
}

function parkOnGround(run, col) {
  const { world, level } = run.game;
  const y = solidTop(level, col);
  assert.ok(y < level.height, `ground at column ${col}`);
  standAt(world.player, (col + 0.5) * TILE, y);
  world.player.invuln = 99;
}

function stompOnce(run, e) {
  const y = e.y - e.h + 4;
  Object.assign(run.game.world.player, { x: e.x, y, prevBottom: y, vx: 0, vy: 120, onGround: false, jumping: false, invuln: 99 });
  const stomp = tickRun(run).find((ev) => ev.type === 'stomp' && ev.kind === e.kind);
  assert.ok(stomp, `the ${e.kind} at x ${e.x} is stomped`);
  return stomp.result;
}

function stompOut(run, e, safeCol) {
  const lives = e.lives;
  for (let stomp = 1; stomp <= lives; stomp++) {
    parkOnGround(run, safeCol);
    tickUntil(run, () => !e.hidden && !e.inert && e.onGround && e.dizzy === 0, `the ${e.kind} is ready for stomp ${stomp}`);
    assert.equal(stompOnce(run, e), stomp < lives ? 'hurt' : 'defeated', `stomp ${stomp} of ${lives} on the ${e.kind}`);
  }
}

function beatRedBall(run, part) {
  const { world, level } = run.game;
  const ball = world.enemies.find((e) => e.kind === 'redball' && roomIndex(level, e.x) === part);
  assert.ok(ball, `a red ball in part ${part + 1}`);
  const from = run.events.length;
  assert.equal(stompOnce(run, ball), 'defeated');
  return run.events.slice(from);
}

function takePortal(run, index) {
  const { world, level } = run.game;
  const gate = world.portals[index];
  assert.equal(gate.open, true, `portal ${index + 1} is open`);
  standAt(world.player, gate.x, gate.y);
  world.player.invuln = 99;
  const warp = tickRun(run).find((ev) => ev.type === 'warp');
  const x = level.rooms[index + 1].left + 1.5 * TILE;
  assert.deepEqual(warp?.to, { x, y: solidTop(level, Math.floor(x / TILE)) }, `portal ${index + 1} drops the chicken at the start of part ${index + 2}`);
}

function wakeAlien(run) {
  const { world, level } = run.game;
  const alien = world.enemies.find((e) => e.kind === 'alien');
  assert.equal(alien?.mode, 'asleep');
  const col = Math.floor(alien.x / TILE);
  const near = [-3, 3, -2, 2, -1, 1].map((d) => col + d).find((c) => roomIndex(level, (c + 0.5) * TILE) === 1 && solidTop(level, c) < level.height);
  parkOnGround(run, near);
  tickUntil(run, () => alien.mode === 'awake', 'the alien wakes');
  return alien;
}

function nextSquad(run, col) {
  const { world } = run.game;
  parkOnGround(run, col);
  const out = tickUntil(run, () => world.enemies.some((e) => e.kind === 'squad' && e.alive), 'a squad alien comes out of the saucer');
  assert.equal(ofType(out, 'squadOut').length, 1);
  return world.enemies.find((e) => e.kind === 'squad' && e.alive);
}

function finishSpaceLevel(def) {
  const run = startLevel(def);
  const { game } = run;
  const { level } = game;
  const opens = (events, i) => events.some((ev) => ev.type === 'portalOpen' && ev.x === level.portals[i].x);
  const savepoint = (i) => ({ x: level.savepoints[i].x, y: level.savepoints[i].y });

  assert.ok(opens(beatRedBall(run, 0), 0), 'red ball 1 opens portal 1');
  takePortal(run, 0);
  assert.deepEqual(game.checkpoint, savepoint(0), 'portal 1 drops the chicken on savepoint 1');

  const alien = wakeAlien(run);
  assert.ok(opens(beatRedBall(run, 1), 1), 'red ball 2 opens portal 2');
  takePortal(run, 1);
  assert.deepEqual(game.checkpoint, savepoint(1), 'portal 2 drops the chicken on savepoint 2');
  assert.equal(alien.mode, 'arriving', 'the awake alien follows through portal 2');
  tickUntil(run, () => alien.mode === 'awake' && !alien.hidden, 'the alien arrives');
  assert.equal(roomIndex(level, alien.x), 2, 'the alien arrives in part 3');
  assert.equal(alien.x - game.world.player.x, ALIEN.arriveTiles * TILE, 'it arrives ALIEN.arriveTiles in front of the chicken');

  stompOut(run, alien, Math.floor(level.savepoints[1].x / TILE));
  assert.equal(alien.alive, false);
  const { world } = game;
  assert.equal(world.goal.locked, true, 'the squad in the saucer keeps the rocket locked');

  const parkCol = Math.floor(world.saucer.x / TILE) - 3;
  for (let n = 1; n <= SQUAD.count; n++) {
    stompOut(run, nextSquad(run, parkCol), parkCol);
    if (n < SQUAD.count) {
      assert.equal(world.goal.locked, true, `the rocket stays locked after squad alien ${n}`);
      assert.deepEqual(ofType(run.events, 'goalOpen'), []);
    }
  }
  assert.equal(world.saucer.waiting, 0);
  assert.equal(world.goal.locked, false, 'the rocket opens after the last squad alien');
  const last = run.events.findLastIndex((ev) => ev.type === 'stomp' && ev.kind === 'squad');
  assert.ok(run.events.slice(last).some((ev) => ev.type === 'goalOpen'), 'it opens on the last squad defeat');

  const { goal, player } = world;
  standAt(player, goal.x, goal.y);
  player.invuln = 99;
  assert.equal(ofType(tickRun(run), 'launch').length, 1, 'the chicken climbs into the rocket');
  assert.equal(player.inRocket, true);
  tickUntil(run, () => game.state !== 'playing', 'the rocket lifts off');
  assert.equal(ofType(run.events, 'goal').length, 1);
  return run;
}

function assertFinished({ events }) {
  assert.equal(ofType(events, 'warp').length, 2);
  assert.equal(ofType(events, 'savepoint').length, 2);
  assert.equal(ofType(events, 'goalOpen').length, 1);
  assert.equal(ofType(events, 'launch').length, 1);
  assert.equal(stomps(events, 'alien').length, ALIEN.lives);
  assert.equal(stomps(events, 'squad').length, SQUAD.count * SQUAD.lives);
  assert.deepEqual(ofType(events, 'death'), []);
}

test('level18 can be finished in a scripted run', () => {
  const run = finishSpaceLevel(defOf('level18'));
  assertFinished(run);
  assert.equal(run.game.state, 'levelComplete');
});

test('level19 can be finished in a scripted run', () => {
  const run = finishSpaceLevel(defOf('level19'));
  assertFinished(run);
  assert.equal(run.game.state, 'levelComplete');
});

test('level20 can be finished in a scripted run, ending in victory', () => {
  const run = finishSpaceLevel(defOf('level20'));
  assertFinished(run);
  assert.equal(run.game.state, 'victory');
});

test('on levels 18 to 20 the alien naps after a part-3 respawn on clear ground in part 3, away from the savepoint and the other enemies', () => {
  for (const id of ['level18', 'level19', 'level20']) {
    const level = parseLevel(defOf(id));
    const nap = { x: level.saucer.x - ALIEN.napTiles * TILE, y: level.saucer.y };
    const savepoint = level.savepoints[1];
    assert.equal(roomIndex(level, nap.x), 2, `${id}: the nap spot is in part 3`);
    const cols = [Math.floor((nap.x - ALIEN.w / 2) / TILE), Math.floor((nap.x + ALIEN.w / 2 - 0.001) / TILE)];
    const groundRow = nap.y / TILE;
    for (const col of cols) {
      assert.equal(tileAt(level, col, groundRow), 'solid', `${id}: ground under column ${col}`);
      for (let row = Math.floor((nap.y - ALIEN.h) / TILE); row < groundRow; row++) assert.equal(tileAt(level, col, row), 'empty', `${id}: room for the alien at column ${col}, row ${row}`);
    }
    assert.ok(nap.x - savepoint.x > ALIEN.wakeRange * TILE, `${id}: the restart is outside the wake range`);
    for (const e of level.enemies.filter((other) => other.kind !== 'alien')) {
      assert.ok(Math.abs(e.x - nap.x) > 2 * TILE, `${id}: the ${e.kind} at column ${Math.floor(e.x / TILE)} is clear of the nap spot`);
    }
  }
});

test('on levels 18 and 19 the staircase pit costs a life', () => {
  for (const id of STAIRS) {
    const { game } = startLevel(defOf(id));
    const { world } = game;
    const p = world.player;
    const [one] = world.steps;
    const edge = one.x + one.w;
    standAt(p, edge - p.w / 2 - 2, one.y);
    p.invuln = 99;
    const lives = game.lives;
    const events = game.tick(STEP, IDLE);
    assert.equal(p.ride, one, `${id}: the chicken stands on step 1`);

    for (let i = 0; i < 120 && p.onGround; i++) events.push(...game.tick(STEP, { ...IDLE, right: true }));
    assert.equal(p.onGround, false, `${id}: she walks off step 1`);
    assert.ok(p.x - p.w / 2 >= edge, `${id}: she left over the right edge of step 1`);
    assert.ok(['still', 'wobble'].includes(one.state), `${id}: step 1 has not dropped yet (${one.state})`);
    assert.equal(one.y, one.homeY);

    for (let i = 0; i < 600 && game.state === 'playing'; i++) {
      events.push(...game.tick(STEP, IDLE));
      if (game.state === 'playing') assert.equal(p.onGround, false, `${id}: she lands on nothing in the pit`);
    }
    assert.equal(ofType(events, 'hit').length, 1, `${id}: the pit costs a life`);
    assert.equal(ofType(events, 'death').length, 1);
    assert.equal(game.state, 'dying');
    assert.equal(game.lives, lives - 1);
  }
});

function thirdStep(level) {
  const two = level.steps[1];
  const from = two.col + two.w / TILE;
  for (let col = from; col <= from + 3; col++) {
    for (let row = 0; row <= two.row; row++) {
      const kind = tileAt(level, col, row);
      if (kind === 'empty') continue;
      let end = col;
      while (tileAt(level, end + 1, row) === kind) end++;
      return { col, row, right: (end + 1) * TILE };
    }
  }
  return null;
}

test('the bubble on levels 18 and 19 cannot drift over the staircase', () => {
  for (const id of STAIRS) {
    const level = parseLevel(defOf(id));
    assert.equal(level.steps.length, 2, `${id}: two falling steps`);
    const third = thirdStep(level);
    assert.ok(third, `${id}: a third step stands within 3 columns after step 2`);
    assert.ok(third.row < level.steps[1].row, `${id}: the third step is higher than step 2`);
    assert.equal(level.bubbles.length, 1);
    const [bubble] = level.bubbles;
    const reach = bubble.x - BUBBLE.range * TILE - BUBBLE.size / 2;
    assert.ok(reach > third.right, `${id}: the bubble reaches x ${reach}, the third step ends at x ${third.right}`);
  }
});

function hopOnto(game, x) {
  const p = game.world.player;
  game.tick(STEP, { ...IDLE, right: p.x < x, left: p.x > x, jumpHeld: true, jumpPressed: true });
  for (let i = 0; i < 240 && !p.onGround && game.state === 'playing'; i++) {
    game.tick(STEP, { ...IDLE, right: p.x < x - 4, left: p.x > x + 4, jumpHeld: true });
  }
  assert.equal(game.state, 'playing');
  assert.equal(p.onGround, true, 'the chicken landed');
}

test('on levels 18 and 19 a chicken who hops at once climbs the staircase to the third step, which holds', () => {
  for (const id of STAIRS) {
    const { game } = startLevel(defOf(id));
    const { world, level } = game;
    const p = world.player;
    const [one, two] = world.steps;
    const third = thirdStep(level);
    const ledge = ledgeCol(level, level.steps[0].col - 1);
    standAt(p, (ledge + 0.5) * TILE, solidTop(level, ledge));
    p.invuln = 99;

    hopOnto(game, one.x + one.w / 2);
    assert.equal(p.ride, one, `${id}: on step 1`);
    hopOnto(game, two.x + two.w / 2);
    assert.equal(p.ride, two, `${id}: on step 2`);
    hopOnto(game, (third.col + 1) * TILE);
    assert.equal(p.ride, null, `${id}: on the third step`);
    assert.equal(p.y, third.row * TILE);

    for (let i = 0; i < Math.round(3 / STEP); i++) {
      p.invuln = 99;
      game.tick(STEP, IDLE);
    }
    assert.equal(game.state, 'playing');
    assert.equal(p.y, third.row * TILE, `${id}: the third step holds`);
    assert.deepEqual(world.steps.map((s) => s.state), ['gone', 'gone']);
  }
});

function ledgeCol(level, col) {
  let c = col;
  while (c > 0 && tileAt(level, c, level.rows - 1) === 'empty') c--;
  return c;
}

test('a full jump from beside red ball 1 inside the space bubble lands the stomp before the ball can fire, with 0.25 s to spare', () => {
  for (const def of levels.filter((d) => d.theme === 'space')) {
    const run = startLevel(def);
    const { world, level } = run.game;
    const p = world.player;
    const ball = world.enemies.find((e) => e.kind === 'redball' && roomIndex(level, e.x) === 0);
    standAt(p, ball.x - ball.w / 2 - p.w / 2 - 2, solidTop(level, Math.floor(ball.x / TILE)));
    Object.assign(p, { bubble: true, bubbleTime: BUBBLE.spaceTime, invuln: 99 });
    const wait = tickUntil(run, () => ball.winding, `${def.id}: red ball 1 winds up at a chicken beside it`);
    assert.deepEqual(ofType(wait, 'meteor'), [], `${def.id}: no meteor while the chicken waits beside the ball`);

    const meteors = [];
    let overheadAt = null;
    let stomp = null;
    for (let i = 0; i < Math.round(3 / STEP) && !stomp; i++) {
      const dx = ball.x - p.x;
      const events = tickRun(run, { left: dx < -2, right: dx > 2, jumpHeld: true, jumpPressed: i === 0 });
      if (i === 0) assert.equal(ofType(events, 'jump').length, 1, `${def.id}: the chicken jumps at once`);
      if (overheadAt === null && ball.overheadFor > 0) overheadAt = i;
      meteors.push(...ofType(events, 'meteor'));
      stomp = events.find((ev) => ev.type === 'stomp' && ev.kind === 'redball');
      if (stomp) {
        assert.equal(p.bubble, true, `${def.id}: still in the bubble at the stomp`);
        const overhead = (i - overheadAt + 1) * STEP;
        assert.ok(overhead + 0.25 <= REDBALL.overheadDelay + REDBALL.windup, `${def.id}: ${overhead.toFixed(3)} s overhead before the stomp leaves less than 0.25 s before the ball can fire`);
      }
    }
    assert.deepEqual(meteors, [], `${def.id}: red ball 1 fired before the stomp`);
    assert.equal(stomp?.result, 'defeated', `${def.id}: the stomp lands`);
  }
});
