/**
 * Shared request handling for the cipher API.
 *
 * Used by both the local Express server (backend/index.js) and the production
 * Netlify Function (netlify/functions/cipher.mts) so that the deployed API path
 * enforces the same input bounds, origin policy and safe error responses.
 *
 * This module must stay free of npm dependencies: the Netlify Function loads it
 * at runtime via `included_files` and does not install backend packages.
 */

const caesar = require('../ciphers/caesar');
const polybius = require('../ciphers/polybius');
const railFence = require('../ciphers/railFence');
const transposition = require('../ciphers/transposition');
const monoalphabetic = require('../ciphers/monoalphabetic');
const playfair = require('../ciphers/playfair');
const hill = require('../ciphers/hill');
const vigenere = require('../ciphers/vigenere');
const rowColumnTransposition = require('../ciphers/rowColumnTransposition');

// Keys are the normalized (lowercase) cipher identifiers accepted by the API.
const CIPHER_MODULES = Object.freeze({
  caesar,
  polybius,
  railfence: railFence,
  transposition,
  monoalphabetic,
  playfair,
  hill,
  vigenere,
  rowcolumntransposition: rowColumnTransposition
});

/**
 * Input limits. Derived from current legitimate use:
 * - The longest campaign plaintext is 92 characters; the longest ciphertext the
 *   game sends back is under 300 characters. The utility accepts free text, so
 *   5000 characters (the existing Express limit) is kept as generous headroom.
 * - Keys: the longest legitimate key is the 3x3 Hill matrix string or a
 *   26-letter monoalphabetic permutation; 100 characters is ample.
 * - Body: 5000 characters of non-ASCII text can expand to ~30 KB as JSON, so
 *   32 KB allows any valid request while rejecting larger payloads early.
 * - Rail Fence decryption allocates rails x textLength cells; capping rails at
 *   100 bounds that to 500,000 cells (the campaign uses at most 7 rails).
 */
const LIMITS = Object.freeze({
  MAX_BODY_BYTES: 32 * 1024,
  MAX_TEXT_LENGTH: 5000,
  MAX_KEY_LENGTH: 100,
  MAX_CIPHER_TYPE_LENGTH: 64,
  RAIL_FENCE_MAX_RAILS: 100,
  HILL_MAX_ENTRY_DIGITS: 6
});

/**
 * Rate limit applied to POST /encrypt and /decrypt, per client IP.
 * A full campaign run needs roughly 50 requests and an interactive utility
 * session a few per minute; 120/minute leaves room for several people sharing
 * one IP (e.g. a classroom behind NAT) while capping scripted abuse.
 */
const RATE_LIMIT = Object.freeze({
  WINDOW_MS: 60 * 1000,
  MAX_REQUESTS: 120
});

const PRODUCTION_ORIGIN = 'https://cryptgame1.netlify.app';
const LOCAL_DEV_ORIGINS = Object.freeze(['http://localhost:3000', 'http://127.0.0.1:3000']);

const ERROR_CODES = Object.freeze({
  INVALID_JSON: 'INVALID_JSON',
  INVALID_REQUEST: 'INVALID_REQUEST',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  MISSING_FIELD: 'MISSING_FIELD',
  UNSUPPORTED_CIPHER: 'UNSUPPORTED_CIPHER',
  INVALID_TEXT: 'INVALID_TEXT',
  TEXT_TOO_LONG: 'TEXT_TOO_LONG',
  INVALID_KEY: 'INVALID_KEY',
  KEY_TOO_LONG: 'KEY_TOO_LONG',
  RATE_LIMITED: 'RATE_LIMITED',
  ORIGIN_NOT_ALLOWED: 'ORIGIN_NOT_ALLOWED',
  METHOD_NOT_ALLOWED: 'METHOD_NOT_ALLOWED',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR'
});

/**
 * Standard error body. `error` stays a human-readable string because the
 * frontend displays `errorData.error` directly.
 */
function errorBody(code, message) {
  return { success: false, error: message, code };
}

function errorResult(status, code, message) {
  return { status, body: errorBody(code, message) };
}

const INTERNAL_ERROR_MESSAGE = 'An internal error occurred while processing the request';
const RATE_LIMIT_MESSAGE = 'Too many requests. Please wait a moment and try again.';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// --- Key validation -------------------------------------------------------

function invalidKey(message) {
  return errorResult(400, ERROR_CODES.INVALID_KEY, message);
}

