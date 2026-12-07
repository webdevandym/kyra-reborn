import { roomAt } from './level.js';

export function recipe({ body, parts = [], update, onStomp }) {
  return {
    create(spec) {
      const e = body(spec);
      for (const part of parts) Object.assign(e, part(e, spec));
      return e;
    },
    update,
    onStomp,
  };
}

export const inRoom = (update) => (e, dt, level, player) => {
  e.room ??= roomAt(level, e.x);
  return update(e, dt, level, player);
};

export const chain = (...updates) => (e, dt, level, player) => {
  let result;
  for (const update of updates) result = update(e, dt, level, player);
  return result;
};
