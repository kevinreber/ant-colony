// Every battlefield. Lists hold one half of the map; the other half is mirrored through the centre, so it is always fair.
// block: [x, y, radius, kind]. Kinds are rock, water, cabbage, pot and stump. food: [x, y, kind]. leaf: [x, y, amount] of a leafy plant. beetle: [x, y], with a large berry.
// gas: vents that fill with poison now and then. dragon: where fire-breathing dragonflies live. leapers: centipedes jump out of the lava.
// hill: [x, y, radius]. stream: points from the middle to an edge. ford: dry crossings, [x, y, radius].
// ice: [x, y, radius] of slippery ground. weather: what a shower is, snow or lava instead of rain. On a lava map the streams burn.
// trouble: what now and then strikes the middle ground: a magnifying glass, footsteps, snowballs or lava bursts.
// birds: a bird takes turns with that trouble.
// treats: what sometimes drops in the middle ground.
// snap: [x, y] of a flytrap, or on the ice of a hole with a fish in it.
// fish: fish leap from the ponds. frog: [x, y] on the bank, where a frog sits.
// pit: [x, y] of a hidden antlion. mantis: guards the middle instead of the spider.
// Keep gaps between blocks wider than 50, and keep blocks away from the nests and the two flank points in ai.js. tests/ checks both.
const HOME = [[560, 1060, 'seeds'], [590, 1400, 'berry'], [170, 1010, 'seeds']];
const SAND = { base: '#dba45c', light: '255,214,140', dark: '176,108,52', grit: ['#c58a45', '#efc583', '#b3753a', '#f7d9a2', '#a56a38'], litter: 'leaves', grass: 46 };

