import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { TILE, STEP, PLAYER, WORM, MICROBE, REDBALL, METEOR, ALIEN, PLASMA, SQUAD, LASER, VIEW_W, VIEW_W_MIN, setViewWidth } from '../src/config.js';
import { createEnemy, updateEnemy, stompEnemy } from '../src/core/enemies.js';
import { ALIEN_RULES, alienArrives, alienFollows } from '../src/core/alien.js';
import { SQUAD_RULES, emergeFrom } from '../src/core/squad.js';
import { PROJECTILES } from '../src/core/projectiles.js';
import { cameraTarget } from '../src/core/camera.js';
import { parseLevel, roomAt } from '../src/core/level.js';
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
const longFloor = () => testLevel(['C' + '.'.repeat(118) + 'G', '#'.repeat(120)]);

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

function shotsFollowing(e, level, steps, place, most = Infinity) {
  const shots = [];
  for (let step = 1; step <= steps && shots.length < most; step++) {
    const shot = updateEnemy(e, STEP, level, place(e));
    if (shot) shots.push({ step, shot });
  }
  return shots;
}

const shotsOver = (e, level, steps, player) => shotsFollowing(e, level, steps, () => player);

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

function volleyGroups(shots, cfg = REDBALL) {
  const split = (cfg.volleyGap + cfg.fireEvery) / 2;
  const groups = [];
  for (const { step } of shots) {
    const last = groups[groups.length - 1];
    if (last && (step - last[last.length - 1]) * STEP < split) last.push(step);
    else groups.push([step]);
  }
  return groups;
}

function assertVolleys(groups, cfg, tag = '') {
  assert.deepEqual(groups.map((g) => g.length), [1, 2, 3, 1, 2, 3], `${tag}volley sizes`);
  assert.ok(near(groups[0][0] * STEP, cfg.fireEvery, STEP + 1e-9), `${tag}first shot at ${groups[0][0] * STEP} s`);
  groups.forEach((group, i) => {
    for (let k = 1; k < group.length; k++) assert.ok(near((group[k] - group[k - 1]) * STEP, cfg.volleyGap, STEP + 1e-9), `${tag}volley ${i} shot ${k} gap`);
    if (i > 0) {
      const wait = (group[0] - groups[i - 1][groups[i - 1].length - 1]) * STEP;
      assert.ok(near(wait, cfg.fireEvery, STEP + 1e-9), `${tag}volley ${i} came ${wait} s after the last shot`);
    }
  });
}

