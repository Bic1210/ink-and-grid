import { PUZZLES, getDailyPuzzle, getPuzzleById } from './core/puzzles.mjs';
import { getStoryChapters, ARCHIVE_PUBLIC_URL } from './core/story.mjs';
import { getLineCompletionStatus, isBoardSolved } from './core/logic.mjs';
import { IsoCityRenderer, renderMenuSanctuary } from './core/iso-city.mjs';
import { encodeQR } from './core/qr.mjs';
import { audio } from './core/audio.mjs';
import { UNKNOWN, FILLED, EMPTY } from './solver/validator.mjs';

const STORAGE_PREFIX = 'inkgrid:v2:';
const STORY_STATE_KEY = `${STORAGE_PREFIX}story`;

const STORY_CHAPTERS = getStoryChapters();

const state = {
  scene: 'menu', // 'menu' | 'play'
  mode: 'story', // 'story' | 'free'
  isPreview: false,
  puzzle: null,
  grid: new Int8Array(0),
  locked: null,
  undoStack: [],
  tool: 'fill',
  completed: false,
  pointerDown: false,
  strokeValue: UNKNOWN,
  strokeSnapshot: null,
  activeRow: -1,
  activeCol: -1,
  eureka: null,
  eurekaLevel: 1, // 1=discover, 2=understand, 3=reveal
  catalogFilter: 'all',
  storyProgress: {
    unlockedChapter: 1,
    solvedChapters: {},
    discoveredBeacons: [],
  },
  worker: null,
  workerSeq: 0,
  pendingRequests: new Map(),
  menuRaf: 0,
  cityRenderer: null,
  cityRaf: 0,
  cityDrag: false,
  cityLastX: 0,
  cityAnimStart: 0,
  cityAnimating: false,
  prevRowsDone: [],
  prevColsDone: [],
};

const els = {
  body: document.body,
  sceneMenu: document.getElementById('scene-menu'),
  scenePlay: document.getElementById('scene-play'),
  menuCanvas: document.getElementById('menu-canvas'),
  btnBeginJourney: document.getElementById('btn-begin-journey'),
  btnContinueJourney: document.getElementById('btn-continue-journey'),
  btnOpenFreeplay: document.getElementById('btn-open-freeplay'),
  btnOpenPreview: document.getElementById('btn-open-preview'),
  btnMenuSound: document.getElementById('btn-menu-sound'),

  archCapsule: document.getElementById('arch-capsule'),
  btnToMenu: document.getElementById('btn-to-menu'),
  capsuleChapter: document.getElementById('capsule-chapter'),
  capsuleName: document.getElementById('capsule-name'),
  islandNav: document.getElementById('island-nav'),
  btnPlayCatalog: document.getElementById('btn-play-catalog'),
  btnPlaySound: document.getElementById('btn-play-sound'),
  btnPlayHelp: document.getElementById('btn-play-help'),

  capsuleExpand: document.getElementById('capsule-expand'),
  expandEureka: document.getElementById('expand-eureka'),
  eurekaStageLabel: document.getElementById('eureka-stage-label'),
  eurekaCopy: document.getElementById('eureka-copy'),
  btnEurekaNext: document.getElementById('btn-eureka-next'),
  btnEurekaApply: document.getElementById('btn-eureka-apply'),
  btnCloseExpand: document.getElementById('btn-close-expand'),

  expandVision: document.getElementById('expand-vision'),
  visionTitle: document.getElementById('vision-title'),
  visionSummary: document.getElementById('vision-summary'),
  visionStrips: document.getElementById('vision-strips'),
  btnCloseVision: document.getElementById('btn-close-vision'),

  boardStage: document.getElementById('board-stage'),
  stageWhisper: document.getElementById('stage-whisper'),
  nonogramMatrix: document.getElementById('nonogram-matrix'),
  cornerMeta: document.getElementById('corner-meta'),
  colClues: document.getElementById('col-clues'),
  rowClues: document.getElementById('row-clues'),
  gridCells: document.getElementById('grid-cells'),
  toolFill: document.getElementById('tool-fill'),
  toolEmpty: document.getElementById('tool-empty'),
  btnEureka: document.getElementById('btn-eureka'),
  btnUndo: document.getElementById('btn-undo'),
  btnReset: document.getElementById('btn-reset'),
  btnCheck: document.getElementById('btn-check'),
  btnSolve: document.getElementById('btn-solve'),

  awakeningBar: document.getElementById('awakening-bar'),
  awakeningQuote: document.getElementById('awakening-quote'),
  btnAwakeningNext: document.getElementById('btn-awakening-next'),
  btnAwakeningReplay: document.getElementById('btn-awakening-replay'),

  cityStage: document.getElementById('city-stage'),
  cityCanvas: document.getElementById('city-canvas'),
  cityInstruction: document.getElementById('city-instruction'),
  slot1: document.getElementById('slot-1'),
  slot2: document.getElementById('slot-2'),
  slot3: document.getElementById('slot-3'),
  btnCityZoomIn: document.getElementById('btn-city-zoom-in'),
  btnCityZoomOut: document.getElementById('btn-city-zoom-out'),
  btnCityReset: document.getElementById('btn-city-reset'),
  btnCityBack: document.getElementById('btn-city-back'),
  btnCityContinue: document.getElementById('btn-city-continue'),

  qrStage: document.getElementById('qr-stage'),
  qrCanvas: document.getElementById('qr-canvas'),
  btnQrBack: document.getElementById('btn-qr-back'),

  catalogModal: document.getElementById('catalog-modal'),
  btnCloseCatalog: document.getElementById('btn-close-catalog'),
  catalogList: document.getElementById('catalog-list'),
  previewModal: document.getElementById('preview-modal'),
  btnClosePreview: document.getElementById('btn-close-preview'),
  prevEureka: document.getElementById('prev-eureka'),
  prev3d: document.getElementById('prev-3d'),
  prevQr: document.getElementById('prev-qr'),
  helpModal: document.getElementById('help-modal'),
  btnCloseHelp: document.getElementById('btn-close-help'),
};

