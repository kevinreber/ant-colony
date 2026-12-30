// Every battlefield. Lists hold one half of the map; the other half is mirrored through the centre, so it is always fair.
// block: [x, y, radius, kind]. Kinds are rock, water, cabbage, pot and more. food: [x, y, kind]. leaf: [x, y, amount] of a leafy plant. beetle: [x, y], with a large berry.
// gas: vents that fill with poison now and then. dragon: where fire-breathing dragonflies live. leapers: centipedes jump out of the lava.
// hill: [x, y, radius]. stream: points from the middle to an edge. ford: dry crossings, [x, y, radius].
// ice: [x, y, radius] of slippery ground. weather: what a shower is, snow or lava instead of rain. On a lava map the streams burn.
// trouble: what now and then strikes the middle ground, each kind in turn.
// treats: what sometimes drops in the middle ground.
// snap: [x, y] of a flytrap, or on the ice of a hole with a fish in it.
// fish: fish leap from the ponds. frog: [x, y] on the bank, where a frog sits.
// moon: low gravity, and aliens instead of spiders and beetles. fence: a pair of poles with lightning between them. robot: where one patrols.
// gnome: a statue that wakes when ants come close. fairy: flits about and slows ants with her dust.
// pit: [x, y] of a hidden antlion. mantis: guards the middle instead of the spider.
// Keep gaps between blocks wider than 50, and keep blocks away from the nests and the two flank points in ai.js. tests/ checks both.
import { WORLD } from './config.js';

// Every spot that matches p on the other sides of the map: turned half round for two colonies, or a quarter at a time for four. p itself comes first.
export function images(p) {
  const { x, y } = p, { w, h } = WORLD; return WORLD.four ? [p, { x: y, y: w - x }, { x: w - x, y: h - y }, { x: h - y, y: x }] : [p, { x: w - x, y: h - y }];
}
// The same turn for a step dx, dy.
export const spin = (dx, dy, i) => (!i ? { x: dx, y: dy } : !WORLD.four || i === 2 ? { x: -dx, y: -dy } : i === 1 ? { x: dy, y: -dx } : { x: -dy, y: dx });

const HOME = [[560, 1060, 'seeds'], [590, 1400, 'berry'], [170, 1010, 'seeds']];
const SAND = { base: '#dba45c', light: '255,214,140', dark: '176,108,52', grit: ['#c58a45', '#efc583', '#b3753a', '#f7d9a2', '#a56a38'], litter: 'leaves', grass: 46 };

