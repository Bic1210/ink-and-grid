import { compileClueDFA, DFALineSolver } from '../solver/dfa-line-solver.mjs';
import { BlockLineSolver } from '../solver/block-line-solver.mjs';
import { UNKNOWN, FILLED, EMPTY } from '../solver/validator.mjs';
import { normalizeClue, computePossibilityVision } from './logic.mjs';

export function clueToRegex(rawClue) {
  const clue = normalizeClue(rawClue);
  if (clue.length === 0) return '0*';
  return `0* ${clue.map((n) => '1'.repeat(n)).join(' 0+ ')} 0*`;
}

/**
 * Exact O(len * Q) DP count + Forward-Backward state reachability over the clue's minimal DFA.
 * Works instantaneously even on 33x33 grids without exponential enumeration.
 */
export function analyzeLineWithAutomata(lineValues, len, rawClue) {
  const clue = normalizeClue(rawClue);
  const dfa = compileClueDFA(clue);
  const { Q, d0, d1 } = dfa;

  const dfaSolver = new DFALineSolver(len, Q);
  const line = Int8Array.from(lineValues);
  const out = new Int8Array(len);
  const feasible = dfaSolver.solve(line, len, dfa, out);

  // Cross-check with BlockLineSolver for mathematical equivalence
  const blockSolver = new BlockLineSolver(len, Math.max(1, clue.length));
  const blockOut = new Int8Array(len);
  const blockFeasible = blockSolver.solve(line, len, clue, blockOut);
  if (feasible !== blockFeasible) {
    throw new Error(`Solver mismatch: DFA=${feasible} vs Block=${blockFeasible}`);
  }

  // Exact DP counting (Number capped at 1e15 for safe display)
  function countDP(arr) {
    let dp = new Float64Array(Q);
    dp[0] = 1;
    for (let i = 0; i < len; i++) {
      const next = new Float64Array(Q);
      const cell = arr[i];
      const allow0 = cell !== FILLED;
      const allow1 = cell !== EMPTY;
      for (let q = 0; q < Q; q++) {
        const ways = dp[q];
        if (ways === 0) continue;
        if (allow0 && d0[q] >= 0) next[d0[q]] = Math.min(1e15, next[d0[q]] + ways);
        if (allow1 && d1[q] >= 0) next[d1[q]] = Math.min(1e15, next[d1[q]] + ways);
      }
      dp = next;
    }
    return dp[Q - 1];
  }

  const totalUnconstrained = countDP(new Int8Array(len).fill(UNKNOWN));
  const compatibleCount = feasible ? countDP(line) : 0;
  const excludedCount = Math.max(0, totalUnconstrained - compatibleCount);

  // Extract Forward, Backward, and Feasible-Intersection states per step 0..len
  const forwardStates = [];
  const backwardStates = [];
  const feasibleStates = [];
  for (let i = 0; i <= len; i++) {
    const f = [];
    const b = [];
    const both = [];
    const base = i * Q;
    for (let q = 0; q < Q; q++) {
      const fv = dfaSolver.F[base + q] === 1;
      const bv = feasible ? dfaSolver.B[base + q] === 1 : false;
      if (fv) f.push(q);
      if (bv) b.push(q);
      if (fv && bv) both.push(q);
    }
    forwardStates.push(f);
    backwardStates.push(b);
    feasibleStates.push(both);
  }

  // Representative sample paths (bounded backtracking, never exponential)
  const vision = computePossibilityVision(line, len, clue, 256, 4);

  const forcedFilled = [];
  const forcedEmpty = [];
  const uncertain = [];
  for (let i = 0; i < len; i++) {
    if (out[i] === FILLED) forcedFilled.push(i);
    else if (out[i] === EMPTY) forcedEmpty.push(i);
    else uncertain.push(i);
  }

  return {
    feasible,
    clue,
    regex: clueToRegex(clue),
    dfa,
    len,
    line: Array.from(line),
    forced: Array.from(out),
    forcedFilled,
    forcedEmpty,
    uncertain,
    totalUnconstrained,
    compatibleCount,
    excludedCount,
    forwardStates,
    backwardStates,
    feasibleStates,
    samples: vision.samples,
  };
}

/**
 * Generates an inline SVG diagram of the clue's Minimal DFA with active/feasible states at stepPos.
 */