test('red-ball volleys grow 1, 2, 3 with REDBALL.fireEvery between them; the floating one bobs; one stomp defeats either', () => {
  const level = groundLevel();
  for (const fly of [false, true]) {
    const e = ballAt(10, 10, { fly });
    assertVolleys(volleyGroups(shotsOver(e, level, Math.round(12.5 / STEP), chickenAt(14, 10))), REDBALL, `fly ${fly}: `);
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

function onScreenWhenAllowed(kind, reach, allowed) {
  setViewWidth(VIEW_W_MIN);
  const level = longFloor();
  const x = 60.5 * TILE;
  let checked = 0;
  for (const facing of [-1, 1]) {
    for (let dx = -reach; dx <= reach; dx += TILE / 4) {
      const player = { x, y: 11 * TILE, h: PLAYER.h, facing, dead: false };
      const e = createEnemy({ kind, x: x + dx, y: 11 * TILE });
      if (!allowed(e, level, player)) continue;
      checked++;
      const camX = cameraTarget(player, level);
      const left = e.x - e.w / 2;
      const right = e.x + e.w / 2;
      assert.ok(left >= camX, `${kind} facing ${facing}, dx ${dx}: the left edge ${left} is off screen (camera ${camX})`);
      assert.ok(right <= camX + VIEW_W, `${kind} facing ${facing}, dx ${dx}: the right edge ${right} is off screen (camera ${camX})`);
    }
  }
  return checked;
}

test('a red ball allowed to fire is fully on screen at VIEW_W_MIN, whichever way the chicken faces', () => {
  onScreenWhenAllowed('redball', REDBALL.maxRange * TILE, () => true);
});

function fliesStraight(kind, cfg) {
  const move = PROJECTILES[kind].move;
  const level = testLevel(['C........#.....G', '#'.repeat(16)]);
  const east = { kind, x: 5 * TILE, y: 10.5 * TILE, vx: cfg.speed, vy: 0 };
  let steps = 0;
  while (move(east, STEP, level, []) && steps < 3000) steps++;
  assert.ok(steps < 3000, `the wall stops a ${kind} flying east`);
  assert.ok(east.x + cfg.size / 2 >= 9 * TILE, `${kind}: stopped short of the wall at x ${east.x}`);
  assert.ok(east.x + cfg.size / 2 - cfg.speed * STEP < 9 * TILE, `${kind}: flew into the wall to x ${east.x}`);

  const slant = { kind, x: 3 * TILE, y: 5 * TILE, vx: SQ * cfg.speed, vy: -SQ * cfg.speed };
  steps = 0;
  while (move(slant, STEP, level, []) && steps < 3000) steps++;
  assert.ok(steps < 3000 && slant.y < -TILE, `a ${kind} flying up leaves the map`);

  const clear = { kind, x: 2 * TILE, y: 5 * TILE, vx: cfg.speed, vy: 0 };
  runSteps(100, () => assert.ok(move(clear, STEP, level, []), `a ${kind} in open air keeps flying`));
}

test('PROJECTILES.meteor reports the meteor event and size, flies straight and stops at a solid tile', () => {
  assert.equal(PROJECTILES.meteor.event, 'meteor');
  assert.equal(PROJECTILES.meteor.size, METEOR.size);
  fliesStraight('meteor', METEOR);
});

const alienAt = (col, row = 10) => createEnemy({ kind: 'alien', ...feet(col, row) });
const squadAt = (col, row = 10) => createEnemy({ kind: 'squad', ...feet(col, row) });
const besideAt = (sx, sy, reach) => (e) => chickenCentredAt(e.x + sx * reach, bodyCentreY(e) + sy * reach);

function awakeAlien(level, col) {
  const e = alienAt(col);
  updateEnemy(e, STEP, level, chickenAt(col, 10));
  assert.equal(e.mode, 'awake');
  e.pending.length = 0;
  return e;
}

function recover(e, level, player) {
  for (let i = 0; e.dizzy > 0 && i < 1000; i++) updateEnemy(e, STEP, level, player);
  assert.equal(e.dizzy, 0);
}

function hopStartsOver(e, level, steps, player) {
  const starts = [];
  const floorY = e.y;
  let rise = 0;
  let wasGround = e.onGround;
  for (let step = 1; step <= steps; step++) {
    updateEnemy(e, STEP, level, player);
    if (wasGround && !e.onGround && e.vy < 0) starts.push(step);
    rise = Math.max(rise, floorY - e.y);
    wasGround = e.onGround;
  }
  return { starts, rise };
}

test('the alien sleeps, wakes within ALIEN.wakeRange tiles, chases at ALIEN.speed and hops every ALIEN.jumpEvery', () => {
  const level = longFloor();
  const e = alienAt(30);
  assert.deepEqual([e.mode, e.inert, e.hidden, e.lives, e.w, e.h, e.speed], ['asleep', true, false, ALIEN.lives, ALIEN.w, ALIEN.h, ALIEN.speed]);
  const spawn = [e.x, e.y];

  const outside = { ...chickenAt(30, 10), x: e.x + (ALIEN.wakeRange + 0.5) * TILE };
  const sleeping = hopStartsOver(e, level, Math.round(5 / STEP), outside);
  assert.equal(e.mode, 'asleep', 'half a tile past the wake range it sleeps on');
  assert.deepEqual(sleeping.starts, [], 'it never hops in its sleep');
  assert.deepEqual([e.x, e.y], spawn);
  assert.deepEqual(e.pending, []);

  updateEnemy(e, STEP, level, { ...outside, x: e.x + ALIEN.wakeRange * TILE });
  assert.deepEqual([e.mode, e.inert, e.hidden], ['awake', false, false]);
  assert.deepEqual(e.pending, [{ type: 'alienState', state: 'awake', lives: ALIEN.lives, woke: true }]);
  e.pending.length = 0;

  const x0 = e.x;
  const steps = Math.round(9 / STEP);
  const { starts, rise } = hopStartsOver(e, level, steps, chickenAt(100, 10));
  assert.equal(e.vx, ALIEN.speed, 'it runs at the chicken');
  assert.ok(near(e.x - x0, ALIEN.speed * steps * STEP, 1e-6), `ran ${e.x - x0} px in ${steps * STEP} s`);
  assert.ok(ALIEN.speed < PLAYER.walkSpeed, 'the chicken can always outrun it');

  assert.ok(starts.length >= 4, `hopped ${starts.length} times`);
  assert.ok(starts[0] * STEP <= ALIEN.jumpEvery + STEP + 1e-9, `first hop ${starts[0] * STEP} s after waking`);
  for (let i = 1; i < starts.length; i++) {
    const gap = (starts[i] - starts[i - 1]) * STEP;
    assert.ok(gap >= ALIEN.jumpEvery - 1e-9 && gap <= ALIEN.jumpEvery + STEP + 1e-9, `hop ${i} came ${gap} s after the last`);
  }
  assert.ok(rise > 100 && rise < (ALIEN.jump * ALIEN.jump) / (2 * 2400) + 1, `rose ${rise} px`);
});

test('the awake alien fires plasma along the 8 directions in volleys, and never while asleep, arriving or dizzy', () => {
  const reach = 4 * TILE;
  const offsets = { E: [1, 0], SE: [1, 1], S: [0, 1], SW: [-1, 1], W: [-1, 0], NW: [-1, -1], N: [0, -1], NE: [1, -1] };
  const limit = Math.round((2 * (ALIEN.overheadDelay + ALIEN.fireEvery)) / STEP);
  for (const [name, [sx, sy]] of Object.entries(offsets)) {
    const e = alienAt(60);
    const [first] = shotsFollowing(e, longFloor(), limit, besideAt(sx, sy, reach), 1);
    assert.ok(first, `${name}: no plasma`);
    const { shot } = first;
    assert.equal(shot.kind, 'plasma');
    assert.ok(near(shot.vx, DIRS[name].dx * PLASMA.speed, 1e-6), `${name}: vx ${shot.vx}`);
    assert.ok(near(shot.vy, DIRS[name].dy * PLASMA.speed, 1e-6), `${name}: vy ${shot.vy}`);
    const offX = shot.x - e.x;
    const offY = shot.y - bodyCentreY(e);
    assert.ok(offX * DIRS[name].dx + offY * DIRS[name].dy > 0, `${name}: the plasma starts behind the alien`);
    assert.ok(near(offX * DIRS[name].dy - offY * DIRS[name].dx, 0, 1e-6), `${name}: the plasma starts off the aim line`);
    const wait = name === 'N' ? ALIEN.overheadDelay + ALIEN.fireEvery : ALIEN.fireEvery;
    assert.ok(near(first.step * STEP, wait, 2 * STEP + 1e-9), `${name}: first plasma at ${first.step * STEP} s`);
  }

  const level = longFloor();
  assertVolleys(volleyGroups(shotsFollowing(alienAt(20), level, Math.round(15.5 / STEP), besideAt(1, 0, reach)), ALIEN), ALIEN);

  const asleep = alienAt(60);
  const inRangeOnly = { ...chickenAt(60, 10), x: asleep.x + (ALIEN.wakeRange + 1) * TILE };
  assert.ok(ALIEN_RULES.inRange(asleep, level, inRangeOnly), 'the chicken is in firing range');
  assert.deepEqual(shotsOver(asleep, level, Math.round(5 / STEP), inRangeOnly), [], 'no plasma while asleep');
  assert.equal(asleep.mode, 'asleep');

  const floor = [...'#'.repeat(60)].map((c, col) => (Math.abs(col - 40) === ALIEN.arriveTiles ? '.' : c)).join('');
  const pits = testLevel(['C' + '.'.repeat(58) + 'G', floor]);
  const arriving = awakeAlien(pits, 41);
  alienArrives(arriving);
  const stranded = chickenAt(40, 10);
  assert.ok(ALIEN_RULES.inRange(arriving, pits, stranded), 'the chicken is in firing range');
  assert.deepEqual(shotsOver(arriving, pits, Math.round(5 / STEP), stranded), [], 'no plasma while arriving');
  assert.deepEqual([arriving.mode, arriving.hidden, arriving.winding], ['arriving', true, false]);

  const dizzy = alienAt(20);
  const place = besideAt(1, 0, reach);
  let fired = 0;
  for (let i = 0; fired < 2 && i < 2000; i++) if (updateEnemy(dizzy, STEP, level, place(dizzy))) fired++;
  assert.equal(dizzy.shotsLeft, 1, 'stomped in the middle of a two-shot volley');
  assert.equal(stompEnemy(dizzy), 'hurt');
  let after = 0;
  let next = null;
  while (!next && after < 2000) {
    next = updateEnemy(dizzy, STEP, level, place(dizzy));
    after++;
    if (dizzy.dizzy > 0) assert.equal(dizzy.winding, false, `winding while dizzy at ${after}`);
  }
  assert.ok(next, 'it fires again once the dizziness wears off');
  const resumed = after * STEP;
  const due = ALIEN.dizzyTime + ALIEN.fireEvery;
  assert.ok(resumed >= due - 2 * STEP - 1e-9 && resumed <= due + 2 * STEP + 1e-9, `the next plasma came ${resumed} s after the stomp`);
});

test('a stomp makes the alien dizzy for ALIEN.dizzyTime (one countdown, not two), reports alienState, and five stomps defeat it', () => {
  const level = longFloor();
  const e = awakeAlien(level, 60);
  const player = chickenAt(63, 10);
  for (let lives = ALIEN.lives - 1; lives >= 1; lives--) {
    assert.equal(stompEnemy(e), 'hurt');
    assert.deepEqual([e.lives, e.dizzy, e.winding, e.shotsLeft, e.cooldown], [lives, ALIEN.dizzyTime, false, 0, ALIEN.fireEvery]);
    assert.deepEqual(e.pending, [{ type: 'alienState', state: 'awake', lives }]);
    e.pending.length = 0;
    assert.equal(stompEnemy(e), 'bounce', 'a stomp while dizzy only bounces');
    assert.deepEqual([e.lives, e.pending], [lives, []]);

    const x = e.x;
    let ticks = 0;
    let wasGround = e.onGround;
    while (e.dizzy > 0 && ticks < 1000) {
      assert.equal(updateEnemy(e, STEP, level, player), null, 'no plasma while dizzy');
      ticks++;
      assert.ok(!(wasGround && !e.onGround && e.vy < 0), `a hop while dizzy at tick ${ticks}`);
      wasGround = e.onGround;
      if (e.dizzy > 0) assert.equal(e.x, x, 'it stands still while dizzy');
    }
    const expected = Math.round(ALIEN.dizzyTime / STEP);
    assert.ok(Math.abs(ticks - expected) <= 1, `dizzy for ${ticks} ticks, expected ${expected}`);
    runSteps(30, () => updateEnemy(e, STEP, level, player));
  }
  assert.equal(stompEnemy(e), 'defeated');
  assert.deepEqual([e.alive, e.lives], [false, 0]);
  assert.deepEqual(e.pending, [{ type: 'alienState', state: 'dead', lives: 0 }]);
});

test('the alien keeps firing after it moves into the next room', () => {
  const level = twoRoomLevel();
  const e = awakeAlien(level, 10);
  const first = chickenAt(13, 10);
  let fired = 0;
  for (let i = 0; fired < 2 && i < 2000; i++) if (updateEnemy(e, STEP, level, first)) fired++;
  assert.equal(fired, 2, 'it fired in its first room');
  assert.ok(e.shotsLeft > 0, 'and is in the middle of a volley');

  alienFollows(e);
  const second = chickenAt(28, 10);
  const shots = [];
  let wound = false;
  for (let step = 1; step <= Math.round(6 / STEP); step++) {
    const shot = updateEnemy(e, STEP, level, second);
    if (shot) shots.push(shot);
    else if (!shots.length && e.winding) wound = true;
  }
  assert.equal(e.mode, 'awake');
  assert.equal(roomAt(level, e.x), roomAt(level, second.x), 'it arrived in the next room');
  assert.notEqual(roomAt(level, e.x), roomAt(level, first.x));
  assert.ok(shots.length >= 2, `plasma in the next room: ${shots.length}`);
  assert.ok(shots.every((s) => s.kind === 'plasma'));
  assert.ok(wound, 'it winds up before its first shot in the next room');
});

test('alienFollows wakes a sleeping alien with woke true and sends it arriving; a dead alien stays dead', () => {
  const level = longFloor();
  const sleeping = alienAt(10);
  alienFollows(sleeping);
  assert.deepEqual(sleeping.pending, [{ type: 'alienState', state: 'awake', lives: ALIEN.lives, woke: true }]);
  assert.deepEqual([sleeping.mode, sleeping.hidden, sleeping.inert, sleeping.arriveTimer, sleeping.alive], ['arriving', true, true, ALIEN.arriveDelay, true]);
  sleeping.pending.length = 0;
  const player = chickenAt(60, 10);
  let ticks = 0;
  while (sleeping.mode !== 'awake' && ticks < 1000) {
    updateEnemy(sleeping, STEP, level, player);
    ticks++;
  }
  assert.ok(Math.abs(ticks - Math.round(ALIEN.arriveDelay / STEP)) <= 1, `arrived after ${ticks} ticks`);
  assert.deepEqual([sleeping.hidden, sleeping.inert, sleeping.x], [false, false, player.x - ALIEN.arriveTiles * TILE], 'it arrives behind the chicken');
  assert.deepEqual(sleeping.pending, []);

  const awake = awakeAlien(level, 30);
  alienFollows(awake);
  assert.deepEqual(awake.pending, [], 'an awake alien does not wake again');
  assert.deepEqual([awake.mode, awake.hidden, awake.inert], ['arriving', true, true]);

  const dead = awakeAlien(level, 80);
  const beside = chickenAt(83, 10);
  for (let k = 1; k < ALIEN.lives; k++) {
    assert.equal(stompEnemy(dead), 'hurt');
    recover(dead, level, beside);
  }
  assert.equal(stompEnemy(dead), 'defeated');
  dead.pending.length = 0;
  const before = { ...dead };
  alienFollows(dead);
  assert.deepEqual([dead.alive, dead.mode, dead.hidden, dead.inert], [false, before.mode, before.hidden, before.inert]);
  assert.deepEqual(dead.pending, []);
});

function squadRoom() {
  const floor = [...'#'.repeat(40)].map((c, col) => ([1, 2, 21, 22].includes(col) ? '.' : c)).join('');
  return parseLevel({ id: 'squad', map: castleMap(['C' + '.'.repeat(38) + 'G', floor], [31]) });
}

test('the squad alien holds its span, approaches to SQUAD.keepTiles and fires laser volleys at a chicken in its room', () => {
  const level = squadRoom();

  const walker = squadAt(6);
  const ahead = chickenAt(16, 10);
  let fastest = 0;
  runSteps(Math.round(4 / STEP), () => {
    updateEnemy(walker, STEP, level, ahead);
    fastest = Math.max(fastest, Math.abs(walker.vx));
  });
  const gap = ahead.x - walker.x;
  assert.ok(gap <= SQUAD.keepTiles * TILE + 1e-9 && gap > SQUAD.keepTiles * TILE - SQUAD.speed * STEP - 1e-9, `stopped ${gap / TILE} tiles away`);
  assert.ok(near(fastest, SQUAD.speed, 1e-6), `approached at ${fastest}`);

  const holder = squadAt(14);
  const across = chickenAt(26, 10);
  let maxX = holder.x;
  runSteps(Math.round(6 / STEP), () => {
    updateEnemy(holder, STEP, level, across);
    maxX = Math.max(maxX, holder.x);
    assert.ok(holder.y <= 11 * TILE, 'never below its floor');
  });
  const spanRight = 21 * TILE - SQUAD.w / 2;
  assert.ok(maxX <= spanRight + 1e-6, `walked to ${maxX}, past the span edge ${spanRight}`);
  assert.ok(near(holder.x, spanRight, 1e-6), `waits at the span edge, at ${holder.x}`);
  assert.equal(holder.alive, true);

  const shots = shotsOver(squadAt(6), level, Math.round(14.6 / STEP), chickenAt(11, 10));
  assertVolleys(volleyGroups(shots, SQUAD), SQUAD);
  for (const { shot } of shots) {
    assert.equal(shot.kind, 'laser');
    assert.ok(near(Math.hypot(shot.vx, shot.vy), LASER.speed, 1e-6));
    assert.ok(shot.vx > 0, 'aimed at the chicken to the east');
  }

  const walled = squadAt(29);
  const nextRoom = chickenAt(33, 10);
  assert.ok(SQUAD_RULES.inRange(walled, level, nextRoom), 'within SQUAD.maxRange');
  assert.deepEqual(shotsOver(walled, level, Math.round(5 / STEP), nextRoom), [], 'no laser into another room');
  assert.deepEqual([walled.x, walled.y], [feet(29, 10).x, 11 * TILE], 'and it stays where it is');
});

test('a squad alien about to fire holds for SQUAD.overheadDelay while the chicken is above it within SQUAD.overhead tiles', () => {
  const level = longFloor();
  const limit = Math.round((SQUAD.overheadDelay + SQUAD.windup + 0.5) / STEP);
  const firstStep = (offsetTiles) => {
    const e = squadAt(60);
    e.cooldown = 2 * STEP;
    const above = { ...chickenAt(60, 10), x: e.x + offsetTiles * TILE, y: e.y - e.h - 1 };
    assert.ok(SQUAD_RULES.inRange(e, level, above));
    return shotsOver(e, level, limit, above, 1)[0]?.step;
  };

  assert.ok(firstStep(SQUAD.overhead + 0.5) <= 3, 'above but further than SQUAD.overhead tiles away it fires at once');
  for (const offset of [0, -SQUAD.overhead, SQUAD.overhead]) {
    const step = firstStep(offset);
    assert.ok(step, `offset ${offset}: it fires after the hold`);
    assert.ok(step * STEP >= SQUAD.overheadDelay, `offset ${offset}: first laser ${step * STEP} s in`);
  }
});

test('an emerging squad alien is inert until it lands, then fights', () => {
  for (const side of [-1, 1]) {
    const level = longFloor();
    const e = squadAt(60);
    const x0 = e.x;
    const player = chickenAt(60 + side * 5, 10);
    emergeFrom(e, side);
    assert.deepEqual([e.emerging, e.inert, e.vy, e.vx, e.dir], [true, true, -SQUAD.jump, side * SQUAD.speed, side]);
    let landed = 0;
    for (let step = 1; !landed && step < 1000; step++) {
      assert.equal(updateEnemy(e, STEP, level, player), null, `side ${side}: no laser while emerging`);
      assert.ok(near(e.x, x0 + side * SQUAD.speed * step * STEP, 1e-6), `side ${side}: drifts out at SQUAD.speed`);
      if (e.emerging) assert.deepEqual([e.inert, e.onGround], [true, false], `side ${side}: inert in the air at step ${step}`);
      else landed = step;
    }
    assert.ok(landed > 1, `side ${side}: it left the ground first`);
    assert.deepEqual([e.emerging, e.inert, e.onGround, e.y, e.span, e.room], [false, false, true, 11 * TILE, null, null]);
    assert.ok(near(landed * STEP, (2 * SQUAD.jump) / 2400, 2 * STEP), `side ${side}: in the air ${landed * STEP} s`);

    const shots = shotsOver(e, level, Math.round((SQUAD.fireEvery + 0.5) / STEP), player);
    assert.equal(e.room, roomAt(level, e.x), 'it finds its room after landing');
    assert.ok(e.span.left < e.x && e.span.right > e.x, 'and its span');
    assert.ok(shots.length > 0, `side ${side}: it fights after landing`);
    assert.ok(shots[0].step * STEP >= SQUAD.fireEvery - STEP, `side ${side}: first laser ${shots[0].step * STEP} s after landing`);
    assert.ok(shots.every(({ shot }) => shot.kind === 'laser' && Math.sign(shot.vx) === side));
  }
});

test('five stomps defeat a squad alien and every stomp reports squadState with its lives', () => {
  const level = longFloor();
  const e = squadAt(60);
  const player = chickenAt(63, 10);
  updateEnemy(e, STEP, level, player);
  assert.deepEqual([e.lives, e.w, e.h], [SQUAD.lives, SQUAD.w, SQUAD.h]);
  for (let lives = SQUAD.lives - 1; lives >= 1; lives--) {
    assert.equal(stompEnemy(e), 'hurt');
    assert.deepEqual([e.lives, e.dizzy, e.winding, e.shotsLeft, e.cooldown], [lives, SQUAD.dizzyTime, false, 0, SQUAD.fireEvery]);
    assert.deepEqual(e.pending, [{ type: 'squadState', state: 'awake', lives }]);
    e.pending.length = 0;
    assert.equal(stompEnemy(e), 'bounce');
    assert.deepEqual([e.lives, e.pending], [lives, []]);
    let ticks = 0;
    while (e.dizzy > 0 && ticks < 1000) {
      updateEnemy(e, STEP, level, player);
      ticks++;
    }
    const expected = Math.round(SQUAD.dizzyTime / STEP);
    assert.ok(Math.abs(ticks - expected) <= 1, `dizzy for ${ticks} ticks, expected ${expected}`);
  }
  assert.equal(stompEnemy(e), 'defeated');
  assert.deepEqual([e.alive, e.lives], [false, 0]);
  assert.deepEqual(e.pending, [{ type: 'squadState', state: 'dead', lives: 0 }]);
});

test('the alien and the squad alien allowed to fire are fully on screen at VIEW_W_MIN, whichever way the chicken faces', () => {
  for (const [kind, cfg, rules] of [['alien', ALIEN, ALIEN_RULES], ['squad', SQUAD, SQUAD_RULES]]) {
    const checked = onScreenWhenAllowed(kind, (cfg.maxRange + 2) * TILE, rules.inRange);
    assert.equal(checked, 2 * (8 * cfg.maxRange + 1), `${kind}: allowed to fire exactly within maxRange`);
  }
});

test('PROJECTILES.plasma and PROJECTILES.laser report their events and sizes, fly straight and stop at a solid tile', () => {
  for (const [kind, cfg] of [['plasma', PLASMA], ['laser', LASER]]) {
    assert.equal(PROJECTILES[kind].event, kind);
    assert.equal(PROJECTILES[kind].size, cfg.size);
    fliesStraight(kind, cfg);
  }
});
