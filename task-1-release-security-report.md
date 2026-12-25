# Task 1: Release Reliability & Production Safety, Report

**Date:** 2026-10-15
**Scope:** Roadmap item 1 only. No commits, no pushes, no deploys. Gameplay, levels, hints, scoring, answer validation, timers and UI were not changed.

---

## 1. Starting Git state and how pre-existing work was preserved

| Item | Value |
|---|---|
| Branch | `main` |
| Commit | `68a5c429cb3b17374622760a2f2f1240b6db4f1c` ("Improved Frontend") |
| `git status --short` at start | ` M backend/index.js`, ` M backend/package.json`, ` M backend/tests/ciphers.test.js`, `?? current-state-verification-report.md` |
| Stashes | none |

**Audit findings re-verified:**
- The three files were modified as the audit reported.
- `backend/index.js` imported `helmet` and `express-rate-limit`.
- The uncommitted `backend/package.json` had removed both of them and added `jest` and `supertest`.
- `npm ls` reported both packages as *extraneous*, and neither was in `backend/package-lock.json`.
- Both lockfiles were git-ignored by the `package-lock.json` rule in `.gitignore`.

**How the existing work was preserved:**
- Before any edit, the full uncommitted diff and copies of the three modified files and both lockfiles were saved to the session scratchpad (`preserve/`, SHA-256 recorded). Nothing was reset, stashed, cleaned or checked out.
- `backend/tests/ciphers.test.js` (the uncommitted Polybius test change) is byte-identical to its state at the start of the task. New tests were added in new files.
- The Phase 1 work in `backend/index.js` was kept and built on: `helmet`, restricted CORS, the JSON body limit, the rate limiter, the text and key length checks, and the central error handler. Its validation logic moved into a shared module so production uses it as well (§3).
- The uncommitted `jest` and `supertest` devDependencies in `backend/package.json` were kept.
- The only intentional behaviour changes to that work are in §5. They are: limiter window 15 min → 1 min with 120 requests, body limit 10 KB → 32 KB, empty text now 400, malformed JSON / oversized body now 400/413 instead of 500, and error messages generic in every environment.

---

## 2. Root causes of the build and dependency problems

| Problem | Root cause | Verified by |
|---|---|---|
| Production frontend build fails | Commit `68a5c42` reintroduced unused imports (`motion`, `AnimatePresence` in `CipherGame.js`; `motion` in `Footer.js`). CRA turns ESLint warnings into errors when `CI=true`, and Netlify builds set `CI`. | The `CI=true` build failed before the fix with exactly these 3 `no-unused-vars` errors, and passes after. |
| A fresh checkout cannot install | `.gitignore` ignored every `package-lock.json`, while `netlify.toml` and the root `build` script run `npm --prefix frontend ci`. `npm ci` requires a lockfile. | `git check-ignore`; the lockfiles were untracked |
| Backend crashes on a fresh install | `helmet`/`express-rate-limit` were imported but not declared (removed in the uncommitted `package.json`). They worked only because the packages happened to remain in the local `node_modules`. | `npm ls`: "extraneous"; the lockfile had no entries for them |
| Live site serves an old UI | Consistent with the two build failures above. The actual Netlify deploy logs were not available to confirm. | Live bundle check during the audit |

---

## 3. Files modified and why

