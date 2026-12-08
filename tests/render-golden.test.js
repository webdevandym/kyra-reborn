import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { TILE, COLORS } from '../src/config.js';
import levels from '../src/levels/index.js';
import { createGame } from '../src/core/game.js';
import { createWorld } from '../src/core/world.js';
import { createCamera } from '../src/core/camera.js';
import { parseLevel } from '../src/core/level.js';
import { createScene } from '../src/render/scene.js';
import { createParticles } from '../src/render/particles.js';
import { setBoilTime } from '../src/render/ink.js';
import { createMeadowTheme } from '../src/render/meadow.js';
import { createSkyTheme } from '../src/render/sky.js';
import { createCastleTheme } from '../src/render/castle.js';
import { createSeaTheme } from '../src/render/sea.js';
import { createForestTheme } from '../src/render/forest.js';
import { createSpaceTheme } from '../src/render/space.js';
import {
  drawStar,
  drawChicken,
  drawCarrot,
  drawPropellerCarrot,
  drawBee,
  drawZombie,
  drawGem,
  drawRedCrystal,
  drawGreenCrystal,
  drawSign,
  drawHeart,
  drawGemIcon,
  drawMutedIcon,
} from '../src/render/sprites.js';
import { drawRat, drawGhost, drawSkeleton, drawSpider, drawFireball, drawPortal, drawCheckpoint, drawShield, drawPrincess, drawBone, drawDoor } from '../src/render/castle-sprites.js';
import {
  drawDolphin,
  drawFish,
  drawShark,
  drawShell,
  drawBubble,
  drawPlayerBubble,
  drawTealCrystal,
  drawPearl,
  drawCrab,
  drawSandStick,
  drawBubbleCage,
} from '../src/render/sea-sprites.js';
import { drawStarEnemy, drawBat, drawRainCloud, drawMovingCloud, drawMoon } from '../src/render/sky-sprites.js';
import { drawRabbit, drawDeer, drawSnake, drawMonkey, drawGrandma, drawHouse, drawCone, drawStick, drawBall, drawForestPortal, drawCage } from '../src/render/forest-sprites.js';
import { drawWorm, drawMicrobe, drawRedBall, drawAlien, drawSquad, drawMeteor, drawPlasma, drawLaser, drawStep, drawPlanet, drawSaucer, drawRocket } from '../src/render/space-sprites.js';
import { LANGS, loadLang } from '../src/i18n/index.js';
import { recordingContext } from './helpers.js';
import { mapFromBottom, spaceDef } from './helpers.js';

const GOLDEN_URL = new URL('./golden/render.json', import.meta.url);
const UPDATE = process.env.UPDATE_GOLDEN === '1';
const DUMP_DIR = process.env.GOLDEN_DUMP;
const CHUNK = 64;
const BOIL_TIME = 1.3;

function digest(log) {
  const chunks = [];
  for (let i = 0; i < log.length; i += CHUNK) chunks.push(createHash('sha1').update(log.slice(i, i + CHUNK).join('\n')).digest('hex'));
  return { count: log.length, chunks };
}

before(async () => {
  for (const lang of LANGS) await loadLang(lang, { fetchJson: (url) => JSON.parse(readFileSync(url, 'utf8')) });
});

const trail = Array.from({ length: 12 }, (_, i) => ({ x: 200 + i * 2, y: 300 - i, t: i * 0.02 }));
const portal = { x: 500, y: 450, w: 50, h: 70 };
const cloud = { x: 300, y: 250, top: 270, bottom: 450 };
const wetFull = { left: 255, right: 345, top: 270, bottom: 450 };
const wetShort = { left: 255, right: 345, top: 270, bottom: 380 };

