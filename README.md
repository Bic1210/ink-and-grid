# INK & GRID — Every Grid Hides a World

**Solve in 2D. Discover in 3D. Uncover the Truth.**

INK & GRID is a Monument Valley–inspired, puzzle-powered architectural escape room built on top of our deterministic Nonogram constraint solver, with zero external runtime dependencies.

## Two Game Modes
1. **Mystery Room — *The City That Never Was*** (3 Chapters):
   - **Chapter I — The Awakening (`5×5`)**: Introduces pure Nonogram logic and unlocks the First Gate.
   - **Chapter II — The Lost City (`10×10`)**: Triggers a continuous **2D-to-3D Orthographic Isometric Transformation** (*Freeze → Tilt → Extrude → Fly Over*). Rotate and zoom the city to inspect three glowing beacon towers and uncover the **Skyline Cipher (`374`)**.
   - **Chapter III — The Hidden Archive (`33×33` Assisted QR Code)**: A real Version 4 QR Code Nonogram with pre-revealed function patterns and 36 uniquely solvable playable cells. Solving it reveals a scannable high-contrast QR Code (4-module quiet zone) linking to **The Architect's Final Letter** ([archive.html](dist/archive.html)).
2. **Free Play (22 Curated Grids)**:
   - `5×5 Starter` (6 puzzles), `10×10 Daily & Archive` (12 puzzles rotating by UTC date), and `15×15 Master` (4 puzzles).

## Signature Features
- **Dynamic Island–Inspired Morphing Capsule**: Houses chapter islands, **Eureka Light** (3-level hint progression: *Discover → Understand → Reveal*), and **Possibility Vision** (click any row or column clue to inspect valid arrangement counts and forced overlap).
- **Zero-Dependency 2D/3D Engine**: Custom Canvas 2D orthographic isometric renderer with top/light/shadow faces and interactive camera rotation/zoom (works without WebGL).
- **Original Web Audio Synthesizer**: Quiet tactile stone/chisel/chord feedback unlocked on user gesture, with mute toggle.
- **Experience Preview (Judge Mode)**: Fast-track from the Title Sanctuary directly to Eureka Light + Possibility Vision, 2D-to-3D City Exploration, or QR Archive Reveal.

## Run Locally
```powershell
python -m http.server 8788 -d dist
```
Open `http://localhost:8788/`.

## Automated Verification
```powershell
node verify.mjs
```
- **25/25 puzzles** (22 Free Play + 3 Story Chapters) solved and validated via `validateSolutionText` (`24/25` unique solution; `master-bicycle` has 2 valid solutions).
- Chapter III QR code verified with `jsQR` to decode to `https://bic1210.github.io/nonogram-makefun-submission/a.html`.

## Attribution
- `dist/solver/` (`solver-phase1.mjs`, `block-line-solver.mjs`, `dfa-line-solver.mjs`, `validator.mjs`, `LICENSE`): Reused from our pre-existing Nonogram solver project (`Bic1210/nonogram-makefun-submission`, MIT License).
- All `INK & GRID` world design, 2D-to-3D isometric city engine (`dist/core/iso-city.mjs`), QR encoder (`dist/core/qr.mjs`), Web Audio synthesizer (`dist/core/audio.mjs`), Possibility Vision & 3-level Eureka Light (`dist/core/logic.mjs`), Story Chapters (`dist/core/story.mjs`), Archive (`dist/archive.html`), and Reddit Devvit Web adapter (`reddit-devvit/`) were built during the hackathon with AI assistance.
