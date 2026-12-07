import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { TILE, STEP, PLAYER, WORM, MICROBE, REDBALL, METEOR, VIEW_W, VIEW_W_MIN, setViewWidth } from '../src/config.js';
import { createEnemy, updateEnemy, stompEnemy } from '../src/core/enemies.js';
import { PROJECTILES } from '../src/core/projectiles.js';
import { cameraTarget } from '../src/core/camera.js';
import { parseLevel } from '../src/core/level.js';
import { testLevel, castleMap, runSteps, near } from './helpers.js';

const SQ = Math.SQRT1_2;
const DIRS = {
  E: { dx: 1, dy: 0 },
  SE: { dx: SQ, dy: SQ },
  S: { dx: 0, dy: 1 },
  SW: { dx: -SQ, dy: SQ },
  W: { dx: -1, dy: 0 },
  NW: { dx: -SQ, dy: -SQ },
  N: { dx: 0, dy: -1 },
  NE: { dx: SQ, dy: -SQ },
};

const ARENA = 'C' + '.'.repeat(30) + 'G';
const groundLevel = () => testLevel([ARENA, '#'.repeat(ARENA.length)]);
const openLevel = () => testLevel([ARENA]);

function twoRoomLevel() {
  const row = 'C' + '.'.repeat(38) + 'G';
  return parseLevel({ id: 'two-rooms', map: castleMap([row, '#'.repeat(row.length)], [24]) });
}

const feet = (col, row) => ({ x: (col + 0.5) * TILE, y: (row + 1) * TILE });
const microbeAt = (col, row, extra = {}) => createEnemy({ kind: 'microbe', ...feet(col, row), ...extra });
const ballAt = (col, row, extra = {}) => createEnemy({ kind: 'redball', ...feet(col, row), ...extra });
const chickenAt = (col, row) => ({ ...feet(col, row), h: PLAYER.h, facing: 1, dead: false });
const chickenCentredAt = (x, centreY) => ({ x, y: centreY + PLAYER.h / 2, h: PLAYER.h, facing: 1, dead: false });
const bodyCentreY = (e) => e.y - e.h / 2;

function track(e, level, steps) {
  let minX = e.x;
  let maxX = e.x;
  let turns = 0;
  let lastDir = e.dir;
  runSteps(steps, () => {
    updateEnemy(e, STEP, level);
    minX = Math.min(minX, e.x);
    maxX = Math.max(maxX, e.x);
    if (e.dir !== lastDir) {
      turns++;
      lastDir = e.dir;
    }
  });
  return { minX, maxX, turns };
}

function shotsOver(e, level, steps, player) {
  const shots = [];
  for (let step = 1; step <= steps; step++) {
    const shot = updateEnemy(e, STEP, level, player);
    if (shot) shots.push({ step, shot });
  }
  return shots;
}

function firstShot(e, level, player, limit = 2 * Math.round(REDBALL.fireEvery / STEP)) {
  for (let step = 1; step <= limit; step++) {
    const shot = updateEnemy(e, STEP, level, player);
    if (shot) return shot;
  }
  return null;
}

test('a worm crawls at WORM.speed, turns at a ledge and at a wall, and one stomp defeats it', () => {
  const flat = testLevel(['C' + '.'.repeat(18) + 'G', '#'.repeat(20)]);
  const crawler = createEnemy({ kind: 'worm', ...feet(8, 10) });
  assert.equal(crawler.w, WORM.w);
  assert.equal(crawler.h, WORM.h);
  assert.equal(crawler.speed, WORM.speed);
  updateEnemy(crawler, STEP, flat);
  assert.equal(crawler.vx, -WORM.speed);
  const before = crawler.x;
  runSteps(59, () => updateEnemy(crawler, STEP, flat));
  assert.ok(near(before - crawler.x, WORM.speed * 59 * STEP, 1e-6), `crawled ${before - crawler.x} px`);

  const ledge = testLevel(['C.........G', '...###.....', '###########']);
  const onLedge = createEnemy({ kind: 'worm', x: 4.5 * TILE, y: 10 * TILE });
  const ledgeRun = track(onLedge, ledge, 120 * 120);
  assert.ok(ledgeRun.minX >= 3 * TILE - onLedge.w / 2, `minX ${ledgeRun.minX}`);
  assert.ok(ledgeRun.maxX <= 6 * TILE + onLedge.w / 2, `maxX ${ledgeRun.maxX}`);
  assert.ok(ledgeRun.turns >= 4, `turned ${ledgeRun.turns} times at the ledge`);
  assert.equal(onLedge.y, 10 * TILE, 'still on top of the block');

  const walled = testLevel(['C#........#G', '############']);
  const between = createEnemy({ kind: 'worm', ...feet(5, 10) });
  const wallRun = track(between, walled, 120 * 120);
  assert.ok(wallRun.minX >= 2 * TILE + between.w / 2 - 0.01, `minX ${wallRun.minX}`);
  assert.ok(wallRun.maxX <= 10 * TILE - between.w / 2 + 0.01, `maxX ${wallRun.maxX}`);
  assert.ok(wallRun.turns >= 4, `turned ${wallRun.turns} times at the walls`);

  assert.equal(stompEnemy(between), 'defeated');
  assert.equal(between.alive, false);
});