const SPRITE_STATES = {
  drawStar: {
    'default colour and seed': (ctx) => drawStar(ctx, 100, 450, 14),
    'custom colour and seed': (ctx) => drawStar(ctx, 100, 450, 6, COLORS.paper, 7),
  },
  drawChicken: {
    'facing -1 running': (ctx) => drawChicken(ctx, { x: 100, y: 450, facing: -1, vx: 200, onGround: true }, 1.3),
    'facing 1 standing': (ctx) => drawChicken(ctx, { x: 100, y: 450, facing: 1, vx: 0, onGround: true }, 2.1),
    'airborne flapping': (ctx) => drawChicken(ctx, { x: 100, y: 300, facing: 1, vx: 0, onGround: false }, 0.7),
    'celebrating hop': (ctx) => drawChicken(ctx, { x: 100, y: 300, facing: 1, vx: 0, onGround: false, celebrate: true }, 2.1),
    'squashed landing': (ctx) => drawChicken(ctx, { x: 100, y: 450, squash: 0.1 }, 0.3),
    'blinking': (ctx) => drawChicken(ctx, { x: 100, y: 450 }, 3.25),
    'minimal': (ctx) => drawChicken(ctx, { x: 100, y: 450 }, 1.3),
  },
  drawCarrot: {
    'dir -1 stepping': (ctx) => drawCarrot(ctx, { x: 200, y: 450, dir: -1, anim: 3 }, 0.5),
    'dir 1 stepping': (ctx) => drawCarrot(ctx, { x: 200, y: 450, dir: 1, anim: 3 }, 0.5),
    'minimal': (ctx) => drawCarrot(ctx, { x: 200, y: 450 }, 1.3),
  },
  drawPropellerCarrot: {
    'dir -1 anim 2': (ctx) => drawPropellerCarrot(ctx, { x: 350, y: 440, dir: -1, anim: 2 }, 0.9),
    'dir 1 anim 0': (ctx) => drawPropellerCarrot(ctx, { x: 350, y: 440, dir: 1, anim: 0 }, Math.PI / 50),
    'minimal': (ctx) => drawPropellerCarrot(ctx, { x: 350, y: 440 }, 1.3),
  },
  drawBee: {
    'dir 1': (ctx) => drawBee(ctx, { x: 380, y: 400, dir: 1 }, 1.1),
    'dir -1': (ctx) => drawBee(ctx, { x: 380, y: 400, dir: -1 }, 0),
    'minimal': (ctx) => drawBee(ctx, { x: 380, y: 400 }, 1.3),
  },
  drawZombie: {
    'big dir -1': (ctx) => drawZombie(ctx, { x: 300, y: 450, size: 'big', anim: 1, dizzy: 0, dir: -1 }, 0.7),
    'big dir 1': (ctx) => drawZombie(ctx, { x: 300, y: 450, size: 'big', anim: 1, dizzy: 0, dir: 1 }, 0.7),
    'big dizzy': (ctx) => drawZombie(ctx, { x: 300, y: 450, size: 'big', anim: 1, dizzy: 0.4, dir: -1 }, 0.7),
    'small dir -1': (ctx) => drawZombie(ctx, { x: 300, y: 450, size: 'small', anim: 1, dizzy: 0, dir: -1 }, 0.7),
    'small dir 1 dizzy': (ctx) => drawZombie(ctx, { x: 300, y: 450, size: 'small', anim: 1, dizzy: 0.4, dir: 1 }, 0.7),
    'minimal': (ctx) => drawZombie(ctx, { x: 300, y: 450 }, 1.3),
  },
  drawGem: {
    'small red': (ctx) => drawGem(ctx, 1.05, COLORS.crystal, COLORS.crystalLight, 41),
    'large green': (ctx) => drawGem(ctx, 2.5, COLORS.goal, COLORS.goalLight, 51),
  },
  drawRedCrystal: {
    'bobbing at x 400': (ctx) => drawRedCrystal(ctx, { x: 400, y: 300 }, 1),
    'resting at x 0': (ctx) => drawRedCrystal(ctx, { x: 0, y: 300 }, 0),
  },
  drawGreenCrystal: {
    'time 1.3': (ctx) => drawGreenCrystal(ctx, { x: 500, y: 450 }, 1.3),
    'time 0': (ctx) => drawGreenCrystal(ctx, { x: 500, y: 450 }, 0),
  },
  drawSign: {
    'two lines': (ctx) => drawSign(ctx, { x: 600, y: 450 }, 'Two\nlines'),
    'one line': (ctx) => drawSign(ctx, { x: 600, y: 450 }, 'Jump'),
    'three lines in Ukrainian': (ctx) => drawSign(ctx, { x: 600, y: 450 }, 'Один\nДва\nТри'),
  },
  drawHeart: {
    'default seed': (ctx) => drawHeart(ctx, 30, 30, 13),
    'custom seed': (ctx) => drawHeart(ctx, 60, 40, 5, 9),
  },
  drawGemIcon: {
    'default seed': (ctx) => drawGemIcon(ctx, 100, 30),
    'custom seed': (ctx) => drawGemIcon(ctx, 100, 30, 5),
  },
  drawMutedIcon: {
    'default seed': (ctx) => drawMutedIcon(ctx, 100, 30),
    'custom seed': (ctx) => drawMutedIcon(ctx, 100, 30, 5),
  },

  drawRat: {
    'dir -1 stepping': (ctx) => drawRat(ctx, { x: 100, y: 450, dir: -1, anim: 2 }, 0.4),
    'dir 1': (ctx) => drawRat(ctx, { x: 100, y: 450, dir: 1, anim: 0 }, 1.2),
    'guard': (ctx) => drawRat(ctx, { x: 100, y: 450, dir: -1, anim: 1, guard: true }, 0.2),
    'guard dir 1': (ctx) => drawRat(ctx, { x: 100, y: 450, dir: 1, anim: 1, guard: true }, 0.2),
    'minimal': (ctx) => drawRat(ctx, { x: 100, y: 450 }, 1.3),
  },
  drawGhost: {
    'dir -1 with trail': (ctx) => drawGhost(ctx, { x: 200, y: 300, h: 36, dir: -1, shy: false, trail }, 0.7),
    'dir 1 without trail': (ctx) => drawGhost(ctx, { x: 200, y: 300, h: 36, dir: 1, shy: false, trail: [] }, 0.7),
    'shy without trail': (ctx) => drawGhost(ctx, { x: 200, y: 300, h: 36, dir: 1, shy: true, trail: [] }, 0.1),
    'shy dir -1 with trail': (ctx) => drawGhost(ctx, { x: 200, y: 300, h: 36, dir: -1, shy: true, trail }, 0.1),
    'tall': (ctx) => drawGhost(ctx, { x: 200, y: 300, h: 50, dir: -1, shy: false, trail }, 0.7),
    'minimal': (ctx) => drawGhost(ctx, { x: 200, y: 300 }, 1.3),
  },
  drawSkeleton: {
    'dir -1 lives 3': (ctx) => drawSkeleton(ctx, { x: 300, y: 450, dir: -1, anim: 3, lives: 3, dizzy: 0 }, 1.9),
    'dir 1 lives 2': (ctx) => drawSkeleton(ctx, { x: 300, y: 450, dir: 1, anim: 1, lives: 2, dizzy: 0 }, 0.3),
    'dir -1 lives 1 dizzy': (ctx) => drawSkeleton(ctx, { x: 300, y: 450, dir: -1, anim: 3, lives: 1, dizzy: 0.4 }, 1.9),
    'dir 1 lives 3 dizzy': (ctx) => drawSkeleton(ctx, { x: 300, y: 450, dir: 1, anim: 1, lives: 3, dizzy: 0.4 }, 0.3),
    'winding': (ctx) => drawSkeleton(ctx, { x: 300, y: 450, dir: 1, anim: 1, lives: 2, dizzy: 0, winding: true }, 0.3),
    'winding dir -1': (ctx) => drawSkeleton(ctx, { x: 300, y: 450, dir: -1, anim: 1, lives: 2, dizzy: 0, winding: true }, 0.3),
    'minimal': (ctx) => drawSkeleton(ctx, { x: 300, y: 450 }, 1.3),
  },
  drawSpider: {
    'dir -1 lives 3': (ctx) => drawSpider(ctx, { x: 400, y: 450, dir: -1, winding: false, lives: 3, dizzy: 0 }, 0.5),
    'dir 1 lives 1': (ctx) => drawSpider(ctx, { x: 400, y: 450, dir: 1, winding: false, lives: 1, dizzy: 0 }, 0.5),
    'dir 1 winding lives 1': (ctx) => drawSpider(ctx, { x: 400, y: 450, dir: 1, winding: true, lives: 1, dizzy: 0 }, 0.8),
    'dir -1 winding lives 3': (ctx) => drawSpider(ctx, { x: 400, y: 450, dir: -1, winding: true, lives: 3, dizzy: 0 }, 0.8),
    'dizzy lives 1': (ctx) => drawSpider(ctx, { x: 400, y: 450, dir: 1, winding: false, lives: 1, dizzy: 0.5 }, 0.9),
    'dizzy lives 3 dir -1': (ctx) => drawSpider(ctx, { x: 400, y: 450, dir: -1, winding: false, lives: 3, dizzy: 0.5 }, 0.9),
    'minimal': (ctx) => drawSpider(ctx, { x: 400, y: 450 }, 1.3),
  },
  drawFireball: {
    'vx -220': (ctx) => drawFireball(ctx, { x: 450, y: 436, vx: -220 }, 0.2),
    'vx 220': (ctx) => drawFireball(ctx, { x: 450, y: 386, vx: 220 }, 0.9),
    'vx 0': (ctx) => drawFireball(ctx, { x: 450, y: 386, vx: 0 }, 0.9),
    'minimal': (ctx) => drawFireball(ctx, { x: 450, y: 436 }, 1.3),
  },
  drawPortal: {
    'closed draws nothing': (ctx) => drawPortal(ctx, portal, 0, 0.1),
    'opening': (ctx) => drawPortal(ctx, portal, 0.4, 0.3),
    'open and clamped': (ctx) => drawPortal(ctx, portal, 3, 2.1),
    'exactly grown': (ctx) => drawPortal(ctx, portal, 1, 0.7),
  },
  drawCheckpoint: {
    'flag down': (ctx) => drawCheckpoint(ctx, { x: 600, y: 450 }, false, 0.2),
    'flag raised': (ctx) => drawCheckpoint(ctx, { x: 600, y: 450 }, true, 1.4),
  },
  drawShield: {
    'time 0.6': (ctx) => drawShield(ctx, { x: 650, y: 450, h: 40 }, 0.6),
    'time 2.2': (ctx) => drawShield(ctx, { x: 650, y: 450, h: 40 }, 2.2),
  },
  drawPrincess: {
    'asleep': (ctx) => drawPrincess(ctx, { x: 700, y: 450 }, 0.3, false),
    'awake': (ctx) => drawPrincess(ctx, { x: 700, y: 450 }, 2.3, true),
    'minimal': (ctx) => drawPrincess(ctx, { x: 700, y: 450 }, 1.3),
  },
  drawBone: {
    'vx 150': (ctx) => drawBone(ctx, { x: 200, y: 300, vx: 150 }, 0.3),
    'vx -150': (ctx) => drawBone(ctx, { x: 200, y: 300, vx: -150 }, 1.7),
    'vx 0': (ctx) => drawBone(ctx, { x: 200, y: 300, vx: 0 }, 1.7),
    'minimal': (ctx) => drawBone(ctx, { x: 200, y: 300 }, 1.3),
  },
  drawDoor: {
    'standing': (ctx) => drawDoor(ctx, { x: 300, y: 450 }, 0.4),
    'elsewhere': (ctx) => drawDoor(ctx, { x: 90, y: 360 }, 1.9),
  },

  drawDolphin: {
    'dir 1 lives 2': (ctx) => drawDolphin(ctx, { x: 100, y: 450, dir: 1, anim: 2, lives: 2, dizzy: 0 }, 0.4),
    'dir -1 lives 3': (ctx) => drawDolphin(ctx, { x: 100, y: 300, dir: -1, anim: 0, lives: 3, dizzy: 0 }, 1.2),
    'dir -1 lives 1 dizzy': (ctx) => drawDolphin(ctx, { x: 100, y: 300, dir: -1, anim: 0, lives: 1, dizzy: 0.4 }, 1.2),
    'dir 1 lives 3 dizzy': (ctx) => drawDolphin(ctx, { x: 100, y: 300, dir: 1, anim: 2, lives: 3, dizzy: 0.4 }, 1.2),
    'minimal': (ctx) => drawDolphin(ctx, { x: 100, y: 450 }, 1.3),
  },
  drawFish: {
    'dir -1 anim 3': (ctx) => drawFish(ctx, { x: 200, y: 450, dir: -1, anim: 3 }, 0.5),
    'dir 1 anim 0': (ctx) => drawFish(ctx, { x: 200, y: 300, dir: 1, anim: 0 }, 0.9),
    'minimal': (ctx) => drawFish(ctx, { x: 100, y: 450 }, 0),
  },
  drawShark: {
    'dir -1 lives 3': (ctx) => drawShark(ctx, { x: 400, y: 450, dir: -1, winding: false, lives: 3, dizzy: 0, w: 104 }, 0.5),
    'dir 1 lives 1': (ctx) => drawShark(ctx, { x: 400, y: 450, dir: 1, winding: false, lives: 1, dizzy: 0, w: 104 }, 0.5),
    'dir 1 winding lives 1': (ctx) => drawShark(ctx, { x: 400, y: 450, dir: 1, winding: true, lives: 1, dizzy: 0, w: 104 }, 0.8),
    'dir -1 winding lives 3': (ctx) => drawShark(ctx, { x: 400, y: 450, dir: -1, winding: true, lives: 3, dizzy: 0, w: 104 }, 0.8),
    'dir -1 dizzy lives 1': (ctx) => drawShark(ctx, { x: 400, y: 450, dir: -1, winding: false, lives: 1, dizzy: 0.5, w: 104 }, 0.8),
    'dir 1 dizzy lives 3': (ctx) => drawShark(ctx, { x: 400, y: 450, dir: 1, winding: false, lives: 3, dizzy: 0.5, w: 104 }, 0.8),
    'wide': (ctx) => drawShark(ctx, { x: 400, y: 450, dir: -1, winding: false, lives: 2, dizzy: 0, w: 140 }, 0.5),
    'minimal': (ctx) => drawShark(ctx, { x: 400, y: 450 }, 1.3),
  },
  drawShell: {
    'vx -300': (ctx) => drawShell(ctx, { x: 450, y: 436, vx: -300, vy: 0 }, 0.2),
    'vx 300': (ctx) => drawShell(ctx, { x: 450, y: 436, vx: 300, vy: 0 }, 0.2),
    'vy -300': (ctx) => drawShell(ctx, { x: 450, y: 386, vx: 0, vy: -300 }, 0.9),
    'vy 300': (ctx) => drawShell(ctx, { x: 450, y: 386, vx: 0, vy: 300 }, 0.9),
    'minimal': (ctx) => drawShell(ctx, { x: 450, y: 436 }, 1.3),
  },
  drawBubble: {
    'empty': (ctx) => drawBubble(ctx, { x: 500, y: 300, size: 40, carry: null }, 0.3),
    'carrying a crystal': (ctx) => drawBubble(ctx, { x: 500, y: 300, size: 40, carry: { id: '1,1' } }, 1.3),
    'minimal': (ctx) => drawBubble(ctx, { x: 500, y: 300 }, 1.3),
  },
  drawPlayerBubble: {
    'time 0.6': (ctx) => drawPlayerBubble(ctx, { x: 550, y: 400, h: 40 }, 0.6),
    'time 2.2': (ctx) => drawPlayerBubble(ctx, { x: 550, y: 400, h: 40 }, 2.2),
  },
  drawTealCrystal: {
    'time 0.7': (ctx) => drawTealCrystal(ctx, { x: 600, y: 380 }, 0.7),
    'time 0 at x 0': (ctx) => drawTealCrystal(ctx, { x: 0, y: 380 }, 0),
  },
  drawPearl: {
    'closed': (ctx) => drawPearl(ctx, { x: 650, y: 450, open: false }, 0.4),
    'open': (ctx) => drawPearl(ctx, { x: 650, y: 450, open: true }, 1.4),
    'minimal': (ctx) => drawPearl(ctx, { x: 650, y: 450 }, 1.3),
  },
  drawCrab: {
    'dir 1 cooldown 0': (ctx) => drawCrab(ctx, { x: 700, y: 450, dir: 1, anim: 2, cooldown: 0 }, 0.5),
    'dir -1 cooldown 0.8': (ctx) => drawCrab(ctx, { x: 700, y: 450, dir: -1, anim: 0, cooldown: 0.8 }, 1.5),
    'dir -1 cooldown 0.3': (ctx) => drawCrab(ctx, { x: 700, y: 450, dir: -1, anim: 1, cooldown: 0.3 }, 1.5),
    'minimal': (ctx) => drawCrab(ctx, { x: 700, y: 450 }, 1.3),
  },
  drawSandStick: {
    'dx 1.2': (ctx) => drawSandStick(ctx, { x: 750, y: 450, w: 135, dx: 1.2, dy: 0 }),
    'dx -0.8': (ctx) => drawSandStick(ctx, { x: 750, y: 450, w: 90, dx: -0.8, dy: 0 }),
    'dy -1.1': (ctx) => drawSandStick(ctx, { x: 750, y: 400, w: 90, dx: 0, dy: -1.1 }),
    'dy 0.9': (ctx) => drawSandStick(ctx, { x: 750, y: 400, w: 90, dx: 0, dy: 0.9 }),
    'dx and dy 0': (ctx) => drawSandStick(ctx, { x: 750, y: 400, w: 90, dx: 0, dy: 0 }),
    'dy wins over dx': (ctx) => drawSandStick(ctx, { x: 750, y: 400, w: 90, dx: 1, dy: 1 }),
    'minimal': (ctx) => drawSandStick(ctx, { x: 750, y: 400, w: 90 }),
  },
  drawBubbleCage: {
    'time 0.7': (ctx) => drawBubbleCage(ctx, { x: 800, y: 450 }, 0.7),
    'time 2.2': (ctx) => drawBubbleCage(ctx, { x: 800, y: 450 }, 2.2),
  },

  drawStarEnemy: {
    'dir 1 lives 2': (ctx) => drawStarEnemy(ctx, { x: 100, y: 450, dir: 1, anim: 2, lives: 2, dizzy: 0 }, 0.4),
    'dir -1 lives 1 dizzy': (ctx) => drawStarEnemy(ctx, { x: 100, y: 450, dir: -1, anim: 1, lives: 1, dizzy: 0.3 }, 1.2),
    'dir -1 lives 3': (ctx) => drawStarEnemy(ctx, { x: 100, y: 450, dir: -1, anim: 1, lives: 3, dizzy: 0 }, 1.2),
    'dir 1 lives 3 dizzy': (ctx) => drawStarEnemy(ctx, { x: 100, y: 450, dir: 1, anim: 2, lives: 3, dizzy: 0.3 }, 0.4),
    'dir 1 lives 1': (ctx) => drawStarEnemy(ctx, { x: 100, y: 450, dir: 1, anim: 2, lives: 1, dizzy: 0 }, 0.4),
    'minimal': (ctx) => drawStarEnemy(ctx, { x: 100, y: 450 }, 1.3),
  },
  drawBat: {
    'dir -1': (ctx) => drawBat(ctx, { x: 200, y: 400, dir: -1 }, 0.7),
    'dir 1': (ctx) => drawBat(ctx, { x: 200, y: 400, dir: 1 }, 0),
    'minimal': (ctx) => drawBat(ctx, { x: 200, y: 400 }, 1.3),
  },
  drawRainCloud: {
    'dry': (ctx) => drawRainCloud(ctx, cloud, { phase: 'dry', wet: null, time: 0.2 }),
    'warn': (ctx) => drawRainCloud(ctx, cloud, { phase: 'warn', wet: null, time: 0.9 }),
    'rain on the ground with splashes': (ctx) => drawRainCloud(ctx, cloud, { phase: 'rain', wet: wetFull, time: 1.1 }),
    'rain stopping short of the ground': (ctx) => drawRainCloud(ctx, cloud, { phase: 'rain', wet: wetShort, time: 1.1 }),
    'dry with rain still falling': (ctx) => drawRainCloud(ctx, cloud, { phase: 'dry', wet: { left: 255, right: 345, top: 400, bottom: 450 }, time: 1.3 }),
    'minimal': (ctx) => drawRainCloud(ctx, cloud, { phase: 'dry', wet: null, time: 1.3 }),
  },
  drawMovingCloud: {
    'dx 1.2': (ctx) => drawMovingCloud(ctx, { x: 400, y: 450, w: 135, dx: 1.2 }),
    'dx -0.8': (ctx) => drawMovingCloud(ctx, { x: 400, y: 450, w: 90, dx: -0.8 }),
    'dx 0': (ctx) => drawMovingCloud(ctx, { x: 400, y: 450, w: 90, dx: 0 }),
    'dx just under the threshold': (ctx) => drawMovingCloud(ctx, { x: 400, y: 450, w: 90, dx: 0.04 }),
  },
  drawMoon: {
    'asleep': (ctx) => drawMoon(ctx, { x: 500, y: 450 }, 0.3, false),
    'awake': (ctx) => drawMoon(ctx, { x: 500, y: 450 }, 2.3, true),
    'minimal': (ctx) => drawMoon(ctx, { x: 500, y: 450 }, 1.3),
  },

  drawRabbit: {
    'dir -1 hopping': (ctx) => drawRabbit(ctx, { x: 100, y: 450, dir: -1, anim: 2 }, 0.4),
    'dir 1 hopping': (ctx) => drawRabbit(ctx, { x: 100, y: 450, dir: 1, anim: 2 }, 0.4),
    'dir 1 resting': (ctx) => drawRabbit(ctx, { x: 100, y: 450, dir: 1, anim: 0 }, 1.2),
    'minimal': (ctx) => drawRabbit(ctx, { x: 100, y: 450 }, 1.3),
  },
  drawDeer: {
    'dir -1 lives 2': (ctx) => drawDeer(ctx, { x: 200, y: 450, dir: -1, anim: 2, lives: 2, dizzy: 0 }, 0.4),
    'dir 1 lives 2': (ctx) => drawDeer(ctx, { x: 200, y: 450, dir: 1, anim: 2, lives: 2, dizzy: 0 }, 0.4),
    'dir -1 lives 1 dizzy': (ctx) => drawDeer(ctx, { x: 200, y: 450, dir: -1, anim: 1, lives: 1, dizzy: 0.4 }, 1.2),
    'dir 1 lives 1 dizzy': (ctx) => drawDeer(ctx, { x: 200, y: 450, dir: 1, anim: 1, lives: 1, dizzy: 0.4 }, 1.2),
    'minimal': (ctx) => drawDeer(ctx, { x: 200, y: 450 }, 1.3),
  },
  drawSnake: {
    'walking dir -1': (ctx) => drawSnake(ctx, { x: 300, y: 450, dir: -1, anim: 1, fly: false, winding: false, dizzy: 0 }, 0.5),
    'walking dir 1': (ctx) => drawSnake(ctx, { x: 300, y: 450, dir: 1, anim: 1, fly: false, winding: false, dizzy: 0 }, 0.5),
    'walking winding': (ctx) => drawSnake(ctx, { x: 300, y: 450, dir: 1, anim: 1, fly: false, winding: true, dizzy: 0 }, 0.8),
    'walking winding dir -1': (ctx) => drawSnake(ctx, { x: 300, y: 450, dir: -1, anim: 1, fly: false, winding: true, dizzy: 0 }, 0.8),
    'walking dizzy': (ctx) => drawSnake(ctx, { x: 300, y: 450, dir: -1, anim: 1, fly: false, winding: false, dizzy: 0.4 }, 0.9),
    'flying dir -1': (ctx) => drawSnake(ctx, { x: 300, y: 350, dir: -1, anim: 1, fly: true, winding: false, dizzy: 0 }, 0.5),
    'flying dir 1': (ctx) => drawSnake(ctx, { x: 300, y: 350, dir: 1, anim: 1, fly: true, winding: false, dizzy: 0 }, 0.5),
    'flying winding': (ctx) => drawSnake(ctx, { x: 300, y: 350, dir: 1, anim: 1, fly: true, winding: true, dizzy: 0 }, 0.8),
    'flying dizzy dir -1': (ctx) => drawSnake(ctx, { x: 300, y: 350, dir: -1, anim: 1, fly: true, winding: false, dizzy: 0.4 }, 0.9),
    'minimal': (ctx) => drawSnake(ctx, { x: 300, y: 450 }, 1.3),
  },
  drawMonkey: {
    'asleep in the bubble': (ctx) => drawMonkey(ctx, { x: 400, y: 450, dir: -1, anim: 1, mode: 'asleep', hidden: false, dizzy: 0, lives: 5 }, 0.5),
    'asleep in the bubble later': (ctx) => drawMonkey(ctx, { x: 400, y: 450, dir: -1, anim: 2, mode: 'asleep', hidden: false, dizzy: 0, lives: 5 }, 1.7),
    'awake dir -1 lives 5': (ctx) => drawMonkey(ctx, { x: 400, y: 450, dir: -1, anim: 2, mode: 'awake', hidden: false, dizzy: 0, lives: 5 }, 0.6),
    'awake dir 1 lives 3': (ctx) => drawMonkey(ctx, { x: 400, y: 450, dir: 1, anim: 2, mode: 'awake', hidden: false, dizzy: 0, lives: 3 }, 0.6),
    'awake dizzy lives 2': (ctx) => drawMonkey(ctx, { x: 400, y: 450, dir: -1, anim: 1, mode: 'awake', hidden: false, dizzy: 0.5, lives: 2 }, 0.9),
    'hidden draws nothing': (ctx) => drawMonkey(ctx, { x: 400, y: 450, dir: -1, anim: 1, mode: 'awake', hidden: true, dizzy: 0, lives: 5 }, 0.6),
    'arriving draws nothing': (ctx) => drawMonkey(ctx, { x: 400, y: 450, dir: -1, anim: 1, mode: 'arriving', hidden: true, dizzy: 0, lives: 4 }, 0.6),
    'minimal': (ctx) => drawMonkey(ctx, { x: 400, y: 450 }, 1.3),
  },
  drawGrandma: {
    'sticks dir -1 lives 4': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: -1, anim: 2, dizzy: 0, lives: 4, winding: false, phase: 'sticks' }, 0.5),
    'sticks dir 1 lives 2': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0, lives: 2, winding: false, phase: 'sticks' }, 0.9),
    'sticks winding': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0, lives: 3, winding: true, phase: 'sticks' }, 0.9),
    'sticks without her stick': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: -1, anim: 1, dizzy: 0, lives: 3, winding: false, phase: 'sticks', hasStick: false }, 0.9),
    'balls dir -1': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: -1, anim: 2, dizzy: 0, lives: 3, winding: false, phase: 'balls' }, 0.5),
    'balls winding dir 1': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: 1, anim: 2, dizzy: 0, lives: 3, winding: true, phase: 'balls' }, 0.5),
    'dizzy dir -1': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: -1, anim: 1, dizzy: 0.5, lives: 2, winding: false, phase: 'sticks' }, 1.1),
    'dizzy dir 1': (ctx) => drawGrandma(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0.5, lives: 2, winding: false, phase: 'balls' }, 1.1),
    'minimal': (ctx) => drawGrandma(ctx, { x: 500, y: 450 }, 1.3),
  },
  drawHouse: {
    'standing': (ctx) => drawHouse(ctx, { x: 600, y: 450 }, 0.4),
    'elsewhere': (ctx) => drawHouse(ctx, { x: 250, y: 360 }, 1.9),
  },
  drawCone: {
    'east': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: 260, vy: 0 }, 0.3),
    'south-east': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: 184, vy: 184 }, 0.3),
    'south': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: 0, vy: 260 }, 0.3),
    'south-west': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: -184, vy: 184 }, 0.3),
    'west': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: -260, vy: 0 }, 0.3),
    'north-west': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: -184, vy: -184 }, 0.3),
    'north': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: 0, vy: -260 }, 0.3),
    'north-east': (ctx) => drawCone(ctx, { kind: 'cone', x: 700, y: 300, vx: 184, vy: -184 }, 0.3),
    'minimal': (ctx) => drawCone(ctx, { x: 700, y: 300 }, 1.3),
  },
  drawStick: {
    'east': (ctx) => drawStick(ctx, { kind: 'stick', x: 750, y: 300, vx: 300, vy: 0 }, 0.3),
    'north-west': (ctx) => drawStick(ctx, { kind: 'stick', x: 750, y: 300, vx: -212, vy: -212 }, 0.3),
    'south': (ctx) => drawStick(ctx, { kind: 'stick', x: 750, y: 300, vx: 0, vy: 300 }, 0.9),
    'minimal': (ctx) => drawStick(ctx, { x: 750, y: 300 }, 1.3),
  },
  drawBall: {
    'time 0.3': (ctx) => drawBall(ctx, { kind: 'ball', x: 800, y: 300, vx: -230, vy: 0 }, 0.3),
    'time 1.1': (ctx) => drawBall(ctx, { kind: 'ball', x: 800, y: 300, vx: 163, vy: 163 }, 1.1),
    'minimal': (ctx) => drawBall(ctx, { x: 800, y: 300 }, 1.3),
  },
  drawForestPortal: {
    'closed draws nothing': (ctx) => drawForestPortal(ctx, portal, 0, 0.1),
    'half grown': (ctx) => drawForestPortal(ctx, portal, 0.5, 0.3),
    'exactly grown': (ctx) => drawForestPortal(ctx, portal, 1, 0.7),
    'open and clamped': (ctx) => drawForestPortal(ctx, portal, 3, 2.1),
    'minimal': (ctx) => drawForestPortal(ctx, { x: 500, y: 450 }, 1, 1.3),
  },
  drawCage: {
    'time 0.7': (ctx) => drawCage(ctx, { x: 900, y: 450 }, 0.7),
    'time 2.2': (ctx) => drawCage(ctx, { x: 900, y: 450 }, 2.2),
  },
  drawWorm: {
    'dir -1 crawling': (ctx) => drawWorm(ctx, { x: 100, y: 450, dir: -1, anim: 2 }, 0.4),
    'dir 1 crawling': (ctx) => drawWorm(ctx, { x: 100, y: 450, dir: 1, anim: 2 }, 0.4),
    'minimal': (ctx) => drawWorm(ctx, { x: 100, y: 450 }, 1.3),
  },
  drawMicrobe: {
    'big square dir -1': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'square', size: 'big', dir: -1, anim: 1, dizzy: 0 }, 0.5),
    'big square dir 1 dizzy': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'square', size: 'big', dir: 1, anim: 2, dizzy: 0.4 }, 0.5),
    'big tall dir -1': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'tall', size: 'big', dir: -1, anim: 1, dizzy: 0 }, 0.5),
    'small square dir 1': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'square', size: 'small', dir: 1, anim: 1, dizzy: 0 }, 0.5),
    'small tall dir -1': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'tall', size: 'small', dir: -1, anim: 1, dizzy: 0 }, 0.5),
    'small tall dizzy': (ctx) => drawMicrobe(ctx, { x: 200, y: 450, shape: 'tall', size: 'small', dir: 1, anim: 1, dizzy: 0.4 }, 0.5),
    'minimal': (ctx) => drawMicrobe(ctx, { x: 200, y: 450 }, 1.3),
  },
  drawRedBall: {
    'on the ground dir -1': (ctx) => drawRedBall(ctx, { x: 300, y: 450, dir: -1, fly: false, winding: false, dizzy: 0 }, 0.5),
    'on the ground winding dir 1': (ctx) => drawRedBall(ctx, { x: 300, y: 450, dir: 1, fly: false, winding: true, dizzy: 0 }, 0.8),
    'floating dir 1': (ctx) => drawRedBall(ctx, { x: 300, y: 350, dir: 1, fly: true, winding: false, dizzy: 0 }, 0.5),
    'floating winding dir -1': (ctx) => drawRedBall(ctx, { x: 300, y: 350, dir: -1, fly: true, winding: true, dizzy: 0 }, 0.8),
    'dizzy': (ctx) => drawRedBall(ctx, { x: 300, y: 450, dir: 1, fly: false, winding: false, dizzy: 0.4 }, 0.9),
    'minimal': (ctx) => drawRedBall(ctx, { x: 300, y: 450 }, 1.3),
  },
  drawAlien: {
    'asleep in the saucer': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'asleep', hidden: false, dir: -1, anim: 1, dizzy: 0, lives: 5 }, 0.5),
    'asleep in the saucer later': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'asleep', hidden: false, dir: -1, anim: 2, dizzy: 0, lives: 5 }, 1.7),
    'awake dir -1 lives 5': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: false, dir: -1, anim: 2, dizzy: 0, lives: 5 }, 0.6),
    'awake dir 1 lives 3': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: false, dir: 1, anim: 2, dizzy: 0, lives: 3 }, 0.6),
    'awake winding dir 1': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: false, dir: 1, anim: 1, dizzy: 0, lives: 4, winding: true }, 0.8),
    'dizzy lives 2': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: false, dir: -1, anim: 1, dizzy: 0.5, lives: 2 }, 0.9),
    'hidden draws nothing': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'awake', hidden: true, dir: -1, anim: 1, dizzy: 0, lives: 5 }, 0.6),
    'arriving draws nothing': (ctx) => drawAlien(ctx, { x: 400, y: 450, mode: 'arriving', hidden: true, dir: -1, anim: 1, dizzy: 0, lives: 4 }, 0.6),
    'minimal': (ctx) => drawAlien(ctx, { x: 400, y: 450 }, 1.3),
  },
  drawSquad: {
    'walking dir -1 lives 5': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: -1, anim: 2, dizzy: 0, lives: 5, winding: false, emerging: false }, 0.5),
    'walking dir 1 lives 2': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0, lives: 2, winding: false, emerging: false }, 0.9),
    'winding dir 1': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: 1, anim: 1, dizzy: 0, lives: 3, winding: true, emerging: false }, 0.8),
    'emerging dir 1': (ctx) => drawSquad(ctx, { x: 500, y: 400, dir: 1, anim: 1, dizzy: 0, lives: 5, winding: false, emerging: true }, 0.8),
    'emerging dir -1': (ctx) => drawSquad(ctx, { x: 500, y: 400, dir: -1, anim: 1, dizzy: 0, lives: 5, winding: false, emerging: true }, 0.8),
    'dizzy lives 1': (ctx) => drawSquad(ctx, { x: 500, y: 450, dir: -1, anim: 1, dizzy: 0.5, lives: 1, winding: false, emerging: false }, 1.1),
    'minimal': (ctx) => drawSquad(ctx, { x: 500, y: 450 }, 1.3),
  },
  drawMeteor: {
    'south-east': (ctx) => drawMeteor(ctx, { kind: 'meteor', x: 600, y: 300, vx: 170, vy: 170 }, 0.3),
    'west': (ctx) => drawMeteor(ctx, { kind: 'meteor', x: 600, y: 300, vx: -240, vy: 0 }, 0.9),
    'north': (ctx) => drawMeteor(ctx, { kind: 'meteor', x: 600, y: 300, vx: 0, vy: -240 }, 0.9),
    'minimal': (ctx) => drawMeteor(ctx, { x: 600, y: 300 }, 1.3),
  },
  drawPlasma: {
    'west': (ctx) => drawPlasma(ctx, { kind: 'plasma', x: 650, y: 300, vx: -230, vy: 0 }, 0.3),
    'north-east': (ctx) => drawPlasma(ctx, { kind: 'plasma', x: 650, y: 300, vx: 163, vy: -163 }, 0.9),
    'minimal': (ctx) => drawPlasma(ctx, { x: 650, y: 300 }, 1.3),
  },
  drawLaser: {
    'east': (ctx) => drawLaser(ctx, { kind: 'laser', x: 700, y: 300, vx: 290, vy: 0 }, 0.3),
    'north-east': (ctx) => drawLaser(ctx, { kind: 'laser', x: 700, y: 300, vx: 205, vy: -205 }, 0.3),
    'south-west': (ctx) => drawLaser(ctx, { kind: 'laser', x: 700, y: 300, vx: -205, vy: 205 }, 0.9),
    'minimal': (ctx) => drawLaser(ctx, { x: 700, y: 300 }, 1.3),
  },
  drawStep: {
    'still': (ctx) => drawStep(ctx, { x: 750, y: 300, w: 90, state: 'still' }, 0.4),
    'wobbling': (ctx) => drawStep(ctx, { x: 750, y: 300, w: 90, state: 'wobble' }, 0.4),
    'falling and wide': (ctx) => drawStep(ctx, { x: 750, y: 360, w: 135, state: 'falling' }, 0.4),
    'minimal': (ctx) => drawStep(ctx, { x: 750, y: 300, w: 90 }, 1.3),
  },
  drawPlanet: {
    'up': (ctx) => drawPlanet(ctx, { x: 850, bx: 850, by: 0, state: 'up' }, 0.4),
    'lowering': (ctx) => drawPlanet(ctx, { x: 850, bx: 850, by: 140, state: 'lowering' }, 0.4),
    'swinging right': (ctx) => drawPlanet(ctx, { x: 850, bx: 905, by: 215, state: 'swinging' }, 0.4),
    'swinging left': (ctx) => drawPlanet(ctx, { x: 850, bx: 795, by: 215, state: 'swinging' }, 0.4),
    'minimal': (ctx) => drawPlanet(ctx, { x: 850 }, 1.3),
  },
  drawSaucer: {
    '2 waiting': (ctx) => drawSaucer(ctx, { x: 950, y: 450, waiting: 2 }, 0.4),
    '1 waiting': (ctx) => drawSaucer(ctx, { x: 950, y: 450, waiting: 1 }, 0.4),
    '0 waiting': (ctx) => drawSaucer(ctx, { x: 950, y: 450, waiting: 0 }, 0.4),
    'more waiting than portholes': (ctx) => drawSaucer(ctx, { x: 950, y: 450, waiting: 6 }, 0.4),
    'minimal': (ctx) => drawSaucer(ctx, { x: 950, y: 450 }, 1.3),
  },
  drawRocket: {
    'locked': (ctx) => drawRocket(ctx, { x: 1050, y: 450 }, 0.4, true),
    'open': (ctx) => drawRocket(ctx, { x: 1050, y: 450 }, 0.4, false),
    'launching at 0 s': (ctx) => drawRocket(ctx, { x: 1050, y: 450, launch: 0 }, 0.4, false),
    'launching at 1 s': (ctx) => drawRocket(ctx, { x: 1050, y: 450, launch: 1 }, 0.7, false),
    'minimal': (ctx) => drawRocket(ctx, { x: 1050, y: 450 }, 1.3),
  },
};

