// Phase 1 Configurable Solver:
// Supports V1 (DFA DP + Prop), V2 (Block DP + Prop), V3 (Block DP + Probing + DFS), V4 (+ Dirty Queue + Undo Trail).
import { UNKNOWN, FILLED, EMPTY } from './validator.mjs';
import { compileClueDFA, DFALineSolver } from './dfa-line-solver.mjs';
import { BlockLineSolver } from './block-line-solver.mjs';

export function createPhase1Solver(opts = {}) {
  const {
    lineEngine = 'block', // 'dfa' | 'block'
    useQueue = true,
    useUndoTrail = true,
    useProbing = true,
    useDFS = true,
    probeAtNodes = false,
    maxLineSolves = 250000,
    maxProbePasses = 2,
  } = opts;

  return function solvePuzzle(puzzle) {
    const W = puzzle.width;
    const H = puzzle.height;
    const N = W * H;
    const { rows, cols } = puzzle;

    const maxLen = Math.max(W, H);
    let maxK = 0;
    for (let y = 0; y < H; y++) if (rows[y].length > maxK) maxK = rows[y].length;
    for (let x = 0; x < W; x++) if (cols[x].length > maxK) maxK = cols[x].length;

    let dfaSolver = null;
    let rowDFAs = null;
    let colDFAs = null;
    let blockSolver = null;

    if (lineEngine === 'dfa') {
      rowDFAs = rows.map(compileClueDFA);
      colDFAs = cols.map(compileClueDFA);
      let maxQ = 1;
      for (const d of rowDFAs) if (d.Q > maxQ) maxQ = d.Q;
      for (const d of colDFAs) if (d.Q > maxQ) maxQ = d.Q;
      dfaSolver = new DFALineSolver(maxLen, maxQ);
    } else {
      blockSolver = new BlockLineSolver(maxLen, maxK);
    }

    const lineBuf = new Int8Array(maxLen);
    const lineOut = new Int8Array(maxLen);

    let grid = new Int8Array(N);
    let unknownCount = N;

    // Undo trail
    const trail = new Int32Array(N);
    let trailTop = 0;

    // Dirty tracking
    const rowDirty = new Uint8Array(H).fill(1);
    const colDirty = new Uint8Array(W).fill(1);
    const totalLines = H + W;
    // Circular queue for dirty lines: 0..H-1 are rows, H..H+W-1 are cols
    const queue = new Int32Array(totalLines * 2 + 16);
    const inQueue = new Uint8Array(totalLines);
    let qHead = 0;
    let qTail = 0;

    if (useQueue) {
      for (let i = 0; i < totalLines; i++) {
        queue[qTail++] = i;
        inQueue[i] = 1;
      }
    }

    let lineSolves = 0;
    let nodes = 0;

    const setCell = (idx, val) => {
      if (grid[idx] === val) return true;
      if (grid[idx] !== UNKNOWN) return false;
      grid[idx] = val;
      unknownCount--;
      if (useUndoTrail) trail[trailTop++] = idx;
      const y = (idx / W) | 0;
      const x = idx - y * W;
      if (useQueue) {
        if (!inQueue[y]) {
          inQueue[y] = 1;
          queue[qTail] = y;
          qTail = (qTail + 1) % queue.length;
        }
        const ci = H + x;
        if (!inQueue[ci]) {
          inQueue[ci] = 1;
          queue[qTail] = ci;
          qTail = (qTail + 1) % queue.length;
        }
      } else {
        rowDirty[y] = 1;
        colDirty[x] = 1;
      }
      return true;
    };

    const undoTo = (mark) => {
      while (trailTop > mark) {
        const idx = trail[--trailTop];
        grid[idx] = UNKNOWN;
        unknownCount++;
      }
    };

    const clearDirty = () => {
      if (useQueue) {
        while (qHead !== qTail) {
          inQueue[queue[qHead]] = 0;
          qHead = (qHead + 1) % queue.length;
        }
      } else {
        rowDirty.fill(0);
        colDirty.fill(0);
      }
    };

    const solveOneRow = (y) => {
      const base = y * W;
      let unk = 0;
      for (let x = 0; x < W; x++) {
        const v = grid[base + x];
        lineBuf[x] = v;
        if (v === UNKNOWN) unk++;
      }
      if (unk === 0) return 0;
      if (lineSolves >= maxLineSolves) return 2;
      lineSolves++;
      const ok = lineEngine === 'dfa'
        ? dfaSolver.solve(lineBuf, W, rowDFAs[y], lineOut)
        : blockSolver.solve(lineBuf, W, rows[y], lineOut);
      if (!ok) return -1;
      for (let x = 0; x < W; x++) {
        if (lineOut[x] !== lineBuf[x]) {
          if (!setCell(base + x, lineOut[x])) return -1;
        }
      }
      return 0;
    };

    const solveOneCol = (x) => {
      let unk = 0;
      for (let y = 0; y < H; y++) {
        const v = grid[y * W + x];
        lineBuf[y] = v;
        if (v === UNKNOWN) unk++;
      }
      if (unk === 0) return 0;
      if (lineSolves >= maxLineSolves) return 2;
      lineSolves++;
      const ok = lineEngine === 'dfa'
        ? dfaSolver.solve(lineBuf, H, colDFAs[x], lineOut)
        : blockSolver.solve(lineBuf, H, cols[x], lineOut);
      if (!ok) return -1;
      for (let y = 0; y < H; y++) {
        if (lineOut[y] !== lineBuf[y]) {
          if (!setCell(y * W + x, lineOut[y])) return -1;
        }
      }
      return 0;
    };

    // Returns: 'solved' | 'stuck' | 'contradiction' | 'budget'
    const propagate = () => {
      if (useQueue) {
        while (qHead !== qTail) {
          const id = queue[qHead];
          qHead = (qHead + 1) % queue.length;
          inQueue[id] = 0;
          const rc = id < H ? solveOneRow(id) : solveOneCol(id - H);
          if (rc === -1) {
            clearDirty();
            return 'contradiction';
          }
          if (rc === 2) {
            clearDirty();
            return 'budget';
          }
        }
      } else {
        for (let more = true; more; ) {
          more = false;
          for (let y = 0; y < H; y++) {
            if (!rowDirty[y]) continue;
            rowDirty[y] = 0;
            const prevUnk = unknownCount;
            const rc = solveOneRow(y);
            if (rc === -1) return 'contradiction';
            if (rc === 2) return 'budget';
            if (unknownCount !== prevUnk) more = true;
          }
          for (let x = 0; x < W; x++) {
            if (!colDirty[x]) continue;
            colDirty[x] = 0;
            const prevUnk = unknownCount;
            const rc = solveOneCol(x);
            if (rc === -1) return 'contradiction';
            if (rc === 2) return 'budget';
            if (unknownCount !== prevUnk) more = true;
          }
        }
      }
      if (unknownCount === 0) {
        // Verify all lines
        for (let y = 0; y < H; y++) {
          const base = y * W;
          for (let x = 0; x < W; x++) lineBuf[x] = grid[base + x];
          lineSolves++;
          const ok = lineEngine === 'dfa'
            ? dfaSolver.solve(lineBuf, W, rowDFAs[y], lineOut)
            : blockSolver.solve(lineBuf, W, rows[y], lineOut);
          if (!ok) return 'contradiction';
        }
        for (let x = 0; x < W; x++) {
          for (let y = 0; y < H; y++) lineBuf[y] = grid[y * W + x];
          lineSolves++;
          const ok = lineEngine === 'dfa'
            ? dfaSolver.solve(lineBuf, H, colDFAs[x], lineOut)
            : blockSolver.solve(lineBuf, H, cols[x], lineOut);
          if (!ok) return 'contradiction';
        }
        return 'solved';
      }
      return 'stuck';
    };

    const seedCellDirty = (idx) => {
      const y = (idx / W) | 0;
      const x = idx - y * W;
      if (useQueue) {
        if (!inQueue[y]) {
          inQueue[y] = 1;
          queue[qTail] = y;
          qTail = (qTail + 1) % queue.length;
        }
        const ci = H + x;
        if (!inQueue[ci]) {
          inQueue[ci] = 1;
          queue[qTail] = ci;
          qTail = (qTail + 1) % queue.length;
        }
      } else {
        rowDirty[y] = 1;
        colDirty[x] = 1;
      }
    };

    // Probing using either Undo Trail or grid.slice()
    const runProbing = () => {
      for (let pass = 0; pass < maxProbePasses; pass++) {
        let moved = false;
        for (let c = 0; c < N; c++) {
          if (grid[c] !== UNKNOWN) continue;
          if (lineSolves >= maxLineSolves) return 'budget';

          let statusA, statusB;
          let commonCells = null;

          if (useUndoTrail) {
            const markA = trailTop;
            setCell(c, FILLED);
            statusA = propagate();
            if (statusA === 'solved') return 'solved';
            if (statusA === 'budget') { undoTo(markA); return 'budget'; }

            if (statusA === 'contradiction') {
              undoTo(markA);
              setCell(c, EMPTY);
              const st = propagate();
              if (st !== 'stuck') return st;
              moved = true;
              continue;
            }

            // Record cells changed during A
            const countA = trailTop - markA;
            const cellsA = new Int32Array(countA);
            const valsA = new Int8Array(countA);
            for (let i = 0; i < countA; i++) {
              const idx = trail[markA + i];
              cellsA[i] = idx;
              valsA[i] = grid[idx];
            }
            undoTo(markA);

            const markB = trailTop;
            setCell(c, EMPTY);
            statusB = propagate();
            if (statusB === 'solved') return 'solved';
            if (statusB === 'budget') { undoTo(markB); return 'budget'; }

            if (statusB === 'contradiction') {
              undoTo(markB);
              setCell(c, FILLED);
              const st = propagate();
              if (st !== 'stuck') return st;
              moved = true;
              continue;
            }

            // Intersect A and B
            const toSetIdx = [];
            const toSetVal = [];
            for (let i = 0; i < countA; i++) {
              const idx = cellsA[i];
              if (grid[idx] === valsA[i]) {
                toSetIdx.push(idx);
                toSetVal.push(valsA[i]);
              }
            }
            undoTo(markB);

            if (toSetIdx.length > 0) {
              for (let i = 0; i < toSetIdx.length; i++) {
                if (!setCell(toSetIdx[i], toSetVal[i])) return 'contradiction';
              }
              const st = propagate();
              if (st !== 'stuck') return st;
              moved = true;
            }
          } else {
            // Non-trail fallback (grid.slice())
            const snapGrid = grid.slice();
            const snapUnk = unknownCount;

            setCell(c, FILLED);
            statusA = propagate();
            if (statusA === 'solved') return 'solved';
            if (statusA === 'budget') { grid = snapGrid; unknownCount = snapUnk; return 'budget'; }
            const gridA = grid;

            grid = snapGrid.slice();
            unknownCount = snapUnk;
            clearDirty();
            setCell(c, EMPTY);
            statusB = propagate();
            if (statusB === 'solved') return 'solved';
            if (statusB === 'budget') { grid = snapGrid; unknownCount = snapUnk; return 'budget'; }
            const gridB = grid;

            if (statusA === 'contradiction' && statusB === 'contradiction') {
              grid = snapGrid; unknownCount = snapUnk;
              return 'contradiction';
            }
            if (statusA === 'contradiction') {
              grid = gridB;
              moved = true;
            } else if (statusB === 'contradiction') {
              grid = gridA;
              moved = true;
            } else {
              grid = snapGrid;
              unknownCount = snapUnk;
              clearDirty();
              let changed = false;
              for (let i = 0; i < N; i++) {
                if (grid[i] === UNKNOWN && gridA[i] !== UNKNOWN && gridA[i] === gridB[i]) {
                  setCell(i, gridA[i]);
                  changed = true;
                }
              }
              if (changed) {
                const st = propagate();
                if (st !== 'stuck') return st;
                moved = true;
              }
            }
          }
        }
        if (!moved) break;
      }
      return 'stuck';
    };

    const pickBranchCell = () => {
      // Line with fewest unknown cells, tie-break by first unknown cell in that line
      let bestCell = -1;
      let bestScore = Infinity;
      for (let y = 0; y < H; y++) {
        let unk = 0;
        let first = -1;
        const base = y * W;
        for (let x = 0; x < W; x++) {
          if (grid[base + x] === UNKNOWN) {
            unk++;
            if (first < 0) first = base + x;
          }
        }
        if (unk > 0 && unk < bestScore) {
          bestScore = unk;
          bestCell = first;
        }
      }
      for (let x = 0; x < W; x++) {
        let unk = 0;
        let first = -1;
        for (let y = 0; y < H; y++) {
          if (grid[y * W + x] === UNKNOWN) {
            unk++;
            if (first < 0) first = y * W + x;
          }
        }
        if (unk > 0 && unk < bestScore) {
          bestScore = unk;
          bestCell = first;
        }
      }
      return bestCell;
    };

    let solvedGrid = null;

    const dfs = (depth) => {
      if (solvedGrid || lineSolves >= maxLineSolves) return;
      nodes++;

      let st = propagate();
      if (st === 'solved') {
        solvedGrid = grid.slice();
        return;
      }
      if (st === 'contradiction' || st === 'budget') return;

      if (useProbing && (depth === 0 || probeAtNodes)) {
        st = runProbing();
        if (st === 'solved') {
          solvedGrid = grid.slice();
          return;
        }
        if (st === 'contradiction' || st === 'budget') return;
      }

      if (!useDFS) return;

      const cell = pickBranchCell();
      if (cell < 0) return;

      for (const val of [FILLED, EMPTY]) {
        if (solvedGrid || lineSolves >= maxLineSolves) return;
        if (useUndoTrail) {
          const mark = trailTop;
          setCell(cell, val);
          dfs(depth + 1);
          if (solvedGrid) return;
          undoTo(mark);
          clearDirty();
        } else {
          const snapGrid = grid.slice();
          const snapUnk = unknownCount;
          clearDirty();
          setCell(cell, val);
          dfs(depth + 1);
          if (solvedGrid) return;
          grid = snapGrid;
          unknownCount = snapUnk;
          clearDirty();
        }
      }
    };

    dfs(0);

    return {
      grid: solvedGrid ?? grid,
      solved: solvedGrid !== null,
      stats: {
        nodes,
        lineSolves,
        cacheHits: 0,
        method: `p1-${lineEngine}${useQueue ? '-q' : ''}${useUndoTrail ? '-trail' : ''}${useProbing ? '-probe' : ''}${useDFS ? '-dfs' : ''}`,
      },
    };
  };
}
