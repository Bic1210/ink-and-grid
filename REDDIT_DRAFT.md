# Reddit's Game of the Day Hackathon — INK & GRID

**Deadline**: Dec 9, 2026 at 10:00 UTC+8 (Dec 8, 18:00 PT)
**Event Page**: https://redditgameofday2026.devpost.com/rules

## What Is Built (`reddit-devvit/`)
- **`reddit-devvit/devvit.json`**: Configured as a Devvit Web Interactive Post (`inline: true`, `height: "tall"`) with moderator menu action (`Create INK & GRID Daily Post`) and `onAppInstall` trigger.
- **`reddit-devvit/dist/client/`**: Synced from the shared `../dist/` bundle (22 curated puzzles, explainable `BlockLineSolver` hints in a Web Worker, drag-paint & keyboard controls, responsive mobile/desktop layout).
- **`reddit-devvit/src/server/index.mjs`**: Devvit Web server (`@devvit/web/server`) providing:
  - `GET /api/init`: Returns Reddit username (`reddit.getCurrentUsername()`), daily solve count, and top fast times from Devvit Redis.
  - `POST /api/complete`: Records completion count and fastest non-solver solve time per Redditor in Redis sorted sets.
  - `POST /internal/on-app-install` and `POST /internal/menu/post-create`: Submits an Interactive Post via `reddit.submitCustomPost`.
- **Graceful Dual-Target Client**: `dist/app.js` only calls `/api/init` and `/api/complete` when hosted on `.devvit.net` (or `?devvit=1`), keeping the standalone GitHub Pages build 100% static with zero 404 console errors.

## Remaining User Actions (Requires Reddit Auth)
1. Install dependencies & build inside `reddit-devvit/`:
   ```powershell
   cd reddit-devvit
   npm install
   npm run build
   ```
2. Log in to Reddit Developer CLI (browser OAuth required):
   ```powershell
   npx devvit login
   ```
3. Playtest in a public test subreddit (<200 members or with `devvit-dev-bot`) and verify on Reddit desktop & mobile:
   ```powershell
   npx devvit playtest <your-test-subreddit>
   ```
4. Upload app (`npx devvit upload`), verify app listing at `https://developers.reddit.com/apps/ink-and-grid-nonogram`, and submit on Devpost (`https://redditgameofday2026.devpost.com/`) before **Dec 9, 10:00 UTC+8**.

## Pre-existing Work & Attribution
- Solver modules in `dist/solver/` were developed prior to the hackathon for `Bic1210/nonogram-makefun-submission` (MIT license).
- The `INK & GRID` UI, 22-puzzle catalog, explainable hint engine, and `reddit-devvit/` Devvit Web adapter + Redis daily leaderboard backend were built on Dec 4, 2026 with AI assistance.
