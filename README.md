# CryptGame

Cryptic (CryptGame) is a free browser game site, built with React:

- **Daily puzzles**, the same for everyone, with hints, undo, a shared streak and shareable results. Finishing a daily puzzle unlocks unlimited extras of that game. Puzzles are made in the browser from the date, and progress stays in `localStorage`.
  - **Sudoku** (9×9) and **Sudoku Mini** (6×6)
  - **Trail**: draw one line through the numbers in order, filling every square.
  - **Quilt**: cover the grid with rectangles that match their numbers.
  - **Double Up**: join matching neighbours until one number is left.
  - **Chai Sort**: pour until every glass holds one drink.
  - **Split the Bill**: share the items so two people pay the same.
  - **Cables**: turn the tiles until power reaches every lamp.
- **CipherQuest Game Mode**: a 15-level interactive cipher challenge.
- **Cipher Utility Mode**: a tool for encrypting and decrypting text with supported classical ciphers.

Main site, on Vercel: [https://crypticgame.vercel.app](https://crypticgame.vercel.app)

Backup copy, on Netlify: [https://cryptgame1.netlify.app](https://cryptgame1.netlify.app)

## Features

### CipherQuest Game Mode

- 15 progressive levels with increasing difficulty.
- Encrypt and decrypt challenges across multiple cipher types.
- Score calculation based on level, guesses remaining, hints used, and completion speed.
- Hints with score penalties.
- Progress saved in browser `localStorage`.
- Animated interface built with Framer Motion.

### Cipher Utility Mode

Supported ciphers:

- Caesar Cipher
- Polybius Cipher
- Rail Fence Cipher
- Transposition Cipher
- Monoalphabetic Cipher
- Vigenere Cipher
- Playfair Cipher
- Hill Cipher
- Row/Column Transposition

## Tech Stack

- **Frontend**: React, Create React App, Tailwind CSS, Framer Motion
- **Local Backend**: Node.js, Express
- **Production API**: Vercel Functions (and Netlify Functions on the backup copy)
- **Deployment**: Vercel (main) and Netlify (backup), both from GitHub `main`

## Deployment Architecture

The project originally used a React frontend with a local Express API at `http://localhost:8000`.

For Netlify deployment, the API has been adapted into Netlify Functions:

- `POST /encrypt`
- `POST /decrypt`

The deployed frontend calls these same-origin endpoints directly:

```txt
https://cryptgame1.netlify.app/encrypt
https://cryptgame1.netlify.app/decrypt
```

Local development still supports the Express backend through the React proxy configuration in `frontend/package.json`:

```json
"proxy": "http://localhost:8000"
```

## Recent Deployment Fixes

The Netlify deployment required a few changes:

- Added `netlify.toml` with the frontend build command, publish directory, and function settings.
- Added `netlify/functions/cipher.mts` to expose `/encrypt` and `/decrypt` as Netlify Functions.
- Updated frontend API calls to use same-origin paths instead of `http://localhost:8000`.
- Added a root `package.json` with a Netlify-compatible build script.
- Added `.netlifyignore` to keep deploy uploads clean.
- Fixed the `rowColumnTransposition` backend mapping bug caused by lowercase cipher normalization.
- Removed unused frontend variables/imports so the production build compiles cleanly.

## Prerequisites

- Node.js 20 or newer recommended
- npm

## Local Development

Run the backend in one terminal:

```bash
cd backend
npm install
npm start
```

The backend runs on:

```txt
http://localhost:8000
```

Run the frontend in another terminal:

```bash
cd frontend
npm install
npm start
```

The frontend runs on:

```txt
http://localhost:3000
```

In local development, frontend requests to `/encrypt` and `/decrypt` are proxied to the Express backend.

## Production Build

From the repository root:

```bash
npm run build
```

This installs frontend dependencies with `npm ci` and creates the production build in:

```txt
frontend/build
```

You can also build only the frontend:

```bash
cd frontend
npm run build
```

## Vercel Deployment

One Vercel project (`cryptgame`) serves the site and the API. `vercel.json` sets the build,
the security headers, and the rewrites from `/encrypt` and `/decrypt` to the functions in `api/`.
Those share `backend/lib/webHandler.js` with the Netlify Function. The project is connected to this repository: every push to `main` updates the
live site, and other branches get preview links.

On Vercel the 120 requests per minute limit is counted per function instance, so it is best effort.
A site-wide limit needs a Vercel Firewall rule.

## Netlify Configuration

The main Netlify config lives in `netlify.toml`:

```toml
[build]
  base = "."
  command = "npm --prefix frontend ci && npm --prefix frontend run build"
  publish = "frontend/build"

[functions]
  directory = "netlify/functions"
  included_files = ["backend/ciphers/**"]
  node_bundler = "esbuild"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

The redirect supports client-side routing by sending unknown paths back to `index.html`.

## API Endpoints

### `POST /encrypt`

Request:

```json
{
  "text": "HELLO",
  "cipher_type": "caesar",
  "key": "3"
}
```

Response:

```json
{
  "success": true,
  "cipherType": "caesar",
  "originalText": "HELLO",
  "result": "KHOOR",
  "key": "3"
}
```

### `POST /decrypt`

Request:

```json
{
  "text": "KHOOR",
  "cipher_type": "caesar",
  "key": "3"
}
```

Response:

```json
{
  "success": true,
  "cipherType": "caesar",
  "encryptedText": "KHOOR",
  "result": "HELLO",
  "key": "3"
}
```

The local Express backend also includes:

- `GET /health`
- `GET /ciphers`

### Limits, errors and rate limiting

Both the Express server and the Netlify Function use the shared validator in
`backend/lib/cipherApi.js`, so the same rules apply locally and in production:

| Input | Limit |
|---|---|
| Request body | 32 KB (`413 PAYLOAD_TOO_LARGE`) |
| `text` | non-empty string, at most 5000 characters (`413 TEXT_TOO_LONG`) |
| `key` | string or number, at most 100 characters (`400 KEY_TOO_LONG`) |
| Caesar key | non-negative whole number |
| Rail Fence key | whole number from 1 to 100 |
| Hill key | `2x2:a,b,c,d` or `3x3:a,…,i`, matrix invertible modulo 26 |
| Monoalphabetic key | 26 letters, each used once |
| Vigenère / Playfair / Row-Column keys | must contain a letter |

Errors use one shape and never include stack traces or internal exception text:

```json
{ "success": false, "error": "Caesar shift must be a non-negative whole number", "code": "INVALID_KEY" }
```

Rate limit: 120 requests per minute per client IP for `/encrypt` and `/decrypt` (`429 RATE_LIMITED`).
In production this is enforced by Netlify's platform rate limiting (`config.rateLimit` in the function);
the function's own in-memory counter is per instance and is only a best-effort fallback.

Browser origins: same-origin requests are always allowed; other origins are refused with
`403 ORIGIN_NOT_ALLOWED` unless listed in the `CORS_ALLOWED_ORIGINS` environment variable
(comma-separated). The local Express server also allows `http://localhost:3000`.

Run the API tests with `cd backend && npm run test:all`.

## Project Structure

```txt
CryptGame/
|-- backend/
|   |-- ciphers/
|   |   |-- caesar.js
|   |   |-- hill.js
|   |   |-- monoalphabetic.js
|   |   |-- playfair.js
|   |   |-- polybius.js
|   |   |-- railFence.js
|   |   |-- rowColumnTransposition.js
|   |   |-- transposition.js
|   |   `-- vigenere.js
|   |-- index.js
|   `-- package.json
|-- frontend/
|   |-- public/
|   |-- src/
|   |   |-- components/
|   |   |-- game/
|   |   |-- App.js
|   |   |-- App.css
|   |   |-- index.js
|   |   `-- index.css
|   |-- package.json
|   |-- package-lock.json
|   |-- postcss.config.js
|   `-- tailwind.config.js
|-- netlify/
|   `-- functions/
|       `-- cipher.mts
|-- .netlifyignore
|-- netlify.toml
|-- package.json
`-- README.md
```

## Cipher Key Requirements

- **Caesar**: numeric shift value.
- **Polybius**: no key required.
- **Rail Fence**: number of rails.
- **Transposition**: keyword.
- **Monoalphabetic**: 26-letter A-Z permutation.
- **Vigenere**: keyword.
- **Playfair**: keyword.
- **Hill**: matrix key such as `2x2:3,3,2,5` (prefix case-insensitive; must be invertible modulo 26).
- **Row/Column Transposition**: keyword.

### Padding and normalization conventions

- **Transposition / Row-Column**: spaces are removed and letters uppercased; no padding is added, so decryption is exact. Older `X`-padded ciphertext still decrypts, with its padding shown rather than deleted.
- **Hill**: only letters are encrypted; the last block is padded with `X`. Decryption returns the padding, because it cannot be told apart from a genuine trailing `X` (e.g. `BOX`).
- **Playfair**: only letters; J is treated as I; `X` fillers split doubled letters and pad odd lengths. Decryption accepts grouped (`AB CD`) or contiguous (`ABCD`) ciphertext and keeps the fillers.
- **Polybius**: letters become row-column pairs (I/J share `24`), `/` marks a space, other characters pass through. Decryption also accepts grouped pairs (`2315`) and rejects invalid coordinates.

In the campaign, every level shows its key, and answers are compared with cipher-aware rules (case and extra whitespace are ignored; see `frontend/src/game/answers.js`).

## Game Progression

- Levels 1-2: Caesar Cipher
- Level 3: Polybius Cipher
- Level 4: Rail Fence Cipher
- Level 5: Transposition Cipher
- Level 6: Monoalphabetic Cipher
- Level 7: Vigenere Cipher
- Level 8: Playfair Cipher
- Level 9: Row/Column Transposition
- Level 10: Hill Cipher
- Levels 11-15: harder variants of advanced ciphers

## Troubleshooting

### Frontend cannot reach the API locally

Make sure the backend is running:

```bash
cd backend
npm start
```

Then start the frontend:

```bash
cd frontend
npm start
```

### Netlify function cannot find cipher modules

Check that `netlify.toml` includes:

```toml
[functions]
  included_files = ["backend/ciphers/**"]
```

### Row/Column Transposition is rejected

The backend must register this cipher with the normalized lowercase key:

```js
rowcolumntransposition
```

### Game progress disappeared

Progress is stored in browser `localStorage`. Clearing browser data or using a different browser/profile resets progress.

## Verification

The current deployment was verified with:

- Local root production build: `npm run build`
- Live site status check: `https://crypticgame.vercel.app`
- Live Caesar encryption test: `HELLO` with key `3` returns `KHOOR`
- Live Row/Column Transposition endpoint test

## Author

**Yash Jha**

- LinkedIn: [@yashjha024](https://www.linkedin.com/in/yashjha024/)

## License

ISC
