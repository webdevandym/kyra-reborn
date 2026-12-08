import { TILE, VIEW_W, VIEW_W_MAX, VIEW_H, COLORS } from '../config.js';
import { tileAt } from '../core/level.js';
import { mulberry32, inkShape, inkEllipse, inkLine, inkPoly, rectPoints } from './ink.js';
import { dot, pen, circle, starPoints, quads } from './kit.js';
import { drawRocket } from './space-sprites.js';
import { hashString, visibleCols, eachRun } from './layout.js';
import { fillSolidTiles, inkTileEdges } from './tiles.js';

const GRID = { minor: COLORS.spaceGridMinor, major: COLORS.spaceGridMajor };
const WASH_BANDS = 18;
const RING_BACK = quads([-34, 0], [0, -16, 34, 0]);
const RING_FRONT = quads([-34, 0], [0, 16, 34, 0]);
const DOTS = { parallax: 0.05 };
const STARS = { parallax: 0.1 };
const PLANETS = { parallax: 0.25 };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (channels) => `#${channels.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;

const WASH = Array.from({ length: WASH_BANDS }, (_, i) => {
  const from = rgb(COLORS.spaceWashTop);
  const to = rgb(COLORS.spaceWash);
  return hex(from.map((v, c) => v + ((to[c] - v) * i) / (WASH_BANDS - 1)));
});

export function createSpaceTheme(ctx) {
  const doodleCache = new Map();

  function doodlesFor(level) {
    if (doodleCache.has(level.id)) return doodleCache.get(level.id);
    const rand = mulberry32(hashString(level.id) ^ 0x6a09e667);
    const stars = [];
    for (let x = 30; x < level.width * STARS.parallax + VIEW_W_MAX + 60; x += 60 + rand() * 90) {
      stars.push({ x, y: 24 + rand() * 300, r: 3 + rand() * 3.5, tw: rand() * Math.PI * 2, seed: Math.floor(rand() * 1e5) });
    }
    const dots = [];
    for (let x = 10; x < level.width * DOTS.parallax + VIEW_W_MAX; x += 26 + rand() * 50) {
      dots.push({ x, y: 8 + rand() * 380, r: 1.1 + rand() * 0.9 });
    }
    const planets = [];
    for (let x = 120, i = 0; x < level.width * PLANETS.parallax + VIEW_W_MAX; x += 380 + rand() * 320, i++) {
      planets.push({ x, y: 50 + rand() * 230, s: 0.7 + rand() * 0.5, tilt: (rand() - 0.5) * 0.5, ringed: i % 2 === 0, seed: Math.floor(rand() * 1e5) });
    }
    const doodles = { stars, dots, planets };
    doodleCache.set(level.id, doodles);
    return doodles;
  }

  function drawWash() {
    const band = VIEW_H / WASH_BANDS;
    WASH.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, i * band, VIEW_W, band + 1);
    });
  }

  function drawFarPlanet({ y, s, tilt, ringed, seed }, x) {
    const o = pen(s);
    const far = { stroke: COLORS.inkSoft };
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(s, s);
    if (ringed) {
      inkLine(ctx, RING_BACK, o(4.4, seed, far));
      circle(ctx, 0, 0, 18, o(2.4, seed + 1, { ...far, fill: COLORS.platform }));
      inkLine(ctx, [[-13, -6], [0, -1], [13, -6]], o(1.4, seed + 2, far));
      inkLine(ctx, [[-15, 5], [0, 10], [15, 5]], o(1.4, seed + 3, far));
      inkLine(ctx, RING_FRONT, o(4.4, seed + 4, far));
    } else {
      circle(ctx, 0, 0, 14, o(2.4, seed, { ...far, fill: COLORS.planetMint }));
      circle(ctx, -4, -3, 3.5, o(1.4, seed + 1, { ...far, fill: COLORS.planetMintShade }));
      circle(ctx, 5, 5, 2.5, o(1.4, seed + 2, { ...far, fill: COLORS.planetMintShade }));
    }
    ctx.restore();
  }

  function drawBackdrop(level, camX, time) {
    const { stars, dots, planets } = doodlesFor(level);
    ctx.globalAlpha = 0.9;
    for (const d of dots) {
      const x = d.x - camX * DOTS.parallax;
      if (x < -10 || x > VIEW_W + 10) continue;
      dot(ctx, x, d.y, d.r, COLORS.eyeWhite);
    }
    ctx.globalAlpha = 1;
    for (const s of stars) {
      const x = s.x - camX * STARS.parallax;
      if (x < -20 || x > VIEW_W + 20) continue;
      const r = s.r * (0.65 + 0.35 * Math.sin(time * 2.4 + s.tw));
      const points = starPoints(r * 2, 0.35, 4).map(([px, py]) => [x + px, s.y + py]);
      inkPoly(ctx, points, { fill: COLORS.spaceStar, stroke: COLORS.inkSoft, width: 1.4, seed: s.seed, jitter: 0.4 });
    }
    for (const planet of planets) {
      const x = planet.x - camX * PLANETS.parallax;
      if (x < -90 || x > VIEW_W + 90) continue;
      drawFarPlanet(planet, x);
    }
  }

  function drawCrater(c, r, rand) {
    const x = c * TILE + 14 + rand() * (TILE - 28);
    const y = r * TILE + 14 + rand() * (TILE - 28);
    inkEllipse(ctx, x, y, 6 + rand() * 4, 2.6 + rand() * 1.4, { fill: COLORS.slab, width: 1.6, seed: c * 31 + r, jitter: 0.3 });
  }

  function drawRockTop(x0, x1, top, seed) {
    const wave = (x) => top - 1.5 + Math.sin((x * Math.PI * 2) / 80) * 2.5;
    const edge = [];
    for (let x = x0; x < x1; x += 10) edge.push([x, wave(x)]);
    edge.push([x1, wave(x1)]);
    inkShape(ctx, [...edge, [x1, top + 4], [x0, top + 4]], { fill: COLORS.moonRock, stroke: null, seed, offset: 0, smooth: false, jitter: 0.4 });
    inkLine(ctx, [[x0, top], ...edge, [x1, top]], { width: 2.6, seed: seed + 1, jitter: 0.5 });
  }

  function drawSlab(x0, x1, top, seed) {
    inkShape(ctx, rectPoints(x0, top, x1 - x0, 16), { fill: COLORS.slab, width: 2.4, seed });
    for (let x = x0 + 12; x < x1 - 22; x += 34) inkLine(ctx, [[x, top + 9], [x + 14, top + 8]], { width: 1.4, seed: seed + x });
  }

  function drawTiles(level, camX) {
    const [c0, c1] = visibleCols(level, camX);
    const solid = (c, r) => tileAt(level, c, r) === 'solid';

    fillSolidTiles(ctx, level, c0, c1, COLORS.moonRock);

    for (let c = c0; c <= c1; c++) {
      for (let r = 0; r < level.rows; r++) {
        if (!solid(c, r)) continue;
        inkTileEdges(ctx, level, c, r);
        const rand = mulberry32(c * 137 + r * 11);
        if (rand() < 0.4) drawCrater(c, r, rand);
      }
    }

    for (let r = 0; r < level.rows; r++) {
      eachRun(c0, c1, (c) => solid(c, r) && !solid(c, r - 1), (start, end) => drawRockTop(start * TILE, end * TILE, r * TILE, start * 13 + r));
    }

    for (let r = 0; r < level.rows; r++) {
      eachRun(c0, c1, (c) => tileAt(level, c, r) === 'oneway', (start, end) => drawSlab(start * TILE + 2, end * TILE - 2, r * TILE, start * 29 + r));
    }
  }

  return {
    paper: COLORS.spaceWash,
    grid: GRID,
    drawWash,
    drawBackdrop,
    drawTiles,
    drawGoal: (goal, time, awake, locked = false) => drawRocket(ctx, goal, time, locked),
  };
}
