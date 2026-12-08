import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { TILE, STEP, ROWS, PLAYER, GHOST, MONKEY, GRANDMA, SNAKE, SHARK, SKELETON, WORM, MICROBE, REDBALL, ALIEN, SQUAD } from '../src/config.js';
import { createEnemy, updateEnemy, stompEnemy } from '../src/core/enemies.js';
import { startArriving } from '../src/core/monkey.js';
import { alienArrives, alienFollows } from '../src/core/alien.js';
import { emergeFrom } from '../src/core/squad.js';
import { PROJECTILES } from '../src/core/projectiles.js';
import { parseLevel } from '../src/core/level.js';

const GOLDEN_URL = new URL('./golden/enemy-trace.json', import.meta.url);
const UPDATE = process.env.UPDATE_TRACES === '1';
const DUMP_DIR = process.env.TRACE_DUMP;
const CHUNK = 60;
const FLOOR = (ROWS - 1) * TILE;
const colX = (col) => (col + 0.5) * TILE;
const fileSlug = (name) => name.replace(/[^A-Za-z0-9.-]+/g, '_');

function arena({ cols, walls = [], pits = [], oneway = [], blocks = {}, solid = [] }) {
  const map = Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: cols }, (_, col) => {
      if (walls.includes(col) || solid.some(([c, r]) => c === col && r === row)) return '#';
      if (row === ROWS - 1) return pits.includes(col) ? '.' : oneway.includes(col) ? '=' : '#';
      if (row >= ROWS - 1 - (blocks[col] ?? 0)) return '#';
      if (row === ROWS - 2) return col === 0 ? 'C' : col === cols - 1 ? 'G' : '.';
      return '.';
    }).join(''),
  );
  return parseLevel({ id: 'trace', map });
}

const at = (kind, col, extra = {}) => ({ kind, x: colX(col), y: FLOOR, ...extra });
const chickenAt = (x, y = FLOOR, { facing = 1, onGround = true, dead = false } = {}) => ({ x, y, w: PLAYER.w, h: PLAYER.h, facing, onGround, dead });
const within = (step, from, to) => step >= from && step <= to;

const num = (n) => (Number.isFinite(n) ? String(Math.round(n * 1000) / 1000 + 0) : String(n));

function canon(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 1000) / 1000 + 0 : String(value);
  if (Array.isArray(value)) return value.map(canon);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canon(value[key])]));
  return value;
}

function text(value) {
  if (typeof value === 'number') return num(value);
  if (typeof value === 'string') return value;
  if (value === undefined) return 'undefined';
  return JSON.stringify(canon(value));
}

function snapshot(e, fields) {
  const out = {};
  for (const field of fields) {
    const value = e[field];
    out[field] = field === 'room' && value ? { left: value.left, right: value.right } : structuredClone(value);
  }
  return out;
}

const plainShot = (shot, e) => ({ ...shot, ...('owner' in shot && { owner: shot.owner === e ? 'self' : 'other' }) });

function run({ level, e, steps, chicken = () => null, stomps = {}, before = {} }, fields) {
  const created = snapshot(e, fields ?? Object.keys(e));
  const seen = new Set(Object.keys(e));
  const ticks = [];
  let live = [];
  for (let step = 1; step <= steps; step++) {
    before[step]?.(e);
    const shot = updateEnemy(e, STEP, level, chicken(step));
    if (shot) live.push(shot);
    const stomp = step in stomps ? stompEnemy(e) : null;
    live = live.filter((f) => PROJECTILES[f.kind].move(f, STEP, level, []));
    for (const key of Object.keys(e)) seen.add(key);
    ticks.push({
      step,
      e: snapshot(e, fields ?? Object.keys(e)),
      shot: shot ? plainShot(shot, e) : null,
      stomp,
      live: live.map(({ kind, x, y }) => ({ kind, x, y })),
    });
    if (Array.isArray(e.pending)) e.pending.length = 0;
  }
  return { created, ticks, fields: [...seen].sort() };
}

function linesOf(ticks, fields) {
  return ticks.map((t) => [t.step, ...fields.map((f) => `${f}=${text(t.e[f])}`), `shot=${text(t.shot)}`, `stomp=${text(t.stomp)}`, `live=${text(t.live)}`].join(' '));
}

function digest(lines) {
  const chunks = [];
  for (let i = 0; i < lines.length; i += CHUNK) chunks.push(createHash('sha1').update(lines.slice(i, i + CHUNK).join('\n')).digest('hex'));
  return chunks;
}

const turns = ({ created, ticks }) => ticks.reduce((n, t, i) => n + (t.e.dir !== (i ? ticks[i - 1].e.dir : created.dir) ? 1 : 0), 0);
const shotsOf = ({ ticks }, kind) => ticks.filter((t) => t.shot?.kind === kind);
const stepsWhere = ({ ticks }, test_) => ticks.filter((t) => test_(t.e, t)).map((t) => t.step);
const tickAt = ({ ticks }, step) => ticks[step - 1].e;

function patrolArena(cols, walls) {
  return arena({ cols, blocks: Object.fromEntries(walls.map((col) => [col, 1])) });
}

function patrols(name, steps, make, { stomps = {}, minTurns = 0, check = () => {} } = {}) {
  return {
    name,
    steps,
    make() {
      const { level, e } = make();
      return {
        level,
        e,
        steps,
        stomps,
        check(result) {
          assert.ok(turns(result) >= minTurns, `${name}: turned ${turns(result)} times`);
          assert.ok(result.ticks.every((t) => t.e.y === FLOOR), `${name}: stayed on its floor`);
          check(result);
        },
      };
    },
  };
}

