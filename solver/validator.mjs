// Independent Nonogram puzzle parser & solution validator.
// Zero shared code with official-kit checker.

export const UNKNOWN = 0;
export const FILLED = 1;
export const EMPTY = 2;

export function parsePuzzle(text) {
  const rawLines = text.trim().split(/\r?\n/);
  const [width, height] = rawLines[0].trim().split(/\s+/).map(Number);
  const parseClue = (line) => {
    const t = line.trim();
    if (t === '' || t === '0') return [];
    return t.split(/\s+/).map(Number);
  };
  const rows = [];
  for (let y = 0; y < height; y++) rows.push(parseClue(rawLines[1 + y]));
  const cols = [];
  for (let x = 0; x < width; x++) cols.push(parseClue(rawLines[1 + height + x]));
  return { width, height, rows, cols };
}

export function formatSolution(width, height, grid) {
  const lines = new Array(height);
  for (let y = 0; y < height; y++) {
    let rowStr = '';
    const base = y * width;
    for (let x = 0; x < width; x++) {
      rowStr += grid[base + x] === FILLED ? '#' : '.';
    }
    lines[y] = rowStr;
  }
  return lines.join('\n') + '\n';
}

function extractRuns(arr) {
  const runs = [];
  let cur = 0;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === 1) {
      cur++;
    } else if (cur > 0) {
      runs.push(cur);
      cur = 0;
    }
  }
  if (cur > 0) runs.push(cur);
  return runs;
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function validateSolutionText(puzzleText, solutionText) {
  if (Buffer.byteLength(solutionText, 'utf8') > 8192) {
    return { valid: false, solved: false, reason: 'exceeds 8192 bytes' };
  }
  const puzzle = parsePuzzle(puzzleText);
  const lines = solutionText.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  if (lines.length !== puzzle.height) {
    return { valid: false, solved: false, reason: `row count ${lines.length} !== ${puzzle.height}` };
  }
  const grid = new Uint8Array(puzzle.width * puzzle.height);
  for (let y = 0; y < puzzle.height; y++) {
    const line = lines[y];
    if (line.length !== puzzle.width) {
      return { valid: false, solved: false, reason: `row ${y} width ${line.length} !== ${puzzle.width}` };
    }
    for (let x = 0; x < puzzle.width; x++) {
      const ch = line[x];
      if (ch === '#') grid[y * puzzle.width + x] = 1;
      else if (ch === '.') grid[y * puzzle.width + x] = 0;
      else return { valid: false, solved: false, reason: `invalid char '${ch}' at (${x},${y})` };
    }
  }
  let badRows = 0;
  for (let y = 0; y < puzzle.height; y++) {
    const rowSlice = grid.subarray(y * puzzle.width, (y + 1) * puzzle.width);
    if (!arraysEqual(extractRuns(rowSlice), puzzle.rows[y])) badRows++;
  }
  let badCols = 0;
  const colBuf = new Uint8Array(puzzle.height);
  for (let x = 0; x < puzzle.width; x++) {
    for (let y = 0; y < puzzle.height; y++) colBuf[y] = grid[y * puzzle.width + x];
    if (!arraysEqual(extractRuns(colBuf), puzzle.cols[x])) badCols++;
  }
  if (badRows === 0 && badCols === 0) {
    return { valid: true, solved: true, reason: 'ok' };
  }
  return { valid: true, solved: false, reason: `${badRows} bad rows, ${badCols} bad cols` };
}
