# Cryptic / CryptGame: Current State and Implementation Verification Report

**Audit date:** 2026-10-15
**Repository:** `CryptGame`, branch `main` @ `68a5c42` ("Improved Frontend") plus **uncommitted** changes to `backend/index.js`, `backend/package.json`, `backend/tests/ciphers.test.js`
**Scope:** Baseline assessment only. No application code was modified, no dependencies were installed, and no bugs were fixed. All probe scripts and build output were written to a scratch directory outside the repository. This report is the only file added to the repository.

---

## 1. Executive summary

Cryptic (repo and HTML title "CryptGame"; README "CipherQuest Game Mode"; landing page "Cryptic") is a single-page React app for learning classical cryptography. It has two modes: a 15-level campaign and a free-form encrypt/decrypt utility. Both use nine dependency-free CommonJS cipher modules. The modules are served by a local Express server (`backend/`) in development and by a Netlify Function (`netlify/functions/cipher.mts`) in production.

**Overall state:** The cipher utility works for normal inputs. The campaign runs, but several levels **cannot be won by a player who solves them correctly**, and the production deployment pipeline is **not reproducible from the repository**. The most important findings:

| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | Seven "encrypt" levels (1, 5, 7, 9, 11, 13, 15) require the player to encrypt with a key the UI hides (`KEY: HIDDEN`). Level 11 uses a random 26-letter key and allows 1 guess. A player can only guess these levels. | High (gameplay) | Confirmed by code and level probe. Whether this is intended needs a product decision. |
| 2 | Decrypt levels 8, 10 and 14 accept only cipher-artifact output (e.g. `HILXLCIPHER…`, no spaces). A player who types the real plaintext is marked wrong, and these levels allow 1 guess. | High | Confirmed (probe output in §5) |
| 3 | At HEAD, `CI=true` frontend build **fails** because of unused imports. Netlify builds normally run with `CI` set. The live site still serves the **older pre-`68a5c42` UI**. | High (delivery) | Build failure confirmed. Live bundle confirmed old. The cause of the stale deploy is unverified. |
| 4 | Both `package-lock.json` files are **git-ignored** but `netlify.toml` and the root `build` script run `npm ci`, which requires a lockfile. A clean checkout cannot reproduce the build. | High (delivery) | Confirmed (ignore rule and untracked files) |
| 5 | The uncommitted "Phase 1" hardening `require`s `helmet` and `express-rate-limit`, but the uncommitted `package.json` **removes** both from `dependencies`. They exist only as "extraneous" packages in the local `node_modules`, so a fresh install would crash on start-up. | High (local backend) | Confirmed (`npm ls`: extraneous; absent from lockfile) |
| 6 | The Phase 1 hardening (payload limit, length limits, rate limit, safe errors, headers) exists **only in the Express server, which is not deployed**. The production Netlify Function has no text/key length limits, no rate limiting, and returns raw `error.message`. Rail Fence decryption allocates O(rails × length) memory. | High (production availability/cost) | Quadratic cost confirmed locally. Production OOM is inferred and was deliberately not tested against the live site. |
| 7 | All game integrity is client-side. Plaintext answers ship in the JS bundle, level keys are sent in request bodies, the server returns the correct answer on every guess, and scores live in editable `localStorage`. Replaying a completed level adds to `totalScore` again. | Low today (no leaderboard); blocking for any leaderboard | Confirmed |
| 8 | Several cipher round-trips lose data: (Row/Column) Transposition decryption deletes **every** `X` (`TEXT`→`TET`), Hill strips trailing `X`s (`BOX`→`BO`), and Playfair keeps filler `X`s and maps J→I. | Medium | Confirmed |

**Previously requested work:** The only requirement sources in the repository are the README's feature and "Recent Deployment Fixes" claims, plus code comments that refer to "Phase 0" (test baseline) and "Phase 1" (security middleware). **The Phase 0 and Phase 1 prompts, plans and acceptance criteria are not in the repository**, so compliance with them can only be checked against what the code comments imply (see §4.3).

**Tests:** 14/14 backend cipher unit tests pass (`npx jest`). There is no `test` script, there are no API tests, and there are no frontend tests.

---

## 2. Current product capabilities

### 2.1 Original purpose
According to `README.md`, the app is "a React-based classical cryptography app with two modes": a 15-level interactive cipher challenge and an encrypt/decrypt utility for nine classical ciphers. The landing page says: "Master classical cryptography through 15 structured challenges." The product is educational and puzzle-based. There are no accounts and there is no server-side game state.

### 2.2 User-facing features that exist today (HEAD)
| Area | What exists |
|---|---|
| Landing ([GameLanding.js](frontend/src/components/GameLanding.js)) | Title, description, "Initialize Game" and "Access Sandbox" buttons, three feature cards |
| Campaign ([CipherGame.js](frontend/src/components/CipherGame.js)) | 15 levels, encrypt/decrypt task, answer input, submit, hints, guess counter, elapsed timer, success modal, retry on failure, total score, reset progress, clickable progress map (unlocked levels only) |
| Utility ([CipherTool.js](frontend/src/components/CipherTool.js), [CipherForm.js](frontend/src/components/CipherForm.js), [ResultDisplay.js](frontend/src/components/ResultDisplay.js)) | Text input, cipher select (9), key input (hidden for Polybius), Encrypt/Decrypt/Clear, result panel with copy to clipboard and `.txt` download |
| Navigation | In-memory mode switch in [App.js](frontend/src/App.js) (`landing` / `game` / `tool`). No URL routing and no browser-history integration. |

### 2.3 Architecture
```
Browser (React 18, CRA 5, Tailwind 3, Framer Motion 10)
   │  fetch POST /encrypt | /decrypt   (same-origin; REACT_APP_API_URL optional prefix)
   ├── dev:  CRA proxy → Express 4 (backend/index.js, :8000)  ── requires backend/ciphers/*.js
   └── prod: Netlify Function (netlify/functions/cipher.mts)  ── requires backend/ciphers/*.js via included_files
```
- **Shared engine:** both HTTP layers `require` the same nine modules in `backend/ciphers/`.
- **Duplicated HTTP layer:** request parsing, validation, key coercion and error handling are implemented twice, and the two copies now behave differently (§6, S2).
- The Express server also exposes `GET /health` and `GET /ciphers`. The Netlify Function does not.