function hurtThenDefeated(name, kind, steps = 900, stomps = { 300: 'hurt', 700: 'defeated' }) {
  return patrols(name, steps, () => ({ level: patrolArena(15, [1, 13]), e: createEnemy(at(kind, 7)) }), {
    stomps,
    check(result) {
      const [first, second] = Object.keys(stomps).map(Number);
      assert.equal(tickAt(result, first).lives, 1, `${name}: one life lost`);
      assert.ok(tickAt(result, first).dizzy > 0, `${name}: dizzy after the first stomp`);
      assert.ok(tickAt(result, second - 1).alive, `${name}: still alive before the last stomp`);
      assert.equal(tickAt(result, second).alive, false, `${name}: defeated`);
    },
  });
}

function swimmer(name, steps, spec, stomps = {}) {
  return {
    name,
    steps,
    make() {
      const level = arena({ cols: 19, pits: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] });
      return {
        level,
        e: createEnemy(spec),
        steps,
        stomps,
        check(result) {
          const defeatedAt = Object.keys(stomps).map(Number).pop() ?? Infinity;
          assert.ok(result.ticks.every((t) => t.e.alive || t.step >= defeatedAt), `${name}: never fell out of the map`);
          assert.ok(result.ticks.every((t) => t.e.y < level.height), `${name}: never sank`);
          const ys = result.ticks.map((t) => t.e.y);
          assert.ok(Math.max(...ys) - Math.min(...ys) > 5, `${name}: bobbed`);
        },
      };
    },
  };
}

function ghostScenario() {
  const level = arena({ cols: 30, walls: [22] });
  const e = createEnemy(at('ghost', 15, { y: FLOOR - TILE }));
  const chicken = (step) => {
    if (within(step, 301, 450)) return chickenAt(colX(26), FLOOR, { facing: -1 });
    if (within(step, 201, 300)) return chickenAt(colX(13), FLOOR, { facing: 1 });
    if (within(step, 451, 600)) return chickenAt(colX(12), FLOOR, { facing: -1 });
    return chickenAt(colX(13), FLOOR, { facing: -1, dead: within(step, 601, 700) });
  };
  return {
    level,
    e,
    steps: 700,
    chicken,
    check(result) {
      const { ticks } = result;
      const gap = (step) => Math.abs(tickAt(result, step).x - colX(13));
      assert.equal(ticks[0].e.shy, false);
      assert.ok(gap(150) < gap(1), 'it crept toward the chicken');
      assert.ok(ticks.slice(200, 300).every((t) => t.e.shy === true), 'frozen while looked at');
      const home = tickAt(result, 450);
      assert.ok(Math.hypot(home.x - home.homeX, home.y - home.homeY) <= 1, 'home by step 450');
      const filled = ticks.findIndex((t) => t.e.trail.length > 0);
      assert.ok(filled >= 0 && filled < 200, 'it left a trail');
      assert.ok(ticks.slice(filled).some((t) => t.e.trail.length === 0), 'the trail faded');
      assert.ok(ticks.slice(600, 700).every((t) => t.e.shy === false));
      assert.ok(Math.abs(tickAt(result, 700).x - home.homeX) < Math.abs(tickAt(result, 600).x - home.homeX), 'a dead chicken: it floats home');
      assert.ok(ticks.every((t) => Math.abs(t.e.x - home.homeX) <= GHOST.leash * TILE + 1e-9), 'never past its leash');
    },
  };
}

function skeletonScenario() {
  const level = arena({ cols: 31 });
  const e = createEnemy(at('skeleton', 10));
  const chicken = (step) => chickenAt(colX(within(step, 401, 600) ? 29 : 13), FLOOR, { facing: -1 });
  return {
    level,
    e,
    steps: 1600,
    chicken,
    stomps: { 1200: 'hurt', 1500: 'defeated' },
    check(result) {
      assert.ok(shotsOf(result, 'bone').length >= 3, `bones thrown: ${shotsOf(result, 'bone').length}`);
      assert.ok(stepsWhere(result, (e) => e.winding).length > 0, 'wound up');
    },
  };
}

function shooterScenario(make, chicken, stomps, minShots, kind, extra = () => {}) {
  return () => {
    const { level, e } = make();
    return {
      level,
      e,
      steps: 1200,
      chicken: chicken(e),
      stomps,
      check(result) {
        assert.ok(shotsOf(result, kind).length >= minShots, `${kind} shots: ${shotsOf(result, kind).length}`);
        extra(result, e);
      },
    };
  };
}

function snakeScenario(fly) {
  const level = arena({ cols: 31, blocks: { 15: 4 } });
  const e = createEnemy({ kind: 'snake', x: colX(15), y: FLOOR - 4 * TILE, ...(fly && { fly: true }) });
  const centreY = fly ? e.homeY : e.y - e.h / 2;
  const chicken = (step) => {
    const straight = within(step, 601, 900) && fly;
    const x = e.x + (straight ? 0 : 3 * TILE);
    return chickenAt(x, centreY + 3 * TILE + PLAYER.h / 2, { facing: 1 });
  };
  return {
    level,
    e,
    steps: 1200,
    chicken,
    stomps: { 1100: 'defeated' },
    check(result) {
      const before = shotsOf(result, 'cone').filter((t) => t.step < 1100);
      assert.ok(before.length >= 5, `cones before the stomp: ${before.length}`);
      assert.equal(SNAKE.lives, 1);
      if (fly) assert.ok(before.some((t) => t.shot.vx === 0 && t.shot.vy > 0 && within(t.step, 601, 900)), 'straight down at a chicken below');
    },
  };
}

const lerp = (from, to, t) => from + (to - from) * Math.min(Math.max(t, 0), 1);

