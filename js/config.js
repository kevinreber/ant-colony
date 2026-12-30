// Every balance number lives here, so tuning never means digging through the simulation.
export const WORLD = { w: 2400, h: 1600 };
export const STEP = 1 / 30;
export const FOG_CELL = 40;
export const TRAIL_CELL = 30;
export const PLAYER = 0;
export const RIVAL = 1;
export const WILD = 2;

export const UNITS = {
  worker:  { name: 'Worker',  hp: 22,  dmg: 3,  cd: 0.8, range: 6,   speed: 66, r: 7,  sight: 170, aggro: 0,   cost: 10, hatch: 4.5, carry: 5 },
  soldier: { name: 'Soldier', hp: 70,  dmg: 8,  cd: 0.8, range: 7,   speed: 58, r: 10, sight: 190, aggro: 150, cost: 30, hatch: 7, needs: 'den' },
  spitter: { name: 'Spitter', hp: 34,  dmg: 8,  cd: 1.1, range: 120, speed: 54, r: 9,  sight: 210, aggro: 175, cost: 45, hatch: 9, needs: 'acid' },
  major:   { name: 'Major',   hp: 260, dmg: 20, cd: 1,   range: 9,   speed: 46, r: 15, sight: 190, aggro: 150, cost: 110, hatch: 15, needsAge: 2 },
  spider:  { name: 'Spider',  hp: 520, dmg: 20, cd: 0.7, range: 10,  speed: 84, r: 26, sight: 0,   aggro: 150, cost: 0,  hatch: 0 },
  beetle:  { name: 'Beetle',  hp: 260, dmg: 13, cd: 1.1, range: 8,   speed: 48, r: 20, sight: 0,   aggro: 95,  cost: 0,  hatch: 0, armor: 0.4 },
  antlion: { name: 'Antlion', hp: 280, dmg: 17, cd: 0.9, range: 62,  speed: 0,  r: 17, sight: 0,   aggro: 62,  cost: 0,  hatch: 0, armor: 0.6 },
  mantis:  { name: 'Mantis',  hp: 1000, dmg: 42, cd: 1.3, range: 30, speed: 42, r: 26, sight: 0,   aggro: 170, cost: 0,  hatch: 0, armor: 0.8, turn: 1.7 },
  centipede: { name: 'Centipede', hp: 800, dmg: 20, cd: 0.65, range: 9, speed: 50, r: 19, sight: 0, aggro: 105, cost: 0, hatch: 0, armor: 0.7 },
  wasp:    { name: 'Wasp',    hp: 45,  dmg: 6,  cd: 1.1,   range: 6,   speed: 95, r: 15, sight: 0,  aggro: 420, cost: 0,  hatch: 0, armor: 0.6, flies: true },
};

// The colony's ages. Growing into one uses the diggers, so nothing else can be dug meanwhile.
export const AGES = [
  { name: 'Burrow' },
  { name: 'Mound', cost: 150, time: 20, gains: 'Every ant is 15% tougher. Acid pit, stone gate and second-level chambers unlocked' },
  { name: 'Great hill', cost: 380, time: 30, gains: 'Every ant is tougher again. Majors and the last chamber levels unlocked' },
];
export const AGE_HP = 0.15; // extra health per age
export const AGE_NEST_HP = 500;

// age: the age each level needs.
export const CHAMBERS = {
  larder:  { name: 'Larder',      cost: [40, 80, 120, 160], time: [10, 14, 18, 22], age: [0, 0, 1, 2], does: ['Room for 15 more ants', 'Room for 15 more ants', 'Room for 15 more ants', 'Room for 15 more ants'] },
  nursery: { name: 'Nursery',     cost: [60, 110, 170],     time: [14, 18, 24], age: [0, 1, 2], does: ['Eggs hatch 50% faster', 'Eggs hatch twice as fast', 'Eggs hatch 2.5 times as fast'] },
  den:     { name: 'Soldier den', cost: [60, 130, 200],     time: [12, 18, 24], age: [0, 1, 2], does: ['Lets you hatch soldiers', 'Soldiers bite 25% harder', 'Soldiers bite 50% harder'] },
  acid:    { name: 'Acid pit',    cost: [100, 160],         time: [16, 22], age: [1, 2], does: ['Lets you hatch spitters, who fight from range', 'Spitters reach 30% further'] },
  gate:    { name: 'Stone gate',  cost: [80, 150],          time: [14, 20], age: [1, 2], does: ['Nest is tougher and spits acid at attackers', 'Nest is tougher still and spits twice as fast'] },
};

