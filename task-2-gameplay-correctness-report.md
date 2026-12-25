# Task 2: Gameplay & Cipher Correctness, Report

**Date:** 2026-10-15
**Scope:** Roadmap item 2 only. No commits, pushes or deployments.
**Not started:** Task 3 (test-suite build-out), Task 4 (server-side game state and scoring) and Task 5 (multi-game architecture).

Every claim below is marked as **verified** (backed by an automated test or a live browser check) or as an **assumption / not verified**.

---

## 1. Confirmed defects and root causes

Each defect was reproduced against the code before it was changed (scratch probe `confirm_t2.js`). No finding was taken from the audit alone.

| # | Defect | Reproduced | Root cause |
|---|---|---|---|
| D1 | Encrypt levels 1, 5, 7, 9, 11, 13 and 15 could only be solved by guessing | `KEY: HIDDEN` in `CipherGame.js` | The key was never shown, and the hints only repeat the cipher name |
| D2 | Level 11 (and 6): unpredictable and effectively impossible | `generateKey` used `Math.random()` | A random 26-letter key, regenerated on every load and retry, with 1 attempt |
| D3 | Levels 8, 10 and 14 rejected the correct plaintext | The expected answer was the cipher's raw output (`HILXL…`, no spaces) | Validation compared against `/decrypt` output with only trim and uppercase applied, never against the intended plaintext |
| D4 | Format-sensitive answers (Polybius, Playfair digraph spacing, transposition) | Level probe | Exact string comparison of cipher output, so grouping spaces mattered |
| D5 | Transposition and Row/Column decryption deleted every `X` (`TEXT`→`TET`, `THE FOX SIX`→`THEFOSI`) | Probe | `grid[r][c] !== 'X'` filter during read-out, intended to drop padding |
| D6 | Hill decryption stripped all trailing `X`s (`BOX`→`BO`) | Probe | `.replace(/X+$/, '')` |
| D7 | The Hill key prefix was case-sensitive (`2X2` rejected) | Probe plus API | `size === '2x2'` in the module and in the Task 1 validator regex |
| D8 | Hill decryption of a partial block produced garbage (`ABC`→`RJEO`) | Probe | No check that the length is a multiple of n |
| D9 | Playfair decryption of contiguous ciphertext returned `""`; odd or malformed input also returned `""`; digits passed through | Probe | It split on whitespace and silently dropped every group whose length wasn't 2 |
| D10 | Playfair decryption deleted one genuine trailing `X` (`AX`→`A`) | Probe | `.replace(/X$/, '')` |
| D11 | Polybius accepted invalid coordinates (`16 99`→`1699`) and letters | Probe | Unknown tokens were copied through unchanged |
| D12 | The Monoalphabetic module accepted non-permutation keys (`AAAA…`) | Probe | Length-only check (the Task 1 API validator already rejected these, so the module and API disagreed) |
| D13 | Whitespace-only text for the transposition ciphers returned `""` (the UI showed `OPERATION_COMPLETED`) | Probe | No check for empty text after cleaning |
| D14 | Moving to another level from the progress map kept the previous level's hint index, half-typed answer and timer; reset or failed loads could show stale level data | Code trace, then a component test | Per-level state was reset only by `nextLevel` and `retryLevel`; async loads were not tied to a request |
| D15 | Long ciphertexts without spaces (level 10: 80 letters) overflowed the challenge box and were unreadable | **Live browser** | The text element is a flex item without `min-w-0`, so `break-words` never applied |

Rail Fence, Caesar and Vigenère round trips were checked, including messages with `X`, and **no defects were found**. Rail Fence keeps the Task 1 key validation.

---

## 2. Campaign levels: final configuration (verified)

Verified by `campaign.test.js` (real `levels.js`, real API handler, real comparison) and by the `CipherGame.test.js` full playthrough.

