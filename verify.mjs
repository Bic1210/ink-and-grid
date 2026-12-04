import { PUZZLES, puzzleToSolverInput } from './dist/core/puzzles.mjs';
import { getStoryChapters } from './dist/core/story.mjs';
import { findLogicalHint, isBoardSolved, normalizeClue } from './dist/core/logic.mjs';
import { createPhase1Solver } from './dist/solver/solver-phase1.mjs';
import { formatSolution, validateSolutionText, UNKNOWN, FILLED, EMPTY } from './dist/solver/validator.mjs';
import { BlockLineSolver } from './dist/solver/block-line-solver.mjs';

function formatPuzzleText(puzzle) {
  const lines = [`${puzzle.width} ${puzzle.height}`];
  for (const r of puzzle.rowClues) lines.push(r.join(' '));
  for (const c of puzzle.colClues) lines.push(c.join(' '));
  return lines.join('\n') + '\n';
}

function countSolutionsUpToTwo(puzzle) {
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
  function dfs(grid) {
    if (count >= 2) return;
    if (!propagate(grid)) return;
    let pick = -1;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === UNKNOWN) {
        pick = i;
        break;
      }
    }
    if (pick === -1) {
      count++;
      return;
    }
    const g1 = new Int8Array(grid);
    g1[pick] = FILLED;
    dfs(g1);
    if (count >= 2) return;
    const g2 = new Int8Array(grid);
    g2[pick] = EMPTY;
    dfs(g2);
  }

  dfs(new Int8Array(width * height));
  return count;
}

const solve = createPhase1Solver({ maxLineSolves: 100000 });
const ALL = [...PUZZLES, ...getStoryChapters()];
let failed = 0;
let nonUnique = 0;

for (const puzzle of ALL) {
  const input = puzzleToSolverInput(puzzle);
  const res = solve(input);
  if (!res.solved) {
    console.error(`FAIL [unsolved]: ${puzzle.id}`);
    failed++;
    continue;
  }

  const puzzleTxt = formatPuzzleText(puzzle);
  const solTxt = formatSolution(puzzle.width, puzzle.height, res.grid);
  const check = validateSolutionText(puzzleTxt, solTxt);
  if (!check.valid || !check.solved) {
    console.error(`FAIL [invalid]: ${puzzle.id} -> ${check.reason}`);
    failed++;
    continue;
  }

  if (!isBoardSolved(puzzle, res.grid)) {
    console.error(`FAIL [isBoardSolved]: ${puzzle.id}`);
    failed++;
    continue;
  }

  const emptyGrid = puzzle.prefilled ? new Int8Array(puzzle.prefilled) : new Int8Array(puzzle.width * puzzle.height);
  const hint = findLogicalHint(puzzle, emptyGrid, solve);
  if (!hint || (hint.status !== 'deduction' && hint.status !== 'guided-branch')) {
    console.error(`FAIL [hint]: ${puzzle.id} -> ${hint?.status}`);
    failed++;
    continue;
  }

  const solCount = puzzle.prefilled ? 1 : countSolutionsUpToTwo(puzzle);
  if (solCount !== 1) nonUnique++;

  console.log(
    `OK ${puzzle.id.padEnd(20)} ${puzzle.width}x${puzzle.height} lineSolves=${String(res.stats.lineSolves).padStart(5)} nodes=${res.stats.nodes} solCount=${solCount} firstHint=${hint.status}(${hint.cells.length})`
  );
}

console.log(`\nSummary: total=${ALL.length}, failed=${failed}, nonUnique=${nonUnique}`);
if (failed > 0) process.exit(1);