function initWorker() {
  if (state.worker) return;
  const worker = new Worker('./worker.js?v=4', { type: 'module' });
  worker.onmessage = ({ data }) => {
    const { requestId } = data || {};
    const pending = state.pendingRequests.get(requestId);
    if (!pending) return;
    state.pendingRequests.delete(requestId);
    if (data.error) pending.reject(new Error(data.error));
    else pending.resolve(data);
  };
  worker.onerror = (err) => {
    els.stageWhisper.textContent = `Solver worker error: ${err.message || 'failed'}`;
  };
  state.worker = worker;
}

function callWorker(payload) {
  initWorker();
  const requestId = ++state.workerSeq;
  return new Promise((resolve, reject) => {
    state.pendingRequests.set(requestId, { resolve, reject });
    state.worker.postMessage({ ...payload, requestId });
  });
}

function loadStoryProgress() {
  try {
    const raw = localStorage.getItem(STORY_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.storyProgress = {
        unlockedChapter: parsed.unlockedChapter || 1,
        solvedChapters: parsed.solvedChapters || {},
        discoveredBeacons: Array.isArray(parsed.discoveredBeacons) ? parsed.discoveredBeacons : [],
      };
    }
  } catch {
    // Ignore
  }
  const hasProgress = state.storyProgress.unlockedChapter > 1 || Object.keys(state.storyProgress.solvedChapters).length > 0;
  els.btnContinueJourney.hidden = !hasProgress;
}

function saveStoryProgress() {
  try {
    localStorage.setItem(STORY_STATE_KEY, JSON.stringify(state.storyProgress));
  } catch {
    // Ignore
  }
}

