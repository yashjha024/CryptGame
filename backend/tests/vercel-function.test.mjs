/**
 * Calls the real Vercel Functions (api/*.mjs) with standard Request objects.
 * Local only: Vercel's rewrites and headers are checked against vercel.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import encrypt from '../../api/encrypt.mjs';
import decrypt from '../../api/decrypt.mjs';

const SITE = 'https://cryptgame.example';
let ip = 0;
const call = (fn, body, { method = 'POST', headers = {}, client = `198.51.100.${++ip}` } = {}) =>
  fn.fetch(new Request(`${SITE}/api/x`, {
    method,
    headers: { 'content-type': 'application/json', 'x-vercel-forwarded-for': client, ...headers },
    ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  }));
const caesar = (text) => ({ text, cipher_type: 'caesar', key: '3' });

test('encrypt and decrypt each run their own operation', async () => {
  assert.equal((await (await call(encrypt, caesar('HELLO'))).json()).result, 'KHOOR');
  assert.equal((await (await call(decrypt, caesar('KHOOR'))).json()).result, 'HELLO');
});

test('same-origin browsers are allowed and foreign origins refused', async () => {
  assert.equal((await call(encrypt, caesar('A'), { headers: { origin: SITE } })).status, 200);
  assert.equal((await call(encrypt, caesar('A'), { headers: { origin: 'https://evil.example' } })).status, 403);
});

test('limits and safe errors apply', async () => {
  assert.equal((await call(encrypt, '{oops')).status, 400);
  assert.equal((await call(encrypt, null, { method: 'GET' })).status, 405);
  assert.equal((await call(encrypt, caesar('A'.repeat(5001)))).status, 413);
  assert.equal((await call(encrypt, caesar('A'.repeat(40000)))).status, 413);
});

test('one client is limited after 120 requests; others are not', async () => {
  for (let i = 0; i < 120; i++) assert.equal((await call(encrypt, caesar('A'), { client: 'busy' })).status, 200);
  assert.equal((await call(encrypt, caesar('A'), { client: 'busy' })).status, 429);
  assert.equal((await call(encrypt, caesar('A'))).status, 200);
});

test('vercel.json routes the public paths to the functions and game addresses to the site', () => {
  const { rewrites } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(rewrites, [
    { source: '/encrypt', destination: '/api/encrypt' },
    { source: '/decrypt', destination: '/api/decrypt' },
    { source: '/(cipherquest|lab)', destination: '/index.html' },
    { source: '/:game(sudoku|sudoku/mini|trail|quilt|double-up|chai-sort|split-the-bill|cables)', destination: '/:game.html' },
    { source: '/:game(sudoku|sudoku/mini|trail|quilt|double-up|chai-sort|split-the-bill|cables)/more', destination: '/:game.html' },
  ]);
});
