/**
 * Trail: draw one line from 1 to the highest number, in order, through every
 * square. Each day's puzzle has exactly one answer.
 *
 * Changing anything here changes puzzles people are part-way through, so the
 * tests pin one known date.
 */
import { loadSaved } from './daily';
import { pick, seededRandom, shuffle } from './random';

export const SIZE = 6;
const CELLS = SIZE * SIZE;
const MAX_WALLS = 9;

const NEIGHBOURS = Array.from({ length: CELLS }, (_, cell) => {
  const row = Math.floor(cell / SIZE);
  const column = cell % SIZE;
  return [
    row > 0 && cell - SIZE,
    column < SIZE - 1 && cell + 1,
    row < SIZE - 1 && cell + SIZE,
    column > 0 && cell - 1
  ].filter((other) => other !== false);
});

export const wallKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const canCross = (walls, a, b) => NEIGHBOURS[a].includes(b) && !walls.has(wallKey(a, b));

/** A random line through every square: start with a snake and keep re-tying its ends. */
function randomPath(random) {
  let path = Array.from({ length: CELLS }, (_, i) => {
    const row = Math.floor(i / SIZE);
    return row * SIZE + (row % 2 ? SIZE - 1 - (i % SIZE) : i % SIZE);
  });
  for (let i = 0; i < 400; i++) {
    if (random() < 0.5) path.reverse();
    const [head, second] = path;
    const target = pick(NEIGHBOURS[head].filter((cell) => cell !== second), random);
    const at = path.indexOf(target);
    path = [...path.slice(0, at).reverse(), ...path.slice(at)];
  }
  return path;
}

const crossings = (path) => path.slice(1).map((cell, i) => wallKey(cell, path[i]));

/** Another full line that fits the numbers and walls, or null; 'unknown' when it takes too long. */
function findOther(numbers, walls, solution, limit) {
  const order = new Map(numbers.map((cell, i) => [cell, i]));
  const end = numbers[numbers.length - 1];
  const open = NEIGHBOURS.map((list, cell) => list.filter((other) => canCross(walls, cell, other)));
  const used = Array(CELLS).fill(false);
  const path = [numbers[0]];
  used[numbers[0]] = true;
  let steps = 0;

  const hopeless = (head) => {
    // Every empty square needs a way in and a way out, and all must be reachable.
    for (let cell = 0; cell < CELLS; cell++) {
      if (used[cell]) continue;
      const ways = open[cell].filter((other) => !used[other] || other === head).length;
      if (ways < (cell === end ? 1 : 2)) return true;
    }
    const seen = new Set([head]);
    const queue = [head];
    while (queue.length) {
      for (const other of open[queue.pop()]) {
        if (!used[other] && !seen.has(other)) {
          seen.add(other);
          queue.push(other);
        }
      }
    }
    return seen.size - 1 !== CELLS - path.length;
  };

  const walk = (next) => {
    if (path.length === CELLS) return path.some((cell, i) => cell !== solution[i]);
    steps += 1;
    if (steps > limit) return true;
    const head = path[path.length - 1];
    if (hopeless(head)) return false;
    for (const cell of open[head]) {
      if (used[cell]) continue;
      const number = order.get(cell);
      if (number !== undefined && number !== next) continue;
      if (cell === end && path.length !== CELLS - 1) continue;
      used[cell] = true;
      path.push(cell);
      if (walk(number === undefined ? next : next + 1)) return true;
      path.pop();
      used[cell] = false;
    }
    return false;
  };

  if (!walk(1)) return null;
  return path.length === CELLS && steps <= limit ? path : 'unknown';
}

const cache = new Map();

export function dailyTrail(date) {
  if (cache.has(date)) return cache.get(date);
  const random = seededRandom(`cryptic-trail:${date}`);
  let puzzle = null;
  for (let attempt = 1; !puzzle; attempt++) {
    const solution = randomPath(random);
    const stops = shuffle(Array.from({ length: CELLS - 4 }, (_, i) => i + 2), random).slice(0, 6);
    const numbers = [0, ...stops.sort((a, b) => a - b), CELLS - 1].map((i) => solution[i]);
    const walls = new Set();
    // Each other answer uses a crossing the real one doesn't: wall that off.
    let other = findOther(numbers, walls, solution, 4000);
    while (Array.isArray(other) && (walls.size < MAX_WALLS || attempt > 30)) {
      const real = new Set(crossings(solution));
      walls.add(pick(crossings(other).filter((key) => !real.has(key)), random));
      other = findOther(numbers, walls, solution, attempt > 30 ? Infinity : 4000);
    }
    if (other === null) puzzle = { date, numbers, walls, solution };
  }
  cache.set(date, puzzle);
  return puzzle;
}

/**
 * Whether the line can move on to a square: next to it, empty, and in number
 * order. It may reach the last number early, but goes no further from there.
 */
export function canStep({ numbers, walls }, path, cell) {
  const head = path[path.length - 1];
  if (head === numbers[numbers.length - 1] || path.includes(cell) || !canCross(walls, head, cell)) return false;
  const number = numbers.indexOf(cell);
  return number === -1 || number === path.filter((other) => numbers.includes(other)).length;
}

export const isTrailSolved = ({ path }) => path.length === CELLS;

export function loadTrail(date) {
  const puzzle = dailyTrail(date);
  const start = [puzzle.numbers[0]];
  return {
    ...puzzle,
    ...loadSaved('trail', date, {
      initial: { path: start },
      isSolved: isTrailSolved,
      started: ({ path }) => path.length > 1,
      clean: ({ path }) => {
        if (path[0] !== start[0]) return null;
        const valid = path.slice(1).every((cell, i) => canStep(puzzle, path.slice(0, i + 1), cell));
        return valid ? { path } : null;
      }
    })
  };
}
