export function defeat(e) {
  e.alive = false;
  return 'defeated';
}

export const oneHit = defeat;

export const shrinkState = () => ({ size: 'big', dizzy: 0 });

export const shrinks = (cfg) => (e) => {
  if (e.size === 'big') {
    e.size = 'small';
    e.w = cfg.smallW;
    e.h = cfg.smallH;
    e.speed = cfg.smallSpeed;
    e.dizzy = cfg.dizzyTime;
    return 'shrunk';
  }
  return defeat(e);
};

export const twoLivesState = () => ({ lives: 2, dizzy: 0 });

export const twoLives = (cfg, { onHit } = {}) => (e) => {
  let result;
  if (e.lives > 1) {
    e.lives -= 1;
    e.dizzy = cfg.dizzyTime;
    e.speed = cfg.hurtSpeed;
    result = 'hurt';
  } else {
    result = defeat(e);
  }
  onHit?.(e, result);
  return result;
};

export const livesState = (cfg) => () => ({ lives: cfg.lives, dizzy: 0 });

export const severalLives = (cfg, { onHit } = {}) => (e) => {
  if (e.dizzy > 0) return 'bounce';
  let result;
  e.lives -= 1;
  if (e.lives <= 0) {
    e.lives = 0;
    result = defeat(e);
  } else {
    e.dizzy = cfg.dizzyTime;
    result = 'hurt';
  }
  onHit?.(e, result);
  return result;
};
