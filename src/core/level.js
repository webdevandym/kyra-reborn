import { TILE, ROWS, SPIDER, BUBBLE } from '../config.js';

const TILE_KINDS = { '#': 'solid', '=': 'oneway' };
const ENEMY_CHARS = {
  c: 'carrot',
  Z: 'zombie',
  p: 'propeller',
  b: 'bee',
  '*': 'star',
  v: 'bat',
  m: 'rat',
  g: 'ghost',
  s: 'skeleton',
  S: 'spider',
  d: 'dolphin',
  f: 'fish',
  H: 'shark',
  a: 'rabbit',
  e: 'deer',
  n: 'snake',
  w: 'snake',
  M: 'monkey',
  W: 'worm',
  x: 'microbe',
  X: 'microbe',
  B: 'redball',
  Y: 'redball',
  A: 'alien',
};
const KNOWN_CHARS = new Set(['.', '#', '=', 'C', 'c', 'Z', 'p', 'b', 'r', 'G', '*', 'v', 'R', '~', 'm', 'g', 's', 'S', 'O', 'K', 'D', 'd', 'f', 'H', 'o', 'T', 'P', 'V']);
const FOREST_CHARS = new Set(['a', 'e', 'n', 'w', 'M', 'U']);
const SPACE_CHARS = new Set(['W', 'x', 'X', 'B', 'Y', 'A', 'Q', 'F', '@']);
const THEMES = new Set(['meadow', 'sky', 'castle', 'sea', 'forest', 'space']);
const SAUCER_FLAT_TILES = 3;
const BUBBLE_CLEARANCE_TILES = 4;
export const ROOM_KINDS = ['hall', 'library', 'kitchen', 'dungeon', 'throne'];

