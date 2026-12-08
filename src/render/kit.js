import { COLORS, BOIL } from '../config.js';
import { inkEllipse, inkLine } from './ink.js';

export const INK_W = 2.6;

export function dot(ctx, x, y, r, color = COLORS.ink) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function flip(ctx, x, y, dir) {
  ctx.translate(x, y);
  ctx.scale(dir < 0 ? -1 : 1, 1);
}

export function starPoints(r, inner = 0.42, spikes = 4) {
  const points = [];
  for (let i = 0; i < spikes * 2; i++) {
    const rr = i % 2 === 0 ? r : r * inner;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    points.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return points;
}

export const pen = (k) => (width, seed, extra) => ({ width: width / k, jitter: BOIL.jitter / k, offset: 1.6 / k, seed, ...extra });

export function begin(ctx, x, y, dir, k) {
  ctx.save();
  flip(ctx, x, y, dir);
  ctx.scale(k, k);
  return pen(k);
}

export function tube(ctx, k, points, thickness, color, seed, edge = 2) {
  const jitter = BOIL.jitter / k;
  inkLine(ctx, points, { width: thickness + (2 * edge) / k, jitter, seed });
  inkLine(ctx, points, { stroke: color, width: thickness, jitter, seed: seed + 1 });
}

export function circle(ctx, cx, cy, r, options) {
  inkEllipse(ctx, cx, cy, r, r, options);
}

export function quads(start, ...segments) {
  const points = [start];
  let [px, py] = start;
  for (const [cx, cy, ex, ey] of segments) {
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      const m = 1 - t;
      points.push([m * m * px + 2 * m * t * cx + t * t * ex, m * m * py + 2 * m * t * cy + t * t * ey]);
    }
    px = ex;
    py = ey;
  }
  return points;
}
