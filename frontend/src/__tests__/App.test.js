/**
 * Homepage, navigation, theme and Cipher Lab.
 * `fetch` is routed to the real cipher API handler.
 */
import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import App from '../App';

const { handleCipherRequest } = require('../../../backend/lib/cipherApi');

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  window.scrollTo = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  global.fetch = jest.fn(async (url, options) => {
    const operation = url.replace(/^.*\//, '');
    const { status, body } = handleCipherRequest(operation, JSON.parse(options.body), { logger: () => {} });
    return { ok: status < 400, status, json: async () => body };
  });
});

afterEach(() => {
  delete global.fetch;
});

const disk = () => screen.getByRole('slider', { name: 'Cipher disk' });
const isSolved = () => /You broke it/.test(screen.getByRole('status').textContent);

test('turning the disk seven places reveals the message, and turning past it hides it again', () => {
  render(<App />);
  expect(screen.getByText('FVB QBZA IYVRL H JVKL')).toBeInTheDocument();

  const right = screen.getByRole('button', { name: 'Turn right' });
  for (let i = 0; i < 6; i++) fireEvent.click(right);
  expect(isSolved()).toBe(false);
  fireEvent.click(right);
  expect(screen.getByText('YOU JUST BROKE A CODE')).toBeInTheDocument();
  expect(isSolved()).toBe(true);

  fireEvent.click(right);
  expect(isSolved()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Turn left' }));
  expect(isSolved()).toBe(true);
});

test('the disk is a keyboard slider that wraps and reads its message aloud', () => {
  render(<App />);
  fireEvent.keyDown(disk(), { key: 'ArrowLeft' });
  expect(disk()).toHaveAttribute('aria-valuenow', '25');
  for (let i = 0; i < 8; i++) fireEvent.keyDown(disk(), { key: 'ArrowRight' });
  expect(disk()).toHaveAttribute('aria-valuenow', '7');
  expect(disk()).toHaveAttribute('aria-valuetext', '7 places, reads you just broke a code');
  fireEvent.keyDown(disk(), { key: 'Home' });
  expect(disk()).toHaveAttribute('aria-valuenow', '0');
});

test('the level path shows saved progress, locks the rest, and opens the chosen level', async () => {
  localStorage.setItem('cipherGameProgress', JSON.stringify({ highestLevel: 3, scores: { 1: 90, 2: 150 }, totalScore: 240 }));
  render(<App />);
  expect(screen.getByRole('button', { name: 'Level 1, Caesar shift, cleared' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Level 3, Polybius square, open' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Level 4, Rail fence, locked' })).toBeDisabled();
  expect(screen.getAllByRole('button', { name: /^Level \d+,/ })).toHaveLength(15);

  expect(screen.getByRole('button', { name: 'Continue at level 3' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Level 2, Caesar shift, cleared' }));
  expect(await screen.findByText('Level 2 of 15')).toBeInTheDocument();
});

test.each([['corrupt', '{oops'], ['null', 'null'], ['wrong shape', '{"highestLevel":"x","scores":null}']])(
  'unreadable progress (%s) is treated as a new player',
  (_, saved) => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('cipherGameProgress', saved);
    render(<App />);
    expect(screen.getByRole('button', { name: 'Play CipherQuest' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Level 2, Caesar shift, locked' })).toBeDisabled();
    console.error.mockRestore();
  }
);

test('a finished campaign offers to start again from level 1', async () => {
  localStorage.setItem('cipherGameProgress', JSON.stringify({ highestLevel: 16, scores: { 15: 10 }, totalScore: 10 }));
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Play CipherQuest again' }));
  expect(await screen.findByText('Level 1 of 15')).toBeInTheDocument();
});

test('planned games are named but have nothing to press', () => {
  render(<App />);
  const section = screen.getByRole('region', { name: 'Planned next' });
  expect(within(section).getByText('Daily Code')).toBeInTheDocument();
  expect(within(section).getByText('You can’t play these yet.')).toBeInTheDocument();
  expect(within(section).queryByRole('button')).not.toBeInTheDocument();
});

test('theme toggle switches and remembers the theme', () => {
  const { unmount } = render(<App />);
  expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
  expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  expect(localStorage.getItem('cryptic-theme')).toBe('dark');
  unmount();

  render(<App />);
  expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
});

test('Play CipherQuest opens level 1 and Leave game returns home', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Play CipherQuest' }));
  await screen.findByText('Level 1 of 15');
  expect(screen.getByRole('heading', { name: 'Caesar shift' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Leave game/ }));
  expect(screen.getByRole('heading', { name: 'Turn the disk until you can read this.' })).toBeInTheDocument();
});

test('Cipher Lab encrypts and decodes with the real API and shows validation errors', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Open Cipher Lab' }));
  expect(screen.getByRole('heading', { name: 'Cipher Lab' })).toBeInTheDocument();

  const submitButton = (name) => screen.getAllByRole('button', { name }).find((b) => b.type === 'submit');

  // Default: Caesar, shift 5, "The path is open".
  fireEvent.click(submitButton('Encrypt'));
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('Ymj ufym nx tujs');

  fireEvent.change(screen.getByLabelText('Cipher'), { target: { value: 'vigenere' } });
  fireEvent.change(screen.getByLabelText('Keyword'), { target: { value: 'LEMON' } });
  fireEvent.click(screen.getByRole('button', { name: 'Decode', pressed: false }));
  fireEvent.change(screen.getByLabelText('Encrypted text'), { target: { value: 'LXFOPV EF RNHR' } });
  fireEvent.click(submitButton('Decode'));
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('ATTACK AT DAWN');

  fireEvent.change(screen.getByLabelText('Cipher'), { target: { value: 'hill' } });
  fireEvent.change(screen.getByLabelText('Key matrix'), { target: { value: '2x2:2,4,2,4' } });
  fireEvent.click(submitButton('Decode'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Hill key matrix must be invertible modulo 26');
});

test('opening Cipher Lab from the game returns to the same level', async () => {
  localStorage.setItem('cipherGameProgress', JSON.stringify({ highestLevel: 15, scores: {}, totalScore: 0 }));
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Continue at level 15' }));
  await screen.findByText('Level 15 of 15');
  fireEvent.click(screen.getByRole('button', { name: 'Level 4' }));
  await screen.findByText('Level 4 of 15');

  fireEvent.click(screen.getByRole('button', { name: 'Try it in Cipher Lab' }));
  expect(screen.getByRole('heading', { name: 'Cipher Lab' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Back to CipherQuest' }));
  await waitFor(() => expect(screen.getByText('Level 4 of 15')).toBeVisible());
});

test('About Cryptic opens an accessible dialog', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'About' }));
  const dialog = screen.getByRole('dialog', { name: 'About Cryptic' });
  expect(dialog).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

// ---- Interaction audit regressions ----

test('About dialog keeps keyboard focus inside and returns it to the trigger on close', () => {
  render(<App />);
  const trigger = screen.getByRole('button', { name: 'About' });
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'About Cryptic' });
  const close = within(dialog).getByRole('button', { name: 'Close' });
  const link = within(dialog).getByRole('link', { name: 'Yash Jha' });
  expect(close).toHaveFocus();

  // Tab from the last control wraps to the first; Shift+Tab from the first wraps to the last.
  fireEvent.keyDown(close, { key: 'Tab' });
  expect(link).toHaveFocus();
  fireEvent.keyDown(link, { key: 'Tab', shiftKey: true });
  expect(close).toHaveFocus();

  fireEvent.keyDown(close, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

test('Cipher Lab Clear resets text, key, result and error', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Open Cipher Lab' }));
  const submit = () => screen.getAllByRole('button', { name: 'Encrypt' }).find((b) => b.type === 'submit');

  fireEvent.change(screen.getByLabelText('Cipher'), { target: { value: 'vigenere' } });
  fireEvent.change(screen.getByLabelText('Keyword'), { target: { value: 'LEMON' } });
  fireEvent.click(submit());
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('Elq dnel ug baiz');

  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.getByLabelText('Message')).toHaveValue('');
  expect(screen.getByLabelText('Keyword')).toHaveValue('');
  expect(screen.queryByTestId('lab-result')).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('Cipher Lab never shows a stale result next to a validation error', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Open Cipher Lab' }));
  const submit = () => screen.getAllByRole('button', { name: 'Encrypt' }).find((b) => b.type === 'submit');

  fireEvent.click(submit());
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('Ymj ufym nx tujs');

  fireEvent.change(screen.getByLabelText('Message'), { target: { value: '   ' } });
  fireEvent.click(submit());
  expect(screen.getByRole('alert')).toHaveTextContent('Enter some text first.');
  expect(screen.queryByTestId('lab-result')).not.toBeInTheDocument();
});

test('Cipher Lab explains an unreachable service in plain language and recovers', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Open Cipher Lab' }));
  global.fetch.mockImplementationOnce(async () => ({
    ok: false,
    status: 500,
    json: async () => {
      throw new Error('not json');
    }
  }));
  const submit = () => screen.getAllByRole('button', { name: 'Encrypt' }).find((b) => b.type === 'submit');
  fireEvent.click(submit());
  expect(await screen.findByRole('alert')).toHaveTextContent('The cipher service could not be reached. Please try again.');
  expect(submit()).not.toBeDisabled();

  fireEvent.click(submit());
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('Ymj ufym nx tujs');
});

test('in Cipher Lab the disk sets the Caesar shift, and turning it drops the old result', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Open Cipher Lab' }));
  const submit = () => screen.getAllByRole('button', { name: 'Encrypt' }).find((b) => b.type === 'submit');
  expect(disk()).toHaveAttribute('aria-valuetext', '5 places, A becomes F');
  fireEvent.click(submit());
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('Ymj ufym nx tujs');

  fireEvent.click(screen.getByRole('button', { name: 'Turn left' }));
  expect(screen.queryByTestId('lab-result')).not.toBeInTheDocument();
  fireEvent.click(submit());
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('Xli texl mw stir');

  // Zero places is a real position on the disk: the message comes back unchanged.
  fireEvent.keyDown(disk(), { key: 'Home' });
  fireEvent.click(submit());
  expect(await screen.findByTestId('lab-result')).toHaveTextContent('The path is open');
});

test('Cipher Lab ignores an answer that arrives after the input changed', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Open Cipher Lab' }));
  const submit = () => screen.getAllByRole('button', { name: /Encrypt|Working/ }).find((b) => b.type === 'submit');
  let answer;
  global.fetch.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
  fireEvent.click(submit());
  fireEvent.click(screen.getByRole('button', { name: 'Turn right' }));
  await act(async () => answer({ ok: true, status: 200, json: async () => ({ result: 'OLD ANSWER' }) }));
  expect(screen.queryByText('OLD ANSWER')).not.toBeInTheDocument();
  expect(submit()).toBeEnabled();
});

test('clearing a level writes out the answer and moves focus to the result', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Play CipherQuest' }));
  await screen.findByText('Level 1 of 15');
  const { generateLevel } = require('../game/levels');
  const level = generateLevel(1);
  const answer = handleCipherRequest('encrypt', { text: level.plaintext, cipher_type: level.cipher, key: level.key }).body.result;
  fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: answer } });
  fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
  await screen.findByText('Level 1 cleared');
  expect(screen.getByText(answer)).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveFocus();
});