const THEME_FACTORIES = { meadow: createMeadowTheme, sky: createSkyTheme, castle: createCastleTheme, sea: createSeaTheme, space: createSpaceTheme };
const GOAL_STATES = {
  meadow: { 'goal': [false, false] },
  sky: { 'moon asleep': [false, false], 'moon awake': [true, false] },
  castle: { 'princess asleep': [false, false], 'princess awake': [true, false] },
  sea: { 'caged': [false, true], 'free': [false, false], 'won': [true, false] },
  space: { 'rocket locked': [false, true], 'rocket open': [false, false] },
};

const parsedLevels = levels.map(parseLevel);
const camXs = (level) => [['camX 0', 0], ['camX half', Math.floor(level.cols / 2) * TILE + 13]];

const CASES = [];

for (const [fn, states] of Object.entries(SPRITE_STATES)) {
  for (const [state, draw] of Object.entries(states)) CASES.push({ name: `sprite ${fn} ${state}`, draw });
}

const FOREST_FEET = 'C...n......O' + '.' + '.K..M...n.O.' + '.' + '..w.....U..G';
const FOREST_WALLS = [12, 25];
const FOREST_LOG_START = 4;

function forestTestDef() {
  const upper = '.'.repeat(FOREST_LOG_START) + '======' + '.'.repeat(FOREST_FEET.length - FOREST_LOG_START - 6);
  const map = mapFromBottom([upper, FOREST_FEET, '#'.repeat(FOREST_FEET.length)]).map((line) => [...line].map((ch, col) => (FOREST_WALLS.includes(col) ? '#' : ch)).join(''));
  return { id: 'woodtest', theme: 'forest', map };
}

