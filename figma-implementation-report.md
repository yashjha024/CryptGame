# Cryptic: Figma Design Implementation Report

**Date:** 2026-10-16
**Design source:** Figma Make file "CryptGame" (`figma.com/make/5ipVOTBLXwNeq1Smjnt7S0/CryptGame`), **Version 3, "Implement approved design changes"**
**Scope:** Frontend only. No commits, pushes or deployments. Backend, security controls, cipher algorithms, level configuration, answer rules and scoring were not changed.

---

## 1. Figma source used

The link is a **Figma Make** file (a coded prototype), not a frame-based design file.

**How it was inspected:**
- The Figma MCP `get_design_context` returned only resource links to the Make source.
- This environment has no tool for reading those MCP resources. `get_screenshot` and `get_metadata` don't support Make files.
- So the design was inspected directly in the browser instead:
  - The Make file's **chat history** was read for intent. It identifies Version 3 as the approved "multi-genre Cryptic playground": light and dark themes, desktop and mobile homepages, search and category filters, a compact featured CipherQuest, Available versus Concept labels, a CipherQuest gameplay screen, a Cipher Lab, and no fictional metrics.
  - The **rendered preview** (`…figmacachedpreview.figma.site`) was viewed at desktop size, and its gameplay screen was opened.
  - The preview's **compiled source** (`src/App.tsx`, `index.css`) was read from inside the preview page. It is the design's own implementation: component structure, copy, icon paths, colour tokens, spacing, typography and breakpoints.

**Screens in the design** (it has no separate frames; these are its screens):

| Screen | Content |
|---|---|
| Discover | Sidebar (Playground: Discover / All games / Experiments; Cipher Lab; About), header with search and theme switch, CipherQuest feature, "Pick your next play" filters, game rail, Cipher Lab card, "More collections" note |
| CipherQuest | Top bar with breadcrumb and Leave game; puzzle stage (badge, title, progress, reference board, intercepted phrase, answer form, hint row); side column (Field notes, Cipher Lab link, Controls) |
| Cipher Lab | Workbench (mode switch, source text, rotation, result) and a method guide |
| Responsive | Rules at ≤1100 px and ≤720 px (mobile header, stacked hero, swipeable game rail) |
| Themes | Light and dark token sets |

**Assets:** the design uses **no raster images or external asset files**.
- All artwork (orbit rings, grid texture, concept illustrations, letter tiles) is CSS.
- The icons are inline SVG paths.
- These were reused exactly: the CSS gradients and shapes in `styles/cryptic.css`, and the SVG paths in `components/Icon.js`.
- The Make project lists six PNG resources, but the rendered app references none of them (no `<img>` or `url()` in the DOM or CSS), so none were needed.
- Fonts follow the design: Manrope and Space Mono, from Google Fonts.

## 2. Pages and components implemented

| Area | Implementation | Connected to real functionality |
|---|---|---|
| Shell (`App.js`, `components/Shell.js`) | Design sidebar, mobile header, brand mark, theme toggle, buttons, About dialog | Light/dark theme saved in the browser; navigation between Discover, CipherQuest and Cipher Lab; Cipher Lab opened from the game returns to the same level |
| Discover (`components/Discover.js`) | Header, search, featured CipherQuest with orbit artwork, filter chips, game rail, Cipher Lab card, honest "More collections" note | Working search and filters; Play now / tile → CipherQuest; Cipher Lab card → Lab; empty-result state |
| Catalogue (`game/catalog.js`) | CipherQuest (Available) plus the design's three **Concept** tiles (Orbit Hop, Pocket Grove, Word Loop), clearly labelled "Concept · Not playable" | Card meta uses real content ("Puzzle · 15 levels") instead of the design's "5–10 min" |
| CipherQuest (`components/CipherGame.js`) | The design's puzzle stage and side column, adapted to the real 15-level campaign | Task 2 logic unchanged (level loading, cipher-aware answer checking, attempts, hints, score, progress). Per-cipher reference board (Caesar and substitution alphabet rows, Polybius 5×5 square, key line for the others). Field notes for each cipher. Levels panel (unlocked levels, total score, reset). Keyboard: Enter / H / Esc |
| Cipher Lab (`components/CipherLab.js`) | The design's workbench and guide | All **nine** ciphers through the existing `/encrypt` and `/decrypt` API (the design only shows Caesar). Encrypt/Decode switch, shift slider for Caesar, key field with a hint for each cipher, result with Copy/Download, API validation errors shown |
| Cipher guides (`game/cipherGuides.js`) | Short plain-language explanations of the nine ciphers | Used by Field notes and the Lab |
| Art (`components/Art.js`), Icons (`components/Icon.js`) | The design's CSS artwork and SVG icon set | n/a |
| Styles (`styles/cryptic.css`) | The design's tokens, components and breakpoints ported with the same class names | n/a |

