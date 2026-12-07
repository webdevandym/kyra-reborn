import { TILE, PLANET } from '../config.js';
import { bodyRect } from './rect.js';

export function createPlanet(spec) {
  return { id: spec.id, x: spec.x, length: spec.restY, rope: 0, state: 'up', t: 0, bx: spec.x, by: 0 };
}

export function updatePlanets(planets, dt, player) {
  for (const planet of planets) {
    if (planet.state === 'up' && Math.abs(player.x - planet.x) <= PLANET.triggerTiles * TILE) planet.state = 'lowering';
    if (planet.state === 'lowering') {
      planet.rope = Math.min(planet.length, planet.rope + (planet.length / PLANET.lowerTime) * dt);
      planet.by = planet.rope;
      if (planet.rope === planet.length) planet.state = 'swinging';
    } else if (planet.state === 'swinging') {
      planet.t += dt;
      const angle = PLANET.swingAngle * Math.sin((2 * Math.PI * planet.t) / PLANET.period);
      planet.bx = planet.x + planet.length * Math.sin(angle);
      planet.by = planet.length * Math.cos(angle);
    }
  }
}

function circleOverlaps(cx, cy, r, box) {
  const dx = cx - Math.max(box.left, Math.min(cx, box.right));
  const dy = cy - Math.max(box.top, Math.min(cy, box.bottom));
  return dx * dx + dy * dy < r * r;
}

export function planetHits(planets, p) {
  const box = bodyRect(p);
  return planets.some((planet) => planet.state !== 'up' && circleOverlaps(planet.bx, planet.by, PLANET.radius, box));
}