export const NEST = { hp: 3200, gateHp: 1000, dmg: 13, gateDmg: 9, cd: 0.7, reach: 120, r: 46, sight: 330, regen: 4, cap: 20, larderCap: 15, spit: { range: 240, dmg: 8, cd: 1.3 }, repair: 4 };

// Powers the queen can use, each on its own timer.
export const POWERS = {
  frenzy: { name: 'Rally scent', age: 0, cool: 60, lasts: 10, does: 'Fighters move 35% faster and bite 25% harder for 10 seconds' },
  alarm:  { name: 'Alarm call',  age: 0, cool: 50, lasts: 9,  does: 'Workers run home, where nothing can hurt them, and the nest bites twice as fast for 9 seconds' },
  brood:  { name: 'Quick hatch', age: 1, cool: 90, lasts: 0,  does: 'Every egg in line hatches at once' },
  rain:   { name: 'Acid rain',   age: 2, cool: 80, lasts: 6,  does: 'Burns every enemy in the spot you pick for 6 seconds', r: 115, dps: 18 },
};
export const FRENZY = { speed: 1.35, dmg: 1.25 };

// Things workers can build. Your own ants climb over them, and enemy workers slip past, but enemy fighters must break through.
export const BUILDS = {
  wall:  { name: 'Wall',  age: 0, cost: 12, time: 5,  hp: 300, r: 17, max: 48, does: 'Stops enemy fighters until they break it. Your own ants climb over' },
  tower: { name: 'Tower', age: 1, cost: 90, time: 18, hp: 480, r: 23, max: 5, range: 190, dmg: 9, cd: 1.1, sight: 230, does: 'Spits acid at enemies that come near' },
  nest:  { name: 'New nest', age: 1, cost: 220, time: 55, hp: 1300, r: 38, max: 2, sight: 270, room: 15, reach: 95, dmg: 10, does: 'A second home. Workers drop food here, one more egg hatches at a time, and it holds 15 more ants' },
};
// Chambers that stand beside the home nest once dug. at: the direction, measured from the way the colony faces.
// Losing one costs a level of that chamber.
export const HOUSES = {
  den:     { at: -1.4, r: 33, hp: 560 },
  acid:    { at: 1.4, r: 31, hp: 480 },
  nursery: { at: 2.2, r: 32, hp: 480 },
  larder:  { at: -2.2, r: 34, hp: 520 },
};
export const HOUSE = { far: 186, perLevel: 140, mend: 6, fromNest: 400 };
export const BUILD = { gap: 29, fromFoe: 440, fromNest: 95, repair: 22 };

// Hills: slow to climb, but ants on top see further and hit harder than anyone below. Streams: slow to wade.
export const TERRAIN = { slope: 0.75, high: 1.2, sight: 1.35, wade: 0.55, flood: 0.38, stream: 27 };
// Showers fall on the whole map. Scent washes away, streams swell and nothing can fly.
export const SHOWER = { first: 170, every: 165, lasts: 30, wash: 9 };

// Studied one at a time, without keeping the diggers busy.
export const RESEARCH = {
  attack: { name: 'Sharper bites',  cost: [80, 150, 240], time: [25, 35, 45], age: [0, 1, 2], does: ['All your ants hit 10% harder', 'All your ants hit 20% harder', 'All your ants hit 30% harder'] },
  armor:  { name: 'Thicker shells', cost: [80, 150, 240], time: [25, 35, 45], age: [0, 1, 2], does: ['Workers and fighters take 8% less damage', 'Workers and fighters take 16% less damage', 'Workers and fighters take 24% less damage'] },
  legs:   { name: 'Quicker legs',   cost: [80, 150, 240], time: [25, 35, 45], age: [0, 1, 2], does: ['Workers and fighters walk 6% faster', 'Workers and fighters walk 12% faster', 'Workers and fighters walk 18% faster'] },
  forage: { name: 'Bigger loads',   cost: [90, 180],      time: [25, 40],     age: [0, 1],    does: ['Workers carry one more piece each trip', 'Workers carry two more pieces each trip'] },
  wings:  { name: 'Wings',          cost: [260],          time: [45],         age: [2],       does: ['Soldiers can fly over walls, rocks and water for a short time'] },
  cloak:  { name: 'Scent cloak',    cost: [220],          time: [45],         age: [2],       does: ['Any of your ants can hide for a short time. Nothing can see or attack them until they bite'] },
};
export const STUDY = { attack: 0.1, armor: 0.08, legs: 0.06 };