## 3. Files created, modified and removed

- **Created:**
  - `frontend/src/styles/cryptic.css`
  - `frontend/src/components/{Shell,Icon,Art,Discover,CipherLab}.js`
  - `frontend/src/game/{catalog,cipherGuides}.js`
  - `frontend/src/__tests__/App.test.js`
  - `figma-implementation-report.md`
- **Modified:**
  - `frontend/src/App.js`, `frontend/src/components/CipherGame.js` (presentation only; game logic kept)
  - `frontend/src/index.js`, `frontend/src/index.css`
  - `frontend/public/index.html` (title "Cryptic", description, fonts)
  - `frontend/src/components/__tests__/CipherGame.test.js` (selectors updated to the new UI; same coverage plus keyboard and locked-level tests)
- **Removed** (old UI, fully replaced and no longer imported):
  - `GameLanding.js`, `CipherTool.js`, `CipherForm.js`, `ResultDisplay.js`, `ErrorAlert.js`, `Footer.js`
  - `components/ui/*` (8 files)
  - `App.css`
  - These are recoverable from Git and from the pre-change snapshot. `Footer.js` carried a one-line Task 1 change (an unused import removed), which no longer applies.
- **Unchanged (verified byte-identical to the pre-task snapshot):**
  - All backend files, `backend/lib/cipherApi.js`, `netlify/functions/cipher.mts`, `netlify.toml`
  - Both `package.json` and `package-lock.json` files
  - `game/levels.js`, `game/answers.js`, `campaign.test.js`
- **No dependencies were added.** `framer-motion` is no longer imported but is still declared in `package.json`; it was left there to avoid a lockfile change and can be removed separately.

## 4. Tests and production build

| Command | Result |
|---|---|
| `cd frontend && npx eslint --max-warnings=0 src` | ✅ clean |
| `cd frontend && CI=true npx react-scripts test --watchAll=false` | ✅ 3 suites, **83/83**. Run 4 more times in a row to confirm no flakiness after fixing one timing issue (see below). |
| `cd frontend && CI=true BUILD_PATH=<scratch> npx react-scripts build` | ✅ "Compiled successfully", no warnings. JS 57.95 kB gzip (previously 89.76 kB; Framer Motion no longer bundled), CSS 6.53 kB |
| `cd backend && npm run test:all` | ✅ Jest 169/169, Netlify function 18/18 (unchanged backend) |

**What the tests cover:**
- `App.test.js`: catalogue content, filters, search and empty state, theme toggle and persistence, Play now / Leave game, Cipher Lab against the real API (Caesar, Vigenère decode, Hill error), Lab ↔ game return, About dialog.
- `CipherGame.test.js`: the full 15-level playthrough through the real API handler, the single-attempt failure and retry, hints and their reset when switching level, keyboard controls, locked levels, and the load-error state.

**Issue found and fixed during testing:** a key press immediately after a level loaded could reach a stale keyboard handler, so the first `H` was ignored. The handler now always calls the latest function.