function monkeyScenario() {
  const level = arena({ cols: 40, blocks: { 9: 2 }, pits: [13, 14] });
  const e = createEnemy(at('monkey', 5));
  const x = (step) => {
    if (step <= 100) return colX(12);
    if (step <= 260) return lerp(colX(12), colX(8), (step - 100) / 112);
    if (step <= 800) return lerp(colX(8), colX(32), (step - 260) / 540);
    return colX(32) + 4 * TILE * Math.sin((2 * Math.PI * (step - 800)) / 400);
  };
  const chicken = (step) => chickenAt(x(step), FLOOR, { facing: step <= 100 ? -1 : 1 });
  return {
    level,
    e,
    steps: 1600,
    chicken,
    stomps: { 600: 'hurt', 601: 'bounce', 800: 'hurt', 1000: 'hurt', 1200: 'hurt', 1400: 'defeated' },
    check(result) {
      const { ticks } = result;
      const modes = ticks.map((t) => t.e.mode);
      assert.equal(modes[0], 'asleep');
      assert.ok(modes.indexOf('awake') > 100, 'stayed asleep while the chicken was out of range');
      assert.ok(ticks.some((t) => t.e.vy < 0), 'jumped');
      assert.ok(stepsWhere(result, (e) => e.mode === 'arriving').length === 0, 'never fell into the gap');
      const events = ticks.flatMap((t) => t.e.pending);
      assert.ok(events.some((p) => p.type === 'monkeyState' && p.woke === true), 'woke event');
      assert.ok(events.some((p) => p.type === 'monkeyState' && p.state === 'dead'), 'dead event');
      for (const stompStep of [600, 800, 1000, 1200]) {
        const end = ticks.find((t) => t.step > stompStep && t.e.dizzy === 0).step;
        const before = tickAt(result, end - 1);
        assert.ok(Math.abs(chicken(end).x - before.x) > MONKEY.speed * STEP * 2, `dizzy ended at ${end} away from the chicken`);
        assert.notEqual(tickAt(result, end).x, before.x, `it ran on the tick its dizziness ended (${end})`);
      }
    },
  };
}

const compress = (list) => list.filter((v, i) => i === 0 || v !== list[i - 1]);

function monkeyPitScenario() {
  const level = arena({ cols: 60, pits: [44, 45, 46, 47, 48] });
  const e = createEnemy(at('monkey', 40));
  const chicken = (step) => (step <= 2 ? chickenAt(colX(41)) : chickenAt(colX(53)));
  return {
    level,
    e,
    steps: 1000,
    chicken,
    before: { 700: (m) => startArriving(m) },
    check(result) {
      const { ticks } = result;
      assert.deepEqual(compress(ticks.map((t) => t.e.mode)), ['awake', 'arriving', 'awake', 'arriving', 'awake']);
      assert.ok(ticks.every((t) => t.e.alive), 'a pit is never a free kill');
      assert.ok(ticks.some((t) => t.e.y - t.e.h > level.height), 'it fell out of the map');
      assert.ok(ticks.filter((t) => t.e.mode === 'arriving').every((t) => t.e.hidden && t.e.inert));
      const last = ticks[ticks.length - 1].e;
      assert.deepEqual([last.mode, last.hidden, last.alive, last.onGround, last.y], ['awake', false, true, true, FLOOR]);
      assert.ok(Math.abs(last.x - colX(53)) <= MONKEY.speed * STEP * 2, 'beside the chicken');
      const landed = ticks.find((t, i) => i && t.e.mode === 'awake' && ticks[i - 1].e.mode === 'arriving').e;
      assert.equal(landed.x, colX(49));
    },
  };
}

function monkeyBlockedScenario() {
  const level = arena({ cols: 60, pits: [36, 44] });
  const e = createEnemy(at('monkey', 40));
  const chicken = (step) => chickenAt(colX(step <= 200 ? 40 : 41), FLOOR, { facing: -1 });
  return {
    level,
    e,
    steps: 400,
    chicken,
    before: { 1: (m) => startArriving(m) },
    check(result) {
      const { ticks, created } = result;
      for (const t of ticks.slice(0, 200)) {
        assert.deepEqual([t.e.mode, t.e.hidden, t.e.inert, t.e.x, t.e.y, t.e.alive], ['arriving', true, true, created.x, created.y, true], `blocked at step ${t.step}`);
      }
      const arrived = ticks.find((t) => t.e.mode === 'awake');
      assert.ok(arrived.step > 200 && arrived.step <= 202);
      assert.deepEqual([arrived.e.hidden, arrived.e.inert, arrived.e.x, arrived.e.y], [false, false, colX(45), FLOOR]);
    },
  };
}

const GRANDMA_ROOM = { cols: 40, walls: [12, 26] };
const grandmaAt = () => createEnemy(at('grandma', 19));

function grandmaScenario() {
  const level = arena(GRANDMA_ROOM);
  const e = grandmaAt();
  const chicken = (step) => {
    if (within(step, 1101, 1200)) return chickenAt(e.x, FLOOR);
    if (within(step, 1201, 1400)) return chickenAt(e.x, FLOOR - 3 * TILE, { onGround: false });
    const right = step <= 500 || (step > 1400 && Math.floor(step / 300) % 2 === 0);
    return chickenAt(colX(right ? 24 : 14), FLOOR);
  };
  return {
    level,
    e,
    steps: 2400,
    chicken,
    stomps: { 1500: 'hurt', 1501: 'bounce', 1700: 'hurt', 1900: 'hurt', 2100: 'defeated' },
    check(result) {
      const sticks = shotsOf(result, 'stick');
      const balls = shotsOf(result, 'ball');
      assert.equal(sticks.length, GRANDMA.sticks);
      assert.ok(balls.length >= 2 && balls[0].step > sticks[2].step, `balls: ${balls.length}`);
      assert.ok(stepsWhere(result, (e) => !e.hasStick).length > 0, 'was without her stick');
      assert.ok(stepsWhere(result, (e, t) => e.vy < 0 && result.ticks[t.step - 2]?.e.onGround).length > 0, 'jumped');
      const throws = [...sticks, ...balls];
      assert.ok(throws.some((t) => t.shot.vx === 0 && t.shot.vy > 0), 'a straight-down throw');
      assert.ok(throws.some((t) => t.shot.vx === 0 && t.shot.vy < 0), 'a straight-up throw');
    },
  };
}