export function parseLevel(def) {
  const { id, map } = def;
  const theme = def.theme ?? 'meadow';
  if (!THEMES.has(theme)) throw new Error(`${id}: unknown theme '${theme}'`);
  if (!Array.isArray(map) || map.length !== ROWS) {
    throw new Error(`${id}: map must have exactly ${ROWS} rows`);
  }
  const cols = map[0].length;
  const tiles = [];
  const enemies = [];
  const crystals = [];
  const rainClouds = [];
  const movers = [];
  const bubbles = [];
  const teals = [];
  const pearls = [];
  let spawn = null;
  let goal = null;
  let portal = null;
  const portals = [];
  const savepoints = [];
  const steps = [];
  const planets = [];
  let saucer = null;
  let house = null;
  let checkpoint = null;
  const doors = [];

  map.forEach((line, row) => {
    if (line.length !== cols) {
      throw new Error(`${id}: row ${row} has ${line.length} columns, expected ${cols}`);
    }
    const tileRow = [];
    [...line].forEach((ch, col) => {
      const themed = (theme === 'forest' && FOREST_CHARS.has(ch)) || (theme === 'space' && SPACE_CHARS.has(ch));
      if (!KNOWN_CHARS.has(ch) && !themed) throw new Error(`${id}: unknown character '${ch}' at ${col},${row}`);
      tileRow.push(TILE_KINDS[ch] ?? 'empty');
      const feet = { x: (col + 0.5) * TILE, y: (row + 1) * TILE };
      if (ch === 'C') {
        if (spawn) throw new Error(`${id}: more than one chicken start 'C'`);
        spawn = feet;
      } else if (ch === 'G') {
        if (goal) throw new Error(`${id}: more than one green crystal 'G'`);
        goal = feet;
      } else if (ch === 'O' && (theme === 'forest' || theme === 'space')) {
        portals.push(feet);
      } else if (ch === 'O') {
        if (portal) throw new Error(`${id}: more than one portal 'O'`);
        portal = feet;
      } else if (ch === 'U') {
        if (house) throw new Error(`${id}: more than one house 'U'`);
        house = feet;
      } else if (ch === 'K' && theme === 'space') {
        savepoints.push(feet);
      } else if (ch === 'K') {
        if (checkpoint) throw new Error(`${id}: more than one checkpoint 'K'`);
        checkpoint = feet;
      } else if (ch === 'D') {
        doors.push(feet);
      } else if (ENEMY_CHARS[ch]) {
        const spec = { kind: ENEMY_CHARS[ch], ...feet };
        if (ch === 'd' || ch === 'f') spec.swim = !'#='.includes(map[row + 1]?.[col] ?? '#');
        if (ch === 'w' || ch === 'Y') spec.fly = true;
        if (ch === 'x') spec.shape = 'square';
        if (ch === 'X') spec.shape = 'tall';
        enemies.push(spec);
      } else if (ch === 'Q') {
        if (saucer) throw new Error(`${id}: more than one saucer 'Q'`);
        saucer = feet;
      } else if (ch === '@') {
        planets.push({ id: `${col},${row}`, col, x: feet.x, restY: (row + 0.5) * TILE });
      } else if (ch === 'F' && line[col - 1] !== 'F') {
        let end = col;
        while (line[end] === 'F') end++;
        const len = end - col;
        if (len < 2 || len > 3) throw new Error(`${id}: falling step at ${col},${row} must be 2–3 tiles`);
        steps.push({ id: `${col},${row}`, col, row, x: col * TILE, y: row * TILE, w: len * TILE });
      } else if (ch === 'o') {
        bubbles.push({ id: `${col},${row}`, x: feet.x, y: (row + 0.5) * TILE });
      } else if (ch === 'T') {
        teals.push({ id: `${col},${row}`, x: feet.x, y: (row + 0.5) * TILE });
      } else if (ch === 'P') {
        pearls.push({ id: `${col},${row}`, ...feet });
      } else if (ch === 'r') {
        crystals.push({ id: `${col},${row}`, x: feet.x, y: (row + 0.5) * TILE });
      } else if (ch === 'R') {
        rainClouds.push({ id: `${col},${row}`, col, row, x: (col + 0.5) * TILE, y: (row + 0.5) * TILE });
      } else if ((ch === '~' || ch === 'V') && line[col - 1] !== ch) {
        let end = col;
        while (line[end] === ch) end++;
        const len = end - col;
        if (len < 2 || len > 4) {
          throw new Error(`${id}: moving ${ch === '~' ? 'cloud' : 'lift'} at ${col},${row} must be 2–4 tiles`);
        }
        movers.push({ id: `${col},${row}`, col, row, axis: ch === '~' ? 'x' : 'y', width: len * TILE, x: col * TILE, y: row * TILE });
      }
    });
    tiles.push(tileRow);
  });

  portals.sort((a, b) => a.x - b.x);
  savepoints.sort((a, b) => a.x - b.x);
  steps.sort((a, b) => a.x - b.x);
  if (!spawn) throw new Error(`${id}: missing chicken start 'C'`);
  if (!goal) throw new Error(`${id}: missing green crystal 'G'`);
  if (theme === 'sea' && !enemies.some((e) => e.kind === 'shark')) throw new Error(`${id}: a sea level needs a shark 'H'`);
  if (theme === 'castle') {
    if (enemies.filter((e) => e.kind === 'spider').length !== 1) throw new Error(`${id}: a castle level needs exactly one spider 'S'`);
    if (!portal) throw new Error(`${id}: a castle level needs a portal 'O'`);
    if (!checkpoint) throw new Error(`${id}: a castle level needs a checkpoint 'K'`);
  }

  const level = {
    id,
    nameKey: `levels.${id}.name`,
    theme,
    difficulty: def.difficulty ?? 1,
    cols,
    rows: ROWS,
    width: cols * TILE,
    height: ROWS * TILE,
    tiles,
    rooms: roomsOf(tiles, cols, def.rooms, id),
    spawn,
    goal,
    portal,
    portals,
    savepoints,
    house,
    checkpoint,
    doors,
    enemies,
    crystals,
    rainClouds,
    movers,
    bubbles,
    teals,
    pearls,
    steps,
    planets,
    saucer,
    signs: [],
  };
  markGuards(level);
  if (theme === 'forest') validateForest(level);
  if (theme === 'space') validateSpace(level);
  for (const door of doors) {
    if (roomIndex(level, door.x) === level.rooms.length - 1) throw new Error(`${id}: the door at column ${Math.floor(door.x / TILE)} has no room after it`);
  }
  level.signs = (def.signs ?? []).map((sign) => ({
    col: sign.col,
    key: sign.key,
    textKey: `levels.${id}.signs.${sign.key}`,
    x: (sign.col + 0.5) * TILE,
    y: solidTop(level, sign.col),
  }));
  return level;
}

