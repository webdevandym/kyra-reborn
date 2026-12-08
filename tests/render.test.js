import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STEP, RULES, TILE, COLORS, LAUNCH } from '../src/config.js';
import levels from '../src/levels/index.js';
import { createGame } from '../src/core/game.js';
import { createWorld } from '../src/core/world.js';
import { createEnemy } from '../src/core/enemies.js';
import { createCamera, snapCamera } from '../src/core/camera.js';
import { parseLevel } from '../src/core/level.js';
import { createScene } from '../src/render/scene.js';
import { createMeadowTheme } from '../src/render/meadow.js';
import { createParticles } from '../src/render/particles.js';
import { drawChicken, drawCarrot, drawPropellerCarrot, drawZombie, drawBee, drawRedCrystal, drawGreenCrystal, drawSign, drawHeart } from '../src/render/sprites.js';
import { LANGS, loadLang } from '../src/i18n/index.js';
import { mapFromBottom, castleMap, recordingContext, spaceDef } from './helpers.js';
import { createSkyTheme } from '../src/render/sky.js';
import { drawStarEnemy, drawBat, drawRainCloud, drawMovingCloud, drawMoon } from '../src/render/sky-sprites.js';
import { createCastleTheme } from '../src/render/castle.js';
import { drawRat, drawGhost, drawSkeleton, drawSpider, drawFireball, drawBone, drawPortal, drawCheckpoint, drawShield, drawPrincess, drawDoor } from '../src/render/castle-sprites.js';
import { ROOM_PROPS, ROOM_TINTS } from '../src/render/castle-props.js';
import { createSeaTheme } from '../src/render/sea.js';
import { drawDolphin, drawFish, drawShark, drawShell, drawBubble, drawPlayerBubble, drawTealCrystal, drawPearl, drawCrab, drawSandStick, drawBubbleCage } from '../src/render/sea-sprites.js';
import { ROOM_KINDS } from '../src/core/level.js';
import { createForestTheme } from '../src/render/forest.js';
import { drawRabbit, drawDeer, drawSnake, drawMonkey, drawGrandma, drawHouse, drawCone, drawStick, drawBall, drawForestPortal, drawCage } from '../src/render/forest-sprites.js';
import { setBoilTime, inkEllipse, inkLine } from '../src/render/ink.js';
import { createSpaceTheme } from '../src/render/space.js';
import { drawWorm, drawMicrobe, drawRedBall, drawAlien, drawSquad, drawMeteor, drawPlasma, drawLaser, drawStep, drawPlanet, drawSaucer, drawRocket } from '../src/render/space-sprites.js';

before(async () => {
  for (const lang of LANGS) await loadLang(lang, { fetchJson: (url) => JSON.parse(readFileSync(url, 'utf8')) });
});

function mockContext() {
  const calls = new Map();
  const state = {};
  const special = {
    measureText: (text) => ({ width: String(text).length * 10 }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (prop in special) return special[prop];
      if (prop in target) return target[prop];
      return (...args) => {
        for (const arg of args) {
          if (typeof arg === 'number' && !Number.isFinite(arg)) throw new Error(`${String(prop)} called with ${arg}`);
        }
        calls.set(prop, (calls.get(prop) ?? 0) + 1);
      };
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
  return { ctx, calls };
}

const IDLE = { left: false, right: false, jumpHeld: false, jumpPressed: false };

test('every sprite draws without errors and with finite coordinates', () => {
  const { ctx, calls } = mockContext();
  drawChicken(ctx, { x: 100, y: 450, facing: -1, vx: 200, onGround: true }, 1.3);
  drawChicken(ctx, { x: 100, y: 300, facing: 1, vx: 0, onGround: false, celebrate: true }, 2.1);
  drawChicken(ctx, { x: 100, y: 450, squash: 0.1 }, 0.3);
  drawCarrot(ctx, { x: 200, y: 450, dir: 1, anim: 3 }, 0.5);
  drawZombie(ctx, { x: 300, y: 450, size: 'big', anim: 1, dizzy: 0, dir: -1 }, 0.7);
  drawZombie(ctx, { x: 300, y: 450, size: 'small', anim: 1, dizzy: 0.4, dir: 1 }, 0.7);
  drawPropellerCarrot(ctx, { x: 350, y: 440, dir: -1, anim: 2 }, 0.9);
  drawPropellerCarrot(ctx, { x: 350, y: 440, dir: 1, anim: 0 }, Math.PI / 50);
  drawBee(ctx, { x: 380, y: 400, dir: 1 }, 1.1);
  drawBee(ctx, { x: 380, y: 400, dir: -1 }, 0);
  drawRedCrystal(ctx, { x: 400, y: 300 }, 1);
  drawGreenCrystal(ctx, { x: 500, y: 450 }, 1);
  drawSign(ctx, { x: 600, y: 450 }, 'Два\nрядки');
  drawHeart(ctx, 30, 30, 13);
  assert.ok(calls.get('stroke') > 20);
  assert.ok(calls.get('fill') > 20);
});

test('the scene renders every game state of every level without errors', () => {
  const { ctx, calls } = mockContext();
  const game = createGame(levels);
  const camera = createCamera();
  const particles = createParticles();
  const scene = createScene(ctx);
  const frame = (time) => scene.render({ game, camera, particles, time, lang: 'uk', muted: true, debug: true });

  frame(0);
  game.confirm();
  frame(0.1);
  for (let i = 0; i < Math.ceil(RULES.introTime / STEP) + 1; i++) game.tick(STEP, IDLE);
  assert.equal(game.state, 'playing');
  particles.feathers(200, 400);
  particles.confetti();
  particles.text(200, 300, '+1');
  for (const index of game.levels.keys()) {
    game.levelIndex = index;
    game.world = createWorld(game.levels[index]);
    for (let col = 0; col < game.level.cols; col += 20) {
      game.world.player.x = col * TILE;
      snapCamera(camera, game.world.player, game.level);
      frame(col * 0.37);
      scene.render({ game, camera, particles, time: col, lang: 'en', muted: false });
    }
  }
  game.lives = 7;
  frame(3);
  assert.ok(calls.get('fillText') > 0);
});

test('the meadow theme paints white paper and draws its backdrop, tiles and the green crystal', () => {
  const { ctx, calls } = mockContext();
  const theme = createMeadowTheme(ctx);
  const level = parseLevel(levels[0]);
  assert.equal(theme.paper, COLORS.paper);
  theme.drawBackdrop(level, 0, 0.5);
  theme.drawTiles(level, 0);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, false);
  assert.ok(calls.get('stroke') > 10);
  assert.ok(calls.get('fill') > 10);
});

test('every sky sprite draws without errors and with finite coordinates', () => {
  const { ctx, calls } = mockContext();
  drawStarEnemy(ctx, { x: 100, y: 450, dir: 1, anim: 2, lives: 2, dizzy: 0 }, 0.4);
  drawStarEnemy(ctx, { x: 100, y: 450, dir: -1, anim: 1, lives: 1, dizzy: 0.3 }, 1.2);
  drawBat(ctx, { x: 200, y: 400, dir: -1 }, 0.7);
  drawBat(ctx, { x: 200, y: 400, dir: 1 }, 0);
  const cloud = { x: 300, y: 250, top: 270, bottom: 450 };
  drawRainCloud(ctx, cloud, { phase: 'dry', wet: null, time: 0.2 });
  drawRainCloud(ctx, cloud, { phase: 'warn', wet: null, time: 0.9 });
  drawRainCloud(ctx, cloud, { phase: 'rain', wet: { left: 255, right: 345, top: 270, bottom: 450 }, time: 1.1 });
  drawRainCloud(ctx, cloud, { phase: 'dry', wet: { left: 255, right: 345, top: 400, bottom: 450 }, time: 1.3 });
  drawMovingCloud(ctx, { x: 400, y: 450, w: 135, dx: 1.2 });
  drawMovingCloud(ctx, { x: 400, y: 450, w: 90, dx: -0.8 });
  drawMovingCloud(ctx, { x: 400, y: 450, w: 90, dx: 0 });
  drawMoon(ctx, { x: 500, y: 450 }, 0.3, false);
  drawMoon(ctx, { x: 500, y: 450 }, 2.3, true);
  assert.ok(calls.get('stroke') > 20);
  assert.ok(calls.get('fill') > 10);
});

test('the sky theme paints the evening wash and draws its backdrop, cloud tiles and the Moon', () => {
  const { ctx, calls } = mockContext();
  const theme = createSkyTheme(ctx);
  const level = parseLevel({ id: 'skytheme', theme: 'sky', map: mapFromBottom(['..=====...', 'C...##...G', '####..####']) });
  assert.equal(theme.paper, COLORS.skyWash);
  theme.drawBackdrop(level, 0, 0.5);
  theme.drawTiles(level, 0);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, false);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, true);
  assert.ok(calls.get('stroke') > 10);
  assert.ok(calls.get('fill') > 10);
});