| L | Cipher | Mode | Source shown | Key (now shown) | Accepted answer | Attempts | Hints | Time limit |
|---|---|---|---|---|---|---|---|---|
| 1 | Caesar | encrypt | `HELLO` | shift 4 | `LIPPS` | 10 | 2 | none |
| 2 | Caesar | decrypt | `XJHWJY RJXXFLJ` | shift 5 | `SECRET MESSAGE` | 8 | 2 | none |
| 3 | Polybius | encrypt | `CRYPTOGRAPHY IS FUN` | none (standard square) | `13 42 54 … / 24 43 / 21 45 33` (spaced or grouped pairs; `/` required) | 6 | 2 | none |
| 4 | Rail Fence | decrypt | ciphertext | 6 rails | plaintext | 4 | 2 | none |
| 5 | Transposition | encrypt | plaintext | `PASSWORD` | ciphertext (no padding) | 2 | 2 | none |
| 6 | Monoalphabetic | decrypt | ciphertext | `QWERTYUIOPASDFGHJKLZXCVBNM` (**fixed**) | plaintext | 1 | 2 | none |
| 7 | Vigenère | encrypt | plaintext | `CRYPTO` | ciphertext | 1 | 3 | none |
| 8 | Playfair | decrypt | digraph ciphertext | `PASSWORD` | **readable plaintext** or the literal decryption `HILXL…ALGEBRAX` | 1 | 3 | none |
| 9 | Row/Column | encrypt | plaintext | `ENCRYPT` | ciphertext (no padding; keeps the `X` of `TEXT`) | 1 | 3 | none |
| 10 | Hill 2×2 | decrypt | ciphertext | `2x2:3,3,2,5` | **readable plaintext** (spacing optional) | 1 | 3 | none |
| 11 | Monoalphabetic | encrypt | plaintext | `ZEBRASCDFGHIJKLMNOPQTUVWXY` (**fixed**) | ciphertext | 1 | 3 | 300 s defined, not enforced |
| 12 | Vigenère | decrypt | ciphertext | `PASSWORD` | plaintext | 1 | 3 | 300 s defined, not enforced |
| 13 | Playfair | encrypt | plaintext | `PASSWORD` | ciphertext (digraph spaces optional) | 1 | 3 | 300 s defined, not enforced |
| 14 | Hill 3×3 | decrypt | ciphertext | `3x3:6,24,1,13,16,10,20,17,15` | **readable plaintext** (72 letters, no padding) | 1 | 3 | 300 s defined, not enforced |
| 15 | Row/Column | encrypt | plaintext | `ENCRYPT` | ciphertext (no padding) | 1 | 3 | 300 s defined, not enforced |

**Changes per level:**
- **All levels:** the key is shown (`SHIFT`, `RAILS`, `KEYWORD`, `KEY MATRIX`, `SUBSTITUTION ALPHABET`). The header shows `MODE: ENCRYPT/DECRYPT`, with an explicit instruction and a `FORMAT:` note describing the answer conventions (never the answer). Previously the header said `KEY: HIDDEN`.
- **Levels 6 and 11:** fixed permutation keys replace `Math.random()`. `generateLevel(n)` is now fully deterministic, so retry gives the same challenge (verified).
- **Level 3:** the key is `null` instead of a meaningless `'KEY'`, and the UI shows "NONE (STANDARD 5x5 SQUARE)".
- **Levels 8, 10 and 14:** the expected answer is the intended plaintext, compared by the cipher-aware rules in §4.
- **Levels 5, 9 and 15:** the expected ciphertext no longer contains padding `X`s (§3).
- **Unchanged (by design):** plaintexts, cipher order, modes, attempt counts, hint texts and penalties, scoring formula, and the timer and its unenforced limit.

**Level 11 fairness:** the key is fixed and shown, and the answer was derived in the live browser from the shown key alone (no API call) and accepted. One attempt remains. Retry is unlimited, free and restores the identical challenge, so a typo is not fatal. Whether to raise the attempt count is listed as a product decision (§7).

---

## 3. Cipher fixes, padding conventions and compatibility

