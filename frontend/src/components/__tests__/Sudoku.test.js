import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../App';
import { dailyPuzzle, peersOf } from '../../game/sudoku';

const DATE = '2027-01-01';
const { givens, solution } = dailyPuzzle('mini', DATE);
const firstEmpty = givens.indexOf(0);

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2027, 0, 1, 10));
  localStorage.clear();
  window.scrollTo = jest.fn();
  window.history.replaceState(null, '', '/sudoku/mini');
});
afterEach(() => jest.useRealTimers());

const cells = () => screen.getAllByRole('gridcell');
const board = () => screen.getByRole('grid');
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const type = (cell, key) => {
  fireEvent.click(cells()[cell]);
  fireEvent.keyDown(cells()[cell], { key: String(key) });
};
const solve = (skip = []) => givens.forEach((v, cell) => { if (!v && !skip.includes(cell) && cells()[cell].textContent !== String(solution[cell])) type(cell, solution[cell]); });

test('opens at its own address with the first empty square ready to type in', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'Sudoku Mini' })).toBeInTheDocument();
  expect(document.title).toBe('Sudoku Mini | Cryptic');
  expect(cells()).toHaveLength(36);
  expect(cells()[firstEmpty]).toHaveFocus();
});

test('solving it shows the time, counts the streak and survives a reload', () => {
  const { unmount } = render(<App />);
  act(() => jest.advanceTimersByTime(65000));
  solve();
  expect(screen.getByRole('heading', { name: 'Solved in 1:05' })).toBeInTheDocument();
  expect(screen.getByText(/didn’t use any hints/)).toBeInTheDocument();
  act(() => jest.advanceTimersByTime(5000));
  unmount();

  render(<App />);
  expect(screen.getByRole('heading', { name: 'Solved in 1:05' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Cryptic home' }));
  expect(screen.getByText('You’re on a 1-day streak.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sudoku Mini Solved in 1:05' })).toHaveAttribute('href', '/sudoku/mini');
});

test('an unfinished puzzle is kept, with its notes, hints and time', () => {
  const { unmount } = render(<App />);
  type(firstEmpty, solution[firstEmpty]);
  click('Notes');
  const second = givens.indexOf(0, firstEmpty + 1);
  type(second, 3);
  act(() => jest.advanceTimersByTime(9000));
  unmount();
  render(<App />);
  expect(cells()[firstEmpty]).toHaveTextContent(String(solution[firstEmpty]));
  expect(cells()[second].getAttribute('aria-label')).toMatch(/notes 3$/);
  expect(screen.getByRole('timer')).toHaveTextContent('0:09');
});

test('given numbers cannot be changed, and repeats are marked', () => {
  render(<App />);
  const given = givens.findIndex(Boolean);
  type(given, givens[given] === 1 ? 2 : 1);
  expect(cells()[given]).toHaveTextContent(String(givens[given]));
  expect(screen.getByRole('status')).toHaveTextContent('part of the puzzle');

  const peerValue = givens[peersOf('mini', firstEmpty).find((p) => givens[p])];
  type(firstEmpty, peerValue);
  expect(cells()[firstEmpty]).toHaveAttribute('aria-invalid', 'true');
  fireEvent.keyDown(cells()[firstEmpty], { key: 'Backspace' });
  expect(cells()[firstEmpty].getAttribute('aria-label')).toMatch(/empty$/);
});

test('undo steps back, from the button and the keyboard', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  type(firstEmpty, 1);
  type(firstEmpty, 2);
  click('Undo');
  expect(cells()[firstEmpty]).toHaveTextContent('1');
  fireEvent.keyDown(cells()[firstEmpty], { key: 'z', ctrlKey: true });
  expect(cells()[firstEmpty].getAttribute('aria-label')).toMatch(/empty$/);
});

test('a hint points out a mistake first, then fills a square and says why', () => {
  render(<App />);
  const wrong = (solution[firstEmpty] % 6) + 1;
  type(firstEmpty, wrong);
  click('Hint');
  expect(screen.getByRole('status')).toHaveTextContent(`This ${wrong} is wrong`);
  click(String(solution[firstEmpty]));
  click('Hint');
  expect(screen.getByRole('status')).toHaveTextContent(/This square is \d\. (It’s the only place|Every other number)/);
  solve();
  expect(screen.getByText(/You used 2 hints/)).toBeInTheDocument();
});

test('a full board with a mistake says so and does not count as solved', () => {
  render(<App />);
  solve([firstEmpty]);
  type(firstEmpty, (solution[firstEmpty] % 6) + 1);
  expect(screen.getByRole('status')).toHaveTextContent('something is wrong');
  expect(screen.queryByText(/Solved in/)).not.toBeInTheDocument();
});

test('arrow keys move and wrap', () => {
  render(<App />);
  act(() => cells()[0].focus());
  fireEvent.keyDown(cells()[0], { key: 'ArrowLeft' });
  expect(cells()[5]).toHaveFocus();
  fireEvent.keyDown(cells()[5], { key: 'ArrowUp' });
  expect(cells()[35]).toHaveFocus();
});

test('at midnight the puzzle in progress stays until the player moves on', () => {
  render(<App />);
  type(firstEmpty, 1);
  jest.setSystemTime(new Date(2027, 0, 2, 0, 1));
  act(() => jest.advanceTimersByTime(30000));
  expect(cells()[firstEmpty]).toHaveTextContent('1');
  click('Play today’s');
  expect(screen.getByText('2 January')).toBeInTheDocument();
  expect(within(board()).getAllByRole('gridcell').map((c) => Number(c.textContent))).toEqual(dailyPuzzle('mini', '2027-01-02').givens);
});

test('sharing copies the result without the answer', async () => {
  const writeText = jest.fn(async () => {});
  Object.assign(navigator, { clipboard: { writeText } });
  render(<App />);
  solve();
  await act(async () => click('Share result'));
  expect(writeText).toHaveBeenCalledWith('Cryptic Sudoku Mini, 1 January\nSolved in 0:00 with no hints\nhttp://localhost/sudoku/mini');
  expect(screen.getByRole('status')).toHaveTextContent('Copied');
});

test.each(['{oops', '{"date":"2027-01-01","values":[1,2]}', '{"date":"2027-01-01","values":"x","notes":7}'])(
  'bad saved data starts a fresh puzzle: %s',
  (bad) => {
    localStorage.setItem('cryptic-daily:sudoku-mini', bad);
    render(<App />);
    expect(cells().map((c) => Number(c.textContent))).toEqual(givens);
  }
);

test('browser Back returns home, and unknown addresses show the homepage', () => {
  window.history.replaceState(null, '', '/nowhere');
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'Friday’s puzzles' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Sudoku Nine by nine' }));
  expect(window.location.pathname).toBe('/sudoku');
  expect(cells()).toHaveLength(81);
  act(() => {
    window.history.replaceState(null, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(screen.getByRole('heading', { level: 1, name: 'Friday’s puzzles' })).toBeInTheDocument();
});

test('Back into CipherQuest keeps a half-typed answer', async () => {
  jest.useRealTimers();
  const { handleCipherRequest } = require('../../../../backend/lib/cipherApi');
  global.fetch = jest.fn(async (url, options) => {
    const { status, body } = handleCipherRequest(url.replace(/^.*\//, ''), JSON.parse(options.body), { logger: () => {} });
    return { ok: status < 400, status, json: async () => body };
  });
  Element.prototype.scrollIntoView = jest.fn();
  window.history.replaceState(null, '', '/cipherquest');
  render(<App />);
  await screen.findByText('Level 1 of 15');
  fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'LIP' } });
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(window.location.pathname).toBe('/');
  act(() => {
    window.history.replaceState(null, '', '/cipherquest');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(screen.getByLabelText(/Your answer/)).toHaveValue('LIP');
  delete global.fetch;
});
