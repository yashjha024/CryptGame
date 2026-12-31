/**
 * Double Up: move a number onto a matching neighbour to add them together. The
 * square it left stays empty. Finish with a single number.
 *
 * Boards are made backwards from that last number, so they can always be
 * finished. Changing anything here changes puzzles people are part-way through,
 * so the tests pin one known date.
 */
import { loadSaved } from './daily';
import { pick, seededRandom } from './random';

export const SIZE = 4;
const CELLS = SIZE * SIZE;

const NEIGHBOURS = Array.from({ length: CELLS }, (_, cell) =>
  [cell - SIZE, cell + SIZE, cell % SIZE ? cell - 1 : -1, cell % SIZE < SIZE - 1 ? cell + 1 : -1]
    .filter((other) => other >= 0 && other < CELLS));

export const areNeighbours = (a, b) => NEIGHBOURS[a].includes(b);
export const canJoin = (board, from, to) => Boolean(board[from]) && board[from] === board[to] && areNeighbours(from, to);

export function join(board, [from, to]) {
  const next = [...board];
  next[to] *= 2;
  next[from] = 0;
  return next;
}

export function movesOn(board) {
  const moves = [];
  board.forEach((value, from) => {
    if (value) NEIGHBOURS[from].forEach((to) => { if (board[to] === value) moves.push([from, to]); });
  });
  return moves;
}

export const countNumbers = (board) => board.filter(Boolean).length;
export const isStuck = (board) => countNumbers(board) > 1 && movesOn(board).length === 0;

/** The moves that finish a board, or null when it can't be finished. */
export function finish(board) {
  const dead = new Set();
  const walk = (current) => {
    if (countNumbers(current) === 1) return [];
    const id = current.join();
    if (dead.has(id)) return null;
    for (const move of movesOn(current)) {
      const rest = walk(join(current, move));
      if (rest) return [move, ...rest];
    }
    dead.add(id);
    return null;
  };
  return walk(board);
}

function randomBoard(random) {
  const base = pick([1, 2, 3, 5], random);
  const board = Array(CELLS).fill(0);
  board[Math.floor(random() * CELLS)] = base * 2 ** pick([4, 5], random);
  const target = pick([10, 11, 12], random);
  while (countNumbers(board) < target) {
    const splits = [];
    board.forEach((value, cell) => {
      if (value > base) NEIGHBOURS[cell].forEach((other) => { if (!board[other]) splits.push([cell, other]); });
    });
    if (!splits.length) return null;
    const [cell, other] = pick(splits, random);
    board[cell] /= 2;
    board[other] = board[cell];
  }
  return board;
}

/** How often moving without thinking still finishes the board. */
function luck(board, random) {
  const tries = 60;
  let wins = 0;
  for (let i = 0; i < tries; i++) {
    let current = board;
    let moves = movesOn(current);
    while (moves.length) {
      current = join(current, pick(moves, random));
      moves = movesOn(current);
    }
    if (countNumbers(current) === 1) wins += 1;
  }
  return wins / tries;
}

const cache = new Map();

export function dailyDoubleUp(date) {
  if (cache.has(date)) return cache.get(date);
  const random = seededRandom(`cryptic-double-up:${date}`);
  let best = null;
  for (let attempt = 0; attempt < 80; attempt++) {
    const board = randomBoard(random);
    if (!board || movesOn(board).length < 6) continue;
    const chance = luck(board, random);
    if (!best || chance < best.chance) best = { board, chance };
    if (chance <= 0.06) break;
  }
  const puzzle = { date, start: best.board, goal: best.board.reduce((sum, value) => sum + value, 0) };
  cache.set(date, puzzle);
  return puzzle;
}

export const play = (start, moves) => moves.reduce(join, start);

/** The moves up to the last point the board could still be finished. */
export function lastGoodMoves(start, moves) {
  let good = moves;
  while (!finish(play(start, good))) good = good.slice(0, -1);
  return good;
}

export function loadDoubleUp(date) {
  const puzzle = dailyDoubleUp(date);
  const { start } = puzzle;
  return {
    ...puzzle,
    ...loadSaved('double-up', date, {
      initial: { moves: [] },
      isSolved: ({ moves }) => countNumbers(play(start, moves)) === 1,
      started: ({ moves }) => moves.length > 0,
      clean: ({ moves }) => {
        let board = start;
        for (const move of moves) {
          if (!canJoin(board, move[0], move[1])) return null;
          board = join(board, move);
        }
        return { moves };
      }
    })
  };
}
