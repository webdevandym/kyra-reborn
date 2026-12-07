import { COLORS, BOIL, TILE, ALIEN, SQUAD, PLANET, LAUNCH } from '../config.js';
import { inkShape, inkEllipse, inkLine, inkPoly, rectPoints } from './ink.js';
import { dot, flip } from './kit.js';
import { hearts, dizzyStars } from './status.js';

const pen = (k) => (width, seed, extra) => ({ width: width / k, jitter: BOIL.jitter / k, offset: 1.6 / k, seed, ...extra });

function begin(ctx, x, y, dir, k) {
  ctx.save();
  flip(ctx, x, y, dir);
  ctx.scale(k, k);
  return pen(k);
}

function tube(ctx, k, points, thickness, color, seed, edge = 2) {
  const jitter = BOIL.jitter / k;
  inkLine(ctx, points, { width: thickness + (2 * edge) / k, jitter, seed });
  inkLine(ctx, points, { stroke: color, width: thickness, jitter, seed: seed + 1 });
}

function circle(ctx, cx, cy, r, options) {
  inkEllipse(ctx, cx, cy, r, r, options);
}

function blob(ctx, x, y, w, h, options) {
  inkShape(ctx, rectPoints(x, y, w, h), options);
}

function quads(start, ...segments) {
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

function status(ctx, { x, y }, time, seed, { lives = 0, dizzy = 0, heartsY, starsY }) {
  ctx.save();
  ctx.translate(x, y);
  hearts(ctx, lives, heartsY, time, seed);
  if (dizzy > 0) dizzyStars(ctx, starsY, time, seed + 10);
  ctx.restore();
}

function sticks(ctx, o, list, seed, color = COLORS.ink) {
  list.forEach(([x1, y1, x2, y2], i) => inkLine(ctx, [[x1, y1], [x2, y2]], o(2, seed + i, { stroke: color })));
}

function antennae(ctx, o, list, { r, color, time, seed }) {
  sticks(ctx, o, list, seed);
  list.forEach(([x1, y1, x2, y2], i) => {
    const bob = Math.sin(time * 6 + i) * 1;
    circle(ctx, x2 + Math.sign(x2 - x1) * 2, y2 + Math.sign(y2 - y1) * 2 + bob, r, o(1.4, seed + 10 + i, { fill: color }));
  });
}

export function drawWorm(ctx, worm, time, seed = 1401) {
  const { x, y, dir = -1, anim = 0 } = worm;
  const k = 0.6;
  const o = begin(ctx, x, y, dir, k);
  const rise = (i) => Math.max(0, Math.sin(anim * 3 - i * 1.1)) * 5;
  [[-26, -9, 9, 0], [-13, -11, 10, 1], [1, -10, 10, 2], [14, -12, 10, 3]].forEach(([cx, cy, r, i]) => {
    ctx.save();
    ctx.translate(0, -rise(i));
    circle(ctx, cx, cy, r, o(2.4, seed + i, { fill: COLORS.worm }));
    inkLine(ctx, [[cx - 3, cy - 5], [cx, cy - 9], [cx + 3, cy - 5]], o(2, seed + 10 + i, { stroke: COLORS.wormMark }));
    ctx.restore();
  });
  ctx.translate(0, -rise(4));
  circle(ctx, 28, -14, 12, o(2.4, seed + 5, { fill: COLORS.worm }));
  circle(ctx, 29, -18, 3.4, o(1.4, seed + 6, { fill: COLORS.eyeWhite }));
  circle(ctx, 36, -17, 3, o(1.4, seed + 7, { fill: COLORS.eyeWhite }));
  dot(ctx, 30, -18, 1.4);
  dot(ctx, 37, -17, 1.3);
  inkLine(ctx, [[28, -9], [32.5, -6], [37, -9]], o(1.6, seed + 8));
  inkEllipse(ctx, 24, -10, 2.4, 2.4, o(1, seed + 9, { fill: COLORS.blush, stroke: null }));
  ctx.restore();
}

const MICROBE_LOOK = {
  square: { fill: COLORS.microbe, shade: COLORS.microbeShade, knob: COLORS.carrot },
  tall: { fill: COLORS.microbeTall, shade: COLORS.microbeTallShade, knob: COLORS.star },
};

const BIG_MICROBE = {
  square: { body: [-24, -50, 48, 47], foot: 10, footRx: 7, stalks: [[-12, -50, -12, -60], [12, -50, 12, -60], [-24, -34, -34, -34], [-24, -16, -34, -16], [24, -34, 34, -34], [24, -16, 34, -16]], starsY: -60 },
  tall: { body: [-18, -70, 36, 67], foot: 8, footRx: 6, stalks: [[-8, -70, -8, -80], [8, -70, 8, -80], [-18, -54, -28, -54], [-18, -26, -28, -26], [18, -54, 28, -54], [18, -26, 28, -26]], starsY: -78 },
};

function bigMicrobe(ctx, o, shape, look, { anim, time, seed }) {
  const { body, foot, footRx, stalks } = BIG_MICROBE[shape];
  const step = Math.sin(anim * 1.4) * 2;
  antennae(ctx, o, stalks, { r: 3.4, color: look.knob, time, seed });
  inkEllipse(ctx, -foot - step, -2, footRx, 3.5, o(2.4, seed + 20, { fill: look.shade }));
  inkEllipse(ctx, foot + step, -2, footRx, 3.5, o(2.4, seed + 21, { fill: look.shade }));
  blob(ctx, body[0], body[1], body[2], body[3], o(2.4, seed + 22, { fill: look.fill }));
  if (shape === 'square') {
    dot(ctx, -14, -12, 3, look.shade);
    dot(ctx, 15, -44, 2.4, look.shade);
    for (const side of [-1, 1]) {
      circle(ctx, side * 8, -33, 6, o(1.6, seed + 23 + side, { fill: COLORS.eyeWhite }));
      dot(ctx, side * 8 + 1, -32, 2.6, COLORS.ink);
    }
    inkLine(ctx, [[-10, -18], [-5, -14], [0, -18], [5, -14], [10, -18]], o(2, seed + 26, { smooth: false }));
    return;
  }
  dot(ctx, -8, -14, 3, look.shade);
  dot(ctx, 9, -30, 2.4, look.shade);
  circle(ctx, 0, -50, 9, o(1.8, seed + 23, { fill: COLORS.eyeWhite }));
  dot(ctx, 1, -49, 3.8, COLORS.ink);
  inkLine(ctx, [[-9, -30], [-6, -33], [-3, -30], [0, -27], [3, -30], [6, -33], [9, -30]], o(2, seed + 24));
}

function smallMicrobe(ctx, o, look, { time, seed }) {
  const slip = Math.sin(time * 20) * 2;
  sticks(ctx, o, [[-32, -14, -46 - slip, -14], [-30, -6, -48 + slip, -6], [-32, -22, -42 - slip, -22]], seed, COLORS.inkSoft);
  antennae(ctx, o, [[-7, -30, -7, -36], [7, -30, 7, -36], [-15, -20, -21, -20], [15, -20, 21, -20]], { r: 2.6, color: look.knob, time, seed: seed + 4 });
  blob(ctx, -15, -30, 30, 28, o(2.4, seed + 12, { fill: look.fill }));
  for (const side of [-1, 1]) {
    circle(ctx, side * 5, -19, 3.6, o(1.3, seed + 13 + side, { fill: COLORS.eyeWhite }));
    dot(ctx, side * 5 + 1, -18, 1.6, COLORS.ink);
  }
  inkLine(ctx, [[-5, -9], [-2, -7], [1, -9], [4, -7]], o(1.6, seed + 16, { smooth: false }));
}

export function drawMicrobe(ctx, microbe, time, seed = 1421) {
  const { x, y, shape = 'square', size = 'big', dir = -1, anim = 0, dizzy = 0 } = microbe;
  const look = MICROBE_LOOK[shape];
  const big = size !== 'small';
  const o = begin(ctx, x, y, dir, big ? 0.9 : 1);
  if (dizzy > 0) ctx.rotate(Math.sin(time * 10) * 0.08);
  if (big) bigMicrobe(ctx, o, shape, look, { anim, time, seed });
  else smallMicrobe(ctx, o, look, { time, seed });
  ctx.restore();
  status(ctx, microbe, time, seed + 40, { dizzy, starsY: big ? BIG_MICROBE[shape].starsY : -48 });
}

export function drawRedBall(ctx, ball, time, seed = 1441) {
  const { x, y, dir = -1, fly = false, winding = false, dizzy = 0 } = ball;
  const k = 0.9;
  const o = begin(ctx, x, y, dir, k);
  if (dizzy > 0) ctx.rotate(Math.sin(time * 10) * 0.08);
  if (fly) {
    for (const hx of [-14, 0, 14]) {
      const sway = Math.sin(time * 9 + hx) * 3;
      inkLine(ctx, [[hx, 2], [hx + sway, 10], [hx, 18]], o(2, seed + 1 + hx, { stroke: COLORS.inkSoft }));
    }
  }
  circle(ctx, 0, -28, 26, o(2.6, seed, { fill: COLORS.heart }));
  inkLine(ctx, [[-18, -44], [-5, -37]], o(3.2, seed + 2));
  inkLine(ctx, [[18, -44], [5, -37]], o(3.2, seed + 3));
  for (const side of [-1, 1]) {
    circle(ctx, side * 9, -33, 5, o(1.6, seed + 4 + side, { fill: COLORS.eyeWhite }));
    dot(ctx, side * 8 + 1, -32, 2.2, COLORS.ink);
  }
  if (winding) {
    inkPoly(ctx, quads([-17, -25], [0, -8, 17, -25], [12, -3, 0, -1], [-12, -3, -17, -25]), o(2, seed + 6, { fill: COLORS.zombieMouth }));
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 20));
    circle(ctx, 0, -10, 6, o(1.6, seed + 7, { fill: COLORS.carrot, stroke: COLORS.meteorPit }));
    ctx.globalAlpha = 1;
  } else {
    inkPoly(ctx, quads([-17, -22], [0, -14, 17, -22], [10, -12, 0, -11], [-10, -12, -17, -22]), o(2, seed + 6, { fill: COLORS.zombieMouth }));
    [[[-14, -20], [-11, -4], [-8, -18]], [[-5, -17], [-2, 0], [1, -17]], [[5, -18], [8, -3], [11, -19]]].forEach((tooth, i) => inkPoly(ctx, tooth, o(1.6, seed + 8 + i, { fill: COLORS.teeth })));
  }
  ctx.restore();
  status(ctx, ball, time, seed + 40, { dizzy, starsY: -62 });
}