export const MAPS = {
  meadow: {
    trouble: ['glass', 'bird'], theme: SAND, wasps: true, spider: true, biscuit: true,
    hill: [[430, 720, 115]], stream: [[1200, 800], [1060, 960], [1000, 1130], [1040, 1300], [1090, 1450], [1100, 1620]], ford: [[1200, 800, 105], [1003, 1155, 58], [1097, 1535, 55]], showers: true,
    pit: [[690, 1290]], centipede: true, fairy: [[1010, 760]],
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
    trouble: ['spray', 'bird'], theme: { base: '#b57a48', light: '222,160,100', dark: '120,70,36', grit: ['#8f5a30', '#d39a62', '#7d4b27', '#e0b27c', '#9c6638'], litter: 'leaves', grass: 60 }, biscuit: true,
    hill: [[430, 770, 115]], showers: true,
    pit: [[600, 880]], gnome: [[1060, 870], [860, 1340]],
    block: [[760, 1180, 58, 'cabbage'], [760, 960, 58, 'cabbage'], [760, 740, 58, 'cabbage'], [960, 1180, 58, 'cabbage'], [960, 960, 58, 'cabbage'], [960, 740, 58, 'cabbage'], [1160, 1180, 58, 'cabbage']],
    food: [...HOME, [860, 850, 'seeds'], [420, 560, 'berry'], [700, 280, 'seeds']],
    leaf: [[480, 970, 260], [760, 1300, 320], [1330, 1090, 700]],
    snap: [[843, 1071], [1149, 592]],
    treats: ['strawb', 'honey'],
    beetle: [[980, 1400]],
  },
  pond: {
    trouble: ['steps'], theme: { base: '#c2a866', light: '226,212,140', dark: '122,120,60', grit: ['#a08c4c', '#dccb8c', '#8d8a48', '#efe2ae', '#94743c'], litter: 'leaves', grass: 110 }, wasps: true,
    centre: [215, 'water'], fish: true, frog: [[1000, 1240], [985, 800]], fairy: [[820, 780]],
    hill: [[410, 690, 100]], stream: [[1180, 960], [1100, 1120], [1115, 1300], [1130, 1450], [1130, 1620]], ford: [[1108, 1225, 60], [1130, 1510, 55]], showers: true,
    block: [[620, 720, 95, 'water'], [1000, 1350, 80, 'water'], [800, 1010, 45], [240, 700, 50], [960, 260, 60]],
    food: [...HOME, [900, 1180, 'seeds'], [420, 520, 'berry'], [880, 600, 'seeds'], [1250, 1440, 'berry']],
    leaf: [[530, 910, 260], [760, 1230, 320], [1330, 1090, 700]],
    snap: [[660, 900], [983, 579]],
    treats: ['chip', 'candy'],
    beetle: [[1180, 1160]],
  },
  lawn: {
    trouble: ['mower', 'bird'], theme: { base: '#a3ad52', light: '206,214,120', dark: '88,120,46', grit: ['#7f9440', '#c6cc7c', '#6d8636', '#dcdc9c', '#8f8b48'], litter: 'petals', grass: 330 }, wasps: true, spider: true, biscuit: true,
    hill: [[430, 760, 112]], stream: [[1200, 800], [1060, 930], [980, 1050], [945, 1200], [880, 1340], [790, 1620]], ford: [[1200, 800, 105], [958, 1150, 58], [838, 1480, 55]], showers: true,
    pit: [[700, 930]], centipede: true, mantis: true, gnome: [[820, 620]],
    block: [[780, 1080, 55], [700, 740, 50], [1050, 480, 60], [1080, 1270, 65], [240, 620, 50]],
    food: [...HOME, [920, 900, 'seeds'], [420, 500, 'berry'], [700, 260, 'seeds'], [1420, 1440, 'seeds']],
    leaf: [[530, 910, 260], [760, 1230, 320], [1270, 1030, 700]],
    snap: [[577, 810], [1080, 673]],
    treats: ['popcorn', 'candy'],
    beetle: [[940, 1420]],
  },
  ice: {
    trouble: ['snow'], theme: { base: '#d3e2ec', light: '255,255,255', dark: '118,152,186', grit: ['#b4cbdc', '#ffffff', '#a3bfd4', '#eef6fb', '#c2d6e4'], litter: 'snow', grass: 26, blades: ['#7fa08c', '#a9c4b2', '#5f8672', '#dcebe4'] }, spider: true, biscuit: true,
    weather: 'snow', showers: true, hill: [[430, 740, 110]], ice: [[1200, 800, 240], [690, 960, 125], [930, 1370, 100]],
    block: [[620, 690, 62, 'pine'], [900, 600, 60, 'berg'], [980, 1110, 58, 'berg'], [780, 1190, 52, 'pine'], [250, 780, 46, 'pine'], [900, 270, 60, 'pine'], [1160, 1440, 58, 'berg']],
    food: [...HOME, [860, 960, 'seeds'], [420, 510, 'berry'], [700, 260, 'seeds'], [1230, 1230, 'berry']],
    leaf: [[530, 910, 260], [740, 1300, 320], [1330, 1090, 700]],
    snap: [[690, 960], [1086, 718], [902, 1400]],
    treats: ['icepop', 'cookie'], gnome: [[1040, 940]], fairy: [[900, 780]],
    beetle: [[1040, 1300]],
  },
  lava: {
    trouble: ['burst'], theme: { base: '#a87867', light: '214,162,140', dark: '66,36,42', grit: ['#7d5148', '#c79885', '#6a433f', '#d9ae9b', '#8c5b50'], litter: 'ash', grass: 0, blades: ['#4a3432', '#6b4a44', '#382625', '#7e5950'], bare: true }, spider: true, biscuit: true,
    weather: 'lava', showers: true, hill: [[450, 850, 110]], stream: [[1200, 800], [1085, 970], [1055, 1140], [1085, 1310], [1110, 1470], [1100, 1620]], ford: [[1200, 800, 110], [1060, 1205, 66], [1110, 1520, 58], [936, 842, 60], [868, 1372, 58]],
    more: [[[1085, 970], [980, 895], [895, 785], [850, 655]], [[1085, 1310], [1000, 1325], [900, 1350], [805, 1405], [725, 1480]]],
    gas: [[800, 850], [945, 1235], [1305, 1265]], dragon: [[1020, 650]], leapers: true, gnome: [[1290, 1330]], fairy: [[760, 760]],
    block: [[760, 1010, 66, 'magma'], [620, 690, 58, 'basalt'], [950, 560, 64, 'basalt'], [850, 1270, 50, 'basalt'], [250, 760, 45, 'basalt'], [900, 270, 58, 'magma'], [1260, 1150, 52, 'basalt']],
    food: [...HOME, [920, 1120, 'seeds'], [420, 520, 'berry'], [770, 520, 'seeds'], [1250, 1400, 'berry'], [1180, 1010, 'berry']],
    leaf: [[530, 910, 260], [740, 1230, 320], [1300, 1040, 700]],
    treats: ['chestnut', 'mallow'],
    beetle: [[985, 1465]],
  },
  moon: {
    trouble: ['ufo', 'meteor'], moon: true, theme: { base: '#9096a8', light: '208,214,232', dark: '44,48,74', grit: ['#747a90', '#b4bacb', '#666c84', '#cdd2e0', '#7f8599'], litter: 'moon', grass: 0, blades: ['#5a6a92', '#7c8cb8', '#46547a', '#9aaad2'], bare: true }, spider: true, biscuit: true,
    hill: [[430, 730, 112], [930, 1170, 80]],
    fence: [[660, 940], [980, 560]], robot: [[1030, 1010]],
    block: [[770, 1060, 70, 'lander'], [620, 700, 60, 'moonrock'], [900, 330, 58, 'moonrock'], [1130, 1300, 62, 'moonrock'], [250, 800, 46, 'moonrock'], [800, 1420, 44, 'moonrock']],
    food: [...HOME, [900, 920, 'seeds'], [420, 530, 'berry'], [720, 280, 'seeds'], [1260, 1440, 'berry']],
    leaf: [[530, 910, 260], [760, 1270, 320], [1320, 1090, 700]],
    treats: ['jelly', 'astro'],
    beetle: [[1000, 1420]],
  },
};

