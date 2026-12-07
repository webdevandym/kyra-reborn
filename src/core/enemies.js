import { TILE, CARROT, ZOMBIE, PROPELLER, BEE, RULES, STAR, BAT, RAT, SKELETON, GHOST, SPIDER, FIREBALL, BONE, DOLPHIN, FISH, SHARK, SHELL, RABBIT, DEER, SNAKE, CONE, WORM, MICROBE, REDBALL, METEOR } from '../config.js';
import { roomAt } from './level.js';
import { volleyState, volleys, stompShooter } from './shooter.js';
import { monkey } from './monkey.js';
import { grandma } from './grandma.js';
import { alien } from './alien.js';
import { squad } from './squad.js';
import { recipe, inRoom, chain } from './recipe.js';
import { walker, still, baseEnemy } from './parts/body.js';
import { patrol, withDizzy, flyer, hover, bobIfFlying, swimOrWalk, swooper, swoop, shyGhost, shyFloat, hopState, hops } from './parts/moves.js';
import { defeat, oneHit, shrinkState, shrinks, twoLivesState, twoLives } from './parts/toughness.js';
import { aimedShot, sidewaysShot } from './parts/shots.js';
import { lobState, lobsBones, resetLob } from './parts/lob.js';

const carrot = recipe({
  body: walker(CARROT),
  update: patrol,
  onStomp: oneHit,
});

const rat = recipe({
  body: walker(RAT),
  parts: [(e, spec) => ({ guard: Boolean(spec.guard) })],
  update: patrol,
  onStomp: oneHit,
});

const zombie = recipe({
  body: walker({ w: ZOMBIE.bigW, h: ZOMBIE.bigH, speed: ZOMBIE.bigSpeed }),
  parts: [shrinkState],
  update: withDizzy(patrol),
  onStomp: shrinks(ZOMBIE),
});

const star = recipe({
  body: walker(STAR),
  parts: [twoLivesState],
  update: withDizzy(patrol),
  onStomp: twoLives(STAR),
});

const rabbit = recipe({
  body: walker(RABBIT),
  update: patrol,
  onStomp: oneHit,
});

const deer = recipe({
  body: walker(DEER),
  parts: [twoLivesState],
  update: withDizzy(patrol),
  onStomp: twoLives(DEER),
});

const skeleton = recipe({
  body: walker(SKELETON),
  parts: [twoLivesState, lobState(SKELETON)],
  update: inRoom(lobsBones(SKELETON, BONE, withDizzy(patrol))),
  onStomp: twoLives(SKELETON, { onHit: resetLob(SKELETON) }),
});

const propeller = recipe({
  body: flyer(PROPELLER),
  update: hover,
  onStomp: oneHit,
});

const bee = recipe({
  body: flyer(BEE),
  update: hover,
  onStomp: oneHit,
});

const bat = recipe({
  body: swooper(BAT),
  update: swoop(BAT),
  onStomp: oneHit,
});

const ghost = recipe({
  body: shyGhost(GHOST),
  update: inRoom(shyFloat(GHOST)),
  onStomp: oneHit,
});

const SPIDER_RULES = {
  cfg: SPIDER,
  minVolley: 1,
  maxVolley: 3,
  inRange(e, level, player) {
    const reach = Math.abs(player.x - e.x);
    return !player.dead && roomAt(level, player.x) === e.room && reach >= SPIDER.minRange * TILE && reach <= SPIDER.maxRange * TILE;
  },
  shoot: (e) => sidewaysShot(e, 'fireball', FIREBALL),
};

const spider = recipe({
  body: still(SPIDER),
  parts: [volleyState(SPIDER_RULES), () => ({ room: null })],
  update: inRoom(volleys(SPIDER_RULES)),
  onStomp: (e) => stompShooter(e, SPIDER, defeat),
});

const swimmer = (cfg) => {
  const swimming = flyer({ ...cfg, range: cfg.swimRange });
  const walking = walker(cfg);
  return (spec) => (spec.swim ? swimming(spec) : walking(spec));
};

const swimFlag = (e, spec) => ({ swim: Boolean(spec.swim) });

