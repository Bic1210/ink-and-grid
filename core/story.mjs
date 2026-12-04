import { computeCluesFromGrid } from './puzzles.mjs';
import { buildAssistedQrPuzzle } from './qr.mjs';

export const ARCHIVE_PUBLIC_URL = 'https://bic1210.github.io/nonogram-makefun-submission/a.html';

const RAW_CH1 = {
  id: 'story-ch1-gate',
  chapter: 1,
  chapterRoman: 'I',
  chapterName: 'The Awakening',
  title: 'The First Gate',
  category: 'story',
  difficulty: 'Chapter I',
  subtitle: 'A quiet threshold. Five rows, five columns.',
  completionQuote: '“The first door opens not with a key, but with understanding.”',
  paletteKey: 'ch1',
  art: [
    '..#..',
    '.###.',
    '##.##',
    '##.##',
    '##.##',
  ],
};

const RAW_CH2 = {
  id: 'story-ch2-city',
  chapter: 2,
  chapterRoman: 'II',
  chapterName: 'The Lost City',
  title: 'Citadel Plan',
  category: 'story',
  difficulty: 'Chapter II',
  subtitle: 'Every filled stone raises a wall. Every blank becomes water.',
  completionQuote: '“Flat ink remembers the height of the towers.”',
  paletteKey: 'ch2',
  art: [
    '....###...',
    '...#####..',
    '..##...##.',
    '.###...###',
    '.##.###.##',
    '.##.###.##',
    '####...###',
    '.###...##.',
    '..######..',
    '...####...',
  ],
  beacons: [
    { id: 'beacon-1', name: 'North Spire', r: 1, c: 4, elevation: 3 },
    { id: 'beacon-2', name: 'Crown Keep', r: 4, c: 4, elevation: 7 },
    { id: 'beacon-3', name: 'West Bastion', r: 7, c: 2, elevation: 4 },
  ],
  cipher: '374',
};

function finalizePuzzle(raw) {
  const { width, height, rowClues, colClues } = computeCluesFromGrid(raw.art);
  return { ...raw, width, height, rowClues, colClues };
}

let cachedCh3 = null;
export function getStoryChapters() {
  if (!cachedCh3) {
    cachedCh3 = {
      ...buildAssistedQrPuzzle(ARCHIVE_PUBLIC_URL, 36),
      chapter: 3,
      chapterRoman: 'III',
      chapterName: 'The Hidden Archive',
      completionQuote: '“Beyond the last module lies the architect’s signature.”',
      paletteKey: 'ch3',
      localArchiveHref: './archive.html',
    };
  }
  return [
    finalizePuzzle(RAW_CH1),
    finalizePuzzle(RAW_CH2),
    cachedCh3,
  ];
}

export const CHAPTER_PALETTES = {
  ch1: {
    bg: '#F6F0E4',
    bgAlt: '#EED9CC',
    surface: '#FAF5EC',
    ink: '#23252A',
    muted: '#6B6660',
    accent: '#D4735E',
    secondary: '#7D9B84',
    rule: '#DFD4C4',
    stone: '#2E3138',
  },
  ch2: {
    bg: '#EFE8DA',
    bgAlt: '#D8E3DF',
    surface: '#F7F2E8',
    ink: '#1E2A2B',
    muted: '#526566',
    accent: '#C56B52',
    secondary: '#6D9C98',
    rule: '#CBD4CE',
    stone: '#2C5456',
  },
  ch3: {
    bg: '#F2EEF7',
    bgAlt: '#D9E2EC',
    surface: '#FAF7FC',
    ink: '#24212B',
    muted: '#655E72',
    accent: '#5A4E6E',
    secondary: '#C98A95',
    rule: '#D8D0E3',
    stone: '#24212B',
  },
};
