import { GRANDMA, STICK, BALL } from '../config.js';
import { recipe } from './recipe.js';
import { fighter, holdSpan } from './parts/span.js';
import { stickState, sticksThenBalls, resetThrow } from './parts/sticks.js';
import { livesState, severalLives } from './parts/toughness.js';

const GRANDMA_FIGHT = { ...GRANDMA, keepTiles: 4, giveUp: 1, arrive: 0.5 };

export const grandma = recipe({
  body: fighter(GRANDMA_FIGHT),
  parts: [() => livesState(GRANDMA), () => stickState(GRANDMA)],
  update: holdSpan(GRANDMA_FIGHT, sticksThenBalls(GRANDMA_FIGHT, STICK, BALL)),
  onStomp: severalLives(GRANDMA, { onHit: resetThrow(GRANDMA) }),
});