// One special move for each kind of fighter, each ant on its own timer.
export const MOVES = {
  fly:   { name: 'Fly',        by: 'soldier', cool: 45, lasts: 10, speed: 1.7, research: 'wings', does: 'Soldiers fly over anything for 10 seconds, and only acid can hit them. They land to fight' },
  burst: { name: 'Acid burst', by: 'spitter', cool: 18, r: 48, does: 'Each spitter\'s next shot splashes everyone near its target' },
  slam:  { name: 'Slam',       by: 'major',   cool: 20, r: 80, dmg: 32, does: 'Majors hit every enemy around them and knock them back' },
  hide:  { name: 'Hide',       by: 'any',     cool: 45, lasts: 12, research: 'cloak', does: 'Ants vanish for 12 seconds. Nothing can see or attack them, until they bite' },
};

// What sets each kind of colony apart. Numbers multiply the ones in UNITS and NEST.
export const KINDS = {
  black:   { name: 'black ants', adj: 'black', hp: 1, speed: 1, cost: 1, nest: 1 },
  red:     { name: 'red ants', adj: 'red', hp: 1, speed: 1, cost: 1, nest: 1, note: 'Quick, just like you' },
  termite: { name: 'termites', adj: 'termite', hp: 1.3, speed: 0.85, cost: 1.12, nest: 1.25, note: 'Slow but tough, in a clay fortress' },
  fire:    { name: 'fire ants', adj: 'fire ant', hp: 0.78, speed: 1.12, cost: 0.76, nest: 0.9, cap: 1.25, wave: 1.35, note: 'Weak alone, but cheap, fast and many' },
};

// Wild insects guard a spot. armor is the share of a bite that gets through; acid ignores it.
export const GUARD = {
  spider: { near: 210, chase: 270, drop: 'carcass' },
  beetle: { near: 130, chase: 190, drop: 'meat' },
  mantis: { near: 230, chase: 290, drop: 'mantis' },
  antlion: { near: 95, chase: 105, drop: 'meat' },
  centipede: { drop: 'feast' },
};

// An antlion lies hidden under a pit of loose sand. Workers know to walk around it.
export const PIT = { r: 72, slow: 0.5, pull: 16 };
// A centipede crosses the map through the middle, so it is as near to one nest as to the other.
export const CROSSING = { first: 300, every: 230, stay: 130 };

// Wasps hit both colonies at once, in equal numbers, so a raid never decides who is ahead by luck.
export const RAID = { first: 300, every: 180, warn: 10, size: 2, max: 4, stay: 18 };

export const FOODS = {
  seeds:   { name: 'Seeds', amount: 200, r: 26 },
  berry:   { name: 'Berry', amount: 360, r: 30 },
  biscuit: { name: 'Biscuit crumb', amount: 800, r: 42 },
  meat:    { name: 'Beetle meat', amount: 160, r: 24 },
  wasp:    { name: 'Dead wasp', amount: 40, r: 16 },
  feast:   { name: 'Dead centipede', amount: 480, r: 34 },
  mantis:  { name: 'Dead mantis', amount: 560, r: 34 },
  carcass: { name: 'Spider carcass', amount: 300, r: 28 },
};

// towers and study: how many towers the rival builds and how many research levels it takes.
// menu: shown when picking a single battle. The rest are steps used by the campaign.
export const LEVELS = {
  first:  { name: 'Gentle', gather: 0.55, firstWave: 330, wave: 2, grow: 2, think: 2, workers: 13, powers: [], towers: 0, study: 0, nests: 0 },
  easy:   { name: 'Easy', menu: true,   gather: 0.7,  firstWave: 270, wave: 3, grow: 3, think: 1.6, workers: 16, powers: ['alarm'], towers: 1, study: 2, nests: 0 },
  medium: { name: 'Medium', gather: 0.85, firstWave: 240, wave: 5, grow: 5, think: 1.2, workers: 19, powers: ['alarm'], towers: 1, study: 4, nests: 1 },
  normal: { name: 'Normal', menu: true, gather: 1,    firstWave: 220, wave: 6, grow: 4, think: 1.3,  workers: 19, powers: ['alarm', 'frenzy'], towers: 2, study: 4, nests: 1 },
  tough:  { name: 'Tough',  gather: 1, firstWave: 210, wave: 6, grow: 4, think: 1, workers: 22, powers: ['alarm', 'frenzy'], towers: 2, study: 4, nests: 1 },
  hard:   { name: 'Hard', menu: true,   gather: 1.25, firstWave: 150, wave: 7, grow: 6, think: 0.6, workers: 28, powers: ['alarm', 'frenzy', 'brood', 'rain'], towers: 4, study: 9, nests: 2 },
};
