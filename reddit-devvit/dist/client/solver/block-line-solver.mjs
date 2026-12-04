// Engine B: O(k * slack) Bounded Block DP Line Solver with reusable typed-array scratch buffers.
import { UNKNOWN, FILLED, EMPTY } from './validator.mjs';

export class BlockLineSolver {
  constructor(maxLen, maxK) {
    const W1 = maxLen + 1;
    const W2 = maxLen + 2;
    this.emptyBefore = new Int32Array(W1);
    this.filledBefore = new Int32Array(W1);
    this.fwd = new Uint8Array((maxK + 1) * W1);
    this.bwd = new Uint8Array((maxK + 1) * W2);
    this.canEmpty = new Uint8Array(maxLen);
    this.fillMark = new Int32Array(W1);
    this.minS = new Int32Array(maxK + 1);
    this.maxS = new Int32Array(maxK + 1);
  }

  solve(line, len, clue, out) {
    const k = clue.length;
    const emptyBefore = this.emptyBefore;
    const filledBefore = this.filledBefore;

    emptyBefore[0] = 0;
    filledBefore[0] = 0;
    for (let i = 0; i < len; i++) {
      const c = line[i];
      emptyBefore[i + 1] = emptyBefore[i] + (c === EMPTY ? 1 : 0);
      filledBefore[i + 1] = filledBefore[i] + (c === FILLED ? 1 : 0);
    }

    if (k === 0) {
      if (filledBefore[len] > 0) return false;
      for (let i = 0; i < len; i++) out[i] = EMPTY;
      return true;
    }

    const minS = this.minS;
    const maxS = this.maxS;
    let cur = 0;
    for (let j = 0; j < k; j++) {
      minS[j] = cur;
      cur += clue[j] + 1;
    }
    minS[k] = cur - 1; // min length needed = cur - 1
    if (minS[k] > len) return false;

    cur = len;
    for (let j = k - 1; j >= 0; j--) {
      cur -= clue[j];
      maxS[j] = cur;
      cur -= 1;
    }
    maxS[k] = len;

    const W1 = len + 1;
    const fwd = this.fwd;
    // j = 0: no filled cells in [0, i) for i in [0, maxS[0]]
    const max0 = maxS[0];
    for (let i = 0; i <= max0; i++) {
      fwd[i] = filledBefore[i] === 0 ? 1 : 0;
    }

    for (let j = 1; j <= k; j++) {
      const blen = clue[j - 1];
      const rowOff = j * W1;
      const prevOff = (j - 1) * W1;
      const lo = minS[j - 1] + blen;
      const hi = j === k ? len : maxS[j] - 1; // we only need fwd[j][i] up to maxEnd[j-1] = (j===k ? len : maxS[j]-1)
      if (lo > 0) fwd[rowOff + lo - 1] = 0;
      for (let i = lo; i <= hi; i++) {
        let ok = fwd[rowOff + i - 1] === 1 && line[i - 1] !== FILLED;
        if (!ok) {
          const s = i - blen;
          if (emptyBefore[i] - emptyBefore[s] === 0) {
            if (j === 1) {
              ok = fwd[s] === 1;
            } else {
              ok = line[s - 1] !== FILLED && fwd[prevOff + s - 1] === 1;
            }
          }
        }
        fwd[rowOff + i] = ok ? 1 : 0;
      }
    }

    if (fwd[k * W1 + len] !== 1) return false;

    const W2 = len + 2;
    const bwd = this.bwd;
    const totalFilled = filledBefore[len];
    const minLast = minS[k - 1] + clue[k - 1];
    for (let i = minLast; i <= len; i++) {
      bwd[k * W2 + i] = filledBefore[i] === totalFilled ? 1 : 0;
    }

    for (let j = k - 1; j >= 0; j--) {
      const blen = clue[j];
      const rowOff = j * W2;
      const nextOff = (j + 1) * W2;
      const lo = minS[j];
      const hi = maxS[j];
      bwd[rowOff + hi + 1] = 0;
      for (let i = hi; i >= lo; i--) {
        let ok = line[i] !== FILLED && bwd[rowOff + i + 1] === 1;
        if (!ok) {
          const e = i + blen;
          if (emptyBefore[e] - emptyBefore[i] === 0) {
            if (j === k - 1) {
              ok = bwd[k * W2 + e] === 1;
            } else {
              ok = line[e] !== FILLED && bwd[nextOff + e + 1] === 1;
            }
          }
        }
        bwd[rowOff + i] = ok ? 1 : 0;
      }
    }

    const canEmpty = this.canEmpty;
    const fillMark = this.fillMark;
    canEmpty.fill(0, 0, len);
    fillMark.fill(0, 0, len + 1);

    // Gap j (between block j-1 and block j): cell c can be empty in gap j
    // if c >= minEnd[j-1] and c < maxS[j] (for j=0: c>=0, c<maxS[0]; for j=k: c>=minLast, c<len)
    for (let j = 0; j <= k; j++) {
      const cLo = j === 0 ? 0 : minS[j - 1] + clue[j - 1];
      const cHi = j === k ? len : maxS[j];
      const fOff = j * W1;
      const bOff = j * W2;
      for (let c = cLo; c < cHi; c++) {
        if (canEmpty[c] === 0 && line[c] !== FILLED && fwd[fOff + c] === 1 && bwd[bOff + c + 1] === 1) {
          canEmpty[c] = 1;
        }
      }
    }

    for (let j = 0; j < k; j++) {
      const blen = clue[j];
      const prevOff = j * W1;
      const nextOff = (j + 1) * W2;
      const lo = minS[j];
      const hi = maxS[j];
      for (let s = lo; s <= hi; s++) {
        const e = s + blen;
        if (emptyBefore[e] - emptyBefore[s] !== 0) continue;
        const left = j === 0 ? fwd[s] === 1 : line[s - 1] !== FILLED && fwd[prevOff + s - 1] === 1;
        if (!left) continue;
        const right = j === k - 1 ? bwd[k * W2 + e] === 1 : line[e] !== FILLED && bwd[nextOff + e + 1] === 1;
        if (!right) continue;
        fillMark[s]++;
        fillMark[e]--;
      }
    }

    let run = 0;
    for (let c = 0; c < len; c++) {
      run += fillMark[c];
      const f = run > 0;
      const e = canEmpty[c] === 1;
      if (!f && !e) return false;
      out[c] = f && e ? UNKNOWN : f ? FILLED : EMPTY;
    }
    return true;
  }