| Cipher | Fix | Padding / normalization convention (documented in module headers and the README) | Compatibility |
|---|---|---|---|
| **Transposition** and **Row/Column** | New shared `columnarCore.js`: an *irregular* columnar transposition. **No padding** is added; decryption derives column lengths from the ciphertext length. Whitespace-only text gives a clear error. | Spaces removed, uppercased. Transposition uses every key character; Row/Column uses only key letters (different rules kept deliberately). Repeated key characters are read left to right. | **Encryption output changes** when the text length is not a multiple of the key length (no trailing `X`s). **Legacy padded ciphertext still decrypts**, returning the text plus its old padding, never deleting characters. No stored ciphertext exists anywhere (the game computes it at load time), and all callers (the game, the Sandbox and both API paths) use the same modules. |
| **Hill** | No stripping on decryption. Case-insensitive `2x2`/`3x3` prefix with spaces tolerated. Explicit entry validation (whole numbers ≤ 6 digits, reduced mod 26). Ciphertext must be whole blocks. Clear errors for malformed or singular keys and for text without letters. | Letters only. Last block padded with `X` (≤ n−1). **Decryption returns the padding**, because the format has no length information; exact round trips are *not* claimed for texts that needed padding. | Ciphertext format unchanged. Decryption output may now end with up to n−1 padding `X`s that were previously stripped (along with genuine `X`s). |
| **Playfair** | Accepts grouped (`AB CD`) **and contiguous** (`ABCD`) ciphertext. Validates letters only, complete digraphs and that groups don't split a pair. Explicit errors instead of `""`. No trailing-`X` stripping. | Letters only, J→I, `X` filler between doubled letters, `X` pad for odd length. **Decryption keeps fillers and padding**, which are ambiguous (`AX` vs `A`+pad). | Encryption output unchanged. Decryption no longer drops a final `X`. |
| **Polybius** | Rejects invalid coordinates (`16`, `60`, odd-length digit groups) and letters with useful errors. Accepts grouped pairs (`2315`) and repeated spaces. | Format unchanged: pairs, `/` = space, I/J = 24, other characters pass through. A **lone digit** token is plaintext passthrough, which is ambiguous with an incomplete coordinate; documented and kept for compatibility (the existing `"TEST 123!"` test still passes). | Encryption unchanged; decryption is stricter only for previously garbled inputs. |
| **Monoalphabetic** | The module now requires 26 unique letters, matching the Task 1 validator. | Key case ignored, text case kept, non-letters pass through. | No change for valid keys. |
| **All modules** | New `CipherInputError` (`ciphers/errors.js`) carries user-safe messages. `cipherApi.js` maps it to 400 (`INVALID_KEY` or `INVALID_TEXT`). Any other exception is still a generic 500 (Task 1 behaviour, verified). | n/a | API success response shape unchanged |

---

## 4. Answer normalization rules (`frontend/src/game/answers.js`)

All rules trim the answer and ignore letter case. The rest depends on what each cipher preserves:

| Rule | Applies to | Behaviour |
|---|---|---|
| `text` | Caesar, Vigenère, Monoalphabetic, Rail Fence (both modes), Polybius plaintext | Every character matters; runs of whitespace count as one space |
| `compact` | Ciphertext of Polybius, Transposition, Row/Column, Playfair and Hill; plaintext of the two transposition ciphers | Whitespace ignored (it's grouping, or the cipher removed it). Digits, `/`, letters and punctuation must match exactly |
| `letters` | Plaintext of Hill and Playfair | The expected answer is reduced to A–Z (and J→I for Playfair), because the cipher cannot carry anything else. The player's answer only has whitespace removed, so stray punctuation is **rejected**, not ignored |

**Accepted answers** are fixed when a level loads, from the same API the game uses:
- **Encrypt levels:** the ciphertext.
- **Decrypt levels:** the intended plaintext **and** the cipher's literal decryption. These differ only where the cipher adds letters it cannot remove (Playfair fillers and padding, Hill padding), so exactly those two forms are accepted. Partially stripped forms are rejected (tested).

There is no global `X` removal, no punctuation stripping for text ciphers, and no fuzzy matching.

**Verified rejected:** one-character changes, truncation, an extra character, empty and whitespace-only input, the level 8 answer with one filler removed or with `!` appended, and the level 14 answer missing its final letter (live). Validation is now local and synchronous after the level loads, so the API is no longer called on every guess.

---

## 5. Targeted tests added

Only the existing infrastructure was used: backend Jest, `node:test`, and the frontend's existing `react-scripts test`, Testing Library and jest-dom. No dependencies were added and both lockfiles are unchanged.

| File | Tests | Covers |
|---|---|---|
| `backend/tests/cipherCorrectness.test.js` (new) | 82 | Columnar round trips with genuine `X`, uneven grids, no padding, legacy padded input, empty and whitespace input, repeated key letters. Rail Fence round trips, identity and Task 1 validation. Hill: `BOX`/`AX`/`FOX`, padding kept, prefix case, mod-26 entries, 8 malformed or singular keys, block-length errors, API mapping. Playfair: contiguous and grouped, fillers, `AX`, J/I, `XX`, 6 malformed inputs. Polybius: format, round trips, I/J, grouped pairs, 6 malformed inputs. Monoalphabetic: case, punctuation, 5 bad keys agreeing with the API. Caesar/Vigenère. Generic 500 safety. |
| `frontend/src/game/__tests__/campaign.test.js` (new) | 70 | For all 15 levels: configuration (cipher, mode, shown key, attempts, hints, time limit, format note), determinism, the shown key never containing the answer, a correct answer accepted, case and whitespace tolerated, incorrect answers rejected. Specific tests for levels 8, 10 and 14; Hill padding acceptance; levels 1, 3, 11 and 9. |
| `frontend/src/components/__tests__/CipherGame.test.js` (new) | 4 | **The real `CipherGame` component played through all 15 levels in order** (fetch routed to the real API handler): key shown, wrong answer costs an attempt (and fails single-attempt levels, then retry), lowercase and padded correct answer clears, progress saved, "proceed" moves to the next level. Also: retry on level 8, map navigation resets hints and answer, and a failed load shows an error and retry instead of stale data. |
| `backend/tests/ciphers.test.js` (pre-existing, uncommitted Phase 0) | 14 | **One assertion updated:** the Hill round trip now expects `HELLOX` (padding returned) instead of `HELLO`, with a comment. The old expectation encoded the `X`-stripping defect D6. |
| `backend/tests/netlify-function.test.mjs` (Task 1) | 18 | **One fixture updated:** Row/Column ciphertext `EOHLLX` → `EOHLL` (no padding). The legacy `EOHLLX` input is now covered by `cipherCorrectness.test.js`. |
| `backend/tests/api.test.js` (Task 1) | 73 | Unchanged; all pass, including the "every campaign level request accepted" test |

---

## 6. Test and build results (all run 2026-10-15 in the working tree)

| # | Command | Result |
|---|---|---|
| 1 | `cd backend && npm run test:all` (`jest` plus `node --test tests/netlify-function.test.mjs`) | ✅ Jest: 3 suites, **169/169** (14 cipher + 73 Task 1 API + 82 new). Netlify function: **18/18**. |
| 2 | `cd frontend && CI=true npx react-scripts test --watchAll=false` | ✅ 2 suites, **74/74** |
| 3 | `cd frontend && CI=true BUILD_PATH=<scratch> npx react-scripts build` | ✅ "Compiled successfully", no warnings, `main.95f3e503.js` 89.76 kB gzip |
| 4 | `cd frontend && npx eslint --max-warnings=0 src` | ✅ clean (test files included) |
| 5 | `npm ls --depth=0` (backend and frontend) | ✅ 0 extraneous, missing or invalid |
| 6 | Lockfiles and manifests compared byte-for-byte with the pre-Task-2 snapshot | ✅ unchanged, so the Task 1 clean-install verification still applies |
| 7 | **Live browser, pane visible**, against the running preview (fetch → CRA proxy → Express → shared handler) | ✅ See below |

**Live browser checks (verified):**
- Landing → campaign transition.
- **Level 1:** wrong answer (10 → 9 attempts), then `  lipps ` accepted. Modal → "proceed" → level 2 shown with its key and ciphertext.
- **Level 8:** readable plaintext typed and accepted.
- **Level 10:** readable plaintext accepted; the ciphertext overflow D15 was found and fixed here, and re-measured with no overflow.
- **Level 11:** answer computed from the shown key alone and accepted.
- **Level 14:** near-miss rejected (0/1, ACCESS_DENIED), retry, lowercase plaintext accepted.
- Campaign → Sandbox switch works (it stalled in Task 1 only because the pane was hidden).
- **Sandbox:**
  - Transposition `TEXT BOX SIX` ⇄ `EBSTTXXXOI` ⇄ `TEXTBOXSIX`.
  - Row/Column `TEXT` ⇄ `ETTX` ⇄ `TEXT`.
  - Hill with key `2X2:3,3,2,5`: `BOX`→`TUIF`→`BOXX`; `TUI` gives an error; a singular key gives an error.
  - Playfair `HELLO`→`DB NV MI`; contiguous `DBNVMI`→`HELXLO`; `DBNVM` gives an error.
  - Polybius grouped `2315313134 / 52344231`→`HELLO WORL`; `23 16 31` gives an error.
  - Monoalphabetic: repeated-letter key gives an error; a valid key encrypts `Fox, Text!`→`Ygb, Ztbz!`.

**Some checks used form fills in the live browser, not keystrokes.** For levels 10, 11 and 14 and the Sandbox, input was entered with the browser tool's form fill, which sets the value and fires React's input events, because pointer clicks in the pane did not reliably focus the input. Levels 1 and 8 were typed key by key. Submission always used real clicks or Enter.

**Could not perform:** levels 2–7, 9, 12, 13 and 15 were not each typed by hand in the live browser. They are covered by the component playthrough of all 15 levels and by the per-level API and comparison tests.

**Observed, not caused by Task 2:** the frontend tests print a deprecation warning ("`ReactDOMTestUtils.act` is deprecated"). It comes from the installed Testing Library 13 with React 18.3.

---

## 7. Remaining ambiguities, limitations and unresolved defects

**Inherent ambiguities (handled by keeping information, never by deleting it):**
- **Hill padding** and **Playfair filler/padding** can't be told apart from genuine `X`s, so decryption returns them. Round trips for texts that needed padding or fillers are *not* exact. The campaign accepts the plaintext with or without them, explicitly.
- **Playfair** merges J into I, and **Hill and Playfair** discard spaces, punctuation and case. These are not recoverable by design.
- **Polybius:** a lone digit token is plaintext passthrough, not an incomplete coordinate.
- **Columnar** ciphers drop whitespace and case.
- **Legacy padded columnar ciphertext** decrypts with its padding visible.

**Product decisions still open (not changed):**
- Levels 6–15 allow 1 attempt. Retry is free and deterministic, so failure costs time, not progress.
- Hints still only name the cipher.
- `timeLimitSec` (L11–15) is still not enforced.
- `totalScore` still accumulates on replays. This is score integrity, roadmap item 4.

**Not addressed (out of scope):**
- Game state and answers are still client-trusted (roadmap item 4). Accepted answers now sit in client state from load time; previously they appeared in the API response on every guess.
- Progress still starts at level 1 on reload, and stored-progress shape is not validated.
- **Assumption:** the new `FORMAT:` and instruction lines and the visible key are the only intended UI additions; layout and theme are unchanged. The visual fit was checked in the browser at 1280×720 only; mobile widths were not checked.

---

## 8. Files changed in Task 2

| File | Change |
|---|---|
| `backend/ciphers/errors.js` (new) | `CipherInputError` |
| `backend/ciphers/columnarCore.js` (new) | Shared lossless columnar encrypt and decrypt |
| `backend/ciphers/transposition.js`, `rowColumnTransposition.js` | Use the core; validation; documented conventions |
| `backend/ciphers/hill.js` | Key parsing and validation, block check, no stripping |
| `backend/ciphers/playfair.js` | Contiguous and grouped parsing, validation, no stripping |
| `backend/ciphers/polybius.js` | Coordinate validation, grouped pairs |
| `backend/ciphers/monoalphabetic.js` | Permutation validation |
| `backend/lib/cipherApi.js` | Hill prefix case-insensitive; `CipherInputError` → 400. All Task 1 limits, CORS, rate limiting and safe errors untouched. |
| `frontend/src/game/levels.js` | Fixed monoalphabetic keys, Polybius key `null`, key, instruction and format helpers |
| `frontend/src/game/answers.js` (new) | Comparison rules |
| `frontend/src/components/CipherGame.js` | Key, mode, instruction and format display; single `loadLevel` (accepted answers, stale-response guard, per-level reset, error and retry state); local validation; reset fix; challenge-text wrap fix |
| `backend/tests/cipherCorrectness.test.js`, `frontend/src/game/__tests__/campaign.test.js`, `frontend/src/components/__tests__/CipherGame.test.js` (new) | Tests |
| `backend/tests/ciphers.test.js`, `backend/tests/netlify-function.test.mjs` | One expectation each (§5) |
| `README.md` | Hill key note; "Padding and normalization conventions" section |
| `task-2-gameplay-correctness-report.md` (new) | This report |

---

## 9. Git status and preservation of existing work

- Branch `main`, HEAD `68a5c42`. Nothing committed, pushed, stashed, reset or deployed.
- Before editing, the full working tree (all tracked and untracked, non-ignored files) was saved to the scratchpad (`preserve-task2/worktree.tar`, `tracked.diff`).
- **Task 1 files verified byte-identical** to that snapshot: `backend/index.js`, `netlify/functions/cipher.mts`, `netlify.toml`, `.gitignore`, `backend/package.json`, both `package-lock.json` files, `backend/tests/api.test.js` and `frontend/src/components/Footer.js`.
- `backend/lib/cipherApi.js` changed only in the Hill prefix pattern and the `CipherInputError` mapping. Its limits, rate limiting, CORS and safe 500 handling are unchanged and still tested (Task 1 suites pass).
- Pre-existing uncommitted work is preserved: the Phase 0 test file keeps all its content apart from the one Hill assertion documented in §5, and the reports from earlier tasks are untouched.
- `git status --short` (end of task): 16 modified tracked files. Untracked: `.claude/`, `backend/ciphers/columnarCore.js`, `backend/ciphers/errors.js`, `backend/lib/`, both lockfiles, `backend/tests/api.test.js`, `cipherCorrectness.test.js`, `netlify-function.test.mjs`, `frontend/src/components/__tests__/`, `frontend/src/game/__tests__/`, `frontend/src/game/answers.js`, the three reports.

---

## 10. Preview

| | |
|---|---|
| Frontend | **http://localhost:3000**: the CRA dev server reused from Task 1 (same process, hot-reloaded), HTTP 200 |
| Backend | http://localhost:8000: restarted once to load the cipher changes (it runs plain `node`), `/health` 200 |
| Managed by | The desktop app's preview manager (`.claude/launch.json`). Logs are available through the app's preview pane. |
| Public URL | None. `localhost` is only reachable on this machine, and nothing was deployed. |

The test progress written to the preview browser's `localStorage` during the live checks was cleared.

---

## 11. Tasks 3, 4 and 5 not started

Not started. Tests were added only where they verify Task 2 behaviour. No server-side sessions, scoring changes, leaderboards or multi-game abstractions were introduced. The Task 1 deploy-preview checks (rate-limit rule, function packaging, headers) are still outstanding.