**Live browser checks (verified):**
- **Desktop 1280×800:** homepage, scrolled sections, and dark theme compared against the Make preview.
- **CipherQuest:**
  - Level 1: wrong guess (10 → 9 attempts), then `lipps` accepted (+91), Next level → level 2.
  - Level 3: Polybius square shown.
  - Level 10: long ciphertext wraps with no overflow; the readable plaintext was accepted ("+1304 · Flawless").
- **Cipher Lab:** encrypt gives `Ymj ufym nx tujs`; Back to CipherQuest returns to the cleared level 10; Esc leaves the game.
- **Mobile 375×812:** no horizontal page scroll. The search icon reveals and focuses the search field. On the game screen the answer field and button are full width, Controls and breadcrumb are hidden, and the alphabet rows fit after a spacing tweak. The Lab has no overflow.
- **Tablet 768×1024:** no overflow; 3 tiles; side panels in 2 columns.
- No console errors.

## 5. Figma elements not reproduced exactly (intentional deviations)

1. **Text sizes raised about 2 px.** The design uses 7–10 px for badges, meta and body text, which is too small to read comfortably. Proportions and hierarchy are otherwise kept; each change is marked `Deviation:` in `cryptic.css`.
2. **The single demo puzzle became the real 15-level campaign.** The design's "Signal 04 · The shifted alphabet" demo (with a fixed answer) is replaced by real levels. The badge reads "Level NN", the title is the cipher name, and the progress bar shows cleared levels out of 15. The reference board varies by cipher instead of always showing a Caesar alphabet.
3. **Added for real gameplay** (not in the design): attempts remaining, a level-cleared / out-of-attempts result bar (in place of the old modal), a Levels panel, and a format note under the answer field (from Task 2).
4. **Concept tile status reads "Not playable"** instead of the design's "Preview", so nobody expects a playable preview.
5. **"All games"** opens the catalogue with all games. In the design it applied the Puzzle filter, which looked unintended.
6. **About Cryptic** opens an accessible dialog instead of the design's `window.alert`, and keeps the creator credit from the old footer.
7. **Mobile search:** the design's mobile search icon focuses a hidden field, so it does nothing. Here it reveals the field.
8. **Cipher Lab** runs on a button press, through the API, instead of live as you type: each run is an API call and the API is rate-limited. It also supports all nine ciphers rather than just Caesar.
9. **Mobile alphabet rows** use 3 px letter spacing instead of 5 px so 13 letters fit a 375 px screen.
10. **Not compared side by side:** the design's own mobile and dark screens were only seen through its CSS rules (≤720 px and dark tokens), which were ported as written. No mobile or dark screenshot of the Make preview was captured for comparison.

## 6. Missing functionality for separate tasks

- **Concept games** (Orbit Hop, Pocket Grove, Word Loop) don't exist. They're shown as labelled concepts only, with no play buttons.
- **Score integrity and progress:** progress and scores remain browser-only, and replaying a level still adds to the total score (roadmap Task 4).
- **Resume:** CipherQuest still starts at level 1 on each visit. Unlocked levels can be chosen from the Levels panel.
- **Favicon:** the old `favicon.ico` reference pointed to a missing file and was removed. The design's favicon couldn't be read (Make resource), so no favicon is set yet.
- **Netlify deploy-preview checks from Task 1** are still pending. Google Fonts are compatible with the site's current Content Security Policy, but this hasn't been verified on a deploy.

## 7. Preview

| | |
|---|---|
| Frontend | **http://localhost:3000**: CRA dev server, running, HTTP 200 |
| Backend | http://localhost:8000: Express API, running, `/health` 200 (the frontend proxies `/encrypt` and `/decrypt` to it) |
| Managed by | The desktop app's preview manager (`.claude/launch.json`). Logs are available in the preview pane. |
| Public URL | None. `localhost` is only reachable on this machine, and nothing was deployed. |

The test progress and theme setting written to the preview browser during checks were cleared.