test('the scene renders a sky level with moving clouds, rain, a star, a bat and the Moon', () => {
  const { ctx, calls } = mockContext();
  const def = {
    id: 'skytest',
    theme: 'sky',
    map: mapFromBottom([
      '..............R.....',
      '....................',
      '....................',
      '.........v..........',
      '....................',
      'C.......*..r.......G',
      '####=#######..~~..##',
    ]),
  };
  const game = createGame([def]);
  const camera = createCamera();
  const particles = createParticles();
  const scene = createScene(ctx);
  game.confirm();
  for (let i = 0; i < 720; i++) {
    game.tick(STEP, IDLE);
    if (i % 60 === 0) scene.render({ game, camera, particles, time: i * STEP, lang: 'pl', muted: false, debug: true });
  }
  game.world.player.won = true;
  scene.render({ game, camera, particles, time: 9, lang: 'en', muted: false });
  assert.ok(calls.get('stroke') > 50);
});

test('every castle sprite draws without errors and with finite coordinates', () => {
  const { ctx, calls } = mockContext();
  drawRat(ctx, { x: 100, y: 450, dir: 1, anim: 2 }, 0.4);
  drawRat(ctx, { x: 100, y: 450, dir: -1, anim: 0 }, 1.2);
  const trail = Array.from({ length: 12 }, (_, i) => ({ x: 200 + i * 2, y: 300 - i, t: i * 0.02 }));
  drawGhost(ctx, { x: 200, y: 300, h: 36, dir: -1, shy: false, trail }, 0.7);
  drawGhost(ctx, { x: 200, y: 300, h: 36, dir: 1, shy: true, trail: [] }, 0.1);
  drawSkeleton(ctx, { x: 300, y: 450, dir: 1, anim: 1, lives: 2, dizzy: 0 }, 0.3);
  drawSkeleton(ctx, { x: 300, y: 450, dir: -1, anim: 3, lives: 1, dizzy: 0.4 }, 1.9);
  drawSpider(ctx, { x: 400, y: 450, dir: -1, winding: false }, 0.5);
  drawSpider(ctx, { x: 400, y: 450, dir: 1, winding: true }, 0.8);
  drawFireball(ctx, { x: 450, y: 436, vx: -220 }, 0.2);
  drawFireball(ctx, { x: 450, y: 386, vx: 220 }, 0.9);
  const portal = { x: 500, y: 450, w: 50, h: 70 };
  drawPortal(ctx, portal, 0, 0.1);
  drawPortal(ctx, portal, 0.4, 0.3);
  drawPortal(ctx, portal, 3, 2.1);
  drawCheckpoint(ctx, { x: 600, y: 450 }, false, 0.2);
  drawCheckpoint(ctx, { x: 600, y: 450 }, true, 1.4);
  drawShield(ctx, { x: 650, y: 450, h: 40 }, 0.6);
  drawPrincess(ctx, { x: 700, y: 450 }, 0.3, false);
  drawPrincess(ctx, { x: 700, y: 450 }, 2.3, true);
  assert.ok(calls.get('stroke') > 40);
  assert.ok(calls.get('fill') > 20);
});

test('a closed portal draws nothing', () => {
  const { ctx, calls } = mockContext();
  drawPortal(ctx, { x: 500, y: 450, w: 50, h: 70 }, 0, 0.1);
  assert.equal(calls.size, 0);
});

test('the castle theme paints the parchment wash and draws its backdrop, stone tiles, shelves and the princess', () => {
  const { ctx, calls } = mockContext();
  const theme = createCastleTheme(ctx);
  const level = parseLevel({ id: 'castletheme', map: castleMap(['..====....', 'C...##...G', '##########'], [7]) });
  assert.equal(theme.paper, COLORS.castleWash);
  theme.drawBackdrop(level, 0, 0.5);
  theme.drawTiles(level, 0);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, false);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, true);
  assert.ok(calls.get('stroke') > 10);
  assert.ok(calls.get('fill') > 10);
});