function grandmaGivesUpScenario() {
  const level = arena({ ...GRANDMA_ROOM, solid: [17, 18, 19, 20, 21].map((col) => [col, 4]) });
  const e = grandmaAt();
  const chicken = () => chickenAt(colX(19), 4 * TILE, { onGround: true });
  return {
    level,
    e,
    steps: 1500,
    chicken,
    check(result) {
      const { ticks } = result;
      const landed = ticks.findIndex((t) => t.e.stickAt);
      assert.ok(landed >= 0, 'a stick landed');
      const spot = ticks[landed].e.stickAt;
      assert.ok(spot.y < FLOOR - GRANDMA.h - (GRANDMA.jump ** 2) / (2 * 2400), 'out of reach');
      const regained = ticks.findIndex((t, i) => i > landed && t.e.stickAt === null);
      assert.ok(regained > landed, 'she regained it');
      const waited = (regained - landed) * STEP;
      assert.ok(waited > 0.9 && waited <= 1.5, `gave up after ${waited}s`);
      assert.equal(ticks[regained].e.hasStick, true);
      assert.equal(ticks[ticks.length - 1].e.phase, 'balls');
      assert.equal(shotsOf(result, 'stick').length, GRANDMA.sticks);
    },
  };
}

function grandmaIdleScenario() {
  const level = arena(GRANDMA_ROOM);
  const e = grandmaAt();
  const chicken = (step) => {
    if (step <= 300) return null;
    if (step <= 600) return chickenAt(colX(22), FLOOR, { dead: true });
    return chickenAt(colX(6), FLOOR);
  };
  return {
    level,
    e,
    steps: 900,
    chicken,
    check(result) {
      assert.ok(result.ticks.every((t) => t.shot === null && t.live.length === 0), 'no shot');
      assert.ok(result.ticks.every((t) => t.e.x === colX(19) && t.e.y === FLOOR && t.e.sticksThrown === 0));
    },
  };
}

function assertWindupFloorHeld(result, { exit, back, windup, kind }) {
  const floor = windup + STEP;
  const last = tickAt(result, exit - 1);
  assert.ok(last.winding && last.throwTimer < floor, 'the foe left mid wind-up');
  for (let step = exit; step < back; step++) {
    const away = tickAt(result, step);
    assert.deepEqual([away.winding, away.throwTimer], [false, floor], `the wind-up floor at step ${step}`);
  }
  const throws = shotsOf(result, kind);
  assert.ok(throws.length > 0 && throws[0].step >= back, 'the first throw follows the return');
}

function skeletonLosesChickenScenario() {
  const level = arena({ cols: 31 });
  const e = createEnemy(at('skeleton', 10));
  return {
    level,
    e,
    steps: 500,
    chicken: (step) => chickenAt(colX(within(step, 290, 349) ? 29 : 13), FLOOR, { facing: -1 }),
    check: (result) => assertWindupFloorHeld(result, { exit: 290, back: 350, windup: SKELETON.throwWindup, kind: 'bone' }),
  };
}

function grandmaLosesFoeScenario() {
  const level = arena(GRANDMA_ROOM);
  const e = grandmaAt();
  return {
    level,
    e,
    steps: 700,
    chicken: (step) => chickenAt(colX(within(step, 170, 229) ? 6 : 24)),
    check: (result) => assertWindupFloorHeld(result, { exit: 170, back: 230, windup: GRANDMA.windup, kind: 'stick' }),
  };
}

const hopStarts = (result) => stepsWhere(result, (e, t) => e.vy < 0 && result.ticks[t.step - 2]?.e.onGround);

function microbeScenario(shape, stomps) {
  const [first, second] = Object.keys(stomps).map(Number);
  const name = `microbe ${shape} hops, shrinks and is defeated`;
  return {
    name,
    steps: 900,
    make: () => ({
      level: arena({ cols: 15, walls: [1, 13] }),
      e: createEnemy(at('microbe', 7, { shape })),
      steps: 900,
      stomps,
      check(result) {
        const { ticks, created } = result;
        const size = MICROBE[shape];
        assert.deepEqual([created.shape, created.w, created.h, created.speed, created.size], [shape, size.w, size.h, MICROBE.bigSpeed, 'big']);
        assert.equal(tickAt(result, first - 1).size, 'big');
        const shrunk = tickAt(result, first);
        assert.deepEqual([shrunk.size, shrunk.w, shrunk.h, shrunk.speed, shrunk.dizzy], ['small', MICROBE.smallW, MICROBE.smallH, MICROBE.smallSpeed, MICROBE.dizzyTime]);
        assert.ok(tickAt(result, first).onGround && tickAt(result, second).onGround, `${name}: stomped while grounded`);
        assert.ok(tickAt(result, second - 1).alive, `${name}: alive before the last stomp`);
        assert.equal(tickAt(result, second).alive, false, `${name}: defeated`);
        const hops = hopStarts(result);
        assert.ok(hops.some((step) => step < first) && hops.some((step) => step > first && step < second), `${name}: hopped before and after shrinking (${hops})`);
        assert.ok(hops.every((step) => tickAt(result, step).dizzy === 0), `${name}: never hopped while dizzy`);
        assert.ok(ticks.every((t) => t.e.y <= FLOOR), `${name}: never below its floor`);
        assert.ok(FLOOR - Math.min(...ticks.map((t) => t.e.y)) > 60, `${name}: hopped clear of the floor`);
        assert.ok(turns(result) >= 2, `${name}: turned ${turns(result)} times`);
        assert.ok(ticks.every((t) => t.e.x >= 2 * TILE + t.e.w / 2 - 0.01 && t.e.x <= 13 * TILE - t.e.w / 2 + 0.01), `${name}: stayed between its walls`);
      },
    }),
  };
}

