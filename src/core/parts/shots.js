import { aim8 } from '../aim.js';

export function aimedShot(e, target, kind, cfg) {
  const centreY = e.y - e.h / 2;
  const { dx, dy } = aim8(e.x, centreY, target.x, target.y - target.h / 2);
  const reach = Math.max(e.w, e.h) / 2 + cfg.size / 2;
  return { kind, x: e.x + dx * reach, y: centreY + dy * reach, vx: dx * cfg.speed, vy: dy * cfg.speed };
}

export function sidewaysShot(e, kind, cfg) {
  return {
    kind,
    x: e.x + e.dir * (e.w / 2 + cfg.size / 2),
    y: e.y - (e.volleyHigh ? cfg.highY : cfg.lowY),
    vx: e.dir * cfg.speed,
  };
}
