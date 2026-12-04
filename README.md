# INK & GRID — Every Grid Hides a World

> **Solve in 2D. Discover in 3D. Uncover the Truth.**

A Monument Valley–inspired architectural Nonogram & puzzle escape room powered by **Minimal Finite Automata (DFA)**, **Forward-Backward Dynamic Programming**, and our deterministic Nonogram constraint solver—built with **zero external runtime dependencies**.

- **Live Playable Demo**: https://bic1210.github.io/nonogram-makefun-submission/
- **Judge Fast-Track**: Click **Experience in 60 Seconds** on the Title Sanctuary
- **Full Game Source (V3)**: [`ink-and-grid-v3` branch](https://github.com/Bic1210/nonogram-makefun-submission/tree/ink-and-grid-v3)
- **Original Solver Submission**: [`main.ts`](./main.ts) (preserved untouched on `main`)

---

## Screenshots

### Title Sanctuary & Logic Lens (Minimal DFA + Forward-Backward DP)
| Title Sanctuary | Logic Lens · Minimal DFA & `F ∩ B` DP |
| :---: | :---: |
| ![Title Sanctuary](screenshots/title-sanctuary.png) | ![Logic Lens DFA + DP](screenshots/logic-lens-dfa.png) |

### 2D-to-3D Architectural City & The Architecture Gallery
| 2D-to-3D Isometric City | The Architecture Gallery |
| :---: | :---: |
| ![3D Isometric City](screenshots/3d-city.png) | ![Architecture Gallery](screenshots/architecture-gallery.png) |

### Assisted QR Reveal & Responsive Mobile Experience (`390×844`)
| Assisted QR Code Reveal | Mobile Logic Lens (`390×844`) |
| :---: | :---: |
| ![QR Code Reveal](screenshots/qr-reveal.png) | ![Mobile Logic Lens](screenshots/mobile-logic-lens.png) |

---

## Key Features

1. **Logic Lens — Make Mathematics Visible**
   - Click any row or column clue to inspect exact DP-computed arrangement counts (`compatible / total / excluded`), forced black/empty cells, and representative valid paths.
   - **Beginner Mode**: Plain natural-language deduction + overlap strip.
   - **Advanced Mode (DFA + DP)**: Compiles the clue's Minimal Deterministic Finite Automaton (`0* 1^{c0} 0+ ... 0*`) into an interactive state-transition diagram where **Forward (`F`)** and **Backward (`B`)** reachable states intersect (`F ∩ B`) step by step.
2. **Experience in 60 Seconds (Judge Journey)**
   - Dedicated interactive 5-stage walkthrough isolated from normal player saves: Sanctuary → 2-move Logic Lens deduction → 2D-to-3D City → Version 4 QR Reveal → Architecture Gallery & Studio.
3. **Mystery Room — *The City That Never Was***
   - **Chapter I (`5×5`)**: Unique-solution onboarding & First Gate.
   - **Chapter II (`10×10`) → 2D-to-3D Isometric City**: Smooth *Freeze → Tilt → Extrude → Fly Over* transformation with 360° camera rotation, zoom, and 3 glowing beacon towers hiding the Skyline Cipher (`374`).
   - **Chapter III (`33×33` Assisted QR Code)**: Real Version 4 QR Code with 4-module quiet zone decoding directly to *The Architect's Final Letter*.
4. **The Anatomy of a Solution (Reasoning Replay)**
   - Animated step-by-step replay comparing **Verified Logic Path** vs **Your Recorded Actions**, with speed toggle (`1×`/`2×`) and real completion metrics.
5. **Daily Challenge & Architectural Postcard**
   - Deterministic UTC daily challenge across `Gentle`, `Curious`, and `Architect` tiers, streak tracking, and exportable **720×480 PNG Architectural Postcard** (abstract skyline silhouette + embedded QR without spoiling the 2D answer).
6. **The Architecture Gallery & The Architect's Studio**
   - Every solved puzzle unlocks its own extruded 3D structure in the Gallery; unsolved puzzles appear as blueprints.
   - **Architect's Studio**: Upload local images or draw on the pixel editor (`5×5`–`25×25`), run Worker uniqueness checks + **1-pixel uniqueness repair**, and play, save, export JSON, or share via URL hash.

---

## Run Locally & Verify

```powershell
# Start local static server (required for ES Modules & Web Workers)
python -m http.server 8788 -d dist

# Verify all 25 curated + story puzzles & hint engine
node verify.mjs
```

- `node verify.mjs`: **25/25 puzzles** solved and validated (`24/25` unique solution; `master-bicycle` has 2 valid solutions).
- Chapter III QR code verified with `jsQR` to decode to `https://bic1210.github.io/nonogram-makefun-submission/a.html`.
- Live browser E2E tested at `1440×900` (desktop) and `390×844` (mobile) with **0 console errors**, **0 failed requests**, and **0 horizontal overflow**.

---

## Attribution & Disclosure

- **Pre-existing Solver Core**: The Nonogram solver modules (`solver-phase1.mjs`, `block-line-solver.mjs`, `dfa-line-solver.mjs`, `validator.mjs`, `LICENSE`) originate from our pre-existing Nonogram competition solver (`Bic1210/nonogram-makefun-submission`, MIT License).
- **Hackathon Work (Dec 4–5, 2026)**: The Monument Valley–inspired UI/UX, Logic Lens DFA/DP visualizer, 60-Second Judge Journey, 3-chapter Mystery Room, 2D-to-3D Isometric Renderer, QR Encoder, Reasoning Replay, Architectural Postcard PNG generator, Architecture Gallery, Architect's Studio, and Reddit Devvit Web adapter were built during LaunchPad Hacks with AI coding assistance.
