/**
 * Task 1 (release reliability & production safety) API tests for the local
 * Express server and the shared request handling in lib/cipherApi.js.
 * The production Netlify Function is tested separately in
 * netlify-function.test.mjs (run with `npm run test:netlify`).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const request = require('supertest');

// Keep the general suite well under the limiter; the rate-limit test below
// loads a separate app instance with a small limit.
process.env.RATE_LIMIT_MAX = '100000';
const app = require('../index');
const cipherApi = require('../lib/cipherApi');
const caesar = require('../ciphers/caesar');

const { LIMITS, ERROR_CODES } = cipherApi;

const encrypt = (body) => request(app).post('/encrypt').send(body);
const decrypt = (body) => request(app).post('/decrypt').send(body);

function expectSafeError(res, status, code) {
  expect(res.status).toBe(status);
  expect(res.body.success).toBe(false);
  expect(typeof res.body.error).toBe('string');
  if (code) expect(res.body.code).toBe(code);
  const serialized = JSON.stringify(res.body);
  expect(serialized).not.toMatch(/\bat \S+:\d+|stack|\.js\b|toUpperCase|is not a function|node_modules/i);
}

/** Loads the real campaign level generator (ESM source) without a bundler. */
function loadGenerateLevel() {
  const file = path.join(__dirname, '../../frontend/src/game/levels.js');
  const source = fs.readFileSync(file, 'utf8').replace(/export function/g, 'function');
  const context = { Math, Array, String, Error };
  vm.createContext(context);
  vm.runInContext(`${source};this.generateLevel = generateLevel;`, context);
  return context.generateLevel;
}

