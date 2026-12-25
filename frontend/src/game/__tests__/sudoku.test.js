import { dailyPuzzle, findConflicts, nextStep, peersOf, SIZES } from '../sudoku';
import { currentStreak, dayBefore, formatTime, readGame, recordFinish, resultText, writeGame } from '../daily';

const DATES = Array.from({ length: 25 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`);

/** Plain backtracking, independent of the engine's own deductions. */
function countSolutions(sizeId, start, limit = 2) {
  const grid = [...start];
  let found = 0;
  const walk = () => {
    let cell = -1;
    let options = [];
    grid.forEach((value, i) => {
      if (value) return;
      const used = new Set(peersOf(sizeId, i).map((p) => grid[p]));
      const list = Array.from({ length: SIZES[sizeId].n }, (_, v) => v + 1).filter((v) => !used.has(v));
      if (cell === -1 || list.length < options.length) { cell = i; options = list; }
    });
    if (cell === -1) { found += 1; return; }
    for (const value of options) {
      grid[cell] = value;
      walk();
      grid[cell] = 0;
      if (found >= limit) return;
    }
  };
  walk();
  return found;
}

describe.each(['classic', 'mini'])('%s daily puzzles', (sizeId) => {
  test('have one solution, which is valid and keeps every given number', () => {
    for (const date of DATES) {
      const { givens, solution } = dailyPuzzle(sizeId, date);
      expect(solution.every((v) => v >= 1 && v <= SIZES[sizeId].n)).toBe(true);
      expect(findConflicts(sizeId, solution).size).toBe(0);
      expect(givens.every((v, i) => !v || v === solution[i])).toBe(true);
      expect(countSolutions(sizeId, givens)).toBe(1);
    }
  });

  test('can be finished with hints alone, and every hint is right', () => {
    for (const date of DATES) {
      const { givens, solution } = dailyPuzzle(sizeId, date);
      const grid = [...givens];
      while (grid.includes(0)) {
        const step = nextStep(sizeId, grid);
        expect(step.value).toBe(solution[step.cell]);
        grid[step.cell] = step.value;
      }
    }
  });

  test('change from day to day', () => {
    expect(new Set(DATES.map((date) => dailyPuzzle(sizeId, date).givens.join(''))).size).toBe(DATES.length);
  });
});

test('a known date always gives the same puzzle, so an update never swaps one mid-game', () => {
  expect(dailyPuzzle('mini', '2027-01-01').givens.join('')).toMatchInlineSnapshot(`"300065060000130500002043000030410002"`);
  expect(dailyPuzzle('classic', '2027-01-01').givens.join('')).toMatchInlineSnapshot(`"200600475005004368006000010400390006062070540800046009080000200634200800521003004"`);
});

describe('streak', () => {
  beforeEach(() => localStorage.clear());

  test('grows on consecutive days, counts a day once, and restarts after a gap', () => {
    recordFinish('2026-12-31');
    recordFinish('2026-12-31');
    expect(currentStreak('2026-12-31')).toEqual({ days: 1, playedToday: true });
    recordFinish('2027-01-01');
    expect(currentStreak('2027-01-01')).toEqual({ days: 2, playedToday: true });
    expect(currentStreak('2027-01-02')).toEqual({ days: 2, playedToday: false });
    expect(currentStreak('2027-01-03')).toEqual({ days: 0, playedToday: false });
    recordFinish('2027-01-03');
    expect(currentStreak('2027-01-03').days).toBe(1);
  });

  test('finishing an older puzzle after a newer one changes nothing', () => {
    recordFinish('2027-01-02');
    recordFinish('2027-01-01');
    expect(currentStreak('2027-01-02')).toEqual({ days: 1, playedToday: true });
  });

  test.each(['{oops', 'null', '{"last":5,"days":3}', '{"last":"2027-01-01","days":-2}'])('ignores bad data: %s', (bad) => {
    localStorage.setItem('cryptic-streak', bad);
    expect(currentStreak('2027-01-01').days).toBe(0);
    recordFinish('2027-01-01');
    expect(currentStreak('2027-01-01').days).toBe(1);
  });
});

test('dates, times and results read correctly', () => {
  expect(dayBefore('2027-03-01')).toBe('2027-02-28');
  expect([5, 65, 3725].map(formatTime)).toEqual(['0:05', '1:05', '1:02:05']);
  expect(resultText({ name: 'Sudoku', date: '2027-01-01', seconds: 65, hints: 1, url: 'https://x.test/sudoku' })).toBe(
    'Cryptic Sudoku, 1 January\nSolved in 1:05 with 1 hint\nhttps://x.test/sudoku'
  );
});

test('a saved game is only returned for its own date', () => {
  writeGame('g', '2027-01-01', { values: [1] });
  expect(readGame('g', '2027-01-01').values).toEqual([1]);
  expect(readGame('g', '2027-01-02')).toBeNull();
});