function alienFigure(ctx, o, k, seed, { step, anim, time, winding }) {
  sticks(ctx, o, [[-7, -8, -7, -14], [7, -8, 7, -14]], seed, COLORS.ink);
  inkEllipse(ctx, -8 - step, -3, 7, 3.5, o(2.4, seed + 2, { fill: COLORS.alienShade }));
  inkEllipse(ctx, 8 + step, -3, 7, 3.5, o(2.4, seed + 3, { fill: COLORS.alienShade }));
  inkEllipse(ctx, 0, -26, 14, 15, o(2.4, seed + 4, { fill: COLORS.alien }));
  const lift = Math.sin(anim * 1.1) * 3;
  const reach = winding ? [[12, -30], [22, -50], [28, -64]] : [[12, -30], [24, -36], [30, -46 + lift]];
  tube(ctx, k, reach, 2.2, COLORS.alien, seed + 5, 2.4);
  tube(ctx, k, [[-12, -28], [-20, -22 - lift], [-22, -14]], 2.2, COLORS.alien, seed + 7, 2.4);
  sticks(ctx, o, [[-8, -70, -14, -84], [8, -70, 14, -84]], seed + 9);
  for (const side of [-1, 1]) circle(ctx, side * 14, -86, 4, o(1.4, seed + 11 + side, { fill: COLORS.star }));
  inkEllipse(ctx, 0, -56, 20, 16, o(2.4, seed + 13, { fill: COLORS.alien }));
  for (const side of [-1, 1]) {
    inkEllipse(ctx, side * 8, -58, 5, 7, o(1, seed + 14 + side, { fill: COLORS.ink, stroke: null }));
    dot(ctx, side * 8 + 1.5, -61, 1.8, COLORS.eyeWhite);
  }
  inkLine(ctx, [[-6, -47], [0, -43], [6, -47]], o(1.8, seed + 17));
  if (winding) {
    const [bx, by] = [30, -70];
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 20));
    circle(ctx, bx, by, 13, { fill: COLORS.plasmaGlow, stroke: null, seed: seed + 18 });
    circle(ctx, bx, by, 8, o(1.8, seed + 19, { fill: COLORS.plasma }));
    ctx.globalAlpha = 1;
  }
}

