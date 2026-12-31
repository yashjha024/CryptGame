import React from 'react';
import '@testing-library/jest-dom';
import { act, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../App';
import { canStep, dailyTrail } from '../../game/trail';
import { cellsOf, dailyQuilt } from '../../game/quilt';
import { dailyDoubleUp, finish, isStuck, join, movesOn } from '../../game/doubleUp';

const DATE = '2027-01-01';

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2027, 0, 1, 10));
  localStorage.clear();
  // These players know the games; Lesson.test.js covers the ones who don't.
  localStorage.setItem('cryptic-learned', JSON.stringify(['trail', 'double-up', 'quilt', 'chai-sort', 'split-the-bill', 'cables', 'sudoku']));
  window.scrollTo = jest.fn();
});
afterEach(() => jest.useRealTimers());

const open = (path) => {
  window.history.replaceState(null, '', path);
  return render(<App />);
};
const click = (name) => {
  fireEvent.click(screen.getByRole('button', { name }));
  if (name === 'Hint') act(() => jest.advanceTimersByTime(15000)); // past the wait for the next one
};
const status = () => screen.getByRole('status').textContent;
const solvedHeading = () => screen.queryByRole('heading', { name: /Solved in/ });

/** jsdom has no pointer events or layout, so give the board a size and send positions. */
function pointer(board, type, cell, size) {
  board.getBoundingClientRect = () => ({ left: 0, top: 0, width: size * 10, height: size * 10 });
  const event = createEvent[type](board);
  Object.assign(event, { clientX: (cell % size) * 10 + 5, clientY: Math.floor(cell / size) * 10 + 5, button: 0, pointerId: 1 });
  fireEvent(board, event);
}
const dragOver = (board, cells, size) => {
  pointer(board, 'pointerDown', cells[0], size);
  cells.slice(1).forEach((cell) => pointer(board, 'pointerMove', cell, size));
  pointer(board, 'pointerUp', cells[cells.length - 1], size);
};

describe('Trail', () => {
  const { solution, numbers } = dailyTrail(DATE);
  const grid = () => screen.getByRole('application');
  const arrow = (from, to) => ({ [-6]: 'ArrowUp', 6: 'ArrowDown', [-1]: 'ArrowLeft', 1: 'ArrowRight' }[to - from]);

  test('can be finished with the arrow keys, and counts for the streak', () => {
    open('/trail');
    expect(document.title).toBe('Trail | Cryptic');
    expect(grid()).toHaveFocus();
    solution.slice(1).forEach((cell, i) => fireEvent.keyDown(grid(), { key: arrow(solution[i], cell) }));
    expect(solvedHeading()).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cryptic-streak'))).toEqual({ last: DATE, days: 1 });
    expect(screen.getByRole('link', { name: 'Double Up, new' })).toHaveAttribute('href', '/double-up');
  });

  test('can be finished in one drag, which undoes as one move', () => {
    open('/trail');
    dragOver(grid(), solution.slice(0, 12), 6);
    expect(grid().getAttribute('aria-label')).toContain('12 of 36');
    click('Undo');
    expect(grid().getAttribute('aria-label')).toContain('1 of 36');
    dragOver(grid(), solution, 6);
    expect(solvedHeading()).toBeInTheDocument();
  });

  const filled = () => Number(grid().getAttribute('aria-label').match(/(\d+) of 36/)[1]);

  test('a drag can go all the way back, through every number', () => {
    open('/trail');
    const third = solution.indexOf(numbers[2]);
    const out = solution.slice(0, third + 1);
    dragOver(grid(), [...out, ...[...out].reverse()], 6);
    expect(filled()).toBe(1);
    dragOver(grid(), out, 6);
    expect(filled()).toBe(third + 1);
  });

  test('the end can be reached early, which says what is left and is not a win', () => {
    // A puzzle line that runs through every number but skips squares.
    const puzzle = dailyTrail(DATE);
    const end = numbers[numbers.length - 1];
    const walk = (path) => {
      if (path[path.length - 1] === end) return path.length < 36 ? path : null;
      for (const cell of [-6, 6, -1, 1].map((step) => path[path.length - 1] + step)) {
        if (cell < 0 || cell > 35 || !canStep(puzzle, path, cell)) continue;
        const found = walk([...path, cell]);
        if (found) return found;
      }
      return null;
    };
    const short = walk([numbers[0]]);
    open('/trail');
    short.slice(1).forEach((cell, i) => fireEvent.keyDown(grid(), { key: arrow(short[i], cell) }));
    const left = 36 - short.length;
    expect(status()).toBe(`You’ve reached 8, but ${left === 1 ? '1 square is' : `${left} squares are`} still empty. Go back and fill ${left === 1 ? 'it' : 'them'}.`);
    expect(solvedHeading()).not.toBeInTheDocument();
    expect(localStorage.getItem('cryptic-streak')).toBeNull();

    // The line stops there, and can go back.
    fireEvent.keyDown(grid(), { key: 'Backspace' });
    expect(filled()).toBe(short.length - 1);
    expect(status()).toBe('');
  });

  test('explains a number taken out of order, and an early finish', () => {
    open('/trail');
    pointer(grid(), 'pointerDown', numbers[2], 6);
    pointer(grid(), 'pointerUp', numbers[2], 6);
    expect(status()).toBe('Go through 2 before 3.');
  });

  test('hints alone finish it', () => {
    open('/trail');
    for (let i = 1; i < 36; i++) click('Hint');
    expect(solvedHeading()).toBeInTheDocument();
    expect(screen.getByText(/You used 35 hints/)).toBeInTheDocument();
  });
});