### 2.4 The nine ciphers
| Cipher (API id) | Module | Key | Behaviour notes (verified by probe) |
|---|---|---|---|
| Caesar (`caesar`) | [caesar.js](backend/ciphers/caesar.js) | integer ≥ 0 | Preserves case and non-letters. Negative shifts are rejected (throws). `parseInt` accepts `"3abc"` as 3. A float such as `1.5` produces wrong output instead of an error. |
| Polybius (`polybius`) | [polybius.js](backend/ciphers/polybius.js) | none | 5×5 square with I/J merged. Output is space-separated pairs, with `/` for a space. Non-letters are passed through. Decryption is uppercase and returns J as I. |
| Rail Fence (`railfence`) | [railFence.js](backend/ciphers/railFence.js) | integer rails | Non-numeric, ≤1 or ≥ length returns the text **unchanged** with no error. A float (`2.5`) throws `Invalid array length`. Decryption allocates `rails × length` cells. |
| Columnar Transposition (`transposition`) | [transposition.js](backend/ciphers/transposition.js) | keyword | Removes whitespace, uppercases, pads with `X`. **Decryption deletes every `X`**, not only the padding. |
| Monoalphabetic (`monoalphabetic`) | [monoalphabetic.js](backend/ciphers/monoalphabetic.js) | 26 chars | Checks only that the key has 26 characters. It does not check that the key is a permutation, so `AAAA…` turns `HELLO` into `AAAAA`. |
| Vigenère (`vigenere`) | [vigenere.js](backend/ciphers/vigenere.js) | keyword | Correct round trip that preserves case and punctuation. A numeric key throws `key.toUpperCase is not a function`. |
| Playfair (`playfair`) | [playfair.js](backend/ciphers/playfair.js) | keyword | Output is space-separated digraphs. Decryption keeps inserted filler `X`s (`HELLO`→`HELXLO`) and maps J→I. **Ciphertext without spaces decrypts to an empty string.** |
| Hill (`hill`) | [hill.js](backend/ciphers/hill.js) | `2x2:a,b,c,d` / `3x3:…` | Strips non-letters and spaces. Pads with `X`. Decryption strips **all** trailing `X`s (`BOX`→`BO`). The `2x2` prefix is **case-sensitive** (`2X2` is rejected). |
| Row/Column Transposition (`rowcolumntransposition`) | [rowColumnTransposition.js](backend/ciphers/rowColumnTransposition.js) | keyword (letters only) | Near-duplicate of Transposition with a stable tie-break and key sanitising. It has the same delete-every-`X` decryption bug. |

### 2.5 Campaign flow, scoring, hints, attempts, timer, progression
Levels are generated deterministically by [levels.js](frontend/src/game/levels.js) (except the Monoalphabetic key, which comes from `Math.random`):

- **Cipher order:** caesar, caesar, polybius, railfence, transposition, monoalphabetic, vigenere, playfair, rowColumnTransposition, hill, monoalphabetic, vigenere, playfair, hill (3×3), rowColumnTransposition.
- **Mode:** odd levels are *encrypt* and even levels are *decrypt* ([levels.js:137](frontend/src/game/levels.js:137)). The key is never shown to the player (`KEY: HIDDEN`, [CipherGame.js:260](frontend/src/components/CipherGame.js:260)). This was also true of the previously deployed UI.
- **Guesses:** L1 10, L2 8, L3 6, L4 4, L5 2, L6–L15 **1** ([levels.js:140](frontend/src/game/levels.js:140)).
- **Hints:** 2 for L1–6 and 3 for L7–15. The hint text only restates the cipher name, which the header already shows ("Cipher: playfair", "Key structure matters"), so it reveals nothing new ([levels.js:103-119](frontend/src/game/levels.js:103)).
- **Timer:** the elapsed time is displayed. `timeLimitSec: 300` is set for L11–15 ([levels.js:168](frontend/src/game/levels.js:168)) but **nothing reads it**, so no time limit is enforced.
- **Answer check:** the client calls `/encrypt` or `/decrypt` with the level's key, then compares `result.trim().toUpperCase()` with the player's input ([CipherGame.js:100-135](frontend/src/components/CipherGame.js:100)). Matching is exact apart from trimming and case.
- **Score:** ([CipherGame.js:14-20](frontend/src/components/CipherGame.js:14))
  `round(100·level × guessesLeft/guessesAllowed × max(0.5, 1−0.2·hintsUsed) × max(0.5, 1.5 − seconds/60))`
  A first-try correct answer gives a guess factor of 1.0 because `guessesLeft` is not decremented for the winning guess. Solving in under 30 s gives a time bonus above 1.0.
- **Progression and persistence:** `localStorage['cipherGameProgress'] = {highestLevel, scores{level:score}, totalScore}`. On every visit the game starts at **Level 1** and does not resume the last level. The progress map can jump to any unlocked level, but only when the current level is not completed. Level 15 has no end state: the "CAMPAIGN_COMPLETE" button does nothing.

**Accepted answer for every level** (generated by running the real modules with the real level configuration; scratch script `probe_levels.js`):

