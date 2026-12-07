import { RULES, STEPS } from '../config.js';

export function createStep(spec) {
  return { id: spec.id, x: spec.x, y: spec.y, w: spec.w, homeY: spec.y, dx: 0, dy: 0, vy: 0, state: 'still', timer: 0 };
}

export function updateSteps(steps, dt, level) {
  for (const step of steps) {
    step.dy = 0;
    if (step.state === 'wobble') {
      step.timer -= dt;
      if (step.timer > 0) continue;
      step.state = 'falling';
    }
    if (step.state !== 'falling') continue;
    step.vy += STEPS.fallAccel * dt;
    step.dy = step.vy * dt;
    step.y += step.dy;
    if (step.y > level.height + RULES.fallLimit) step.state = 'gone';
  }
}

export function touchSteps(steps, p) {
  const step = steps.find((s) => s === p.ride && s.state === 'still');
  if (!step) return null;
  step.state = 'wobble';
  step.timer = STEPS.wobble;
  return step;
}

export function standingSteps(steps) {
  return steps.filter((step) => step.state !== 'gone');
}