test('the scene renders a castle level with the spider firing, the shield, a ghost trail, the open portal and the checkpoint', () => {
  const { ctx, calls } = mockContext();
  const def = { id: 'castletest', theme: 'castle', map: castleMap(['...g......................', 'C...m...s..S.O......#K...G', '##########################'], [20]) };
  const game = createGame([def]);
  const camera = createCamera();
  const particles = createParticles();
  const scene = createScene(ctx);
  game.confirm();
  let fireballs = 0;
  for (let i = 0; i < 720; i++) {
    game.tick(STEP, IDLE);
    game.world.player.invuln = 1;
    game.world.player.shield = true;
    fireballs = Math.max(fireballs, game.world.projectiles.length);
    if (i === 400) game.world.portal.open = true;
    if (i % 60 === 0) scene.render({ game, camera, particles, time: i * STEP, lang: 'pl', muted: false, debug: true });
  }
  assert.ok(fireballs > 0, 'the spider fired while the scene was drawn');
  game.world.checkpointReached = true;
  game.world.player.won = true;
  scene.render({ game, camera, particles, time: 9, lang: 'en', muted: false, debug: true });
  assert.ok(calls.get('stroke') > 50);
});

test('the new castle sprites draw with finite coordinates: door, bone, guard rat, throwing skeleton, hurt and dizzy spider', () => {
  const { ctx, calls } = mockContext();
  drawDoor(ctx, { x: 300, y: 450 }, 0.4);
  drawBone(ctx, { x: 200, y: 300, vx: 150 }, 0.3);
  drawBone(ctx, { x: 200, y: 300, vx: -150 }, 1.7);
  drawRat(ctx, { x: 100, y: 450, dir: -1, anim: 1, guard: true }, 0.2);
  drawSkeleton(ctx, { x: 300, y: 450, dir: 1, anim: 1, lives: 2, dizzy: 0, winding: true }, 0.3);
  drawSpider(ctx, { x: 400, y: 450, dir: -1, winding: false, lives: 3, dizzy: 0 }, 0.5);
  drawSpider(ctx, { x: 400, y: 450, dir: 1, winding: false, lives: 1, dizzy: 0.5 }, 0.9);
  assert.ok(calls.get('stroke') > 30);
  assert.ok(calls.get('fill') > 10);
});

test('every room kind has props and a tint, and every prop draws with finite coordinates', () => {
  assert.deepEqual(Object.keys(ROOM_PROPS).sort(), [...ROOM_KINDS].sort());
  assert.deepEqual(Object.keys(ROOM_TINTS).sort(), [...ROOM_KINDS].sort());
  const { ctx, calls } = mockContext();
  for (const kind of ROOM_KINDS) ROOM_PROPS[kind].forEach((draw, i) => draw(ctx, 200 + i * 40, 1.3 + i, 900 + i));
  assert.ok(calls.get('stroke') > 50);
});

test('the castle theme tints and decorates each room by its kind, and draws the throne behind the princess', () => {
  const { ctx, calls } = mockContext();
  const theme = createCastleTheme(ctx);
  const row = 'C' + '.'.repeat(24) + '#' + '.'.repeat(24) + 'G';
  const level = parseLevel({ id: 'kinds', map: castleMap([row, '#'.repeat(row.length)], [25]), rooms: ['dungeon', 'throne'] });
  assert.equal(theme.paperAt(level, 0), COLORS.dungeonWash);
  assert.equal(theme.paperAt(level, 26 * TILE), COLORS.throneWash);
  const plain = parseLevel({ id: 'plain', map: castleMap(['C....G', '######']) });
  assert.equal(theme.paperAt(plain, 0), COLORS.castleWash);
  theme.drawBackdrop(level, 0, 0.5);
  theme.drawBackdrop(level, 26 * TILE, 0.5);
  theme.drawBackdrop(plain, 0, 0.5);
  theme.drawGoal({ x: 45 * TILE, y: 11 * TILE }, 1, true);
  assert.ok(calls.get('stroke') > 20);
});

test('every sea sprite draws without errors and with finite coordinates', () => {
  const { ctx, calls } = mockContext();
  drawDolphin(ctx, { x: 100, y: 450, dir: 1, anim: 2, lives: 2, dizzy: 0 }, 0.4);
  drawDolphin(ctx, { x: 100, y: 300, dir: -1, anim: 0, lives: 1, dizzy: 0.4 }, 1.2);
  drawFish(ctx, { x: 200, y: 450, dir: -1, anim: 3 }, 0.5);
  drawFish(ctx, { x: 200, y: 300, dir: 1, anim: 0 }, 0.9);
  drawShark(ctx, { x: 400, y: 450, dir: -1, winding: false, lives: 3, dizzy: 0, w: 104 }, 0.5);
  drawShark(ctx, { x: 400, y: 450, dir: 1, winding: true, lives: 1, dizzy: 0.5, w: 104 }, 0.8);
  drawShell(ctx, { x: 450, y: 436, vx: -300, vy: 0 }, 0.2);
  drawShell(ctx, { x: 450, y: 386, vx: 0, vy: -300 }, 0.9);
  drawBubble(ctx, { x: 500, y: 300, size: 40, carry: null }, 0.3);
  drawBubble(ctx, { x: 500, y: 300, size: 40, carry: { id: '1,1' } }, 1.3);
  drawPlayerBubble(ctx, { x: 550, y: 400, h: 40 }, 0.6);
  drawTealCrystal(ctx, { x: 600, y: 380 }, 0.7);
  drawPearl(ctx, { x: 650, y: 450, open: false }, 0.4);
  drawPearl(ctx, { x: 650, y: 450, open: true }, 1.4);
  drawCrab(ctx, { x: 700, y: 450, dir: 1, anim: 2, cooldown: 0 }, 0.5);
  drawCrab(ctx, { x: 700, y: 450, dir: -1, anim: 0, cooldown: 0.8 }, 1.5);
  drawSandStick(ctx, { x: 750, y: 450, w: 135, dx: 1.2, dy: 0 });
  drawSandStick(ctx, { x: 750, y: 400, w: 90, dx: 0, dy: -1.1 });
  drawSandStick(ctx, { x: 750, y: 400, w: 90, dx: 0, dy: 0.9 });
  drawSandStick(ctx, { x: 750, y: 400, w: 90, dx: 0, dy: 0 });
  drawBubbleCage(ctx, { x: 800, y: 450 }, 0.7);
  assert.ok(calls.get('stroke') > 40);
  assert.ok(calls.get('fill') > 20);
});

test('the sea theme paints the water wash and draws its backdrop, sand tiles, reef ledges and the green crystal, caged until the sharks are gone', () => {
  const { ctx, calls } = mockContext();
  const theme = createSeaTheme(ctx);
  const level = parseLevel({ id: 'seatheme', theme: 'sea', map: mapFromBottom(['..=====...', 'C...##..HG', '####..####']) });
  assert.equal(theme.paper, COLORS.seaWash);
  theme.drawBackdrop(level, 0, 0.5);
  theme.drawBackdrop(level, 3 * TILE, 4.5);
  theme.drawTiles(level, 0);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, false, true);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, true, false);
  assert.ok(calls.get('stroke') > 10);
  assert.ok(calls.get('fill') > 10);
});