| File | Change | Reason |
|---|---|---|
| `.gitignore` | Removed the `package-lock.json` rule (a comment explains why). Other rules are untouched. | Lockfiles must be tracked for `npm ci` |
| `backend/package-lock.json` | Now tracked. Updated with `npm install --package-lock-only` to add `helmet@8.3.0`, `express-rate-limit@8.6.2` and their deps (`ip-address@10.7.4`, nested `debug`/`ms`). **No existing locked version changed.** | Declared dependencies must be locked |
| `frontend/package-lock.json` | Now tracked. **Content unchanged** (byte-identical). | Required by `npm ci` in the Netlify build |
| `backend/package.json` | Re-declared `helmet ^8.3.0` and `express-rate-limit ^8.6.2` at the versions already installed. Added scripts `test`, `test:netlify`, `test:all`. Added Jest `testMatch` so Jest does not try to parse the `.mjs` test. | Clean-install startup; runnable tests |
| `frontend/src/components/CipherGame.js`, `Footer.js` | Removed the 3 unused imports only | CI build. The production JS bundle hash is **identical** before and after (`main.8fd61ebe.js`), which proves no runtime change. |
| `backend/lib/cipherApi.js` (**new**) | Shared, dependency-free validation, limits, key-format checks, error mapping, origin check and best-effort limiter | One implementation for both API paths |
| `backend/index.js` | Uses the shared handler. Same-origin plus allow-listed Origin check (403 otherwise). Rate limit configurable through `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS`. Body-parser errors mapped to 400/413. Generic 500s. `x-powered-by` disabled. `listen()` only when run directly, so tests can import the app. | Phase 1 completed and made testable |
| `netlify/functions/cipher.mts` | Uses the shared handler. Streams the body with a 32 KB cap. Origin policy. OPTIONS/405/404 handling. Per-instance limiter. Platform `config.rateLimit`. `no-store` and `nosniff` headers. Safe errors. | Production protection |
| `netlify.toml` | `included_files` now also ships `backend/lib/**`. Added `[[headers]]` with a baseline security header set. | Function packaging; site headers |
| `README.md` | Added a "Limits, errors and rate limiting" section under API Endpoints | Documented limits and response format |
| `backend/tests/api.test.js` (**new**) | 87 Jest tests (Express and shared module) | Verification |
| `backend/tests/netlify-function.test.mjs` (**new**) | 18 `node:test` tests that import the real `cipher.mts` | Production-path verification |
| `.claude/launch.json` (**new, untracked**) | Preview server definitions (backend :8000, frontend :3000) | Browser preview only. Not part of the app; it can be left untracked or deleted. |

---

## 4. Production API protections implemented

All of these are implemented once in `backend/lib/cipherApi.js` and used by **both** the Netlify Function and Express.

**Input limits** (derived from current use: the longest campaign plaintext is 92 characters, game ciphertexts are under 300 characters, and the longest key is a Hill 3×3 string):

| Limit | Value | Response |
|---|---|---|
| Body size | 32 KB (fits 5000 characters even when JSON-escaped non-ASCII). Netlify reads the stream and stops at the cap; it does not buffer the whole body. | 413 `PAYLOAD_TOO_LARGE` |
| Text | non-empty string, ≤ 5000 characters (existing Phase 1 value) | 400 `INVALID_TEXT` / 413 `TEXT_TOO_LONG` |
| Key | string or number, ≤ 100 characters | 400 `INVALID_KEY` / `KEY_TOO_LONG` |
| Cipher type | string ≤ 64 characters, own-property lookup (`constructor`/`__proto__` rejected) | 400 `UNSUPPORTED_CIPHER` |
| Missing field | n/a | 400 `MISSING_FIELD` |
| Caesar | non-negative safe integer (`"3abc"`, `-1`, `1.5` rejected) | 400 `INVALID_KEY` |
| **Rail Fence** | whole number 1–100. This bounds decryption to ≤ 500,000 cells (previously up to ~25M cells, about 121 MB per request) | 400 `INVALID_KEY` |
| Hill | `^(2x2\|3x3):` followed by 4/9 integers of ≤ 6 digits. A non-invertible matrix maps to a fixed message. | 400 `INVALID_KEY` |
| Monoalphabetic | 26 letters, each used once | 400 `INVALID_KEY` |
| Vigenère / Playfair / Row-Column | string containing a letter | 400 `INVALID_KEY` |
| Transposition | non-empty string | 400 `INVALID_KEY` |