// What the battle screen says about each map.
export const MAP_ABOUT = {
  meadow: 'Open sand with a stream down the middle. A good all-round map to start on, if you can shoo the fairies away.',
  step: 'A small, quiet map with one hill in the center. No leaves, no night and nothing wild to worry about.',
  patch: 'Rows of cabbages make narrow lanes. A few walls and towers can hold off a big army, until someone comes along with the bug spray. And did that gnome just move?',
  pond: 'A pond fills the center, so armies march around it. Guard the stony crossings, and mind the fish and frogs near the bank.',
  lawn: 'Wide open grass with a praying mantis in the middle. Listen for the lawn mower, and get off its path.',
  ice: 'Ants run faster on the frozen ponds, but they slide. Mind the holes, the frosty gnomes and the fairies who freeze you to the spot.',
  lava: 'The hardest map. Lava runs everywhere, vents fill the air with poison gas, and the middle breathes fire. Even the spiders, gnomes and fairies burn. When the volcano rumbles, every crossing but the middle one floods.',
  moon: 'Everyone bounces along faster in the low gravity. Robots patrol with lasers, poles spark across the paths, and the locals can blink from place to place.',
};
export const MAP_NAMES = { meadow: 'Meadow', step: 'Front step', patch: 'Vegetable patch', pond: 'Pond', lawn: 'Great lawn', ice: 'Ice field', lava: 'Volcano', moon: 'The moon' };