function parseNonNegativeInteger(key) {
  if (typeof key === 'number') {
    return Number.isSafeInteger(key) && key >= 0 ? key : null;
  }
  const trimmed = key.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

// Size prefix is case-insensitive ("2x2" or "2X2"), matching hill.js.
const HILL_KEY_PATTERN = new RegExp(
  `^\\s*(2x2|3x3)\\s*:\\s*-?\\d{1,${LIMITS.HILL_MAX_ENTRY_DIGITS}}(\\s*,\\s*-?\\d{1,${LIMITS.HILL_MAX_ENTRY_DIGITS}})*\\s*$`,
  'i'
);

/**
 * Validates the algorithm-specific key format before the cipher runs.
 * Returns an error result, or null when the key is acceptable.
 */
function validateKeyFormat(cipherType, key) {
  switch (cipherType) {
    case 'caesar':
      if (parseNonNegativeInteger(key) === null) {
        return invalidKey('Caesar shift must be a non-negative whole number');
      }
      return null;
    case 'railfence': {
      const rails = parseNonNegativeInteger(key);
      if (rails === null || rails < 1 || rails > LIMITS.RAIL_FENCE_MAX_RAILS) {
        return invalidKey(`Rail Fence rails must be a whole number from 1 to ${LIMITS.RAIL_FENCE_MAX_RAILS}`);
      }
      return null;
    }
    case 'hill': {
      if (typeof key !== 'string' || !HILL_KEY_PATTERN.test(key)) {
        return invalidKey('Hill key must look like "2x2:3,3,2,5" or "3x3:a,b,c,d,e,f,g,h,i"');
      }
      const [rawSize, values] = key.split(':');
      const size = rawSize.trim().toLowerCase();
      const expected = size === '2x2' ? 4 : 9;
      if (values.split(',').length !== expected) {
        return invalidKey(`A ${size} Hill key needs exactly ${expected} numbers`);
      }
      return null;
    }
    case 'monoalphabetic': {
      if (typeof key !== 'string' || !/^[A-Za-z]{26}$/.test(key)) {
        return invalidKey('Monoalphabetic key must be 26 letters (A-Z)');
      }
      if (new Set(key.toUpperCase()).size !== 26) {
        return invalidKey('Monoalphabetic key must use each letter A-Z exactly once');
      }
      return null;
    }
    case 'vigenere':
    case 'playfair':
    case 'rowcolumntransposition':
      if (typeof key !== 'string' || !/[A-Za-z]/.test(key)) {
        return invalidKey('Key must contain at least one letter');
      }
      return null;
    case 'transposition':
      if (typeof key !== 'string' || key.trim() === '') {
        return invalidKey('Key must be a non-empty keyword');
      }
      return null;
    default:
      return null;
  }
}

function coerceKey(cipherType, key) {
  if (cipherType === 'caesar' || cipherType === 'railfence') {
    return parseNonNegativeInteger(key);
  }
  return key;
}

/**
 * Cipher modules report invalid user input by throwing CipherInputError
 * (backend/ciphers/errors.js), whose messages are written for end users. Some
 * module messages are reworded here for the API. Any other exception is an
 * internal error.
 */
const CIPHER_INPUT_MESSAGE_OVERRIDES = new Map([
  ['Key matrix is not invertible modulo 26', 'Hill key matrix must be invertible modulo 26']
]);

function isCipherInputError(error) {
  return Boolean(error) && error.name === 'CipherInputError' && typeof error.message === 'string';
}

// --- Request validation and execution --------------------------------------

/**
 * Validates a parsed request body. Returns { error } or { value }.
 */
function validateCipherRequest(body) {
  if (!isPlainObject(body)) {
    return { error: errorResult(400, ERROR_CODES.INVALID_REQUEST, 'Request body must be a JSON object') };
  }

  const { cipherType, cipher_type: cipherTypeSnake, text, key } = body;
  const rawCipherType = cipherType !== undefined ? cipherType : cipherTypeSnake;

  if (rawCipherType === undefined || rawCipherType === null || rawCipherType === '') {
    return { error: errorResult(400, ERROR_CODES.MISSING_FIELD, 'Missing required field: cipherType') };
  }
  if (typeof rawCipherType !== 'string' || rawCipherType.length > LIMITS.MAX_CIPHER_TYPE_LENGTH) {
    return { error: errorResult(400, ERROR_CODES.UNSUPPORTED_CIPHER, 'Unsupported or invalid cipher type') };
  }
  const normalizedCipherType = rawCipherType.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(CIPHER_MODULES, normalizedCipherType)) {
    return { error: errorResult(400, ERROR_CODES.UNSUPPORTED_CIPHER, 'Unsupported or invalid cipher type') };
  }

  if (text === undefined || text === null) {
    return { error: errorResult(400, ERROR_CODES.MISSING_FIELD, 'Missing required field: text') };
  }
  if (typeof text !== 'string') {
    return { error: errorResult(400, ERROR_CODES.INVALID_TEXT, 'Text must be a string') };
  }
  if (text.length === 0) {
    return { error: errorResult(400, ERROR_CODES.INVALID_TEXT, 'Text must not be empty') };
  }
  if (text.length > LIMITS.MAX_TEXT_LENGTH) {
    return {
      error: errorResult(413, ERROR_CODES.TEXT_TOO_LONG, `Text exceeds maximum length of ${LIMITS.MAX_TEXT_LENGTH} characters`)
    };
  }

  const requiresKey = normalizedCipherType !== 'polybius';
  if (requiresKey) {
    if (key === undefined || key === null || key === '') {
      return { error: errorResult(400, ERROR_CODES.MISSING_FIELD, 'This cipher requires a key') };
    }
    if (typeof key !== 'string' && typeof key !== 'number') {
      return { error: invalidKey('Key must be a string or number') };
    }
    if (String(key).length > LIMITS.MAX_KEY_LENGTH) {
      return {
        error: errorResult(400, ERROR_CODES.KEY_TOO_LONG, `Key exceeds maximum length of ${LIMITS.MAX_KEY_LENGTH} characters`)
      };
    }
    const keyError = validateKeyFormat(normalizedCipherType, key);
    if (keyError) return { error: keyError };
  }

  return { value: { cipherType: normalizedCipherType, text, key: requiresKey ? key : undefined } };
}

