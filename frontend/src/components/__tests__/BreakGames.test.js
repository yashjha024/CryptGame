import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { dailyChaiSort, pour, solve } from '../../game/chaiSort';
import { dailyBill } from '../../game/splitBill';
import { dailyCables, turned } from '../../game/cables';

const DAY = '2027-01-01';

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
const button = (name) => screen.getByRole('button', { name });
const click = (name) => {
  fireEvent.click(button(name));
  if (name === 'Hint') act(() => jest.advanceTimersByTime(15000)); // past the wait for the next one
};
const status = () => screen.getByRole('status').textContent;
const solvedHeading = () => screen.queryByRole('heading', { name: /^Solved in/ });

describe.each([['/chai-sort', 'Chai Sort'], ['/split-the-bill', 'Split the Bill'], ['/cables', 'Cables']])('%s', (path, name) => {
  test('opens at its address, finishes with hints, counts for the streak and leads to extras', () => {
    open(path);
    expect(document.title).toBe(`${name} | Cryptic`);
    for (let i = 0; i < 40 && !solvedHeading(); i++) click('Hint');
    expect(solvedHeading()).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cryptic-streak'))).toEqual({ last: DAY, days: 1 });
    fireEvent.click(screen.getByRole('link', { name: `Play another ${name}` }));
    expect(screen.getByText('1 January, extra 1')).toBeInTheDocument();
    expect(solvedHeading()).not.toBeInTheDocument();
  });

  test('is kept after a reload, and can be undone and started again', () => {
    const { unmount } = open(path);
    click('Hint');
    click('Hint');
    unmount();
    open(path);
    expect(button('Undo')).toBeDisabled();
    expect(button('Start again')).toBeEnabled();
    click('Start again');
    expect(button('Start again')).toBeDisabled();
    click('Undo');
    expect(button('Start again')).toBeEnabled();
  });
});

describe('Chai Sort', () => {
  const glass = (index) => button(new RegExp(`^Glass ${index + 1},`));

  test('can be finished by tapping', () => {
    open('/chai-sort');
    let glasses = dailyChaiSort(DAY).start;
    solve(glasses).forEach((move) => {
      fireEvent.click(glass(move[0]));
      fireEvent.click(glass(move[1]));
      glasses = pour(glasses, move);
    });
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('says what is held, refuses a wrong pour, and lets go', () => {
    open('/chai-sort');
    const { start } = dailyChaiSort(DAY);
    const other = start.findIndex((one, i) => i && one.length && one[3] !== start[0][3]);
    fireEvent.click(glass(0));
    expect(status()).toMatch(/^Holding \d .*Now pick a glass\.$/);
    expect(glass(0)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(glass(other));
    expect(status()).toBe('That glass is full.');
    fireEvent.click(glass(5));
    expect(status()).toMatch(/That glass is empty/);
    fireEvent.click(glass(0));
    fireEvent.keyDown(glass(0), { key: 'Escape' });
    expect(glass(0)).toHaveAttribute('aria-pressed', 'false');
  });

  test('arrow keys move between glasses', () => {
    open('/chai-sort');
    expect(glass(0)).toHaveFocus();
    fireEvent.keyDown(glass(0), { key: 'ArrowLeft' });
    expect(glass(6)).toHaveFocus();
  });
});

describe('Split the Bill', () => {
  const { items, solution } = dailyBill(DAY);
  const item = (index) => button(new RegExp(`^${items[index].name}, `));

  test('tapping gives an item to you, then your friend, then back', () => {
    open('/split-the-bill');
    expect(item(0)).toHaveAccessibleName(/not shared yet$/);
    fireEvent.click(item(0));
    expect(item(0)).toHaveAccessibleName(/with you$/);
    expect(screen.getByText(`₹${items[0].price} apart`)).toBeInTheDocument();
    fireEvent.click(item(0));
    expect(item(0)).toHaveAccessibleName(/with friend$/);
    fireEvent.click(item(0));
    expect(item(0)).toHaveAccessibleName(/not shared yet$/);
  });

  test('can be finished by tapping, and shows both receipts', () => {
    open('/split-the-bill');
    solution.forEach((side, i) => { for (let taps = 0; taps < side; taps++) fireEvent.click(item(i)); });
    expect(solvedHeading()).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'You pay' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Friend pays' })).toBeInTheDocument();
  });

  test('can be finished with the arrow keys, and says when an uneven split is complete', () => {
    open('/split-the-bill');
    items.forEach((_, i) => fireEvent.keyDown(item(i), { key: 'ArrowLeft' }));
    expect(status()).toMatch(/^Everything is shared, but you’re ₹\d+ apart/);
    solution.forEach((side, i) => { if (side === 2) fireEvent.keyDown(item(i), { key: 'ArrowRight' }); });
    expect(solvedHeading()).toBeInTheDocument();
  });

  test('a hint puts a mistake right first', () => {
    open('/split-the-bill');
    const [first, second] = [1, 2].map((side) => solution.indexOf(side));
    solution.forEach((side, i) => { if (i !== second) for (let taps = 0; taps < side; taps++) fireEvent.click(item(i)); });
    fireEvent.keyDown(item(second), { key: 'ArrowLeft' });
    click('Hint');
    expect(first).not.toBe(second);
    expect(solvedHeading()).toBeInTheDocument();
  });
});

describe('Cables', () => {
  const { start, solution } = dailyCables(DAY);
  const tile = (cell) => button(new RegExp(`^Row ${Math.floor(cell / 5) + 1}, column ${(cell % 5) + 1},`));

  test('can be finished by turning tiles', () => {
    open('/cables');
    start.forEach((wires, cell) => {
      for (let turns = 0; turned(wires, turns) !== solution[cell]; turns++) fireEvent.click(tile(cell));
    });
    expect(solvedHeading()).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Tiles, 25 of 25 have power' })).toBeInTheDocument();
  });

  test('a hint pins its tile, which then stays put', () => {
    open('/cables');
    click('Hint');
    const pinned = screen.getAllByRole('button', { name: /pinned$/ });
    expect(pinned).toHaveLength(1);
    const before = pinned[0].getAttribute('aria-label');
    fireEvent.click(pinned[0]);
    expect(screen.getByRole('button', { name: /pinned$/ })).toHaveAccessibleName(before);
    expect(status()).toMatch(/pinned/);
  });

  test('arrow keys move without wrapping round the edges', () => {
    open('/cables');
    expect(tile(12)).toHaveFocus();
    act(() => tile(4).focus());
    fireEvent.keyDown(tile(4), { key: 'ArrowRight' });
    expect(tile(4)).toHaveFocus();
    fireEvent.keyDown(tile(4), { key: 'ArrowDown' });
    expect(tile(9)).toHaveFocus();
  });
});
