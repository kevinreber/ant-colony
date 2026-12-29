// Every balance number lives here, so tuning never means digging through the simulation.
export const WORLD = { w: 2400, h: 1600 };
export const STEP = 1 / 30;
export const FOG_CELL = 40;
export const TRAIL_CELL = 30;
export const PLAYER = 0;
export const RIVAL = 1;
export const WILD = 2;

export const UNITS = {
  worker:  { name: 'Worker',  hp: 22,  dmg: 2,  cd: 0.8, range: 6,   speed: 66, r: 7,  sight: 170, aggro: 0,   cost: 10, hatch: 4.5, carry: 5 },
  soldier: { name: 'Soldier', hp: 70,  dmg: 8,  cd: 0.8, range: 7,   speed: 58, r: 10, sight: 190, aggro: 150, cost: 30, hatch: 7, needs: 'den' },
  spitter: { name: 'Spitter', hp: 34,  dmg: 8,  cd: 1.1, range: 120, speed: 54, r: 9,  sight: 210, aggro: 175, cost: 45, hatch: 9, needs: 'acid' },
  spider:  { name: 'Spider',  hp: 520, dmg: 20, cd: 0.7, range: 10,  speed: 84, r: 26, sight: 0,   aggro: 150, cost: 0,  hatch: 0 },
};

export const CHAMBERS = {
  larder:  { name: 'Larder',      cost: [40, 80, 120, 160], time: [10, 14, 18, 22], does: ['Room for 15 more ants', 'Room for 15 more ants', 'Room for 15 more ants', 'Room for 15 more ants'] },
  nursery: { name: 'Nursery',     cost: [60, 110, 170],     time: [14, 18, 24],     does: ['Eggs hatch 50% faster', 'Eggs hatch twice as fast', 'Eggs hatch 2.5 times as fast'] },
  den:     { name: 'Soldier den', cost: [60, 130, 200],     time: [12, 18, 24],     does: ['Lets you hatch soldiers', 'Soldiers bite 25% harder', 'Soldiers bite 50% harder'] },
  acid:    { name: 'Acid pit',    cost: [100, 160],         time: [16, 22],         does: ['Lets you hatch spitters, who fight from range', 'Spitters reach 30% further'] },
  gate:    { name: 'Stone gate',  cost: [80, 150],          time: [14, 20],         does: ['Nest is tougher and bites back harder', 'Nest is tougher and bites back harder'] },
};

export const NEST = { hp: 3200, gateHp: 1000, dmg: 13, gateDmg: 9, cd: 0.7, reach: 120, r: 46, sight: 330, regen: 4, cap: 20, larderCap: 15 };

export const FOODS = {
  seeds:   { name: 'Seeds', amount: 200, r: 26 },
  berry:   { name: 'Berry', amount: 360, r: 30 },
  biscuit: { name: 'Biscuit crumb', amount: 800, r: 42 },
  carcass: { name: 'Spider carcass', amount: 300, r: 28 },
};

export const LEVELS = {
  easy:   { name: 'Easy',   gather: 0.7,  firstWave: 270, wave: 3, grow: 3, think: 1.6, workers: 16 },
  normal: { name: 'Normal', gather: 1,    firstWave: 210, wave: 5, grow: 4, think: 1,   workers: 22 },
  hard:   { name: 'Hard',   gather: 1.25, firstWave: 150, wave: 7, grow: 6, think: 0.6, workers: 28 },
};
