import { MONKEY } from '../config.js';
import { recipe } from './recipe.js';
import { chaser, chase, reportChase, startArriving as arriveAs } from './parts/chase.js';
import { livesState, severalLives } from './parts/toughness.js';

const MONKEY_CHASE = { ...MONKEY, arriveTiles: 4, event: 'monkeyState' };

export const monkey = recipe({
  body: chaser(MONKEY_CHASE),
  parts: [() => livesState(MONKEY)],
  update: chase(MONKEY_CHASE),
  onStomp: severalLives(MONKEY, { onHit: reportChase(MONKEY_CHASE) }),
});

export const startArriving = (e) => arriveAs(e, MONKEY_CHASE);
