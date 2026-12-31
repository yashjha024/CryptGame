/**
 * Plays the real CipherGame component through all 15 levels.
 * `fetch` is routed to the real cipher API handler (backend/lib/cipherApi.js),
 * so the level configuration, API, answer comparison, scoring and progression
 * all run as in the app; only the network hop is replaced.
 */
import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CipherGame from '../CipherGame';
import { generateLevel, getKeyDisplay, getModeInstruction } from '../../game/levels';

const { handleCipherRequest } = require('../../../../backend/lib/cipherApi');

jest.setTimeout(60000);

function apiResult(operation, level, text) {
  return handleCipherRequest(operation, { text, cipher_type: level.cipher, key: level.key }).body.result;
}

/** Challenge shown and the answer a player who solved it would type. */
function expectedFor(number) {
  const level = generateLevel(number);
  const ciphertext = apiResult('encrypt', level, level.plaintext);
  return {
    level,
    challenge: level.mode === 'encrypt' ? level.plaintext : ciphertext,
    answer: level.mode === 'encrypt' ? ciphertext : level.plaintext
  };
}

function renderGame(props = {}) {
  return render(<CipherGame onLeave={() => {}} onOpenLab={() => {}} {...props} />);
}

beforeEach(() => {
  localStorage.clear();
  global.fetch = jest.fn(async (url, options) => {
    const operation = url.replace(/^.*\//, '');
    const { status, body } = handleCipherRequest(operation, JSON.parse(options.body), { logger: () => {} });
    return { ok: status < 400, status, json: async () => body };
  });
});

afterEach(() => {
  delete global.fetch;
});

async function waitForLevel(number) {
  const { level, challenge } = expectedFor(number);
  await screen.findByText(`Level ${number} of 15`);
  await waitFor(() => expect(screen.getByTestId('challenge-text')).toHaveTextContent(challenge, { normalizeWhitespace: false }));
  await waitFor(() => expect(screen.getByLabelText(/Your answer/)).not.toBeDisabled());
  return level;
}

function submit(answer) {
  fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: answer } });
  fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
}

/** Plays one level: checks what is shown, tries a wrong answer, then solves it. */
async function playLevel(number) {
  const level = await waitForLevel(number);
  const { answer } = expectedFor(number);

  // The key and the task are shown; the answer is not.
  expect(screen.getByTestId('level-key')).toHaveTextContent(getKeyDisplay(level.cipher, level.key));
  expect(screen.getByText(getModeInstruction(level.mode))).toBeInTheDocument();
  expect(screen.queryByText(answer, { exact: false })).not.toBeInTheDocument();
  expect(screen.getByText(new RegExp(`^${level.guessesAllowed} of ${level.guessesAllowed} attempts? left$`))).toBeInTheDocument();

  // A wrong answer costs one attempt; single-attempt levels then need a retry.
  const wrongAttemptsLeft = Math.max(level.guessesAllowed - 1, 0);
  submit('definitely wrong');
  if (wrongAttemptsLeft === 0) {
    await screen.findByText('Out of attempts');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitForLevel(number);
  } else {
    await screen.findByText(new RegExp(`^Not quite\\. ${wrongAttemptsLeft} of ${level.guessesAllowed}`));
  }

  // Lowercase with sloppy whitespace is still correct.
  submit(`  ${answer.toLowerCase()}  `);
  await screen.findByText(`Level ${number} cleared`);

  const progress = JSON.parse(localStorage.getItem('cipherGameProgress'));
  expect(progress.scores[number]).toBeGreaterThan(0);
  expect(progress.highestLevel).toBe(number + 1);
}

test('all 15 levels can be completed in order with human-readable answers', async () => {
  renderGame();

  for (let number = 1; number <= 14; number++) {
    await playLevel(number);
    fireEvent.click(screen.getByRole('button', { name: /Next level/ }));
  }
  await playLevel(15);
  expect(screen.queryByRole('button', { name: /Next level/ })).not.toBeInTheDocument();
  expect(screen.getByText('You have finished every CipherQuest level.')).toBeInTheDocument();

  const finalProgress = JSON.parse(localStorage.getItem('cipherGameProgress'));
  expect(Object.keys(finalProgress.scores)).toHaveLength(15);
  // Answers are checked locally after each level is built: one /encrypt per
  // level load plus one /decrypt per decrypt-level load, no requests per guess.
  // Levels 6-15 are loaded twice (initial load + retry after the wrong answer).
  const loads = 15 + 10;
  const decryptLoads = 7 + 5; // decrypt levels: 2,4,6,8,10,12,14; reloaded: 6,8,10,12,14
  expect(global.fetch).toHaveBeenCalledTimes(loads + decryptLoads);
});

