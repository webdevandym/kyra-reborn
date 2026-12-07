import { RULES, MONKEY, ALIEN, SQUAD } from '../config.js';
import { parseLevel } from './level.js';
import { createWorld } from './world.js';

const sleepingMonkey = () => ({ state: 'asleep', lives: MONKEY.lives });
const sleepingAlien = () => ({ state: 'asleep', lives: ALIEN.lives });
const freshSquad = () => ({ beaten: 0, lives: SQUAD.lives });

export function createGame(levelDefs, { best = 0 } = {}) {
  const levels = levelDefs.map(parseLevel);
  let queue = [];

  const game = {
    levels,
    state: 'title',
    levelIndex: 0,
    selectedIndex: 0,
    lives: RULES.startLives,
    points: 0,
    collected: new Set(),
    checkpoint: null,
    monkey: sleepingMonkey(),
    alien: sleepingAlien(),
    squad: freshSquad(),
    world: createWorld(levels[0]),
    timer: 0,
    levelTime: 0,
    best,

    get level() {
      return levels[game.levelIndex];
    },

    levelCrystals() {
      return { got: game.collected.size, total: game.level.crystals.length };
    },

    newGame() {
      game.lives = RULES.startLives;
      game.points = 0;
      enterLevel(game.selectedIndex);
    },

    selectLevel(index) {
      if (game.state !== 'title' || !Number.isInteger(index)) return false;
      const picked = Math.max(0, Math.min(levels.length - 1, index));
      if (picked === game.selectedIndex) return false;
      game.selectedIndex = picked;
      showPickedLevel();
      return true;
    },

    confirm() {
      if (game.state === 'title' || game.state === 'gameOver' || game.state === 'victory') {
        game.newGame();
      } else if (game.state === 'levelComplete') {
        enterLevel(game.levelIndex + 1);
      }
    },

    togglePause() {
      if (game.state === 'playing') game.state = 'paused';
      else if (game.state === 'paused') game.state = 'playing';
    },

    quitToTitle() {
      game.state = 'title';
      showPickedLevel();
    },

    tick(dt, input) {
      if (game.state === 'intro') {
        game.timer -= dt;
        if (game.timer <= 0) game.state = 'playing';
      } else if (game.state === 'playing') {
        game.levelTime += dt;
        for (const event of game.world.step(dt, input)) handleWorldEvent(event);
      } else if (game.state === 'dying') {
        game.timer -= dt;
        if (game.timer <= 0) finishDying();
      }
      const events = queue;
      queue = [];
      return events;
    },
  };

  const bosses = () => ({ monkey: game.monkey, alien: game.alien, squad: game.squad });

  function forgetBosses() {
    game.monkey = sleepingMonkey();
    game.alien = sleepingAlien();
    game.squad = freshSquad();
  }

  function showPickedLevel() {
    game.levelIndex = game.selectedIndex;
    game.collected = new Set();
    game.checkpoint = null;
    forgetBosses();
    game.world = createWorld(levels[game.selectedIndex], game.collected, bosses());
  }

  function enterLevel(index) {
    game.levelIndex = index;
    game.levelTime = 0;
    game.collected = new Set();
    game.checkpoint = null;
    forgetBosses();
    game.world = createWorld(levels[index], game.collected, bosses());
    game.state = 'intro';
    game.timer = RULES.introTime;
    queue.push({ type: 'levelStart', index });
  }

  function handleWorldEvent(event) {
    queue.push(event);
    if (event.type === 'crystal') {
      game.collected.add(event.id);
      game.points += 1;
      if (game.points % RULES.crystalsPerLife === 0 && game.lives < RULES.maxLives) {
        game.lives += 1;
        queue.push({ type: 'life', x: event.x, y: event.y });
      }
    } else if (event.type === 'hit') {
      game.lives -= 1;
      game.state = 'dying';
      game.timer = RULES.dyingTime;
      queue.push({ type: 'death', livesLeft: game.lives });
    } else if (event.type === 'portal') {
      game.checkpoint = { ...event.to };
    } else if (event.type === 'savepoint') {
      game.checkpoint = { x: event.x, y: event.y };
    } else if (event.type === 'monkeyState') {
      game.monkey = { state: event.state, lives: event.lives };
    } else if (event.type === 'alienState') {
      game.alien = { state: event.state, lives: event.lives };
    } else if (event.type === 'squadState') {
      const { beaten } = game.squad;
      game.squad = event.state === 'dead' ? { beaten: beaten + 1, lives: SQUAD.lives } : { beaten, lives: event.lives };
    } else if (event.type === 'goal') {
      if (game.levelIndex + 1 < levels.length) {
        game.state = 'levelComplete';
        queue.push({ type: 'levelComplete', index: game.levelIndex });
      } else {
        game.state = 'victory';
        game.best = Math.max(game.best, game.points);
        queue.push({ type: 'victory' });
      }
    }
  }

  function finishDying() {
    if (game.lives > 0) {
      game.world = createWorld(game.level, game.collected, { start: game.checkpoint, ...bosses() });
      game.state = 'playing';
      queue.push({ type: 'respawn' });
    } else {
      game.state = 'gameOver';
      game.best = Math.max(game.best, game.points);
      queue.push({ type: 'gameOver' });
    }
  }

  return game;
}
