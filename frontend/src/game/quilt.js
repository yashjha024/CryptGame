/**
 * Quilt: cover the grid with rectangles, each holding exactly one clue. A clue
 * gives the size and sometimes the shape. Each day's puzzle has one answer.
 *
 * Changing anything here changes puzzles people are part-way through, so the
 * tests pin one known date.
 */
import { loadSaved } from './daily';
import { pick, seededRandom } from './random';

export const SIZE = 6;
const CELLS = SIZE * SIZE;

/** A piece is { row, column, height, width }. */
export function cellsOf({ row, column, height, width }) {
  const cells = [];
  for (let r = row; r < row + height; r++) for (let c = column; c < column + width; c++) cells.push(r * SIZE + c);
  return cells;
}

export const shapeOf = ({ height, width }) => (height === width ? 'square' : height > width ? 'tall' : 'wide');
export const samePiece = (a, b) =>
  a.row === b.row && a.column === b.column && a.height === b.height && a.width === b.width;
export const overlaps = (a, b) =>
  a.row < b.row + b.height && b.row < a.row + a.height && a.column < b.column + b.width && b.column < a.column + a.width;

export const fitsClue = (clue, piece) =>
  piece.height * piece.width === clue.size && (clue.shape === 'any' || clue.shape === shapeOf(piece));

function randomPieces(random) {
  const taken = Array(CELLS).fill(false);
  const pieces = [];
  for (let cell = 0; cell < CELLS; cell++) {
    if (taken[cell]) continue;
    const row = Math.floor(cell / SIZE);
    const column = cell % SIZE;
    const options = [];
    for (let height = 1; row + height <= SIZE; height++) {
      for (let width = 1; column + width <= SIZE; width++) {
        const piece = { row, column, height, width };
        const size = height * width;
        if (size >= 2 && size <= 9 && cellsOf(piece).every((other) => !taken[other])) options.push(piece);
      }
    }
    if (!options.length) return null;
    const piece = pick(options, random);
    cellsOf(piece).forEach((other) => { taken[other] = true; });
    pieces.push(piece);
  }
  return pieces;
}

/** Every place a clue's piece could go, ignoring the other pieces. */
function placesFor(clues, index) {
  const clue = clues[index];
  const places = [];
  for (let height = 1; height <= SIZE; height++) {
    const width = clue.size / height;
    if (!Number.isInteger(width) || width > SIZE) continue;
    for (let row = 0; row + height <= SIZE; row++) {
      for (let column = 0; column + width <= SIZE; column++) {
        const piece = { row, column, height, width };
        if (!fitsClue(clue, piece)) continue;
        const cells = cellsOf(piece);
        if (cells.includes(clue.cell) && !clues.some((other, i) => i !== index && cells.includes(other.cell))) places.push(piece);
      }
    }
  }
  return places;
}

/** How many ways to finish from the pieces already placed, counting up to two. */
function countAnswers(clues) {
  const places = clues.map((_, i) => placesFor(clues, i));
  const walk = (left, options) => {
    if (!left.length) return 1;
    const index = left.reduce((best, i) => (options[i].length < options[best].length ? i : best), left[0]);
    let total = 0;
    for (const piece of options[index]) {
      const next = options.map((list, i) => (i === index ? list : list.filter((other) => !overlaps(other, piece))));
      total += walk(left.filter((i) => i !== index), next);
      if (total > 1) break;
    }
    return total;
  };
  return walk(clues.map((_, i) => i), places);
}

/** Gives each clue one of six cloths, never the same for two pieces that touch. */
function chooseCloths(clues, solution) {
  const cloths = [];
  solution.forEach((piece, i) => {
    const grown = { row: piece.row - 1, column: piece.column - 1, height: piece.height + 2, width: piece.width + 2 };
    const near = cloths.filter((_, j) => overlaps(grown, solution[j]));
    cloths.push([0, 1, 2, 3, 4, 5].map((k) => (k + i) % 6).find((cloth) => !near.includes(cloth)) ?? i % 6);
  });
  return clues.map((clue, i) => ({ ...clue, cloth: cloths[i] }));
}

const cache = new Map();

export function dailyQuilt(date) {
  if (cache.has(date)) return cache.get(date);
  const random = seededRandom(`cryptic-quilt:${date}`);
  let puzzle = null;
  while (!puzzle) {
    const solution = randomPieces(random);
    if (!solution || solution.length < 7 || solution.length > 10) continue;
    const clues = solution.map((piece) => ({
      cell: pick(cellsOf(piece), random),
      size: piece.height * piece.width,
      shape: random() < 0.4 ? 'any' : shapeOf(piece)
    }));
    // Clues with a single possible place are giveaways; keep them to a few.
    const giveaways = clues.filter((_, i) => placesFor(clues, i).length === 1).length;
    if (giveaways <= 3 && countAnswers(clues) === 1) puzzle = { date, clues: chooseCloths(clues, solution), solution };
  }
  cache.set(date, puzzle);
  return puzzle;
}

const cluesIn = (clues, piece) => {
  const cells = cellsOf(piece);
  return clues.filter((clue) => cells.includes(clue.cell));
};

/** Why a piece can't be placed, in the player's words, or '' when it can. */
export function pieceProblem({ clues }, piece) {
  const inside = cluesIn(clues, piece);
  const size = piece.height * piece.width;
  if (!inside.length) return 'Each piece needs one number inside it.';
  if (inside.length > 1) return 'That covers more than one number. Each piece holds just one.';
  const [clue] = inside;
  if (size !== clue.size) return `That piece is ${size} ${size === 1 ? 'square' : 'squares'}, but its number is ${clue.size}.`;
  if (!fitsClue(clue, piece)) {
    return clue.shape === 'square' ? 'That one has to be a square.' : `That one has to be ${clue.shape === 'tall' ? 'taller than it is wide' : 'wider than it is tall'}.`;
  }
  return '';
}

/** Adds a piece, taking away any it covers. */
export const addPiece = (pieces, piece) => [...pieces.filter((other) => !overlaps(other, piece)), piece];

export const coveredCount = (pieces) => pieces.reduce((sum, { height, width }) => sum + height * width, 0);
export const isQuiltSolved = ({ pieces }) => coveredCount(pieces) === CELLS;

/** The next piece to place: the one with the fewest places left to go. */
export function nextPiece({ clues, solution }, pieces) {
  let best = null;
  clues.forEach((clue, i) => {
    if (pieces.some((piece) => cellsOf(piece).includes(clue.cell))) return;
    const choices = placesFor(clues, i).filter((place) => !pieces.some((piece) => overlaps(piece, place))).length;
    if (!best || choices < best.choices) best = { piece: solution[i], clue, choices };
  });
  return best;
}

export function loadQuilt(date) {
  const puzzle = dailyQuilt(date);
  return {
    ...puzzle,
    ...loadSaved('quilt', date, {
      initial: { pieces: [] },
      isSolved: isQuiltSolved,
      started: ({ pieces }) => pieces.length > 0,
      clean: ({ pieces }) => {
        const valid = pieces.every((piece, i) =>
          ['row', 'column', 'height', 'width'].every((key) => Number.isInteger(piece[key]) && piece[key] >= 0) &&
          piece.row + piece.height <= SIZE &&
          piece.column + piece.width <= SIZE &&
          !pieceProblem(puzzle, piece) &&
          !pieces.some((other, j) => j < i && overlaps(other, piece)));
        return valid ? { pieces } : null;
      }
    })
  };
}
