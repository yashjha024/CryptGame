# Cryptic: Post-Redesign UI Interaction Audit

**Date:** 2026-10-16
**Scope:** Verify every visible and intended control of the Figma-based frontend against the running app and API, and fix only confirmed interaction defects. No commits, pushes or deployments. No redesign, cipher, scoring or backend changes.

## How testing was done

- **Browser (manual):** the Claude app's built-in browser, against the running dev servers (frontend :3000, which proxies to the Express API on :8000). Viewports tested: 1280×800 (desktop), 768×1024 (tablet) and 375×812 (mobile).
- **Actions:** real clicks, key presses and typing through the browser tool (element refs). Page scripts were used only to *read* state, plus three exceptions noted in the matrix.
  - Long text was sometimes entered with the tool's form-fill (marked "form fill").
- **Test data:** to reach high levels, all levels were unlocked through the browser's saved progress (test setup only). The preview browser's test data was cleared afterwards.

**Browser-tool limitations encountered:**
- The tool reported the pane as "hidden" even after you opened it, so the page received no animation frames except during screenshots. Screenshots were used to drive rendering; scroll and focus results were confirmed with state reads after a screenshot.
- Clipboard writes are refused inside the embedded pane, so **Copy could not be confirmed working** (see §5).
- **Download was not clicked**, to avoid triggering a browser file download. It's covered by code review only.
- Some screenshots lagged one render behind; all claims below rest on state reads, not on those images.
- **Stale dev-server overlay:** mid-way, webpack's watcher missed a save, so an outdated compile-error overlay covered the page and intercepted clicks. The file was correct (ESLint clean, tests passing); touching the files triggered a recompile and fixed it. This was a dev-server artefact, not an app defect, and doesn't affect production builds.

## 1. Control-by-control verification matrix

Status key: ✅ works · 🔧 defect found, fixed and re-verified in the browser · ⚠️ limitation or not verifiable here. "Manual" = browser; "Auto" = automated test.

### Discover page

| Control | Expected | Result | Evidence |
|---|---|---|---|
| Sidebar · Discover | Filter All, top of page, nav active | ✅ | Manual |
| Sidebar · All games | Filter All, scroll to catalogue, nav active | ✅ (scrolled to the maximum available, 18 px, at 1280×800) | Manual |
| Sidebar · Experiments | Filter Experiments → only Pocket Grove | ✅ | Manual |
| Sidebar · Cipher Lab | Opens Lab with "Back to playground" | ✅ | Manual + Auto |
| Sidebar · About Cryptic | Opens dialog with focus on Close | ✅ opens. 🔧 Focus escaped the modal on Tab, and was lost (went to `<body>`) on close | Manual (before/after) + Auto |
| About · Close / Esc / backdrop | Close dialog | ✅ all three | Manual |
| Brand "CRYPTIC" | Return to Discover | ✅ (desktop sidebar, game header, mobile header) | Manual |
| Search field | Filter on typing; Esc and Delete clear | ✅ ("orbit" → Orbit Hop; Esc clears) | Manual + Auto |
| Search + filters together | Combine consistently | ✅ orbit+All → Orbit Hop; orbit+Puzzle → empty state; orbit+Arcade → Orbit Hop; cleared+Arcade → Orbit Hop | Manual |
| Empty results | Clear message | ✅ "No matching games / Try another search or category." 🔧 Searching "lab" (the placeholder says "games and tools") showed a dead-end empty state while Cipher Lab sat just below; it now points to it | Manual (before/after) + Auto |
| Filter chips All / Quick play / Puzzle / Arcade / Experiments | Correct sets | ✅ All→4; Quick play→Word Loop; Puzzle→CipherQuest; Arcade→Orbit Hop; Experiments→Pocket Grove (also highlights the nav) | Manual + Auto |
| Play now (featured) | Start CipherQuest level 1 | ✅ | Manual + Auto |
| View game | Scroll to catalogue | ✅ | Manual |
| CipherQuest card art | Start game | ✅ | Manual |
| CipherQuest card ▶ button | Start game | ✅ | Manual |
| Concept tiles (Orbit Hop, Pocket Grove, Word Loop) | Clearly unavailable, no launch | ✅ "Concept" badge plus "Not playable"; no buttons; not focusable or clickable | Manual + Auto |
| Cipher Lab card | Open Lab | ✅ action. 🔧 Chrome's accessibility tree gave the button **no name**; it now has an explicit label "Open Cipher Lab" and `type="button"` | Manual (before/after) + Auto |
| Theme toggle (desktop) | Light ↔ dark | ✅ | Manual + Auto |
| Theme persistence | Survives refresh | ✅ dark persisted after a reload; toggle label and `aria-pressed` correct | Manual + Auto |

### Mobile and tablet

