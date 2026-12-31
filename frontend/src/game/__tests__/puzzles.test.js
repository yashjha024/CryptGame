import { canCross, canStep, dailyTrail, loadTrail } from '../trail';
import { addPiece, cellsOf, dailyQuilt, fitsClue, isQuiltSolved, loadQuilt, nextPiece, pieceProblem } from '../quilt';
import { countNumbers, dailyDoubleUp, finish, isStuck, join, lastGoodMoves, loadDoubleUp, movesOn, play } from '../doubleUp';
import { writeGame } from '../daily';

const DATES = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
const allDifferent = (make) => expect(new Set(DATES.map((date) => JSON.stringify(make(date)))).size).toBe(DATES.length);

beforeEach(() => localStorage.clear());

/** Plain search with no clever pruning beyond "don't strand a square", separate from the engine's. */
function countTrails({ numbers, walls }) {
  const end = numbers[numbers.length - 1];
  const near = Array.from({ length: 36 }, (_, a) => [a - 6, a - 1, a + 1, a + 6].filter((b) => b >= 0 && b < 36 && canCross(walls, a, b)));
  const used = new Set([numbers[0]]);
  let found = 0;
  const walk = (head, next) => {
    if (found > 1) return;
    if (used.size === 36) { found += head === end ? 1 : 0; return; }
    if (head === end) return;
    for (let c = 0; c < 36; c++) {
      if (!used.has(c) && c !== end && near[c].filter((d) => !used.has(d) || d === head).length < 2) return;
    }
    for (const cell of near[head]) {
      if (used.has(cell)) continue;
      const number = numbers.indexOf(cell);
      if (number !== -1 && number !== next) continue;
      used.add(cell);
      walk(cell, number === -1 ? next : next + 1);
      used.delete(cell);
    }
  };
  walk(numbers[0], 1);
  return found;
}

describe('Trail', () => {
  test('the answer follows the rules, and is the only one', () => {
    for (const date of DATES) {
      const puzzle = dailyTrail(date);
      expect(new Set(puzzle.solution).size).toBe(36);
      puzzle.solution.slice(1).forEach((cell, i) => expect(canStep(puzzle, puzzle.solution.slice(0, i + 1), cell)).toBe(true));
      expect(countTrails(puzzle)).toBe(1);
    }
  });

  test('is different every day, and fixed for a known date', () => {
    allDifferent((date) => dailyTrail(date).solution);
    const { numbers, walls } = dailyTrail('2027-01-01');
    expect(`${numbers} | ${[...walls]}`).toMatchInlineSnapshot(`"25,35,29,5,10,9,6,31 | 22-28,27-33,1-2,9-15,7-13,25-26"`);
  });

  test('a saved line that breaks the rules is dropped', () => {
    const { numbers, solution } = dailyTrail('2027-01-01');
    writeGame('trail', '2027-01-01', { path: solution.slice(0, 9) });
    expect(loadTrail('2027-01-01').state.path).toHaveLength(9);
    for (const path of [[numbers[0], 35, 0], 'x', null, [5000], [...solution].reverse()]) {
      writeGame('trail', '2027-01-01', { path });
      expect(loadTrail('2027-01-01')).toMatchObject({ state: { path: [numbers[0]] }, solved: false, seconds: 0 });
    }
  });
});

/** Fills the first empty square with every rectangle that starts there. */
function countQuilts(clues) {
  let found = 0;
  const walk = (taken) => {
    if (found > 1) return;
    const cell = taken.indexOf(false);
    if (cell === -1) { found += 1; return; }
    const row = Math.floor(cell / 6);
    const column = cell % 6;
    for (let height = 1; row + height <= 6; height++) {
      for (let width = 1; column + width <= 6; width++) {
        const piece = { row, column, height, width };
        const cells = cellsOf(piece);
        const inside = clues.filter((clue) => cells.includes(clue.cell));
        if (cells.some((c) => taken[c]) || inside.length !== 1 || !fitsClue(inside[0], piece)) continue;
        walk(taken.map((was, c) => was || cells.includes(c)));
      }
    }
  };
  walk(Array(36).fill(false));
  return found;
}

