import { TILE, ALIEN, PLASMA } from '../config.js';
import { roomAt } from './level.js';
import { recipe, chain } from './recipe.js';
import { volleyState, volleyTick, volleyWeapon, calmVolley } from './shooter.js';
import { chaser, chase, wake, startArriving, reportChase } from './parts/chase.js';
import { hopState, hops } from './parts/moves.js';
import { livesState, severalLives } from './parts/toughness.js';
import { aimedShot } from './parts/shots.js';

export const ALIEN_CHASE = { ...ALIEN, arriveTiles: 4, event: 'alienState' };

export const ALIEN_RULES = {
  cfg: ALIEN,
  minVolley: 1,
  maxVolley: 3,
  inRange(e, level, player) {
    const rows = Math.abs(player.y - player.h / 2 - (e.y - e.h / 2)) / TILE;
    return !player.dead && roomAt(level, player.x) === roomAt(level, e.x) && Math.abs(player.x - e.x) <= ALIEN.maxRange * TILE && rows <= ALIEN.reachRows;
  },
  overhead: (e, level, player) => player.y < e.y - e.h && Math.abs(player.x - e.x) <= ALIEN.overhead * TILE,
  shoot: (e, player) => aimedShot(e, player, 'plasma', PLASMA),
};

const plasmaWeapon = volleyWeapon(ALIEN_RULES);

function plasma(e, dt, level, player) {
  if (e.mode === 'awake' && !e.hidden && e.dizzy === 0) return volleyTick(e, dt, level, player, ALIEN_RULES);
  plasmaWeapon.idle(e);
  return null;
}

const chaseAlien = chase(ALIEN_CHASE);

function chaseAndCalm(e, dt, level, player) {
  const arriving = e.mode === 'arriving';
  chaseAlien(e, dt, level, player);
  if (arriving && e.mode === 'awake') calmVolley(e, ALIEN);
}

const reportAlien = reportChase(ALIEN_CHASE);

export const alien = recipe({
  body: chaser(ALIEN_CHASE),
  parts: [livesState(ALIEN), volleyState(ALIEN_RULES), hopState(ALIEN)],
  update: chain(hops(ALIEN), chaseAndCalm, plasma),
  onStomp: severalLives(ALIEN, {
    onHit(e, result) {
      reportAlien(e, result);
      calmVolley(e, ALIEN);
    },
  }),
});

export const alienArrives = (e) => startArriving(e, ALIEN_CHASE);

export const napBySaucer = (level) => ({ x: level.saucer.x - ALIEN.napTiles * TILE, y: level.saucer.y });

export function alienFollows(e) {
  if (e.mode === 'asleep') wake(e, ALIEN_CHASE);
  if (e.alive) alienArrives(e);
}
