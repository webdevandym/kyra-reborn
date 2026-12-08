import { TILE, SQUAD, LASER } from '../config.js';
import { applyGravity, moveAndCollide } from './physics.js';
import { recipe } from './recipe.js';
import { volleyState, volleyWeapon, calmVolley } from './shooter.js';
import { fighter, holdSpan } from './parts/span.js';
import { reportChase } from './parts/chase.js';
import { livesState, severalLives } from './parts/toughness.js';
import { aimedShot } from './parts/shots.js';

export const SQUAD_RULES = {
  cfg: SQUAD,
  minVolley: 1,
  maxVolley: 3,
  inRange: (e, level, player) => Math.abs(player.x - e.x) <= SQUAD.maxRange * TILE,
  overhead: (e, level, player) => player.y < e.y - e.h && Math.abs(player.x - e.x) <= SQUAD.overhead * TILE,
  shoot: (e, player) => aimedShot(e, player, 'laser', LASER),
};

const fight = holdSpan(SQUAD, volleyWeapon(SQUAD_RULES));
const reportSquad = reportChase({ event: 'squadState' });
const squadBody = fighter(SQUAD);

function emerge(e, dt, level) {
  applyGravity(e, dt);
  moveAndCollide(e, dt, level);
  e.anim += dt;
  if (!e.onGround) return null;
  e.emerging = false;
  e.inert = false;
  e.span = null;
  e.room = null;
  return null;
}

export function emergeFrom(e, side) {
  e.emerging = true;
  e.inert = true;
  e.vy = -SQUAD.jump;
  e.vx = side * SQUAD.speed;
  e.dir = side;
}

export const squad = recipe({
  body: (spec) => ({ ...squadBody(spec), pending: [], emerging: false }),
  parts: [livesState(SQUAD), volleyState(SQUAD_RULES)],
  update: (e, dt, level, player) => (e.emerging ? emerge(e, dt, level) : fight(e, dt, level, player)),
  onStomp: severalLives(SQUAD, {
    onHit(e, result) {
      reportSquad(e, result);
      calmVolley(e, SQUAD);
    },
  }),
});