function redBallScenario(fly) {
  const level = arena({ cols: 31, blocks: { 15: 4 } });
  const e = createEnemy({ kind: 'redball', x: colX(15), y: FLOOR - 4 * TILE, ...(fly && { fly: true }) });
  const centreY = fly ? e.homeY : e.y - e.h / 2;
  const chicken = (step) => {
    const x = within(step, 401, 1300) ? e.x : e.x + 3 * TILE;
    const y = centreY + (within(step, 701, 1300) ? -3 : 3) * TILE + PLAYER.h / 2;
    return chickenAt(x, y, { facing: 1, onGround: false });
  };
  return {
    level,
    e,
    steps: 1500,
    chicken,
    stomps: { 1400: 'defeated' },
    check(result) {
      const before = shotsOf(result, 'meteor').filter((t) => t.step < 1400);
      assert.ok(before.length >= 6, `meteors before the stomp: ${before.length}`);
      assert.equal(REDBALL.lives, 1);
      assert.ok(before.some((t) => t.shot.vx === 0 && t.shot.vy > 0 && within(t.step, 401, 700)), 'straight down at a chicken below');
      assert.ok(before.some((t) => t.shot.vx === 0 && t.shot.vy < 0 && within(t.step, 701, 1300)), 'straight up at a chicken overhead');
      assert.ok(result.ticks.some((t) => within(t.step, 701, 1300) && t.e.overheadFor >= REDBALL.overheadDelay), 'a chicken overhead for longer than the delay');
      assert.equal(tickAt(result, 1400).alive, false);
      const ys = result.ticks.map((t) => t.e.y);
      assert.equal(Math.max(...ys) - Math.min(...ys) > 5, fly, 'only the floating one bobs');
    },
  };
}

function alienScenario() {
  const level = arena({ cols: 40, blocks: { 9: 2 } });
  const e = createEnemy(at('alien', 5));
  const x = (step) => {
    if (step <= 100) return colX(12);
    if (step <= 260) return lerp(colX(12), colX(8), (step - 100) / 112);
    if (step <= 800) return lerp(colX(8), colX(30), (step - 260) / 540);
    return colX(30) + 4 * TILE * Math.sin((2 * Math.PI * (step - 800)) / 400);
  };
  const hurts = [900, 1300, 1700, 2100];
  return {
    level,
    e,
    steps: 2600,
    chicken: (step) => chickenAt(x(step), FLOOR, { facing: step <= 100 ? -1 : 1 }),
    stomps: { 900: 'hurt', 901: 'bounce', 1300: 'hurt', 1700: 'hurt', 2100: 'hurt', 2500: 'defeated' },
    check(result) {
      const { ticks } = result;
      const modes = ticks.map((t) => t.e.mode);
      assert.equal(modes[0], 'asleep');
      assert.ok(modes.indexOf('awake') > 100, 'stayed asleep while the chicken was out of range');
      assert.ok(stepsWhere(result, (e) => e.mode === 'arriving').length === 0, 'never had to arrive');
      assert.ok(hopStarts(result).length >= 3, `hopped ${hopStarts(result).length} times`);
      assert.ok(stepsWhere(result, (e) => e.x > colX(9)).length > 0, 'got over the step');
      const events = ticks.flatMap((t) => t.e.pending);
      assert.ok(events.some((p) => p.type === 'alienState' && p.woke === true), 'woke event');
      assert.deepEqual(events.filter((p) => !p.woke).map((p) => [p.type, p.state, p.lives]), [...[4, 3, 2, 1].map((n) => ['alienState', 'awake', n]), ['alienState', 'dead', 0]]);
      const plasma = shotsOf(result, 'plasma');
      assert.ok(plasma.length >= 4, `plasma: ${plasma.length}`);
      assert.ok(plasma.every((t) => t.e.mode === 'awake' && t.e.dizzy === 0), 'never fired asleep or dizzy');
      for (const stomp of hurts) {
        const end = ticks.find((t) => t.step > stomp && t.e.dizzy === 0).step;
        assert.ok(Math.abs(end - stomp - ALIEN.dizzyTime / STEP) <= 1, `dizzy from ${stomp} to ${end}`);
      }
      assert.equal(tickAt(result, 2500).alive, false);
    },
  };
}

function alienPitScenario() {
  const level = arena({ cols: 60, pits: [44, 45, 46, 47, 48] });
  const e = createEnemy(at('alien', 40));
  return {
    level,
    e,
    steps: 1200,
    chicken: (step) => (step <= 2 ? chickenAt(colX(41)) : chickenAt(colX(57))),
    before: { 700: (a) => alienArrives(a) },
    check(result) {
      const { ticks } = result;
      assert.deepEqual(compress(ticks.map((t) => t.e.mode)), ['awake', 'arriving', 'awake', 'arriving', 'awake']);
      assert.ok(ticks.every((t) => t.e.alive), 'a pit is never a free kill');
      assert.ok(ticks.some((t) => t.e.y - t.e.h > level.height), 'it fell out of the map');
      assert.ok(ticks.filter((t) => t.e.mode === 'arriving').every((t) => t.e.hidden && t.e.inert && !t.shot), 'hidden, inert and silent while arriving');
      const landed = ticks.find((t, i) => i && t.e.mode === 'awake' && ticks[i - 1].e.mode === 'arriving').e;
      assert.deepEqual([landed.x, landed.y], [colX(49), FLOOR]);
      const last = ticks[ticks.length - 1].e;
      assert.deepEqual([last.mode, last.hidden, last.alive], ['awake', false, true]);
      assert.ok(Math.abs(last.x - colX(57)) <= ALIEN.speed * STEP * 2, 'beside the chicken');
    },
  };
}