describe('Quilt', () => {
  const { solution } = dailyQuilt(DATE);
  const grid = () => screen.getByRole('application');
  const corners = (piece) => [cellsOf(piece)[0], cellsOf(piece).pop()];

  test('can be finished by dragging, and is kept after a reload', () => {
    const { unmount } = open('/quilt');
    dragOver(grid(), corners(solution[0]), 6);
    unmount();
    open('/quilt');
    expect(grid().getAttribute('aria-label')).toContain(`${cellsOf(solution[0]).length} of 36`);
    solution.slice(1).forEach((piece) => dragOver(grid(), corners(piece), 6));
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('can be finished with two taps a piece', () => {
    open('/quilt');
    solution.forEach((piece) => corners(piece).forEach((cell) => dragOver(grid(), [cell], 6)));
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('can be finished with the keyboard', () => {
    open('/quilt');
    let at = 0;
    const go = (cell) => {
      for (; at % 6 < cell % 6; at += 1) fireEvent.keyDown(grid(), { key: 'ArrowRight' });
      for (; at % 6 > cell % 6; at -= 1) fireEvent.keyDown(grid(), { key: 'ArrowLeft' });
      for (; at < cell; at += 6) fireEvent.keyDown(grid(), { key: 'ArrowDown' });
      for (; at > cell; at -= 6) fireEvent.keyDown(grid(), { key: 'ArrowUp' });
      fireEvent.keyDown(grid(), { key: 'Enter' });
    };
    solution.forEach((piece) => corners(piece).forEach(go));
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('says why a piece is refused, and a tap takes a piece away', () => {
    open('/quilt');
    dragOver(grid(), [0, 35], 6);
    expect(status()).toBe('That covers more than one number. Each piece holds just one.');
    dragOver(grid(), corners(solution[0]), 6);
    dragOver(grid(), [corners(solution[0])[0]], 6);
    expect(grid().getAttribute('aria-label')).toContain('0 of 36');
  });
});

describe('Double Up', () => {
  const { start, goal } = dailyDoubleUp(DATE);
  const cell = (index) => screen.getByRole('button', { name: new RegExp(`^Row ${Math.floor(index / 4) + 1}, column ${(index % 4) + 1},`) });
  const board = () => screen.getByRole('group', { name: 'Double Up board' });

  test('can be finished by tapping, and shows the goal', () => {
    open('/double-up');
    expect(screen.getByText(new RegExp(`until only ${goal} is left`))).toBeInTheDocument();
    finish(start).forEach(([from, to]) => { fireEvent.click(cell(from)); fireEvent.click(cell(to)); });
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('can be finished by dragging', () => {
    open('/double-up');
    finish(start).forEach(([from, to]) => dragOver(board(), [from, to], 4));
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('can be finished with the keyboard', () => {
    open('/double-up');
    finish(start).forEach(([from, to]) => {
      act(() => cell(from).focus());
      fireEvent.click(cell(from)); // what Enter does on a button
      fireEvent.keyDown(cell(from), { key: { [-4]: 'ArrowUp', 4: 'ArrowDown', [-1]: 'ArrowLeft', 1: 'ArrowRight' }[to - from] });
    });
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('says when it is stuck, and goes back to where it can still be finished', () => {
    open('/double-up');
    let current = start;
    // Try every order until one strands the player.
    const strand = (from, moves) => {
      if (isStuck(from)) return moves;
      for (const move of movesOn(from)) {
        const found = strand(join(from, move), [...moves, move]);
        if (found) return found;
      }
      return null;
    };
    strand(current, []).forEach(([from, to]) => { fireEvent.click(cell(from)); fireEvent.click(cell(to)); });
    expect(status()).toMatch(/you’re stuck/);
    click('Go back to where it went wrong');
    current = Array.from({ length: 16 }, (_, i) => Number(cell(i).textContent));
    expect(finish(current)).not.toBeNull();
    while (!solvedHeading()) click('Hint');
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('refuses numbers that do not match', () => {
    open('/double-up');
    let pair = null;
    start.forEach((v, i) => { if (!pair && i % 4 < 3 && v && start[i + 1] && v !== start[i + 1]) pair = [i, i + 1]; });
    if (!pair) start.forEach((v, i) => { if (!pair && i < 12 && v && start[i + 4] && v !== start[i + 4]) pair = [i, i + 4]; });
    fireEvent.click(cell(pair[0]));
    fireEvent.click(cell(pair[1]));
    expect(status()).toMatch(/don’t match/);
  });
});

describe('extra puzzles', () => {
  const finishWithHints = () => { while (!solvedHeading()) click('Hint'); };
  const map = () => document.getElementById('trail-map').textContent; // eslint-disable-line testing-library/no-node-access

  test('open after the daily one, as many as you like, without touching the streak or daily result', () => {
    const { unmount } = open('/trail');
    finishWithHints();
    const maps = [map()];
    const streak = localStorage.getItem('cryptic-streak');
    const daily = localStorage.getItem('cryptic-daily:trail');
    fireEvent.click(screen.getByRole('link', { name: 'Play another Trail' }));
    expect(window.location.pathname).toBe('/trail/more');
    for (let extra = 1; extra <= 4; extra++) {
      expect(screen.getByText(`1 January, extra ${extra}`)).toBeInTheDocument();
      maps.push(map());
      finishWithHints();
      click('Play another Trail');
    }
    expect(new Set(maps).size).toBe(5);
    expect(localStorage.getItem('cryptic-streak')).toBe(streak);
    expect(localStorage.getItem('cryptic-daily:trail')).toBe(daily);

    // An unfinished extra is still there after a reload, and can be skipped.
    click('Hint');
    unmount();
    open('/trail/more');
    expect(screen.getByText('1 January, extra 5')).toBeInTheDocument();
    expect(screen.getByRole('application').getAttribute('aria-label')).toContain('2 of 36');
    click('Skip to a different one');
    expect(screen.getByText('1 January, extra 6')).toBeInTheDocument();
  });

  test('send you to the daily puzzle first', () => {
    open('/quilt/more');
    expect(window.location.pathname).toBe('/quilt');
    expect(screen.getByText('1 January')).toBeInTheDocument();
  });

  test.each(['/sudoku', '/sudoku/mini', '/quilt', '/double-up'])('work for %s', (path) => {
    open(path);
    finishWithHints();
    fireEvent.click(screen.getByRole('link', { name: /^Play another/ }));
    expect(solvedHeading()).not.toBeInTheDocument();
    finishWithHints();
    click(/^Play another/);
    expect(screen.getByText('1 January, extra 2')).toBeInTheDocument();
  });
});

describe('homepage', () => {
  const PATHS = ['/trail', '/double-up', '/quilt', '/chai-sort', '/split-the-bill', '/cables', '/sudoku', '/sudoku/mini'];
  const mainButton = (name) => screen.getByRole('link', { name });
  const playOut = (path) => {
    const { unmount } = open(path);
    while (!solvedHeading()) click('Hint');
    unmount();
  };

  test('lists all eight puzzles and starts with the first', () => {
    open('/');
    const links = screen.getAllByRole('listitem').map((item) => within(item).getByRole('link'));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(PATHS);
    expect(mainButton('Play Trail')).toHaveAttribute('href', '/trail');
  });

  test('offers the started puzzle first, and says how far it has got', () => {
    const { unmount } = open('/quilt');
    click('Hint');
    unmount();
    open('/');
    expect(screen.getByRole('link', { name: /^Quilt \d+ squares to go$/ })).toBeInTheDocument();
    expect(mainButton('Continue Quilt')).toHaveAttribute('href', '/quilt');
  });

  test('moves on past solved puzzles, then offers extras when all are done', () => {
    playOut('/trail');
    const { unmount } = open('/');
    expect(screen.getByRole('link', { name: /^Trail Solved in/ })).toHaveAttribute('href', '/trail');
    expect(screen.getByText(/1 of 8 solved/)).toBeInTheDocument();
    expect(mainButton('Play Double Up')).toHaveAttribute('href', '/double-up');
    unmount();

    PATHS.slice(1).forEach(playOut);
    const { unmount: closeQuilt } = open('/quilt');
    expect(screen.getByText('All 8 solved today. New ones at midnight.')).toBeInTheDocument();
    closeQuilt();
    open('/');
    expect(screen.getAllByRole('link', { name: /Solved in/ })).toHaveLength(8);
    expect(mainButton('Play another Trail')).toHaveAttribute('href', '/trail/more');
  });
});
