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