test('a square and a tall microbe take their own sizes; the first stomp shrinks one to 30×30 at speed 165, the second defeats it', () => {
  for (const [shape, size] of [['square', MICROBE.square], ['tall', MICROBE.tall]]) {
    const e = microbeAt(10, 10, { shape });
    assert.equal(e.shape, shape);
    assert.equal(e.size, 'big');
    assert.equal(e.w, size.w);
    assert.equal(e.h, size.h);
    assert.equal(e.speed, MICROBE.bigSpeed);
    assert.equal(stompEnemy(e), 'shrunk', `${shape}: first stomp`);
    assert.equal(e.size, 'small');
    assert.equal(e.w, 30);
    assert.equal(e.h, 30);
    assert.equal(e.speed, 165);
    assert.equal(e.dizzy, MICROBE.dizzyTime);
    assert.equal(e.alive, true);
    assert.equal(stompEnemy(e), 'defeated', `${shape}: second stomp`);
    assert.equal(e.alive, false);
  }
  assert.deepEqual([MICROBE.square.w, MICROBE.square.h, MICROBE.tall.w, MICROBE.tall.h], [44, 44, 34, 58]);
  const plain = microbeAt(10, 10);
  assert.equal(plain.shape, 'square', 'a microbe without a shape is square');
  assert.deepEqual([plain.w, plain.h], [MICROBE.square.w, MICROBE.square.h]);
});

test('a grounded microbe hops within jumpEvery + STEP and lands again, and never hops while dizzy', () => {
  const level = testLevel(['C' + '.'.repeat(38) + 'G', '#'.repeat(40)]);
  const floorY = 11 * TILE;
  const hopsOf = (e, steps, onStep = () => {}) => {
    const starts = [];
    let rise = 0;
    let wasGround = e.onGround;
    for (let step = 1; step <= steps; step++) {
      updateEnemy(e, STEP, level);
      if (wasGround && !e.onGround && e.vy < 0) starts.push({ step, dizzy: e.dizzy });
      rise = Math.max(rise, floorY - e.y);
      wasGround = e.onGround;
      onStep(step);
    }
    return { starts, rise };
  };

  for (const shape of ['square', 'tall']) {
    const e = microbeAt(20, 10, { shape });
    const landings = [];
    let wasGround = true;
    const { starts, rise } = hopsOf(e, 5 * Math.round(MICROBE.jumpEvery / STEP), (step) => {
      if (!wasGround && e.onGround) landings.push(step);
      wasGround = e.onGround;
    });
    assert.ok(starts.length >= 4, `${shape}: hopped ${starts.length} times`);
    assert.ok(starts[0].step * STEP <= MICROBE.jumpEvery + STEP + 1e-9, `${shape}: first hop at ${starts[0].step * STEP} s`);
    for (let i = 1; i < starts.length; i++) {
      const gap = (starts[i].step - starts[i - 1].step) * STEP;
      assert.ok(gap >= MICROBE.jumpEvery - 1e-9 && gap <= MICROBE.jumpEvery + STEP + 1e-9, `${shape}: hop ${i} came ${gap} s after the last`);
    }
    assert.ok(rise > 60 && rise < 80, `${shape}: rose ${rise} px`);
    assert.ok(landings.length >= starts.length - 1, `${shape}: landed ${landings.length} times after ${starts.length} hops`);
  }

  const e = microbeAt(20, 10);
  const due = Math.round(MICROBE.jumpEvery / STEP) - 2;
  runSteps(due, () => updateEnemy(e, STEP, level));
  assert.equal(e.onGround, true, 'still on the ground just before the hop is due');
  assert.equal(stompEnemy(e), 'shrunk');
  const dizzySteps = Math.round(MICROBE.dizzyTime / STEP);
  const { starts, rise } = hopsOf(e, dizzySteps + 100);
  assert.equal(starts.length, 1, 'it hops once, after the dizziness');
  assert.ok(starts[0].step >= dizzySteps - 1, `hopped at step ${starts[0].step} while dizzy for ${dizzySteps}`);
  assert.equal(starts[0].dizzy, 0);
  assert.ok(rise > 60, 'and the hop is a real one');
});