test('the scene renders a sea level with swimmers, a shark firing shells, bubbles, a pearl and crab, lifts and a shield', () => {
  const { ctx, calls } = mockContext();
  const def = {
    id: 'seatest',
    theme: 'sea',
    map: mapFromBottom([
      '....................',
      '.......o...r........',
      '..........d.........',
      '....................',
      'C..T..P.f.VV.H...G..',
      '####.....~~~########',
    ]),
  };
  const game = createGame([def]);
  const camera = createCamera();
  const particles = createParticles();
  const scene = createScene(ctx);
  game.confirm();
  let shells = 0;
  let crabs = 0;
  for (let i = 0; i < 1500; i++) {
    game.tick(STEP, IDLE);
    game.world.player.invuln = 1;
    game.world.player.shield = true;
    game.world.player.shieldAll = true;
    game.world.player.bubble = i % 400 < 100;
    if (i === 100) game.world.pearls[0].open = true;
    if (i === 120) game.world.player.x = game.world.pearls[0].x;
    shells = Math.max(shells, game.world.projectiles.length);
    crabs = Math.max(crabs, game.world.crabs.length);
    if (i % 60 === 0) scene.render({ game, camera, particles, time: i * STEP, lang: 'pl', muted: false, debug: true });
  }
  assert.ok(shells > 0, 'the shark fired while the scene was drawn');
  game.world.player.won = true;
  scene.render({ game, camera, particles, time: 9, lang: 'en', muted: false, debug: true });
  assert.ok(calls.get('stroke') > 50);
});

const FOREST_FEET = 'C...n......O' + '.' + '.K..M...n.O.' + '.' + '..w.....U..G';

function forestDef() {
  const upper = '....======' + '.'.repeat(FOREST_FEET.length - 10);
  const map = mapFromBottom([upper, FOREST_FEET, '#'.repeat(FOREST_FEET.length)]).map((line) => [...line].map((ch, col) => ([12, 25].includes(col) ? '#' : ch)).join(''));
  return { id: 'woodtest', theme: 'forest', map };
}

test('every forest sprite draws without errors and with finite coordinates', () => {
  const { ctx, calls } = mockContext();
  drawRabbit(ctx, { x: 100, y: 450, dir: 1, anim: 2 }, 0.4);
  drawRabbit(ctx, { x: 100, y: 450 }, 1.3);
  drawDeer(ctx, { x: 200, y: 450, dir: -1, anim: 1, lives: 1, dizzy: 0.4 }, 1.2);
  drawDeer(ctx, { x: 200, y: 450 }, 1.3);
  drawSnake(ctx, { x: 300, y: 450, dir: 1, anim: 1, fly: false, winding: true, dizzy: 0 }, 0.8);
  drawSnake(ctx, { x: 300, y: 350, dir: -1, anim: 1, fly: true, winding: false, dizzy: 0.4 }, 0.9);
  drawSnake(ctx, { x: 300, y: 450 }, 1.3);
  drawMonkey(ctx, { x: 400, y: 450, dir: -1, anim: 1, mode: 'asleep', hidden: false, lives: 5 }, 0.5);
  drawMonkey(ctx, { x: 400, y: 450, dir: 1, anim: 2, mode: 'awake', hidden: false, dizzy: 0.5, lives: 3 }, 0.6);
  drawMonkey(ctx, { x: 400, y: 450 }, 1.3);
  drawGrandma(ctx, { x: 500, y: 450, dir: -1, anim: 2, dizzy: 0, lives: 4, winding: true, phase: 'sticks' }, 0.5);
  drawGrandma(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0.5, lives: 2, winding: false, phase: 'balls' }, 1.1);
  drawGrandma(ctx, { x: 500, y: 450 }, 1.3);
  drawHouse(ctx, { x: 600, y: 450 }, 0.4);
  for (const [vx, vy] of [[260, 0], [184, 184], [0, 260], [-184, 184], [-260, 0], [-184, -184], [0, -260], [184, -184]]) {
    drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx, vy }, 0.3);
    drawStick(ctx, { kind: 'stick', x: 750, y: 300, vx, vy }, 0.3);
    drawBall(ctx, { kind: 'ball', x: 800, y: 300, vx, vy }, 0.3);
  }
  drawCone(ctx, { x: 700, y: 300 }, 1.3);
  drawStick(ctx, { x: 750, y: 300 }, 1.3);
  drawBall(ctx, { x: 800, y: 300 }, 1.3);
  drawForestPortal(ctx, { x: 500, y: 450, w: 50, h: 70 }, 0.5, 0.3);
  drawForestPortal(ctx, { x: 500, y: 450, w: 50, h: 70 }, 3, 2.1);
  drawForestPortal(ctx, { x: 500, y: 450 }, 1, 1.3);
  drawCage(ctx, { x: 900, y: 450 }, 0.7);
  assert.ok(calls.get('stroke') > 100);
  assert.ok(calls.get('fill') > 50);
});

test('a hidden or arriving monkey and a closed forest portal draw nothing', () => {
  const { ctx, calls } = mockContext();
  drawMonkey(ctx, { x: 400, y: 450, mode: 'awake', hidden: true, lives: 5 }, 0.6);
  drawMonkey(ctx, { x: 400, y: 450, mode: 'arriving', hidden: true, lives: 5 }, 0.6);
  drawForestPortal(ctx, { x: 500, y: 450, w: 50, h: 70 }, 0, 0.1);
  assert.equal(calls.size, 0);
});

test('the forest theme paints pale green paper and draws its backdrop, grass, logs and the green crystal, caged until the guards are gone', () => {
  const { ctx, calls } = mockContext();
  const theme = createForestTheme(ctx);
  const level = parseLevel(forestDef());
  assert.equal(theme.paper, COLORS.forestWash);
  theme.drawBackdrop(level, 0, 0.5);
  theme.drawBackdrop(level, 5 * TILE + 13, 4.5);
  theme.drawTiles(level, 0);
  theme.drawTiles(level, 7 * TILE + 13);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, false, true);
  theme.drawGoal({ x: 300, y: 450 }, 1.2, false, false);
  assert.ok(calls.get('stroke') > 50);
  assert.ok(calls.get('fill') > 50);
});

