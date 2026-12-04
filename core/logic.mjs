import { BlockLineSolver } from '../solver/block-line-solver.mjs';
import { UNKNOWN, FILLED, EMPTY } from '../solver/validator.mjs';

/**
 * Pure deterministic Nonogram line-logic & validation helpers.
 * Reuses BlockLineSolver from the championship solver engine.
 */

export function normalizeClue(clue) {
  if (!clue || clue.length === 0) return [];
  if (clue.length === 1 && clue[0] === 0) return [];
  return clue;
}

export function extractLineRuns(values) {
  const runs = [];
  let run = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === FILLED) {
      run++;
    } else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  return runs;
}

export function isLineSatisfied(values, rawClue) {
  const target = normalizeClue(rawClue);
  const runs = extractLineRuns(values);
  if (runs.length !== target.length) return false;
  for (let i = 0; i < runs.length; i++) {
    if (runs[i] !== target[i]) return false;
  }
  return true;
}

export function isBoardSolved(puzzle, grid) {
  const { width, height, rowClues, colClues } = puzzle;
  const rowBuf = new Int8Array(width);
  for (let r = 0; r < height; r++) {
    const base = r * width;
    for (let c = 0; c < width; c++) {
      rowBuf[c] = grid[base + c] === FILLED ? FILLED : EMPTY;
    }
    if (!isLineSatisfied(rowBuf, rowClues[r])) return false;
  }
  const colBuf = new Int8Array(height);
  for (let c = 0; c < width; c++) {
    for (let r = 0; r < height; r++) {
      colBuf[r] = grid[r * width + c] === FILLED ? FILLED : EMPTY;
    }
    if (!isLineSatisfied(colBuf, colClues[c])) return false;
  }
  return true;
}

export function getLineCompletionStatus(puzzle, grid) {
  const { width, height, rowClues, colClues } = puzzle;
  const rowsDone = new Array(height).fill(false);
  const colsDone = new Array(width).fill(false);
  const rowBuf = new Int8Array(width);
  const colBuf = new Int8Array(height);

  for (let r = 0; r < height; r++) {
    const base = r * width;
    for (let c = 0; c < width; c++) {
      rowBuf[c] = grid[base + c] === FILLED ? FILLED : EMPTY;
    }
    rowsDone[r] = isLineSatisfied(rowBuf, rowClues[r]);
  }

  for (let c = 0; c < width; c++) {
    for (let r = 0; r < height; r++) {
      colBuf[r] = grid[r * width + c] === FILLED ? FILLED : EMPTY;
    }
    colsDone[c] = isLineSatisfied(colBuf, colClues[c]);
  }

  return { rowsDone, colsDone };
}

/**
 * Explainable Logical Hint Engine:
 * 1) Checks every row & column with BlockLineSolver against current board state.
 * 2) If any line has a contradiction under current marks, reports it clearly.
 * 3) Otherwise returns the best deterministic line deduction (or a clean fallback
 *    guided deduction from a full solver solution when branching is required).
 */