All checks run **before** any cipher code executes.

**Error format** (the `error` field is still a string, because the frontend displays it directly):

```json
{ "success": false, "error": "<safe message>", "code": "<CODE>" }
```

- Unexpected exceptions return `500 INTERNAL_ERROR` with a fixed message.
- The exception name, message and stack are logged server-side only.
- User text is not logged.
- No stack traces, file paths, raw exception text or matrix internals reach clients, in any environment.

**Rate limiting:** 120 requests per 60 s per client IP on `/encrypt` and `/decrypt`, answered with `429 RATE_LIMITED`. A full campaign is about 50 requests and interactive use is a few per minute, so the limit leaves headroom for several users sharing a NAT IP.
- **Netlify (production):** platform rule `config.rateLimit = {windowLimit:120, windowSize:60, aggregateBy:["ip","domain"]}`. According to Netlify's docs, code-based rules are available on all plans and return 429. This is the primary control. In addition, a per-instance in-memory counter returns 429 with `Retry-After`. **It is not a global limit**; see §7.
- **Express (local):** `express-rate-limit`, per process.

**CORS and origins (no wildcard):**
- **Netlify:** same-origin (the site itself and deploy previews), `https://cryptgame1.netlify.app`, plus `CORS_ALLOWED_ORIGINS`.
- **Express:** same-origin, `http://localhost:3000`, `http://127.0.0.1:3000`, plus `CORS_ALLOWED_ORIGINS`.
- Other browser origins get `403 ORIGIN_NOT_ALLOWED` before any work is done.
- Requests without an Origin header are processed, because CORS is not access control.

**Security headers:**
- **Site (`netlify.toml`):** `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. The CSP intentionally has no `script-src`, `style-src` or `font-src`: the CRA build inlines its runtime script, Framer Motion sets inline styles, and fonts load from Google, so a stricter policy would break the app.
- **Function responses:** `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.
- **Express:** `helmet` defaults.

---

## 5. Differences between local Express and Netlify Function behaviour

**Identical in both:** the validation rules, limits, status codes, error codes and messages, response shapes, rate-limit numbers, and the safe 500 behaviour (all from the shared module).

| Aspect | Express (local dev) | Netlify Function (production) |
|---|---|---|
| Rate-limit enforcement | `express-rate-limit`, accurate for the single process | Platform rule (global per IP and domain, enforced at the edge) plus a best-effort per-instance counter |
| Allowed extra origins | `localhost:3000`, `127.0.0.1:3000` | `cryptgame1.netlify.app` (and same-origin deploy previews). Localhost is **not** trusted. |
| Origin normalisation | Trailing slash stripped. The CRA dev proxy on Windows rewrites Origin to `http://localhost:8000/`. | Same |
| Body parsing | `express.json` (32 KB) → 400/413 | Streamed reader (32 KB) → 400/413 |
| Headers | `helmet` | `no-store`, `nosniff`. Site headers come from `netlify.toml`. |
| Extra routes | `GET /health`, `GET /ciphers` | none (`/encrypt`, `/decrypt` only; other methods get 405) |

**Behaviour changes from the previous API, for both paths** (consequences of the required input validation):
- Empty text: 200 → 400.
- Invalid or semantic key errors: 500 → 400 with a clear message.
- Rail Fence with a non-numeric key, or more than 100 rails: previously returned the text unchanged (200); now 400.
- Caesar `"3abc"`: previously accepted as 3; now 400.
- Monoalphabetic keys with repeated letters: now 400.

All 15 campaign levels' actual requests are still accepted. A test generates every level with the real `levels.js` and replays its requests.

---

## 6. Test, build and dependency-audit results

Environment: Windows 11, Node v24.18.0, npm 11.16.0. "Clean copy" means `git ls-files -co --exclude-standard` copied into the scratchpad with no `node_modules`. This simulates a fresh checkout without touching the working tree.

