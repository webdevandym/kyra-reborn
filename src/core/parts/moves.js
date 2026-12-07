import { TILE, FLYER } from '../../config.js';
import { applyGravity, moveAndCollide } from '../physics.js';
import { tileAt, roomAt } from '../level.js';
import { baseEnemy } from './body.js';

const EPS = 0.001;

export function patrol(e, dt, level) {
  if (e.onGround) {
    const aheadCol = Math.floor((e.x + e.dir * (e.w / 2 + 2)) / TILE);
    const belowRow = Math.floor((e.y + 2) / TILE);
    if (tileAt(level, aheadCol, belowRow) === 'empty') e.dir = -e.dir;
  }
  e.vx = e.dir * e.speed;
  applyGravity(e, dt);
  moveAndCollide(e, dt, level);
  if (e.hitWall !== 0) e.dir = -e.hitWall;
  e.anim += dt * (e.speed / 20);
}

export function hop(e, dt, cfg) {
  e.jumpTimer -= dt;
  if (e.jumpTimer > 0 || !e.onGround) return;
  e.vy = -cfg.jump;
  e.jumpTimer = cfg.jumpEvery;
}

export const hopState = (cfg) => () => ({ jumpTimer: cfg.jumpEvery });

export const hops = (cfg) => (e, dt) => {
  if (e.inert || e.hidden || e.dizzy > 0) return;
  hop(e, dt, cfg);
};

export const withDizzy = (move) => (e, dt, level, player) => {
  e.dizzy = Math.max(0, e.dizzy - dt);
  return move(e, dt, level, player);
};

function flyerFeet(e) {
  return e.homeY + e.bob * Math.sin(e.phase) + e.h / 2;
}

export const flyer = (cfg) => (spec) => {
  const e = {
    ...baseEnemy(spec, cfg.w, cfg.h, cfg.speed),
    onGround: false,
    homeX: spec.x,
    homeY: spec.y - TILE / 2 - cfg.lift,
    range: cfg.range * TILE,
    bob: cfg.bob,
    bobSpeed: (Math.PI * 2) / cfg.bobPeriod,
    phase: Math.floor(spec.x / TILE) * FLYER.phasePerCol,
  };
  e.y = flyerFeet(e);
  e.prevBottom = e.y;
  return e;
};

function envelopeBlocked(e, level, col) {
  const rowTop = Math.floor((e.homeY - e.bob - e.h / 2) / TILE);
  const rowBottom = Math.floor((e.homeY + e.bob + e.h / 2 - EPS) / TILE);
  for (let row = rowTop; row <= rowBottom; row++) {
    if (tileAt(level, col, row) === 'solid') return true;
  }
  return false;
}

export function hover(e, dt, level) {
  e.phase += e.bobSpeed * dt;
  let x = e.x + e.dir * e.speed * dt;
  const col = e.dir > 0 ? Math.floor((x + e.w / 2 - EPS) / TILE) : Math.floor((x - e.w / 2) / TILE);
  if (envelopeBlocked(e, level, col)) {
    x = e.dir > 0 ? col * TILE - e.w / 2 : (col + 1) * TILE + e.w / 2;
    e.dir = -e.dir;
  } else if (Math.abs(x - e.homeX) >= e.range) {
    x = e.homeX + Math.sign(x - e.homeX) * e.range;
    e.dir = -e.dir;
  }
  e.x = x;
  e.vx = e.dir * e.speed;
  e.prevBottom = e.y;
  e.y = flyerFeet(e);
  e.anim += dt * (e.speed / 20);
}

export function bobIfFlying(e, dt) {
  if (!e.fly) return;
  e.phase += e.bobSpeed * dt;
  e.prevBottom = e.y;
  e.y = flyerFeet(e);
}

export function swimOrWalk(e, dt, level) {
  if (e.swim) hover(e, dt, level);
  else patrol(e, dt, level);
}

function placeSwoop(e, cfg) {
  const c = Math.cos(e.phase);
  e.x = e.homeX + cfg.range * TILE * Math.sin(e.phase);
  e.y = e.topFeet + cfg.dip * c * c;
  e.vx = cfg.range * TILE * ((2 * Math.PI) / cfg.period) * c;
  if (e.vx !== 0) e.dir = Math.sign(e.vx);
}

export const swooper = (cfg) => (spec) => {
  const e = {
    ...baseEnemy(spec, cfg.w, cfg.h, 0),
    onGround: false,
    homeX: spec.x,
    topFeet: spec.y - TILE / 2 + cfg.h / 2,
    phase: Math.floor(spec.x / TILE) * FLYER.phasePerCol,
  };
  placeSwoop(e, cfg);
  e.prevBottom = e.y;
  return e;
};

export const swoop = (cfg) => (e, dt) => {
  e.phase += (2 * Math.PI * dt) / cfg.period;
  e.prevBottom = e.y;
  placeSwoop(e, cfg);
  e.anim += dt * 6;
};

export const shyGhost = (cfg) => (spec) => {
  const homeY = spec.y - TILE / 2 + cfg.h / 2;
  return {
    ...baseEnemy(spec, cfg.w, cfg.h, cfg.speed),
    onGround: false,
    homeX: spec.x,
    homeY,
    y: homeY,
    prevBottom: homeY,
    shy: false,
    clock: 0,
    trail: [],
    room: null,
  };
};

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function moveToward(e, tx, ty, step) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= step) {
    e.x = tx;
    e.y = ty;
  } else {
    e.x += (dx / dist) * step;
    e.y += (dy / dist) * step;
  }
}

export const shyFloat = (cfg) => (e, dt, level, player) => {
  e.clock += dt;
  const x0 = e.x;
  const y0 = e.y;
  const active = Boolean(player) && !player.dead && roomAt(level, player.x) === e.room && Math.abs(player.x - e.x) <= cfg.sight * TILE;
  const lookedAt = active && player.facing === (Math.sign(e.x - player.x) || player.facing);
  e.shy = lookedAt;
  if (active && !lookedAt) moveToward(e, player.x, player.y - player.h / 2 + e.h / 2, e.speed * dt);
  else if (!active) moveToward(e, e.homeX, e.homeY, e.speed * dt);
  e.x = clamp(e.x, Math.max(e.homeX - cfg.leash * TILE, e.room.left + e.w / 2), Math.min(e.homeX + cfg.leash * TILE, e.room.right - e.w / 2));
  e.y = clamp(e.y, TILE + e.h, level.height - 2 * TILE);
  e.prevBottom = y0;
  if (e.x !== x0) e.dir = Math.sign(e.x - x0);
  if (e.x !== x0 || e.y !== y0) e.trail.push({ x: e.x, y: e.y, t: e.clock });
  while (e.trail.length && e.clock - e.trail[0].t > cfg.trail) e.trail.shift();
  e.anim += dt;
};