function alienDeadChickenScenario() {
  const level = arena({ cols: 40 });
  const e = createEnemy(at('alien', 10));
  return {
    level,
    e,
    steps: 1100,
    chicken: (step) => chickenAt(colX(step <= 2 ? 11 : 30), FLOOR, { dead: within(step, 301, 700) }),
    before: { 500: (a) => alienArrives(a) },
    check(result) {
      assert.equal(tickAt(result, 1).mode, 'awake');
      const halted = tickAt(result, 301);
      for (let step = 302; step < 500; step++) {
        const t = tickAt(result, step);
        assert.deepEqual([t.mode, t.vx, t.x], ['awake', 0, halted.x], `it stops for a dead chicken at step ${step}`);
      }
      for (let step = 500; step <= 700; step++) {
        const t = tickAt(result, step);
        assert.deepEqual([t.mode, t.hidden, t.inert], ['arriving', true, true], `it waits hidden at step ${step}`);
      }
      assert.ok(result.ticks.every((t) => !t.shot || !within(t.step, 301, 700)), 'no plasma at a dead chicken');
      const back = tickAt(result, 701);
      assert.deepEqual([back.mode, back.hidden, back.x, back.y], ['awake', false, colX(22), FLOOR], 'it arrives as soon as she is back');
      assert.ok(shotsOf(result, 'plasma').some((t) => t.step > 701), 'and fires at her');
    },
  };
}

function alienFarSideScenario() {
  const level = arena({ cols: 40, walls: [10] });
  const e = createEnemy(at('alien', 25));
  return {
    level,
    e,
    steps: 600,
    chicken: () => chickenAt(colX(12), FLOOR, { facing: 1 }),
    before: { 1: (a) => alienFollows(a) },
    check(result) {
      const { ticks } = result;
      assert.ok(tickAt(result, 1).pending.some((p) => p.type === 'alienState' && p.woke === true), 'it woke to follow');
      const arrived = ticks.find((t) => t.e.mode === 'awake');
      assert.ok(Math.abs(arrived.step - ALIEN.arriveDelay / STEP) <= 1, `arrived at step ${arrived.step}`);
      assert.deepEqual([arrived.e.x, arrived.e.y, arrived.e.dir, arrived.e.hidden], [colX(20), FLOOR, -1, false], 'on the far side, facing her');
      assert.ok(ticks.every((t) => t.e.x - t.e.w / 2 >= 11 * TILE), 'never outside her room');
      assert.ok(shotsOf(result, 'plasma').length > 0, 'it fires at her');
    },
  };
}

const SQUAD_ROOM = { cols: 40, walls: [30] };

function squadScenario() {
  const level = arena({ ...SQUAD_ROOM, pits: [8, 9] });
  const e = createEnemy(at('squad', 12));
  return {
    level,
    e,
    steps: 2500,
    chicken: (step) => chickenAt(colX(within(step, 901, 1500) ? 5 : 22)),
    before: { 1: (s) => emergeFrom(s, 1) },
    stomps: { 1600: 'hurt', 1601: 'bounce', 1800: 'hurt', 2000: 'hurt', 2200: 'hurt', 2400: 'defeated' },
    check(result) {
      const { ticks } = result;
      const landed = ticks.findIndex((t) => !t.e.emerging);
      assert.ok(landed > 0, 'it was in the air first');
      assert.ok(ticks.slice(0, landed).every((t) => t.e.inert && !t.shot), 'inert and silent until it landed');
      assert.ok(ticks.slice(landed).every((t) => !t.e.inert), 'solid after landing');
      const left = 10 * TILE + SQUAD.w / 2;
      const right = 30 * TILE - SQUAD.w / 2;
      assert.ok(ticks.slice(landed).every((t) => t.e.x >= left - 1e-6 && t.e.x <= right + 1e-6 && t.e.y <= FLOOR), 'it held its span');
      assert.ok(Math.abs(colX(22) - tickAt(result, 900).x - SQUAD.keepTiles * TILE) <= 1, 'it closed to keepTiles');
      assert.ok(Math.abs(tickAt(result, 1500).x - left) <= 1e-6, 'it waited at the span edge');
      const lasers = shotsOf(result, 'laser');
      assert.ok(lasers.length >= 6, `lasers: ${lasers.length}`);
      assert.ok(lasers.some((t) => within(t.step, 901, 1500)), 'a laser from the span edge');
      assert.ok(hopStarts(result).length > 0, 'it hopped');
      const events = ticks.flatMap((t) => t.e.pending);
      assert.deepEqual(events.map((p) => [p.type, p.state, p.lives]), [...[4, 3, 2, 1].map((n) => ['squadState', 'awake', n]), ['squadState', 'dead', 0]]);
      assert.equal(tickAt(result, 2400).alive, false);
    },
  };
}

function squadIdleScenario() {
  const level = arena(SQUAD_ROOM);
  const e = createEnemy(at('squad', 27));
  const chicken = (step) => {
    if (step <= 300) return null;
    if (step <= 600) return chickenAt(colX(24), FLOOR, { dead: true });
    return chickenAt(colX(32));
  };
  return {
    level,
    e,
    steps: 900,
    chicken,
    check(result) {
      assert.ok(result.ticks.every((t) => t.shot === null && t.live.length === 0), 'no laser');
      assert.ok(result.ticks.every((t) => t.e.x === colX(27) && t.e.y === FLOOR && !t.e.winding && t.e.jumpTimer === SQUAD.jumpEvery), 'it stands still and never hops');
    },
  };
}