const dolphin = recipe({
  body: swimmer(DOLPHIN),
  parts: [twoLivesState, swimFlag],
  update: withDizzy(swimOrWalk),
  onStomp: twoLives(DOLPHIN),
});

const fish = recipe({
  body: swimmer(FISH),
  parts: [swimFlag],
  update: swimOrWalk,
  onStomp: oneHit,
});

const sharkOverhead = (e, player) => Math.abs(player.x - e.x) <= SHARK.overhead * TILE && player.y < e.y - e.h;

const SHARK_RULES = {
  cfg: SHARK,
  minVolley: 2,
  maxVolley: 4,
  inRange: (e, level, player) => !player.dead && Math.abs(player.x - e.x) <= SHARK.maxRange * TILE,
  overhead: (e, level, player) => sharkOverhead(e, player),
  shoot(e, player) {
    if (sharkOverhead(e, player)) return { kind: 'shell', x: e.x, y: e.y - e.h - SHELL.size / 2, vx: 0, vy: -SHELL.speed };
    return { ...sidewaysShot(e, 'shell', SHELL), vy: 0 };
  },
};

const shark = recipe({
  body: still(SHARK),
  parts: [volleyState(SHARK_RULES)],
  update: volleys(SHARK_RULES),
  onStomp: (e) => stompShooter(e, SHARK, defeat),
});

const aimedVolleyer = (cfg, shotKind, shotCfg) => {
  const rules = {
    cfg,
    minVolley: 1,
    maxVolley: 3,
    inRange(e, level, player) {
      const rows = Math.abs(player.y - player.h / 2 - (e.y - e.h / 2)) / TILE;
      return !player.dead && roomAt(level, player.x) === e.room && Math.abs(player.x - e.x) <= cfg.maxRange * TILE && rows <= cfg.reachRows;
    },
    overhead: (e, level, player) => player.y < e.y - e.h && Math.abs(player.x - e.x) <= cfg.overhead * TILE,
    shoot: (e, player) => aimedShot(e, player, shotKind, shotCfg),
  };
  const floating = flyer({ ...cfg, speed: 0, range: 0 });
  const sitting = still(cfg);
  return recipe({
    body: (spec) => (spec.fly ? floating(spec) : sitting(spec)),
    parts: [volleyState(rules), (e, spec) => ({ room: null, fly: Boolean(spec.fly) })],
    update: inRoom(chain(bobIfFlying, volleys(rules))),
    onStomp: (e) => stompShooter(e, cfg, defeat),
  });
};

const snake = aimedVolleyer({ ...SNAKE, reachRows: 8 }, 'cone', CONE);
const redball = aimedVolleyer(REDBALL, 'meteor', METEOR);

const worm = recipe({
  body: walker(WORM),
  update: patrol,
  onStomp: oneHit,
});

const microbe = recipe({
  body(spec) {
    const shape = spec.shape ?? 'square';
    return { ...baseEnemy(spec, MICROBE[shape].w, MICROBE[shape].h, MICROBE.bigSpeed), shape };
  },
  parts: [shrinkState, hopState(MICROBE)],
  update: withDizzy(chain(hops(MICROBE), patrol)),
  onStomp: shrinks(MICROBE),
});

export const ENEMY_KINDS = {
  dolphin,
  fish,
  shark,
  carrot,
  zombie,
  propeller,
  bee,
  star,
  bat,
  rat,
  skeleton,
  ghost,
  spider,
  rabbit,
  deer,
  snake,
  monkey,
  grandma,
  worm,
  microbe,
  redball,
  alien,
  squad,
};

export function createEnemy(spec) {
  const kind = ENEMY_KINDS[spec.kind];
  if (!kind) throw new Error(`unknown enemy kind '${spec.kind}'`);
  return kind.create(spec);
}

export function updateEnemy(e, dt, level, player = null) {
  const shot = ENEMY_KINDS[e.kind].update(e, dt, level, player) ?? null;
  if (e.y > level.height + RULES.fallLimit) e.alive = false;
  return shot;
}

export function stompEnemy(e) {
  return ENEMY_KINDS[e.kind].onStomp(e);
}
