import { TILE, STEP, CARROT, ZOMBIE, PROPELLER, BEE, RULES, STAR, BAT, RAT, SKELETON, GHOST, SPIDER, FIREBALL, BONE, DOLPHIN, FISH, SHARK, SHELL, RABBIT, DEER, SNAKE, CONE } from '../config.js';
import { roomAt } from './level.js';
import { shooterState, updateShooter, stompShooter } from './shooter.js';
import { aim8 } from './aim.js';
import { monkey } from './monkey.js';
import { grandma } from './grandma.js';
import { recipe, inRoom } from './recipe.js';
import { baseEnemy, walker } from './parts/body.js';
import { patrol, withDizzy, flyer, flyerFeet, hover, swimOrWalk, swooper, swoop, shyGhost, shyFloat } from './parts/moves.js';
import { defeat, oneHit, shrinkState, shrinks, twoLivesState, twoLives } from './parts/toughness.js';

function dizzyPatrol(e, dt, level) {
  e.dizzy = Math.max(0, e.dizzy - dt);
  patrol(e, dt, level);
}

const carrot = recipe({
  body: walker(CARROT),
  update: patrol,
  onStomp: oneHit,
});

const rat = recipe({
  body: walker(RAT),
  parts: [(e, spec) => ({ guard: Boolean(spec.guard) })],
  update: patrol,
  onStomp: oneHit,
});

const zombie = recipe({
  body: walker({ w: ZOMBIE.bigW, h: ZOMBIE.bigH, speed: ZOMBIE.bigSpeed }),
  parts: [shrinkState],
  update: withDizzy(patrol),
  onStomp: shrinks(ZOMBIE),
});

const star = recipe({
  body: walker(STAR),
  parts: [twoLivesState],
  update: withDizzy(patrol),
  onStomp: twoLives(STAR),
});

const rabbit = recipe({
  body: walker(RABBIT),
  update: patrol,
  onStomp: oneHit,
});

const deer = recipe({
  body: walker(DEER),
  parts: [twoLivesState],
  update: withDizzy(patrol),
  onStomp: twoLives(DEER),
});

function twoLife(cfg) {
  return {
    create: (spec) => ({ ...baseEnemy(spec, cfg.w, cfg.h, cfg.speed), lives: 2, dizzy: 0 }),
    update: dizzyPatrol,
    onStomp(e) {
      if (e.lives > 1) {
        e.lives -= 1;
        e.dizzy = cfg.dizzyTime;
        e.speed = cfg.hurtSpeed;
        return 'hurt';
      }
      return defeat(e);
    },
  };
}

const skeletonLives = twoLife(SKELETON);

function inThrowRange(e, level, player) {
  return Boolean(player) && !player.dead && roomAt(level, player.x) === e.room && Math.abs(player.x - e.x) <= SKELETON.throwRange * TILE;
}

function boneToward(e, player) {
  const x = e.x + e.dir * 12;
  const y = e.y - e.h - 6;
  const t = BONE.flight;
  const vx = Math.max(-BONE.maxSpeed, Math.min(BONE.maxSpeed, (player.x - x) / t));
  const vy = (player.y - y - 0.5 * BONE.gravity * t * t) / t;
  return { kind: 'bone', x, y, vx, vy };
}

const skeleton = {
  create: (spec) => ({ ...skeletonLives.create(spec), throwTimer: SKELETON.throwEvery, winding: false, room: null }),
  update(e, dt, level, player) {
    e.room ??= roomAt(level, e.x);
    if (e.dizzy > 0 || !inThrowRange(e, level, player)) {
      e.winding = false;
      e.throwTimer = Math.max(e.throwTimer, SKELETON.throwWindup + STEP);
      dizzyPatrol(e, dt, level);
      return null;
    }
    e.throwTimer -= dt;
    if (e.throwTimer > SKELETON.throwWindup) {
      dizzyPatrol(e, dt, level);
      return null;
    }
    e.winding = true;
    e.vx = 0;
    e.dir = Math.sign(player.x - e.x) || e.dir;
    if (e.throwTimer > 0) return null;
    e.throwTimer = SKELETON.throwEvery;
    e.winding = false;
    return boneToward(e, player);
  },
  onStomp(e) {
    const result = skeletonLives.onStomp(e);
    e.throwTimer = SKELETON.throwEvery;
    e.winding = false;
    return result;
  },
};

const propeller = recipe({
  body: flyer(PROPELLER),
  update: hover,
  onStomp: oneHit,
});

const bee = recipe({
  body: flyer(BEE),
  update: hover,
  onStomp: oneHit,
});

const bat = recipe({
  body: swooper(BAT),
  update: swoop(BAT),
  onStomp: oneHit,
});

const ghost = recipe({
  body: shyGhost(GHOST),
  update: inRoom(shyFloat(GHOST)),
  onStomp: oneHit,
});

function spiderShot(e) {
  return {
    kind: 'fireball',
    x: e.x + e.dir * (e.w / 2 + FIREBALL.size / 2),
    y: e.y - (e.volleyHigh ? FIREBALL.highY : FIREBALL.lowY),
    vx: e.dir * FIREBALL.speed,
  };
}

const SPIDER_RULES = {
  cfg: SPIDER,
  minVolley: 1,
  maxVolley: 3,
  inRange(e, level, player) {
    const reach = Math.abs(player.x - e.x);
    return !player.dead && roomAt(level, player.x) === e.room && reach >= SPIDER.minRange * TILE && reach <= SPIDER.maxRange * TILE;
  },
  shoot: spiderShot,
};