const SCENARIOS = [
  patrols(
    'carrot patrols walls, a ledge and a one-way run',
    1200,
    () => ({ level: arena({ cols: 10, blocks: { 1: 1 }, pits: [5, 6, 7, 8, 9], oneway: [3] }), e: createEnemy(at('carrot', 4)) }),
    {
      stomps: { 1100: 'defeated' },
      minTurns: 4,
      check(result) {
        assert.ok(stepsWhere(result, (e) => e.x > 3 * TILE && e.x < 4 * TILE && e.onGround).length > 0, 'crossed the one-way tile');
        assert.ok(stepsWhere(result, (e) => e.hitWall !== 0).length > 0, 'met the wall');
        assert.equal(tickAt(result, 1100).alive, false);
      },
    },
  ),
  patrols('rat patrols', 600, () => ({ level: patrolArena(8, [1, 6]), e: createEnemy(at('rat', 4)) }), { minTurns: 2 }),
  patrols('guard rat keeps its mark', 600, () => ({ level: patrolArena(8, [1, 6]), e: createEnemy(at('rat', 4, { guard: true })) }), {
    minTurns: 2,
    check: (result) => assert.ok(result.ticks.every((t) => t.e.guard === true)),
  }),
  patrols('rabbit patrols', 600, () => ({ level: patrolArena(10, [1, 8]), e: createEnemy(at('rabbit', 5)) }), { minTurns: 2 }),
  patrols('zombie shrinks, runs, is defeated', 900, () => ({ level: patrolArena(15, [1, 13]), e: createEnemy(at('zombie', 7)) }), {
    stomps: { 300: 'shrunk', 700: 'defeated' },
    check(result) {
      assert.equal(tickAt(result, 299).size, 'big');
      assert.equal(tickAt(result, 300).size, 'small');
      assert.ok(turns(result) >= 1);
      assert.equal(tickAt(result, 700).alive, false);
    },
  }),
  patrols('zombie stomped twice while dizzy', 600, () => ({ level: patrolArena(15, [1, 13]), e: createEnemy(at('zombie', 7)) }), {
    stomps: { 300: 'shrunk', 310: 'defeated' },
    check(result) {
      assert.ok(tickAt(result, 309).dizzy > 0);
      assert.equal(tickAt(result, 310).alive, false);
    },
  }),
  hurtThenDefeated('star hurt then defeated', 'star'),
  hurtThenDefeated('deer hurt then defeated', 'deer'),
  hurtThenDefeated('dolphin walking hurt then defeated', 'dolphin'),
  patrols('star stomped twice while dizzy', 600, () => ({ level: patrolArena(15, [1, 13]), e: createEnemy(at('star', 7)) }), {
    stomps: { 300: 'hurt', 310: 'defeated' },
    check(result) {
      assert.ok(tickAt(result, 309).dizzy > 0);
      assert.equal(tickAt(result, 310).alive, false);
    },
  }),
  swimmer('dolphin swimming over a pit', 900, at('dolphin', 9, { swim: true }), { 300: 'hurt', 700: 'defeated' }),
  swimmer('fish swimming over a pit', 900, at('fish', 9, { swim: true })),
  patrols('fish walking', 900, () => ({ level: patrolArena(10, [1, 8]), e: createEnemy(at('fish', 5, { swim: false })) }), { minTurns: 2 }),
  {
    name: 'propeller flies and turns at a wall in its envelope',
    steps: 1200,
    make: () => ({
      level: arena({ cols: 21, blocks: { 8: 1 } }),
      e: createEnemy(at('propeller', 9)),
      steps: 1200,
      check(result) {
        assert.ok(turns(result) >= 2, `turned ${turns(result)} times`);
        assert.ok(result.ticks.every((t) => t.e.x >= 9 * TILE));
      },
    }),
  },
  {
    name: 'bee flies its range',
    steps: 1200,
    make: () => ({
      level: arena({ cols: 22 }),
      e: createEnemy(at('bee', 10, { y: FLOOR - TILE })),
      steps: 1200,
      check(result) {
        assert.ok(turns(result) >= 2, `turned ${turns(result)} times`);
      },
    }),
  },
  {
    name: 'bat swings',
    steps: 1200,
    make: () => ({
      level: arena({ cols: 20 }),
      e: createEnemy(at('bat', 10, { y: FLOOR - 2 * TILE })),
      steps: 1200,
      check(result) {
        const xs = result.ticks.map((t) => t.e.x);
        assert.ok(Math.max(...xs) - Math.min(...xs) > TILE, 'swung');
      },
    }),
  },
  { name: 'ghost creeps, freezes, goes home', steps: 700, make: ghostScenario },
  { name: 'skeleton throws, walks, is hurt and defeated', steps: 1600, make: skeletonScenario },
  {
    name: 'spider full state',
    steps: 1200,
    make: shooterScenario(() => ({ level: arena({ cols: 31, walls: [24] }), e: createEnemy(at('spider', 19)) }), () => () => chickenAt(colX(10)), { 400: 'hurt', 401: 'bounce', 1000: 'hurt' }, 5, 'fireball'),
  },
  {
    name: 'shark full state with an overhead window',
    steps: 1200,
    make: shooterScenario(
      () => ({ level: arena({ cols: 40 }), e: createEnemy(at('shark', 7)) }),
      (e) => (step) => (within(step, 401, 800) ? chickenAt(e.x + TILE / 2, FLOOR - 2 * TILE, { onGround: false }) : chickenAt(colX(13))),
      { 400: 'hurt', 401: 'bounce', 1000: 'hurt' },
      5,
      'shell',
      (result) => {
        assert.ok(result.ticks.some((t) => within(t.step, 401, 800) && t.e.overheadFor >= SHARK.overheadDelay), 'a chicken overhead for longer than the delay');
        assert.ok(shotsOf(result, 'shell').some((t) => within(t.step, 401, 800) && t.shot.vx === 0 && t.shot.vy < 0), 'a shell straight up at a chicken overhead');
      },
    ),
  },
  { name: 'snake walking full state', steps: 1200, make: () => snakeScenario(false) },
  { name: 'snake flying full state', steps: 1200, make: () => snakeScenario(true) },
  { name: 'monkey sleeps, wakes, chases and is stomped', steps: 1600, make: monkeyScenario },
  { name: 'monkey falls into a pit and arrives back', steps: 1000, make: monkeyPitScenario },
  { name: 'monkey waits hidden with nowhere to stand', steps: 400, make: monkeyBlockedScenario },
  { name: 'grandma throws sticks, fetches them, then throws balls', steps: 2400, make: grandmaScenario },
  { name: 'grandma gives up an unreachable stick', steps: 1500, make: grandmaGivesUpScenario },
  { name: 'grandma idles without a chicken in her room', steps: 900, make: grandmaIdleScenario },
  { name: 'skeleton loses the chicken mid wind-up', steps: 500, make: skeletonLosesChickenScenario },
  { name: 'grandma loses her foe mid wind-up', steps: 700, make: grandmaLosesFoeScenario },
  patrols('worm crawls, turns at a ledge and is stomped', 1800, () => ({ level: arena({ cols: 12, pits: [1, 2], walls: [10] }), e: createEnemy(at('worm', 6)) }), {
    stomps: { 1700: 'defeated' },
    minTurns: 3,
    check(result) {
      assert.deepEqual([result.created.w, result.created.h, result.created.speed], [WORM.w, WORM.h, WORM.speed]);
      assert.ok(result.ticks.every((t) => t.e.x >= 3 * TILE), 'never past the ledge');
      assert.ok(stepsWhere(result, (e) => e.x < 3 * TILE + TILE / 2).length > 0, 'reached the ledge');
      assert.ok(stepsWhere(result, (e) => e.hitWall !== 0).length > 0, 'met the wall');
      assert.equal(tickAt(result, 1699).alive, true);
      assert.equal(tickAt(result, 1700).alive, false);
    },
  }),
  microbeScenario('square', { 400: 'shrunk', 700: 'defeated' }),
  microbeScenario('tall', { 450: 'shrunk', 750: 'defeated' }),
  { name: 'red ball on the ground full state', steps: 1200, make: () => redBallScenario(false) },
  { name: 'red ball floating full state', steps: 1200, make: () => redBallScenario(true) },
  { name: 'alien sleeps, wakes, chases, fires and is stomped', steps: 2600, make: alienScenario },
  { name: 'alien falls into a pit and arrives back', steps: 1000, make: alienPitScenario },
  { name: 'alien with a dead chicken mid-chase', steps: 1000, make: alienDeadChickenScenario },
  { name: 'alien arrives on the far side at a room edge', steps: 600, make: alienFarSideScenario },
  { name: 'squad alien emerges, holds its span, fires and is defeated', steps: 2500, make: squadScenario },
  { name: 'squad alien idles without a chicken in its room', steps: 900, make: squadIdleScenario },
];

