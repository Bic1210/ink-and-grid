import { BlockLineSolver } from '../solver/block-line-solver.mjs';
import { UNKNOWN, FILLED, EMPTY } from '../solver/validator.mjs';
import { normalizeClue } from './logic.mjs';

/**
 * Generates a verified deterministic line-by-line deduction trace from the initial board.
 * Strictly separated from player-recorded actions.
 */
export function buildLogicalTrace(puzzle) {
  const { width, height, rowClues, colClues } = puzzle;
  const grid = puzzle.prefilled ? new Int8Array(puzzle.prefilled) : new Int8Array(width * height);
  const maxLen = Math.max(width, height);
  let maxK = 0;
  for (const c of rowClues) if (c.length > maxK) maxK = c.length;
  for (const c of colClues) if (c.length > maxK) maxK = c.length;

  const solver = new BlockLineSolver(maxLen, Math.max(1, maxK));
  const line = new Int8Array(maxLen);
  const out = new Int8Array(maxLen);
  const steps = [];

  let changed = true;
  let guard = 0;
  while (changed && guard++ < 200) {
    changed = false;
    for (let r = 0; r < height; r++) {
      const clue = normalizeClue(rowClues[r]);
      for (let c = 0; c < width; c++) line[c] = grid[r * width + c];
      if (!solver.solve(line, width, clue, out)) break;
      const cells = [];
      for (let c = 0; c < width; c++) {
        if (grid[r * width + c] === UNKNOWN && out[c] !== UNKNOWN) {
          grid[r * width + c] = out[c];
          cells.push({ r, c, value: out[c] });
          changed = true;
        }
      }
      if (cells.length > 0) {
        steps.push({
          source: 'logic',
          kind: 'row',
          index: r,
          clue: rowClues[r],
          cells,
          label: `Row ${r + 1} [${rowClues[r].join(' ')}] forced ${cells.length} cell${cells.length === 1 ? '' : 's'}`,
        });
      }
    }

    for (let c = 0; c < width; c++) {
      const clue = normalizeClue(colClues[c]);
      for (let r = 0; r < height; r++) line[r] = grid[r * width + c];
      if (!solver.solve(line, height, clue, out)) break;
      const cells = [];
      for (let r = 0; r < height; r++) {
        if (grid[r * width + c] === UNKNOWN && out[r] !== UNKNOWN) {
          grid[r * width + c] = out[r];
          cells.push({ r, c, value: out[r] });
          changed = true;
        }
      }
      if (cells.length > 0) {
        steps.push({
          source: 'logic',
          kind: 'col',
          index: c,
          clue: colClues[c],
          cells,
          label: `Col ${c + 1} [${colClues[c].join(' ')}] forced ${cells.length} cell${cells.length === 1 ? '' : 's'}`,
        });
      }
    }
  }

  let unresolved = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] === UNKNOWN) unresolved++;

  return {
    steps,
    pureLineSolved: unresolved === 0,
    unresolvedAfterLineProp: unresolved,
  };
}

export function findMostChallengingClue(puzzle) {
  let best = { label: 'Row 1', score: -1, clue: [0] };
  puzzle.rowClues.forEach((c, i) => {
    const score = c.length * 3 + c.reduce((a, b) => a + b, 0);
    if (score > best.score) best = { label: `Row ${i + 1} [${c.join(' ')}]`, score, clue: c };
  });
  puzzle.colClues.forEach((c, i) => {
    const score = c.length * 3 + c.reduce((a, b) => a + b, 0);
    if (score > best.score) best = { label: `Col ${i + 1} [${c.join(' ')}]`, score, clue: c };
  });
  return best.label;
}
