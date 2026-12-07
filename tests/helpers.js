import { ROWS } from '../src/config.js';
import { parseLevel } from '../src/core/level.js';

export function mapFromBottom(bottomRows) {
  const cols = bottomRows[0].length;
  const empty = '.'.repeat(cols);
  return [...Array(ROWS - bottomRows.length).fill(empty), ...bottomRows];
}

export function testLevel(bottomRows, extra = {}) {
  return parseLevel({ id: 'test', map: mapFromBottom(bottomRows), ...extra });
}

export function runSteps(n, fn) {
  for (let i = 0; i < n; i++) fn(i);
}

export const types = (events) => events.map((e) => e.type);

export const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

const round3 = (n) => String(Math.round(n * 1000) / 1000);

function formatValue(value, strict) {
  if (typeof value === 'number') {
    if (strict && !Number.isFinite(value)) throw new Error(`non-finite number ${value}`);
    return Number.isFinite(value) ? round3(value) : String(value);
  }
  if (typeof value === 'string') return value;
  return JSON.stringify(value, (key, v) => {
    if (typeof v !== 'number') return v;
    if (strict && !Number.isFinite(v)) throw new Error(`non-finite number ${v}`);
    return Number.isFinite(v) ? Number(round3(v)) : String(v);
  });
}

export function recordingContext() {
  const log = [];
  const state = {};
  const record = (name, args) => log.push(`${name}(${args.map((arg) => formatValue(arg, true)).join(',')})`);
  const special = {
    measureText: (text) => {
      record('measureText', [text]);
      return { width: String(text).length * 10 };
    },
    createRadialGradient: (...args) => {
      record('createRadialGradient', args);
      return { addColorStop: (...stop) => record('addColorStop', stop) };
    },
  };
  const ctx = new Proxy(state, {
    get(target, prop) {
      if (typeof prop === 'symbol') return undefined;
      if (prop in special) return special[prop];
      if (prop in target) return target[prop];
      return (...args) => record(prop, args);
    },
    set(target, prop, value) {
      target[prop] = value;
      log.push(`=${String(prop)}:${formatValue(value, false)}`);
      return true;
    },
  });
  return { ctx, log };
}

export function castleMap(bottomRows, walls = []) {
  const cols = bottomRows[0].length;
  const rows = ['#'.repeat(cols), ...Array(ROWS - 1 - bottomRows.length).fill('.'.repeat(cols)), ...bottomRows];
  return rows.map((line) => [...line].map((ch, col) => (walls.includes(col) ? '#' : ch)).join(''));
}

export const SPACE_COLS = 110;
export const SPACE_ROWS = { upper: 8, air: 9, feet: 10, ground: 11 };

const SPACE_MARKS = {
  upper: { 20: '=', 21: '=' },
  air: { 17: 'F', 18: 'F', 29: 'o' },
  feet: { 1: 'C', 4: 'T', 8: 'W', 10: 'x', 14: 'F', 15: 'F', 32: 'B', 34: 'O', 38: 'K', 45: 'X', 55: 'A', 60: 'B', 70: 'O', 75: 'K', 80: 'W', 84: 'X', 95: 'Q', 108: 'G' },
};

export function spaceDef({ id = 'moon', marks = {}, pits = [[14, 25]], blocks = [], walls = [36, 73], extra = {} } = {}) {
  const grid = Array.from({ length: ROWS }, () => Array(SPACE_COLS).fill('.'));
  grid[ROWS - 1].fill('#');
  for (const [from, to] of pits) grid[ROWS - 1].fill('.', from, to + 1);
  for (const [col, row, ch = '#'] of blocks) grid[row][col] = ch;
  for (const rowMarks of [SPACE_MARKS, marks]) {
    for (const [name, byCol] of Object.entries(rowMarks)) {
      for (const [col, ch] of Object.entries(byCol)) grid[SPACE_ROWS[name] ?? Number(name)][Number(col)] = ch;
    }
  }
  for (const col of walls) for (const line of grid) line[col] = '#';
  return { id, theme: 'space', map: grid.map((line) => line.join('')), ...extra };
}