describe('Quilt', () => {
  test('the answer covers the grid, fits every clue, and is the only one', () => {
    for (const date of DATES) {
      const puzzle = dailyQuilt(date);
      expect(isQuiltSolved({ pieces: puzzle.solution })).toBe(true);
      expect(new Set(puzzle.solution.flatMap(cellsOf)).size).toBe(36);
      puzzle.solution.forEach((piece) => expect(pieceProblem(puzzle, piece)).toBe(''));
      expect(countQuilts(puzzle.clues)).toBe(1);
    }
  });

  test('is different every day, and fixed for a known date', () => {
    allDifferent((date) => dailyQuilt(date).clues);
    expect(dailyQuilt('2027-01-01').clues.map((c) => `${c.cell}:${c.size}${c.shape}`).join(' ')).toMatchInlineSnapshot(`"0:4tall 9:8wide 11:5tall 21:6any 16:3any 30:6any 33:2tall 34:2any"`);
  });

  test('hints alone finish it', () => {
    for (const date of DATES) {
      const puzzle = dailyQuilt(date);
      let pieces = [];
      while (!isQuiltSolved({ pieces })) pieces = addPiece(pieces, nextPiece(puzzle, pieces).piece);
      expect(pieces).toHaveLength(puzzle.clues.length);
    }
  });

  test('a saved quilt that breaks the rules is dropped', () => {
    const { solution } = dailyQuilt('2027-01-01');
    writeGame('quilt', '2027-01-01', { pieces: solution.slice(0, 2) });
    expect(loadQuilt('2027-01-01').state.pieces).toHaveLength(2);
    for (const pieces of [[solution[0], solution[0]], [{ row: 0, column: 0, height: 1, width: 1 }], [null], 7, [{ row: 5, column: 5, height: 3, width: 3 }]]) {
      writeGame('quilt', '2027-01-01', { pieces });
      expect(loadQuilt('2027-01-01')).toMatchObject({ state: { pieces: [] }, solved: false });
    }
  });
});

describe('Double Up', () => {
  test('every board can be finished, and ends on its goal', () => {
    for (const date of DATES) {
      const { start, goal } = dailyDoubleUp(date);
      const moves = finish(start);
      expect(moves).toHaveLength(countNumbers(start) - 1);
      expect(play(start, moves).filter(Boolean)).toEqual([goal]);
    }
  });

  test('is different every day, and fixed for a known date', () => {
    allDifferent((date) => dailyDoubleUp(date).start);
    expect(dailyDoubleUp('2027-01-01').start.join(' ')).toMatchInlineSnapshot(`"2 1 0 0 2 1 1 1 2 2 0 0 2 1 1 0"`);
  });

  test('from a dead end, going back always reaches a point that can be finished', () => {
    for (const date of DATES) {
      const { start } = dailyDoubleUp(date);
      const moves = [];
      let board = start;
      while (movesOn(board).length) {
        const move = movesOn(board).pop();
        moves.push(move);
        board = join(board, move);
      }
      if (!isStuck(board)) continue;
      const good = lastGoodMoves(start, moves);
      expect(good.length).toBeLessThan(moves.length);
      expect(finish(play(start, good))).not.toBeNull();
      expect(finish(play(start, moves.slice(0, good.length + 1)))).toBeNull();
    }
  });

  test('saved moves that break the rules are dropped', () => {
    const { start } = dailyDoubleUp('2027-01-01');
    writeGame('double-up', '2027-01-01', { moves: [movesOn(start)[0]] });
    expect(loadDoubleUp('2027-01-01').state.moves).toHaveLength(1);
    for (const moves of [[[0, 15]], [[99, 100]], ['x'], null, [null]]) {
      writeGame('double-up', '2027-01-01', { moves });
      expect(loadDoubleUp('2027-01-01')).toMatchObject({ state: { moves: [] }, solved: false });
    }
  });
});
