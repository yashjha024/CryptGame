/**
 * Split the Bill: share the items so two people pay exactly the same. Each day
 * has one split that works (and its mirror image).
 *
 * Changing anything here changes puzzles people are part-way through, so the
 * tests pin one known date.
 */
import { loadSaved } from './daily';
import { seededRandom, shuffle } from './random';

export const ITEMS = 8;
/** 0: not shared yet, 1: you, 2: your friend. */
export const PEOPLE = ['', 'You', 'Friend'];

// Lowest and highest price for each, in rupees.
const MENU = [
  ['Masala chai', 20, 45], ['Cold coffee', 80, 140], ['Samosa', 20, 50], ['Veg sandwich', 70, 130],
  ['Paneer roll', 90, 160], ['Masala dosa', 80, 150], ['Fries', 70, 120], ['Brownie', 60, 110],
  ['Lime soda', 40, 75], ['Banana cake', 50, 95], ['Idli plate', 45, 85], ['Mango lassi', 60, 105],
  ['Nachos', 95, 165], ['Garlic bread', 75, 125], ['Bun maska', 30, 60], ['Fruit bowl', 70, 135]
];

export function totals(items, sides) {
  const sums = [0, 0, 0];
  sides.forEach((side, i) => { sums[side] += items[i].price; });
  return sums;
}

/** Every fair split, with the first item always yours so mirrors count once. */
function fairSplits(items) {
  const half = items.reduce((sum, { price }) => sum + price, 0) / 2;
  const found = [];
  for (let mask = 0; mask < 2 ** (items.length - 1); mask++) {
    const sides = items.map((_, i) => (i && (mask >> (i - 1)) & 1 ? 2 : 1));
    if (totals(items, sides)[1] === half) found.push(sides);
  }
  return found;
}

const cache = new Map();

export function dailyBill(date) {
  if (cache.has(date)) return cache.get(date);
  const random = seededRandom(`cryptic-split-the-bill:${date}`);
  let puzzle = null;
  while (!puzzle) {
    const items = shuffle(MENU, random).slice(0, ITEMS).map(([name, low, high]) => ({
      name,
      price: low + 5 * Math.floor(random() * ((high - low) / 5 + 1))
    }));
    const splits = fairSplits(items);
    if (splits.length !== 1) continue;
    const yours = splits[0].filter((side) => side === 1).length;
    if (yours < 3 || yours > ITEMS - 3) continue;
    puzzle = { date, items, solution: splits[0] };
  }
  cache.set(date, puzzle);
  return puzzle;
}

export function isBillSplit(items, sides) {
  const [left, you, friend] = totals(items, sides);
  return left === 0 && you === friend;
}

/** The answer the right way round for what the player has done so far. */
export function answerFor({ solution }, sides) {
  const mirror = solution.map((side) => 3 - side);
  const agreeing = (answer) => sides.filter((side, i) => side === answer[i]).length;
  return agreeing(mirror) > agreeing(solution) ? mirror : solution;
}

export function loadBill(date) {
  const puzzle = dailyBill(date);
  return {
    ...puzzle,
    ...loadSaved('split-the-bill', date, {
      initial: { sides: Array(ITEMS).fill(0) },
      isSolved: ({ sides }) => isBillSplit(puzzle.items, sides),
      started: ({ sides }) => sides.some(Boolean),
      clean: ({ sides }) => (sides.length === ITEMS && sides.every((side) => [0, 1, 2].includes(side)) ? { sides } : null)
    })
  };
}
