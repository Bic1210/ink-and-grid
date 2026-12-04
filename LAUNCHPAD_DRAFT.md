# LaunchPad Hacks Submission — INK & GRID

## Project Name
**INK & GRID**

## Tagline
Every Grid Hides a World. Solve in 2D. Discover in 3D.

## Live Demo & Source Links
- **Live Playable Demo**: https://bic1210.github.io/nonogram-makefun-submission/
- **Source Code**: https://github.com/Bic1210/nonogram-makefun-submission/tree/ink-and-grid-v2

## Inspiration
Most Nonogram apps are flat spreadsheets with blind "reveal a random square" hints. Inspired by architectural puzzle worlds like *Monument Valley*, we wanted logic itself to feel like architecture—where every solved grid physically rises into a miniature 3D city, hides a skyline cipher, and culminates in a real scannable QR code leading to a secret archive.

## What It Does
- **Mystery Room (*The City That Never Was*)**:
  - **Chapter I — The Awakening (5×5)**: Teaches block-overlap logic and opens the First Gate.
  - **Chapter II — The Lost City (10×10)**: Upon completion, the exact 2D board smoothly tilts and extrudes along the Z-axis into a rotatable, zoomable **3D Isometric City**. Players inspect three glowing beacon towers to discover the **Skyline Cipher (`374`)**.
  - **Chapter III — The Hidden Archive (33×33 Assisted QR Nonogram)**: A real Version 4 QR Code with pre-revealed finder/timing anchors and 36 uniquely solvable playable cells. Completing it fades the grid into a scannable QR Code linking to **The Architect's Final Letter** (`archive.html`), where entering `374` unseals the ending.
- **Eureka Light (3-Level Guidance)** & **Possibility Vision**: Click any row/column clue to see how many valid placements remain and where they overlap; use Eureka Light to progress from *Discover* → *Understand* → *Reveal* without instant spoilers.
- **Free Play (22 Curated Puzzles)**: 5×5 Starter, 10×10 Daily/Archive, and 15×15 Master grids.
- **Experience Preview (Judge Mode)**: Direct fast-track from the Title Sanctuary to test Eureka Light, the 2D-to-3D City, and QR Code Reveal in seconds.

## How We Built It
- Zero external runtime dependencies: pure HTML5, CSS3, ES Module JavaScript, Canvas 2D orthographic isometric projection (`dist/core/iso-city.mjs`), pure-JS GF(256)/Reed-Solomon QR encoder (`dist/core/qr.mjs`), Web Audio synthesizer (`dist/core/audio.mjs`), and a Web Worker (`dist/worker.js`) running our MIT-licensed `BlockLineSolver` and Phase-1 constraint solver.

## Pre-existing Work & AI Disclosure
- **Pre-existing work**: The Nonogram constraint solver modules in `dist/solver/` were previously developed by us for a Nonogram solver competition (`Bic1210/nonogram-makefun-submission`, MIT License).
- **Hackathon work (Dec 4–5, 2026)**: The entire Monument Valley–inspired world UI, 3-chapter Mystery Room narrative, 2D-to-3D isometric city engine, real QR encoder + Assisted QR puzzle, Possibility Vision, 3-level Eureka Light, Web Audio synthesizer, and secret archive page were designed and built during LaunchPad Hacks with AI coding assistance.

## Verified Results (Actual Runs)
- `node verify.mjs`: **25/25 puzzles** (22 Free Play + 3 Story Chapters) solved and validated (`24/25` unique solution; `master-bicycle` has 2 valid solutions).
- `jsQR` verification: Chapter III's generated 33×33 QR code decodes cleanly to `https://bic1210.github.io/nonogram-makefun-submission/a.html`.
- Live browser E2E test (`1440×900` desktop & `390×844` mobile): **0 console errors**, **0 failed requests**, **0 horizontal overflow** across Title Sanctuary, Possibility Vision, 3-level Eureka Light, 2D-to-3D City, QR Reveal, `archive.html` cipher unseal (`374`), and Free Play.

## Judge Walkthrough / Demo Video Script (60s)
1. **0:00–0:10**: Open Title Sanctuary (`INK & GRID — Every Grid Hides a World`), note zero-clutter architectural scene and **Experience Preview** / **Begin Journey**.
2. **0:10–0:25**: Enter Chapter I (`5×5`), click Row 2 clue to show **Possibility Vision**, then step through **Eureka Light** Levels 1–3 and solve to unlock Chapter II.
3. **0:25–0:45**: Solve Chapter II (`10×10`), watch the **2D-to-3D Freeze → Tilt → Extrude** transformation, rotate the 3D city, and click the three glowing beacon towers (`3`, `7`, `4`).
4. **0:45–1:00**: Jump to Chapter III QR Reveal, scan/open the **Hidden Archive**, enter `374` to unseal The Architect's Final Letter.