| L | Cipher / mode | Key (hidden) | Accepted answer equals what a correct solver would type? |
|---|---|---|---|
| 1 | Caesar / encrypt | 4 | Only if the hidden shift is guessed (10 guesses, 25 shifts) |
| 2 | Caesar / decrypt | 5 | Yes: `SECRET MESSAGE` |
| 3 | Polybius / encrypt | n/a | Only in the exact format `13 42 54 … / 24 43 / 21 45 33` |
| 4 | Rail Fence / decrypt | 6 | Yes |
| 5 | Transposition / encrypt | PASSWORD | No: requires the hidden key, spaces stripped, `X` padding |
| 6 | Monoalphabetic / decrypt | random | Yes, but this is frequency analysis on one sentence with 1 guess |
| 7 | Vigenère / encrypt | CRYPTO | No: requires the hidden key |
| 8 | Playfair / decrypt | PASSWORD | **No:** `HILXLCIPHERISAPOLY…`, which keeps the filler X and has no spaces |
| 9 | Row/Col / encrypt | ENCRYPT | No: requires the hidden key |
| 10 | Hill 2×2 / decrypt | 2x2:3,3,2,5 | **No:** spaces removed |
| 11 | Monoalphabetic / encrypt | random 26! | No: practically impossible (1 guess) |
| 12 | Vigenère / decrypt | PASSWORD | Yes |
| 13 | Playfair / encrypt | PASSWORD | No: requires the hidden key and digraph spacing |
| 14 | Hill 3×3 / decrypt | 3x3:6,24,1,… | **No:** spaces removed |
| 15 | Row/Col / encrypt | ENCRYPT | No: requires the hidden key |

### 2.6 Persistence, authentication, deployment
- **Persistence:** browser `localStorage` only. No database exists.
- **Authentication:** none. No user accounts exist.
- **Deployment:** Netlify. `netlify.toml` builds with `npm --prefix frontend ci && npm --prefix frontend run build` and publishes `frontend/build`. The function at `/encrypt` and `/decrypt` uses `included_files = backend/ciphers/**`. An SPA catch-all redirect is configured. No `[[headers]]` and no Node version are pinned.
- **Live site (checked 2026-10-15):** `https://cryptgame1.netlify.app` responds, and `POST /encrypt` (Caesar, HELLO, 3) returns `KHOOR`. The served bundle (`main.2405a774.js`) contains `CipherQuest` and not `Campaign_Mode` / `Sandbox_Environment`, so **production does not reflect HEAD**. The only response security header is Netlify's default HSTS.

### 2.7 Ideas and proposals that are *not* implemented
These must not be treated as existing functionality: server-side game sessions or answer validation, user accounts, leaderboards, multiple games, an enforced time limit (the field exists but is unused), resuming at the last level, analytics or error reporting, and Express-side protections in production.

---

## 3. Verified implementation status (by capability)

| Capability | Status | Evidence |
|---|---|---|
| 9 ciphers available in utility | Verified complete | API probe: all nine return 200 for normal input. `rowColumnTransposition` → `rowcolumntransposition` mapping works on Express and Netlify. |
| Cipher round-trip correctness | Partially implemented | Caesar, Vigenère, Rail Fence and Monoalphabetic (with a valid key) round-trip. Transposition, Row/Col, Hill and Playfair lose or alter data (§2.4). |
| 15-level campaign | Partially implemented | Generates 15 levels. 7 encrypt levels need a hidden key and 3 decrypt levels reject the true plaintext (§2.5). |
| Scoring (level, guesses, hints, time) | Verified complete, as coded | The formula matches the README description. Defects are listed in F8. |
| Hints with penalties | Partially implemented | The penalty applies. The hints carry no information, and hint state leaks across levels (F9). |
| Timer | Partially implemented | Elapsed time is displayed and scored. The defined time limit is not enforced. |
| Progress persistence | Partially implemented | Saved and loaded. Not resumed to the last level. Not schema-validated. |
| Local Express API | Implemented but failing verification | Works with the current local `node_modules`. Required dependencies are not declared (F6). |
| Netlify production API | Verified working; not hardened | Live call OK. No limits or rate limiting (S1/S2). |
| Production frontend build | Implemented but failing verification | `CI=true` build fails. `CI=false` succeeds with warnings. |
| Reproducible deployment from git | Not implemented | Lockfiles are ignored, so `npm ci` cannot run from a clean checkout (F5). |

---

## 4. Previous requirement compliance matrix

### 4.1 Sources available
- `README.md`: feature list, "Recent Deployment Fixes", "Verification" section.
- `frontend/README.md`: outdated (lists 4 ciphers and Node 14).
- Code comments: `backend/tests/ciphers.test.js` ("Phase 0 Test Baseline") and uncommitted `backend/index.js` ("Security Middleware (Phase 1)", "Fortified in Phase 1").
- **Not available:** the Phase 0 and Phase 1 instructions, any implementation plans, any previous audit reports, and any acceptance criteria. No such files exist in the working tree or git history.

### 4.2 README-claimed requirements
| Requirement | Expected behavior | Implementation evidence | Test/verification evidence | Status | Remaining work |
|---|---|---|---|---|---|
| 15 progressive levels | 15 levels, increasing difficulty | `levels.js` `generateLevel(1..15)` | `probe_levels.js` produced 15 configs | Verified complete | n/a |
| Encrypt and decrypt challenges across cipher types | Solvable challenges | Alternating mode, 9 ciphers | Probe: L1/5/7/9/11/13/15 need the hidden key; L8/10/14 reject the plaintext | Implemented but failing verification | Product decision on key visibility; canonical answer normalisation |
| Score based on level, guesses, hints, speed | Formula uses all four | `computeScore` | Code review | Verified complete | Fix `totalScore` replay inflation (F8) |
| Hints with score penalties | Penalty per hint | `hintPenalty`, `showNextHint` | Code review | Partially implemented | Informative hints; reset per level |
| Progress in `localStorage` | Persist across reloads | `loadProgress`/`saveProgress` | Code review (not browser-tested) | Partially implemented | Resume level; validate stored shape |
| Framer Motion UI | Animated interface | Used in Landing, Tool, Modal | Build includes it | Verified complete | Remove unused imports |
| Utility supports 9 ciphers | All 9 selectable and working | `CipherForm` options, both APIs | API probe 200 for all | Verified complete (availability) | Cipher defects in §5 |
| Key requirements as documented | e.g. Hill `2x2:3,3,2,5` | Module parsers | `2X2` rejected; UI renders key input uppercase | Partially implemented | Case-insensitive parsing, or a non-uppercased key field |
| `netlify.toml` build/publish/functions | Netlify builds from repo | File present | `npm ci` needs a lockfile, which is git-ignored | Implemented but failing verification | Commit lockfiles or change the command |
| `cipher.mts` exposes `/encrypt`, `/decrypt` | Same-origin API | `config.path` | Local import probe and live POST returned `KHOOR` | Verified complete | Hardening (S1/S2) |
| Frontend uses same-origin paths | No hard-coded localhost | `API_BASE = REACT_APP_API_URL \|\| ''` | Code review | Verified complete | n/a |
| Root `package.json` build script | `npm run build` builds frontend | Script present | Not run, because it executes `npm ci`, which rewrites `node_modules` (prohibited by audit rules). The equivalent `react-scripts build` was run instead. | Unable to verify (as written) | Run in CI or a clean clone |
| `rowColumnTransposition` mapping fix | Camel-case id accepted | `rowcolumntransposition` key | Express and Netlify probes return 200 | Verified complete | n/a |
| "Removed unused imports so build compiles cleanly" | Clean production build | Done in `9d70ecb` | **Regressed in `68a5c42`:** `CI=true` build fails on unused `motion`/`AnimatePresence` | Implemented but failing verification | Remove the 3 unused imports; add a CI build check |
| README verification (live site, Caesar, Row/Col) | Live site current and working | n/a | Live API OK; **live bundle predates HEAD** | Partially implemented | Redeploy after the build fix; confirm the bundle hash |

