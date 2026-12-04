/**
 * Curated Nonogram Puzzle Catalog ("INK & GRID")
 * Categories:
 *  - starter (5x5): Fast onboarding, pure line logic
 *  - daily   (10x10): Signature daily rotation & archive
 *  - master  (15x15): Deep print-edition challenges
 */

export function computeCluesFromGrid(rows) {
  const height = rows.length;
  const width = rows[0].length;
  const rowClues = [];
  const colClues = [];

  for (let r = 0; r < height; r++) {
    const clue = [];
    let run = 0;
    for (let c = 0; c < width; c++) {
      if (rows[r][c] === '#') {
        run++;
      } else if (run > 0) {
        clue.push(run);
        run = 0;
      }
    }
    if (run > 0) clue.push(run);
    rowClues.push(clue.length ? clue : [0]);
  }

  for (let c = 0; c < width; c++) {
    const clue = [];
    let run = 0;
    for (let r = 0; r < height; r++) {
      if (rows[r][c] === '#') {
        run++;
      } else if (run > 0) {
        clue.push(run);
        run = 0;
      }
    }
    if (run > 0) clue.push(run);
    colClues.push(clue.length ? clue : [0]);
  }

  return { width, height, rowClues, colClues };
}

export function puzzleToSolverInput(puzzle) {
  return {
    width: puzzle.width,
    height: puzzle.height,
    rows: puzzle.rowClues.map((c) => (c.length === 1 && c[0] === 0 ? [] : c)),
    cols: puzzle.colClues.map((c) => (c.length === 1 && c[0] === 0 ? [] : c)),
  };
}