function sleepingAlien(ctx, { x, y }, time, seed) {
  const k = 0.8;
  const o = begin(ctx, x, y, 1, k);
  sticks(ctx, o, [[-24, -6, -30, 0], [24, -6, 30, 0], [0, -6, 0, 0]], seed);
  const dome = [];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    dome.push([Math.cos(a) * 22, -22 + Math.sin(a) * 22]);
  }
  inkShape(ctx, dome, o(2.2, seed + 3, { fill: COLORS.saucerGlass, smooth: false }));
  const breath = Math.sin(time * 2 + x * 0.02) * 1.2;
  ctx.save();
  ctx.translate(0, breath);
  circle(ctx, 0, -30, 11, o(2, seed + 4, { fill: COLORS.alien }));
  sticks(ctx, o, [[-6, -38, -10, -46], [6, -38, 10, -46]], seed + 5);
  for (const side of [-1, 1]) circle(ctx, side * 10, -47, 2.6, o(1.2, seed + 7 + side, { fill: COLORS.star }));
  inkLine(ctx, [[-6, -31], [-3.5, -29], [-1, -31]], o(1.6, seed + 9));
  inkLine(ctx, [[1, -31], [3.5, -29], [6, -31]], o(1.6, seed + 10));
  ctx.restore();
  inkEllipse(ctx, 0, -16, 38, 10, o(2.4, seed + 11, { fill: COLORS.saucer }));
  for (const [lx, ly] of [[-24, -15], [-8, -12], [8, -12], [24, -15]]) circle(ctx, lx, ly, 2.6, o(1.2, seed + 12 + lx, { fill: COLORS.star }));
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.6 + i / 3) % 1;
    const zx = 24 + p * 18;
    const zy = -58 - p * 30;
    const s = 5 + p * 5;
    ctx.globalAlpha = Math.min(1, (1 - p) * 1.6);
    inkLine(ctx, [[zx, zy], [zx + s, zy], [zx, zy + s], [zx + s, zy + s]], o(1.8, seed + 30 + i, { smooth: false }));
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawAlien(ctx, alien, time, seed = 1461) {
  const { x, y, dir = -1, anim = 0, mode = 'awake', hidden = false, dizzy = 0, lives = ALIEN.lives, winding = false } = alien;
  if (hidden) return;
  if (mode === 'asleep') {
    sleepingAlien(ctx, alien, time, seed);
    return;
  }
  const k = 0.62;
  const o = begin(ctx, x, y, dir, k);
  if (dizzy > 0) ctx.rotate(Math.sin(time * 10) * 0.06);
  ctx.translate(0, -Math.abs(Math.sin(anim * 1.2)) * 2);
  alienFigure(ctx, o, k, seed, { step: Math.sin(anim * 1.2) * 4, anim, time, winding });
  ctx.restore();
  status(ctx, alien, time, seed + 60, { lives, dizzy, heartsY: -70, starsY: -58 });
}