### 4.3 Inferred Phase 0 / Phase 1 requirements (from code comments only)
Statuses describe what the code does. Whether it meets the original acceptance criteria is **unable to verify** without the Phase 0/1 instructions.

| Inferred requirement | Expected behavior (inferred) | Implementation evidence | Test/verification evidence | Status | Remaining work |
|---|---|---|---|---|---|
| P0: Cipher test baseline | Unit tests for all 9 ciphers | `backend/tests/ciphers.test.js` (14 tests) | `npx jest`: 14/14 pass | Partially implemented | No `test` script; weak assertions (Playfair checks only `typeof`, Row/Col only `includes`); no API or frontend tests |
| P0: Freeze Polybius punctuation behaviour | Test documents current behaviour | Uncommitted test change (`"TEST 123!"`) | Passes | Verified complete (as a freeze) | Product decision on intended behaviour |
| P1: Security headers (`helmet`) | Standard headers on API | `app.use(helmet())` (uncommitted) | Probe: CSP header present | Implemented but failing verification | Dependency not declared; not in production |
| P1: Restrict CORS | Only known origins | `origin: ['http://localhost:3000']` | Evil origin gets no ACAO header (request still executes, as expected for CORS) | Partially implemented | No production origin; Netlify uses no CORS headers (same-origin only), which is acceptable |
| P1: Payload limit | Reject oversize bodies | `express.json({limit:'10kb'})` | 12 KB body is rejected, but with **500** "request entity too large" instead of 413 | Implemented but failing verification | Map body-parser errors to 400/413 |
| P1: Rate limiting | Throttle `/encrypt`, `/decrypt` | `express-rate-limit` 100 / 15 min | 101st request gets **429** | Implemented but failing verification | Dependency not declared; no `trust proxy`; absent in production |
| P1: Input validation | Types and lengths | Text ≤ 5000 (413), key ≤ 100, string/number key | Verified by probe | Partially implemented | Semantic key errors still return 500; not ported to Netlify |
| P1: Safe error handling | No internal details in production | Central handler; generic message when `NODE_ENV=production` | `npm start` does not set `NODE_ENV`, so messages are shown locally; malformed JSON → 500 | Partially implemented | Status-aware handler; same behaviour in Netlify |
| P1: Test tooling | jest + supertest | Added to devDependencies (uncommitted) | Installed; no API tests use supertest | Partially implemented | Write API tests; export the app without `listen` |

### 4.4 Information needed to complete verification
1. The original Phase 0 and Phase 1 prompts or plans, with their acceptance criteria.
2. Any Phase 2+ requests already issued, if this audit should cover them.
3. Whether the uncommitted backend changes are intended to be kept, and why `helmet`/`express-rate-limit` were removed from `package.json`.
4. Whether Phase 1 was meant to cover the **production** Netlify Function or only the local Express server.
5. Which product name is canonical: CryptGame, Cryptic or CipherQuest.
6. Whether hidden keys on encrypt levels are intentional game design.
7. How production is deployed (git-triggered builds or a manual `netlify deploy` from a local machine). `.gitignore` entries `.deploy-netlify/` and `Deployment.md` suggest manual deploys, and `Deployment.md` is not in the repository.

---

## 5. Critical functional bugs

Severity reflects user impact. Evidence comes from scratch probe scripts that `require` the real modules (`probe_ciphers.js`, `probe_levels.js`, `probe_api.js`, `probe_netlify.mjs`) unless a finding is marked "code trace".