export function buildAutomataSvgHtml(analysis, stepPos = 0) {
  const { dfa, feasibleStates, forwardStates } = analysis;
  const { Q, d0, d1 } = dfa;
  const clampedStep = Math.max(0, Math.min(analysis.len, stepPos));
  const activeSet = new Set(feasibleStates[clampedStep] || []);
  const forwardSet = new Set(forwardStates[clampedStep] || []);

  // Compact layout: up to 10 states per row
  const perRow = Q <= 10 ? Q : Math.ceil(Q / 2);
  const rows = Math.ceil(Q / perRow);
  const dx = 46;
  const dy = 68;
  const padX = 34;
  const padY = 40;
  const svgW = Math.max(220, padX * 2 + (Math.min(Q, perRow) - 1) * dx);
  const svgH = padY * 2 + (rows - 1) * dy + 16;

  const pos = (q) => {
    const row = Math.floor(q / perRow);
    const col = q % perRow;
    return { x: padX + col * dx, y: padY + row * dy };
  };

  const parts = [];
  parts.push(`<svg viewBox="0 0 ${svgW} ${svgH}" width="100%" style="max-width:${svgW}px;height:auto;display:block;margin:0 auto;" role="img" aria-label="Minimal DFA for clue ${analysis.clue.join(' ')}">`);
  parts.push(`<defs><marker id="dfa-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor"/></marker></defs>`);

  // Initial state arrow
  const p0 = pos(0);
  parts.push(`<line x1="${p0.x - 24}" y1="${p0.y}" x2="${p0.x - 14}" y2="${p0.y}" stroke="currentColor" stroke-width="1.5" marker-end="url(#dfa-arrow)"/>`);

  // Edges
  for (let q = 0; q < Q; q++) {
    const p = pos(q);
    // 0-transition (empty)
    if (d0[q] === q) {
      parts.push(`<path d="M ${p.x - 5} ${p.y - 11} C ${p.x - 12} ${p.y - 30}, ${p.x + 12} ${p.y - 30}, ${p.x + 5} ${p.y - 11}" fill="none" stroke="#7d9b84" stroke-width="1.2" marker-end="url(#dfa-arrow)"/>`);
      parts.push(`<text x="${p.x}" y="${p.y - 26}" text-anchor="middle" font-size="9" font-family="ui-monospace,monospace" fill="#526566">0</text>`);
    } else if (d0[q] >= 0) {
      const t = pos(d0[q]);
      if (Math.floor(q / perRow) === Math.floor(d0[q] / perRow)) {
        parts.push(`<line x1="${p.x + 12}" y1="${p.y - 3}" x2="${t.x - 13}" y2="${t.y - 3}" stroke="#7d9b84" stroke-width="1.3" stroke-dasharray="3,2" marker-end="url(#dfa-arrow)"/>`);
        parts.push(`<text x="${(p.x + t.x) / 2}" y="${p.y - 7}" text-anchor="middle" font-size="9" font-family="ui-monospace,monospace" fill="#526566">0</text>`);
      } else {
        parts.push(`<path d="M ${p.x} ${p.y + 12} Q ${(p.x + t.x) / 2} ${(p.y + t.y) / 2 + 12} ${t.x} ${t.y - 13}" fill="none" stroke="#7d9b84" stroke-width="1.2" stroke-dasharray="3,2" marker-end="url(#dfa-arrow)"/>`);
      }
    }

    // 1-transition (filled)
    if (d1[q] >= 0) {
      const t = pos(d1[q]);
      if (Math.floor(q / perRow) === Math.floor(d1[q] / perRow)) {
        parts.push(`<line x1="${p.x + 12}" y1="${p.y + 3}" x2="${t.x - 13}" y2="${t.y + 3}" stroke="#23252a" stroke-width="1.4" marker-end="url(#dfa-arrow)"/>`);
        parts.push(`<text x="${(p.x + t.x) / 2}" y="${p.y + 14}" text-anchor="middle" font-size="9" font-family="ui-monospace,monospace" fill="#23252a">1</text>`);
      } else {
        parts.push(`<path d="M ${p.x} ${p.y + 12} Q ${(p.x + t.x) / 2} ${(p.y + t.y) / 2} ${t.x} ${t.y - 13}" fill="none" stroke="#23252a" stroke-width="1.4" marker-end="url(#dfa-arrow)"/>`);
      }
    }
  }

  // State circles
  for (let q = 0; q < Q; q++) {
    const p = pos(q);
    const isAccept = q === Q - 1;
    const isActive = activeSet.has(q);
    const isFwdOnly = !isActive && forwardSet.has(q);
    const fill = isActive ? '#f3c77c' : isFwdOnly ? '#e8e2d5' : '#faf5ec';
    const stroke = isActive ? '#c56b52' : '#23252a';
    parts.push(`<circle cx="${p.x}" cy="${p.y}" r="11.5" fill="${fill}" stroke="${stroke}" stroke-width="${isActive ? 2.2 : 1.3}"/>`);
    if (isAccept) {
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="8.5" fill="none" stroke="${stroke}" stroke-width="1.1"/>`);
    }
    parts.push(`<text x="${p.x}" y="${p.y + 3.5}" text-anchor="middle" font-size="9" font-weight="700" font-family="ui-monospace,monospace" fill="#23252a">q${q}</text>`);
  }

  parts.push(`</svg>`);
  return parts.join('');
}