function validateForest(level) {
  const { id, rooms, enemies, checkpoint, portals } = level;
  if (rooms.length !== 3) throw new Error(`${id}: a forest level needs exactly three rooms`);
  const snakes = enemies.filter((e) => e.kind === 'snake');
  if (snakes.length !== 3) throw new Error(`${id}: a forest level needs exactly three snakes 'n' or 'w'`);
  if (!rooms.every((_, i) => snakes.filter((e) => roomIndex(level, e.x) === i).length === 1)) {
    throw new Error(`${id}: a forest level needs exactly one snake in each room`);
  }
  const monkeys = enemies.filter((e) => e.kind === 'monkey');
  if (monkeys.length !== 1) throw new Error(`${id}: a forest level needs exactly one monkey 'M'`);
  if (roomIndex(level, monkeys[0].x) !== 1) throw new Error(`${id}: the monkey 'M' must be in the second room`);
  if (!checkpoint) throw new Error(`${id}: a forest level needs a checkpoint 'K'`);
  if (roomIndex(level, checkpoint.x) !== 1) throw new Error(`${id}: the checkpoint 'K' must be in the second room`);
  if (checkpoint.x !== rooms[1].left + 1.5 * TILE) {
    throw new Error(`${id}: the checkpoint 'K' must stand 1.5 tiles inside the second room, where the first portal drops the chicken`);
  }
  if (tileAt(level, Math.floor(checkpoint.x / TILE), checkpoint.y / TILE) !== 'solid') {
    throw new Error(`${id}: the checkpoint 'K' must stand on solid ground`);
  }
  if (portals.length !== 2) throw new Error(`${id}: a forest level needs exactly two portals 'O'`);
  if (portals.some((portal, i) => roomIndex(level, portal.x) !== i)) {
    throw new Error(`${id}: a forest level needs one portal 'O' in the first room and one in the second room`);
  }
}

function validateSpace(level) {
  const { id, rooms, enemies, portals, savepoints, saucer, goal, steps, planets, bubbles, teals } = level;
  const needs = (ok, message) => {
    if (!ok) throw new Error(`${id}: ${message}`);
  };
  const roomOf = (x) => roomIndex(level, x);
  const solidAt = (x, y) => tileAt(level, Math.floor(x / TILE), y / TILE) === 'solid';

  needs(rooms.length === 3, 'a space level needs exactly three rooms');
  const balls = enemies.filter((e) => e.kind === 'redball');
  needs(balls.length === 2, "a space level needs exactly two red balls 'B' or 'Y'");
  needs(
    [0, 1, 2].every((i) => balls.filter((e) => roomOf(e.x) === i).length === (i < 2 ? 1 : 0)),
    'a space level needs one red ball in each of the first two rooms and none in the third',
  );
  needs(
    balls.every((e) => {
      const room = rooms[roomOf(e.x)];
      const col = Math.floor(e.x / TILE);
      return col !== room.left / TILE && col !== room.right / TILE - 1;
    }),
    'a red ball must not stand in the first or last column of a room',
  );
  needs(portals.length === 2, "a space level needs exactly two portals 'O'");
  needs(portals.every((portal, i) => roomOf(portal.x) === i), "a space level needs one portal 'O' in the first room and one in the second room");
  const aliens = enemies.filter((e) => e.kind === 'alien');
  needs(aliens.length === 1, "a space level needs exactly one alien 'A'");
  needs(roomOf(aliens[0].x) === 1, "the alien 'A' must be in the second room");
  needs(savepoints.length === 2, "a space level needs exactly two savepoints 'K'");
  needs(
    savepoints.every((point, i) => point.x === rooms[i + 1].left + 1.5 * TILE),
    "the savepoints 'K' must stand 1.5 tiles inside the second and third rooms, where the portals drop the chicken",
  );
  needs(savepoints.every((point) => solidAt(point.x, point.y)), "each savepoint 'K' must stand on solid ground");
  needs(saucer, "a space level needs a squad saucer 'Q'");
  needs(roomOf(saucer.x) === 2, "the squad saucer 'Q' must be in the third room");
  needs(roomOf(goal.x) === 2, "the goal 'G' must be in the third room");
  needs(
    Array.from({ length: 2 * SAUCER_FLAT_TILES + 1 }, (_, i) => solidAt(saucer.x + (i - SAUCER_FLAT_TILES) * TILE, saucer.y)).every(Boolean),
    `the squad saucer 'Q' needs solid ground under it and ${SAUCER_FLAT_TILES} tiles either side`,
  );
  needs(planets.every((planet) => roomOf(planet.x) === 0), "the ringed planets '@' must be in the first room");
  needs(bubbles.length === 1 && teals.length === 1, "a space level needs exactly one bubble 'o' and one shield crystal 'T'");
  needs(roomOf(bubbles[0].x) === 0 && roomOf(teals[0].x) === 0, "the bubble 'o' and the shield crystal 'T' must be in the first room");
  if (steps.length > 0) validateSteps(level, needs, roomOf);
}