test('the forest theme draws a rock wall for a full-height solid column and dirt for the others', () => {
  const level = parseLevel(forestDef());
  const punched = { ...level, tiles: level.tiles.map((row, r) => (r === 1 ? row.map((tile, c) => (c === 12 ? 'empty' : tile)) : row)) };
  const log = (lv) => {
    const { ctx, log: calls } = recordingContext();
    createForestTheme(ctx).drawTiles(lv, 0);
    return calls;
  };
  const stone = `=fillStyle:${COLORS.stone}`;
  const dirtTile = `fillRect(${12 * TILE},${2 * TILE},${TILE + 0.5},${TILE + 0.5})`;
  const walled = log(level);
  const partial = log(punched);
  assert.ok(walled.includes(stone) && !partial.includes(stone), 'only the full-height column is drawn as rock');
  assert.ok(partial.includes(dirtTile) && !walled.includes(dirtTile), 'a partly solid column keeps its dirt tiles');
  assert.ok(walled.includes(`=fillStyle:${COLORS.dirt}`), 'the rest of the level is still dirt');
});

test('the scene renders a forest level without errors', () => {
  const { ctx, calls } = mockContext();
  const game = createGame([forestDef()]);
  const camera = createCamera();
  const particles = createParticles();
  const scene = createScene(ctx);
  game.confirm();
  let cones = 0;
  for (let i = 0; i < 900; i++) {
    game.tick(STEP, IDLE);
    game.world.player.invuln = 1;
    cones = Math.max(cones, game.world.projectiles.filter((f) => f.kind === 'cone').length);
    if (i === 200) game.world.portals.forEach((g, n) => Object.assign(g, { open: true, openedAt: game.world.time - 0.1 * n }));
    if (i === 500) game.world.checkpointReached = true;
    if (i % 60 === 0) scene.render({ game, camera, particles, time: i * STEP, lang: 'pl', muted: false, debug: true });
  }
  assert.ok(cones > 0, 'a snake threw a cone while the scene was drawn');
  assert.ok(game.world.house, 'the house stands while the scene is drawn');
  game.world.player.won = true;
  scene.render({ game, camera, particles, time: 9, lang: 'en', muted: false, debug: true });
  assert.ok(calls.get('stroke') > 50);
});

test('the scene draws a landed stick for a grandmother that is fetching one', () => {
  const drawCalls = (stickAt) => {
    const { ctx, calls } = mockContext();
    const game = createGame([forestDef()]);
    const camera = createCamera();
    camera.x = 1100;
    game.world.enemies.push({ kind: 'grandma', x: 1450, y: 495, w: 40, h: 78, dir: -1, anim: 1, dizzy: 0, lives: 4, winding: false, phase: 'sticks', hasStick: false, stickAt, alive: true });
    createScene(ctx).render({ game, camera, particles: createParticles(), time: 1.3, lang: 'en', muted: false });
    return [...calls.values()].reduce((sum, n) => sum + n, 0);
  };
  const bare = drawCalls(null);
  assert.ok(drawCalls({ x: 1380, y: 480 }) > bare);
});

const SPACE_SPRITES = {
  'worm walking': (ctx) => drawWorm(ctx, { x: 100, y: 450, dir: 1, anim: 2 }, 0.4),
  'worm minimal': (ctx) => drawWorm(ctx, { x: 100, y: 450 }, 1.3),
  'big square microbe': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'square', size: 'big', dir: -1, anim: 1, dizzy: 0 }, 0.5),
  'big tall microbe dizzy': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'tall', size: 'big', dir: 1, anim: 2, dizzy: 0.4 }, 0.5),
  'small square microbe': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'square', size: 'small', dir: -1, anim: 1, dizzy: 0 }, 0.5),
  'small tall microbe dizzy': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'tall', size: 'small', dir: 1, anim: 1, dizzy: 0.4 }, 0.5),
  'microbe minimal': (ctx) => drawMicrobe(ctx, { x: 200, y: 450 }, 1.3),
  'red ball on the ground': (ctx) => drawRedBall(ctx, { x: 300, y: 450, dir: -1, fly: false, winding: false, dizzy: 0 }, 0.5),
  'red ball floating and winding': (ctx) => drawRedBall(ctx, { x: 300, y: 350, dir: 1, fly: true, winding: true, dizzy: 0 }, 0.8),
  'red ball dizzy': (ctx) => drawRedBall(ctx, { x: 300, y: 450, dir: 1, fly: false, winding: false, dizzy: 0.4 }, 0.9),
  'red ball minimal': (ctx) => drawRedBall(ctx, { x: 300, y: 450 }, 1.3),
  'alien asleep': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'asleep', hidden: false, dir: -1, anim: 1, dizzy: 0, lives: 5 }, 0.5),
  'alien awake': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: false, dir: 1, anim: 2, dizzy: 0, lives: 4 }, 0.6),
  'alien winding': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: false, dir: -1, anim: 2, dizzy: 0, lives: 3, winding: true }, 0.6),
  'alien dizzy': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: false, dir: -1, anim: 1, dizzy: 0.5, lives: 2 }, 0.9),
  'alien minimal': (ctx) => drawAlien(ctx, { x: 400, y: 450 }, 1.3),
  'squad walking': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: -1, anim: 2, dizzy: 0, lives: 5, winding: false, emerging: false }, 0.5),
  'squad winding': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0, lives: 3, winding: true, emerging: false }, 0.8),
  'squad emerging': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0, lives: 5, winding: false, emerging: true }, 0.8),
  'squad dizzy': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: -1, anim: 1, dizzy: 0.5, lives: 1, winding: false, emerging: false }, 0.9),
  'squad minimal': (ctx) => drawSquad(ctx, { x: 500, y: 450 }, 1.3),
  'meteor': (ctx) => drawMeteor(ctx, { kind: 'meteor', x: 600, y: 300, vx: 170, vy: 170 }, 0.3),
  'meteor minimal': (ctx) => drawMeteor(ctx, { x: 600, y: 300 }, 1.3),
  'plasma': (ctx) => drawPlasma(ctx, { kind: 'plasma', x: 650, y: 300, vx: -230, vy: 0 }, 0.3),
  'plasma minimal': (ctx) => drawPlasma(ctx, { x: 650, y: 300 }, 1.3),
  'laser': (ctx) => drawLaser(ctx, { kind: 'laser', x: 700, y: 300, vx: 205, vy: -205 }, 0.3),
  'laser minimal': (ctx) => drawLaser(ctx, { x: 700, y: 300 }, 1.3),
  'step still': (ctx) => drawStep(ctx, { x: 750, y: 300, w: 90, state: 'still' }, 0.4),
  'step wobbling': (ctx) => drawStep(ctx, { x: 750, y: 300, w: 90, state: 'wobble' }, 0.4),
  'step falling': (ctx) => drawStep(ctx, { x: 750, y: 360, w: 135, state: 'falling' }, 0.4),
  'step minimal': (ctx) => drawStep(ctx, { x: 750, y: 300, w: 90 }, 1.3),
  'planet up': (ctx) => drawPlanet(ctx, { x: 850, bx: 850, by: 0, state: 'up' }, 0.4),
  'planet lowering': (ctx) => drawPlanet(ctx, { x: 850, bx: 850, by: 140, state: 'lowering' }, 0.4),
  'planet swinging': (ctx) => drawPlanet(ctx, { x: 850, bx: 905, by: 215, state: 'swinging' }, 0.4),
  'planet minimal': (ctx) => drawPlanet(ctx, { x: 850 }, 1.3),
  'saucer with two waiting': (ctx) => drawSaucer(ctx, { x: 950, y: 450, waiting: 2 }, 0.4),
  'saucer with none waiting': (ctx) => drawSaucer(ctx, { x: 950, y: 450, waiting: 0 }, 0.4),
  'saucer with more waiting than portholes': (ctx) => drawSaucer(ctx, { x: 950, y: 450, waiting: 6 }, 0.4),
  'saucer minimal': (ctx) => drawSaucer(ctx, { x: 950, y: 450 }, 1.3),
  'rocket locked': (ctx) => drawRocket(ctx, { x: 1050, y: 450 }, 0.4, true),
  'rocket open': (ctx) => drawRocket(ctx, { x: 1050, y: 450 }, 0.4, false),
  'rocket launching': (ctx) => drawRocket(ctx, { x: 1050, y: 450, launch: 1 }, 0.4, false),
  'rocket minimal': (ctx) => drawRocket(ctx, { x: 1050, y: 450 }, 1.3),
};