| # | Command | Where | Result |
|---|---|---|---|
| 1 | `npm ci` | clean copy `backend/` | ✅ exit 0. `npm ls` lists cors, express, express-rate-limit, helmet, jest, nodemon, supertest, with no extraneous or missing packages. |
| 2 | `PORT=8123 node index.js`, then `curl /health`, `POST /encrypt` | clean copy `backend/` | ✅ starts with only the declared deps; `KHOOR` returned |
| 3 | `npm test` (Jest) | clean copy and working tree | ✅ 2 suites, **87/87** pass (14 existing cipher tests + 73 new API tests) |
| 4 | `npm run test:netlify` (`node --test`, imports the real `cipher.mts`) | clean copy and working tree | ✅ **18/18** pass |
| 5 | `CI=true npm run build` (the exact Netlify command: `npm --prefix frontend ci && … build`) | clean copy root | ✅ "Compiled successfully", no warnings, `main.8fd61ebe.js` 88.5 kB gzip |
| 6 | `npx eslint --max-warnings=0 src` | `frontend/` | ✅ clean |
| 7 | `npm ls` | working tree, both packages | ✅ consistent |
| 8 | `npm audit --omit=dev` | `backend/` | 4 vulnerabilities: `proxy-addr` (critical), `qs`/`body-parser`/`express` (moderate). All fixable within semver via `npm audit fix` (not applied). |
| 9 | `npm audit` | `backend/` | 13 (5 moderate, 7 high, 1 critical). The extra ones come from `nodemon@2` (fix requires a major upgrade to 3.x, so it was not applied) and Jest's `js-yaml`/`argparse`. |
| 10 | `npm audit` / `--omit=dev` | `frontend/` | 107 (3 low, 34 moderate, 68 high, 2 critical). `--omit=dev` cannot filter these because `react-scripts` is listed under `dependencies`. They are CRA/webpack build and dev-server tooling and are not in the shipped bundle. |
| 11 | Live browser check through the CRA proxy | preview | ✅ Landing renders. Level 1: wrong guess → 9/10, correct `LIPPS` → score 108. Level 2 challenge built through `/encrypt`. Sandbox: `Hello World`/3 → `Khoor Zruog`. Invalid shift shows "Caesar shift must be a non-negative whole number". |

**Checks not completed:**
- **Netlify bundling and deploy-time validation:** esbuild and netlify-cli are not installed, and installing them would add unrelated dependencies. Three things are therefore verified only by test, not by running on Netlify: that `included_files` ships `backend/lib`, that the `rateLimit` rule passes Netlify's deploy-time validation, and that the `[[headers]]` are served. The function handler itself was verified by importing the real `.mts`.
- **Root `npm run build` in the working tree:** run only in the clean copy, because it executes `npm ci`, which would rewrite the working tree's `node_modules`.
- **Frontend unit tests:** none exist (unchanged; Task 3).

**Audit coverage limits:**
- `npm audit` covers only npm packages. The production function has **no npm dependencies** at runtime (ciphers and `cipherApi.js` are plain JS), so its exposure is not represented.
- Advisory data is as of the run date.

**Recommended upgrades (not applied):**
- `npm audit fix` in `backend/`: non-major updates to express, qs, body-parser and proxy-addr.
- `nodemon` 2 → 3: major, dev only.
- Plan a migration off CRA (`react-scripts` is unmaintained) to resolve the frontend toolchain advisories.

---

## 7. Remaining vulnerabilities and infrastructure-dependent limitations

**Verified fixes:** the items in §2. Bounded input on the deployed function. Bounded Rail Fence cost. Safe, structured errors. Origin policy. Locally verified rate limiting (Express and per-instance).