| ID | Severity | Finding | Files | Evidence | Impact | Remediation | Verification |
|---|---|---|---|---|---|---|---|
| F1 | High | Encrypt levels require a hidden key | `levels.js:45-78,137`; `CipherGame.js:260` | Level probe | 7 of 15 levels can only be won by guessing; L11 cannot practically be won | Product decision: show the key on encrypt levels, or convert them to key-recovery/decrypt puzzles | Level-solvability test per level |
| F2 | High | Decrypt levels 8, 10 and 14 reject the true plaintext | `CipherGame.js:122-125`; `playfair.js:160`; `hill.js:220-231` | Accepted answers `HILXL…`, `TRANSPOSITIONCIPHERS…` | Correct players fail with their only guess | Compare canonicalised forms (letters only, cipher-specific J/I and X handling), or store the expected plaintext and normalise both sides | Unit test: plaintext input accepted for every level |
| F3 | High | Exact-format matching on undocumented output formats (Polybius spacing and `/`, Playfair digraph spaces, transposition padding) | `CipherGame.js:122-125` | L3/L5/L13 accepted answers | Correct-but-differently-formatted answers fail | Same as F2: canonical normalisation per cipher | As above |
| F4 | High | CI build fails at HEAD | `CipherGame.js:2`, `Footer.js:2` | `CI=true react-scripts build` exited 1: `'motion' is defined but never used` and 2 more | The Netlify build likely fails; the live site is stale | Remove the unused imports | `CI=true npm run build` |
| F5 | High | Lockfiles git-ignored while the build uses `npm ci` | `.gitignore:3`, `netlify.toml`, `package.json` | `git check-ignore` matches both lockfiles | Clean-checkout or Netlify-git builds cannot install; installs are not reproducible | Commit lockfiles (recommended), or switch to `npm install` | Fresh clone, then `npm run build` |
| F6 | High | `helmet` and `express-rate-limit` are required but not declared | `backend/index.js:4-5`, `backend/package.json` | `npm ls`: both "extraneous"; missing from lockfile | `npm install` + `npm start` on a fresh clone throws `Cannot find module 'helmet'` | Add both to `dependencies` | Fresh clone, then `npm ci && npm start` |
| F7 | Medium | Cipher data loss: Transposition and Row/Col delete every `X`; Hill strips trailing `X`s; Playfair keeps fillers and J→I; Playfair decryption of unspaced ciphertext returns `""` | `transposition.js:101`, `rowColumnTransposition.js:124`, `hill.js:231`, `playfair.js:157-160` | `THE FOX SIX`→`THEFOSI`; `TEXT`→`TET`; `BOX`→`BO`; `GYIZSC`→`""` | Wrong utility results. An empty result shows as `OPERATION_COMPLETED` ([CipherTool.js:58](frontend/src/components/CipherTool.js:58)). | Strip padding by length instead of by value; tolerate unspaced Playfair input; decide the filler policy | Property-based round-trip tests |
| F8 | Medium | Replaying a completed level adds to `totalScore` again | `CipherGame.js:151-156` | Code trace: `totalScore += score` while `scores[level]` is overwritten | Unlimited score inflation | Derive the total from `sum(scores)` or keep the best per level (policy decision) | Unit test on the progress reducer |
| F9 | Medium | Map navigation does not reset hint index, answer, timer or error | `CipherGame.js:399-401` vs `nextLevel` `182-194` | Code trace | Hints shown or hidden incorrectly; stale input; hint penalty bypassed | Single "load level" routine that resets all per-level state | Component test |
| F10 | Medium | Async races: reset from a decrypt level, a failed init, or rapid map clicks can leave the previous level's data under the new level number, and a later answer is credited to the wrong level | `CipherGame.js:76-98, 214-221` | Code trace: `retryLevel()` uses the stale `currentLevel` closure, and fetch results are not tied to a request id | Wrong challenge and wrong score attribution | Abort/ignore stale responses; have reset generate level 1 explicitly | Component test with a mocked fetch |
| F11 | Medium | Invalid keys produce 500s and opaque UI errors | `index.js:193-206`; `cipher.mts:95-100`; `CipherTool.js:52-54` | Caesar `abc`/`-1`, Vigenère `123`, Rail `2.5` → 500 | Users see "Internal server error" with no guidance | Validate keys per cipher → 400 with a message | API tests |
| F12 | Medium | Hill key prefix is case-sensitive while the key field renders uppercase | `hill.js:94`; `CipherForm.js:91` | `2X2:3,3,2,5` → error | Users who copy the displayed format fail | Case-insensitive parse | Unit test |
| F13 | Low | Rail Fence silently ignores bad keys (non-numeric, ≤1, ≥ length) | `railFence.js:16,53` | `abc` → unchanged text | Silent no-op | Validate the key | Unit test |
| F14 | Low | Monoalphabetic accepts non-permutation keys | `monoalphabetic.js:15` | `AAAA…` → `AAAAA` | Irreversible output | Validate 26 unique letters | Unit test |
| F15 | Low | Progress is not resumed; stored data is unvalidated (`scores: null` would crash `ProgressMap` with no error boundary) | `CipherGame.js:22-30,41`; `ProgressMap.js` | Code trace | Poor UX; crash on corrupted storage | Validate and migrate stored shape; add an error boundary | Unit test |
| F16 | Low | Time limit defined but not enforced | `levels.js:168` | grep: no reader of `timeLimitSec` | The documented difficulty does not apply | Product decision (§8) | n/a |
| F17 | Low | No campaign end state; hints add no information | `CipherGame.js:333`; `levels.js:103-119` | Code review | Weak experience | Design work | n/a |
| F18 | Low | Utility displays text uppercase (CSS) but copy/download keeps the original case; the badge shows the *currently selected* cipher, not the one used | `CipherForm.js:37`; `ResultDisplay.js:64,78` | Code review | Confusing output | Remove CSS uppercase; store the cipher with the result | Visual check |
| F19 | Low | `md:grid-cols-15` is not generated by Tailwind | `ProgressMap.js:7` | Built CSS has no `grid-cols-15` | Progress map stays 5 columns | Extend the Tailwind config or use an arbitrary value | Build CSS grep |
| F20 | Low | Express and Netlify disagree: empty text gives 200 vs 400; `key: null` gives 400 vs 500; malformed JSON gives 500 vs 400 | `index.js`, `cipher.mts` | Probes | Environment-dependent behaviour | One shared request handler | Shared API test suite run against both |

---

## 6. Security findings

"Confirmed" means it was reproduced locally. "Potential" means the code supports it but it was not exercised (production was intentionally not load-tested).

