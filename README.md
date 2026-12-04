# INK & GRID — Every Grid Hides a World (V3)

**Solve in 2D. Discover in 3D. Uncover the Truth.**

INK & GRID is a Monument Valley–inspired interactive puzzle world and architectural escape room powered by Finite Automata, Forward-Backward Dynamic Programming, and our deterministic Nonogram constraint solver—with **zero external runtime dependencies**.

**[Play INK & GRID V3](https://ink-and-grid.vercel.app/)**

## Core Features (V3)
1. **Logic Lens — Make Mathematics Visible (`dist/core/logic-lens.mjs`)**:
   - Click any row or column clue to inspect exact DP-computed arrangement counts (`compatible / total / excluded`), forced black/empty/uncertain cells, and representative valid paths.
   - **Beginner Mode**: Natural-language explanation + visual overlap strip.
   - **Advanced Mode (DFA + DP)**: Compiles the clue's Minimal Deterministic Finite Automaton (`compileClueDFA`), renders an interactive state-transition diagram (`0* 1^{c0} 0+ ... 0*`), and lets players step through **Forward (`F`)**, **Backward (`B`)**, and **Feasible Intersection (`F ∩ B`)** states cell by cell.
2. **Experience in 60 Seconds (Judge Journey)**:
   - Interactive 5-stage guided showcase from Title Sanctuary → pre-filled 5×5 Logic Lens deduction → 2D-to-3D Isometric City → real Version 4 QR Reveal & Hidden Archive → Architecture Gallery & Studio. Isolated from normal player progress.
3. **Mystery Room — *The City That Never Was*** (3 Chapters):
   - **Chapter I (`5×5`)**: Onboarding + First Gate.
   - **Chapter II (`10×10`) → 2D-to-3D Isometric City (`dist/core/iso-city.mjs`)**: Continuous *Freeze → Tilt → Extrude → Fly Over* transformation with 360° rotation, zoom, and 3 discoverable beacon towers (`374`).
   - **Chapter III (`33×33` Assisted QR Code, `dist/core/qr.mjs`)**: Real Version 4 QR Code with 4-module quiet zone linking to **The Architect's Final Letter** (`dist/archive.html`).
4. **The Anatomy of a Solution (`dist/core/replay.mjs`)**:
   - Step-by-step animated replay comparing **Verified Logic Path** vs **Your Recorded Actions**, with speed toggle (`1×`/`2×`) and real completion metrics.
5. **Daily Challenge & Architectural Postcards (`dist/core/postcard.mjs`)**:
   - Deterministic UTC daily rotation across `Gentle`, `Curious`, and `Architect` tiers, local streak tracking, and exportable **720×480 PNG Architectural Postcard** (abstract skyline silhouette + embedded QR, zero answer spoiler).
6. **The Architecture Gallery & The Architect's Studio**:
   - **Gallery**: Every solved puzzle unlocks its own extruded isometric architectural artifact; unsolved grids appear as blueprints.
   - **Studio**: Local image-to-Nonogram (grayscale/threshold/size `5×5`..`25×25`), pixel editor, Worker-backed **uniqueness check + 1-pixel repair**, **Play My Puzzle**, **Save to Gallery**, **Export JSON**, and **URL-hash Share Link**.

## Verification
- `node verify.mjs`: **25/25 puzzles** (22 Free Play + 3 Story Chapters) solved and validated (`24/25` unique solution; `master-bicycle` has 2 valid solutions).
- Brute-force equivalence check (`logic-lens.mjs`): 100% match on arrangement counts and forced cells.
- `jsQR` verification: Chapter III QR code decodes to `https://bic1210.github.io/nonogram-makefun-submission/a.html`.
- Live browser E2E (`1440×900` desktop & `390×844` mobile): **0 console errors**, **0 failed requests**, **0 horizontal overflow**.

## Attribution
- `dist/solver/` (`solver-phase1.mjs`, `block-line-solver.mjs`, `dfa-line-solver.mjs`, `validator.mjs`, `LICENSE`): Pre-existing Nonogram solver modules from `Bic1210/nonogram-makefun-submission` (MIT License).
- All V1–V3 world design, Logic Lens DFA/DP visualizer, 60-Second Judge Journey, Reasoning Replay, Architectural Postcards, 2D-to-3D Isometric City, QR Encoder, Web Audio, Architecture Gallery, Architect's Studio, and Reddit Devvit adapter were built during the hackathon with AI assistance.
