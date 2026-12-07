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