| Control | Result | Evidence |
|---|---|---|
| Layout 375 px and 768 px (Discover, game, Lab) | ✅ no horizontal page scroll; alphabet rows fit; answer field and button full-width on mobile; tablet panels reflow | Manual |
| Mobile search icon | ✅ reveals and focuses the field, which filters. 🔧 Closing search hid the field but **kept filtering** (only "Word Loop" showed, with no visible reason). Closing now clears the query, and the field stays visible whenever it holds text | Manual (before/after) + Auto |
| Mobile theme toggle | ✅ real taps switch dark → light | Manual |
| Mobile About | 🔧 **unreachable**, because About lived only in the hidden sidebar. Added an About icon to the mobile header; opens and returns focus | Manual (before/after) + Auto |
| Mobile navigation | ✅ Brand = home; filters on the page; Lab via its card. All games / Experiments have no separate mobile nav (the filter chips cover them) | Manual |
| Mobile gameplay | ✅ Play now → level 1 → correct answer accepted | Manual |

### CipherQuest

| Control / flow | Result | Evidence |
|---|---|---|
| Start from Discover (3 entry points) | ✅ | Manual |
| Challenge and key load | ✅ L1 shift 4 / HELLO; L2 shift 5 / XJHWJY RJXXFLJ; L14 3×3 key | Manual + Auto |
| Submit (button and Enter) | ✅ | Manual + Auto |
| Incorrect answer | ✅ "Not quite. 9 of 10 attempts left." | Manual |
| Correct answer | ✅ result bar with points; input locks; next level unlocks | Manual |
| Hints (button and H key) | ✅ 2 left → 1 left → disabled; H uses the next hint; H typed in the answer field is ignored | Manual + Auto |
| Out of attempts → Try again | ✅ L14: wrong → 0 of 1 → Try again → 1 of 1, same challenge → correct (+2080) | Manual + Auto |
| Next level | ✅ L1 → L2 with fresh attempts and hints | Manual + Auto |
| Level picker | ✅ jump to unlocked and cleared levels; locked levels disabled. 🔧 **Clicking the current level restarted it**, restoring attempts (9 → 10), clearing the typed answer and resetting hints and timer. This regression from the redesign could erase wrong guesses and hint penalties; it's now a no-op | Manual (before/after) + Auto |
| Reset progress | ✅ confirm → level 1 (auto test; manual not run to avoid wiping state mid-audit) | Auto |
| Esc / Leave game / breadcrumb | ✅ all return to Discover | Manual + Auto |
| Lab from game and back | ✅ L14 cleared state and score preserved; Esc in the Lab does not trigger the hidden game | Manual + Auto |
| Long ciphertext (L10, 80 characters) | ✅ wraps; box overflow 0 | Manual |
| Load failure | 🔧 the message was technical ("HTTP 503"); now "The cipher service could not be reached. Please try again." with Try again | Auto (forced 503) |

### Cipher Lab (against the real API)

| Case | Result | Evidence |
|---|---|---|
| Caesar encrypt / decode | ✅ "The path is open" ⇄ "Ymj ufym nx tujs" | Manual |
| Rail Fence 3 rails | ✅ `WRIVDEAEDSOEE  CR` | Manual (form fill for text) |
| Rail Fence "abc" (submitted with Enter) / "101" | ✅ "Rail Fence rails must be a whole number from 1 to 100"; network log shows **two separate 400s** | Manual + network log |
| Hill `2X2:3,3,2,5` BOX → TUIF → BOXX | ✅ | Manual |
| Hill odd-length ciphertext / singular matrix | ✅ clear 400 messages | Manual |
| Playfair contiguous `DBNVMI` → HELXLO; `DB NV M`; `12 34` | ✅ result; then two specific errors | Manual |
| Polybius grouped decode / invalid "16" / encrypt | ✅ HELLO WORLD; specific error; `23 15 31 31 34 / 52 34 42 31 14` | Manual |
| Vigenère LEMON | ✅ | Manual + Auto |
| Algorithm select | ✅ switching clears result and error; key fields per cipher; Polybius hides the key | Manual |
| Missing text / key | ✅ "Enter some text first." / "Enter a keyword first." 🔧 The **previous result stayed visible** next to the error; it's now cleared | Manual (before/after) + Auto |
| Clear | 🔧 **missing** (the old Sandbox had one); added. Clears text, key, result and error | Manual + Auto |
| Backend stopped | ✅ never stuck: button re-enabled. 🔧 Message was "Request failed (500)"; now plain language. Recovers once the backend is back | Manual (stopped my own backend preview, then restarted it) + Auto |
| Copy | ⚠️ the pane refused clipboard access; the app shows "Copying is not available in this browser." (honest, no fake success). Not verified in a normal browser | Manual |
| Download | ⚠️ not clicked (would trigger a browser download); code review only | none |
| Back to playground / Back to CipherQuest | ✅ | Manual |

**Task 1 protections:** all validation errors above are the backend's own 400 responses (rate limit, length and key rules unchanged). No validation was bypassed.

## 2. Confirmed defects and fixes

Each defect was reproduced in the browser and by a new automated test **before** the fix. The 11 new or updated tests failed on the pre-fix code, and all were re-verified in the browser after the fix.