const forestLevel = parseLevel(forestTestDef());
const FOREST_CAMS = [['camX 0', 0], ['camX not a tile multiple', 5 * TILE + 13], ['camX with a log starting left of the first column', (FOREST_LOG_START + 3) * TILE + 13]];
const FOREST_GOAL_CAM = 33 * TILE + 13;

for (const [camLabel, camX] of FOREST_CAMS) {
  CASES.push({ name: `theme forest inline drawBackdrop ${camLabel}`, draw: (ctx) => createForestTheme(ctx).drawBackdrop(forestLevel, camX, BOIL_TIME) });
  CASES.push({ name: `theme forest inline drawTiles ${camLabel}`, draw: (ctx) => createForestTheme(ctx).drawTiles(forestLevel, camX) });
}

for (const [goalLabel, locked] of [['locked', true], ['free', false]]) {
  CASES.push({
    name: `theme forest inline drawGoal ${goalLabel}`,
    draw: (ctx) => {
      ctx.translate(-FOREST_GOAL_CAM, 0);
      createForestTheme(ctx).drawGoal(forestLevel.goal, BOIL_TIME, false, locked);
    },
  });
}

for (const camX of [10 * TILE, 28 * TILE]) {
  CASES.push({
    name: `scene forest inline camX ${camX}`,
    draw: (ctx) => {
      const game = createGame([forestTestDef()]);
      game.state = 'playing';
      game.world.portals[0].open = true;
      game.world.portals[0].openedAt = -1;
      game.world.portals[1].open = true;
      game.world.portals[1].openedAt = -0.15;
      game.world.checkpointReached = true;
      const camera = createCamera();
      camera.x = camX;
      createScene(ctx).render({ game, camera, particles: createParticles(), time: BOIL_TIME, lang: 'en', muted: false });
    },
  });
}

