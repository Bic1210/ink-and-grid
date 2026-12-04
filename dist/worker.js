import { createPhase1Solver } from './solver/solver-phase1.mjs';
import { buildThreeLevelHint, findLogicalHint, normalizeClue } from './core/logic.mjs';
import { analyzeLineWithAutomata } from './core/logic-lens.mjs';
import { buildLogicalTrace } from './core/replay.mjs';
import { puzzleToSolverInput } from './core/puzzles.mjs';
import { BlockLineSolver } from './solver/block-line-solver.mjs';
import { UNKNOWN, FILLED, EMPTY } from './solver/validator.mjs';

const solve = createPhase1Solver({ maxLineSolves: 100000 });

function countSolutionsUpToTwo(puzzle, maxNodes = 400) {
  const { width, height, rowClues, colClues } = puzzle;
  const maxLen = Math.max(width, height);
  let maxK = 0;
  for (const c of rowClues) if (c.length > maxK) maxK = c.length;
  for (const c of colClues) if (c.length > maxK) maxK = c.length;
  const lineSolver = new BlockLineSolver(maxLen, Math.max(1, maxK));
  const lineBuf = new Int8Array(maxLen);
  const outBuf = new Int8Array(maxLen);

  function propagate(grid) {
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 0; r < height; r++) {
        for (let c = 0; c < width; c++) lineBuf[c] = grid[r * width + c];
        if (!lineSolver.solve(lineBuf, width, normalizeClue(rowClues[r]), outBuf)) return false;
        for (let c = 0; c < width; c++) {
          if (grid[r * width + c] === UNKNOWN && outBuf[c] !== UNKNOWN) {
            grid[r * width + c] = outBuf[c];
            changed = true;
          }
        }
      }
      for (let c = 0; c < width; c++) {
        for (let r = 0; r < height; r++) lineBuf[r] = grid[r * width + c];
        if (!lineSolver.solve(lineBuf, height, normalizeClue(colClues[c]), outBuf)) return false;
        for (let r = 0; r < height; r++) {
          if (grid[r * width + c] === UNKNOWN && outBuf[r] !== UNKNOWN) {
            grid[r * width + c] = outBuf[r];
            changed = true;
          }
        }
      }
    }
    return true;
  }

  let count = 0;
  let nodes = 0;
  function dfs(grid) {
    if (count >= 2 || nodes >= maxNodes) return;
    nodes++;
    if (!propagate(grid)) return;
    let pick = -1;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === UNKNOWN) { pick = i; break; }
    }
    if (pick === -1) { count++; return; }
    const g1 = new Int8Array(grid);
    g1[pick] = FILLED;
    dfs(g1);
    if (count >= 2 || nodes >= maxNodes) return;
    const g2 = new Int8Array(grid);
    g2[pick] = EMPTY;
    dfs(g2);
  }

  dfs(new Int8Array(width * height));
  return { count, truncated: nodes >= maxNodes };
}

function computeCluesFromArt(art) {
  const height = art.length;
  const width = art[0].length;
  const rowClues = [];
  const colClues = [];
  for (let r = 0; r < height; r++) {
    const clue = [];
    let run = 0;
    for (let c = 0; c < width; c++) {
      if (art[r][c] === '#') run++;
      else if (run > 0) { clue.push(run); run = 0; }
    }
    if (run > 0) clue.push(run);
    rowClues.push(clue.length ? clue : [0]);
  }
  for (let c = 0; c < width; c++) {
    const clue = [];
    let run = 0;
    for (let r = 0; r < height; r++) {
      if (art[r][c] === '#') run++;
      else if (run > 0) { clue.push(run); run = 0; }
    }
    if (run > 0) clue.push(run);
    colClues.push(clue.length ? clue : [0]);
  }
  return { width, height, rowClues, colClues };
}

self.onmessage = ({ data }) => {
  const { requestId, type = 'solve', puzzle, grid, line, len, clue, art } = data || {};
  try {
    if (type === 'hint') {
      const board = Int8Array.from(grid || []);
      const hint = findLogicalHint(puzzle, board, solve);
      self.postMessage({ requestId, type: 'hint', hint });
      return;
    }

    if (type === 'eureka') {
      const board = Int8Array.from(grid || []);
      const eureka = buildThreeLevelHint(puzzle, board, solve);
      self.postMessage({ requestId, type: 'eureka', eureka });
      return;
    }

    if (type === 'vision') {
      const vision = analyzeLineWithAutomata(line || [], len || 0, clue || []);
      self.postMessage({ requestId, type: 'vision', vision });
      return;
    }

    if (type === 'trace') {
      const trace = buildLogicalTrace(puzzle);
      self.postMessage({ requestId, type: 'trace', trace });
      return;
    }

    if (type === 'analyze-custom') {
      const base = computeCluesFromArt(art);
      const res = solve(puzzleToSolverInput(base));
      const uniq = countSolutionsUpToTwo(base, 250);
      let repairArt = null;
      if (uniq.count !== 1 && base.width <= 15) {
        // Try single-pixel flip repair
        outer: for (let r = 0; r < base.height; r++) {
          for (let c = 0; c < base.width; c++) {
            const candidate = art.slice();
            const row = candidate[r].split('');
            row[c] = row[c] === '#' ? '.' : '#';
            candidate[r] = row.join('');
            const cClues = computeCluesFromArt(candidate);
            const cUniq = countSolutionsUpToTwo(cClues, 150);
            if (cUniq.count === 1 && !cUniq.truncated) {
              repairArt = candidate;
              break outer;
            }
          }
        }
      }
      self.postMessage({
        requestId,
        type: 'analyze-custom',
        solved: res.solved,
        nodes: res.stats?.nodes ?? 1,
        lineSolves: res.stats?.lineSolves ?? 0,
        unique: uniq.count === 1 && !uniq.truncated,
        solCount: uniq.count,
        truncated: uniq.truncated,
        repairArt,
      });
      return;
    }

    const input = puzzleToSolverInput(puzzle);
    const result = solve(input);
    self.postMessage({
      requestId,
      type: 'solve',
      solved: result.solved,
      grid: result.grid ? Array.from(result.grid) : [],
      stats: result.stats || {},
    });
  } catch (error) {
    self.postMessage({
      requestId,
      type,
      error: error && error.message ? error.message : String(error),
    });
  }
};