| # | Defect | Fix (smallest change) | File |
|---|---|---|---|
| 1 | Clicking the current level restarted it (restored attempts, cleared answer, reset hints and timer) | `goToLevel` ignores the current level | `CipherGame.js` |
| 2 | About dialog: Tab moved focus behind the modal | Tab / Shift+Tab wrap within the dialog | `Shell.js` |
| 3 | About dialog: focus lost (to `<body>`) on close | Restore focus to the opener | `Shell.js` |
| 4 | About unreachable on mobile | About icon button in the mobile header | `Shell.js`, `App.js` |
| 5 | Cipher Lab card had no accessible name in Chrome | `aria-label="Open Cipher Lab"`, `type="button"` | `Discover.js` |
| 6 | Mobile search filtered while its field was hidden | Field visible whenever it holds text; closing clears the query; toggle `aria-expanded` reflects actual visibility | `App.js`, `Discover.js` |
| 7 | Searching for the tool ("lab") gave a dead-end empty state | Empty state points to Cipher Lab when the query matches it; heading now "No matching games" | `Discover.js`, `catalog.js` |
| 8 | Lab showed a stale result next to a validation error | Results cleared whenever an error is shown | `CipherLab.js` |
| 9 | Lab had no Clear control | Added Clear | `CipherLab.js` |
| 10 | Technical failure messages ("Request failed (500)", "HTTP 503", raw "Failed to fetch") | Plain-language message; backend validation messages are still shown as-is | `CipherLab.js`, `CipherGame.js` |

## 3. Tests added or changed

- `frontend/src/__tests__/App.test.js`: **+9 regression tests**:
  - About focus trap and focus return
  - About reachable on mobile
  - Lab card accessible name
  - Mobile search never filtering out of sight
  - "lab" search empty state
  - Lab Clear
  - No stale result on validation error
  - Plain-language service error and recovery
  - Plus updated selectors in existing tests (the card's name, the empty-state wording).
- `frontend/src/components/__tests__/CipherGame.test.js`: **+1** (current-level click does not restart); the load-failure test now expects the plain-language message.

## 4. Test, lint and build results (final run)

| Command | Result |
|---|---|
| `cd frontend && npx eslint --max-warnings=0 src` | ✅ clean |
| `cd frontend && CI=true npx react-scripts test --watchAll=false` | ✅ 3 suites, **92/92** (also 3 consecutive passing runs right after the fixes) |
| `cd frontend && CI=true BUILD_PATH=<scratch> npx react-scripts build` | ✅ Compiled successfully, no warnings (JS 58.3 kB gzip) |
| `cd backend && npm run test:all` | ✅ Jest **169/169**, Netlify function **18/18** |

## 5. Nonfunctional or intentionally unavailable controls

- **Concept games** (Orbit Hop, Pocket Grove, Word Loop): intentionally unavailable. Labelled "Concept · Not playable", with no actions.
- **Copy:** works only where the browser grants clipboard access. In the embedded pane it fails with an honest message. Not verified in a normal browser.
- **Download:** not exercised in the browser.

## 6. Remaining accessibility and responsive issues (not fixed; not confirmed interaction defects)

- After a correct answer or Try again, focus falls back to `<body>`: the focused input becomes disabled, or the level reloads. Keyboard users must Tab back to the answer field or Next level. Suggest moving focus to "Next level" or the answer field.
- When the last hint is used, the hint button disables while focused, which also drops focus.
- Esc leaves the game even while the answer field is focused (the design's stated control). It's easy to trigger by accident, and the in-progress answer is lost.
- The desktop sidebar marks "All games" active for the Quick play, Puzzle and Arcade filters; there's no separate nav item for each.
- A dark-theme reload briefly shows the light background before React applies the saved theme.
- Smooth scroll and mobile search focus use `requestAnimationFrame`, so they only run while the page is visible (normal for browsers; it only affected this tool's hidden pane).

## 7. Git status and changed files

No commits, pushes, deploys, resets or reverts. A snapshot of the working tree was taken before the audit (`scratchpad/preserve-audit`).

**Changed in this audit** (verified against the snapshot; everything else is byte-identical):
- `frontend/src/App.js`
- `frontend/src/components/{CipherGame,CipherLab,Discover,Shell}.js`
- `frontend/src/game/catalog.js`
- `frontend/src/__tests__/App.test.js`
- `frontend/src/components/__tests__/CipherGame.test.js`
- New: `ui-interaction-audit-report.md`

**Preserved unchanged:** all Task 1 backend and security files, Task 2 cipher fixes and tests, lockfiles, `levels.js`, `answers.js`, styles and the rest of the Figma UI.

`git status --short`: 34 tracked entries modified or deleted (from earlier tasks plus the files above). The untracked files are the earlier tasks' new files and reports plus this report.

## 8. Preview

| | |
|---|---|
| Frontend | **http://localhost:3000**: CRA dev server, running, HTTP 200 (compiled successfully) |
| Backend | http://localhost:8000: Express API, running, `/health` 200. Restarted twice during the audit, after deliberately stopping it to test the outage handling. |
| Public URL | None. `localhost` is only reachable on this machine, and nothing was deployed. |
