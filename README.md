# INK & GRID — Tactile Nonogram Studio

**INK & GRID** is an editorial-print Nonogram puzzle game backed by a deterministic constraint solver and an explainable line-logic hint engine, built with zero external runtime dependencies.

## Features

- **22 Curated Puzzles** across three editions:
  - **5×5 Starter** (6 puzzles)
  - **10×10 Daily & Archive** (12 puzzles, deterministic UTC daily rotation)
  - **15×15 Master** (4 puzzles)
- **Explainable Logic Hints & Contradiction Check**: Powered by our `BlockLineSolver` running inside a Web Worker. Highlights the exact row/column and explains *why* cells are forced (or flags conflicting marks) with one-click Apply.
- **Full Solver Reveal**: Runs the Phase-1 constraint solver (`BlockLineSolver` + propagation + probing + DFS) in a Web Worker without blocking the UI.
- **Tactile Print UI & Controls**:
  - Drag-to-paint & drag-to-erase (`PointerEvents` + `touch-action: none`)
  - Right-click to toggle Cross (`×`)
  - Full keyboard navigation (Arrow keys, `Space`/`Enter`, `F`/`X`, `Z`, `H`)
  - Automatic completed-line dimming, crosshair row/column highlight, 5×5 major grid dividers, and local progress/best-time persistence (`localStorage`).

## Run Locally

Start any static HTTP server (required for ES Modules and Web Workers):

```powershell
python -m http.server 8787 -d dist
```

Then open `http://localhost:8787/`.

## Verification

Run the automated catalog, solver, uniqueness, and hint verification script:

```powershell
node verify.mjs
```

Verified on December 4, 2026: **22/22 puzzles** solved and passed `validateSolutionText` (`21/22` unique solution, `master-bicycle` has 2 valid solutions), and every puzzle produces an immediate logical first-step hint.

## Attribution & Work History

- The solver modules in `dist/solver/` (`solver-phase1.mjs`, `block-line-solver.mjs`, `dfa-line-solver.mjs`, `validator.mjs`, `LICENSE`) are reused from our existing Nonogram solver project (`Bic1210/nonogram-makefun-submission`, MIT license).
- The `INK & GRID` web interface, 22-puzzle catalog (`dist/core/puzzles.mjs`), explainable hint & completion engine (`dist/core/logic.mjs`), and dual-mode Web Worker (`dist/worker.js`) were built on December 4, 2026 with AI assistance.
- Online multiplayer and global server leaderboards are not included in this standalone static build (all progress is stored locally in the browser).