let golden = null;
const recorded = {};

function readGolden() {
  if (golden) return golden;
  try {
    golden = JSON.parse(readFileSync(GOLDEN_URL, 'utf8'));
  } catch (error) {
    throw new Error(`tests/golden/enemy-trace.json cannot be read (${error.message}); it is generated once from the unmodified src with UPDATE_TRACES=1`);
  }
  return golden;
}

function firstDifferingChunk(expected, actual) {
  const longest = Math.max(expected.length, actual.length);
  for (let i = 0; i < longest; i++) if (expected[i] !== actual[i]) return i;
  return -1;
}

test('scenario names are unique and map to unique dump file names', () => {
  const names = SCENARIOS.map((s) => s.name);
  assert.equal(new Set(names).size, names.length);
  assert.equal(new Set(names.map(fileSlug)).size, names.length);
});

test('the golden file holds exactly the scenarios this test runs', { skip: UPDATE }, () => {
  assert.deepEqual(Object.keys(readGolden()).sort(), SCENARIOS.map((s) => s.name).sort());
});

for (const scenario of SCENARIOS) {
  test(`${scenario.name} replays its golden trace`, () => {
    const expected = UPDATE ? null : readGolden()[scenario.name];
    if (!UPDATE) assert.ok(expected, `${scenario.name}: no golden entry; the golden file is generated once with UPDATE_TRACES=1`);
    const world = scenario.make();
    const result = run(world, expected?.fields ?? null);
    const fields = expected?.fields ?? result.fields;
    const lines = linesOf(result.ticks, fields);
    if (DUMP_DIR) {
      mkdirSync(DUMP_DIR, { recursive: true });
      writeFileSync(`${DUMP_DIR}/${fileSlug(scenario.name)}.log`, `${lines.join('\n')}\n`);
    }
    const actual = { fields, ticks: lines.length, chunks: digest(lines) };
    if (!UPDATE) {
      const index = firstDifferingChunk(expected.chunks, actual.chunks);
      if (index >= 0) {
        const last = Math.min(index * CHUNK + CHUNK, lines.length);
        assert.fail(`${scenario.name}: first differing chunk ${index} (ticks ${index * CHUNK + 1}–${last}); rerun with TRACE_DUMP=<dir> and diff against a dump made at the Task 1 commit`);
      }
      assert.equal(actual.ticks, expected.ticks);
    }
    for (const [step, result_] of Object.entries(world.stomps ?? {})) assert.equal(result.ticks[step - 1].stomp, result_, `the stomp at step ${step}`);
    world.check(result);
    if (UPDATE) recorded[scenario.name] = actual;
  });
}

after(() => {
  if (!UPDATE || Object.keys(recorded).length !== SCENARIOS.length) return;
  const body = SCENARIOS.map((s) => `  ${JSON.stringify(s.name)}: ${JSON.stringify(recorded[s.name])}`);
  mkdirSync(new URL('./golden/', import.meta.url), { recursive: true });
  writeFileSync(GOLDEN_URL, `{\n${body.join(',\n')}\n}\n`);
});