const LEVEL15 = parsedLevels.findIndex((level) => level.id === 'level15');
for (const [camLabel, camX] of camXs(parsedLevels[LEVEL15])) {
  CASES.push({
    name: `scene forest level ${LEVEL15 + 1} ${camLabel}`,
    draw: (ctx) => {
      const game = createGame(levels);
      game.state = 'playing';
      game.levelIndex = LEVEL15;
      game.world = createWorld(game.levels[LEVEL15]);
      const camera = createCamera();
      camera.x = camX;
      createScene(ctx).render({ game, camera, particles: createParticles(), time: BOIL_TIME, lang: 'en', muted: false });
    },
  });
}

const ONE_WAY_RUNS = [
  { levelIndex: 0, start: 55 },
  { levelIndex: 7, start: 106 },
  { levelIndex: 8, start: 21 },
  { levelIndex: 11, start: 28 },
];

for (const { levelIndex, start } of ONE_WAY_RUNS) {
  const level = parsedLevels[levelIndex];
  const camX = (start + 2) * TILE + 13;
  CASES.push({
    name: `theme ${level.theme} drawTiles level ${levelIndex + 1} one-way run across the left edge`,
    draw: (ctx) => THEME_FACTORIES[level.theme](ctx).drawTiles(level, camX),
  });
}

