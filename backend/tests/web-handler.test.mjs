/**
 * Tests the production Netlify Function (netlify/functions/cipher.mts) by
 * importing its real handler and calling it with standard Request objects.
 * This is a local, non-production verification: it does not exercise Netlify's
 * edge (platform rate limiting, header rules), which only runs after a deploy.
 *
 * Run: npm run test:netlify   (Node >= 22.18 / 23.6 for native .mts type stripping)
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const functionPath = path.resolve(here, '../../netlify/functions/cipher.mts');
const { default: handler, config } = await import(pathToFileURL(functionPath).href);

const require = createRequire(import.meta.url);
const { LIMITS, RATE_LIMIT, ERROR_CODES } = require('../lib/cipherApi');
const caesar = require('../ciphers/caesar');

const SITE = 'https://cryptgame1.netlify.app';
let ipCounter = 0;
const freshContext = () => ({ ip: `203.0.113.${++ipCounter % 250}-${ipCounter}` });

function post(pathname, body, { headers = {}, context = freshContext(), raw = false, site = SITE } = {}) {
  const req = new Request(site + pathname, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: raw ? body : JSON.stringify(body),
  });
  return handler(req, context);
}

async function expectSafeError(res, status, code) {
  assert.equal(res.status, status);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(typeof body.error, 'string');
  if (code) assert.equal(body.code, code);
  assert.doesNotMatch(JSON.stringify(body), /stack|\.js\b|\.mts\b|toUpperCase|is not a function|node_modules/i);
  return body;
}

describe('function config', () => {
  test('routes and platform rate limit mirror the shared constants', () => {
    assert.deepEqual(config.path, ['/encrypt', '/decrypt']);
    assert.deepEqual(config.rateLimit, {
      windowLimit: RATE_LIMIT.MAX_REQUESTS,
      windowSize: RATE_LIMIT.WINDOW_MS / 1000,
      aggregateBy: ['ip', 'domain'],
    });
    assert.ok(config.rateLimit.windowSize <= 180, 'Netlify allows at most 180 s windows');
  });
});

describe('valid requests', () => {
  test('encrypt works and keeps the response shape', async () => {
    const res = await post('/encrypt', { text: 'HELLO', cipher_type: 'caesar', key: '3' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), {
      success: true, cipherType: 'caesar', originalText: 'HELLO', result: 'KHOOR', key: '3',
    });
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('cache-control'), 'no-store');
  });

  test('decrypt works for every cipher id the frontend sends', async () => {
    const cases = [
      ['polybius', '23 15 31 31 34', undefined, 'HELLO'],
      ['railfence', 'HOLELWRDLO', '3', 'HELLOWORLD'],
      ['vigenere', 'RIJVS', 'KEY', 'HELLO'],
      // Task 2: columnar ciphers no longer pad with X (was 'EOHLLX').
      ['rowColumnTransposition', 'EOHLL', 'KEY', 'HELLO'],
    ];
    for (const [cipherType, text, key, expected] of cases) {
      const res = await post('/decrypt', { text, cipher_type: cipherType, key });
      assert.equal(res.status, 200, cipherType);
      assert.equal((await res.json()).result, expected, cipherType);
    }
  });
});

describe('input bounds and validation', () => {
  test('unknown and prototype-key ciphers are rejected', async () => {
    for (const cipherType of ['enigma', 'constructor', '__proto__']) {
      await expectSafeError(await post('/encrypt', { text: 'HI', cipher_type: cipherType, key: '1' }), 400, ERROR_CODES.UNSUPPORTED_CIPHER);
    }
  });

  test('missing and mistyped fields are rejected', async () => {
    await expectSafeError(await post('/encrypt', { text: 'HI', key: '1' }), 400, ERROR_CODES.MISSING_FIELD);
    await expectSafeError(await post('/encrypt', { cipher_type: 'caesar', key: '1' }), 400, ERROR_CODES.MISSING_FIELD);
    await expectSafeError(await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: null }), 400, ERROR_CODES.MISSING_FIELD);
    await expectSafeError(await post('/encrypt', { text: 5, cipher_type: 'caesar', key: '1' }), 400, ERROR_CODES.INVALID_TEXT);
    await expectSafeError(await post('/encrypt', { text: 'HI', cipher_type: 'vigenere', key: {} }), 400, ERROR_CODES.INVALID_KEY);
    await expectSafeError(await post('/encrypt', [1, 2]), 400, ERROR_CODES.INVALID_REQUEST);
  });

  test('malformed and empty JSON bodies are rejected with 400', async () => {
    await expectSafeError(await post('/encrypt', '{"text":', { raw: true }), 400, ERROR_CODES.INVALID_JSON);
    await expectSafeError(await post('/encrypt', '', { raw: true }), 400, ERROR_CODES.INVALID_JSON);
  });

  test('oversized text and keys are rejected', async () => {
    await expectSafeError(
      await post('/encrypt', { text: 'A'.repeat(LIMITS.MAX_TEXT_LENGTH + 1), cipher_type: 'caesar', key: '1' }),
      413, ERROR_CODES.TEXT_TOO_LONG,
    );
    await expectSafeError(
      await post('/encrypt', { text: 'HI', cipher_type: 'transposition', key: 'K'.repeat(LIMITS.MAX_KEY_LENGTH + 1) }),
      400, ERROR_CODES.KEY_TOO_LONG,
    );
  });

  test('oversized bodies are rejected by declared length and while streaming', async () => {
    const big = JSON.stringify({ text: 'A'.repeat(LIMITS.MAX_BODY_BYTES + 100), cipher_type: 'caesar', key: '1' });
    await expectSafeError(await post('/encrypt', big, { raw: true }), 413, ERROR_CODES.PAYLOAD_TOO_LARGE);

    // No Content-Length: the streaming reader must stop at the limit.
    const encoder = new TextEncoder();
    let sent = 0;
    const stream = new ReadableStream({
      pull(controller) {
        if (sent > LIMITS.MAX_BODY_BYTES * 4) return controller.close();
        sent += 4096;
        controller.enqueue(encoder.encode('A'.repeat(4096)));
      },
    });
    const req = new Request(SITE + '/encrypt', { method: 'POST', body: stream, duplex: 'half' });
    assert.equal(req.headers.get('content-length'), null);
    await expectSafeError(await handler(req, freshContext()), 413, ERROR_CODES.PAYLOAD_TOO_LARGE);
    assert.ok(sent <= LIMITS.MAX_BODY_BYTES + 3 * 4096, `reader stopped early (read ${sent} bytes)`);
  });

  test('malformed algorithm-specific keys are rejected before the cipher runs', async () => {
    const bad = [
      ['caesar', 'abc'], ['caesar', -4], ['railfence', '0'], ['railfence', 7999],
      ['railfence', 2.5], ['hill', 'INVALID'], ['hill', '2x2:1,2'],
      ['monoalphabetic', 'A'.repeat(26)], ['vigenere', 123], ['playfair', '???'],
    ];
    for (const [cipherType, key] of bad) {
      await expectSafeError(await post('/encrypt', { text: 'HELLOWORLD', cipher_type: cipherType, key }), 400, ERROR_CODES.INVALID_KEY);
    }
    const body = await expectSafeError(
      await post('/encrypt', { text: 'HELLO', cipher_type: 'hill', key: '2x2:2,4,2,4' }), 400, ERROR_CODES.INVALID_KEY,
    );
    assert.equal(body.error, 'Hill key matrix must be invertible modulo 26');
  });

  test('Rail Fence memory/time is bounded at the maximum allowed input', async () => {
    const started = Date.now();
    const res = await post('/decrypt', { text: 'A'.repeat(LIMITS.MAX_TEXT_LENGTH), cipher_type: 'railfence', key: LIMITS.RAIL_FENCE_MAX_RAILS });
    assert.equal(res.status, 200);
    assert.ok(Date.now() - started < 2000);
  });
});

describe('safe error handling', () => {
  test('unexpected exceptions return a generic 500 and are logged server-side', async () => {
    const original = caesar.encrypt;
    const originalConsoleError = console.error;
    const logged = [];
    console.error = (...args) => logged.push(args.join(' '));
    caesar.encrypt = () => { throw new Error('secret internal detail /var/task/backend/ciphers/caesar.js:12'); };
    try {
      const body = await expectSafeError(
        await post('/encrypt', { text: 'HELLO', cipher_type: 'caesar', key: '3' }), 500, ERROR_CODES.INTERNAL_ERROR,
      );
      assert.ok(!JSON.stringify(body).includes('secret'));
      assert.ok(logged.some(line => line.includes('secret internal detail')));
      assert.ok(!logged.some(line => line.includes('HELLO')), 'user text must not be logged');
    } finally {
      caesar.encrypt = original;
      console.error = originalConsoleError;
    }
  });

  test('unsupported methods and paths', async () => {
    const getRes = await handler(new Request(SITE + '/encrypt', { method: 'GET' }), freshContext());
    await expectSafeError(getRes, 405, ERROR_CODES.METHOD_NOT_ALLOWED);
    assert.equal(getRes.headers.get('allow'), 'POST, OPTIONS');
    await expectSafeError(await handler(new Request(SITE + '/other', { method: 'POST' }), freshContext()), 404, ERROR_CODES.NOT_FOUND);
  });
});

describe('CORS origin policy', () => {
  test('same-origin browser requests are allowed (production and deploy previews)', async () => {
    const res = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { headers: { origin: SITE } });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), SITE);
    assert.equal(res.headers.get('vary'), 'Origin');

    const preview = 'https://deploy-preview-7--cryptgame1.netlify.app';
    const previewRes = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { headers: { origin: preview }, site: preview });
    assert.equal(previewRes.status, 200);
  });

  test('foreign origins are refused and never receive a wildcard', async () => {
    const res = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { headers: { origin: 'https://evil.example' } });
    await expectSafeError(res, 403, ERROR_CODES.ORIGIN_NOT_ALLOWED);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });

  test('localhost is not implicitly trusted by the deployed function', async () => {
    const res = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { headers: { origin: 'http://localhost:3000' } });
    await expectSafeError(res, 403, ERROR_CODES.ORIGIN_NOT_ALLOWED);
  });

  test('preflight from an allowed origin returns 204 with CORS headers', async () => {
    const req = new Request(SITE + '/encrypt', { method: 'OPTIONS', headers: { origin: SITE, 'access-control-request-method': 'POST' } });
    const res = await handler(req, freshContext());
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), SITE);
    assert.equal(res.headers.get('access-control-allow-methods'), 'POST, OPTIONS');
  });

  test('CORS_ALLOWED_ORIGINS adds explicit origins', async () => {
    process.env.CORS_ALLOWED_ORIGINS = 'https://staging.example';
    try {
      const res = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { headers: { origin: 'https://staging.example' } });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('access-control-allow-origin'), 'https://staging.example');
    } finally {
      delete process.env.CORS_ALLOWED_ORIGINS;
    }
  });
});

describe('per-instance rate limiter (best effort, not global)', () => {
  test('one client IP is limited after the configured count within a warm instance', async () => {
    const context = { ip: '198.51.100.77' };
    for (let i = 0; i < RATE_LIMIT.MAX_REQUESTS; i++) {
      const res = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { context });
      assert.equal(res.status, 200, `request ${i + 1}`);
    }
    const limited = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { context });
    await expectSafeError(limited, 429, ERROR_CODES.RATE_LIMITED);
    assert.ok(Number(limited.headers.get('retry-after')) >= 1);

    const other = await post('/encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' }, { context: { ip: '198.51.100.78' } });
    assert.equal(other.status, 200);
  });
});