function squadFigure(ctx, o, seed, { step, winding, emerging, time }) {
  const tuck = emerging ? -5 : 0;
  inkEllipse(ctx, -8 - step, -3 + tuck, 8, 4, o(2.4, seed + 1, { fill: COLORS.spider }));
  inkEllipse(ctx, 8 + step, -3 + tuck, 8, 4, o(2.4, seed + 2, { fill: COLORS.spider }));
  sticks(ctx, o, [[-7, -6 + tuck, -7, -14], [7, -6 + tuck, 7, -14]], seed + 3);
  inkPoly(ctx, [...quads([-15, -40], [-17, -14, -12, -12]), ...quads([12, -12], [17, -14, 15, -40], [0, -46, -15, -40])], o(2.4, seed + 5, { fill: COLORS.portal }));
  inkLine(ctx, [[-9, -34], [9, -34]], o(2, seed + 6, { stroke: COLORS.portalLight }));
  if (!emerging) {
    inkPoly(ctx, [[12, -36], [36, -36], [36, -27], [12, -27]], o(2, seed + 7, { fill: COLORS.stone }));
    inkPoly(ctx, [[35, -34], [42, -34], [42, -29], [35, -29]], o(1.6, seed + 8, { fill: COLORS.laser }));
    inkPoly(ctx, [[15, -29], [21, -29], [21, -19], [15, -19]], o(1.8, seed + 9, { fill: COLORS.stone }));
  }
  inkEllipse(ctx, 0, -58, 16, 14, o(2.4, seed + 10, { fill: COLORS.squadHead }));
  circle(ctx, 0, -59, 8, o(1.8, seed + 11, { fill: COLORS.eyeWhite }));
  dot(ctx, 2, -58, 3.6, COLORS.ink);
  inkLine(ctx, [[-9, -71], [9, -66]], o(2.6, seed + 12));
  inkLine(ctx, [[-5, -49], [0, -52], [5, -49]], o(1.8, seed + 13));
  circle(ctx, 0, -60, 25, o(2, seed + 14, { fill: COLORS.squadVisor }));
  inkLine(ctx, [[-14, -74], [-8, -80], [0, -80]], o(2.4, seed + 15, { stroke: COLORS.eyeWhite }));
  inkLine(ctx, [[0, -85], [0, -93]], o(2, seed + 16));
  circle(ctx, 0, -95, 3.4, o(1.4, seed + 17, { fill: COLORS.laser }));
  if (winding) {
    ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 20));
    circle(ctx, 46, -31.5, 7, o(1.6, seed + 18, { fill: COLORS.laserCore, stroke: COLORS.laser }));
    ctx.globalAlpha = 1;
  }
}