test('a wrong answer on a single-attempt level fails it, and retry restores the same challenge', async () => {
  localStorage.setItem('cipherGameProgress', JSON.stringify({ highestLevel: 15, scores: {}, totalScore: 0 }));
  renderGame();
  await waitForLevel(1);

  fireEvent.click(screen.getByRole('button', { name: 'Level 8' }));
  await waitForLevel(8);
  submit('HILL CIPHER IS A POLYGRAPHIC SUBSTITUTION CIPHER BASED ON LINEAR GEOMETRY');
  await screen.findByText('Out of attempts');
  expect(screen.getByText('0 of 1 attempt left')).toBeInTheDocument();
  expect(screen.queryByText('Level 8 cleared')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitForLevel(8);
  expect(screen.getByText('1 of 1 attempt left')).toBeInTheDocument();
  submit('hill cipher is a polygraphic substitution cipher based on linear algebra');
  await screen.findByText('Level 8 cleared');
});

test('hints are revealed one at a time and reset when switching levels', async () => {
  localStorage.setItem('cipherGameProgress', JSON.stringify({ highestLevel: 15, scores: {}, totalScore: 0 }));
  renderGame();
  await waitForLevel(1);

  fireEvent.click(screen.getByRole('button', { name: 'Use a hint (2 left)' }));
  expect(screen.getByText('Hint 1:')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use a hint (1 left)' }));
  expect(screen.getByText('Hint 2:')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Use a hint' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'half typed' } });

  fireEvent.click(screen.getByRole('button', { name: 'Level 7' }));
  await waitForLevel(7);
  expect(screen.getByRole('button', { name: 'Use a hint (3 left)' })).toBeInTheDocument();
  expect(screen.getByLabelText(/Your answer/)).toHaveValue('');
  expect(screen.queryByText(/^Hint \d:/)).not.toBeInTheDocument();
});

test('keyboard: Esc leaves the game, and no single letter does anything', async () => {
  const onLeave = jest.fn();
  renderGame({ onLeave });
  await waitForLevel(1);

  fireEvent.keyDown(window, { key: 'h' });
  expect(screen.queryByText('Hint 1:')).not.toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onLeave).toHaveBeenCalledTimes(1);
});

test('Reset asks first, and Escape or keeping progress changes nothing', async () => {
  const onLeave = jest.fn();
  localStorage.setItem('cipherGameProgress', JSON.stringify({ highestLevel: 3, scores: { 1: 90 }, totalScore: 90 }));
  renderGame({ onLeave });
  await waitForLevel(1);
  fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
  expect(screen.getByRole('button', { name: 'Keep my progress' })).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(onLeave).not.toHaveBeenCalled();
  expect(JSON.parse(localStorage.getItem('cipherGameProgress')).highestLevel).toBe(3);

  fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(await screen.findByRole('button', { name: 'Level 2, locked' })).toBeDisabled();
});

test('the next level takes over the keyboard once it is ready', async () => {
  renderGame();
  await waitForLevel(1);
  submit('LIPPS');
  fireEvent.click(await screen.findByRole('button', { name: 'Next level' }));
  await waitForLevel(2);
  await waitFor(() => expect(screen.getByLabelText(/Your answer/)).toHaveFocus());
});

test('clicking the current level does not restart it or restore attempts (audit regression)', async () => {
  renderGame();
  await waitForLevel(1);
  submit('definitely wrong');
  await screen.findByText('9 of 10 attempts left');
  fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'in progress' } });

  fireEvent.click(screen.getByRole('button', { name: 'Level 1' }));

  expect(screen.getByText('9 of 10 attempts left')).toBeInTheDocument();
  expect(screen.getByLabelText(/Your answer/)).toHaveValue('in progress');
  // Only the initial load reached the API; nothing was reloaded.
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('locked levels cannot be selected', async () => {
  renderGame();
  await waitForLevel(1);
  expect(screen.getByRole('button', { name: 'Level 2, locked' })).toBeDisabled();
});

test('an API failure while loading shows an error with retry instead of stale level data', async () => {
  renderGame();
  await waitForLevel(1);

  global.fetch.mockImplementationOnce(async () => ({
    ok: false,
    status: 503,
    json: async () => {
      throw new Error('not json');
    }
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  await screen.findByText('Couldn’t load this level');
  expect(screen.getByText('The cipher service could not be reached. Please try again.')).toBeInTheDocument();
  expect(screen.queryByTestId('challenge-text')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitForLevel(1);
});
