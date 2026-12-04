# LaunchPad Hacks Submission Copy — INK & GRID

## Project Name
**INK & GRID**

## Tagline (<= 60 chars)
Tactile Nonogram game with an explainable logic solver.

## Inspiration
Nonograms turn numeric row/column clues into pixel illustrations, but players often hit a wall when they miss a single deduction—and most puzzle apps only offer blind "reveal a random square" hints. We wanted a calm, print-inspired Nonogram game where the hint system actually teaches the underlying deduction.

## What it does
- **22 Curated Puzzles** across **5×5 Starter** (6), **10×10 Daily & Archive** (12, rotating daily by UTC date), and **15×15 Master** (4).
- **Explainable Logic Hints (`Hint`)**: Computes exact single-line block-overlap deductions in a Web Worker, highlights the relevant row/column and cells, explains the rule (e.g., *"Row 4 (clue 3 2 3) forces 8 filled and 2 empty by block overlap"*), and lets players apply it in one click.
- **Contradiction Detector (`Check`)**: Immediately identifies any row or column whose current marks cannot satisfy its clue.
- **Full Solver Reveal**: Runs a deterministic Phase-1 Nonogram constraint solver (block DP + propagation + probing + DFS) in a Web Worker to solve any board cleanly.
- **Responsive Tactile Controls**: Smooth pointer drag-painting, right-click cross-marking, keyboard navigation (`Arrows`, `Space`, `F/X`, `Z`, `H`), completed-line dimming, pixel-art reveal canvas, and local progress persistence.

## How we built it
- Pure HTML5, CSS3, and ES Module JavaScript with **zero external runtime dependencies** (works offline and in sandboxed webviews).
- Reused our MIT-licensed `BlockLineSolver` and `createPhase1Solver` from our Nonogram solver research project inside a dedicated Web Worker (`dist/worker.js`).
- Built `dist/core/logic.mjs` for clue validation, completed-line detection, and explainable hint generation, plus `dist/core/puzzles.mjs` for the 22-puzzle catalog.

## Pre-existing Work & AI Disclosure
- **Pre-existing work**: The constraint solver modules in `dist/solver/` were previously written by us for a separate Nonogram solver competition (`Bic1210/nonogram-makefun-submission`, MIT License).
- **Hackathon work (Dec 4, 2026)**: The entire `INK & GRID` UI/UX, 22-puzzle catalog, explainable hint engine, drag/keyboard controls, pixel-art completion card, and Web Worker hint protocol were designed and built during the hackathon with AI coding assistance.

## Verification Results (Actual Runs)
- `node verify.mjs`: **22/22 puzzles** solved and verified against `validateSolutionText` (`21/22` unique solutions; `master-bicycle` has 2 valid solutions).
- Live browser verification at `1280×800` (desktop) and `390×844` (mobile): **0 console errors**, **0 failed requests**, **0 horizontal overflow**, verified Hint + Apply + Reveal Solution + Catalog switching.

## Live Demo & Source Links
- **Live Playable Demo**: https://bic1210.github.io/nonogram-makefun-submission/
- **Source Code**: https://github.com/Bic1210/nonogram-makefun-submission/tree/ink-and-grid

## Pre-Submission Checklist (User Action Required before Dec 5, 06:00 UTC+8)
1. Log in to **Devpost** (`https://launchpad-hacks.devpost.com/`), confirm **student eligibility**, paste the text above, attach screenshots + the live demo URL + GitHub repo URL, and click **Submit**.
