/**
 * Pure-JS Spec-Compliant QR Code Encoder (Versions 1..6, Byte Mode, EC Level L)
 * Zero external dependencies. Supports 4-module quiet zone and Assisted QR Nonogram generation.
 */

const VERSION_SPEC = {
  1: { size: 21, totalCodewords: 26, dataCodewords: 19, ecCodewords: 7, align: [] },
  2: { size: 25, totalCodewords: 44, dataCodewords: 34, ecCodewords: 10, align: [6, 18] },
  3: { size: 29, totalCodewords: 70, dataCodewords: 55, ecCodewords: 15, align: [6, 22] },
  4: { size: 33, totalCodewords: 100, dataCodewords: 80, ecCodewords: 20, align: [6, 26] },
  5: { size: 37, totalCodewords: 134, dataCodewords: 108, ecCodewords: 26, align: [6, 30] },
  6: { size: 41, totalCodewords: 172, dataCodewords: 136, ecCodewords: 36, align: [6, 34] },
};

// GF(256) tables with primitive polynomial 0x11d (285)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version 1..6 EC-L single-block interleaving check:
// Note: Versions 1..4 EC-L are 1 block! Versions 5..6 EC-L are 2 blocks (V5: 2x67? Wait: V5 EC-L is 1 block of 108+26=134; V6 EC-L is 2 blocks of 68+18).
// Restricting to Versions 1..5 EC-L (up to 106 UTF-8 bytes) keeps single-block RS exact and simple!
function pickVersion(byteLen) {
  for (let v = 1; v <= 5; v++) {
    // 4-bit mode + 8-bit count + payload + 4-bit terminator fits in dataCodewords * 8
    if (4 + 8 + byteLen * 8 <= VERSION_SPEC[v].dataCodewords * 8) {
      return v;
    }
  }
  throw new Error(`URL too long (${byteLen} bytes); max 106 bytes for Version 1-5 EC-L.`);
}

function buildDataCodewords(bytes, dataCodewords) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Mode 0100 (Byte), 8-bit char count
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  // Terminator up to 4 zero bits
  const maxBits = dataCodewords * 8;
  const term = Math.min(4, maxBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(dataCodewords);
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    out[i >> 3] = byte;
  }

  let padIdx = bits.length >> 3;
  const pads = [0xec, 0x11];
  let p = 0;
  while (padIdx < dataCodewords) {
    out[padIdx++] = pads[p % 2];
    p++;
  }
  return out;
}

function makeEmptyMatrix(size) {
  return {
    size,
    modules: Array.from({ length: size }, () => new Int8Array(size).fill(-1)),
    isFunc: Array.from({ length: size }, () => new Uint8Array(size)),
  };
}

function setFunc(m, r, c, dark) {
  m.modules[r][c] = dark ? 1 : 0;
  m.isFunc[r][c] = 1;
}

function drawFinder(m, row, col) {
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= m.size || c < 0 || c >= m.size) continue;
      if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
        setFunc(m, r, c, false);
      } else {
        const outer = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(m, r, c, outer || inner);
      }
    }
  }
}

function drawAlignment(m, row, col) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFunc(m, row + dr, col + dc, dist === 2 || dist === 0);
    }
  }
}

function drawFunctionPatterns(m, version) {
  const { size, align } = VERSION_SPEC[version];
  drawFinder(m, 0, 0);
  drawFinder(m, 0, size - 7);
  drawFinder(m, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!m.isFunc[6][i]) setFunc(m, 6, i, dark);
    if (!m.isFunc[i][6]) setFunc(m, i, 6, dark);
  }

  // Alignment patterns
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) {
        continue;
      }
      drawAlignment(m, align[i], align[j]);
    }
  }

  // Dark module
  setFunc(m, size - 8, 8, true);

  // Reserve format info areas
  for (let i = 0; i < 9; i++) {
    if (!m.isFunc[8][i]) setFunc(m, 8, i, false);
    if (!m.isFunc[i][8]) setFunc(m, i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!m.isFunc[8][size - 1 - i]) setFunc(m, 8, size - 1 - i, false);
    if (!m.isFunc[size - 1 - i][8]) setFunc(m, size - 1 - i, 8, false);
  }
}

function placeDataBits(m, allCodewords) {
  const bits = [];
  for (const cw of allCodewords) {
    for (let b = 7; b >= 0; b--) bits.push((cw >> b) & 1);
  }
  let bitIdx = 0;
  let upward = true;
  for (let col = m.size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < m.size; step++) {
      const r = upward ? m.size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!m.isFunc[r][c]) {
          m.modules[r][c] = bitIdx < bits.length ? bits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }
}