test('a red ball sends a meteor along one of the 8 directions at a chicken 4 tiles away in its room', () => {
  const level = openLevel();
  const reach = 4 * TILE;
  const offsets = { E: [1, 0], SE: [1, 1], S: [0, 1], SW: [-1, 1], W: [-1, 0], NW: [-1, -1], N: [0, -1], NE: [1, -1] };
  for (const [name, [sx, sy]] of Object.entries(offsets)) {
    for (const fly of [false, true]) {
      const e = ballAt(15, 6, { fly });
      const player = chickenCentredAt(e.x + sx * reach, bodyCentreY(e) + sy * reach);
      const shot = firstShot(e, level, player);
      assert.ok(shot, `${name} fly ${fly}: no meteor`);
      assert.equal(shot.kind, 'meteor');
      assert.ok(near(shot.vx, DIRS[name].dx * METEOR.speed, 1e-6), `${name} fly ${fly}: vx ${shot.vx}`);
      assert.ok(near(shot.vy, DIRS[name].dy * METEOR.speed, 1e-6), `${name} fly ${fly}: vy ${shot.vy}`);
      const offX = shot.x - e.x;
      const offY = shot.y - bodyCentreY(e);
      assert.ok(offX * DIRS[name].dx + offY * DIRS[name].dy > 0, `${name} fly ${fly}: the meteor starts behind the red ball`);
      assert.ok(near(offX * DIRS[name].dy - offY * DIRS[name].dx, 0, 1e-6), `${name} fly ${fly}: the meteor starts off the aim line`);
    }
  }
});

test('a red ball never fires at a chicken in another room or at REDBALL.maxRange + 0.5 tiles over 5 s', () => {
  const level = twoRoomLevel();
  const steps = Math.round(5 / STEP);
  const fires = (e, player) => shotsOver(e, level, steps, player).length > 0;
  const beside = (fly, dx) => {
    const e = ballAt(10, 10, { fly });
    return [e, chickenCentredAt(e.x + dx * TILE, bodyCentreY(e))];
  };

  for (const fly of [false, true]) {
    const tag = `fly ${fly}`;
    assert.ok(fires(ballAt(21, 10, { fly }), chickenAt(23, 10)), `${tag}: the last column of the room is inside`);
    assert.equal(fires(ballAt(21, 10, { fly }), chickenAt(26, 10)), false, `${tag}: five tiles away across the wall is another room`);
    assert.equal(fires(ballAt(27, 10, { fly }), chickenAt(22, 10)), false, `${tag}: and the other way round`);

    assert.ok(fires(...beside(fly, REDBALL.maxRange)), `${tag}: exactly maxRange to the east is inside`);
    assert.ok(fires(...beside(fly, -REDBALL.maxRange)), `${tag}: exactly maxRange to the west is inside`);
    assert.equal(fires(...beside(fly, REDBALL.maxRange + 0.5)), false, `${tag}: half a tile past maxRange to the east`);
    assert.equal(fires(...beside(fly, -REDBALL.maxRange - 0.5)), false, `${tag}: half a tile past maxRange to the west`);
  }
  assert.equal(REDBALL.maxRange, 6);
});

function volleyGroups(shots) {
  const split = (REDBALL.volleyGap + REDBALL.fireEvery) / 2;
  const groups = [];
  for (const { step } of shots) {
    const last = groups[groups.length - 1];
    if (last && (step - last[last.length - 1]) * STEP < split) last.push(step);
    else groups.push([step]);
  }
  return groups;
}

