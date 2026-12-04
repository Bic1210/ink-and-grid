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