export const MAPS = {
  meadow: {
    trouble: 'glass', birds: true, theme: SAND, wasps: true, spider: true, biscuit: true,
    hill: [[430, 720, 115]], stream: [[1200, 800], [1060, 960], [1000, 1130], [1040, 1300], [1090, 1450], [1100, 1620]], ford: [[1200, 800, 105], [1003, 1155, 58], [1097, 1535, 55]], showers: true,
    pit: [[690, 1290]], centipede: true,
    block: [[780, 1090, 62], [640, 700, 74], [1010, 590, 50], [1150, 1240, 70], [290, 850, 44], [980, 240, 58], [130, 470, 60], [780, 1460, 40]],
    food: [...HOME, [920, 900, 'seeds'], [400, 540, 'berry'], [720, 300, 'seeds'], [1420, 1450, 'seeds']],
    leaf: [[530, 910, 260], [820, 1210, 320], [1320, 1100, 700]],
    snap: [[637, 850], [1197, 505]],
    treats: ['candy', 'cookie'],
    beetle: [[960, 1380]],
  },
  step: {
    theme: { ...SAND, base: '#e3b878', light: '255,232,180', dark: '196,140,84', grass: 26 }, calm: true, biscuit: true,
    hill: [[1200, 800, 150]],
    block: [[820, 1000, 70, 'pot'], [560, 760, 50], [1060, 420, 60], [1000, 1330, 60, 'pot'], [250, 650, 45]],
    food: [...HOME, [940, 820, 'seeds'], [420, 520, 'berry'], [1180, 1080, 'berry']],
    beetle: [],
  },
  patch: {
    trouble: 'glass', birds: true, theme: { base: '#b57a48', light: '222,160,100', dark: '120,70,36', grit: ['#8f5a30', '#d39a62', '#7d4b27', '#e0b27c', '#9c6638'], litter: 'leaves', grass: 60 }, biscuit: true,
    hill: [[430, 770, 115]], showers: true,
    pit: [[600, 880]],
    block: [[760, 1180, 58, 'cabbage'], [760, 960, 58, 'cabbage'], [760, 740, 58, 'cabbage'], [960, 1180, 58, 'cabbage'], [960, 960, 58, 'cabbage'], [960, 740, 58, 'cabbage'], [1160, 1180, 58, 'cabbage']],
    food: [...HOME, [860, 850, 'seeds'], [420, 560, 'berry'], [700, 280, 'seeds']],
    leaf: [[480, 970, 260], [760, 1300, 320], [1330, 1090, 700]],
    snap: [[843, 1071], [1149, 592]],
    treats: ['strawb', 'honey'],
    beetle: [[980, 1400]],
  },
  pond: {
    trouble: 'steps', theme: { base: '#c2a866', light: '226,212,140', dark: '122,120,60', grit: ['#a08c4c', '#dccb8c', '#8d8a48', '#efe2ae', '#94743c'], litter: 'leaves', grass: 110 }, wasps: true,
    centre: [215, 'water'], fish: true, frog: [[1000, 1240], [985, 800]],
    hill: [[410, 690, 100]], stream: [[1180, 960], [1100, 1120], [1115, 1300], [1130, 1450], [1130, 1620]], ford: [[1108, 1225, 60], [1130, 1510, 55]], showers: true,
    block: [[620, 720, 95, 'water'], [1000, 1350, 80, 'water'], [800, 1010, 45], [240, 700, 50], [960, 260, 60]],
    food: [...HOME, [900, 1180, 'seeds'], [420, 520, 'berry'], [880, 600, 'seeds'], [1250, 1440, 'berry']],
    leaf: [[530, 910, 260], [760, 1230, 320], [1330, 1090, 700]],
    snap: [[660, 900], [983, 579]],
    treats: ['chip', 'candy'],
    beetle: [[1180, 1160]],
  },
  roses: {
    trouble: 'glass', theme: { base: '#c98f68', light: '244,190,160', dark: '150,84,62', grit: ['#ad7150', '#e6b592', '#95593c', '#f4d2b8', '#a4664a'], litter: 'petals', grass: 50 }, wasps: true, spider: true, biscuit: true,
    hill: [[470, 810, 110]], showers: true,
    pit: [[640, 1150]], centipede: true,
    block: [[700, 880, 80, 'pot'], [1010, 1150, 80, 'pot'], [1010, 640, 70, 'pot'], [480, 560, 60, 'pot'], [900, 330, 55], [760, 1440, 45]],
    food: [...HOME, [860, 1010, 'seeds'], [800, 620, 'berry'], [250, 760, 'seeds'], [1270, 1410, 'berry']],
    leaf: [[530, 910, 260], [770, 1240, 320], [1330, 1090, 700]],
    snap: [[1155, 425]],
    treats: ['honey', 'strawb'],
    beetle: [[1000, 1400]],
  },
  stump: {
    trouble: 'steps', theme: { base: '#a87c50', light: '206,160,108', dark: '92,62,36', grit: ['#80592f', '#c79c68', '#6d4926', '#dcb684', '#8f6a3c'], litter: 'leaves', grass: 70 }, wasps: true,
    centre: [180, 'stump'],
    hill: [[790, 820, 92]], showers: true,
    centipede: true,
    block: [[700, 980, 60], [620, 680, 65], [1000, 1260, 60], [900, 380, 55], [260, 780, 45]],
    food: [...HOME, [880, 1100, 'seeds'], [400, 500, 'berry'], [860, 640, 'berry'], [1240, 1400, 'seeds']],
    leaf: [[530, 910, 260], [760, 1230, 320], [1330, 1090, 700]],
    snap: [[616, 842], [1016, 615]],
    treats: ['acorn', 'cookie'],
    beetle: [[1150, 1120]],
  },
  lawn: {
    trouble: 'glass', birds: true, theme: { base: '#a3ad52', light: '206,214,120', dark: '88,120,46', grit: ['#7f9440', '#c6cc7c', '#6d8636', '#dcdc9c', '#8f8b48'], litter: 'petals', grass: 330 }, wasps: true, spider: true, biscuit: true,
    hill: [[430, 760, 112]], stream: [[1200, 800], [1060, 930], [980, 1050], [945, 1200], [880, 1340], [790, 1620]], ford: [[1200, 800, 105], [958, 1150, 58], [838, 1480, 55]], showers: true,
    pit: [[700, 930]], centipede: true, mantis: true,
    block: [[780, 1080, 55], [700, 740, 50], [1050, 480, 60], [1080, 1270, 65], [240, 620, 50]],
    food: [...HOME, [920, 900, 'seeds'], [420, 500, 'berry'], [700, 260, 'seeds'], [1420, 1440, 'seeds']],
    leaf: [[530, 910, 260], [760, 1230, 320], [1270, 1030, 700]],
    snap: [[577, 810], [1080, 673]],
    treats: ['popcorn', 'candy'],
    beetle: [[940, 1420]],
  },
  ice: {
    trouble: 'snow', theme: { base: '#d3e2ec', light: '255,255,255', dark: '118,152,186', grit: ['#b4cbdc', '#ffffff', '#a3bfd4', '#eef6fb', '#c2d6e4'], litter: 'snow', grass: 26, blades: ['#7fa08c', '#a9c4b2', '#5f8672', '#dcebe4'] }, spider: true, biscuit: true,
    weather: 'snow', showers: true, hill: [[430, 740, 110]], ice: [[1200, 800, 240], [690, 960, 125], [930, 1370, 100]],
    block: [[620, 690, 62, 'pine'], [900, 600, 60, 'berg'], [980, 1110, 58, 'berg'], [780, 1190, 52, 'pine'], [250, 780, 46, 'pine'], [900, 270, 60, 'pine'], [1160, 1440, 58, 'berg']],
    food: [...HOME, [860, 960, 'seeds'], [420, 510, 'berry'], [700, 260, 'seeds'], [1230, 1230, 'berry']],
    leaf: [[530, 910, 260], [740, 1300, 320], [1330, 1090, 700]],
    snap: [[690, 960], [1086, 718], [902, 1400]],
    treats: ['icepop', 'cookie'],
    beetle: [[1040, 1300]],
  },
  lava: {
    trouble: 'burst', theme: { base: '#a87867', light: '214,162,140', dark: '66,36,42', grit: ['#7d5148', '#c79885', '#6a433f', '#d9ae9b', '#8c5b50'], litter: 'ash', grass: 0, blades: ['#4a3432', '#6b4a44', '#382625', '#7e5950'], bare: true }, spider: true, biscuit: true,
    weather: 'lava', showers: true, hill: [[450, 850, 110]], stream: [[1200, 800], [1085, 970], [1055, 1140], [1085, 1310], [1110, 1470], [1100, 1620]], ford: [[1200, 800, 110], [1060, 1205, 66], [1110, 1520, 58], [936, 842, 60], [868, 1372, 58]],
    more: [[[1085, 970], [980, 895], [895, 785], [850, 655]], [[1085, 1310], [1000, 1325], [900, 1350], [805, 1405], [725, 1480]]],
    gas: [[800, 850], [945, 1235], [1305, 1265]], dragon: [[1020, 650]], leapers: true,
    block: [[760, 1010, 66, 'magma'], [620, 690, 58, 'basalt'], [950, 560, 64, 'basalt'], [850, 1270, 50, 'basalt'], [250, 760, 45, 'basalt'], [900, 270, 58, 'magma'], [1260, 1150, 52, 'basalt']],
    food: [...HOME, [920, 1120, 'seeds'], [420, 520, 'berry'], [770, 520, 'seeds'], [1250, 1400, 'berry'], [1180, 1010, 'berry']],
    leaf: [[530, 910, 260], [740, 1230, 320], [1300, 1040, 700]],
    treats: ['chestnut', 'mallow'],
    beetle: [[985, 1465]],
  },
};