describe('valid requests still work', () => {
  const cases = [
    ['caesar', 'HELLO', '3', 'KHOOR'],
    ['caesar', 'HELLO', 3, 'KHOOR'],
    ['polybius', 'HELLO', undefined, '23 15 31 31 34'],
    ['railfence', 'HELLOWORLD', '3', null],
    ['transposition', 'HELLO', 'KEY', null],
    ['monoalphabetic', 'HELLO', 'QWERTYUIOPASDFGHJKLZXCVBNM', 'ITSSG'],
    ['vigenere', 'HELLO', 'KEY', 'RIJVS'],
    ['playfair', 'HELLO', 'KEY', null],
    ['hill', 'HELLO', '2x2:3,3,2,5', null],
    ['rowColumnTransposition', 'HELLO', 'KEY', null]
  ];

  test.each(cases)('%s encrypt (key %p)', async (cipherType, text, key, expected) => {
    const res = await encrypt({ text, cipher_type: cipherType, key });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.result).toBe('string');
    if (expected) expect(res.body.result).toBe(expected);
  });

  test('decrypt round trip and response shape preserved', async () => {
    const res = await decrypt({ text: 'KHOOR', cipher_type: 'caesar', key: '3' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      cipherType: 'caesar',
      encryptedText: 'KHOOR',
      result: 'HELLO',
      key: '3'
    });
  });

  test('accepts camelCase cipherType field too', async () => {
    const res = await encrypt({ text: 'HELLO', cipherType: 'CAESAR', key: '1' });
    expect(res.status).toBe(200);
    expect(res.body.result).toBe('IFMMP');
  });

  test('every campaign level request is still accepted (no gameplay regression)', async () => {
    const generateLevel = loadGenerateLevel();
    for (let level = 1; level <= 15; level++) {
      const config = generateLevel(level);
      // Decrypt levels first call /encrypt to build the challenge, then /decrypt to check the answer.
      const enc = await encrypt({ text: config.plaintext, cipher_type: config.cipher, key: config.key });
      expect({ level, status: enc.status }).toEqual({ level, status: 200 });
      if (config.mode === 'decrypt') {
        const dec = await decrypt({ text: enc.body.result, cipher_type: config.cipher, key: config.key });
        expect({ level, status: dec.status }).toEqual({ level, status: 200 });
      }
    }
  });

  test('Rail Fence at the maximum text length and rail count completes quickly', async () => {
    const started = Date.now();
    const res = await decrypt({
      text: 'A'.repeat(LIMITS.MAX_TEXT_LENGTH),
      cipher_type: 'railfence',
      key: LIMITS.RAIL_FENCE_MAX_RAILS
    });
    expect(res.status).toBe(200);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe('cipher type validation', () => {
  test.each(['enigma', 'constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'rejects unknown cipher %p',
    async (cipherType) => {
      const res = await encrypt({ text: 'HELLO', cipher_type: cipherType, key: '1' });
      expectSafeError(res, 400, ERROR_CODES.UNSUPPORTED_CIPHER);
    }
  );

  test('rejects non-string and oversized cipher types', async () => {
    expectSafeError(await encrypt({ text: 'HI', cipher_type: 7, key: '1' }), 400, ERROR_CODES.UNSUPPORTED_CIPHER);
    expectSafeError(await encrypt({ text: 'HI', cipher_type: ['caesar'], key: '1' }), 400, ERROR_CODES.UNSUPPORTED_CIPHER);
    expectSafeError(
      await encrypt({ text: 'HI', cipher_type: 'c'.repeat(LIMITS.MAX_CIPHER_TYPE_LENGTH + 1), key: '1' }),
      400,
      ERROR_CODES.UNSUPPORTED_CIPHER
    );
  });
});

describe('missing and incorrectly typed fields', () => {
  test('missing cipher type', async () => {
    expectSafeError(await encrypt({ text: 'HELLO', key: '1' }), 400, ERROR_CODES.MISSING_FIELD);
  });
  test('missing text', async () => {
    expectSafeError(await encrypt({ cipher_type: 'caesar', key: '1' }), 400, ERROR_CODES.MISSING_FIELD);
  });
  test('missing key for keyed cipher', async () => {
    expectSafeError(await encrypt({ text: 'HELLO', cipher_type: 'vigenere' }), 400, ERROR_CODES.MISSING_FIELD);
    expectSafeError(await encrypt({ text: 'HELLO', cipher_type: 'vigenere', key: null }), 400, ERROR_CODES.MISSING_FIELD);
    expectSafeError(await encrypt({ text: 'HELLO', cipher_type: 'vigenere', key: '' }), 400, ERROR_CODES.MISSING_FIELD);
  });
  test('polybius does not need a key', async () => {
    const res = await encrypt({ text: 'HI', cipher_type: 'polybius' });
    expect(res.status).toBe(200);
  });
  test('non-string text', async () => {
    expectSafeError(await encrypt({ text: 123, cipher_type: 'caesar', key: '1' }), 400, ERROR_CODES.INVALID_TEXT);
    expectSafeError(await encrypt({ text: { a: 1 }, cipher_type: 'caesar', key: '1' }), 400, ERROR_CODES.INVALID_TEXT);
  });
  test('empty text', async () => {
    expectSafeError(await encrypt({ text: '', cipher_type: 'caesar', key: '1' }), 400, ERROR_CODES.INVALID_TEXT);
  });
  test('object or array key', async () => {
    expectSafeError(await encrypt({ text: 'HI', cipher_type: 'vigenere', key: {} }), 400, ERROR_CODES.INVALID_KEY);
    expectSafeError(await encrypt({ text: 'HI', cipher_type: 'caesar', key: [3] }), 400, ERROR_CODES.INVALID_KEY);
  });
  test('JSON body that is not an object', async () => {
    const res = await request(app).post('/encrypt').set('Content-Type', 'application/json').send('[1,2]');
    expectSafeError(res, 400, ERROR_CODES.INVALID_REQUEST);
  });
  test('malformed JSON returns 400, not 500', async () => {
    const res = await request(app).post('/encrypt').set('Content-Type', 'application/json').send('{"text":');
    expectSafeError(res, 400, ERROR_CODES.INVALID_JSON);
  });
});

describe('size limits', () => {
  test('text over the limit is rejected with 413', async () => {
    const res = await encrypt({ text: 'A'.repeat(LIMITS.MAX_TEXT_LENGTH + 1), cipher_type: 'caesar', key: '3' });
    expectSafeError(res, 413, ERROR_CODES.TEXT_TOO_LONG);
  });
  test('text at the limit is accepted', async () => {
    const res = await encrypt({ text: 'A'.repeat(LIMITS.MAX_TEXT_LENGTH), cipher_type: 'caesar', key: '3' });
    expect(res.status).toBe(200);
  });
  test('key over the limit is rejected', async () => {
    const res = await encrypt({ text: 'HELLO', cipher_type: 'vigenere', key: 'K'.repeat(LIMITS.MAX_KEY_LENGTH + 1) });
    expectSafeError(res, 400, ERROR_CODES.KEY_TOO_LONG);
  });
  test('request body over the byte limit is rejected with 413', async () => {
    const res = await encrypt({ text: 'A'.repeat(LIMITS.MAX_BODY_BYTES + 10), cipher_type: 'caesar', key: '3' });
    expectSafeError(res, 413, ERROR_CODES.PAYLOAD_TOO_LARGE);
  });
});

describe('algorithm-specific key formats', () => {
  test.each([
    ['caesar', 'abc'],
    ['caesar', '-1'],
    ['caesar', -1],
    ['caesar', '3abc'],
    ['caesar', 1.5],
    ['railfence', 'abc'],
    ['railfence', '0'],
    ['railfence', 2.5],
    ['railfence', String(LIMITS.RAIL_FENCE_MAX_RAILS + 1)],
    ['railfence', 4999],
    ['hill', 'INVALID'],
    ['hill', '2x2:1,2,3'],
    ['hill', '3x3:1,2,3,4'],
    ['hill', '2x2:a,b,c,d'],
    ['hill', '4x4:1,2,3,4'],
    ['hill', '2x2:1234567,1,1,1'],
    ['hill', 12],
    ['monoalphabetic', 'ABC'],
    ['monoalphabetic', 'A'.repeat(26)],
    ['monoalphabetic', '1BCDEFGHIJKLMNOPQRSTUVWXYZ'],
    ['vigenere', 123],
    ['vigenere', '123'],
    ['playfair', '!!!'],
    ['rowColumnTransposition', '999'],
    ['transposition', '   '],
    ['transposition', 42]
  ])('%s rejects key %p with 400', async (cipherType, key) => {
    const res = await encrypt({ text: 'HELLOWORLD', cipher_type: cipherType, key });
    expectSafeError(res, 400, ERROR_CODES.INVALID_KEY);
  });

  test('non-invertible Hill matrix gets a safe 400 message', async () => {
    const res = await encrypt({ text: 'HELLO', cipher_type: 'hill', key: '2x2:2,4,2,4' });
    expectSafeError(res, 400, ERROR_CODES.INVALID_KEY);
    expect(res.body.error).toBe('Hill key matrix must be invertible modulo 26');
  });
});

describe('unexpected exceptions produce safe responses', () => {
  test('internal error details are logged, not returned', async () => {
    const original = caesar.encrypt;
    const logSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    caesar.encrypt = () => {
      throw new TypeError('secret internal detail at C:/srv/app/backend/ciphers/caesar.js:42');
    };
    try {
      const res = await encrypt({ text: 'HELLO', cipher_type: 'caesar', key: '3' });
      expectSafeError(res, 500, ERROR_CODES.INTERNAL_ERROR);
      expect(JSON.stringify(res.body)).not.toContain('secret');
      expect(logSpy).toHaveBeenCalled();
      expect(String(logSpy.mock.calls[0][0])).toContain('secret internal detail');
      // User text is not written to logs.
      expect(String(logSpy.mock.calls[0][0])).not.toContain('HELLO');
    } finally {
      caesar.encrypt = original;
      logSpy.mockRestore();
    }
  });

  test('unknown routes return the standard 404 body', async () => {
    const res = await request(app).get('/does-not-exist');
    expectSafeError(res, 404, ERROR_CODES.NOT_FOUND);
  });
});

describe('CORS origin policy (Express)', () => {
  test('local dev origin is allowed and echoed', async () => {
    const res = await encrypt({ text: 'HI', cipher_type: 'caesar', key: '1' }).set('Origin', 'http://localhost:3000');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  test('same-origin requests are allowed (CRA dev proxy rewrites Origin to the backend)', async () => {
    const res = await encrypt({ text: 'HI', cipher_type: 'caesar', key: '1' })
      .set('Host', 'localhost:8000')
      .set('Origin', 'http://localhost:8000');
    expect(res.status).toBe(200);
    // On Windows the CRA proxy sends the target with a trailing slash.
    const proxied = await encrypt({ text: 'HI', cipher_type: 'caesar', key: '1' })
      .set('Host', 'localhost:8000')
      .set('Origin', 'http://localhost:8000/');
    expect(proxied.status).toBe(200);
  });

  test('requests without an Origin header are processed', async () => {
    const res = await encrypt({ text: 'HI', cipher_type: 'caesar', key: '1' });
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('foreign browser origin is refused before any work is done', async () => {
    const res = await request(app)
      .post('/encrypt')
      .set('Origin', 'https://evil.example')
      .send({ text: 'HI', cipher_type: 'caesar', key: '1' });
    expectSafeError(res, 403, ERROR_CODES.ORIGIN_NOT_ALLOWED);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('preflight from the allowed origin succeeds; wildcard is never used', async () => {
    const res = await request(app)
      .options('/encrypt')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'POST');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  test('extra origins can be configured with CORS_ALLOWED_ORIGINS', async () => {
    let configuredApp;
    process.env.CORS_ALLOWED_ORIGINS = 'https://staging.example/, https://other.example';
    jest.isolateModules(() => {
      configuredApp = require('../index');
    });
    delete process.env.CORS_ALLOWED_ORIGINS;
    const res = await request(configuredApp)
      .post('/encrypt')
      .set('Origin', 'https://staging.example')
      .send({ text: 'HI', cipher_type: 'caesar', key: '1' });
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('https://staging.example');
  });
});

describe('security headers (Express)', () => {
  test('helmet headers are present and x-powered-by is removed', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('rate limiting (Express, per process)', () => {
  test('requests over the limit receive 429 with a safe body', async () => {
    let limitedApp;
    process.env.RATE_LIMIT_MAX = '3';
    jest.isolateModules(() => {
      limitedApp = require('../index');
    });
    process.env.RATE_LIMIT_MAX = '100000';

    const send = () => request(limitedApp).post('/encrypt').send({ text: 'HI', cipher_type: 'caesar', key: '1' });
    for (let i = 0; i < 3; i++) {
      expect((await send()).status).toBe(200);
    }
    const limited = await send();
    expectSafeError(limited, 429, ERROR_CODES.RATE_LIMITED);
    expect(limited.headers['ratelimit-limit'] || limited.headers['ratelimit']).toBeDefined();

    // Read-only endpoints are not rate limited.
    expect((await request(limitedApp).get('/health')).status).toBe(200);
  });

  test('default limit matches the documented production value', () => {
    expect(cipherApi.RATE_LIMIT).toEqual({ WINDOW_MS: 60000, MAX_REQUESTS: 120 });
  });
});

describe('shared in-memory limiter', () => {
  test('fixed window counts per client and resets', () => {
    const consume = cipherApi.createFixedWindowLimiter({ windowMs: 1000, max: 2 });
    expect(consume('a', 0).allowed).toBe(true);
    expect(consume('a', 10).allowed).toBe(true);
    const third = consume('a', 20);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBe(1);
    expect(consume('b', 20).allowed).toBe(true);
    expect(consume('a', 1001).allowed).toBe(true);
  });

  test('memory is bounded by maxKeys', () => {
    const consume = cipherApi.createFixedWindowLimiter({ windowMs: 1000, max: 1, maxKeys: 3 });
    for (let i = 0; i < 100; i++) consume(`client-${i}`, 0);
    // Does not throw and still works for a fresh client.
    expect(consume('fresh', 0).allowed).toBe(true);
  });
});