function saveBoardState() {
  if (!state.puzzle || state.isPreview) return;
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}grid:${state.puzzle.id}`,
      JSON.stringify({ grid: Array.from(state.grid), completed: state.completed })
    );
  } catch {
    // Ignore
  }
}

function loadBoardState(puzzle) {
  if (state.isPreview) return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}grid:${puzzle.id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.grid) && parsed.grid.length === puzzle.width * puzzle.height) {
      return parsed;
    }
  } catch {
    // Ignore
  }
  return null;
}

function updateSoundLabels() {
  const label = audio.muted ? 'Sound: Off' : 'Sound: On';
  els.btnMenuSound.textContent = label;
  els.btnPlaySound.textContent = audio.muted ? 'Muted' : 'Sound';
}

function switchScene(sceneName) {
  state.scene = sceneName;
  els.body.dataset.scene = sceneName;
  els.sceneMenu.hidden = sceneName !== 'menu';
  els.scenePlay.hidden = sceneName !== 'play';
  if (sceneName === 'menu') {
    stopCityLoop();
    startMenuLoop();
  } else {
    stopMenuLoop();
  }
}

function startMenuLoop() {
  if (state.menuRaf) return;
  const tick = (now) => {
    if (state.scene !== 'menu') return;
    renderMenuSanctuary(els.menuCanvas, now * 0.001);
    state.menuRaf = requestAnimationFrame(tick);
  };
  state.menuRaf = requestAnimationFrame(tick);
}

function stopMenuLoop() {
  if (state.menuRaf) {
    cancelAnimationFrame(state.menuRaf);
    state.menuRaf = 0;
  }
}

function showPlaySubstage(stage) {
  els.boardStage.hidden = stage !== 'board';
  els.cityStage.hidden = stage !== 'city';
  els.qrStage.hidden = stage !== 'qr';
  if (stage !== 'city') stopCityLoop();
}

function computeCellSize(puzzle) {
  const vw = Math.min(window.innerWidth || 1024, 960);
  const vh = window.innerHeight || 800;
  const maxClueCols = Math.max(...puzzle.rowClues.map((c) => c.length));
  const clueReserve = Math.max(46, maxClueCols * 14 + 18);
  const availW = vw - 56 - clueReserve;
  const availH = vh - 260;
  const raw = Math.floor(Math.min(availW / puzzle.width, availH / puzzle.height));
  const minPx = puzzle.width >= 30 ? 11 : puzzle.width >= 15 ? 18 : 24;
  const maxPx = puzzle.width <= 5 ? 52 : puzzle.width <= 10 ? 36 : puzzle.width <= 15 ? 26 : 16;
  return Math.max(minPx, Math.min(maxPx, raw));
}

function applyCellSize() {
  if (!state.puzzle) return;
  const px = computeCellSize(state.puzzle);
  els.nonogramMatrix.style.setProperty('--cols', String(state.puzzle.width));
  els.nonogramMatrix.style.setProperty('--rows', String(state.puzzle.height));
  els.nonogramMatrix.style.setProperty('--cell', `${px}px`);
}

function closeCapsuleExpand(shouldSync = true) {
  state.eureka = null;
  els.archCapsule.dataset.mode = 'idle';
  els.capsuleExpand.hidden = true;
  els.expandEureka.hidden = true;
  els.expandVision.hidden = true;
  if (shouldSync && state.puzzle && els.rowClues.children.length === state.puzzle.height) {
    syncBoardUI();
  }
}

function updateChapterIslandDots() {
  const dots = els.islandNav.querySelectorAll('.island-dot');
  dots.forEach((dot) => {
    const ch = Number(dot.dataset.ch);
    dot.classList.toggle('is-active', state.mode === 'story' && state.puzzle?.chapter === ch);
    dot.disabled = !state.isPreview && ch > state.storyProgress.unlockedChapter;
  });
}

function loadPuzzle(puzzle, options = {}) {
  state.puzzle = puzzle;
  state.mode = options.mode || 'story';
  state.isPreview = Boolean(options.isPreview);
  state.undoStack = [];
  state.locked = puzzle.locked || null;
  state.activeRow = -1;
  state.activeCol = -1;
  closeCapsuleExpand(false);
  showPlaySubstage('board');

  els.body.dataset.theme = puzzle.paletteKey || (puzzle.width <= 5 ? 'ch1' : puzzle.width <= 10 ? 'ch2' : 'ch3');

  const saved = loadBoardState(puzzle);
  if (saved) {
    state.grid = Int8Array.from(saved.grid);
    state.completed = Boolean(saved.completed);
  } else if (puzzle.prefilled) {
    state.grid = new Int8Array(puzzle.prefilled);
    state.completed = false;
  } else {
    state.grid = new Int8Array(puzzle.width * puzzle.height);
    state.completed = false;
  }

  els.islandNav.hidden = state.mode !== 'story';
  els.btnPlayCatalog.hidden = state.mode !== 'free';
  if (state.mode === 'story') {
    els.capsuleChapter.textContent = state.isPreview ? `Preview · Ch ${puzzle.chapterRoman}` : `Chapter ${puzzle.chapterRoman}`;
    els.capsuleName.textContent = puzzle.chapterName || puzzle.title;
    updateChapterIslandDots();
  } else {
    els.capsuleChapter.textContent = `Free Play · ${puzzle.difficulty}`;
    els.capsuleName.textContent = puzzle.title;
  }

  els.cornerMeta.textContent = `${puzzle.width}×${puzzle.height}`;
  els.stageWhisper.textContent = puzzle.subtitle || '';
  els.awakeningBar.hidden = true;

  applyCellSize();
  renderBoardStructure();
  const initialStatus = getLineCompletionStatus(puzzle, state.grid);
  state.prevRowsDone = initialStatus.rowsDone;
  state.prevColsDone = initialStatus.colsDone;
  syncBoardUI();
  updateCompletionState(false);
}

function renderBoardStructure() {
  const { width, height, rowClues, colClues } = state.puzzle;

  els.colClues.innerHTML = '';
  for (let c = 0; c < width; c++) {
    const colEl = document.createElement('div');
    colEl.className = 'col-clue';
    colEl.dataset.col = String(c);
    colEl.title = `Inspect Column ${c + 1} (Possibility Vision)`;
    for (const n of colClues[c]) {
      const span = document.createElement('span');
      span.textContent = String(n);
      colEl.appendChild(span);
    }
    colEl.addEventListener('click', () => openPossibilityVision('col', c));
    els.colClues.appendChild(colEl);
  }

  els.rowClues.innerHTML = '';
  for (let r = 0; r < height; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'row-clue';
    rowEl.dataset.row = String(r);
    rowEl.title = `Inspect Row ${r + 1} (Possibility Vision)`;
    for (const n of rowClues[r]) {
      const span = document.createElement('span');
      span.textContent = String(n);
      rowEl.appendChild(span);
    }
    rowEl.addEventListener('click', () => openPossibilityVision('row', r));
    els.rowClues.appendChild(rowEl);
  }

  els.gridCells.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cell';
      btn.dataset.index = String(idx);
      btn.dataset.row = String(r);
      btn.dataset.col = String(c);
      btn.setAttribute('role', 'gridcell');
      btn.setAttribute('aria-label', `Row ${r + 1}, Column ${c + 1}`);
      if (state.locked && state.locked[idx]) btn.classList.add('is-locked');
      if ((c + 1) % 5 === 0 && c + 1 < width) btn.classList.add('is-major-right');
      if ((r + 1) % 5 === 0 && r + 1 < height) btn.classList.add('is-major-bottom');
      if (c === width - 1) btn.classList.add('is-last-col');
      if (r === height - 1) btn.classList.add('is-last-row');
      frag.appendChild(btn);
    }
  }
  els.gridCells.appendChild(frag);
}

function syncBoardUI(playLineSound = false) {
  const { width, height } = state.puzzle;
  const cells = els.gridCells.children;
  const hintSet = new Set();
  if (state.eureka && state.eurekaLevel === 3 && Array.isArray(state.eureka.cells)) {
    for (const h of state.eureka.cells) hintSet.add(h.r * width + h.c);
  }

  for (let i = 0; i < cells.length; i++) {
    const v = state.grid[i];
    const cell = cells[i];
    cell.classList.toggle('is-filled', v === FILLED);
    cell.classList.toggle('is-empty', v === EMPTY);
    cell.classList.toggle('is-hint-target', hintSet.has(i));
  }

  const { rowsDone, colsDone } = getLineCompletionStatus(state.puzzle, state.grid);
  let newlyCompleted = false;
  for (let r = 0; r < height; r++) {
    if (rowsDone[r] && !state.prevRowsDone[r]) newlyCompleted = true;
    const el = els.rowClues.children[r];
    if (!el) continue;
    el.classList.toggle('is-done', rowsDone[r]);
    el.classList.toggle('is-active', r === state.activeRow);
    el.classList.toggle('is-hinted', Boolean(state.eureka && state.eureka.kind === 'row' && state.eureka.index === r));
  }
  for (let c = 0; c < width; c++) {
    if (colsDone[c] && !state.prevColsDone[c]) newlyCompleted = true;
    const el = els.colClues.children[c];
    if (!el) continue;
    el.classList.toggle('is-done', colsDone[c]);
    el.classList.toggle('is-active', c === state.activeCol);
    el.classList.toggle('is-hinted', Boolean(state.eureka && state.eureka.kind === 'col' && state.eureka.index === c));
  }
  state.prevRowsDone = rowsDone;
  state.prevColsDone = colsDone;
  if (playLineSound && newlyCompleted) audio.playLineComplete();

  els.btnUndo.disabled = state.undoStack.length === 0;
}

function updateCompletionState(triggerTransition = true) {
  if (!isBoardSolved(state.puzzle, state.grid)) return;
  state.completed = true;
  closeCapsuleExpand();

  if (state.mode === 'story') {
    if (!state.isPreview) {
      state.storyProgress.solvedChapters[state.puzzle.id] = true;
      if (state.puzzle.chapter === 1 && state.storyProgress.unlockedChapter < 2) {
        state.storyProgress.unlockedChapter = 2;
      }
      saveStoryProgress();
      updateChapterIslandDots();
    }

    if (state.puzzle.chapter === 1) {
      if (triggerTransition) audio.playUnlock();
      els.awakeningQuote.textContent = state.puzzle.completionQuote;
      els.btnAwakeningNext.textContent = 'Enter Chapter II: The Lost City →';
      els.btnAwakeningNext.hidden = false;
      els.btnAwakeningReplay.hidden = true;
      els.awakeningBar.hidden = false;
      return;
    }

    if (state.puzzle.chapter === 2) {
      if (triggerTransition) {
        launch2Dto3DCity(state.puzzle, state.grid, true);
      } else {
        els.awakeningQuote.textContent = state.puzzle.completionQuote;
        els.btnAwakeningNext.textContent = 'Enter 3D City →';
        els.btnAwakeningNext.hidden = false;
        els.btnAwakeningReplay.hidden = true;
        els.awakeningBar.hidden = false;
      }
      return;
    }

    if (state.puzzle.chapter === 3) {
      if (triggerTransition) audio.playUnlock();
      launchQrReveal(state.puzzle);
      return;
    }
  } else {
    if (triggerTransition) audio.playUnlock();
    els.awakeningQuote.textContent = `“${state.puzzle.title}” — Complete.`;
    els.btnAwakeningNext.hidden = true;
    els.btnAwakeningReplay.hidden = false;
    els.awakeningBar.hidden = false;
  }
}

/* ===== EUREKA LIGHT (3-LEVEL INTELLIGENT HINT) ===== */
async function triggerEureka() {
  if (state.completed) return;
  els.stageWhisper.textContent = 'Consulting the matrix…';
  try {
    const res = await callWorker({
      type: 'eureka',
      puzzle: state.puzzle,
      grid: Array.from(state.grid),
    });
    const e = res.eureka;
    if (!e || e.status === 'none') {
      els.stageWhisper.textContent = 'No remaining deductions found.';
      return;
    }
    audio.playEureka();
    state.eureka = e;
    state.eurekaLevel = 1;
    renderEurekaExpand();
  } catch (err) {
    els.stageWhisper.textContent = `Eureka error: ${err.message}`;
  }
}

function renderEurekaExpand() {
  const e = state.eureka;
  if (!e) return;
  els.archCapsule.dataset.mode = 'expanded';
  els.capsuleExpand.hidden = false;
  els.expandVision.hidden = true;
  els.expandEureka.hidden = false;

  if (e.status === 'contradiction') {
    els.eurekaStageLabel.textContent = 'Conflict Detected';
    els.eurekaCopy.textContent = e.discover;
    els.btnEurekaNext.hidden = true;
    els.btnEurekaApply.hidden = true;
    syncBoardUI();
    return;
  }

  if (state.eurekaLevel === 1) {
    els.eurekaStageLabel.textContent = 'Eureka Light · Level 1 — Discover';
    els.eurekaCopy.textContent = e.discover;
    els.btnEurekaNext.textContent = 'Explain Logic (Level 2)';
    els.btnEurekaNext.hidden = false;
    els.btnEurekaApply.hidden = true;
  } else if (state.eurekaLevel === 2) {
    els.eurekaStageLabel.textContent = 'Eureka Light · Level 2 — Understand';
    els.eurekaCopy.textContent = e.understand;
    els.btnEurekaNext.textContent = 'Highlight Cells (Level 3)';
    els.btnEurekaNext.hidden = false;
    els.btnEurekaApply.hidden = true;
  } else {
    els.eurekaStageLabel.textContent = 'Eureka Light · Level 3 — Reveal';
    els.eurekaCopy.textContent = e.reveal;
    els.btnEurekaNext.hidden = true;
    els.btnEurekaApply.hidden = false;
  }
  syncBoardUI();
}

function applyEurekaCells() {
  if (!state.eureka || !Array.isArray(state.eureka.cells)) return;
  pushUndo(new Int8Array(state.grid));
  const { width } = state.puzzle;
  for (const item of state.eureka.cells) {
    if (state.locked && state.locked[item.r * width + item.c]) continue;
    state.grid[item.r * width + item.c] = item.value;
  }
  audio.playFill();
  closeCapsuleExpand();
  saveBoardState();
  syncBoardUI(true);
  updateCompletionState(true);
}

/* ===== POSSIBILITY VISION (INTERACTIVE REASONING VISUALIZATION) ===== */
async function openPossibilityVision(kind, index) {
  const { width, height, rowClues, colClues } = state.puzzle;
  const len = kind === 'row' ? width : height;
  const clue = kind === 'row' ? rowClues[index] : colClues[index];
  const line = new Array(len);
  for (let i = 0; i < len; i++) {
    line[i] = kind === 'row' ? state.grid[index * width + i] : state.grid[i * width + index];
  }

  try {
    const res = await callWorker({ type: 'vision', line, len, clue });
    const v = res.vision;
    els.archCapsule.dataset.mode = 'expanded';
    els.capsuleExpand.hidden = false;
    els.expandEureka.hidden = true;
    els.expandVision.hidden = false;

    const label = kind === 'row' ? `Row ${index + 1}` : `Column ${index + 1}`;
    const clueText = clue.length === 1 && clue[0] === 0 ? '0' : clue.join(' ');
    els.visionTitle.textContent = `Possibility Vision · ${label} [${clueText}]`;

    if (!v.feasible) {
      els.visionSummary.textContent = 'No valid placements exist under the current marks in this line.';
      els.visionStrips.innerHTML = '';
      return;
    }

    const countLabel = v.capped ? '256+' : String(v.totalCount);
    els.visionSummary.textContent = `${countLabel} valid arrangement${v.totalCount === 1 ? '' : 's'} remain. Overlap reveals guaranteed stone & empty cells.`;
    els.visionStrips.innerHTML = '';

    // Forced overlap strip
    const makeStrip = (tag, arr, showForcedEmpty = false) => {
      const row = document.createElement('div');
      row.className = 'vision-row';
      const t = document.createElement('span');
      t.className = 'vision-tag';
      t.textContent = tag;
      row.appendChild(t);
      for (let i = 0; i < arr.length; i++) {
        const box = document.createElement('span');
        box.className = 'vision-cell';
        if (arr[i] === FILLED) box.classList.add('is-filled');
        else if (showForcedEmpty && arr[i] === EMPTY) box.classList.add('is-forced-empty');
        row.appendChild(box);
      }
      els.visionStrips.appendChild(row);
    };

    makeStrip('Overlap', v.forced, true);
    v.samples.slice(0, 3).forEach((s, idx) => makeStrip(`Var ${idx + 1}`, s, false));
  } catch (err) {
    els.stageWhisper.textContent = `Vision error: ${err.message}`;
  }
}

/* ===== 2D-TO-3D ARCHITECTURAL CITY TRANSFORMATION ===== */
function launch2Dto3DCity(puzzle, grid, animateFrom2D = true) {
  showPlaySubstage('city');
  audio.playCityRise();

  if (!state.cityRenderer) {
    state.cityRenderer = new IsoCityRenderer(els.cityCanvas);
  }
  state.cityRenderer.setCityData(puzzle, grid, puzzle.beacons || []);
  state.cityRenderer.discoveredBeacons = new Set(state.storyProgress.discoveredBeacons);
  updateCipherSlotsUI();

  if (animateFrom2D) {
    state.cityRenderer.tilt = 0;
    state.cityRenderer.extrude = 0;
    state.cityRenderer.yaw = 0;
    state.cityRenderer.zoom = 1;
    state.cityAnimating = true;
    state.cityAnimStart = performance.now();
  } else {
    state.cityRenderer.tilt = 1;
    state.cityRenderer.extrude = 1;
    state.cityRenderer.yaw = Math.PI * 0.25;
    state.cityRenderer.zoom = 1;
    state.cityAnimating = false;
  }

  startCityLoop();
}

function startCityLoop() {
  stopCityLoop();
  const loop = (now) => {
    if (els.cityStage.hidden || !state.cityRenderer) return;
    if (state.cityAnimating) {
      const elapsed = (now - state.cityAnimStart) / 1000;
      // Stage A Freeze (0..0.4s) -> Stage B Tilt (0.4..1.8s) -> Stage C Extrude (1.5..3.3s)
      const tiltT = Math.max(0, Math.min(1, (elapsed - 0.35) / 1.4));
      const extrudeT = Math.max(0, Math.min(1, (elapsed - 1.4) / 1.8));
      const easeOut = (t) => 1 - Math.pow(1 - t, 3);
      state.cityRenderer.tilt = easeOut(tiltT);
      state.cityRenderer.extrude = easeOut(extrudeT);
      state.cityRenderer.yaw = (Math.PI * 0.25) * easeOut(tiltT);
      if (elapsed > 3.4) state.cityAnimating = false;
    }
    state.cityRenderer.render(now * 0.001);
    state.cityRaf = requestAnimationFrame(loop);
  };
  state.cityRaf = requestAnimationFrame(loop);
}

function stopCityLoop() {
  if (state.cityRaf) {
    cancelAnimationFrame(state.cityRaf);
    state.cityRaf = 0;
  }
}

function updateCipherSlotsUI() {
  const beacons = STORY_CHAPTERS[1].beacons || [];
  const foundSet = new Set(state.storyProgress.discoveredBeacons);
  const slots = [els.slot1, els.slot2, els.slot3];
  let foundCount = 0;
  beacons.forEach((b, i) => {
    const isFound = foundSet.has(b.id) || state.isPreview;
    if (foundSet.has(b.id)) foundCount++;
    slots[i].textContent = foundSet.has(b.id) ? String(b.elevation) : '·';
    slots[i].classList.toggle('is-found', foundSet.has(b.id));
  });

  if (foundCount >= 3) {
    els.cityInstruction.textContent = 'Skyline Cipher discovered: 3 · 7 · 4. The Hidden Archive awaits.';
    els.btnCityContinue.hidden = false;
    if (state.storyProgress.unlockedChapter < 3 && !state.isPreview) {
      state.storyProgress.unlockedChapter = 3;
      saveStoryProgress();
      updateChapterIslandDots();
    }
  } else {
    els.cityInstruction.textContent = `Drag to rotate the city. Click the glowing beacon towers (${foundCount}/3 discovered).`;
    els.btnCityContinue.hidden = !state.isPreview;
  }
}

/* ===== QR CODE ARCHIVE REVEAL ===== */
function launchQrReveal(puzzle) {
  showPlaySubstage('qr');
  const qr = encodeQR(puzzle.qrUrl || ARCHIVE_PUBLIC_URL);
  const scale = 6;
  const qz = qr.quietZone;
  const total = (qr.size + qz * 2) * scale;
  els.qrCanvas.width = total;
  els.qrCanvas.height = total;
  const ctx = els.qrCanvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, total, total);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c] === 1) {
        ctx.fillRect((c + qz) * scale, (r + qz) * scale, scale, scale);
      }
    }
  }
}

function pushUndo(snapshot) {
  state.undoStack.push(snapshot);
  if (state.undoStack.length > 80) state.undoStack.shift();
}

function setTool(tool) {
  state.tool = tool;
  els.toolFill.classList.toggle('is-active', tool === 'fill');
  els.toolEmpty.classList.toggle('is-active', tool === 'empty');
}

function renderCatalog() {
  const list = PUZZLES.filter((p) => state.catalogFilter === 'all' || p.category === state.catalogFilter);
  els.catalogList.innerHTML = '';
  for (const p of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-item';
    btn.innerHTML = `
      <div class="catalog-item-top">
        <span>${p.width}×${p.height} · ${p.difficulty}</span>
        <span>${p.category}</span>
      </div>
      <div class="catalog-item-title">${p.title}</div>
    `;
    btn.addEventListener('click', () => {
      els.catalogModal.hidden = true;
      switchScene('play');
      loadPuzzle(p, { mode: 'free' });
    });
    els.catalogList.appendChild(btn);
  }
}

function bindEvents() {
  // Menu navigation
  els.btnBeginJourney.addEventListener('click', () => {
    audio.ensureContext();
    switchScene('play');
    loadPuzzle(STORY_CHAPTERS[0], { mode: 'story' });
  });

  els.btnContinueJourney.addEventListener('click', () => {
    audio.ensureContext();
    const chIdx = Math.min(2, Math.max(0, (state.storyProgress.unlockedChapter || 1) - 1));
    switchScene('play');
    loadPuzzle(STORY_CHAPTERS[chIdx], { mode: 'story' });
  });

  els.btnOpenFreeplay.addEventListener('click', () => {
    audio.ensureContext();
    renderCatalog();
    els.catalogModal.hidden = false;
  });

  els.btnOpenPreview.addEventListener('click', () => {
    audio.ensureContext();
    els.previewModal.hidden = false;
  });

  els.btnMenuSound.addEventListener('click', () => {
    audio.toggleMute();
    updateSoundLabels();
  });

  els.btnPlaySound.addEventListener('click', () => {
    audio.toggleMute();
    updateSoundLabels();
  });

  els.btnToMenu.addEventListener('click', () => switchScene('menu'));
  els.btnPlayCatalog.addEventListener('click', () => {
    renderCatalog();
    els.catalogModal.hidden = false;
  });

  // Chapter Islands
  els.islandNav.querySelectorAll('.island-dot').forEach((dot) => {
    dot.addEventListener('click', () => {
      const ch = Number(dot.dataset.ch);
      if (STORY_CHAPTERS[ch - 1]) {
        loadPuzzle(STORY_CHAPTERS[ch - 1], { mode: 'story', isPreview: state.isPreview });
      }
    });
  });

  // Experience Preview actions
  els.prevEureka.addEventListener('click', () => {
    els.previewModal.hidden = true;
    switchScene('play');
    loadPuzzle(STORY_CHAPTERS[1], { mode: 'story', isPreview: true });
    triggerEureka();
  });

  els.prev3d.addEventListener('click', () => {
    els.previewModal.hidden = true;
    switchScene('play');
    const ch2 = STORY_CHAPTERS[1];
    loadPuzzle(ch2, { mode: 'story', isPreview: true });
    const solvedGrid = new Int8Array(ch2.width * ch2.height);
    for (let r = 0; r < ch2.height; r++) {
      for (let c = 0; c < ch2.width; c++) {
        solvedGrid[r * ch2.width + c] = ch2.art[r][c] === '#' ? FILLED : EMPTY;
      }
    }
    state.grid = solvedGrid;
    state.completed = true;
    launch2Dto3DCity(ch2, solvedGrid, true);
  });

  els.prevQr.addEventListener('click', () => {
    els.previewModal.hidden = true;
    switchScene('play');
    const ch3 = STORY_CHAPTERS[2];
    loadPuzzle(ch3, { mode: 'story', isPreview: true });
    launchQrReveal(ch3);
  });

  // Board tools
  els.toolFill.addEventListener('click', () => setTool('fill'));
  els.toolEmpty.addEventListener('click', () => setTool('empty'));
  els.btnEureka.addEventListener('click', triggerEureka);
  els.btnCloseExpand.addEventListener('click', closeCapsuleExpand);
  els.btnCloseVision.addEventListener('click', closeCapsuleExpand);

  els.btnEurekaNext.addEventListener('click', () => {
    if (state.eurekaLevel < 3) {
      state.eurekaLevel++;
      renderEurekaExpand();
    }
  });
  els.btnEurekaApply.addEventListener('click', applyEurekaCells);

  els.btnUndo.addEventListener('click', () => {
    const prev = state.undoStack.pop();
    if (!prev) return;
    state.grid = prev;
    state.completed = false;
    els.awakeningBar.hidden = true;
    closeCapsuleExpand();
    saveBoardState();
    syncBoardUI();
  });

  els.btnReset.addEventListener('click', () => {
    pushUndo(new Int8Array(state.grid));
    if (state.puzzle.prefilled) state.grid = new Int8Array(state.puzzle.prefilled);
    else state.grid.fill(UNKNOWN);
    state.completed = false;
    els.awakeningBar.hidden = true;
    closeCapsuleExpand();
    saveBoardState();
    syncBoardUI();
  });

  els.btnCheck.addEventListener('click', async () => {
    const res = await callWorker({ type: 'hint', puzzle: state.puzzle, grid: Array.from(state.grid) });
    if (res.hint?.status === 'contradiction') {
      els.stageWhisper.textContent = res.hint.reason;
    } else {
      els.stageWhisper.textContent = 'No contradictions detected in your current marks.';
    }
  });

  els.btnSolve.addEventListener('click', async () => {
    els.stageWhisper.textContent = 'Solving with Phase-1 constraint solver…';
    const res = await callWorker({ type: 'solve', puzzle: state.puzzle });
    if (res.solved && Array.isArray(res.grid)) {
      pushUndo(new Int8Array(state.grid));
      state.grid = Int8Array.from(res.grid);
      els.stageWhisper.textContent = `Solved (${res.stats?.lineSolves ?? '?'} line solves).`;
      saveBoardState();
      syncBoardUI(true);
      updateCompletionState(true);
    }
  });

  els.btnAwakeningNext.addEventListener('click', () => {
    if (state.puzzle.chapter === 1) loadPuzzle(STORY_CHAPTERS[1], { mode: 'story', isPreview: state.isPreview });
    else if (state.puzzle.chapter === 2) launch2Dto3DCity(state.puzzle, state.grid, true);
  });

  els.btnAwakeningReplay.addEventListener('click', () => {
    const idx = PUZZLES.findIndex((p) => p.id === state.puzzle.id);
    const next = PUZZLES[(idx + 1) % PUZZLES.length];
    loadPuzzle(next, { mode: 'free' });
  });

  // Grid pointer interactions
  els.gridCells.addEventListener('contextmenu', (e) => e.preventDefault());
  els.gridCells.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell || state.completed) return;
    const idx = Number(cell.dataset.index);
    if (state.locked && state.locked[idx]) return;
    e.preventDefault();
    const desired = e.button === 2 ? EMPTY : state.tool === 'fill' ? FILLED : EMPTY;
    state.pointerDown = true;
    state.strokeSnapshot = new Int8Array(state.grid);
    state.strokeValue = state.grid[idx] === desired ? UNKNOWN : desired;
    state.grid[idx] = state.strokeValue;
    if (state.strokeValue === FILLED) audio.playFill();
    else if (state.strokeValue === EMPTY) audio.playCross();
    state.activeRow = Number(cell.dataset.row);
    state.activeCol = Number(cell.dataset.col);
    syncBoardUI(true);
  });

  els.gridCells.addEventListener('pointermove', (e) => {
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const cell = target?.closest?.('.cell');
    if (!cell) return;
    const r = Number(cell.dataset.row);
    const c = Number(cell.dataset.col);
    if (r !== state.activeRow || c !== state.activeCol) {
      state.activeRow = r;
      state.activeCol = c;
      if (!state.pointerDown) syncBoardUI();
    }
    if (!state.pointerDown || state.completed) return;
    const idx = Number(cell.dataset.index);
    if (state.locked && state.locked[idx]) return;
    if (state.grid[idx] !== state.strokeValue) {
      state.grid[idx] = state.strokeValue;
      syncBoardUI(true);
    }
  });

  window.addEventListener('pointerup', () => {
    if (!state.pointerDown) return;
    state.pointerDown = false;
    if (state.strokeSnapshot) {
      pushUndo(state.strokeSnapshot);
      state.strokeSnapshot = null;
      saveBoardState();
      syncBoardUI();
      updateCompletionState(true);
    }
  });

  // 3D City Canvas Interactions
  els.cityCanvas.addEventListener('pointerdown', (e) => {
    state.cityDrag = true;
    state.cityLastX = e.clientX;
    state.cityMoved = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!els.cityStage.hidden && state.cityRenderer) {
      if (state.cityDrag) {
        const dx = e.clientX - state.cityLastX;
        if (Math.abs(dx) > 2) state.cityMoved = true;
        state.cityRenderer.yaw += dx * 0.01;
        state.cityLastX = e.clientX;
      } else {
        const hit = state.cityRenderer.hitTestBeacon(e.clientX, e.clientY);
        state.cityRenderer.hoveredBeaconId = hit ? hit.id : null;
        els.cityCanvas.style.cursor = hit ? 'pointer' : 'grab';
      }
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (state.cityDrag && !state.cityMoved && state.cityRenderer && !els.cityStage.hidden) {
      const hit = state.cityRenderer.hitTestBeacon(e.clientX, e.clientY);
      if (hit) {
        audio.playEureka();
        if (!state.storyProgress.discoveredBeacons.includes(hit.id)) {
          state.storyProgress.discoveredBeacons.push(hit.id);
          saveStoryProgress();
        }
        state.cityRenderer.discoveredBeacons.add(hit.id);
        updateCipherSlotsUI();
      }
    }
    state.cityDrag = false;
  });

  els.btnCityZoomIn.addEventListener('click', () => {
    if (state.cityRenderer) state.cityRenderer.zoom = Math.min(1.8, state.cityRenderer.zoom + 0.18);
  });
  els.btnCityZoomOut.addEventListener('click', () => {
    if (state.cityRenderer) state.cityRenderer.zoom = Math.max(0.65, state.cityRenderer.zoom - 0.18);
  });
  els.btnCityReset.addEventListener('click', () => {
    if (state.cityRenderer) {
      state.cityRenderer.yaw = Math.PI * 0.25;
      state.cityRenderer.zoom = 1;
    }
  });
  els.btnCityBack.addEventListener('click', () => showPlaySubstage('board'));
  els.btnCityContinue.addEventListener('click', () => {
    loadPuzzle(STORY_CHAPTERS[2], { mode: 'story', isPreview: state.isPreview });
  });
  els.btnQrBack.addEventListener('click', () => showPlaySubstage('board'));

  // Modals
  els.btnCloseCatalog.addEventListener('click', () => (els.catalogModal.hidden = true));
  els.btnClosePreview.addEventListener('click', () => (els.previewModal.hidden = true));
  els.btnPlayHelp.addEventListener('click', () => (els.helpModal.hidden = false));
  els.btnCloseHelp.addEventListener('click', () => (els.helpModal.hidden = true));

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.catalogFilter = btn.dataset.filter || 'all';
      renderCatalog();
    });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      els.catalogModal.hidden = true;
      els.previewModal.hidden = true;
      els.helpModal.hidden = true;
      closeCapsuleExpand();
    }
    if (state.scene !== 'play' || !els.cityStage.hidden || !els.qrStage.hidden) return;
    if (e.key === 'f' || e.key === 'F') setTool('fill');
    else if (e.key === 'x' || e.key === 'X') setTool('empty');
    else if (e.key === 'z' || e.key === 'Z') els.btnUndo.click();
    else if (e.key === 'h' || e.key === 'H') triggerEureka();
  });

  window.addEventListener('resize', applyCellSize);
}

function boot() {
  loadStoryProgress();
  updateSoundLabels();
  bindEvents();

  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'free') {
    switchScene('play');
    const daily = getDailyPuzzle();
    loadPuzzle(daily.puzzle, { mode: 'free' });
  } else if (params.get('puzzle') && getPuzzleById(params.get('puzzle'))) {
    switchScene('play');
    loadPuzzle(getPuzzleById(params.get('puzzle')), { mode: 'free' });
  } else {
    switchScene('menu');
  }
}

boot();