// What the battle screen says about each map.
export const MAP_ABOUT = {
  meadow: 'Open sand with a stream down the middle. A good all-round map to start on.',
  step: 'A small, quiet map with one hill in the center. No leaves, no night and nothing wild to worry about.',
  patch: 'Rows of cabbages make narrow lanes. A few walls and towers can hold off a big army.',
  pond: 'A pond fills the center, so armies march around it. Guard the stony crossings, and mind the fish and frogs near the bank.',
  roses: 'Big flower pots break up the ground and hide what is coming. Good for ambushes.',
  stump: 'An old tree stump blocks the center, with a hill close beside it on each side.',
  lawn: 'Wide open grass with a stream across it, and a praying mantis guarding the middle.',
  ice: 'Ants run faster on the frozen ponds, but they slide. Mind the holes.',
  lava: 'The hardest map. Lava runs everywhere, vents fill the air with poison gas, and the middle breathes fire. When the volcano rumbles, every crossing but the middle one floods.',
};
export const MAP_NAMES = { meadow: 'Meadow', step: 'Front step', patch: 'Vegetable patch', pond: 'Pond', roses: 'Rose bed', stump: 'Old stump', lawn: 'Great lawn', ice: 'Ice field', lava: 'Volcano' };

const turned = list => list.map(([x, y, ...rest]) => [2400 - x, 1600 - y, ...rest]);
// The full terrain of a map: both halves of the hills and crossings, and each stream as a smooth line of points.
const done = {};
export function terrain(name) {
  if (done[name]) return done[name];
  const M = MAPS[name], both = l => (l || []).flatMap(p => (p[0] === 1200 && p[1] === 800 ? [p] : [p, ...turned([p])])), streams = [];
  // more: side branches of the main stream.
  for (const P of M.stream ? [M.stream, ...(M.more || [])] : []) {
    const line = [];
    for (let i = 0; i < P.length - 1; i++) {
      const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
      for (let k = 0; k < 10; k++) { const t = k / 10, f = n => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); line.push([f(0), f(1)]); }
    }
    line.push(P[P.length - 1]); streams.push(line, turned(line));
  }
  return done[name] = { hills: both(M.hill), fords: both(M.ford), ice: both(M.ice), streams };
}
