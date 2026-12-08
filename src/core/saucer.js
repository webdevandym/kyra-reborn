import { TILE, SQUAD } from '../config.js';
import { roomAt } from './level.js';
import { createEnemy } from './enemies.js';
import { emergeFrom } from './squad.js';

export const BOSSES = new Set(['alien', 'squad']);
const FULL = { beaten: 0, lives: SQUAD.lives };

export function createSaucer(spec, squad) {
  const { beaten, lives } = squad ?? FULL;
  return { x: spec.x, y: spec.y, waiting: SQUAD.count - beaten, nextLives: lives, timer: 0 };
}

function inReach(world, saucer) {
  const { player: p, level } = world;
  return !p.dead && roomAt(level, p.x) === roomAt(level, saucer.x) && Math.abs(p.x - saucer.x) <= SQUAD.releaseTiles * TILE;
}

export function stepSaucer(world, dt, events) {
  const saucer = world.saucer;
  if (!saucer) return;
  saucer.timer = Math.max(0, saucer.timer - dt);
  if (saucer.waiting <= 0 || saucer.timer > 0 || !inReach(world, saucer)) return;
  if (world.enemies.some((e) => e.alive && BOSSES.has(e.kind))) return;
  const e = createEnemy({ kind: 'squad', x: saucer.x, y: saucer.y });
  e.lives = saucer.nextLives;
  emergeFrom(e, Math.sign(saucer.x - world.player.x) || 1);
  saucer.waiting -= 1;
  saucer.nextLives = SQUAD.lives;
  world.enemies.push(e);
  events.push({ type: 'squadOut', x: saucer.x, y: saucer.y });
}

export function returnToSaucer(saucer, e) {
  saucer.waiting += 1;
  saucer.nextLives = e.lives;
}
