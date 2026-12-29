// Every battlefield. Lists hold one half of the map; the other half is mirrored through the centre, so it is always fair.
// block: [x, y, radius, kind]. Kinds are rock, water, cabbage, pot and stump. food: [x, y, kind]. beetle: [x, y], with a large berry.
// Keep gaps between blocks wider than 50, and keep blocks away from the nests and the two flank points in ai.js. tests/ checks both.
const HOME = [[560, 1060, 'seeds'], [590, 1400, 'berry'], [170, 1010, 'seeds']];
const SAND = { base: '#dba45c', light: '255,214,140', dark: '176,108,52', grit: ['#c58a45', '#efc583', '#b3753a', '#f7d9a2', '#a56a38'], litter: 'leaves', grass: 46 };

export const MAPS = {
  meadow: {
    theme: SAND, wasps: true, spider: true, biscuit: true,
    block: [[780, 1090, 62], [640, 700, 74], [1010, 590, 50], [1150, 1240, 70], [290, 850, 44], [980, 240, 58], [130, 470, 60], [780, 1460, 40]],
    food: [...HOME, [920, 900, 'seeds'], [400, 540, 'berry'], [720, 300, 'seeds'], [1420, 1450, 'seeds']],
    beetle: [[960, 1380]],
  },
  step: {
    theme: { ...SAND, base: '#e3b878', light: '255,232,180', dark: '196,140,84', grass: 26 }, biscuit: true,
    block: [[820, 1000, 70, 'pot'], [560, 760, 50], [1060, 420, 60], [1000, 1330, 60, 'pot'], [250, 650, 45]],
    food: [...HOME, [940, 820, 'seeds'], [420, 520, 'berry'], [1180, 1080, 'berry']],
    beetle: [],
  },
  patch: {
    theme: { base: '#b57a48', light: '222,160,100', dark: '120,70,36', grit: ['#8f5a30', '#d39a62', '#7d4b27', '#e0b27c', '#9c6638'], litter: 'leaves', grass: 60 }, biscuit: true,
    block: [[760, 1180, 58, 'cabbage'], [760, 960, 58, 'cabbage'], [760, 740, 58, 'cabbage'], [960, 1180, 58, 'cabbage'], [960, 960, 58, 'cabbage'], [960, 740, 58, 'cabbage'], [1160, 1180, 58, 'cabbage']],
    food: [...HOME, [860, 850, 'seeds'], [420, 560, 'berry'], [700, 280, 'seeds']],
    beetle: [[980, 1400]],
  },
  pond: {
    theme: { base: '#c2a866', light: '226,212,140', dark: '122,120,60', grit: ['#a08c4c', '#dccb8c', '#8d8a48', '#efe2ae', '#94743c'], litter: 'leaves', grass: 110 }, wasps: true,
    centre: [215, 'water'],
    block: [[620, 720, 95, 'water'], [1000, 1350, 80, 'water'], [800, 1010, 45], [240, 700, 50], [960, 260, 60]],
    food: [...HOME, [900, 1180, 'seeds'], [420, 520, 'berry'], [880, 600, 'seeds'], [1250, 1440, 'berry']],
    beetle: [[1180, 1160]],
  },
  roses: {
    theme: { base: '#c98f68', light: '244,190,160', dark: '150,84,62', grit: ['#ad7150', '#e6b592', '#95593c', '#f4d2b8', '#a4664a'], litter: 'petals', grass: 50 }, wasps: true, spider: true, biscuit: true,
    block: [[700, 880, 80, 'pot'], [1010, 1150, 80, 'pot'], [1010, 640, 70, 'pot'], [480, 560, 60, 'pot'], [900, 330, 55], [760, 1440, 45]],
    food: [...HOME, [860, 1010, 'seeds'], [800, 620, 'berry'], [250, 760, 'seeds'], [1270, 1410, 'berry']],
    beetle: [[1000, 1400]],
  },
  stump: {
    theme: { base: '#a87c50', light: '206,160,108', dark: '92,62,36', grit: ['#80592f', '#c79c68', '#6d4926', '#dcb684', '#8f6a3c'], litter: 'leaves', grass: 70 }, wasps: true,
    centre: [180, 'stump'],
    block: [[700, 980, 60], [620, 680, 65], [1000, 1260, 60], [900, 380, 55], [260, 780, 45]],
    food: [...HOME, [880, 1100, 'seeds'], [400, 500, 'berry'], [860, 640, 'berry'], [1240, 1400, 'seeds']],
    beetle: [[1150, 1120]],
  },
  lawn: {
    theme: { base: '#a3ad52', light: '206,214,120', dark: '88,120,46', grit: ['#7f9440', '#c6cc7c', '#6d8636', '#dcdc9c', '#8f8b48'], litter: 'petals', grass: 330 }, wasps: true, spider: true, biscuit: true,
    block: [[780, 1080, 55], [700, 740, 50], [1050, 480, 60], [1080, 1270, 65], [240, 620, 50]],
    food: [...HOME, [920, 900, 'seeds'], [420, 500, 'berry'], [700, 260, 'seeds'], [1420, 1440, 'seeds']],
    beetle: [[940, 1420]],
  },
};
