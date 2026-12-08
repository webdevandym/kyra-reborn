export const TILE = 45;
export const ROWS = 12;
export const VIEW_H = 540;
export const VIEW_W_MIN = 960;
export const VIEW_W_MAX = 1440;
export let VIEW_W = VIEW_W_MIN;

const clampViewWidth = (width) => Math.min(VIEW_W_MAX, Math.max(VIEW_W_MIN, Math.round(width)));

export function viewWidthFor(aspect) {
  if (!Number.isFinite(aspect) || aspect <= 0) return VIEW_W_MIN;
  return clampViewWidth(VIEW_H * aspect);
}

export function setViewWidth(width) {
  VIEW_W = clampViewWidth(width);
  return VIEW_W;
}
export const STEP = 1 / 120;
export const MAX_FRAME = 0.1;
export const GRAVITY = 2400;
export const MAX_FALL = 1000;

export const PLAYER = {
  w: 34,
  h: 40,
  walkSpeed: 260,
  groundAccel: 2200,
  groundDecel: 2800,
  airAccel: 1500,
  jumpVelocity: 900,
  jumpCut: 320,
  coyoteTime: 0.1,
  jumpBuffer: 0.12,
  stompBounce: 650,
  stompBounceHeld: 900,
  stompTolerance: 12,
  stompGrace: 0.35,
  spawnGrace: 1.0,
  squashTime: 0.14,
};

export const CARROT = { w: 30, h: 38, speed: 60 };

export const ZOMBIE = {
  bigW: 50,
  bigH: 86,
  bigSpeed: 40,
  smallW: 34,
  smallH: 46,
  smallSpeed: 120,
  dizzyTime: 0.6,
};

export const STAR = { w: 36, h: 36, speed: 70, hurtSpeed: 110, dizzyTime: 0.6 };

export const RAT = { w: 34, h: 26, speed: 90 };
export const SKELETON = { w: 34, h: 52, speed: 60, hurtSpeed: 100, dizzyTime: 0.6, throwEvery: 2.5, throwWindup: 0.3, throwRange: 8 };

