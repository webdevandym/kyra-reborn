import { TILE } from '../../config.js';
import { applyGravity, moveAndCollide } from '../physics.js';
import { tileAt } from '../level.js';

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

export const withDizzy = (move) => (e, dt, level, player) => {
  e.dizzy = Math.max(0, e.dizzy - dt);
  return move(e, dt, level, player);
};