const RAW_PUZZLES = [
  // ===== 5x5 STARTER =====
  {
    id: 'starter-heart',
    title: 'Red Stamp Heart',
    category: 'starter',
    difficulty: 'Easy',
    accent: '#c84b31',
    subtitle: 'A crisp 5×5 warm-up.',
    art: [
      '.#.#.',
      '#####',
      '#####',
      '.###.',
      '..#..',
    ],
  },
  {
    id: 'starter-arrow',
    title: 'Northbound',
    category: 'starter',
    difficulty: 'Easy',
    accent: '#1f4e5f',
    subtitle: 'Symmetry and overlap.',
    art: [
      '..#..',
      '.###.',
      '#####',
      '..#..',
      '..#..',
    ],
  },
  {
    id: 'starter-hourglass',
    title: 'Sandglass',
    category: 'starter',
    difficulty: 'Easy',
    accent: '#8a5a2b',
    subtitle: 'Count from the edges.',
    art: [
      '#####',
      '.###.',
      '..#..',
      '.###.',
      '#####',
    ],
  },
  {
    id: 'starter-key',
    title: 'Brass Key',
    category: 'starter',
    difficulty: 'Medium',
    accent: '#6b4f2d',
    subtitle: 'Small grid, clean deductions.',
    art: [
      '.###.',
      '.#.#.',
      '.###.',
      '..#..',
      '..##.',
    ],
  },
  {
    id: 'starter-crown',
    title: 'Paper Crown',
    category: 'starter',
    difficulty: 'Medium',
    accent: '#a35d1e',
    subtitle: 'Watch the twin peaks.',
    art: [
      '#.#.#',
      '#####',
      '#####',
      '.###.',
      '.###.',
    ],
  },
  {
    id: 'starter-boat',
    title: 'Folded Skiff',
    category: 'starter',
    difficulty: 'Medium',
    accent: '#2c5364',
    subtitle: 'Diagonal tension in 5×5.',
    art: [
      '..#..',
      '.###.',
      '..#..',
      '#####',
      '.###.',
    ],
  },

  // ===== 10x10 DAILY & ARCHIVE =====
  {
    id: 'daily-lantern',
    title: 'Paper Lantern',
    category: 'daily',
    difficulty: 'Easy',
    accent: '#c84b31',
    subtitle: 'Warm glow across ten columns.',
    art: [
      '....##....',
      '..######..',
      '.########.',
      '.##.##.##.',
      '.########.',
      '.##.##.##.',
      '.########.',
      '..######..',
      '....##....',
      '...####...',
    ],
  },
  {
    id: 'daily-coffee',
    title: 'Morning Pour',
    category: 'daily',
    difficulty: 'Easy',
    accent: '#6f4e37',
    subtitle: 'Steam curls above a ceramic mug.',
    art: [
      '...#..#...',
      '..#..#....',
      '...#..#...',
      '..........',
      '.######...',
      '.######.#.',
      '.######.#.',
      '.########.',
      '.######...',
      '..####....',
    ],
  },
  {
    id: 'daily-rocket',
    title: 'Orbital Post',
    category: 'daily',
    difficulty: 'Medium',
    accent: '#1f4e5f',
    subtitle: 'Sharp nosecone, twin fins.',
    art: [
      '....##....',
      '...####...',
      '..######..',
      '..##..##..',
      '..######..',
      '..######..',
      '.########.',
      '###.##.###',
      '#...##...#',
      '...#..#...',
    ],
  },
  {
    id: 'daily-cat',
    title: 'Alley Cat',
    category: 'daily',
    difficulty: 'Medium',
    accent: '#3b3a36',
    subtitle: 'Pointed ears and a curled tail.',
    art: [
      '.#......#.',
      '.##....##.',
      '.########.',
      '.##.##.##.',
      '.########.',
      '..######..',
      '..######.#',
      '..######.#',
      '..##..####',
      '..##..##..',
    ],
  },
  {
    id: 'daily-anchor',
    title: 'Harbor Anchor',
    category: 'daily',
    difficulty: 'Medium',
    accent: '#1d4d6b',
    subtitle: 'Crossbar balance and curved flukes.',
    art: [
      '....##....',
      '...#..#...',
      '....##....',
      '.########.',
      '....##....',
      '....##....',
      '#...##...#',
      '##..##..##',
      '.########.',
      '...####...',
    ],
  },
  {
    id: 'daily-mushroom',
    title: 'Forest Cap',
    category: 'daily',
    difficulty: 'Easy',
    accent: '#b8422b',
    subtitle: 'Classic spotted silhouette.',
    art: [
      '...####...',
      '.########.',
      '###.##.###',
      '##########',
      '##.####.##',
      '##########',
      '...####...',
      '...####...',
      '...####...',
      '..######..',
    ],
  },
  {
    id: 'daily-music',
    title: 'Eighth Note',
    category: 'daily',
    difficulty: 'Medium',
    accent: '#2e5e4e',
    subtitle: 'Syncopated beams across the staff.',
    art: [
      '....######',
      '....######',
      '....#....#',
      '....#....#',
      '....#....#',
      '.####....#',
      '#####.####',
      '#####.####',
      '.###...###',
      '..........',
    ],
  },
  {
    id: 'daily-camera',
    title: 'Rangefinder',
    category: 'daily',
    difficulty: 'Medium',
    accent: '#30343f',
    subtitle: 'Shutter button and center lens.',
    art: [
      '..##......',
      '....####..',
      '.########.',
      '###.##.###',
      '##.####.##',
      '##.#..#.##',
      '##.####.##',
      '###.##.###',
      '.########.',
      '..........',
    ],
  },
  {
    id: 'daily-bonsai',
    title: 'Courtyard Pine',
    category: 'daily',
    difficulty: 'Hard',
    accent: '#2c5e3b',
    subtitle: 'Asymmetric canopy over a shallow tray.',
    art: [
      '...####...',
      '.########.',
      '######..##',
      '.####.###.',
      '....##....',
      '...###....',
      '....##....',
      '..######..',
      '.########.',
      '..######..',
    ],
  },
  {
    id: 'daily-compass',
    title: 'Brass Compass',
    category: 'daily',
    difficulty: 'Hard',
    accent: '#7c5321',
    subtitle: 'Cardinal needles inside a ring.',
    art: [
      '...####...',
      '.##.##.##.',
      '#...##...#',
      '#..####..#',
      '##########',
      '##########',
      '#..####..#',
      '#...##...#',
      '.##.##.##.',
      '...####...',
    ],
  },
  {
    id: 'daily-cactus',
    title: 'Saguaro Noon',
    category: 'daily',
    difficulty: 'Medium',
    accent: '#2f6f4e',
    subtitle: 'Desert arms in a terracotta pot.',
    art: [
      '....##....',
      '.#..##....',
      '.#..##..#.',
      '.#..##..#.',
      '.#####..#.',
      '....#####.',
      '....##....',
      '..######..',
      '..######..',
      '...####...',
    ],
  },
  {
    id: 'daily-teapot',
    title: 'Oolong Pot',
    category: 'daily',
    difficulty: 'Hard',
    accent: '#8c3f2b',
    subtitle: 'Curved spout and balanced lid.',
    art: [
      '....##....',
      '...####...',
      '..........',
      '#..######.',
      '##.#######',
      '.########.',
      '.########.',
      '..######..',
      '...####...',
      '..........',
    ],
  },

  // ===== 15x15 MASTER =====
  {
    id: 'master-owl',
    title: 'Night Watch Owl',
    category: 'master',
    difficulty: 'Hard',
    accent: '#3e4a61',
    subtitle: '15×15 study in twin eyes and plumage.',
    art: [
      '..##.......##..',
      '.####.....####.',
      '.#############.',
      '.####.###.####.',
      '##.##.###.##.##',
      '##.#..###..#.##',
      '##.##.###.##.##',
      '.#############.',
      '..#####.#####..',
      '..###.###.###..',
      '..##.#####.##..',
      '..###.###.###..',
      '...#########...',
      '....##...##....',
      '...###...###...',
    ],
  },
  {
    id: 'master-lighthouse',
    title: 'Cape Beacon',
    category: 'master',
    difficulty: 'Hard',
    accent: '#1f4e5f',
    subtitle: 'Beam rays cutting over sea cliffs.',
    art: [
      '......###......',
      '.....#####.....',
      '##...##.##...##',
      '...#.#####.#...',
      '.....#####.....',
      '.....##.##.....',
      '....#######....',
      '....##...##....',
      '....#######....',
      '...###...###...',
      '...#########...',
      '...###...###...',
      '..###########..',
      '.#############.',
      '###############',
    ],
  },
  {
    id: 'master-torii',
    title: 'Mountain Gate',
    category: 'master',
    difficulty: 'Medium',
    accent: '#b83b28',
    subtitle: 'Crossbeams and stone plinths.',
    art: [
      '#.............#',
      '###############',
      '.#############.',
      '...##..#..##...',
      '..###########..',
      '...##.....##...',
      '...##.....##...',
      '...##.....##...',
      '...##.....##...',
      '...##.....##...',
      '...##.....##...',
      '...##.....##...',
      '..###.....###..',
      '.####.....####.',
      '.####.....####.',
    ],
  },
  {
    id: 'master-bicycle',
    title: 'City Roadster',
    category: 'master',
    difficulty: 'Hard',
    accent: '#2c5e50',
    subtitle: 'Spoked wheels and tubular frame.',
    art: [
      '..........###..',
      '...###.....#...',
      '....#......#...',
      '....########...',
      '....#.....##...',
      '...#.#...#.#...',
      '..#...#.#..#...',
      '.###...#...###.',
      '#...#..#..#...#',
      '#.#.#.###.#.#.#',
      '#...#.....#...#',
      '.###.......###.',
      '...............',
      '...............',
      '...............',
    ],
  },
];

export const PUZZLES = RAW_PUZZLES.map((item) => {
  const { width, height, rowClues, colClues } = computeCluesFromGrid(item.art);
  return {
    ...item,
    width,
    height,
    rowClues,
    colClues,
  };
});

export function getUtcDateKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyPuzzle(date = new Date()) {
  const dailyPool = PUZZLES.filter((p) => p.category === 'daily');
  const dayNumber = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000
  );
  const index = ((dayNumber % dailyPool.length) + dailyPool.length) % dailyPool.length;
  return {
    dateKey: getUtcDateKey(date),
    puzzle: dailyPool[index],
    dailyIndex: index,
    dailyTotal: dailyPool.length,
  };
}

export function getPuzzleById(id) {
  return PUZZLES.find((p) => p.id === id) || null;
}
