import { TILE, STEP } from '../../config.js';
import { roomAt } from '../level.js';

export const lobState = (cfg) => () => ({ throwTimer: cfg.throwEvery, winding: false, room: null });

function inThrowRange(e, level, player, cfg) {
  return Boolean(player) && !player.dead && roomAt(level, player.x) === e.room && Math.abs(player.x - e.x) <= cfg.throwRange * TILE;
}

function boneToward(e, player, bone) {
  const x = e.x + e.dir * 12;
  const y = e.y - e.h - 6;
  const t = bone.flight;
  const vx = Math.max(-bone.maxSpeed, Math.min(bone.maxSpeed, (player.x - x) / t));
  const vy = (player.y - y - 0.5 * bone.gravity * t * t) / t;
  return { kind: 'bone', x, y, vx, vy };
}

export const lobsBones = (cfg, bone, move) => (e, dt, level, player) => {
  if (e.dizzy > 0 || !inThrowRange(e, level, player, cfg)) {
    e.winding = false;
    e.throwTimer = Math.max(e.throwTimer, cfg.throwWindup + STEP);
    move(e, dt, level, player);
    return null;
  }
  e.throwTimer -= dt;
  if (e.throwTimer > cfg.throwWindup) {
    move(e, dt, level, player);
    return null;
  }
  e.winding = true;
  e.vx = 0;
  e.dir = Math.sign(player.x - e.x) || e.dir;
  if (e.throwTimer > 0) return null;
  e.throwTimer = cfg.throwEvery;
  e.winding = false;
  return boneToward(e, player, bone);
};

export const resetLob = (cfg) => (e) => {
  e.throwTimer = cfg.throwEvery;
  e.winding = false;
};
