/**
 * Cables: turn the tiles until power reaches every one, with no loose ends.
 * Each day has exactly one arrangement that works.
 *
 * Changing anything here changes puzzles people are part-way through, so the
 * tests pin one known date.
 */
import { loadSaved } from './daily';
import { pick, seededRandom } from './random';

export const SIZE = 5;
const CELLS = SIZE * SIZE;
export const SOURCE = Math.floor(CELLS / 2);

// A tile's wires are bits: up 1, right 2, down 4, left 8.
export const WAYS = [
  { bit: 1, step: -SIZE, name: 'up' },
  { bit: 2, step: 1, name: 'right' },
  { bit: 4, step: SIZE, name: 'down' },
  { bit: 8, step: -1, name: 'left' }
];
const opposite = (bit) => (bit < 4 ? bit * 4 : bit / 4);

function neighbour(cell, { bit, step }) {
  if (bit === 2 && cell % SIZE === SIZE - 1) return null;
  if (bit === 8 && cell % SIZE === 0) return null;
  const other = cell + step;
  return other >= 0 && other < CELLS ? other : null;
}

/** A tile's wires after some quarter turns clockwise. */
export function turned(wires, turns) {
  const by = turns % 4;
  return ((wires << by) | (wires >> (4 - by))) & 15;
}

export const wiresAfter = (start, turns) => start.map((wires, cell) => turned(wires, turns[cell]));
export const endsOf = (wires) => WAYS.filter(({ bit }) => wires & bit).length;

/** Tiles the power reaches. */
export function poweredBy(wires) {
  const reached = new Set([SOURCE]);
  const queue = [SOURCE];
  while (queue.length) {
    const cell = queue.pop();
    for (const way of WAYS) {
      const other = neighbour(cell, way);
      if (other === null || reached.has(other) || !(wires[cell] & way.bit) || !(wires[other] & opposite(way.bit))) continue;
      reached.add(other);
      queue.push(other);
    }
  }
  return reached;
}

const hasLooseEnd = (wires) =>
  wires.some((tile, cell) => WAYS.some((way) => {
    if (!(tile & way.bit)) return false;
    const other = neighbour(cell, way);
    return other === null || !(wires[other] & opposite(way.bit));
  }));

export const isWired = (wires) => !hasLooseEnd(wires) && poweredBy(wires).size === CELLS;

/** A random tree of wires from the middle to every tile. */
function randomWires(random) {
  const wires = Array(CELLS).fill(0);
  const active = [SOURCE];
  const joined = new Set(active);
  while (active.length) {
    // Mostly carry on from the newest tile, sometimes branch from an older one.
    const at = random() < 0.65 ? active.length - 1 : Math.floor(random() * active.length);
    const cell = active[at];
    const open = WAYS.filter((way) => {
      const other = neighbour(cell, way);
      return other !== null && !joined.has(other) && endsOf(wires[cell]) < 3;
    });
    if (!open.length) {
      active.splice(at, 1);
      continue;
    }
    const way = pick(open, random);
    const other = neighbour(cell, way);
    wires[cell] |= way.bit;
    wires[other] |= opposite(way.bit);
    joined.add(other);
    active.push(other);
  }
  return joined.size === CELLS ? wires : null;
}

/** Counts arrangements that work, up to two, tile by tile from the top left. */
function countArrangements(tiles) {
  const wires = Array(CELLS).fill(0);
  let found = 0;
  const fill = (cell) => {
    if (cell === CELLS) {
      if (poweredBy(wires).size === CELLS) found += 1;
      return;
    }
    const tried = new Set();
    for (let turns = 0; turns < 4 && found < 2; turns++) {
      const tile = turned(tiles[cell], turns);
      if (tried.has(tile)) continue;
      tried.add(tile);
      const up = neighbour(cell, WAYS[0]);
      const left = neighbour(cell, WAYS[3]);
      const fits =
        Boolean(tile & 1) === (up !== null && Boolean(wires[up] & 4)) &&
        Boolean(tile & 8) === (left !== null && Boolean(wires[left] & 2)) &&
        !(tile & 2 && neighbour(cell, WAYS[1]) === null) &&
        !(tile & 4 && neighbour(cell, WAYS[2]) === null);
      if (!fits) continue;
      wires[cell] = tile;
      fill(cell + 1);
      wires[cell] = 0;
    }
  };
  fill(0);
  return found;
}

const cache = new Map();

export function dailyCables(date) {
  if (cache.has(date)) return cache.get(date);
  const random = seededRandom(`cryptic-cables:${date}`);
  let puzzle = null;
  while (!puzzle) {
    const solution = randomWires(random);
    if (!solution || countArrangements(solution) !== 1) continue;
    const start = solution.map((wires) => turned(wires, Math.floor(random() * 4)));
    const wrong = start.filter((wires, cell) => wires !== solution[cell]).length;
    if (wrong >= 15 && poweredBy(start).size <= 8) puzzle = { date, start, solution };
  }
  cache.set(date, puzzle);
  return puzzle;
}

/** The tile a hint should turn: the wrong one nearest the power, following the answer. */
export function nextTile({ solution }, wires) {
  const seen = new Set([SOURCE]);
  const queue = [SOURCE];
  while (queue.length) {
    const cell = queue.shift();
    if (wires[cell] !== solution[cell]) return cell;
    WAYS.forEach((way) => {
      const other = neighbour(cell, way);
      if (solution[cell] & way.bit && !seen.has(other)) {
        seen.add(other);
        queue.push(other);
      }
    });
  }
  return null;
}

export function loadCables(date) {
  const puzzle = dailyCables(date);
  return {
    ...puzzle,
    ...loadSaved('cables', date, {
      initial: { turns: Array(CELLS).fill(0), pinned: [] },
      isSolved: ({ turns }) => isWired(wiresAfter(puzzle.start, turns)),
      started: ({ turns }) => turns.some(Boolean),
      clean: ({ turns, pinned }) => {
        if (turns.length !== CELLS || !turns.every((count) => Number.isInteger(count) && count >= 0)) return null;
        const wires = wiresAfter(puzzle.start, turns);
        // Only tiles that really are right can be pinned.
        return { turns, pinned: Array.isArray(pinned) ? pinned.filter((cell) => wires[cell] !== undefined && wires[cell] === puzzle.solution[cell]) : [] };
      }
    })
  };
}
