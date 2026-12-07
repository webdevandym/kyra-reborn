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