export function findLogicalHint(puzzle, grid, solverFn = null) {
  const { width, height, rowClues, colClues } = puzzle;
  const maxLen = Math.max(width, height);
  let maxK = 0;
  for (const c of rowClues) if (c.length > maxK) maxK = c.length;
  for (const c of colClues) if (c.length > maxK) maxK = c.length;

  const lineSolver = new BlockLineSolver(maxLen, Math.max(1, maxK));
  const lineBuf = new Int8Array(maxLen);
  const outBuf = new Int8Array(maxLen);

  let bestHint = null;
  const contradictions = [];

  // Check rows
  for (let r = 0; r < height; r++) {
    const clue = normalizeClue(rowClues[r]);
    let unknowns = 0;
    for (let c = 0; c < width; c++) {
      const v = grid[r * width + c];
      lineBuf[c] = v;
      if (v === UNKNOWN) unknowns++;
    }
    const ok = lineSolver.solve(lineBuf, width, clue, outBuf);
    if (!ok) {
      contradictions.push({ kind: 'row', index: r, clue });
      continue;
    }
    if (unknowns === 0) continue;

    const cells = [];
    for (let c = 0; c < width; c++) {
      if (lineBuf[c] === UNKNOWN && outBuf[c] !== UNKNOWN) {
        cells.push({ r, c, value: outBuf[c] });
      }
    }
    if (cells.length > 0) {
      const candidate = {
        mode: 'line-logic',
        kind: 'row',
        index: r,
        clue: rowClues[r],
        cells,
        reason: describeLineDeduction('Row', r + 1, rowClues[r], cells),
      };
      if (!bestHint || cells.length > bestHint.cells.length) {
        bestHint = candidate;
      }
    }
  }

  // Check columns
  for (let c = 0; c < width; c++) {
    const clue = normalizeClue(colClues[c]);
    let unknowns = 0;
    for (let r = 0; r < height; r++) {
      const v = grid[r * width + c];
      lineBuf[r] = v;
      if (v === UNKNOWN) unknowns++;
    }
    const ok = lineSolver.solve(lineBuf, height, clue, outBuf);
    if (!ok) {
      contradictions.push({ kind: 'col', index: c, clue });
      continue;
    }
    if (unknowns === 0) continue;

    const cells = [];
    for (let r = 0; r < height; r++) {
      if (lineBuf[r] === UNKNOWN && outBuf[r] !== UNKNOWN) {
        cells.push({ r, c, value: outBuf[r] });
      }
    }
    if (cells.length > 0) {
      const candidate = {
        mode: 'line-logic',
        kind: 'col',
        index: c,
        clue: colClues[c],
        cells,
        reason: describeLineDeduction('Column', c + 1, colClues[c], cells),
      };
      if (!bestHint || cells.length > bestHint.cells.length) {
        bestHint = candidate;
      }
    }
  }

  if (contradictions.length > 0) {
    const first = contradictions[0];
    const label = first.kind === 'row' ? `Row ${first.index + 1}` : `Column ${first.index + 1}`;
    return {
      status: 'contradiction',
      contradictions,
      reason: `${label} cannot satisfy clue [${first.clue.join(' ')}] with its current marks. Undo or clear conflicting cells in ${label}.`,
    };
  }

  if (bestHint) {
    return {
      status: 'deduction',
      ...bestHint,
    };
  }

  // Fallback: if single-line logic has no immediate deduction, use full solver if provided
  if (solverFn) {
    const solvedRes = solverFn({
      width,
      height,
      rows: rowClues.map(normalizeClue),
      cols: colClues.map(normalizeClue),
    });
    if (solvedRes && solvedRes.solved && solvedRes.grid) {
      for (let r = 0; r < height; r++) {
        for (let c = 0; c < width; c++) {
          const idx = r * width + c;
          if (grid[idx] === UNKNOWN) {
            const val = solvedRes.grid[idx];
            return {
              status: 'guided-branch',
              mode: 'search',
              kind: 'cell',
              index: r,
              cells: [{ r, c, value: val }],
              reason: `Single-line overlap is exhausted here; lookahead search proves R${r + 1} C${c + 1} must be ${val === FILLED ? 'filled' : 'marked empty'}.`,
            };
          }
        }
      }
    }
  }

  return {
    status: 'none',
    reason: 'No remaining deductions — check if the board is already complete.',
  };
}

function describeLineDeduction(axisName, oneBasedIndex, clue, cells) {
  const filledCount = cells.filter((x) => x.value === FILLED).length;
  const emptyCount = cells.length - filledCount;
  const clueText = clue.length === 1 && clue[0] === 0 ? '0' : clue.join(' ');
  const parts = [];
  if (filledCount > 0) parts.push(`${filledCount} filled`);
  if (emptyCount > 0) parts.push(`${emptyCount} empty`);
  return `${axisName} ${oneBasedIndex} (clue ${clueText}) forces ${parts.join(' and ')} by block overlap.`;
}

/**
 * Computes Possibility Vision for a single row or column:
 * - Exact forced cells via BlockLineSolver
 * - Bounded valid arrangement count (up to maxCountCap) + representative sample lines
 */