export function drawSquad(ctx, squad, time, seed = 1481) {
  const { x, y, dir = -1, anim = 0, dizzy = 0, lives = SQUAD.lives, winding = false, emerging = false } = squad;
  const k = 0.6;
  const o = begin(ctx, x, y, dir, k);
  if (dizzy > 0) ctx.rotate(Math.sin(time * 10) * 0.06);
  if (emerging) ctx.rotate(0.3 + Math.sin(time * 14) * 0.08);
  else ctx.translate(0, -Math.abs(Math.sin(anim * 1.2)) * 2);
  squadFigure(ctx, o, seed, { step: emerging ? 0 : Math.sin(anim * 1.2) * 3, winding, emerging, time });
  ctx.restore();
  status(ctx, squad, time, seed + 60, { lives, dizzy, heartsY: -78, starsY: -64 });
}

export function drawMeteor(ctx, meteor, time, seed = 1501) {
  const { x, y, vx = -1, vy = 0 } = meteor;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(vy, vx));
  const flick = Math.sin(time * 30) * 3;
  inkLine(ctx, [[-6, -5], [-22 - flick, -13]], { stroke: COLORS.carrot, width: 3, seed });
  inkLine(ctx, [[-8, 1], [-30 + flick, 3]], { stroke: COLORS.carrot, width: 3, seed: seed + 1 });
  inkLine(ctx, [[-6, 6], [-22 - flick, 15]], { stroke: COLORS.carrot, width: 3, seed: seed + 2 });
  ctx.rotate(time * 3);
  inkShape(ctx, [[-9, -6], [-3, -11], [5, -9], [10, -2], [7, 7], [-2, 10], [-9, 5]], { fill: COLORS.meteor, width: 2.2, seed: seed + 3 });
  dot(ctx, -3, -2, 2.2, COLORS.meteorPit);
  dot(ctx, 4, 3, 1.6, COLORS.meteorPit);
  ctx.restore();
}