| ID | Severity | Type | Finding | Files | Evidence | Realistic impact | Remediation | Verification |
|---|---|---|---|---|---|---|---|---|
| S1 | **High** | Availability / cost (production) | The Netlify Function has no text or key length cap and no rate limit, and Rail Fence decryption allocates `rails × length` cells | `cipher.mts`; `railFence.js:58` | **Confirmed locally:** length 5000 → ~121 MB heap and 129 ms; 8000 → 420 ms. Netlify accepts 50,000-char text and 200,000-char keys. **Potential:** about 12k chars at rails = n−1 would exceed a 1 GB function memory limit | Anonymous scripted requests can cause function failures and consume invocation quota or cost. There is no user data at risk. | Cap text and key length in the function; require `rails < length` and cap rails (e.g. ≤ 100); compute rail positions in O(n) memory; consider Netlify rate limiting or an edge rule | Load test in a **staging** deploy; unit test of the bounded memory path |
| S2 | Medium | Configuration drift | All Phase 1 protections exist only in Express, which is not deployed | `index.js` vs `cipher.mts` | Side-by-side probes (§5 F20) | Production is less protected than development, which gives a false sense of security | Extract shared validation and error mapping into one module used by both | Same test suite against both handlers |
| S3 | Medium | Availability (local/Express) | Within the 5000-char limit, a Rail Fence request still allocates ~121 MB. Ten concurrent requests from one IP could exhaust memory, and the rate limiter (100 / 15 min) does not limit concurrency. | `railFence.js` | Confirmed: 5000/4999 request took 203 ms via the API | Low today because Express is dev-only | Same fix as S1 | Concurrency test |
| S4 | Low | Information disclosure | Netlify returns raw `error.message`. Express returns `err.message` unless `NODE_ENV=production`, and `npm start` does not set it. Body-parser errors return 500 with their message. | `cipher.mts:96-99`; `index.js:198-205` | Probes: `key.toUpperCase is not a function`, `cipherModule[operation] is not a function` | Reveals implementation details only; no secrets or stack traces reach the client | Return validation messages as 400; send a generic 500 body | API tests |
| S5 | Low (now) / **Blocker for leaderboards** | Client/server trust boundary | Answers, keys and scores are all client-controlled. Plaintexts are in the bundle (confirmed: the build contains `QUANTUM COMPUTING MAY ONE DAY…`), keys are in request bodies, the server returns the correct answer on every guess, and scores are in `localStorage`. | `levels.js`; `CipherGame.js:76-135,22-38` | Bundle grep; code trace | No impact while scores are private and local. Any shared leaderboard would be trivially forgeable. | If competitive features are planned: server-side sessions, server-held answers, server-side validation and scoring (§8) | Attempt score forgery against the future API |
| S6 | Low | Input validation | `constructor` and `__proto__` cipher types pass the lookup (they are inherited object properties) and cause 500s | `index.js:65`; `cipher.mts:67` | Probe: 500 `cipherModule.encrypt is not a function` | Error noise only; read-only lookup, so no prototype pollution | Use `Object.hasOwn` or a `Map` | API test |
| S7 | Low | Security headers (static site) | The live site sends only HSTS. There is no CSP, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options` or `Referrer-Policy`. | `netlify.toml` | Live `curl -D -` | Little exposure: no auth, no sensitive state-changing actions. Clickjacking or framing is mostly cosmetic. | Add `[[headers]]` with a baseline set; the CSP must allow Google Fonts | Header check after deploy |
| S8 | Info | CORS | Express allows only `http://localhost:3000`. Netlify sends no CORS headers, so browsers allow same-origin reads only. CORS does not stop non-browser clients. | `index.js:24-27` | Probe: no `Access-Control-Allow-Origin` for a foreign origin | Acceptable as configured; it is not abuse protection | n/a (rely on S1 controls) | n/a |
| S9 | Medium (backend) / Low (frontend runtime) | Dependencies | `npm audit --omit=dev` (backend): 4 vulnerabilities (1 critical `proxy-addr` IP spoofing, which matters only with a `trust proxy` subnet configuration and is not configured here; 3 moderate `qs`/`body-parser`/`express`, including a DoS). Frontend: 107 (2 critical, 68 high), almost all in the CRA/webpack build and dev-server toolchain, not in the shipped bundle. CRA (`react-scripts` 5) is no longer maintained. | `backend/package.json`, `frontend/package.json` | `npm audit` output (§9) | The production function has **no npm dependencies** (ciphers are plain JS), so production runtime exposure is minimal. The main exposure is developer machines running the dev server. | Update Express patch levels; plan a migration away from CRA (e.g. Vite) | Re-run `npm audit` |
| S10 | Low | Rate-limit keying | Without `app.set('trust proxy', …)`, Express rate limits by the proxy IP if it is ever deployed behind a proxy, so all users would share one bucket | `index.js:31-37` | Code review | Self-DoS if Express is deployed | Configure `trust proxy` for the actual topology | Test behind a proxy |
| S11 | Info | Privacy | Google Fonts are loaded from `fonts.googleapis.com`, which exposes visitor IPs to Google. No analytics are active (`reportWebVitals()` has no callback). | `index.css:1`; `index.js` | Code review | A possible GDPR consideration | Self-host fonts if a privacy policy requires it | n/a |
| S12 | None found | Secrets | No secrets, `.env` files or tokens in the tree or git history | n/a | `git log --all --name-only`, `git grep` over all revisions | n/a | Keep `.env*` ignored | n/a |

---

## 7. Game-engine and architecture findings

### 7.1 Coupling and testability
| Logic | Location | Independently testable today? |
|---|---|---|
| Cipher algorithms | `backend/ciphers/*.js` (pure CJS) | **Yes.** Already unit-tested. |
| Level generation | `frontend/src/game/levels.js` (pure ESM, except `Math.random`) | **Yes**, with a seeded RNG for Monoalphabetic. Currently untested. |
| Score formula | `computeScore` inside `CipherGame.js` (not exported) | No. Needs extraction (trivial). |
| Progress load/save/merge | Inside `CipherGame.js` (not exported) | No. |
| Answer checking | `validateAnswer`, a network call plus inline comparison | No. Coupled to fetch and React state. |
| Level state machine (guesses, hints, completion, retry, navigation) | Spread across ~10 `useState` hooks and handlers in `CipherGame.js` | No. This is where F8–F10 originate. A reducer (`useReducer` or a plain function) would make it testable. |
| HTTP validation | Duplicated in `index.js` and `cipher.mts` | Partly. `index.js` calls `app.listen` on import, so supertest tests also open a port. |

