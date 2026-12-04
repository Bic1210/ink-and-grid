import { PUZZLES, getDailyPuzzle, getPuzzleById } from './core/puzzles.mjs';
import { getLineCompletionStatus, isBoardSolved } from './core/logic.mjs';
import { UNKNOWN, FILLED, EMPTY } from './solver/validator.mjs';

const STORAGE_PREFIX = 'inkgrid:v1:';
const STATS_KEY = `${STORAGE_PREFIX}stats`;

const state = {
  puzzle: null,
  dailyDateKey: '',
  grid: new Int8Array(0),
  undoStack: [],
  tool: 'fill', // 'fill' | 'empty'
  elapsedSec: 0,
  hintsUsed: 0,
  solvedBySolver: false,
  completed: false,
  timerId: null,
  pointerDown: false,
  strokeValue: UNKNOWN,
  strokeSnapshot: null,
  activeRow: -1,
  activeCol: -1,
  focusedIndex: 0,
  activeHint: null,
  catalogFilter: 'all',
  worker: null,
  workerSeq: 0,
  pendingRequests: new Map(),
};

const els = {
  editionLabel: document.getElementById('edition-label'),
  solvedCountText: document.getElementById('solved-count-text'),
  puzzleBadge: document.getElementById('puzzle-badge'),
  puzzleName: document.getElementById('puzzle-name'),
  timerDisplay: document.getElementById('timer-display'),
  progressDisplay: document.getElementById('progress-display'),
  matrix: document.getElementById('nonogram-matrix'),
  cornerSize: document.getElementById('corner-size'),
  colClues: document.getElementById('col-clues'),
  rowClues: document.getElementById('row-clues'),
  gridCells: document.getElementById('grid-cells'),
  hintBanner: document.getElementById('hint-banner'),
  hintTag: document.getElementById('hint-tag'),
  hintText: document.getElementById('hint-text'),
  btnApplyHint: document.getElementById('btn-apply-hint'),
  btnDismissHint: document.getElementById('btn-dismiss-hint'),
  toolFill: document.getElementById('tool-fill'),
  toolEmpty: document.getElementById('tool-empty'),
  btnUndo: document.getElementById('btn-undo'),
  btnReset: document.getElementById('btn-reset'),
  btnHint: document.getElementById('btn-hint'),
  btnCheck: document.getElementById('btn-check'),
  btnSolve: document.getElementById('btn-solve'),
  solverStatus: document.getElementById('solver-status'),
  completionCard: document.getElementById('completion-card'),
  completionBadge: document.getElementById('completion-badge'),
  completionTitle: document.getElementById('completion-title'),
  completionSummary: document.getElementById('completion-summary'),
  revealCanvas: document.getElementById('reveal-canvas'),
  btnNextPuzzle: document.getElementById('btn-next-puzzle'),
  btnShare: document.getElementById('btn-share'),
  btnCatalog: document.getElementById('btn-catalog'),
  catalogModal: document.getElementById('catalog-modal'),
  btnCloseCatalog: document.getElementById('btn-close-catalog'),
  catalogList: document.getElementById('catalog-list'),
  btnHelp: document.getElementById('btn-help'),
  helpModal: document.getElementById('help-modal'),
  btnCloseHelp: document.getElementById('btn-close-help'),
};