export function computePossibilityVision(lineValues, len, rawClue, maxCountCap = 256, maxSamples = 5) {
  const clue = normalizeClue(rawClue);
  const solver = new BlockLineSolver(len, Math.max(1, clue.length));
  const line = Int8Array.from(lineValues);
  const out = new Int8Array(len);
  const feasible = solver.solve(line, len, clue, out);

  if (!feasible) {
    return {
      feasible: false,
      clue,
      totalCount: 0,
      capped: false,
      samples: [],
      forced: Array.from(line),
    };
  }

  const samples = [];
  let totalCount = 0;
  let capped = false;
  const cur = new Int8Array(len).fill(EMPTY);

  // Compute remaining min lengths for pruning
  const k = clue.length;
  const minSuffix = new Int32Array(k + 1);
  for (let i = k - 1; i >= 0; i--) {
    minSuffix[i] = clue[i] + (i < k - 1 ? 1 + minSuffix[i + 1] : 0);
  }

  function backtrack(blockIdx, pos) {
    if (totalCount >= maxCountCap) {
      capped = true;
      return;
    }
    if (blockIdx === k) {
      for (let i = pos; i < len; i++) {
        if (line[i] === FILLED) return;
      }
      totalCount++;
      if (samples.length < maxSamples) {
        samples.push(Array.from(cur));
      }
      return;
    }

    const bLen = clue[blockIdx];
    const maxStart = len - minSuffix[blockIdx];
    for (let start = pos; start <= maxStart; start++) {
      // Ensure gap before start has no FILLED
      let ok = true;
      for (let g = pos; g < start; g++) {
        if (line[g] === FILLED) { ok = false; break; }
      }
      if (!ok) break; // Earlier FILLED cannot be skipped

      // Ensure block [start, start + bLen) has no EMPTY
      for (let j = start; j < start + bLen; j++) {
        if (line[j] === EMPTY) { ok = false; break; }
      }
      if (!ok) continue;

      // Ensure separator after block is not FILLED
      const after = start + bLen;
      if (after < len && line[after] === FILLED) continue;

      for (let j = start; j < after; j++) cur[j] = FILLED;
      backtrack(blockIdx + 1, Math.min(len, after + 1));
      for (let j = start; j < after; j++) cur[j] = EMPTY;

      if (capped) return;
    }
  }

  backtrack(0, 0);

  return {
    feasible: true,
    clue,
    totalCount,
    capped,
    samples,
    forced: Array.from(out),
  };
}

/**
 * 3-Level Eureka Light Hint Builder:
 *  - Level 1 (discover): Which row/column to inspect
 *  - Level 2 (understand): Mathematical reason without revealing cells
 *  - Level 3 (reveal): Exact forced cells to highlight / apply
 */
export function buildThreeLevelHint(puzzle, grid, solverFn = null) {
  const hint = findLogicalHint(puzzle, grid, solverFn);
  if (!hint || hint.status === 'none') {
    return { status: 'none', discover: 'No remaining deductions.', understand: '', cells: [] };
  }
  if (hint.status === 'contradiction') {
    return {
      status: 'contradiction',
      discover: hint.reason,
      understand: hint.reason,
      cells: [],
    };
  }
  const axis = hint.kind === 'row' ? `Row ${hint.index + 1}` : hint.kind === 'col' ? `Column ${hint.index + 1}` : `Row ${hint.index + 1}`;
  const clueStr = hint.clue ? (hint.clue.length === 1 && hint.clue[0] === 0 ? '0' : hint.clue.join(' ')) : '';
  const discover = hint.status === 'deduction'
    ? `Look closely at ${axis}.`
    : `Single-line overlap is exhausted; examine Row ${hint.cells[0].r + 1}, Column ${hint.cells[0].c + 1}.`;
  const understand = hint.status === 'deduction'
    ? `${axis} has clue [${clueStr}]. Across all valid placements under your current marks, ${hint.cells.length} cell${hint.cells.length === 1 ? '' : 's'} must overlap.`
    : hint.reason;

  return {
    status: hint.status,
    kind: hint.kind,
    index: hint.index,
    clue: hint.clue,
    cells: hint.cells,
    discover,
    understand,
    reveal: hint.reason,
  };
}