test('red-ball volleys grow 1, 2, 3 with REDBALL.fireEvery between them; the floating one bobs; one stomp defeats either', () => {
  const level = groundLevel();
  for (const fly of [false, true]) {
    const e = ballAt(10, 10, { fly });
    const groups = volleyGroups(shotsOver(e, level, Math.round(12.5 / STEP), chickenAt(14, 10)));
    assert.deepEqual(groups.map((g) => g.length), [1, 2, 3, 1, 2, 3], `fly ${fly}: volley sizes`);
    assert.ok(near(groups[0][0] * STEP, REDBALL.fireEvery, STEP + 1e-9), `fly ${fly}: first shot at ${groups[0][0] * STEP} s`);
    groups.forEach((group, i) => {
      for (let k = 1; k < group.length; k++) {
        assert.ok(near((group[k] - group[k - 1]) * STEP, REDBALL.volleyGap, STEP + 1e-9), `fly ${fly}: volley ${i} shot ${k} gap`);
      }
      if (i > 0) {
        const wait = (group[0] - groups[i - 1][groups[i - 1].length - 1]) * STEP;
        assert.ok(near(wait, REDBALL.fireEvery, STEP + 1e-9), `fly ${fly}: volley ${i} came ${wait} s after the last shot`);
      }
    });
  }

  const spec = { kind: 'redball', ...feet(10, 10), fly: true };
  const floating = createEnemy(spec);
  const homeY = spec.y - TILE / 2 - REDBALL.lift;
  const walking = ballAt(10, 10);
  assert.equal(floating.fly, true);
  assert.equal(walking.fly, false);
  assert.deepEqual([floating.w, floating.h, walking.w, walking.h], [REDBALL.w, REDBALL.h, REDBALL.w, REDBALL.h]);
  const period = Math.round(REDBALL.bobPeriod / STEP);
  const startY = floating.y;
  let low = Infinity;
  let high = -Infinity;
  runSteps(2 * period, (i) => {
    updateEnemy(floating, STEP, level, null);
    updateEnemy(walking, STEP, level, null);
    assert.equal(floating.x, spec.x, 'the floating one stays above its post');
    assert.ok(floating.y < spec.y - TILE / 2, `feet ${floating.y} are not above the ground`);
    assert.deepEqual([walking.x, walking.y], [spec.x, spec.y], 'the grounded one never moves');
    low = Math.min(low, bodyCentreY(floating));
    high = Math.max(high, bodyCentreY(floating));
    if (i === period - 1) assert.ok(near(floating.y, startY, 1e-6), 'one bob period brings it back');
  });
  assert.ok(near(low, homeY - REDBALL.bob, 0.5), `lowest centre ${low}`);
  assert.ok(near(high, homeY + REDBALL.bob, 0.5), `highest centre ${high}`);

  for (const fly of [false, true]) {
    const e = ballAt(10, 10, { fly });
    assert.equal(e.lives, REDBALL.lives);
    assert.equal(e.lives, 1);
    assert.equal(stompEnemy(e), 'defeated', `fly ${fly}`);
    assert.equal(e.alive, false);
  }
});

const SAVED_VIEW_W = VIEW_W;
after(() => setViewWidth(SAVED_VIEW_W));

test('a red ball allowed to fire is fully on screen at VIEW_W_MIN, whichever way the chicken faces', () => {
  setViewWidth(VIEW_W_MIN);
  const level = testLevel(['C' + '.'.repeat(118) + 'G', '#'.repeat(120)]);
  const x = 60.5 * TILE;
  const reach = REDBALL.maxRange * TILE;
  for (const facing of [-1, 1]) {
    for (let dx = -reach; dx <= reach; dx += TILE / 4) {
      const player = { x, y: 11 * TILE, h: PLAYER.h, facing, dead: false };
      const e = createEnemy({ kind: 'redball', x: x + dx, y: 11 * TILE });
      const camX = cameraTarget(player, level);
      const left = e.x - e.w / 2;
      const right = e.x + e.w / 2;
      assert.ok(left >= camX, `facing ${facing}, dx ${dx}: the left edge ${left} is off screen (camera ${camX})`);
      assert.ok(right <= camX + VIEW_W, `facing ${facing}, dx ${dx}: the right edge ${right} is off screen (camera ${camX})`);
    }
  }
});

test('PROJECTILES.meteor reports the meteor event and size, flies straight and stops at a solid tile', () => {
  assert.equal(PROJECTILES.meteor.event, 'meteor');
  assert.equal(PROJECTILES.meteor.size, METEOR.size);

  const level = testLevel(['C........#.....G', '#'.repeat(16)]);
  const east = { kind: 'meteor', x: 5 * TILE, y: 10.5 * TILE, vx: METEOR.speed, vy: 0 };
  let steps = 0;
  while (PROJECTILES.meteor.move(east, STEP, level, []) && steps < 3000) steps++;
  assert.ok(steps < 3000, 'the wall stops a meteor flying east');
  assert.ok(east.x + METEOR.size / 2 >= 9 * TILE, `stopped short of the wall at x ${east.x}`);
  assert.ok(east.x + METEOR.size / 2 - METEOR.speed * STEP < 9 * TILE, `flew into the wall to x ${east.x}`);

  const slant = { kind: 'meteor', x: 3 * TILE, y: 5 * TILE, vx: SQ * METEOR.speed, vy: -SQ * METEOR.speed };
  steps = 0;
  while (PROJECTILES.meteor.move(slant, STEP, level, []) && steps < 3000) steps++;
  assert.ok(steps < 3000 && slant.y < -TILE, 'a meteor flying up leaves the map');

  const clear = { kind: 'meteor', x: 2 * TILE, y: 5 * TILE, vx: METEOR.speed, vy: 0 };
  runSteps(100, () => assert.ok(PROJECTILES.meteor.move(clear, STEP, level, []), 'a meteor in open air keeps flying'));
});
