// CryptGame Backend - Main Entry Point (local development API)
//
// Production traffic is served by netlify/functions/cipher.mts. Both share the
// validation, limits and error handling in ./lib/cipherApi so that behaviour
// does not drift between environments.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const {
  CIPHER_MODULES,
  LIMITS,
  RATE_LIMIT,
  ERROR_CODES,
  LOCAL_DEV_ORIGINS,
  INTERNAL_ERROR_MESSAGE,
  RATE_LIMIT_MESSAGE,
  errorBody,
  handleCipherRequest,
  parseOriginList,
  isOriginAllowed
} = require('./lib/cipherApi');

const app = express();
// Fix port mismatch - use 8000 to match frontend expectations
const PORT = process.env.PORT || 8000;

// Allowed browser origins: local CRA dev server plus any extra origins supplied
// as a comma-separated CORS_ALLOWED_ORIGINS environment variable.
const ALLOWED_ORIGINS = [...LOCAL_DEV_ORIGINS, ...parseOriginList(process.env.CORS_ALLOWED_ORIGINS)];

// Security Middleware (Phase 1)
app.disable('x-powered-by');
app.use(helmet()); // Sets standard security headers

// Reject browser requests from origins outside the allow-list before doing any
// work. Requests without an Origin header (curl, server-to-server) pass; CORS
// is not access control. Same-origin requests are always allowed: the CRA dev
// proxy rewrites Origin to its target (this server), as does any same-host page.
app.use((req, res, next) => {
  const selfOrigin = `${req.protocol}://${req.get('host')}`;
  if (isOriginAllowed(req.headers.origin, [selfOrigin, ...ALLOWED_ORIGINS])) return next();
  return res.status(403).json(errorBody(ERROR_CODES.ORIGIN_NOT_ALLOWED, 'Origin not allowed'));
});
app.use(cors({
  origin: ALLOWED_ORIGINS, // Restrict to known origins
  methods: ['GET', 'POST']
}));
app.use(express.json({ limit: LIMITS.MAX_BODY_BYTES })); // Strict payload limits to prevent resource exhaustion

// Rate Limiting (Phase 1). Per-IP, in-memory: valid for this single local
// process. If this server is ever deployed behind a proxy, configure
// `app.set('trust proxy', ...)` so req.ip is the real client address.
const cryptoLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || RATE_LIMIT.WINDOW_MS,
  limit: Number(process.env.RATE_LIMIT_MAX) || RATE_LIMIT.MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  message: errorBody(ERROR_CODES.RATE_LIMITED, RATE_LIMIT_MESSAGE)
});

const sendCipherResult = (operation) => (req, res) => {
  const { status, body } = handleCipherRequest(operation, req.body);
  res.status(status).json(body);
};

// POST /encrypt route
app.post('/encrypt', cryptoLimiter, sendCipherResult('encrypt'));

// POST /decrypt route
app.post('/decrypt', cryptoLimiter, sendCipherResult('decrypt'));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'CryptGame Backend Server is running',
    supportedCiphers: Object.keys(CIPHER_MODULES)
  });
});

// Get supported cipher types
app.get('/ciphers', (req, res) => {
  res.json({
    supportedCiphers: Object.keys(CIPHER_MODULES),
    descriptions: {
      caesar: 'Caesar cipher with customizable shift value',
      polybius: 'Polybius square cipher',
      railfence: 'Rail fence cipher with customizable rail count',
      transposition: 'Columnar transposition cipher',
      monoalphabetic: 'Monoalphabetic substitution cipher with 26-letter key',
      playfair: 'Playfair cipher using 5x5 matrix',
      hill: 'Hill cipher with 2x2 or 3x3 key matrix',
      vigenere: 'Vigenère polyalphabetic cipher with keyword',
      rowColumnTransposition: 'Row/Column transposition cipher with keyword'
    }
  });
});

// Handle 404 for unknown routes
app.use((req, res) => {
  res.status(404).json(errorBody(ERROR_CODES.NOT_FOUND, 'Route not found'));
});

// Standardized Error handling middleware (Fortified in Phase 1)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Body-parser errors carry a `type`; map them to client errors.
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json(errorBody(ERROR_CODES.INVALID_JSON, 'Request body must be valid JSON'));
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json(errorBody(ERROR_CODES.PAYLOAD_TOO_LARGE, `Request body exceeds ${LIMITS.MAX_BODY_BYTES} bytes`));
  }
  if (err && Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json(errorBody(ERROR_CODES.INVALID_REQUEST, 'Invalid request'));
  }

  // Log the internal error details server-side only
  console.error(`[Server Error] ${err && err.name}: ${err && err.message}`, err && err.stack);

  // Never return raw exception details to clients, in any environment
  res.status(500).json(errorBody(ERROR_CODES.INTERNAL_ERROR, INTERNAL_ERROR_MESSAGE));
});

// Start server only when run directly (`node index.js`), so tests can import the app.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`CryptGame Backend Server Started on port ${PORT}`);
    console.log(`Available endpoints:`);
    console.log(`  GET  /health - Health check`);
    console.log(`  GET  /ciphers - Get supported cipher types`);
    console.log(`  POST /encrypt - Encrypt text`);
    console.log(`  POST /decrypt - Decrypt text`);
    console.log(`Supported ciphers: ${Object.keys(CIPHER_MODULES).join(', ')}`);
  });
}

module.exports = app;