function initWorker() {
  if (state.worker) return;
  const worker = new Worker('./worker.js?v=2', { type: 'module' });
  worker.onmessage = ({ data }) => {
    const { requestId } = data || {};
    const pending = state.pendingRequests.get(requestId);
    if (!pending) return;
    state.pendingRequests.delete(requestId);
    if (data.error) pending.reject(new Error(data.error));
    else pending.resolve(data);
  };
  worker.onerror = (err) => {
    els.solverStatus.textContent = `Worker error: ${err.message || 'failed'}`;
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

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? JSON.parse(raw) : { solvedIds: {} };
  } catch {
    return { solvedIds: {} };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

function updateSolvedPill() {
  const stats = loadStats();
  const count = Object.keys(stats.solvedIds || {}).length;
  els.solvedCountText.textContent = `${count} / ${PUZZLES.length} solved`;
}

function puzzleStorageKey(puzzleId) {
  return `${STORAGE_PREFIX}puzzle:${puzzleId}`;
}

function savePuzzleProgress() {
  if (!state.puzzle) return;
  try {
    const payload = {
      grid: Array.from(state.grid),
      elapsedSec: state.elapsedSec,
      hintsUsed: state.hintsUsed,
      completed: state.completed,
      solvedBySolver: state.solvedBySolver,
    };
    localStorage.setItem(puzzleStorageKey(state.puzzle.id), JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function loadPuzzleProgress(puzzle) {
  try {
    const raw = localStorage.getItem(puzzleStorageKey(puzzle.id));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.grid) || parsed.grid.length !== puzzle.width * puzzle.height) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function computeCellSize(puzzle) {
  const vw = Math.min(window.innerWidth || 1024, 1120);
  const isMobile = vw <= 860;
  const maxClueCols = Math.max(...puzzle.rowClues.map((c) => c.length));
  const clueReserve = Math.max(54, maxClueCols * (isMobile ? 14 : 18) + 22);
  const availWidth = isMobile ? vw - 44 - clueReserve : Math.min(620, vw - 390) - clueReserve;
  const raw = Math.floor(availWidth / puzzle.width);
  const minSize = puzzle.width >= 15 ? 18 : 22;
  const maxSize = puzzle.width <= 5 ? 52 : puzzle.width <= 10 ? 36 : 28;
  return Math.max(minSize, Math.min(maxSize, raw));
}

function applyResponsiveCellSize() {
  if (!state.puzzle) return;
  const cellPx = computeCellSize(state.puzzle);
  els.matrix.style.setProperty('--cols', String(state.puzzle.width));
  els.matrix.style.setProperty('--rows', String(state.puzzle.height));
  els.matrix.style.setProperty('--cell', `${cellPx}px`);
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function startTimer() {
  stopTimer();
  state.timerId = setInterval(() => {
    if (!state.completed) {
      state.elapsedSec++;
      els.timerDisplay.textContent = formatTime(state.elapsedSec);
      if (state.elapsedSec % 5 === 0) savePuzzleProgress();
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function loadPuzzle(puzzle, isDaily = false) {
  state.puzzle = puzzle;
  state.undoStack = [];
  state.activeHint = null;
  state.activeRow = -1;
  state.activeCol = -1;
  state.focusedIndex = 0;

  const saved = loadPuzzleProgress(puzzle);
  if (saved) {
    state.grid = Int8Array.from(saved.grid);
    state.elapsedSec = saved.elapsedSec || 0;
    state.hintsUsed = saved.hintsUsed || 0;
    state.completed = Boolean(saved.completed);
    state.solvedBySolver = Boolean(saved.solvedBySolver);
  } else {
    state.grid = new Int8Array(puzzle.width * puzzle.height);
    state.elapsedSec = 0;
    state.hintsUsed = 0;
    state.completed = false;
    state.solvedBySolver = false;
  }

  els.puzzleName.textContent = puzzle.title;
  const catLabel = isDaily ? `Daily · ${state.dailyDateKey}` : puzzle.category;
  els.puzzleBadge.textContent = `${puzzle.width}×${puzzle.height} · ${catLabel}`;
  els.cornerSize.textContent = `${puzzle.width}×${puzzle.height}`;
  els.timerDisplay.textContent = formatTime(state.elapsedSec);
  els.solverStatus.textContent = puzzle.subtitle || '';
  hideHintBanner();
  applyResponsiveCellSize();
  renderBoardStructure();
  syncBoardUI();
  updateCompletionUI();
  startTimer();
}

function renderBoardStructure() {
  const { width, height, rowClues, colClues } = state.puzzle;

  els.colClues.innerHTML = '';
  for (let c = 0; c < width; c++) {
    const colEl = document.createElement('div');
    colEl.className = 'col-clue';
    colEl.dataset.col = String(c);
    for (const n of colClues[c]) {
      const span = document.createElement('span');
      span.textContent = String(n);
      colEl.appendChild(span);
    }
    els.colClues.appendChild(colEl);
  }

  els.rowClues.innerHTML = '';
  for (let r = 0; r < height; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'row-clue';
    rowEl.dataset.row = String(r);
    for (const n of rowClues[r]) {
      const span = document.createElement('span');
      span.textContent = String(n);
      rowEl.appendChild(span);
    }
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
      if ((c + 1) % 5 === 0 && c + 1 < width) btn.classList.add('is-major-right');
      if ((r + 1) % 5 === 0 && r + 1 < height) btn.classList.add('is-major-bottom');
      if (c === width - 1) btn.classList.add('is-last-col');
      if (r === height - 1) btn.classList.add('is-last-row');
      frag.appendChild(btn);
    }
  }
  els.gridCells.appendChild(frag);
}

function syncBoardUI() {
  const { width, height } = state.puzzle;
  const cells = els.gridCells.children;
  const hintSet = new Set();
  if (state.activeHint && Array.isArray(state.activeHint.cells)) {
    for (const h of state.activeHint.cells) {
      hintSet.add(h.r * width + h.c);
    }
  }

  let markedCount = 0;
  for (let i = 0; i < cells.length; i++) {
    const v = state.grid[i];
    if (v !== UNKNOWN) markedCount++;
    const cell = cells[i];
    cell.classList.toggle('is-filled', v === FILLED);
    cell.classList.toggle('is-empty', v === EMPTY);
    cell.classList.toggle('is-hint-target', hintSet.has(i));
  }

  const { rowsDone, colsDone } = getLineCompletionStatus(state.puzzle, state.grid);
  for (let r = 0; r < height; r++) {
    const el = els.rowClues.children[r];
    el.classList.toggle('is-done', rowsDone[r]);
    el.classList.toggle('is-active', r === state.activeRow);
    el.classList.toggle(
      'is-hinted',
      Boolean(state.activeHint && state.activeHint.kind === 'row' && state.activeHint.index === r)
    );
  }
  for (let c = 0; c < width; c++) {
    const el = els.colClues.children[c];
    el.classList.toggle('is-done', colsDone[c]);
    el.classList.toggle('is-active', c === state.activeCol);
    el.classList.toggle(
      'is-hinted',
      Boolean(state.activeHint && state.activeHint.kind === 'col' && state.activeHint.index === c)
    );
  }

  const pct = Math.round((markedCount / state.grid.length) * 100);
  els.progressDisplay.textContent = `${pct}%`;
  els.btnUndo.disabled = state.undoStack.length === 0;
}

function checkAndHandleCompletion() {
  if (!state.completed && isBoardSolved(state.puzzle, state.grid)) {
    state.completed = true;
    const stats = loadStats();
    stats.solvedIds = stats.solvedIds || {};
    const prev = stats.solvedIds[state.puzzle.id];
    stats.solvedIds[state.puzzle.id] = {
      bestSec: prev ? Math.min(prev.bestSec, state.elapsedSec) : state.elapsedSec,
      solvedBySolver: state.solvedBySolver,
    };
    saveStats(stats);
    updateSolvedPill();
    savePuzzleProgress();
    updateCompletionUI();
    reportDevvitCompletion();
  }
}

function isDevvitHost() {
  return (
    window.location.hostname.endsWith('.devvit.net') ||
    window.location.search.includes('devvit=1')
  );
}

async function fetchDevvitInit() {
  if (!isDevvitHost()) return;
  try {
    const res = await fetch(`/api/init?date=${encodeURIComponent(state.dailyDateKey)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.ok && typeof data.totalSolves === 'number') {
      els.editionLabel.textContent = `Daily Print · ${state.dailyDateKey} · ${data.totalSolves} Reddit solves`;
    }
  } catch {
    // Ignore outside Devvit runtime
  }
}

async function reportDevvitCompletion() {
  if (!isDevvitHost() || !state.puzzle) return;
  try {
    const res = await fetch('/api/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateKey: state.dailyDateKey,
        puzzleId: state.puzzle.id,
        elapsedSec: state.elapsedSec,
        solvedBySolver: state.solvedBySolver,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.ok && typeof data.totalSolves === 'number') {
      els.editionLabel.textContent = `Daily Print · ${state.dailyDateKey} · ${data.totalSolves} Reddit solves`;
    }
  } catch {
    // Ignore outside Devvit runtime
  }
}

function updateCompletionUI() {
  if (!state.completed) {
    els.completionCard.hidden = true;
    return;
  }
  els.completionCard.hidden = false;
  els.completionBadge.textContent = state.solvedBySolver ? 'Solver Reveal' : 'Solved';
  els.completionTitle.textContent = state.puzzle.title;
  els.completionSummary.textContent = state.solvedBySolver
    ? `Solved by Phase-1 Block Solver in ${formatTime(state.elapsedSec)}.`
    : `Completed in ${formatTime(state.elapsedSec)} with ${state.hintsUsed} hint${state.hintsUsed === 1 ? '' : 's'}.`;

  drawRevealArt();
}

function drawRevealArt() {
  const { width, height, accent } = state.puzzle;
  const canvas = els.revealCanvas;
  const size = 60;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fbf8f2';
  ctx.fillRect(0, 0, size, size);
  const scale = Math.floor(size / Math.max(width, height));
  const ox = Math.floor((size - width * scale) / 2);
  const oy = Math.floor((size - height * scale) / 2);
  ctx.fillStyle = accent || '#17191c';
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (state.grid[r * width + c] === FILLED) {
        ctx.fillRect(ox + c * scale, oy + r * scale, scale, scale);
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

function showHintBanner(tag, text, canApply) {
  els.hintTag.textContent = tag;
  els.hintText.textContent = text;
  els.btnApplyHint.hidden = !canApply;
  els.hintBanner.hidden = false;
}

function hideHintBanner() {
  state.activeHint = null;
  els.hintBanner.hidden = true;
}

async function handleHint(checkOnly = false) {
  if (state.completed) return;
  els.solverStatus.textContent = checkOnly ? 'Checking board…' : 'Computing logical deduction…';
  try {
    const res = await callWorker({
      type: 'hint',
      puzzle: state.puzzle,
      grid: Array.from(state.grid),
    });
    const hint = res.hint;
    if (!hint) return;

    if (hint.status === 'contradiction') {
      state.activeHint = null;
      showHintBanner('Contradiction', hint.reason, false);
      els.solverStatus.textContent = 'Conflict found in current marks.';
      syncBoardUI();
      return;
    }

    if (checkOnly) {
      hideHintBanner();
      els.solverStatus.textContent = 'No line contradictions detected so far.';
      syncBoardUI();
      return;
    }

    if (hint.status === 'deduction' || hint.status === 'guided-branch') {
      state.hintsUsed++;
      state.activeHint = hint;
      showHintBanner(
        hint.status === 'deduction' ? 'Line Deduction' : 'Lookahead Step',
        hint.reason,
        true
      );
      els.solverStatus.textContent = `Highlighted ${hint.cells.length} deduced cell${hint.cells.length === 1 ? '' : 's'}.`;
      savePuzzleProgress();
      syncBoardUI();
    } else {
      els.solverStatus.textContent = hint.reason || 'No hint available.';
    }
  } catch (err) {
    els.solverStatus.textContent = `Hint error: ${err.message}`;
  }
}

function applyActiveHint() {
  if (!state.activeHint || !Array.isArray(state.activeHint.cells)) return;
  pushUndo(new Int8Array(state.grid));
  const { width } = state.puzzle;
  for (const item of state.activeHint.cells) {
    state.grid[item.r * width + item.c] = item.value;
  }
  hideHintBanner();
  savePuzzleProgress();
  syncBoardUI();
  checkAndHandleCompletion();
}

async function handleSolve() {
  els.solverStatus.textContent = 'Running Phase-1 solver in Web Worker…';
  els.btnSolve.disabled = true;
  try {
    const res = await callWorker({
      type: 'solve',
      puzzle: state.puzzle,
    });
    if (res.solved && Array.isArray(res.grid)) {
      pushUndo(new Int8Array(state.grid));
      state.grid = Int8Array.from(res.grid);
      state.solvedBySolver = true;
      hideHintBanner();
      const stats = res.stats || {};
      els.solverStatus.textContent = `Solved (${stats.lineSolves ?? '?'} line solves, ${stats.nodes ?? '?'} nodes).`;
      savePuzzleProgress();
      syncBoardUI();
      checkAndHandleCompletion();
    } else {
      els.solverStatus.textContent = 'Solver could not find a solution within budget.';
    }
  } catch (err) {
    els.solverStatus.textContent = `Solver error: ${err.message}`;
  } finally {
    els.btnSolve.disabled = false;
  }
}

function renderCatalog() {
  const stats = loadStats();
  const solvedIds = stats.solvedIds || {};
  const list = PUZZLES.filter(
    (p) => state.catalogFilter === 'all' || p.category === state.catalogFilter
  );
  els.catalogList.innerHTML = '';
  for (const p of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-item';
    if (state.puzzle && p.id === state.puzzle.id) btn.classList.add('is-current');
    const done = solvedIds[p.id];
    btn.innerHTML = `
      <div class="catalog-item-top">
        <span>${p.width}×${p.height} · ${p.difficulty}</span>
        <span>${done ? `✓ ${formatTime(done.bestSec)}` : p.category}</span>
      </div>
      <div class="catalog-item-title">${p.title}</div>
      <div class="catalog-item-sub">${p.subtitle}</div>
    `;
    btn.addEventListener('click', () => {
      const daily = getDailyPuzzle();
      loadPuzzle(p, p.id === daily.puzzle.id);
      els.catalogModal.hidden = true;
    });
    els.catalogList.appendChild(btn);
  }
}

function bindEvents() {
  els.toolFill.addEventListener('click', () => setTool('fill'));
  els.toolEmpty.addEventListener('click', () => setTool('empty'));

  els.btnUndo.addEventListener('click', () => {
    const prev = state.undoStack.pop();
    if (!prev) return;
    state.grid = prev;
    state.completed = false;
    hideHintBanner();
    savePuzzleProgress();
    syncBoardUI();
    updateCompletionUI();
  });

  els.btnReset.addEventListener('click', () => {
    pushUndo(new Int8Array(state.grid));
    state.grid.fill(UNKNOWN);
    state.completed = false;
    state.solvedBySolver = false;
    hideHintBanner();
    els.solverStatus.textContent = 'Board cleared.';
    savePuzzleProgress();
    syncBoardUI();
    updateCompletionUI();
  });

  els.btnHint.addEventListener('click', () => handleHint(false));
  els.btnCheck.addEventListener('click', () => handleHint(true));
  els.btnApplyHint.addEventListener('click', applyActiveHint);
  els.btnDismissHint.addEventListener('click', () => {
    hideHintBanner();
    syncBoardUI();
  });
  els.btnSolve.addEventListener('click', handleSolve);

  els.btnNextPuzzle.addEventListener('click', () => {
    const idx = PUZZLES.findIndex((p) => p.id === state.puzzle.id);
    const next = PUZZLES[(idx + 1) % PUZZLES.length];
    const daily = getDailyPuzzle();
    loadPuzzle(next, next.id === daily.puzzle.id);
  });

  els.btnShare.addEventListener('click', async () => {
    const { width, height, title } = state.puzzle;
    const rows = [];
    for (let r = 0; r < height; r++) {
      let line = '';
      for (let c = 0; c < width; c++) {
        line += state.grid[r * width + c] === FILLED ? '■' : '·';
      }
      rows.push(line);
    }
    const text = `INK & GRID — ${title} (${width}×${height}) in ${formatTime(state.elapsedSec)}\n${rows.join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      els.solverStatus.textContent = 'Copied puzzle result to clipboard.';
    } catch {
      els.solverStatus.textContent = 'Clipboard unavailable in this browser context.';
    }
  });

  // Pointer drag painting on grid
  els.gridCells.addEventListener('contextmenu', (e) => e.preventDefault());

  els.gridCells.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell || state.completed) return;
    e.preventDefault();
    const idx = Number(cell.dataset.index);
    const desired = e.button === 2 ? EMPTY : state.tool === 'fill' ? FILLED : EMPTY;
    state.pointerDown = true;
    state.strokeSnapshot = new Int8Array(state.grid);
    state.strokeValue = state.grid[idx] === desired ? UNKNOWN : desired;
    state.grid[idx] = state.strokeValue;
    state.activeRow = Number(cell.dataset.row);
    state.activeCol = Number(cell.dataset.col);
    state.focusedIndex = idx;
    hideHintBanner();
    syncBoardUI();
  });

  els.gridCells.addEventListener('pointermove', (e) => {
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const cell = target && target.closest ? target.closest('.cell') : null;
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
    if (state.grid[idx] !== state.strokeValue) {
      state.grid[idx] = state.strokeValue;
      syncBoardUI();
    }
  });

  window.addEventListener('pointerup', () => {
    if (!state.pointerDown) return;
    state.pointerDown = false;
    if (state.strokeSnapshot) {
      let changed = false;
      for (let i = 0; i < state.grid.length; i++) {
        if (state.grid[i] !== state.strokeSnapshot[i]) {
          changed = true;
          break;
        }
      }
      if (changed) {
        pushUndo(state.strokeSnapshot);
        savePuzzleProgress();
        syncBoardUI();
        checkAndHandleCompletion();
      }
      state.strokeSnapshot = null;
    }
  });

  els.gridCells.addEventListener('pointerleave', () => {
    if (!state.pointerDown) {
      state.activeRow = -1;
      state.activeCol = -1;
      syncBoardUI();
    }
  });

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (!els.catalogModal.hidden || !els.helpModal.hidden) {
      if (e.key === 'Escape') {
        els.catalogModal.hidden = true;
        els.helpModal.hidden = true;
      }
      return;
    }
    if (e.key === 'f' || e.key === 'F') setTool('fill');
    else if (e.key === 'x' || e.key === 'X') setTool('empty');
    else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
      if (document.activeElement?.tagName !== 'INPUT') els.btnUndo.click();
    } else if (e.key === 'h' || e.key === 'H') {
      handleHint(false);
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(e.key)) {
      const focused = document.activeElement;
      if (!focused || !focused.classList.contains('cell')) return;
      const { width, height } = state.puzzle;
      let r = Number(focused.dataset.row);
      let c = Number(focused.dataset.col);
      if (e.key === 'ArrowUp') r = (r - 1 + height) % height;
      else if (e.key === 'ArrowDown') r = (r + 1) % height;
      else if (e.key === 'ArrowLeft') c = (c - 1 + width) % width;
      else if (e.key === 'ArrowRight') c = (c + 1) % width;
      else if ((e.key === ' ' || e.key === 'Enter') && !state.completed) {
        e.preventDefault();
        const idx = r * width + c;
        const desired = state.tool === 'fill' ? FILLED : EMPTY;
        pushUndo(new Int8Array(state.grid));
        state.grid[idx] = state.grid[idx] === desired ? UNKNOWN : desired;
        hideHintBanner();
        savePuzzleProgress();
        syncBoardUI();
        checkAndHandleCompletion();
        return;
      }
      e.preventDefault();
      const nextIdx = r * width + c;
      state.activeRow = r;
      state.activeCol = c;
      els.gridCells.children[nextIdx]?.focus();
      syncBoardUI();
    }
  });

  // Modals
  els.btnCatalog.addEventListener('click', () => {
    renderCatalog();
    els.catalogModal.hidden = false;
  });
  els.btnCloseCatalog.addEventListener('click', () => {
    els.catalogModal.hidden = true;
  });
  els.catalogModal.addEventListener('click', (e) => {
    if (e.target === els.catalogModal) els.catalogModal.hidden = true;
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.catalogFilter = btn.dataset.filter || 'all';
      renderCatalog();
    });
  });

  els.btnHelp.addEventListener('click', () => {
    els.helpModal.hidden = false;
  });
  els.btnCloseHelp.addEventListener('click', () => {
    els.helpModal.hidden = true;
  });
  els.helpModal.addEventListener('click', (e) => {
    if (e.target === els.helpModal) els.helpModal.hidden = true;
  });

  window.addEventListener('resize', applyResponsiveCellSize);
}

function boot() {
  const daily = getDailyPuzzle();
  state.dailyDateKey = daily.dateKey;
  els.editionLabel.textContent = `Daily Print · ${daily.dateKey} UTC`;
  updateSolvedPill();
  bindEvents();
  const params = new URLSearchParams(window.location.search);
  const requested = params.get('puzzle') ? getPuzzleById(params.get('puzzle')) : null;
  loadPuzzle(requested || daily.puzzle, !requested || requested.id === daily.puzzle.id);
  fetchDevvitInit();
}

boot();