export const PROPELLER = { w: 30, h: 36, speed: 60, range: 3, bob: 6, bobPeriod: 1.0, lift: 16 };
export const BEE = { w: 32, h: 28, speed: 120, range: 4, bob: 30, bobPeriod: 1.6, lift: 0 };
export const BAT = { w: 36, h: 26, range: 4, dip: 70, period: 3.2 };
export const FLYER = { phasePerCol: 1.3 };
export const GHOST = { w: 36, h: 36, speed: 90, leash: 5, sight: 12, trail: 0.6 };
export const SPIDER = { w: 64, h: 44, lives: 3, fireEvery: 1.2, windup: 0.4, volleyGap: 0.3, dizzyTime: 0.8, knockback: 520, minRange: 2, maxRange: 12 };
export const FIREBALL = { size: 22, speed: 220, lowY: 14, highY: 64 };
export const BONE = { size: 18, gravity: 1400, flight: 0.9, maxSpeed: 320 };
export const DOLPHIN = { w: 56, h: 34, speed: 80, hurtSpeed: 120, dizzyTime: 0.6, swimRange: 3, bob: 22, bobPeriod: 1.8, lift: 0 };
export const FISH = { w: 34, h: 24, speed: 150, swimRange: 4, bob: 14, bobPeriod: 1.1, lift: 0 };
export const SHARK = { w: 104, h: 66, lives: 3, fireEvery: 1.4, windup: 0.35, volleyGap: 0.14, dizzyTime: 0.8, knockback: 520, maxRange: 14, overhead: 1.6, overheadDelay: 0.6 };
export const SHELL = { size: 22, speed: 240, lowY: 16, highY: 66 };
export const RABBIT = { w: 32, h: 30, speed: 150 };
export const DEER = { w: 64, h: 70, speed: 80, hurtSpeed: 120, dizzyTime: 0.6 };
export const SNAKE = { w: 56, h: 32, lives: 1, fireEvery: 1.6, windup: 0.3, volleyGap: 0.25, dizzyTime: 0.5, maxRange: 12, overhead: 2, overheadDelay: 0.6, bob: 14, bobPeriod: 1.6, lift: 70 };
export const CONE = { size: 18, speed: 260 };
export const WORM = { w: 40, h: 18, speed: 50 };
export const MICROBE = { square: { w: 44, h: 44 }, tall: { w: 34, h: 58 }, bigSpeed: 140, smallW: 30, smallH: 30, smallSpeed: 165, dizzyTime: 0.6, jump: 600, jumpEvery: 2.2 };
export const REDBALL = { w: 48, h: 48, lives: 1, fireEvery: 1.6, windup: 0.3, volleyGap: 0.25, dizzyTime: 0.5, maxRange: 6, reachRows: 8, overhead: 2, overheadDelay: 1.2, bob: 14, bobPeriod: 1.6, lift: 70 };
export const METEOR = { size: 22, speed: 240 };
export const ALIEN = { w: 44, h: 56, lives: 5, speed: 150, jump: 760, jumpEvery: 2.0, wakeRange: 4, dizzyTime: 0.8, knockback: 420, arriveDelay: 0.9, arriveTiles: 8, fireEvery: 2.2, windup: 0.4, volleyGap: 0.3, maxRange: 6, reachRows: 8, overhead: 2, overheadDelay: 0.6, napTiles: 4 };
export const PLASMA = { size: 20, speed: 230 };
export const SQUAD = { w: 42, h: 60, lives: 5, speed: 120, runSpeed: 120, jump: 760, jumpEvery: 1.8, dizzyTime: 0.9, knockback: 480, fireEvery: 2.0, windup: 0.4, volleyGap: 0.3, maxRange: 6, keepTiles: 4, giveUp: 1, arrive: 0.5, count: 2, releaseTiles: 8, nextDelay: 1.5, overhead: 2, overheadDelay: 0.6 };
export const LASER = { size: 16, speed: 290 };
export const MONKEY = { w: 44, h: 52, lives: 5, speed: 150, jump: 820, wakeRange: 4, dizzyTime: 0.8, knockback: 420, arriveDelay: 0.9 };
export const GRANDMA = { w: 40, h: 78, lives: 4, speed: 130, runSpeed: 220, jump: 800, jumpEvery: 1.8, throwEvery: 1.5, windup: 0.35, dizzyTime: 0.9, knockback: 480, sticks: 3 };
export const STICK = { size: 22, speed: 300 };
export const BALL = { size: 22, speed: 230 };
export const BUBBLE = { size: 40, range: 3, bob: 18, period: 5, fallSpeed: 130, spaceTime: 20, flickerTime: 4 };
export const CRAB = { w: 44, h: 30, speed: 170, pinches: 2, pinchGap: 0.9, reach: 6 };
export const PEARL = { w: 44, h: 36 };
export const PORTAL = { w: 50, h: 70, grow: 0.5 };
export const DOOR = { w: 44, h: 72 };
export const MOVER = { range: 2, period: 5, phasePerCol: 1.3 };
export const LIFT = { range: 2, period: 4, phasePerCol: 1.3 };
export const STEPS = { wobble: 0.4, fallAccel: 1800 };
export const PLANET = { radius: 20, triggerTiles: 10, lowerTime: 1.2, period: 2.6, swingAngle: 0.45 };
export const LAUNCH = { time: 2.0, accel: 350 };
export const RAIN = { dry: 2.4, warn: 0.8, rain: 1.6, dropSpeed: 600, width: 2, phasePerCol: 0.7 };

export const CRYSTAL = { size: 26 };
export const TEAL = { size: 30 };
export const GOAL = { w: 44, h: 64 };

export const RULES = {
  startLives: 3,
  maxLives: 9,
  crystalsPerLife: 5,
  introTime: 1.4,
  dyingTime: 1.0,
  fallLimit: 200,
};

export const CAMERA = { anchor: 0.4, lookahead: 60, smoothing: 8 };
export const BOIL = { fps: 6, jitter: 1.2 };

