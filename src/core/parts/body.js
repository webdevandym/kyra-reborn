export function baseEnemy(spec, w, h, speed) {
  return {
    kind: spec.kind,
    x: spec.x,
    y: spec.y,
    w,
    h,
    vx: 0,
    vy: 0,
    speed,
    dir: -1,
    onGround: true,
    hitWall: 0,
    prevBottom: spec.y,
    alive: true,
    anim: 0,
  };
}

export const walker = (cfg) => (spec) => baseEnemy(spec, cfg.w, cfg.h, cfg.speed);

export const still = (cfg) => (spec) => baseEnemy(spec, cfg.w, cfg.h, 0);
