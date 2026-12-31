import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../App';
import { DAILY_GAMES, glance } from '../../game/dailyGames';
import { lessonFor } from '../lessons';

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2027, 0, 1, 10));
  localStorage.clear();
  window.scrollTo = jest.fn();
});
afterEach(() => jest.useRealTimers());

const open = (path) => {
  window.history.replaceState(null, '', path);
  return render(<App />);
};
const dialog = () => screen.queryByRole('dialog', { name: /^How to play/ });
const step = () => within(dialog()).getByRole('button', { name: /^Do this step/ });
const says = () => within(dialog()).getByRole('status').textContent;
const passTime = (seconds) => act(() => jest.advanceTimersByTime(seconds * 1000));
const time = () => screen.getByRole('timer').textContent;

describe.each(DAILY_GAMES.map((info) => [info.name, info]))('%s', (_, info) => {
  test('teaches a new player once, step by step, ending on a win', () => {
    const { unmount } = open(info.path);
    expect(dialog()).toBeInTheDocument();
    const { steps } = lessonFor(info.id);
    steps.slice(0, -1).forEach(({ say }) => {
      passTime(0.1);
      expect(says()).toBe(say);
      // Each step puts the keyboard on the one thing to press.
      expect(step()).toHaveFocus();
      fireEvent.click(step());
    });
    expect(says()).toMatch(/win\.$/);
    fireEvent.click(within(dialog()).getByRole('button', { name: `Play ${info.name}` }));
    expect(dialog()).not.toBeInTheDocument();
    unmount();
    open(info.path);
    expect(dialog()).not.toBeInTheDocument();
  });
});

test('Trail’s lesson shows that joining the numbers is not enough', () => {
  open('/trail');
  fireEvent.click(step());
  fireEvent.click(step());
  expect(says()).toMatch(/4 squares are still empty\. You only win when every square is filled/);
});

test('can be skipped for good, and opened again from the rule', () => {
  const { unmount } = open('/quilt');
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Skip' }));
  unmount();
  open('/quilt');
  expect(dialog()).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
  expect(dialog()).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(dialog()).not.toBeInTheDocument();
});

test('learning one Sudoku counts for both', () => {
  const { unmount } = open('/sudoku/mini');
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Skip' }));
  unmount();
  open('/sudoku');
  expect(dialog()).not.toBeInTheDocument();
});

test('someone who has played here before is not taught again, but opening the page is not playing', () => {
  const { unmount } = open('/trail');
  passTime(20); // reads the lesson and leaves
  unmount();
  const { unmount: leave } = open('/trail');
  expect(dialog()).toBeInTheDocument();
  leave();
  localStorage.setItem('cryptic-daily:trail', JSON.stringify({ date: '2026-12-20', seconds: 80, solved: true }));
  open('/trail');
  expect(dialog()).not.toBeInTheDocument();
});

test('the clock waits for the lesson, and practice leaves the puzzle and streak alone', () => {
  open('/trail');
  passTime(9);
  fireEvent.click(step());
  expect(time()).toBe('0:00');
  expect(screen.getByText('1 of 36 squares filled')).toBeInTheDocument();
  expect(localStorage.getItem('cryptic-streak')).toBeNull();
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Skip' }));
  passTime(3);
  expect(time()).toBe('0:03');
});

test('the first hint is free, then each one waits 15 seconds, even after a reload', () => {
  localStorage.setItem('cryptic-learned', JSON.stringify(['trail']));
  const { unmount } = open('/trail');
  const hint = () => screen.getByRole('button', { name: /^Hint/ });
  fireEvent.click(hint());
  expect(screen.getByText('2 of 36 squares filled')).toBeInTheDocument();
  expect(hint()).toHaveTextContent('Hint in 15');
  fireEvent.click(hint());
  expect(screen.getByText('2 of 36 squares filled')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Try a move while the next hint gets ready.');
  passTime(5);
  expect(hint()).toHaveTextContent('Hint in 10');
  unmount();
  open('/trail');
  expect(hint()).toHaveTextContent('Hint in 10');
  passTime(10);
  expect(hint()).toHaveTextContent(/^Hint$/);
  fireEvent.click(hint());
  expect(screen.getByText('3 of 36 squares filled')).toBeInTheDocument();
});

test('the homepage makes no puzzle nobody has opened', () => {
  const spies = DAILY_GAMES.map((info) => jest.spyOn(info, 'load'));
  open('/');
  spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
  expect(glance(DAILY_GAMES[0], '2027-01-01')).toEqual({ solved: false, started: false });
  spies.forEach((spy) => spy.mockRestore());
});