export function drawPlasma(ctx, plasma, time, seed = 1521) {
  const { x, y, vx = -1, vy = 0 } = plasma;
  const pulse = 1 + Math.sin(time * 14) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(vy, vx));
  inkPoly(ctx, [[-8, -7], [-30, 0], [-8, 7]], { fill: COLORS.plasmaGlow, stroke: null, seed });
  circle(ctx, 0, 0, 16 * pulse, { fill: COLORS.plasmaGlow, stroke: null, seed: seed + 1 });
  circle(ctx, 0, 0, 10 * pulse, { fill: COLORS.plasma, width: 2.2, seed: seed + 2 });
  dot(ctx, 0, 0, 4.5, COLORS.eyeWhite);
  ctx.restore();
}

export function drawLaser(ctx, laser, time, seed = 1541) {
  const { x, y, vx = -1, vy = 0 } = laser;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(vy, vx));
  blob(ctx, -16, -4, 32, 8, { fill: COLORS.laser, width: 2, seed });
  inkLine(ctx, [[-10, 0], [10 + Math.sin(time * 24) * 2, 0]], { stroke: COLORS.laserCore, width: 2.2, seed: seed + 1 });
  ctx.restore();
}

export function drawStep(ctx, step, time, seed = 1561) {
  const { x, y, w = 2 * TILE, state = 'still' } = step;
  ctx.save();
  if (state === 'wobble') ctx.translate(Math.sin(time * 70) * 2, Math.sin(time * 53) * 1.2);
  blob(ctx, x, y, w, 22, { fill: COLORS.slab, width: 2.4, seed });
  const crack = (u) => [[x + w * u, y], [x + w * u + 6, y + 10], [x + w * u + 1, y + 16], [x + w * u + 5, y + 22]];
  inkLine(ctx, crack(0.39), { width: 1.6, seed: seed + 1, smooth: false });
  inkLine(ctx, [[x + w * 0.72, y], [x + w * 0.72 - 4, y + 8], [x + w * 0.72 + 1, y + 13]], { width: 1.6, seed: seed + 2, smooth: false });
  inkLine(ctx, [[x + w * 0.08, y + 15], [x + w * 0.24, y + 15]], { width: 1.4, seed: seed + 3 });
  if (state === 'wobble') {
    inkLine(ctx, [[x - 8, y + 3], [x - 14, y + 11], [x - 8, y + 19]], { stroke: COLORS.inkSoft, width: 2, seed: seed + 4 });
    inkLine(ctx, [[x + w + 8, y + 3], [x + w + 14, y + 11], [x + w + 8, y + 19]], { stroke: COLORS.inkSoft, width: 2, seed: seed + 5 });
  }
  ctx.restore();
}