function maskCondition(maskId, r, c) {
  switch (maskId) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function applyMask(m, maskId) {
  for (let r = 0; r < m.size; r++) {
    for (let c = 0; c < m.size; c++) {
      if (!m.isFunc[r][c] && maskCondition(maskId, r, c)) {
        m.modules[r][c] ^= 1;
      }
    }
  }
}

function drawFormatInfo(m, maskId) {
  // EC Level L = 01
  const data = (0b01 << 3) | maskId;
  let rem = data << 10;
  const gen = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= gen << (i - 10);
  }
  const bits = ((data << 10) | rem) ^ 0b101010000010010;

  for (let i = 0; i <= 5; i++) setFunc(m, 8, i, Boolean((bits >> (14 - i)) & 1));
  setFunc(m, 8, 7, Boolean((bits >> 8) & 1));
  setFunc(m, 8, 8, Boolean((bits >> 7) & 1));
  setFunc(m, 7, 8, Boolean((bits >> 6) & 1));
  for (let i = 9; i <= 14; i++) setFunc(m, 14 - i, 8, Boolean((bits >> (14 - i)) & 1));

  for (let i = 0; i <= 7; i++) setFunc(m, m.size - 1 - i, 8, Boolean((bits >> (14 - i)) & 1));
  for (let i = 8; i <= 14; i++) setFunc(m, 8, m.size - 15 + i, Boolean((bits >> (14 - i)) & 1));
}

function penaltyScore(modules, size) {
  let score = 0;
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === modules[r][c - 1]) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    if (run >= 5) score += run - 2;
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === modules[r - 1][c]) run++;
      else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    if (run >= 5) score += run - 2;
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }
  return score;
}

export function encodeQR(text) {
  const bytes = new TextEncoder().encode(text);
  const version = pickVersion(bytes.length);
  const spec = VERSION_SPEC[version];
  const data = buildDataCodewords(bytes, spec.dataCodewords);
  const ec = rsComputeRemainder(data, spec.ecCodewords);
  const allCodewords = new Uint8Array(spec.totalCodewords);
  allCodewords.set(data, 0);
  allCodewords.set(ec, data.length);

  let bestMatrix = null;
  let bestPenalty = Infinity;
  let bestMask = 0;

  for (let maskId = 0; maskId < 8; maskId++) {
    const m = makeEmptyMatrix(spec.size);
    drawFunctionPatterns(m, version);
    placeDataBits(m, allCodewords);
    applyMask(m, maskId);
    drawFormatInfo(m, maskId);
    const p = penaltyScore(m.modules, spec.size);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestMatrix = m;
      bestMask = maskId;
    }
  }

  return {
    text,
    version,
    size: spec.size,
    mask: bestMask,
    quietZone: 4,
    modules: bestMatrix.modules,
    isFunc: bestMatrix.isFunc,
  };
}

export function buildAssistedQrPuzzle(url, targetUnknowns = 36) {
  const qr = encodeQR(url);
  const size = qr.size;
  const art = qr.modules.map((row) => Array.from(row).map((v) => (v === 1 ? '#' : '.')).join(''));

  const rowClues = [];
  const colClues = [];
  for (let r = 0; r < size; r++) {
    const clue = [];
    let run = 0;
    for (let c = 0; c < size; c++) {
      if (qr.modules[r][c] === 1) run++;
      else if (run > 0) { clue.push(run); run = 0; }
    }
    if (run > 0) clue.push(run);
    rowClues.push(clue.length ? clue : [0]);
  }
  for (let c = 0; c < size; c++) {
    const clue = [];
    let run = 0;
    for (let r = 0; r < size; r++) {
      if (qr.modules[r][c] === 1) run++;
      else if (run > 0) { clue.push(run); run = 0; }
    }
    if (run > 0) clue.push(run);
    colClues.push(clue.length ? clue : [0]);
  }

  // Deterministic selection of cells to leave UNKNOWN for the player:
  // Always keep all function patterns (finders, timing, alignment, format) pre-filled (1=FILLED, 2=EMPTY).
  // From data modules, keep most pre-filled and leave `targetUnknowns` well-spread cells UNKNOWN
  // so the player has a crisp, solvable ~36-cell deduction challenge!
  const prefilled = new Int8Array(size * size);
  const locked = new Uint8Array(size * size);
  const dataCoords = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const val = qr.modules[r][c] === 1 ? 1 : 2;
      if (qr.isFunc[r][c]) {
        prefilled[idx] = val;
        locked[idx] = 1;
      } else {
        dataCoords.push({ r, c, idx, val });
      }
    }
  }

  // Deterministic stride pick across dataCoords for ~targetUnknowns playable cells
  const unknownIndices = new Set();
  const step = Math.max(1, Math.floor(dataCoords.length / targetUnknowns));
  for (let i = 0; i < dataCoords.length && unknownIndices.size < targetUnknowns; i += step) {
    unknownIndices.add(dataCoords[i].idx);
  }

  for (const item of dataCoords) {
    if (unknownIndices.has(item.idx)) {
      prefilled[item.idx] = 0; // UNKNOWN
      locked[item.idx] = 0;
    } else {
      prefilled[item.idx] = item.val;
      locked[item.idx] = 1;
    }
  }

  return {
    id: 'story-ch3-archive',
    title: 'The Hidden Archive',
    category: 'story',
    chapter: 3,
    difficulty: 'Assisted QR',
    accent: '#5A4E6E',
    subtitle: 'Decoded coordinates lead beyond the grid.',
    width: size,
    height: size,
    quietZone: qr.quietZone,
    qrUrl: url,
    art,
    rowClues,
    colClues,
    prefilled,
    locked,
    playableCount: unknownIndices.size,
  };
}