test('every space sprite draws without errors and with finite coordinates', () => {
  const total = mockContext();
  for (const [name, draw] of Object.entries(SPACE_SPRITES)) {
    const single = mockContext();
    draw(single.ctx);
    assert.ok(single.calls.get('stroke') > 0 && single.calls.get('fill') > 0, `${name} draws strokes and fills`);
    draw(total.ctx);
  }
  assert.ok(total.calls.get('stroke') > 400);
  assert.ok(total.calls.get('fill') > 200);
});

test('a hidden alien draws nothing', () => {
  const { ctx, calls } = mockContext();
  drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: true, lives: 5 }, 0.6);
  drawAlien(ctx, { x: 400, y: 450, mode: 'arriving', hidden: true, lives: 5 }, 0.6);
  assert.equal(calls.size, 0);
});

test('a rocket lifts by half the launch acceleration times the launch time squared, and not before it launches', () => {
  const translates = (goal) => {
    const { ctx, log } = recordingContext();
    drawRocket(ctx, goal, 0.7, false);
    return log.filter((line) => line.startsWith('translate(1050,'));
  };
  const rise = (launch) => 0.5 * LAUNCH.accel * launch ** 2;
  assert.ok(translates({ x: 1050, y: 450, launch: 1 }).includes(`translate(1050,${450 - rise(1)})`));
  assert.ok(translates({ x: 1050, y: 450, launch: 1.5 }).includes(`translate(1050,${450 - rise(1.5)})`));
  assert.ok(translates({ x: 1050, y: 450 }).includes('translate(1050,450)'));
  assert.ok(translates({ x: 1050, y: 450, launch: 0 }).includes('translate(1050,450)'));
});

test('a rocket at launch 0 is already launching, and one with no launch is not', () => {
  const log = (goal) => {
    const { ctx, log: lines } = recordingContext();
    drawRocket(ctx, goal, 0.7, false);
    return lines.join('\n');
  };
  const idle = log({ x: 1050, y: 450 });
  const lit = log({ x: 1050, y: 450, launch: 0 });
  assert.ok(lit.includes(`=fillStyle:${COLORS.carrot}`) && !idle.includes(`=fillStyle:${COLORS.carrot}`), 'only a launching rocket has a flame');
});

test('the rocket light follows the locked argument, not goal.locked', () => {
  const fillsOf = (locked) => {
    const { ctx, log } = recordingContext();
    drawRocket(ctx, { x: 1050, y: 450, locked: !locked }, 0.7, locked);
    return (color) => log.filter((line) => line === `=fillStyle:${color}`).length;
  };
  const locked = fillsOf(true);
  const open = fillsOf(false);
  assert.equal(locked(COLORS.goal), 0);
  assert.ok(open(COLORS.goal) > 0);
  assert.equal(locked(COLORS.comb), open(COLORS.comb) + 1, 'the red light is the only red fill that locking adds');
});

const SPACE_SCENE_KINDS = [
  { label: 'worm', enemy: { kind: 'worm', x: 300, y: 495 }, color: COLORS.worm },
  { label: 'tall microbe', enemy: { kind: 'microbe', x: 300, y: 495, shape: 'tall' }, color: COLORS.microbeTall },
  { label: 'red ball', enemy: { kind: 'redball', x: 300, y: 495, fly: true }, color: COLORS.heart },
  { label: 'alien', enemy: { kind: 'alien', x: 300, y: 495 }, color: COLORS.alien },
  { label: 'squad alien', enemy: { kind: 'squad', x: 300, y: 495 }, color: COLORS.squadHead },
  { label: 'meteor', shot: { kind: 'meteor', x: 300, y: 300, vx: 100, vy: 100, age: 0 }, color: COLORS.meteor },
  { label: 'plasma', shot: { kind: 'plasma', x: 300, y: 300, vx: 100, vy: 100, age: 0 }, color: COLORS.plasma },
  { label: 'laser', shot: { kind: 'laser', x: 300, y: 300, vx: 100, vy: 100, age: 0 }, color: COLORS.laser },
];

test('the scene draws every space enemy and shot through its drawer table', () => {
  const fillsOf = (color, { enemy, shot } = {}) => {
    const { ctx, log } = recordingContext();
    const game = createGame(levels);
    game.state = 'playing';
    if (enemy) game.world.enemies.push(createEnemy(enemy));
    if (shot) game.world.projectiles.push(shot);
    createScene(ctx).render({ game, camera: createCamera(), particles: createParticles(), time: 1.3, lang: 'en', muted: false });
    return log.filter((line) => line === `=fillStyle:${color}`).length;
  };
  for (const { label, color, ...extra } of SPACE_SCENE_KINDS) {
    assert.ok(fillsOf(color, extra) > fillsOf(color), `the scene paints ${label} in its own colour`);
  }
});

const SPACE_PLANETS = { 3: { 6: '@' }, 7: { 30: '@' } };
const spaceLevel = parseLevel(spaceDef({ marks: SPACE_PLANETS }));
const fillsOf = (log, color) => log.filter((line) => line === `=fillStyle:${color}`).length;

function renderSpace(mutate = () => {}, { debug = false, camX = 0 } = {}) {
  const { ctx, log } = recordingContext();
  const game = createGame([spaceDef({ marks: SPACE_PLANETS })]);
  game.state = 'playing';
  game.world.planets.forEach((planet) => Object.assign(planet, { state: 'swinging', bx: planet.x + 20, by: planet.length }));
  mutate(game.world);
  const camera = createCamera();
  camera.x = camX;
  createScene(ctx).render({ game, camera, particles: createParticles(), time: 1.3, lang: 'en', muted: false, debug });
  return log;
}