export function drawPlanet(ctx, planet, time, seed = 1581) {
  const { x, bx = x, by = 0 } = planet;
  inkLine(ctx, [[x, 0], [bx, by]], { width: 1.6, seed, jitter: 0.5 });
  const k = PLANET.radius / 18;
  const o = pen(k);
  const ring = (from) => Array.from({ length: 9 }, (_, i) => [Math.cos(from + (i / 8) * Math.PI) * 34, Math.sin(from + (i / 8) * Math.PI) * 8]);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-0.2 + Math.atan2(bx - x, by) * 0.5);
  ctx.scale(k, k);
  inkLine(ctx, ring(Math.PI), o(4.4, seed + 1));
  circle(ctx, 0, 0, 18, o(2.4, seed + 2, { fill: COLORS.platform }));
  inkLine(ctx, [[-13, -6], [0, -1], [13, -6]], o(1.4, seed + 3));
  inkLine(ctx, [[-15, 5], [0, 10], [15, 5]], o(1.4, seed + 4));
  inkLine(ctx, ring(0), o(4.4, seed + 5));
  ctx.restore();
}

function squadHead(ctx, cx, cy, seed) {
  circle(ctx, cx, cy, 7.5, { fill: COLORS.squadHead, width: 1.6, seed });
  circle(ctx, cx, cy - 1, 3.4, { fill: COLORS.eyeWhite, width: 1, seed: seed + 1 });
  dot(ctx, cx + 0.8, cy - 0.6, 1.6, COLORS.ink);
}

const PORTHOLES = [[-34, -58], [-11, -70], [12, -70], [35, -58]];

export function drawSaucer(ctx, saucer, time, seed = 1601) {
  const { x, y, waiting = SQUAD.count } = saucer;
  ctx.save();
  ctx.translate(x, y);
  for (const [x1, y1, x2, y2] of [[-52, -24, -66, 0], [52, -24, 66, 0], [0, -20, 0, 0]]) inkLine(ctx, [[x1, y1], [x2, y2]], { width: 2.4, seed: seed + x1 });
  const dome = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    dome.push([Math.cos(a) * 62, -42 + Math.sin(a) * 48]);
  }
  inkShape(ctx, dome, { fill: COLORS.saucerGlass, width: 2.4, seed: seed + 10, smooth: false });
  PORTHOLES.forEach(([px, py], i) => {
    const occupied = i < Math.min(waiting, PORTHOLES.length);
    circle(ctx, px, py, 11, { fill: occupied ? COLORS.windowGlass : COLORS.zombieMouth, width: 1.8, seed: seed + 11 + i });
    if (occupied) squadHead(ctx, px, py + Math.sin(time * 2.4 + i) * 1.2, seed + 20 + i * 3);
  });
  inkEllipse(ctx, 0, -34, 96, 18, { fill: COLORS.saucer, width: 2.6, seed: seed + 30 });
  for (const [lx, ly] of [[-66, -32], [-33, -26], [0, -24], [33, -26], [66, -32]]) circle(ctx, lx, ly, 3, { fill: COLORS.star, width: 1.2, seed: seed + 31 + lx });
  inkLine(ctx, [[-90, -22], [-120, 0]], { width: 5, seed: seed + 40 });
  ctx.restore();
}

function rocketBody(ctx, seed) {
  inkPoly(ctx, [[-28, -14], [-50, 0], [-50, -34], [-28, -62]], { fill: COLORS.comb, width: 2.4, seed });
  inkPoly(ctx, [[28, -14], [50, 0], [50, -34], [28, -62]], { fill: COLORS.comb, width: 2.4, seed: seed + 1 });
  inkPoly(ctx, [[-28, 0], ...quads([-28, -130], [-28, -170, 0, -200], [28, -170, 28, -130]), [28, 0]], { fill: COLORS.chicken, width: 2.6, seed: seed + 2 });
  inkPoly(ctx, quads([-22, -150], [-12, -182, 0, -200], [12, -182, 22, -150], [0, -158, -22, -150]), { fill: COLORS.comb, width: 2.4, seed: seed + 3 });
  inkLine(ctx, [[-28, -8], [28, -8]], { width: 2, seed: seed + 4 });
  circle(ctx, 0, -118, 15, { fill: COLORS.windowGlass, width: 2.6, seed: seed + 5 });
  circle(ctx, 0, -118, 19, { width: 1.6, seed: seed + 6 });
}