for (const [themeName, createTheme] of Object.entries(THEME_FACTORIES)) {
  const levelIndex = parsedLevels.findIndex((level) => level.theme === themeName);
  const level = parsedLevels[levelIndex];
  for (const [camLabel, camX] of camXs(level)) {
    CASES.push({ name: `theme ${themeName} drawBackdrop ${camLabel}`, draw: (ctx) => createTheme(ctx).drawBackdrop(level, camX, BOIL_TIME) });
    CASES.push({ name: `theme ${themeName} drawTiles ${camLabel}`, draw: (ctx) => createTheme(ctx).drawTiles(level, camX) });
    for (const [goalLabel, [awake, locked]] of Object.entries(GOAL_STATES[themeName])) {
      CASES.push({
        name: `theme ${themeName} drawGoal ${goalLabel} ${camLabel}`,
        draw: (ctx) => {
          ctx.translate(-camX, 0);
          createTheme(ctx).drawGoal(level.goal, BOIL_TIME, awake, locked);
        },
      });
    }
    CASES.push({
      name: `scene ${themeName} level ${levelIndex + 1} ${camLabel}`,
      draw: (ctx) => {
        const game = createGame(levels);
        game.state = 'playing';
        game.levelIndex = levelIndex;
        game.world = createWorld(game.levels[levelIndex]);
        const camera = createCamera();
        camera.x = camX;
        createScene(ctx).render({ game, camera, particles: createParticles(), time: BOIL_TIME, lang: 'en', muted: false });
      },
    });
  }
}

