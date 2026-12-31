/**
 * Chai Sort: pour drinks between glasses until each holds just one. Matching
 * layers on top pour together, onto the same drink or into an empty glass.
 *
 * Changing anything here changes puzzles people are part-way through, so the
 * tests pin one known date.
 */
import { loadSaved } from './daily';
import { pick, seededRandom, shuffle } from './random';

export const DEPTH = 4;
export const DRINKS = ['masala chai', 'matcha', 'hibiscus', 'blue pea', 'turmeric milk'];
const EMPTY_GLASSES = 2;

export const topOf = (glass) => glass[glass.length - 1];

/** How many matching layers sit on top. */
export function topRun(glass) {
  let count = 0;
  while (count < glass.length && glass[glass.length - 1 - count] === topOf(glass)) count += 1;
  return count;
}

export const isFinished = (glass) => glass.length === DEPTH && topRun(glass) === DEPTH;

/** How many layers would move, or 0 when they can't. */
export function pourSize(glasses, from, to) {
  if (from === to || !glasses[from]?.length || !glasses[to]) return 0;
  const target = glasses[to];
  if (target.length && topOf(target) !== topOf(glasses[from])) return 0;
  return Math.min(topRun(glasses[from]), DEPTH - target.length);
}

export function pour(glasses, [from, to]) {
  const size = pourSize(glasses, from, to);
  return glasses.map((glass, i) => {
    if (i === from) return glass.slice(0, glass.length - size);
    return i === to ? [...glass, ...glasses[from].slice(glasses[from].length - size)] : glass;
  });
}

export const playPours = (start, pours) => pours.reduce(pour, start);
export const isSorted = (glasses) => glasses.every((glass) => !glass.length || isFinished(glass));

/** Pours that change something: not breaking up a finished glass or moving one drink to an empty glass. */
export function usefulPours(glasses) {
  const pours = [];
  const firstEmpty = glasses.findIndex((glass) => !glass.length);
  glasses.forEach((glass, from) => {
    if (!glass.length || isFinished(glass)) return;
    const single = topRun(glass) === glass.length;
    glasses.forEach((target, to) => {
      // Every empty glass is alike, so one is enough.
      if (!target.length && (single || to !== firstEmpty)) return;
      if (pourSize(glasses, from, to)) pours.push([from, to]);
    });
  });
  return pours;
}

const runsIn = (glasses) =>
  glasses.reduce((sum, glass) => sum + glass.filter((drink, i) => drink !== glass[i - 1]).length, 0);

/**
 * The fewest pours that finish, or null when it can't be done. Each pour joins
 * at most two runs of a drink, which gives a floor on how many are left.
 */
export function solve(start) {
  const idOf = (glasses) => glasses.map((glass) => glass.join('')).sort().join('|');
  const floor = (glasses) => runsIn(glasses) - DRINKS.length;
  const queue = []; // by estimated total
  const push = (item) => {
    const total = item.steps + floor(item.glasses);
    (queue[total] = queue[total] || []).push(item);
  };
  const best = new Map([[idOf(start), 0]]);
  push({ glasses: start, steps: 0, last: null });
  for (let total = 0; total < queue.length; total++) {
    while (queue[total]?.length) {
      const item = queue[total].pop();
      if (isSorted(item.glasses)) {
        const pours = [];
        for (let at = item; at.last; at = at.before) pours.unshift(at.last);
        return pours;
      }
      for (const move of usefulPours(item.glasses)) {
        const glasses = pour(item.glasses, move);
        const id = idOf(glasses);
        const steps = item.steps + 1;
        if ((best.get(id) ?? Infinity) <= steps) continue;
        best.set(id, steps);
        push({ glasses, steps, last: move, before: item });
      }
    }
  }
  return null;
}

const cache = new Map();

/** How often pouring without thinking still finishes, in a sensible number of pours. */
function luck(start, random) {
  const tries = 40;
  let wins = 0;
  for (let i = 0; i < tries; i++) {
    let glasses = start;
    for (let step = 0; step < 22 && !isSorted(glasses); step++) {
      const pours = usefulPours(glasses);
      if (!pours.length) break;
      glasses = pour(glasses, pick(pours, random));
    }
    if (isSorted(glasses)) wins += 1;
  }
  return wins / tries;
}

export function dailyChaiSort(date) {
  if (cache.has(date)) return cache.get(date);
  const random = seededRandom(`cryptic-chai-sort:${date}`);
  let best = null;
  for (let kept = 0; kept < 10; ) {
    const layers = shuffle(DRINKS.flatMap((_, drink) => Array(DEPTH).fill(drink)), random);
    const start = DRINKS.map((_, i) => layers.slice(i * DEPTH, (i + 1) * DEPTH));
    for (let i = 0; i < EMPTY_GLASSES; i++) start.push([]);
    // Well mixed, and a comfortable length.
    if (runsIn(start) < 17) continue;
    const answer = solve(start);
    if (!answer || answer.length > 16) continue;
    kept += 1;
    const chance = luck(start, random);
    if (!best || chance < best.chance) best = { start, chance };
    if (chance <= 0.1) break;
  }
  const puzzle = { date, start: best.start };
  cache.set(date, puzzle);
  return puzzle;
}

export const isStuck = (glasses) => !isSorted(glasses) && usefulPours(glasses).length === 0;

/** The pours up to the last point it could still be finished. */
export function lastGoodPours(start, pours) {
  let good = pours;
  while (!solve(playPours(start, good))) good = good.slice(0, -1);
  return good;
}

export function loadChaiSort(date) {
  const puzzle = dailyChaiSort(date);
  return {
    ...puzzle,
    ...loadSaved('chai-sort', date, {
      initial: { pours: [] },
      isSolved: ({ pours }) => isSorted(playPours(puzzle.start, pours)),
      started: ({ pours }) => pours.length > 0,
      clean: ({ pours }) => {
        let glasses = puzzle.start;
        for (const move of pours) {
          if (!pourSize(glasses, move[0], move[1])) return null;
          glasses = pour(glasses, move);
        }
        return { pours };
      }
    })
  };
}