function kyraHead(ctx, seed) {
  circle(ctx, 0, -118, 8, { fill: COLORS.chicken, width: 1.8, seed });
  for (const [i, [cx, cy]] of [[-3, -128], [1, -130], [5, -128]].entries()) circle(ctx, cx, cy, 2.6, { fill: COLORS.comb, width: 1.2, seed: seed + 1 + i });
  inkPoly(ctx, [[7, -120], [13, -117.5], [7, -115]], { fill: COLORS.beak, width: 1.4, seed: seed + 4 });
  dot(ctx, 2, -120, 1.2, COLORS.ink);
}

function exhaust(ctx, launch, seed) {
  const grow = 1 + launch * 0.8;
  const fade = Math.max(0, 1 - (launch / LAUNCH.time) * 0.7);
  ctx.globalAlpha = fade;
  for (const [i, [px, py, r]] of [[-40, -6, 14], [-18, 2, 12], [20, 2, 12], [42, -6, 14]].entries()) {
    circle(ctx, px * (1 + launch * 0.6), py - launch * 10, r * grow, { fill: COLORS.cloud, width: 1.8, seed: seed + i });
  }
  ctx.globalAlpha = 1;
}

export function drawRocket(ctx, goal, time, locked, seed = 1621) {
  const { x, y, launch } = goal;
  const launching = typeof launch === 'number';
  if (launching) {
    ctx.save();
    ctx.translate(x, y);
    exhaust(ctx, launch, seed + 40);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, y - (launching ? 0.5 * LAUNCH.accel * launch * launch : 0));
  if (launching) {
    const length = 62 + Math.sin(time * 40) * 6;
    inkShape(ctx, [[-18, 0], [-10, length * 0.64], [0, length], [10, length * 0.64], [18, 0]], { fill: COLORS.carrot, width: 2.2, seed: seed + 50 });
    inkShape(ctx, [[-9, 0], [-4, length * 0.35], [0, length * 0.58], [4, length * 0.35], [9, 0]], { fill: COLORS.star, width: 1.6, seed: seed + 51 });
  }
  rocketBody(ctx, seed);
  if (locked) {
    blob(ctx, -13, -70, 26, 44, { fill: COLORS.rocketHatch, width: 2.2, seed: seed + 10 });
    dot(ctx, 0, -48, 2.4, COLORS.ink);
    circle(ctx, 0, -84, 5 + Math.sin(time * 6) * 0.6, { fill: COLORS.comb, width: 1.6, seed: seed + 11 });
  } else {
    if (launching) blob(ctx, -13, -70, 26, 44, { fill: COLORS.rocketHatch, width: 2.2, seed: seed + 10 });
    else {
      blob(ctx, -13, -70, 26, 44, { fill: COLORS.zombieMouth, width: 2.2, seed: seed + 10 });
      inkPoly(ctx, [[-13, -70], [-30, -64], [-30, -20], [-13, -26]], { fill: COLORS.rocketHatch, width: 2.2, seed: seed + 12 });
    }
    circle(ctx, 0, -84, 5, { fill: COLORS.goal, width: 1.6, seed: seed + 11 });
    for (const [i, [x1, y1, x2, y2]] of [[-16, -96, -24, -102], [16, -96, 24, -102], [0, -102, 0, -110]].entries()) inkLine(ctx, [[x1, y1], [x2, y2]], { stroke: COLORS.goal, width: 2, seed: seed + 13 + i });
  }
  if (launching) {
    kyraHead(ctx, seed + 20);
    const slide = ((time * 6) % 1) * 14;
    for (const [i, [lx, ly]] of [[-40, -160], [40, -160], [-50, -106], [50, -106]].entries()) inkLine(ctx, [[lx, ly + slide], [lx, ly + slide + 16]], { stroke: COLORS.inkSoft, width: 2, seed: seed + 30 + i });
  }
  ctx.restore();
}