export const COLORS = {
  paper: '#FBFCFF',
  gridMinor: '#E3ECFA',
  gridMajor: '#CCDBF3',
  ink: '#2340A8',
  inkSoft: '#9FB2E3',
  margin: '#EF8A8F',
  desk: '#D9E3F2',
  chicken: '#FFFDF5',
  chickenWing: '#F3EAD6',
  comb: '#E5484D',
  beak: '#F59E0B',
  carrot: '#FF8A3D',
  leaves: '#3FAE49',
  zombie: '#9CC28A',
  zombieStripe: '#6F9A5E',
  zombieMouth: '#3B2F4A',
  bee: '#FFD84D',
  beeWing: 'rgba(236, 243, 255, 0.6)',
  teeth: '#FFFFFF',
  eyeWhite: '#FFFFFF',
  crystal: '#F43F5E',
  crystalLight: '#FDA4AF',
  goal: '#22C55E',
  goalLight: '#BBF7D0',
  grass: '#8BD17C',
  dirt: '#F0DDB5',
  platform: '#F7C873',
  sign: '#FFF1C1',
  heart: '#E5484D',
  star: '#FFD84D',
  confetti: ['#F43F5E', '#22C55E', '#FFD84D', '#2340A8', '#FF8A3D', '#9FB2E3'],
  skyWash: '#ECE8FA',
  cloud: '#FFFFFF',
  cloudShade: '#DCE4F7',
  rainCloud: '#B9C3DD',
  rainCloudDark: '#8E9AC0',
  rain: '#5B7BD5',
  starEnemy: '#FFC83D',
  bat: '#7C6AA6',
  batWing: '#B7A9D9',
  moon: '#FFF1A8',
  moonCheek: '#F9A8B8',
  castleWash: '#F3EEE6',
  libraryWash: '#F2ECDF',
  kitchenWash: '#F6EEE3',
  dungeonWash: '#E8E6EE',
  throneWash: '#F7EEF1',
  carpet: '#C2344B',
  stone: '#D5CFDB',
  stoneShade: '#BDB5C7',
  wood: '#D9A066',
  banner: '#E0576B',
  torch: '#FF9F1C',
  windowSky: '#4A4F8C',
  rat: '#A39BAE',
  ratEar: '#F9A8B8',
  ghost: 'rgba(255, 255, 255, 0.82)',
  ghostShade: '#DCE4F7',
  bone: '#F6F0DF',
  spider: '#3F3656',
  spiderGlow: '#FF8A3D',
  fireball: '#FF7A1A',
  fireCore: '#FFD84D',
  portal: '#8B5CF6',
  portalLight: '#DDD6FE',
  shield: 'rgba(125, 211, 252, 0.35)',
  shieldInk: '#38BDF8',
  crown: '#FFC83D',
  princessCape: '#F9A8D4',
  seaWash: '#E3F3F8',
  seaDeep: '#C7E6F0',
  seaFloor: '#F2E2B8',
  seaFloorShade: '#DCC68E',
  coral: '#F28B82',
  coralLight: '#FBC4BE',
  weed: '#4CB782',
  dolphin: '#7FB3E6',
  dolphinBelly: '#E6F1FB',
  fish: '#FF9F43',
  fishFin: '#FFD08A',
  shark: '#6B7FA3',
  sharkBelly: '#D9E1EE',
  shell: '#F9C9D4',
  shellRidge: '#E58AA3',
  bubble: 'rgba(186, 230, 253, 0.45)',
  bubbleInk: '#38BDF8',
  crab: '#EF6B4A',
  pearl: '#FFF7E6',
  pearlShine: '#FFFFFF',
  teal: '#14B8A6',
  tealLight: '#99F6E4',
  sand: '#EAD7A1',
  forestWash: '#EBF5E4',
  pine: '#2FA05E',
  oak: '#5CBF6B',
  forestFar: '#BFE3C5',
  forestFarTrunk: '#EBDCC4',
  bush: '#4CB782',
  berry: '#E5484D',
  blush: '#F9A8B8',
  rabbit: '#E8E3F0',
  deer: '#E3B27A',
  deerFar: '#C99660',
  deerBelly: '#F6E3C5',
  hoof: '#5A3E26',
  antler: '#EBD3A5',
  snake: '#4CB782',
  cone: '#B8803F',
  coneScale: '#6E4524',
  coneLight: '#E7BC7A',
  monkey: '#8B5E3C',
  monkeyFace: '#E8C9A0',
  monkeyBubble: '#FF8A3D',
  monkeyBubbleFill: 'rgba(255, 138, 61, 0.28)',
  dress: '#B7A9D9',
  hair: '#E5E7EB',
  skin: '#F6D5B5',
  ball: '#F9A8D4',
  houseWall: '#F3EEE6',
  roof: '#E0576B',
  windowGlass: '#BFD7F2',
  worm: '#7B6CF6',
  wormMark: '#B3A8FA',
  microbe: '#A3D977',
  microbeShade: '#7FBF55',
  microbeTall: '#F59AB8',
  microbeTallShade: '#E57BA0',
  meteor: '#B39B7D',
  meteorPit: '#7A6650',
  plasma: '#8CF5C9',
  plasmaGlow: 'rgba(140, 245, 201, 0.35)',
  laser: '#FF4D6D',
  laserCore: '#FFE4EA',
  alien: '#6CCB7A',
  alienShade: '#4FA85E',
  saucer: '#C9CFDD',
  saucerGlass: 'rgba(186, 230, 253, 0.55)',
  squadHead: '#C084FC',
  squadVisor: 'rgba(255, 255, 255, 0.28)',
  slab: '#BDB4D6',
  rocketHatch: '#E3E8F2',
  spaceWash: '#EDE8FB',
  spaceWashTop: '#C9BEEE',
  spaceGridMinor: '#D9D2F2',
  spaceGridMajor: '#C6BCEA',
  spaceStar: '#FFE58A',
  moonRock: '#D5CFE6',
  planetMint: '#9FD3C7',
  planetMintShade: '#7BBFB0',
};