const spider = {
  create: (spec) => ({ ...baseEnemy(spec, SPIDER.w, SPIDER.h, 0), ...shooterState(SPIDER, SPIDER_RULES.minVolley), room: null }),
  update(e, dt, level, player) {
    e.room ??= roomAt(level, e.x);
    return updateShooter(e, dt, level, player, SPIDER_RULES);
  },
  onStomp: (e) => stompShooter(e, SPIDER, defeat),
};

const swimmer = (cfg) => {
  const swimming = flyer({ ...cfg, range: cfg.swimRange });
  const walking = walker(cfg);
  return (spec) => (spec.swim ? swimming(spec) : walking(spec));
};

const swimFlag = (e, spec) => ({ swim: Boolean(spec.swim) });

const dolphin = recipe({
  body: swimmer(DOLPHIN),
  parts: [twoLivesState, swimFlag],
  update: withDizzy(swimOrWalk),
  onStomp: twoLives(DOLPHIN),
});

const fish = recipe({
  body: swimmer(FISH),
  parts: [swimFlag],
  update: swimOrWalk,
  onStomp: oneHit,
});

const sharkOverhead = (e, player) => Math.abs(player.x - e.x) <= SHARK.overhead * TILE && player.y < e.y - e.h;

function sharkShot(e, player) {
  if (sharkOverhead(e, player)) return { kind: 'shell', x: e.x, y: e.y - e.h - SHELL.size / 2, vx: 0, vy: -SHELL.speed };
  return {
    kind: 'shell',
    x: e.x + e.dir * (e.w / 2 + SHELL.size / 2),
    y: e.y - (e.volleyHigh ? SHELL.highY : SHELL.lowY),
    vx: e.dir * SHELL.speed,
    vy: 0,
  };
}

const SHARK_RULES = {
  cfg: SHARK,
  minVolley: 2,
  maxVolley: 4,
  inRange: (e, level, player) => !player.dead && Math.abs(player.x - e.x) <= SHARK.maxRange * TILE,
  overhead: (e, level, player) => sharkOverhead(e, player),
  shoot: sharkShot,
};

const shark = {
  create: (spec) => ({ ...baseEnemy(spec, SHARK.w, SHARK.h, 0), ...shooterState(SHARK, SHARK_RULES.minVolley) }),
  update: (e, dt, level, player) => updateShooter(e, dt, level, player, SHARK_RULES),
  onStomp: (e) => stompShooter(e, SHARK, defeat),
};

const SNAKE_REACH_ROWS = 8;

function snakeShot(e, player) {
  const centreY = e.y - e.h / 2;
  const { dx, dy } = aim8(e.x, centreY, player.x, player.y - player.h / 2);
  const reach = Math.max(e.w, e.h) / 2 + CONE.size / 2;
  return { kind: 'cone', x: e.x + dx * reach, y: centreY + dy * reach, vx: dx * CONE.speed, vy: dy * CONE.speed };
}

const SNAKE_RULES = {
  cfg: SNAKE,
  minVolley: 1,
  maxVolley: 3,
  inRange(e, level, player) {
    const rows = Math.abs(player.y - player.h / 2 - (e.y - e.h / 2)) / TILE;
    return !player.dead && roomAt(level, player.x) === e.room && Math.abs(player.x - e.x) <= SNAKE.maxRange * TILE && rows <= SNAKE_REACH_ROWS;
  },
  overhead: (e, level, player) => player.y < e.y - e.h && Math.abs(player.x - e.x) <= SNAKE.overhead * TILE,
  shoot: snakeShot,
};

const hoveringSnake = flyer({ ...SNAKE, speed: 0, range: 0 });

const snake = {
  create: (spec) => ({
    ...(spec.fly ? hoveringSnake(spec) : baseEnemy(spec, SNAKE.w, SNAKE.h, 0)),
    ...shooterState(SNAKE, SNAKE_RULES.minVolley),
    room: null,
    fly: Boolean(spec.fly),
  }),
  update(e, dt, level, player) {
    e.room ??= roomAt(level, e.x);
    if (e.fly) {
      e.phase += e.bobSpeed * dt;
      e.prevBottom = e.y;
      e.y = flyerFeet(e);
    }
    return updateShooter(e, dt, level, player, SNAKE_RULES);
  },
  onStomp: (e) => stompShooter(e, SNAKE, defeat),
};

export const ENEMY_KINDS = {
  dolphin,
  fish,
  shark,
  carrot,
  zombie,
  propeller,
  bee,
  star,
  bat,
  rat,
  skeleton,
  ghost,
  spider,
  rabbit,
  deer,
  snake,
  monkey,
  grandma,
};

export function createEnemy(spec) {
  const kind = ENEMY_KINDS[spec.kind];
  if (!kind) throw new Error(`unknown enemy kind '${spec.kind}'`);
  return kind.create(spec);
}

export function updateEnemy(e, dt, level, player = null) {
  const shot = ENEMY_KINDS[e.kind].update(e, dt, level, player) ?? null;
  if (e.y > level.height + RULES.fallLimit) e.alive = false;
  return shot;
}

export function stompEnemy(e) {
  return ENEMY_KINDS[e.kind].onStomp(e);
}