const SPACE_PLANETS = { 3: { 6: '@' }, 7: { 30: '@' } };
const spaceTestDef = () => spaceDef({ marks: SPACE_PLANETS });
const spaceLevel = parseLevel(spaceTestDef());
const SPACE_SLAB_START = 20;
const SPACE_CAMS = [['camX 0', 0], ['camX not a tile multiple', 5 * TILE + 13], ['camX with a slab starting left of the first column', (SPACE_SLAB_START + 2) * TILE + 13]];
const SPACE_GOAL_CAM = 88 * TILE;

for (const [camLabel, camX] of SPACE_CAMS) {
  CASES.push({ name: `theme space inline drawBackdrop ${camLabel}`, draw: (ctx) => createSpaceTheme(ctx).drawBackdrop(spaceLevel, camX, BOIL_TIME) });
  CASES.push({ name: `theme space inline drawTiles ${camLabel}`, draw: (ctx) => createSpaceTheme(ctx).drawTiles(spaceLevel, camX) });
}

for (const [goalLabel, locked, launch] of [['locked', true], ['free', false], ['launching', false, 0.8]]) {
  CASES.push({
    name: `theme space inline drawGoal ${goalLabel}`,
    draw: (ctx) => {
      ctx.translate(-SPACE_GOAL_CAM, 0);
      createSpaceTheme(ctx).drawGoal({ ...spaceLevel.goal, launch }, BOIL_TIME, false, locked);
    },
  });
}

