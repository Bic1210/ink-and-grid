import { createPhase1Solver } from './solver/solver-phase1.mjs';
import { buildThreeLevelHint, computePossibilityVision, findLogicalHint } from './core/logic.mjs';
import { puzzleToSolverInput } from './core/puzzles.mjs';

const solve = createPhase1Solver({ maxLineSolves: 100000 });

self.onmessage = ({ data }) => {
  const { requestId, type = 'solve', puzzle, grid, line, len, clue } = data || {};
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
      const vision = computePossibilityVision(line || [], len || 0, clue || []);
      self.postMessage({ requestId, type: 'vision', vision });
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