function defaultLogger(message, error) {
  console.error(message, error && error.stack ? error.stack : '');
}

/**
 * Validates and executes an encrypt/decrypt request.
 * @param {'encrypt'|'decrypt'} operation
 * @param {unknown} body - parsed JSON body
 * @param {{ logger?: Function }} [options]
 * @returns {{ status: number, body: object }}
 */
function handleCipherRequest(operation, body, { logger = defaultLogger } = {}) {
  const validation = validateCipherRequest(body);
  if (validation.error) return validation.error;

  const { cipherType, text, key } = validation.value;
  const cipherModule = CIPHER_MODULES[cipherType];

  let result;
  try {
    result = key === undefined
      ? cipherModule[operation](text)
      : cipherModule[operation](text, coerceKey(cipherType, key));
  } catch (error) {
    if (isCipherInputError(error)) {
      const message = CIPHER_INPUT_MESSAGE_OVERRIDES.get(error.message) || error.message.slice(0, 200);
      return error.field === 'key'
        ? invalidKey(message)
        : errorResult(400, ERROR_CODES.INVALID_TEXT, message);
    }
    // Log diagnostics server-side only; never echo exception details or user text.
    logger(`[cipher-api] ${operation} failed for cipher=${cipherType}: ${error && error.name}: ${error && error.message}`, error);
    return errorResult(500, ERROR_CODES.INTERNAL_ERROR, INTERNAL_ERROR_MESSAGE);
  }

  const responseBody = operation === 'encrypt'
    ? { success: true, cipherType, originalText: text, result, key: body.key ?? null }
    : { success: true, cipherType, encryptedText: text, result, key: body.key ?? null };

  return { status: 200, body: responseBody };
}

// --- Origin policy ---------------------------------------------------------

function parseOriginList(value) {
  if (!value) return [];
  return String(value)
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Returns true when a browser Origin is permitted. Requests without an Origin
 * header (same-origin GETs, server-to-server, curl) are not subject to CORS;
 * CORS is not an access-control or abuse-prevention mechanism.
 */
function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;
  // Some proxies (e.g. the CRA dev proxy on Windows) send a trailing slash.
  return allowedOrigins.includes(String(origin).replace(/\/+$/, ''));
}

// --- Best-effort in-memory rate limiter --------------------------------------

/**
 * Fixed-window counter held in process memory. On serverless platforms each
 * instance has its own memory, so this is NOT a global limit; it only slows a
 * single client hammering a warm instance. The platform-level rule is the
 * primary production control.
 */
function createFixedWindowLimiter({ windowMs = RATE_LIMIT.WINDOW_MS, max = RATE_LIMIT.MAX_REQUESTS, maxKeys = 10000 } = {}) {
  const hits = new Map();

  function prune(now) {
    for (const [clientKey, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(clientKey);
    }
  }

  return function consume(clientKey, now = Date.now()) {
    const id = clientKey || 'unknown';
    let entry = hits.get(id);
    if (!entry || entry.resetAt <= now) {
      if (hits.size >= maxKeys) prune(now);
      if (hits.size >= maxKeys) hits.clear();
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(id, entry);
    }
    entry.count += 1;
    return {
      allowed: entry.count <= max,
      remaining: Math.max(0, max - entry.count),
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
    };
  };
}

module.exports = {
  CIPHER_MODULES,
  LIMITS,
  RATE_LIMIT,
  ERROR_CODES,
  PRODUCTION_ORIGIN,
  LOCAL_DEV_ORIGINS,
  INTERNAL_ERROR_MESSAGE,
  RATE_LIMIT_MESSAGE,
  errorBody,
  validateCipherRequest,
  handleCipherRequest,
  parseOriginList,
  isOriginAllowed,
  createFixedWindowLimiter
};