  // 4x faster feasibility-only check (forward DP only, no bwd/canEmpty/fillMark)
  isFeasible(line, len, clue) {
    const k = clue.length;
    const emptyBefore = this.emptyBefore;
    const filledBefore = this.filledBefore;
    emptyBefore[0] = 0;
    filledBefore[0] = 0;
    for (let i = 0; i < len; i++) {
      const c = line[i];
      emptyBefore[i + 1] = emptyBefore[i] + (c === EMPTY ? 1 : 0);
      filledBefore[i + 1] = filledBefore[i] + (c === FILLED ? 1 : 0);
    }
    if (k === 0) return filledBefore[len] === 0;

    const minS = this.minS;
    const maxS = this.maxS;
    let cur = 0;
    for (let j = 0; j < k; j++) { minS[j] = cur; cur += clue[j] + 1; }
    if (cur - 1 > len) return false;
    cur = len;
    for (let j = k - 1; j >= 0; j--) { cur -= clue[j]; maxS[j] = cur; cur -= 1; }

    const W1 = len + 1;
    const fwd = this.fwd;
    const max0 = maxS[0];
    for (let i = 0; i <= max0; i++) fwd[i] = filledBefore[i] === 0 ? 1 : 0;

    for (let j = 1; j <= k; j++) {
      const blen = clue[j - 1];
      const rowOff = j * W1;
      const prevOff = (j - 1) * W1;
      const lo = minS[j - 1] + blen;
      const hi = j === k ? len : maxS[j] - 1;
      if (lo > 0) fwd[rowOff + lo - 1] = 0;
      let any = 0;
      for (let i = lo; i <= hi; i++) {
        let ok = fwd[rowOff + i - 1] === 1 && line[i - 1] !== FILLED;
        if (!ok) {
          const s = i - blen;
          if (emptyBefore[i] - emptyBefore[s] === 0) {
            if (j === 1) ok = fwd[s] === 1;
            else ok = line[s - 1] !== FILLED && fwd[prevOff + s - 1] === 1;
          }
        }
        fwd[rowOff + i] = ok ? 1 : 0;
        any |= ok ? 1 : 0;
      }
      if (!any) return false;
    }
    return fwd[k * W1 + len] === 1;
  }
}