function filledPaths(log, color) {
  const paths = [];
  let points = [];
  log.forEach((line, i) => {
    const call = /^(\w+)\((.*)\)$/.exec(line);
    if (call?.[1] === 'beginPath') points = [];
    else if (call && ['moveTo', 'lineTo', 'quadraticCurveTo'].includes(call[1])) {
      const n = call[2].split(',').map(Number);
      points.push([n[n.length - 2], n[n.length - 1]]);
    } else if (line === `=fillStyle:${color}` && log[i + 1] === 'fill()') paths.push(points);
  });
  return paths;
}

const spread = (values) => Math.max(...values) - Math.min(...values);
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test('the space theme paints lilac paper with a darker wash at the top and a lilac grid', () => {
  const { ctx, log } = recordingContext();
  const theme = createSpaceTheme(ctx);
  assert.equal(theme.paper, '#EDE8FB');
  assert.deepEqual(theme.grid, { minor: '#D9D2F2', major: '#C6BCEA' });
  theme.drawWash();
  const bands = [];
  let style = null;
  for (const line of log) {
    if (line.startsWith('=fillStyle:')) style = line.slice('=fillStyle:'.length);
    const rect = /^fillRect\((.*)\)$/.exec(line);
    if (rect) bands.push({ style, rect: rect[1].split(',').map(Number) });
  }
  assert.ok(bands.length >= 8, 'the wash is a stack of bands');
  assert.equal(bands[0].style, '#C9BEEE');
  assert.equal(bands.at(-1).style, '#EDE8FB');
  assert.equal(bands[0].rect[1], 0);
  bands.slice(1).forEach(({ rect }, i) => assert.ok(rect[1] <= bands[i].rect[1] + bands[i].rect[3], 'bands leave no gap'));
  const last = bands.at(-1).rect;
  assert.ok(last[1] + last[3] >= 540);
  bands.slice(1).forEach(({ style: next }, i) => {
    const from = channels(bands[i].style);
    channels(next).forEach((value, c) => assert.ok(value >= from[c], 'each band is lighter than the one above'));
  });
});

test('the scene paints the wash before the grid and gives each theme its own grid colours', () => {
  const space = renderSpace();
  const meadow = (() => {
    const { ctx, log } = recordingContext();
    const game = createGame(levels);
    game.state = 'playing';
    createScene(ctx).render({ game, camera: createCamera(), particles: createParticles(), time: 1.3, lang: 'en', muted: false });
    return log;
  })();
  const at = (log, line) => log.indexOf(line);
  assert.ok(at(space, '=fillStyle:#EDE8FB') < at(space, '=fillStyle:#C9BEEE'));
  assert.ok(at(space, '=fillStyle:#C9BEEE') < at(space, '=strokeStyle:#D9D2F2'));
  assert.ok(at(space, '=strokeStyle:#D9D2F2') < at(space, '=strokeStyle:#C6BCEA'));
  assert.ok(!space.includes(`=strokeStyle:${COLORS.gridMinor}`) && !space.includes(`=strokeStyle:${COLORS.gridMajor}`));
  assert.ok(meadow.includes(`=strokeStyle:${COLORS.gridMinor}`) && meadow.includes(`=strokeStyle:${COLORS.gridMajor}`));
  assert.ok(!meadow.includes('=strokeStyle:#D9D2F2') && !meadow.includes('=fillStyle:#C9BEEE'));
});

test('the space backdrop doodles twinkling stars, white dots and far planets, and keeps one layout per level', () => {
  const { ctx, log } = recordingContext();
  const theme = createSpaceTheme(ctx);
  const draw = (level, camX, time) => {
    log.length = 0;
    setBoilTime(time);
    theme.drawBackdrop(level, camX, time);
    return [...log];
  };
  const seen = new Set();
  for (const camX of [0, 1200, 2400, 3600]) draw(spaceLevel, camX, 0.5).forEach((line) => seen.add(line));
  for (const color of ['#FFE58A', '#FFFFFF', '#F7C873', '#9FD3C7']) assert.ok(seen.has(`=fillStyle:${color}`), `the backdrop paints ${color}`);

  const first = draw(spaceLevel, 0, 0.5);
  assert.notDeepEqual(draw(spaceLevel, 0, 0.6), first, 'the stars twinkle with time');
  assert.deepEqual(draw({ ...spaceLevel, width: 90000 }, 0, 0.5), first, 'a level keeps its first layout');
  assert.notDeepEqual(draw({ ...spaceLevel, id: 'other' }, 0, 0.5), first, 'another level id has another layout');
  const fresh = recordingContext();
  setBoilTime(0.5);
  createSpaceTheme(fresh.ctx).drawBackdrop({ ...spaceLevel, width: 90000 }, 0, 0.5);
  assert.notDeepEqual(fresh.log, first, 'the layout does depend on the level, so the cache is what kept it');
});

test('space tiles are moon rock with a wavy top and craters, and one-way tiles are floating rock slabs', () => {
  const { ctx, log } = recordingContext();
  createSpaceTheme(ctx).drawTiles(spaceLevel, 0);
  assert.ok(fillsOf(log, '#D5CFE6') > 0);
  const top = 11 * TILE;
  const [ground] = filledPaths(log, '#D5CFE6').sort((a, b) => spread(b.map(([x]) => x)) - spread(a.map(([x]) => x)));
  const surface = ground.filter(([, y]) => y < top + 2).map(([, y]) => y);
  assert.ok(spread(surface) > 3, 'the surface of the rock waves');
  assert.ok(Math.min(...surface) >= top - 6);
  const rounds = filledPaths(log, '#BDB4D6');
  const slabs = rounds.filter((path) => spread(path.map(([x]) => x)) > 60);
  assert.equal(slabs.length, 1, 'the one slab at columns 20 and 21');
  assert.ok(spread(slabs[0].map(([x]) => x)) < 2 * TILE);
  assert.ok(rounds.length - slabs.length > 3, 'craters dot the rock');
});

