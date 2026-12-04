# LaunchPad Hacks Submission — INK & GRID (V3)

## Project Name
**INK & GRID**

## Elevator Pitch
*INK & GRID* turns Nonogram logic puzzles into a Monument Valley–inspired architectural escape room where finite automata make mathematics visible, solved grids extrude into explorable 3D cities, and players can design, repair, and share their own architectural worlds.

## Live Demo & Source Links
- **Live Playable Demo**: https://bic1210.github.io/nonogram-makefun-submission/
- **Source Code (V3)**: https://github.com/Bic1210/nonogram-makefun-submission/tree/ink-and-grid-v3

## What It Does
- **Logic Lens (Beginner + Advanced DFA & Forward-Backward DP)**: Click any clue to see exact DP-computed arrangement counts, representative valid paths, and an interactive Minimal Finite Automaton (`0* 1^{c0} 0+ ... 0*`) where Forward (`F`) and Backward (`B`) reachable states intersect (`F ∩ B`) to prove every forced cell.
- **Experience in 60 Seconds**: A dedicated interactive Judge Journey guiding reviewers from Title Sanctuary → 2-move Logic Lens deduction → 2D-to-3D City → real Version 4 QR Reveal → Architecture Gallery & Studio.
- **Mystery Room (*The City That Never Was*)**: 3 chapters culminating in a rotatable 3D Isometric City with discoverable beacon towers (`374`) and a real scannable QR Code Nonogram linking to *The Architect's Final Letter* (`archive.html`).
- **The Anatomy of a Solution**: Animated step-by-step replay of both the verified logical deduction trace and the player's own recorded moves.
- **Daily Challenge & Shareable Architectural Postcard**: Deterministic UTC daily puzzle + 720×480 PNG architectural postcard export without spoiling the 2D answer.
- **The Architecture Gallery & Architect's Studio**: Collect every solved puzzle as an extruded 3D structure, or upload/draw images (`5×5`–`25×25`), run Worker uniqueness verification + 1-pixel repair, and share via URL hash or JSON.

## Pre-existing Work & AI Disclosure
- **Pre-existing work**: The core solver engines in `dist/solver/` (`solver-phase1.mjs`, `block-line-solver.mjs`, `dfa-line-solver.mjs`, `validator.mjs`) were previously written by us for a Nonogram solver competition (`Bic1210/nonogram-makefun-submission`, MIT License).
- **Hackathon work (Dec 4–5, 2026)**: The Monument Valley–inspired UI/UX, Logic Lens (DFA SVG + DP counting + F∩B stepper), 60-Second Judge Journey, 3-chapter Mystery Room, 2D-to-3D Isometric Engine, QR encoder, Reasoning Replay, Architectural Postcard PNG generator, Architecture Gallery, and Architect's Studio were designed and built during LaunchPad Hacks with AI coding assistance.

## 60-Second Demo Script
1. **0:00–0:08**: Open Title Sanctuary (`https://bic1210.github.io/nonogram-makefun-submission/`), click **Experience in 60 Seconds**.
2. **0:08–0:20**: Inspect Row 3 in **Logic Lens → Advanced (DFA + DP)**, step through the Minimal DFA (`q0..q5`), and watch `F ∩ B` prove the remaining cells.
3. **0:20–0:35**: Advance to Chapter II's **2D-to-3D Architectural City**, rotate/zoom, and click the glowing beacon towers.
4. **0:35–0:50**: Advance to **QR Reveal** and open `archive.html` (`374`) to unseal the Architect's Final Letter.
5. **0:50–1:00**: Tour **The Architecture Gallery** and **The Architect's Studio** (image/pixel editor + uniqueness repair + Play/Share), plus **Daily Challenge** PNG Postcard.
