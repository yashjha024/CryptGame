/**
 * Sudoku engine: daily puzzles that are the same for everyone on a given date.
 *
 * Every puzzle can be finished by two plain deductions ("only number that fits
 * here" and "only place for this number"), so no player ever has to guess and
 * each puzzle has exactly one solution. The same deductions explain the hints.
 */

import { loadSaved } from './daily';
import { seededRandom, shuffle } from './random';

export const SIZES = {
  classic: { id: 'classic', name: 'Sudoku', path: '/sudoku', n: 9, boxRows: 3, boxCols: 3, clues: 36 },
  mini: { id: 'mini', name: 'Sudoku Mini', path: '/sudoku/mini', n: 6, boxRows: 2, boxCols: 3, clues: 14 }
};

/** Rows, columns and boxes as lists of cell indexes, plus each cell's peers. */
function buildLayout({ n, boxRows, boxCols }) {
  const units = [];
  for (let i = 0; i < n; i++) {
    units.push({ kind: 'row', cells: Array.from({ length: n }, (_, c) => i * n + c) });
    units.push({ kind: 'column', cells: Array.from({ length: n }, (_, r) => r * n + i) });
    const top = Math.floor(i / (n / boxCols)) * boxRows;
    const left = (i % (n / boxCols)) * boxCols;
    units.push({
      kind: 'box',
      cells: Array.from({ length: n }, (_, k) => (top + Math.floor(k / boxCols)) * n + left + (k % boxCols))
    });
  }
  const peers = Array.from({ length: n * n }, (_, cell) => {
    const seen = new Set(units.filter((u) => u.cells.includes(cell)).flatMap((u) => u.cells));
    seen.delete(cell);
    return [...seen];
  });
  return { units, peers };
}

const LAYOUTS = { classic: buildLayout(SIZES.classic), mini: buildLayout(SIZES.mini) };

export const peersOf = (sizeId, cell) => LAYOUTS[sizeId].peers[cell];

function candidates(sizeId, grid, cell) {
  const used = new Set(LAYOUTS[sizeId].peers[cell].map((peer) => grid[peer]));
  const options = [];
  for (let value = 1; value <= SIZES[sizeId].n; value++) if (!used.has(value)) options.push(value);
  return options;
}

/**
 * The next square that can be worked out, or null.
 * reason: 'box' | 'row' | 'column' (only place left for the number there),
 * or 'square' (only number that fits there).
 */
export function nextStep(sizeId, grid) {
  const options = grid.map((value, cell) => (value ? [] : candidates(sizeId, grid, cell)));
  for (const kind of ['box', 'row', 'column']) {
    for (const unit of LAYOUTS[sizeId].units) {
      if (unit.kind !== kind) continue;
      for (let value = 1; value <= SIZES[sizeId].n; value++) {
        const places = unit.cells.filter((cell) => options[cell].includes(value));
        if (places.length === 1) return { cell: places[0], value, reason: kind };
      }
    }
  }
  const cell = options.findIndex((list) => list.length === 1);
  return cell === -1 ? null : { cell, value: options[cell][0], reason: 'square' };
}

function solvableByLogic(sizeId, puzzle) {
  const grid = [...puzzle];
  let step = nextStep(sizeId, grid);
  while (step) {
    grid[step.cell] = step.value;
    step = nextStep(sizeId, grid);
  }
  return grid.every(Boolean);
}

function fillGrid(sizeId, random) {
  const grid = Array(SIZES[sizeId].n ** 2).fill(0);
  const fill = () => {
    let cell = -1;
    let options = null;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i]) continue;
      const list = candidates(sizeId, grid, i);
      if (!options || list.length < options.length) {
        cell = i;
        options = list;
      }
    }
    if (cell === -1) return true;
    for (const value of shuffle(options, random)) {
      grid[cell] = value;
      if (fill()) return true;
    }
    grid[cell] = 0;
    return false;
  };
  fill();
  return grid;
}

const cache = new Map();

/**
 * The puzzle for a date ('2026-12-25'). Changing anything here changes the
 * puzzle people are part-way through, so the tests pin one known date.
 */
export function dailyPuzzle(sizeId, date) {
  const id = `${sizeId}:${date}`;
  if (cache.has(id)) return cache.get(id);

  const random = seededRandom(`cryptic-sudoku:${id}`);
  const solution = fillGrid(sizeId, random);
  const givens = [...solution];
  const last = givens.length - 1;
  let left = givens.length;
  // Take squares away in opposite pairs, so the pattern is symmetrical.
  for (const cell of shuffle(givens.map((_, i) => i).filter((i) => i <= last - i), random)) {
    const pair = cell === last - cell ? [cell] : [cell, last - cell];
    if (left - pair.length < SIZES[sizeId].clues) continue;
    pair.forEach((i) => { givens[i] = 0; });
    if (solvableByLogic(sizeId, givens)) left -= pair.length;
    else pair.forEach((i) => { givens[i] = solution[i]; });
  }

  const puzzle = { sizeId, date, givens, solution };
  cache.set(id, puzzle);
  return puzzle;
}

/** Squares of every row, column and box that a number has just completed. */
export function completedBy(sizeId, grid, cell) {
  const { n } = SIZES[sizeId];
  return LAYOUTS[sizeId].units
    .filter(({ cells }) => cells.includes(cell) && new Set(cells.map((other) => grid[other]).filter(Boolean)).size === n)
    .flatMap(({ cells }) => cells);
}

/** Filled squares that repeat a number in their row, column or box. */
export function findConflicts(sizeId, grid) {
  const conflicts = new Set();
  grid.forEach((value, cell) => {
    if (value && LAYOUTS[sizeId].peers[cell].some((peer) => grid[peer] === value)) conflicts.add(cell);
  });
  return conflicts;
}

const matches = (values, solution) => values.every((value, cell) => value === solution[cell]);

/** Today's game for a size, picking up a saved one. */
export function loadSudoku(sizeId, date) {
  const puzzle = dailyPuzzle(sizeId, date);
  const { givens, solution } = puzzle;
  const isNumber = (value) => Number.isInteger(value) && value >= 0 && value <= SIZES[sizeId].n;
  return {
    ...puzzle,
    ...loadSaved(`sudoku-${sizeId}`, date, {
      initial: { values: [...givens], notes: givens.map(() => []) },
      isSolved: ({ values }) => matches(values, solution),
      started: ({ values }) => values.some((value, cell) => value !== givens[cell]),
      clean: ({ values, notes }) => {
        if (values.length !== givens.length) return null;
        if (!values.every((value, cell) => isNumber(value) && (!givens[cell] || value === givens[cell]))) return null;
        return {
          values,
          notes: givens.map((_, cell) => {
            const list = Array.isArray(notes) ? notes[cell] : null;
            return Array.isArray(list) ? list.filter((value) => value > 0 && isNumber(value)) : [];
          })
        };
      }
    })
  };
}