### 7.2 Duplication and technical debt
- The **cipher registry is duplicated in 7 places:** Express `CIPHER_MODULES`, Netlify `getCipherModules`, `/ciphers` descriptions (which use the inconsistent key `rowColumnTransposition`), `levels.js` display names and icons, `CipherForm` options, the `CipherTool` required-key list, and the `CipherForm` key-label switch. Adding a cipher means editing all of them.
- `transposition.js` and `rowColumnTransposition.js` are about 90% identical and share the X-stripping bug.
- The cipher module contract is inconsistent: some modules throw on empty input and others return `''`; some sanitise keys and others call `key.toUpperCase()` without a type check; `options` parameters are accepted but unused; key coercion happens both in the HTTP layer and in the modules.
- **Answer canonicalisation does not exist:** each cipher's output format becomes the expected answer format.
- **Dead code:** `getAllLevels`, `getCipherIcon`, `difficulty`, `timeLimitSec`, `CardFooter`, `LoadingOverlay`, `reverseOrder` in both transposition modules, and unused `motion` imports.
- **Docs drift:** `frontend/README.md` describes 4 ciphers and Node 14; the footer says "STACK: REACT | EXPRESS", but production uses Netlify Functions.

### 7.3 Feasibility of supporting multiple games
The cipher engine is already a set of pure `{encrypt, decrypt}` functions with no framework dependency, so it can be reused **without a rewrite**. Supporting more than one game would need, incrementally:
1. A **single cipher registry** (id, display name, key schema/validator, canonicaliser, module) shared by the API and the UI.
2. A **game definition abstraction**: today `levels.js` is one hard-coded campaign. A game would declare its level generator, its rules (guesses, hints, timer) and its scoring function.
3. A **pure game-state reducer** extracted from `CipherGame.js`, reused by each game's UI.
4. If scores should mean anything outside one browser, a **server-side session/challenge service**. This is new infrastructure (storage plus an API) and depends on the policy decisions in §8.

There is no evidence that a full rewrite is needed. The work is extraction and consolidation.

### 7.4 Missing tests
- API tests for both handlers (validation, status codes, limits, rate limit).
- Cipher property-based round trips, including `X`, `J`, punctuation, case and an edge-length matrix.
- Level solvability: for each level, the intended solver input is accepted.
- Score and progress logic.
- Frontend component tests (`CipherGame` state transitions, `CipherTool` error paths).
- A CI build check.

---

## 8. Missing policies and unresolved decisions

These decisions must be made before implementation. This report does not propose specific rules.

| Policy area | Decision needed | Why it matters |
|---|---|---|
| Challenge design and key visibility | Should encrypt levels show the key? Should levels be cryptanalysis puzzles, and if so which ciphers are fair at 1 guess? | F1: 7 levels currently depend on luck. |
| Answer validation and normalisation | What counts as correct (spaces, punctuation, J/I, filler X, digraph spacing, Polybius format)? | F2/F3: correct players currently fail. |
| Score integrity | Is score private or self-reported (cosmetic), or must it be verifiable? Should replays count, and is the total a best-per-level sum or cumulative? | Determines whether client-side scoring is acceptable (S5, F8). |
| Game-session rules and expiration | Do sessions exist server-side? When does a level attempt expire? Does a refresh reset the timer and guesses? | Required before any server validation or leaderboard. |
| Attempts | Guess counts per level (currently 1 from L6), retry rules and penalties, and whether failing resets the score. | L6–15 allow a single attempt and retries are unlimited and free. |
| Hints | What hints reveal (key fragments? method?), the cost per hint, and whether hints are server-issued. | Current hints are informationless but still penalised. |
| Timer | Whether to enforce `timeLimitSec`; pause on tab hide; whether the timer starts before or after the challenge loads. | A limit is defined but unused, and the landing page advertises time-rated play. |
| Progress persistence | Local only, or synced to an account? Resume behaviour, reset semantics, data migration and versioning. | F15; prerequisite for multiple games and devices. |
| User data and privacy | Whether accounts or PII will be collected; retention; Google Fonts and IP exposure; a privacy notice. | Needed before adding any analytics or accounts (S11). |
| Analytics | Whether to collect gameplay telemetry, and if so what is collected and on what consent basis. | Nothing is collected today; this needs to be a deliberate choice. |
| API abuse prevention | Acceptable request rate and size; whether to use platform-level throttling; budget limits on function invocations. | S1/S2. |
| Leaderboard eligibility | Which modes or levels qualify, verification requirements, anti-replay rules, tie-breaks, moderation of display names. | Impossible to make trustworthy with the current architecture (S5). |
| Error reporting and monitoring | Whether to use error tracking (frontend and function), uptime checks, alerting on function errors or cost, and a log retention policy. | There is currently no visibility into production failures, and a stale deploy went unnoticed. |
| Supported platform and runtime | Node version (README says 20+; local is 24; Netlify is unpinned); whether to stay on CRA. | Reproducibility and the dependency vulnerabilities (S9). |

---

## 9. Testing and build results

All commands ran on Windows 11 with Node v24.18.0 and npm 11.16.0. Build outputs were written to the session scratch directory through `BUILD_PATH`, so nothing was written to `frontend/build`.