test('the space goal is the rocket, locked or not, and lifting off', () => {
  const goal = { x: 1050, y: 450 };
  const through = (draw) => {
    const { ctx, log } = recordingContext();
    setBoilTime(1.3);
    draw(ctx);
    return log;
  };
  for (const [state, extra, locked] of [['locked', {}, true], ['free', {}, false], ['launching', { launch: 0.8 }, false]]) {
    const own = through((ctx) => createSpaceTheme(ctx).drawGoal({ ...goal, ...extra }, 0.4, false, locked));
    assert.deepEqual(own, through((ctx) => drawRocket(ctx, { ...goal, ...extra }, 0.4, locked)), `${state} rocket`);
    assert.ok(own.length > 50);
  }
  assert.notDeepEqual(
    through((ctx) => createSpaceTheme(ctx).drawGoal(goal, 0.4, false, true)),
    through((ctx) => createSpaceTheme(ctx).drawGoal(goal, 0.4, false, false)),
  );
});

test('the scene renders a space fixture level, with every savepoint flag, step, planet and the saucer', () => {
  const full = renderSpace();
  const flagless = renderSpace((w) => { w.savepoints = []; });
  assert.equal(fillsOf(full, COLORS.crown) - fillsOf(flagless, COLORS.crown), 2, 'one flag per savepoint');
  const raised = renderSpace((w) => { w.savepoints[0].reached = true; });
  assert.equal(fillsOf(raised, COLORS.banner) - fillsOf(full, COLORS.banner), 1, 'a reached savepoint flies its banner');
  assert.equal(fillsOf(full, COLORS.stoneShade) - fillsOf(raised, COLORS.stoneShade), 1, 'a waiting savepoint shows its grey flag');

  const stepless = renderSpace((w) => { w.steps = []; });
  assert.ok(full.length > stepless.length);
  assert.deepEqual(renderSpace((w) => { w.steps[1].state = 'gone'; }), renderSpace((w) => { w.steps.splice(1, 1); }), 'a gone step is not drawn');
  assert.ok(renderSpace((w) => { w.steps[1].state = 'wobble'; }).length >= full.length);

  const planetless = renderSpace((w) => { w.planets = []; });
  assert.ok(full.length > planetless.length);
  assert.deepEqual(renderSpace((w) => { w.planets.forEach((planet) => Object.assign(planet, { state: 'up', bx: planet.x, by: 0 })); }), planetless, 'a planet that is still up is not drawn');
  assert.ok(renderSpace((w) => { w.planets[0].state = 'lowering'; }).length > planetless.length, 'a lowering planet is drawn');

  const saucerless = renderSpace((w) => { w.saucer = null; });
  assert.equal(fillsOf(full, COLORS.saucer) - fillsOf(saucerless, COLORS.saucer), 1);
  assert.ok(renderSpace((w) => { w.saucer.waiting = 0; }).length !== full.length, 'the saucer shows how many aliens wait');
});

test('the chicken is not drawn while inRocket', () => {
  const aboard = (inRocket) => renderSpace((w) => Object.assign(w.player, { shield: true, bubble: true, bubbleTime: 10, inRocket }));
  const walking = aboard(undefined);
  const lifted = aboard(true);
  assert.ok(fillsOf(walking, COLORS.chicken) > fillsOf(lifted, COLORS.chicken), 'no chicken');
  assert.ok(fillsOf(walking, COLORS.shield) > 0 && fillsOf(lifted, COLORS.shield) === 0, 'no shield');
  assert.equal(fillsOf(walking, COLORS.bubble) - fillsOf(lifted, COLORS.bubble), 1, 'no bubble');
});

test('debug mode boxes the standing steps, the lowered planets and the saucer', () => {
  const boxes = (mutate) => renderSpace(mutate, { debug: true }).filter((line) => line.startsWith('strokeRect(')).length;
  const bare = boxes((w) => Object.assign(w, { steps: [], planets: [], saucer: null }));
  const all = boxes(() => {});
  assert.equal(all - bare, 2 + 2 + 1);
  assert.equal(boxes((w) => { w.steps[0].state = 'gone'; }), all - 1);
  assert.equal(boxes((w) => { w.planets[0].state = 'up'; }), all - 1);
  assert.equal(boxes((w) => { w.saucer = null; }), all - 1);
});

const bubbleLog = (extra, time = 0.15) => {
  const { ctx, log } = recordingContext();
  setBoilTime(time);
  drawPlayerBubble(ctx, { x: 550, y: 400, h: 40, ...extra }, time);
  return log;
};

const bubbleWidth = (log) => {
  const xs = [];
  for (const line of log.slice(0, log.indexOf('fill()'))) {
    const call = /^(?:moveTo|lineTo|quadraticCurveTo)\((.*)\)$/.exec(line);
    if (call) xs.push(call[1].split(',').map(Number).at(-2));
  }
  return spread(xs);
};

test('the timed bubble shrinks and blinks in its last seconds; the sea bubble looks as before', () => {
  const before = (ctx, player, time, seed = 921) => {
    const cx = player.x;
    const cy = player.y - player.h / 2 - 4;
    const wobble = Math.sin(time * 6) * 1.6;
    inkEllipse(ctx, cx, cy, 32 + wobble, 34 - wobble, { fill: COLORS.bubble, stroke: COLORS.bubbleInk, width: 2.2, seed });
    inkLine(ctx, [[cx - 20, cy - 12], [cx - 14, cy - 22], [cx - 5, cy - 27]], { stroke: COLORS.paper, width: 2.6, seed: seed + 1 });
  };
  for (const time of [0.05, 0.15, 0.6]) {
    const { ctx, log } = recordingContext();
    setBoilTime(time);
    before(ctx, { x: 550, y: 400, h: 40 }, time);
    for (const extra of [{}, { bubbleTime: undefined }, { bubbleTime: 0 }, { bubbleTime: 10 }, { bubbleTime: 20 }]) {
      assert.deepEqual(bubbleLog(extra, time), log, `a bubble with ${JSON.stringify(extra)} at ${time} looks like the sea bubble`);
    }
  }

  const full = bubbleWidth(bubbleLog({ bubbleTime: 10 }));
  for (const left of [2, 0.5, 0.05]) {
    const scale = 0.6 + (0.4 * left) / 4;
    assert.ok(Math.abs(bubbleWidth(bubbleLog({ bubbleTime: left })) / full - scale) < 0.05, `${left} s left scales the bubble to ${scale}`);
  }
  assert.ok(Math.abs(bubbleWidth(bubbleLog({ bubbleTime: 4 })) / full - 1) < 0.02);

  const shown = bubbleLog({ bubbleTime: 2 }, 0.15);
  const hidden = bubbleLog({ bubbleTime: 2 }, 0.05);
  assert.ok(!shown.some((line) => line.startsWith('=globalAlpha')), 'blink: on beat');
  assert.ok(hidden.includes('=globalAlpha:0.35') && hidden.at(-1) === '=globalAlpha:1', 'blink: off beat dims the bubble and restores the alpha');
  assert.ok(!bubbleLog({ bubbleTime: 10 }, 0.05).some((line) => line.startsWith('=globalAlpha')), 'no blink before the last seconds');
});