// A map's lists at the size being played. On a large one, what stands near a nest keeps its distance from it, and everything else spreads out.
const plans = {};
export function plan(name) {
  const M = MAPS[name], s = WORLD.s, key = WORLD.size + name; if (plans[key]) return plans[key]; if (WORLD.four) return plans[key] = quarter(M); if (s === 1) return M;
  const far = ([x, y, ...rest]) => [x * s, y * s, ...rest], grown = by => ([x, y, r, ...rest]) => [x * s, y * s, r * by, ...rest];
  const near = ([x, y, ...rest]) => { const dx = x - 360, dy = y - 1240, t = Math.max(0, Math.min(1, (Math.hypot(dx, dy) - 330) / 270)), k = 1 + (s - 1) * t * t * (3 - 2 * t); return [360 * s + dx * k, 1240 * s + dy * k, ...rest]; };
  const P = { ...M }, all = (keys, how) => { for (const k of keys) if (M[k]) P[k] = M[k].map(how); };
  all(['food', 'leaf', 'snap', 'pit', 'gas', 'dragon', 'frog', 'fence', 'robot', 'gnome', 'fairy', 'beetle'], near); all(['stream'], far); all(['more'], l => l.map(far)); all(['ford'], grown(1.15)); all(['hill'], grown(1.2)); all(['ice'], grown(1.35));
  P.block = M.block.map(b => { const q = near(b); if (b[3] === 'water') q[2] *= 1.25; return q; }); if (M.centre) P.centre = [M.centre[0] * 1.3, M.centre[1]];
  return plans[key] = P;
}
// The same map for four: each colony gets one half of it, and the four halves lie around the middle like the sails of a windmill, all turned the same way.
// What stood past the middle line moves with the middle, and makes room if it lands on something of a neighbour's.
function quarter(M) {
  const c = WORLD.w / 2, mid = ([x, y, ...rest]) => [x - 1200 + c, y - 800 + c, ...rest], side = p => (p[0] >= 1200 ? mid(p) : [p[0], p[1] + WORLD.h - 1600, ...p.slice(2)]), P = { ...M };
  for (const k of ['food', 'leaf', 'snap', 'pit', 'gas', 'dragon', 'frog', 'fence', 'robot', 'gnome', 'fairy', 'beetle', 'hill', 'ford', 'ice', 'block']) if (M[k]) P[k] = M[k].map(side);
  if (M.more) P.more = M.more.map(l => l.map(side));
  if (M.stream) { const a = mid(M.stream[0]), rest = M.stream.slice(1).map(side), b = rest[0]; P.stream = [a, [a[0] + (b[0] - a[0]) * 0.22, a[1] + (b[1] - a[1]) * 0.36], [a[0] + (b[0] - a[0]) * 0.62, a[1] + (b[1] - a[1]) * 0.7], ...rest]; }
  const kept = [], clear = (r, gap) => ([x, y, own]) => { const R = r || own, L = images({ x, y }); if (L.some((q, i) => kept.some(k => Math.hypot(k.x - q.x, k.y - q.y) < k.r + R + gap) || (i && Math.hypot(q.x - x, q.y - y) < R * 2 + gap))) return false; kept.push(...L.map(q => ({ ...q, r: R }))); return true; };
  if (M.centre) kept.push({ x: c, y: c, r: M.centre[0] });
  P.block = P.block.filter(clear(0, 50)); P.food = P.food.filter(clear(28, 40)); if (P.leaf) P.leaf = P.leaf.filter(clear(30, 20)); return P;
}
const turned = list => images({ x: 0, y: 0 }).slice(1).map((_, i) => list.map(([x, y, ...rest]) => { const q = images({ x, y })[i + 1]; return [q.x, q.y, ...rest]; }));
// The full terrain of a map: both halves of the hills and crossings, and each stream as a smooth line of points.
const done = {};
export function terrain(name) {
  const key = WORLD.size + name; if (done[key]) return done[key];
  const M = plan(name), both = l => (l || []).flatMap(p => (p[0] === WORLD.w / 2 && p[1] === WORLD.h / 2 ? [p] : [p, ...turned([p]).flat()])), streams = [];
  // more: side branches of the main stream.
  for (const P of M.stream ? [M.stream, ...(M.more || [])] : []) {
    const line = [];
    for (let i = 0; i < P.length - 1; i++) {
      const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
      for (let k = 0; k < 10; k++) { const t = k / 10, f = n => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t); line.push([f(0), f(1)]); }
    }
    line.push(P[P.length - 1]); streams.push(line, ...turned(line));
  }
  return done[key] = { hills: both(M.hill), fords: both(M.ford), ice: both(M.ice), streams };
}