**Unresolved risks and limitations:**
1. **Global rate limiting depends on the Netlify platform.** The per-instance counter does **not** provide a global limit: instances are ephemeral and do not share memory. The `config.rateLimit` rule is enforced only after a deploy, and Netlify validates rules at deploy time and silently skips invalid ones, so **check the deploy log**. Netlify also notes up to ~10 s before enforcement starts. Without the platform rule, a distributed client can still consume function invocations. Bounded per-request cost limits the damage but does not stop invocation-count costs.
2. **Platform 429 bodies are not JSON.** The UI shows a parse error message in that case. This was not changed, because it would require a frontend change outside Task 1.
3. **CORS is not access control.** Non-browser clients can send any or no Origin header. The origin check only stops other websites from using the API through visitors' browsers.
4. **Client-trusted game state** (answers in the bundle, keys in requests, localStorage scores) is unchanged. It is roadmap item 4.
5. **Gameplay and cipher defects** from the audit (hidden keys, rejected correct answers, X-stripping, Hill case-sensitivity and others) are unchanged. They are roadmap item 2.
6. **Express `trust proxy` is not configured.** This is fine for local use. If Express is ever deployed behind a proxy, all clients would share one rate-limit bucket.
7. **The CSP is intentionally minimal** (framing, plugins, base URI and form posts only). A script/style CSP would need nonce/hash work and a CRA config change.
8. **Node version for Netlify is not pinned.** The function uses only Node 18+ APIs. `npm run test:netlify` needs Node ≥ 22.18 for native `.mts` support.
9. **Dependency advisories** listed in §6.
10. **Preview observation.** While the Browser pane was hidden, `requestAnimationFrame` delivered 0 frames per second. Framer Motion's `AnimatePresence mode="wait"` waits on those frames, so mode switches (e.g. Campaign → Sandbox) stalled. Landing → Sandbox completed once frames resumed. This is an artifact of the hidden pane, not a confirmed app defect. Please check the mode buttons with the pane visible.

---

## 8. Unrelated gameplay and UI behaviour was not intentionally changed

- No level definitions, hints, scoring, answer validation, timers, styles or components were changed.
- The only frontend edit removed 3 unused import lines. The production JS bundle hash is identical before and after.
- The API's success response shape (`success`, `cipherType`, `originalText`/`encryptedText`, `result`, `key`) is unchanged.
- Every campaign level's requests are verified to still succeed.
- The only user-visible difference: invalid inputs in the Sandbox now show specific messages (e.g. "Caesar shift must be a non-negative whole number") instead of "Internal server error". Some previously "accepted" malformed keys now return an error (§5).

---

## 9. Preview

| | |
|---|---|
| Frontend (open this) | **http://localhost:3000**: CRA dev server, status *running*, verified HTTP 200 |
| Backend API | http://localhost:8000 (`/health` verified). Port 8000; the frontend proxies `/encrypt` and `/decrypt` to it. |
| Managed by | The Claude desktop app's preview manager (`.claude/launch.json` configs `frontend` and `backend`), with server IDs `553fb769…` (frontend) and `5146d8c2…` (backend). The processes keep running after this session's turn ends. |
| Logs | Captured by the preview manager rather than a file on disk. View them in the app's Browser/preview pane, or ask for `preview_logs`. |
| Public URL | **None.** `localhost` is only reachable on this machine, and no forwarded or hosted preview URL is available in this environment. Nothing was deployed. |

To run the preview manually instead: run `cd backend && npm start` in one terminal and `cd frontend && npm start` in another, then open http://localhost:3000.

---

## 10. Recommended next step

1. Review and commit this work: it includes the new lockfiles; `.claude/launch.json` can be excluded.
2. Deploy to a Netlify **deploy preview** (not production) and confirm three things:
   - The deploy log accepts the `rateLimit` rule.
   - `/encrypt` works, which proves `backend/lib` was packaged.
   - The `[[headers]]` are present.
3. Then start **roadmap item 2: Fix gameplay and cipher correctness**, beginning with the product decisions on encrypt-level key visibility and answer normalisation (audit §8).
