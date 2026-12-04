// Engine A: Automata / Minimal DFA + Forward-Backward DP Line Solver (Pesant 2004).
import { UNKNOWN, FILLED, EMPTY } from './validator.mjs';

/**
 * Compile a line clue [c_0, ..., c_{k-1}] into a minimal DFA for 0* 1^{c_0} 0+ ... 0+ 1^{c_{k-1}} 0*.
 * State 0 is start; state Q-1 is the unique accepting state.
 */
export function compileClueDFA(clue) {
  const k = clue.length;
  if (k === 0) {
    return {
      Q: 1,
      d0: new Int32Array([0]),
      d1: new Int32Array([-1]),
    };
  }
  let Q = k;
  for (let b = 0; b < k; b++) Q += clue[b];
  const d0 = new Int32Array(Q).fill(-1);
  const d1 = new Int32Array(Q).fill(-1);

  let q = 0;
  for (let b = 0; b < k; b++) {
    const len = clue[b];
    // q is the 0* / 0+ state before block b
    d0[q] = q;
    d1[q] = q + 1;
    q++;
    // len - 1 mandatory 1-transitions
    for (let t = 1; t < len; t++) {
      d1[q] = q + 1;
      q++;
    }
    // q is now the end-of-block-b state
    if (b < k - 1) {
      d0[q] = q + 1; // must see at least one 0, transitions to 0+ state of next block
      q++;
    } else {
      d0[q] = q; // trailing 0* on final accepting state
    }
  }
  return { Q, d0, d1 };
}

export class DFALineSolver {
  constructor(maxLen, maxStates) {
    this.F = new Uint8Array((maxLen + 1) * maxStates);
    this.B = new Uint8Array((maxLen + 1) * maxStates);
    this.can0 = new Uint8Array(maxLen);
    this.can1 = new Uint8Array(maxLen);
  }

  solve(line, len, dfa, out) {
    const { Q, d0, d1 } = dfa;
    const F = this.F;
    const B = this.B;
    F.fill(0, 0, (len + 1) * Q);
    B.fill(0, 0, (len + 1) * Q);

    F[0] = 1;
    for (let i = 0; i < len; i++) {
      const cell = line[i];
      const allow0 = cell !== FILLED;
      const allow1 = cell !== EMPTY;
      const base = i * Q;
      const nextBase = base + Q;
      for (let q = 0; q < Q; q++) {
        if (F[base + q] === 0) continue;
        if (allow0) {
          const n0 = d0[q];
          if (n0 >= 0) F[nextBase + n0] = 1;
        }
        if (allow1) {
          const n1 = d1[q];
          if (n1 >= 0) F[nextBase + n1] = 1;
        }
      }
    }

    if (F[len * Q + Q - 1] === 0) return false;

    const can0 = this.can0;
    const can1 = this.can1;
    can0.fill(0, 0, len);
    can1.fill(0, 0, len);

    B[len * Q + Q - 1] = 1;
    for (let i = len - 1; i >= 0; i--) {
      const cell = line[i];
      const allow0 = cell !== FILLED;
      const allow1 = cell !== EMPTY;
      const base = i * Q;
      const nextBase = base + Q;
      let c0 = 0;
      let c1 = 0;
      for (let q = 0; q < Q; q++) {
        let ok0 = false;
        let ok1 = false;
        if (allow0) {
          const n0 = d0[q];
          if (n0 >= 0 && B[nextBase + n0]) ok0 = true;
        }
        if (allow1) {
          const n1 = d1[q];
          if (n1 >= 0 && B[nextBase + n1]) ok1 = true;
        }
        if (ok0 || ok1) {
          B[base + q] = 1;
          if (F[base + q]) {
            if (ok0) c0 = 1;
            if (ok1) c1 = 1;
          }
        }
      }
      if (!c0 && !c1) return false;
      out[i] = c0 && c1 ? UNKNOWN : c1 ? FILLED : EMPTY;
    }
    return true;
  }
}