| # | Command (working dir) | Result |
|---|---|---|
| 1 | `npx --no-install jest` (`backend/`) | **PASS:** 1 suite, 14/14 tests, ~10.8 s |
| 2 | `npm run test` (`backend/`) | **Error:** `Missing script: "test"` |
| 3 | `npm ls helmet express-rate-limit` (`backend/`) | Both reported **extraneous** (installed but undeclared) |
| 4 | `CI=true BUILD_PATH=<scratch> npx --no-install react-scripts build` (`frontend/`) | **FAIL (exit 1):** "Treating warnings as errors because process.env.CI = true": unused `motion`, `AnimatePresence` (`CipherGame.js:2`) and `motion` (`Footer.js:2`) |
| 5 | `CI=false BUILD_PATH=<scratch> npx --no-install react-scripts build` (`frontend/`) | **PASS with warnings:** main.js 88.5 kB gzip, CSS 4.03 kB |
| 6 | `CI=true npx --no-install react-scripts test --watchAll=false` (`frontend/`) | **No tests found** (0 matches in 19 files) |
| 7 | `npm audit --omit=dev` (`backend/`) | 4 vulnerabilities: 1 critical (`proxy-addr`), 3 moderate (`qs`, `body-parser`, `express`) |
| 8 | `npm audit` (`frontend/`) | 107 vulnerabilities: 3 low, 34 moderate, 68 high, 2 critical. Predominantly CRA build and dev tooling. |
| 9 | `node probe_ciphers.js` (scratch) | Cipher edge-case results in §2.4 and §5 |
| 10 | `node probe_levels.js` (scratch) | Accepted answer per level, in §2.5 |
| 11 | `node probe_api.js` (scratch; supertest against `backend/index.js`, `PORT=0`) | Status-code and limit results in §4.3 and §5 |
| 12 | `node probe_netlify.mjs` (scratch; imports `cipher.mts` directly) | Netlify handler results in §5 and §6 |
| 13 | `curl` GET `/` and one POST `/encrypt` to `cryptgame1.netlify.app` | 200; bundle `main.2405a774.js` contains `CipherQuest`, not `Campaign_Mode`; HSTS is the only security header; API returns `KHOOR` |

**Not run:**
- `npm run build` at the root, because it runs `npm ci`, which reinstalls `node_modules`.
- Any browser or E2E test.
- Load tests against production (deliberately avoided).

**Issues that prevent full verification:**
- There are no frontend tests.
- `index.js` starts listening on import.
- The Phase 0/1 acceptance criteria are missing.
- Deployment logs and Netlify build settings are not visible from the repository.

---

## 10. Prioritized recommendations

### P0: Urgent remediation (blocks reliable delivery or correct gameplay)
| Order | Item | Addresses | Depends on |
|---|---|---|---|
| 1 | Remove the 3 unused imports and verify `CI=true` build passes | F4 | n/a |
| 2 | Commit both `package-lock.json` files (remove `package-lock.json` from `.gitignore`), or change `npm ci` to `npm install` | F5 | n/a |
| 3 | Decide on the uncommitted backend changes. If kept, re-declare `helmet` and `express-rate-limit` in `dependencies`, and add `"test": "jest"`. | F6, P0/P1 matrix | Owner answer Q3 |
| 4 | Redeploy, then confirm the live bundle matches HEAD | §2.6 | 1, 2 |
| 5 | Add text/key length caps and rail-count bounds to the Netlify Function (or a shared validator), and make Rail Fence use O(n) memory | S1, S2, S3 | n/a |
| 6 | Define the answer-normalisation policy and fix levels 8/10/14 and the format-sensitive levels | F2, F3 | Policy §8 |
| 7 | Decide key visibility for encrypt levels | F1 | Policy §8 |

### P1: Important fixes (correctness and robustness)
1. Fix cipher data loss: padding removal by length, Hill trailing X, Playfair unspaced input and filler policy, and Monoalphabetic permutation validation (F7, F14).
2. Return per-cipher key validation errors as 400 instead of 500; map body-parser errors to 400 or 413; use `Object.hasOwn` for the cipher lookup (F11, S4, S6).
3. Fix level-state handling: a single reset routine, stale-response guarding, reset to level 1, and no `totalScore` inflation (F8–F10, after the score policy is decided).
4. Make the Hill key prefix case-insensitive and remove CSS `uppercase` from key and output fields (F12, F18).
5. Consolidate Express and Netlify request handling into one shared module, and test it against both (F20, S2).
6. Add `[[headers]]` security headers in `netlify.toml` (S7).
7. Update Express to patched dependency versions (S9).

### P2: Later improvements (quality and maintainability)
- Extract `computeScore`, progress persistence and the level state machine into pure modules with unit tests (§7.1).
- Add a single cipher registry shared by the API and the UI (§7.2), and merge the two transposition modules.
- Add API tests, round-trip property tests, level-solvability tests and component tests. Export the Express app without `listen`.
- Add an error boundary, validate stored progress and resume the last level (F15).
- Fix Tailwind `grid-cols-15`, update `frontend/README.md`, remove dead code, and pin the Node version for Netlify.
- Plan a migration off Create React App (S9).

### Future product features (not defects; need product decisions first)
- Enforced timers, informative hints, a campaign end screen (F16, F17).
- Server-side sessions and validation, user accounts, synced progress.
- Leaderboards. These require S5 to be resolved first.
- Multiple games built on the shared engine (§7.3).
- Monitoring and analytics, after the privacy policy decision.

---

## 11. Questions requiring product-owner decisions

1. **Encrypt levels:** Should the player see the key? If not, what is the intended solving method?
2. **Correctness:** What normalisation should answer checking apply (spaces, punctuation, J/I, filler `X`, Polybius and Playfair formatting)?
3. **Uncommitted backend work:** Should it be kept? Was removing `helmet` and `express-rate-limit` from `package.json` intentional? Was Phase 1 meant to protect production?
4. **Phase history:** Can the Phase 0/1 (and any later) instructions and acceptance criteria be provided, so the compliance matrix can be completed?
5. **Score semantics:** Should the total be cumulative across replays or a best-per-level sum? Do failed attempts or retries carry penalties?
6. **Attempts:** Is a single guess on levels 6–15 intended?
7. **Timer:** Should the 300-second limit on L11–15 be enforced? What happens on timeout?
8. **Hints:** What should hints reveal, and should they cost points?
9. **Persistence:** Is local-only progress acceptable long-term, or are accounts and sync planned?
10. **Competitive features:** Are leaderboards on the roadmap? If so, what verification standard must a score meet?
11. **Privacy and analytics:** Will any telemetry or accounts be added? Is Google Fonts acceptable under your privacy stance?
12. **Operations:** Which error-reporting and monitoring tools are acceptable? Is there a cost ceiling for Netlify Function usage?
13. **Deployment:** Is production deployed through git-triggered Netlify builds or manual CLI deploys? Who owns the Netlify site settings?
14. **Naming:** Which name is canonical: CryptGame, Cryptic or CipherQuest?
15. **Multi-game:** What additional games are envisioned, and must they share progress and scoring with the campaign?
