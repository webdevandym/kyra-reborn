import { TILE, STEP, GRAVITY } from '../../config.js';
import { aimedShot } from './shots.js';

export const stickState = (cfg) => () => ({
  phase: 'sticks',
  sticksThrown: 0,
  hasStick: true,
  stickAt: null,
  patience: 0,
  throwTimer: cfg.throwEvery,
  winding: false,
});

export const resetThrow = (cfg) => (e) => {
  e.winding = false;
  e.throwTimer = cfg.throwEvery;
};

const fetching = (e) => e.phase === 'sticks' && !e.hasStick;

const longestFlight = (e, level, stick) => (e.room.right - e.room.left + level.height + 4 * TILE) / stick.speed;

export function sticksThenBalls(cfg, stick, ball) {
  const hopReach = cfg.jump ** 2 / (2 * GRAVITY);

  function regain(e) {
    e.hasStick = true;
    e.stickAt = null;
    e.throwTimer = cfg.throwEvery;
  }

  function withinReach(e, x) {
    const { stickAt, span } = e;
    const r = stick.size / 2;
    return Math.abs(stickAt.x - x) <= e.w / 2 + r && stickAt.y >= span.y - e.h - hopReach - r && stickAt.y <= span.y + r;
  }

  function throwAt(e, foe, level) {
    if (e.phase === 'balls') return aimedShot(e, foe, 'ball', ball);
    const shot = aimedShot(e, foe, 'stick', stick);
    e.sticksThrown += 1;
    e.hasStick = false;
    e.stickAt = null;
    e.patience = longestFlight(e, level, stick);
    if (e.sticksThrown >= cfg.sticks) e.phase = 'balls';
    return { ...shot, owner: e };
  }

  return {
    settle(e) {
      if (!fetching(e)) e.stickAt = null;
    },
    idle(e) {
      e.winding = false;
      e.throwTimer = Math.max(e.throwTimer, cfg.windup + STEP);
    },
    fetchTo: (e) => (fetching(e) && e.stickAt ? e.stickAt.x : null),
    reachFor(e, x, dt) {
      if (Math.abs(x - e.x) > cfg.arrive) return false;
      if (withinReach(e, x)) {
        regain(e);
      } else {
        e.patience = Math.min(e.patience, cfg.giveUp) - dt;
        if (e.patience <= 0) regain(e);
      }
      return true;
    },
    windUp(e, dt) {
      const armed = !fetching(e);
      if (armed) e.throwTimer -= dt;
      e.winding = armed && e.throwTimer <= cfg.windup;
    },
    fire(e, dt, foe, level) {
      if (fetching(e)) {
        e.patience -= dt;
        if (e.patience <= 0) regain(e);
        return null;
      }
      if (e.throwTimer > 0) return null;
      e.winding = false;
      e.throwTimer += cfg.throwEvery;
      return throwAt(e, foe, level);
    },
  };
}