const SPACE_SCENES = [
  [0, (world) => {
    Object.assign(world.planets[0], { state: 'lowering', rope: 90, by: 90 });
    Object.assign(world.player, { x: 300, shield: true });
  }],
  [10 * TILE, (world) => {
    world.steps[0].state = 'wobble';
    Object.assign(world.steps[1], { state: 'falling', y: world.steps[1].y + 80 });
    Object.assign(world.planets[0], { state: 'swinging', bx: world.planets[0].x + 40, by: world.planets[0].length - 10 });
  }],
  [28 * TILE, (world) => {
    Object.assign(world.planets[1], { state: 'swinging', bx: world.planets[1].x - 60, by: world.planets[1].length - 40 });
    world.savepoints[0].reached = true;
    world.portals[0].open = true;
    world.portals[0].openedAt = -1;
    Object.assign(world.player, { x: 28 * TILE + 300, bubble: true, bubbleTime: 2 });
  }],
  [SPACE_GOAL_CAM, (world) => {
    world.goal.locked = false;
    world.goal.launch = 0.7;
    world.player.inRocket = true;
    world.saucer.waiting = 1;
  }],
];

for (const [camX, prepare] of SPACE_SCENES) {
  CASES.push({
    name: `scene space inline camX ${camX}`,
    draw: (ctx) => {
      const game = createGame([spaceTestDef()]);
      game.state = 'playing';
      prepare(game.world);
      const camera = createCamera();
      camera.x = camX;
      createScene(ctx).render({ game, camera, particles: createParticles(), time: BOIL_TIME, lang: 'en', muted: false });
    },
  });
}

const DRAWS_NOTHING = new Set(['sprite drawPortal closed draws nothing']);
for (const name of ['sprite drawMonkey hidden draws nothing', 'sprite drawMonkey arriving draws nothing', 'sprite drawForestPortal closed draws nothing', 'sprite drawAlien hidden draws nothing', 'sprite drawAlien arriving draws nothing']) DRAWS_NOTHING.add(name);
const fileSlug = (name) => name.replace(/[^A-Za-z0-9.-]+/g, '_');
const recorded = {};
let golden = null;

function firstDifferingChunk(expected, actual) {
  const longest = Math.max(expected.chunks.length, actual.chunks.length);
  for (let i = 0; i < longest; i++) if (expected.chunks[i] !== actual.chunks[i]) return i;
  return -1;
}

function readGolden() {
  if (golden) return golden;
  try {
    golden = JSON.parse(readFileSync(GOLDEN_URL, 'utf8'));
  } catch (error) {
    throw new Error(`tests/golden/render.json cannot be read (${error.message}); it is generated once from the unmodified src with UPDATE_GOLDEN=1`);
  }
  return golden;
}

test('golden case names are unique and map to unique dump file names', () => {
  const names = CASES.map((c) => c.name);
  assert.equal(new Set(names).size, names.length);
  assert.equal(new Set(names.map(fileSlug)).size, names.length);
});

test('the golden file holds exactly the cases this test draws', { skip: UPDATE }, () => {
  assert.deepEqual(Object.keys(readGolden()).sort(), CASES.map((c) => c.name).sort());
});

for (const { name, draw } of CASES) {
  test(`${name} replays its golden canvas log`, () => {
    setBoilTime(BOIL_TIME);
    const { ctx, log } = recordingContext();
    draw(ctx);
    assert.equal(log.length === 0, DRAWS_NOTHING.has(name), `${name}: ${log.length} canvas calls`);
    if (DUMP_DIR) {
      mkdirSync(DUMP_DIR, { recursive: true });
      writeFileSync(`${DUMP_DIR}/${fileSlug(name)}.log`, `${log.join('\n')}\n`);
    }
    const actual = digest(log);
    if (UPDATE) {
      recorded[name] = actual;
      return;
    }
    const expected = readGolden()[name];
    assert.ok(expected, `${name}: no golden entry; the golden file is generated once with UPDATE_GOLDEN=1`);
    const index = firstDifferingChunk(expected, actual);
    if (index >= 0) {
      assert.fail(`${name}: first differing chunk ${index} (log entries ${index * CHUNK} to ${index * CHUNK + CHUNK - 1}), ${expected.count} entries expected, ${actual.count} drawn; rerun with GOLDEN_DUMP=<dir> and diff against a dump of the first commit`);
    }
    assert.equal(actual.count, expected.count);
  });
}

after(() => {
  if (!UPDATE || Object.keys(recorded).length !== CASES.length) return;
  const body = Object.entries(recorded).map(([name, value]) => `  ${JSON.stringify(name)}: ${JSON.stringify(value)}`);
  mkdirSync(new URL('./golden/', import.meta.url), { recursive: true });
  writeFileSync(GOLDEN_URL, `{\n${body.join(',\n')}\n}\n`);
});
