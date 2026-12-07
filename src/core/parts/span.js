import { TILE } from '../../config.js';
import { applyGravity, moveAndCollide } from '../physics.js';
import { tileAt, roomAt } from '../level.js';
import { baseEnemy } from './body.js';

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export const fighter = (cfg) => (spec) => ({
  ...baseEnemy(spec, cfg.w, cfg.h, cfg.speed),
  jumpTimer: cfg.jumpEvery,
  room: null,
  span: null,
});

function standable(e, level, col, row) {
  if (tileAt(level, col, row) === 'empty') return false;
  for (let r = Math.floor((row * TILE - e.h) / TILE); r < row; r++) {
    if (tileAt(level, col, r) === 'solid') return false;
  }
  return true;
}

function groundSpan(e, level) {
  const row = Math.round(e.y / TILE);
  const col = Math.floor(e.x / TILE);
  if (!e.onGround || !standable(e, level, col, row)) return { left: e.x, right: e.x, y: e.y };
  let lo = col;
  while (standable(e, level, lo - 1, row)) lo -= 1;
  let hi = col;
  while (standable(e, level, hi + 1, row)) hi += 1;
  return {
    left: Math.max(lo * TILE, e.room.left) + e.w / 2,
    right: Math.min((hi + 1) * TILE, e.room.right) - e.w / 2,
    y: row * TILE,
  };
}

function runTo(e, dt, x, cfg, weapon) {
  e.vx = clamp((x - e.x) / dt, -cfg.runSpeed, cfg.runSpeed);
  if (!weapon.reachFor(e, x, dt)) e.dir = Math.sign(x - e.x);
}

function fight(e, dt, foe, level, cfg, weapon) {
  const dx = foe.x - e.x;
  e.dir = Math.sign(dx) || e.dir;
  weapon.windUp(e, dt);
  if (!e.winding && Math.abs(dx) > cfg.keepTiles * TILE) e.vx = Math.sign(dx) * cfg.speed;
  return weapon.fire(e, dt, foe, level);
}

function hop(e, dt, cfg) {
  e.jumpTimer -= dt;
  if (e.jumpTimer > 0 || !e.onGround) return;
  e.vy = -cfg.jump;
  e.jumpTimer = cfg.jumpEvery;
}

export const holdSpan = (cfg, weapon) => (e, dt, level, player) => {
  e.room ??= roomAt(level, e.x);
  if (e.onGround || !e.span) e.span = groundSpan(e, level);
  weapon.settle(e);
  e.dizzy = Math.max(0, e.dizzy - dt);
  e.vx = 0;
  const foe = player && !player.dead && roomAt(level, player.x) === e.room ? player : null;
  let shot = null;
  if (e.dizzy > 0 || !foe) {
    weapon.idle(e);
  } else {
    const target = weapon.fetchTo(e);
    if (target !== null) runTo(e, dt, clamp(target, e.span.left, e.span.right), cfg, weapon);
    else shot = fight(e, dt, foe, level, cfg, weapon);
    hop(e, dt, cfg);
  }
  // Clamping vx to the standing span, in the air too, is what keeps her from walking or jumping off an edge.
  e.vx = clamp(e.vx, Math.min(0, (e.span.left - e.x) / dt), Math.max(0, (e.span.right - e.x) / dt));
  applyGravity(e, dt);
  moveAndCollide(e, dt, level);
  e.anim += dt * (e.vx === 0 ? 1 : Math.abs(e.vx) / 20);
  return shot;
};
