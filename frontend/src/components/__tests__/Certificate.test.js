import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Certificate from '../Certificate';
import { dailyGame } from '../../game/dailyGames';
import { drawCertificate } from '../../game/certificate';

// jsdom can't draw, so only the drawing itself is replaced.
jest.mock('../../game/certificate', () => ({
  ...jest.requireActual('../../game/certificate'),
  drawCertificate: jest.fn(async () => {}),
  drawStamp: jest.fn(),
  toBlob: jest.fn(async () => new Blob(['picture'], { type: 'image/png' }))
}));

const TEXT = 'Cryptic Trail, 1 January\nSolved in 1:05 with no hints';
const URL_ = 'https://crypticgame.vercel.app/trail';
let write;

beforeEach(() => {
  localStorage.clear();
  drawCertificate.mockClear();
  drawCertificate.mockImplementation(async () => {});
  URL.createObjectURL = jest.fn(() => 'blob:picture');
  URL.revokeObjectURL = jest.fn();
  HTMLCanvasElement.prototype.getContext = () => null;
  global.ClipboardItem = jest.fn((items) => ({ items }));
  write = jest.fn(async () => {});
  Object.assign(navigator, { clipboard: { write, writeText: jest.fn(async () => {}) } });
  window.open = jest.fn(() => ({}));
  delete window.matchMedia;
});
afterEach(() => {
  delete navigator.share;
  delete navigator.canShare;
});

const show = async (props = {}) => {
  render(<Certificate open onClose={() => {}} info={dailyGame('trail')} date="2027-01-01" seconds={65} hints={0} {...props} />);
  await screen.findByRole('img', { name: /Certificate/ });
};
const phone = () => { window.matchMedia = (query) => ({ matches: query.includes('coarse') }); };
const status = () => screen.getByRole('status');

test('on a computer each app gets its own page, with the picture copied first', async () => {
  await show();
  const links = ['WhatsApp', 'LinkedIn', 'X'].map((name) => screen.getByRole('link', { name }));
  const [whatsapp, linkedin, x] = links.map((link) => new URL(link.href));
  expect(whatsapp.host).toBe('wa.me');
  expect(whatsapp.searchParams.get('text')).toBe(`${TEXT}\n${URL_}`);
  expect(linkedin.origin + linkedin.pathname).toBe('https://www.linkedin.com/sharing/share-offsite/');
  expect(linkedin.searchParams.get('url')).toBe(URL_);
  expect(x.host).toBe('x.com');
  expect([x.searchParams.get('text'), x.searchParams.get('url')]).toEqual([TEXT, URL_]);

  fireEvent.click(links[1]);
  await waitFor(() => expect(status()).toHaveTextContent('Picture copied. Paste it into your LinkedIn post.'));
  expect(write).toHaveBeenCalledTimes(1);
  expect(window.open).toHaveBeenCalledWith(links[1].href, '_blank');
});

test('says what to do when copying or the new page is blocked', async () => {
  write.mockRejectedValue(new Error('blocked'));
  window.open = jest.fn(() => null);
  await show();
  fireEvent.click(screen.getByRole('link', { name: 'X' }));
  await waitFor(() => expect(status()).toHaveTextContent('Download it, then add it yourself. Your browser blocked X’s page'));
});

test('on a phone, Share sends the picture and the words together', async () => {
  phone();
  navigator.canShare = () => true;
  navigator.share = jest.fn(async () => {});
  await show();
  expect(screen.queryByRole('link', { name: 'WhatsApp' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  await waitFor(() => expect(navigator.share).toHaveBeenCalled());
  const sent = navigator.share.mock.calls[0][0];
  expect(sent.files[0]).toMatchObject({ name: 'cryptic-trail.png', type: 'image/png' });
  expect(sent.text).toBe(`${TEXT}\n${URL_}`);

  navigator.share.mockRejectedValue(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  await waitFor(() => expect(status()).toHaveTextContent('Copy or download the picture instead'));
});

test('a phone that can’t send pictures still shares the words', async () => {
  phone();
  navigator.share = jest.fn(async () => {});
  await show();
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  await waitFor(() => expect(navigator.share).toHaveBeenCalled());
  expect(navigator.share).toHaveBeenCalledWith({ text: `${TEXT}\n${URL_}` });
});

test('a name goes on the picture and stays in this browser only', async () => {
  global.fetch = jest.fn();
  await show();
  fireEvent.change(screen.getByLabelText('Your name (optional)'), { target: { value: 'Asha' } });
  expect(localStorage.getItem('cryptic-name')).toBe('Asha');
  await waitFor(() => expect(drawCertificate.mock.calls.some(([, details]) => details.name === 'Asha')).toBe(true));
  expect(screen.getByRole('link', { name: 'WhatsApp' }).href).not.toContain('Asha');
  expect(global.fetch).not.toHaveBeenCalled();
  delete global.fetch;
});

test('extras say so and leave out the streak', async () => {
  localStorage.setItem('cryptic-streak', JSON.stringify({ last: '2027-01-01', days: 4 }));
  await show({ date: '2027-01-01#3' });
  expect(drawCertificate.mock.calls[0][1].streak).toBe(0);
  expect(decodeURIComponent(screen.getByRole('link', { name: 'WhatsApp' }).href)).toContain('Cryptic Trail extra 3, 1 January');
});

test('without a picture, the text can still be copied', async () => {
  drawCertificate.mockRejectedValue(new Error('no canvas'));
  render(<Certificate open onClose={() => {}} info={dailyGame('trail')} date="2027-01-01" seconds={65} hints={0} />);
  expect(await screen.findByText(/picture couldn’t be made/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Copy text' }));
  await waitFor(() => expect(within(screen.getByRole('dialog', { name: 'Share your result' })).getByRole('status')).toHaveTextContent('Text copied'));
  expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${TEXT}\n${URL_}`);
});