function validateSteps(level, needs, roomOf) {
  const { steps, bubbles } = level;
  needs(
    steps.length === 2 && steps.every((step) => roomOf(step.x) === 0 && roomOf(step.x + step.w - 1) === 0),
    "the falling steps 'F' need exactly two runs, both in the first room",
  );
  const bottom = level.rows - 1;
  const open = (col) => tileAt(level, col, bottom) === 'empty';
  let first = Math.min(...steps.map((step) => step.col));
  let last = Math.max(...steps.map((step) => step.col + step.w / TILE - 1));
  for (let col = first; col <= last; col++) needs(open(col), "the falling steps 'F' must stand over a pit");
  while (open(first - 1)) first--;
  while (open(last + 1)) last++;
  const top = Math.min(...steps.map((step) => step.row));
  for (let row = top + 1; row <= bottom; row++) {
    for (let col = first; col <= last; col++) {
      needs(tileAt(level, col, row) === 'empty', "a fall from the falling steps 'F' must cost a life: the pit must be empty below the highest step");
    }
  }
  const stairsEnd = Math.max(...steps.map((step) => step.x + step.w));
  const reach = bubbles[0].x - BUBBLE.range * TILE - BUBBLE.size / 2;
  needs(reach >= stairsEnd + BUBBLE_CLEARANCE_TILES * TILE, `the bubble 'o' must stay ${BUBBLE_CLEARANCE_TILES} tiles clear of the falling steps 'F', counting its drift`);
}

function roomsOf(tiles, cols, kinds, id) {
  const wall = (col) => tiles.every((row) => row[col] === 'solid');
  const rooms = [];
  for (let col = 0; col < cols; col++) {
    if (wall(col)) continue;
    const start = col;
    while (col < cols && !wall(col)) col++;
    rooms.push({ left: start * TILE, right: col * TILE, kind: null });
  }
  if (kinds === undefined) return rooms;
  if (!Array.isArray(kinds) || kinds.length !== rooms.length) throw new Error(`${id}: 'rooms' must name one kind for each of the ${rooms.length} rooms`);
  kinds.forEach((kind, i) => {
    if (!ROOM_KINDS.includes(kind)) throw new Error(`${id}: unknown room kind '${kind}'`);
    rooms[i].kind = kind;
  });
  if (kinds[kinds.length - 1] !== 'throne') throw new Error(`${id}: the last room must be the 'throne' room`);
  return rooms;
}

function markGuards(level) {
  const spider = level.enemies.find((e) => e.kind === 'spider');
  if (!spider) return;
  const room = roomAt(level, spider.x);
  const side = level.spawn.x < spider.x ? -1 : 1;
  for (const e of level.enemies) {
    if (e.kind !== 'rat') continue;
    const cols = (e.x - spider.x) / TILE;
    const inLane = Math.sign(cols) === side && Math.abs(cols) <= SPIDER.maxRange;
    if (inLane && roomAt(level, e.x) === room) e.guard = true;
  }
}

export function roomIndex(level, x) {
  return level.rooms.indexOf(roomAt(level, x));
}

export function roomAt(level, x) {
  let nearest = level.rooms[0];
  let best = Infinity;
  for (const room of level.rooms) {
    if (x >= room.left && x < room.right) return room;
    const dist = x < room.left ? room.left - x : x - room.right;
    if (dist < best) {
      best = dist;
      nearest = room;
    }
  }
  return nearest;
}

export function tileAt(level, col, row) {
  if (col < 0 || col >= level.cols) return 'solid';
  if (row < 0) return 'empty';
  if (row >= level.rows) return 'empty';
  return level.tiles[row][col];
}

export function solidTop(level, col) {
  let open = false;
  for (let row = 0; row < level.rows; row++) {
    const solid = tileAt(level, col, row) === 'solid';
    if (solid && open) return row * TILE;
    if (!solid) open = true;
  }
  return level.height;
}
