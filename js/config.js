// Every balance number lives here, so tuning never means digging through the simulation.
// The battlefield being played: resize() in sim.js switches its size. s: how much longer each side is than on a small map.
// With three or four colonies it is a square instead, with a corner for each. four: whether it is. area: how much ground there is, counted in small maps.
export const SIZES = { small: 1, large: 1.4, four: 1 };
export const WORLD = { w: 2400, h: 1600, size: 'small', s: 1, four: false, area: 1 };
export const SQUARE = 2800;
export const STEP = 1 / 30;
export const FOG_CELL = 40;
export const TRAIL_CELL = 30;
export const PLAYER = 0;
export const RIVAL = 1;
export const WILD = 4; // colonies are 0 to 3
// When a colony falls while others fight on, its stores lie around the ruin. A rival choosing whom to attack weighs how far off each colony is, how strong,
// and how many others are marching on it already, with some whim.
export const RUIN = [['berry', 0, -62], ['seeds', -60, 34], ['seeds', 60, 34]];
export const PICK = { far: 1, strong: 0.7, crowded: 0.8, whim: 0.7 };

export const UNITS = {
  worker:  { name: 'Worker',  hp: 22,  dmg: 3,  cd: 0.8, range: 6,   speed: 66, r: 7,  sight: 170, aggro: 0,   cost: 10, hatch: 4.5, carry: 5 },
  soldier: { name: 'Soldier', hp: 70,  dmg: 8,  cd: 0.8, range: 7,   speed: 58, r: 10, sight: 190, aggro: 150, cost: 30, hatch: 7, needs: 'den' },
  spitter: { name: 'Spitter', hp: 34,  dmg: 8,  cd: 1.1, range: 120, speed: 54, r: 9,  sight: 210, aggro: 175, cost: 45, hatch: 9, needs: 'acid' },
  major:   { name: 'Major',   hp: 260, dmg: 20, cd: 1,   range: 9,   speed: 46, r: 15, sight: 190, aggro: 150, cost: 110, hatch: 15, needsAge: 2 },
  // Allies: other bugs a grown colony can recruit. max is how many it can keep at once. An aggro of 0 means it never fights.
  bee:      { name: 'Bumblebee',    hp: 60,  dmg: 0,  cd: 1,   range: 6,  speed: 92, r: 12, sight: 200, aggro: 0,   cost: 90,  hatch: 10, needsAge: 1, ally: true, max: 3, carry: 16, flies: true, does: 'Flies straight to food and carries three times what a worker can. It needs no orders' },
  fly:      { name: 'Fly',          hp: 14,  dmg: 0,  cd: 1,   range: 6,  speed: 124, r: 7, sight: 150, aggro: 0,   cost: 20,  hatch: 4,  needsAge: 1, ally: true, max: 6, carry: 4, flies: true, does: 'Cheap and nearly twice as fast as a worker, but one bite kills it. It finds food by itself' },
  firefly:  { name: 'Firefly',      hp: 45,  dmg: 0,  cd: 1,   range: 6,  speed: 80, r: 10, sight: 330, aggro: 0,   cost: 60,  hatch: 8,  needsAge: 1, ally: true, max: 3, flies: true, does: 'Sees far, even at night, and lights up hidden enemies nearby. Send it along with your army' },
  flutter:  { name: 'Butterfly',    hp: 45,  dmg: 0,  cd: 1,   range: 6,  speed: 88, r: 13, sight: 220, aggro: 0,   cost: 120, hatch: 13, needsAge: 1, ally: true, max: 2, flies: true, does: 'Drops sleeping powder where you choose. Enemies there nod off until they are bitten' },
  ladybug:  { name: 'Ladybug',      hp: 150, dmg: 0,  cd: 1,   range: 6,  speed: 60, r: 14, sight: 180, aggro: 0,   cost: 110, hatch: 12, needsAge: 1, ally: true, max: 2, armor: 0.7, does: 'Heals hurt ants around it. Keep it just behind your fighters' },
  rhino:    { name: 'Rhino beetle', hp: 460, dmg: 17, cd: 1.2, range: 8,  speed: 47, r: 20, sight: 180, aggro: 150, cost: 170, hatch: 18, needsAge: 1, ally: true, max: 3, armor: 0.6, siege: 2, does: 'An armored wall on legs. Hits walls, towers and nests twice as hard' },
  weaver:   { name: 'Web spider',   hp: 230, dmg: 13, cd: 0.8, range: 8,  speed: 64, r: 18, sight: 200, aggro: 165, cost: 150, hatch: 16, needsAge: 1, ally: true, max: 2, does: 'Throws webs that slow every enemy caught in them, on its own or when you press Web' },
  champion: { name: 'Mantis',       hp: 680, dmg: 40, cd: 1.3, range: 28, speed: 45, r: 24, sight: 200, aggro: 170, cost: 340, hatch: 30, needsAge: 2, ally: true, max: 1, armor: 0.8, turn: 2.2, does: 'The strongest fighter you can have. Slow to turn, so guard its back' },
  bomber:   { name: 'Acid bomber',  hp: 95,  dmg: 18, cd: 2.4, range: 6,  speed: 52, r: 14, sight: 210, aggro: 190, cost: 170, hatch: 18, needsAge: 2, needs: 'acid', ally: true, max: 3, flies: true, high: true, does: 'A flying bombardier beetle. Drops acid on crowds and buildings from out of reach, but spitters, towers and nests can hit it' },
  popper:   { name: 'Exploding ant', hp: 60, dmg: 62, cd: 1,  range: 6,  speed: 66, r: 11, sight: 190, aggro: 170, cost: 90, hatch: 9, needsAge: 1, needs: 'acid', ally: true, max: 4, siege: 2, does: 'Runs into a crowd and blows itself up, splashing everything around it. If it is killed first, it still bursts at half strength' },
  // prize: only for players who have won it in the campaign. sting: seconds its poison lasts.
  scorpion: { name: 'Scorpion',     hp: 310, dmg: 16, cd: 1.1, range: 24, speed: 56, r: 19, sight: 190, aggro: 160, cost: 180, hatch: 18, needsAge: 1, ally: true, prize: true, max: 2, armor: 0.8, sting: 7, does: 'Strikes over the heads of your front line. Its sting poisons, so a bitten enemy keeps losing health for 7 seconds' },
  // Tamed with all three stars in a garden. high: only spitters, towers, nests and other fliers can hit it.
  croaker:  { name: 'Frog',         hp: 420, dmg: 90, cd: 1,  range: 116, speed: 44, r: 20, sight: 200, aggro: 165, cost: 170, hatch: 18, needsAge: 1, ally: true, prize: true, max: 1, armor: 0.9, siege: 0.35, does: 'Snaps up one enemy at a time with its tongue, even out of the air, then rests while it swallows. Slow, so let it guard your nest' },
  drake:    { name: 'Dragonfly',    hp: 230, dmg: 36, cd: 1,  range: 100, speed: 78, r: 17, sight: 230, aggro: 200, cost: 240, hatch: 22, needsAge: 2, ally: true, prize: true, max: 1, flies: true, high: true, does: 'Flies over walls and breathes fire at whole crowds. Spitters, towers and nests can shoot it down' },
  blinker:  { name: 'Alien bug',    hp: 230, dmg: 17, cd: 0.85, range: 8, speed: 66, r: 17, sight: 210, aggro: 215, cost: 190, hatch: 18, needsAge: 2, ally: true, prize: true, max: 1, does: 'Vanishes and turns up behind the front line, among the workers and spitters' },
  // Leaves the nest only when it falls. The match ends with her.
  queen:    { name: 'Queen',        hp: 700, dmg: 24, cd: 1,   range: 9,  speed: 50, r: 19, sight: 220, aggro: 60, royal: true },
  spider:  { name: 'Spider',  hp: 520, dmg: 20, cd: 0.7, range: 10,  speed: 84, r: 26, sight: 0,   aggro: 150, cost: 0,  hatch: 0 },
  beetle:  { name: 'Beetle',  hp: 260, dmg: 13, cd: 1.1, range: 8,   speed: 48, r: 20, sight: 0,   aggro: 95,  cost: 0,  hatch: 0, armor: 0.4 },
  antlion: { name: 'Antlion', hp: 280, dmg: 17, cd: 0.9, range: 62,  speed: 0,  r: 17, sight: 0,   aggro: 62,  cost: 0,  hatch: 0, armor: 0.6 },
  mantis:  { name: 'Mantis',  hp: 1000, dmg: 42, cd: 1.3, range: 30, speed: 42, r: 26, sight: 0,   aggro: 170, cost: 0,  hatch: 0, armor: 0.8, turn: 1.7 },
  centipede: { name: 'Centipede', hp: 800, dmg: 20, cd: 0.65, range: 9, speed: 50, r: 19, sight: 0, aggro: 105, cost: 0, hatch: 0, armor: 0.7 },
  frog:    { name: 'Frog',    hp: 620, dmg: 0, cd: 1, range: 6, speed: 60, r: 22, sight: 0, aggro: 0, cost: 0, hatch: 0, armor: 0.9 },
  robot:   { name: 'Robot',   hp: 620, dmg: 0, cd: 1, range: 6, speed: 50, r: 24, sight: 0, aggro: 215, cost: 0, hatch: 0, armor: 0.7 },
  xeno:    { name: 'Alien bug', hp: 240, dmg: 14, cd: 0.9, range: 8, speed: 66, r: 19, sight: 0, aggro: 125, cost: 0, hatch: 0, armor: 0.75 },
  alien:   { name: 'Alien',   hp: 880, dmg: 34, cd: 1.1, range: 22, speed: 50, r: 27, sight: 0, aggro: 170, cost: 0, hatch: 0, armor: 0.8 },
  gnome:   { name: 'Garden gnome', hp: 760, dmg: 0, cd: 1, range: 6, speed: 46, r: 22, sight: 0, aggro: 105, cost: 0, hatch: 0, armor: 0.7 },
  fairy:   { name: 'Fairy', hp: 170, dmg: 0, cd: 1, range: 6, speed: 125, r: 13, sight: 0, aggro: 250, cost: 0, hatch: 0, flies: true },
  dragon:  { name: 'Fire dragonfly', hp: 340, dmg: 0, cd: 1, range: 6, speed: 104, r: 19, sight: 0, aggro: 190, cost: 0, hatch: 0, armor: 0.75, flies: true },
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
// cost is food and leaf is leaves. On a calm map, which has no leaves, both are paid in food.
export const CHAMBERS = {
  larder:  { name: 'Larder',      cost: [40, 60, 80, 100], leaf: [0, 20, 40, 60], time: [10, 14, 18, 22], age: [0, 0, 1, 2], does: ['Room for 15 more ants', 'Room for 15 more ants', 'Room for 15 more ants', 'Room for 15 more ants'] },
  nursery: { name: 'Nursery',     cost: [60, 75, 110], leaf: [0, 35, 60], time: [14, 18, 24], age: [0, 1, 2], does: ['Eggs hatch 50% faster', 'Eggs hatch twice as fast', 'Eggs hatch 2.5 times as fast'] },
  den:     { name: 'Soldier den', cost: [60, 85, 125], leaf: [0, 45, 75], time: [12, 18, 24], age: [0, 1, 2], does: ['Lets you hatch soldiers', 'Soldiers bite 25% harder', 'Soldiers bite 50% harder'] },
  acid:    { name: 'Acid pit',    cost: [100, 100], leaf: [0, 60], time: [16, 22], age: [1, 2], does: ['Lets you hatch spitters, who fight from range', 'Spitters reach 30% further'] },
  gate:    { name: 'Stone gate',  cost: [50, 90], leaf: [30, 60], time: [14, 20], age: [1, 2], does: ['Nest is tougher and spits acid at attackers', 'Nest is tougher still and spits twice as fast'] },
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

// Things workers can build. Your own ants climb over walls, and enemy workers slip past, but enemy fighters must break through. Nobody on foot crosses a tower.
export const BUILDS = {
  wall:  { name: 'Wall',  age: 0, cost: 0, leaf: 15, time: 7,  hp: 500, r: 30, max: 40, does: 'Stops enemy fighters until they break it. Your own ants climb over' },
  tower: { name: 'Tower', age: 1, cost: 0, leaf: 80, time: 18, hp: 480, r: 23, max: 5, range: 190, dmg: 9, cd: 1.1, sight: 230, does: 'Spits acid at enemies that come near' },
  nest:  { name: 'New nest', age: 1, cost: 0, leaf: 180, time: 55, hp: 1300, r: 38, max: 2, sight: 270, room: 15, reach: 95, dmg: 10, does: 'A second home. Workers drop food here, one more egg hatches at a time, and it holds 15 more ants' },
  // Booby traps lie flat, so anyone can walk over them, and the other side cannot see them until it is almost on top of them.
  thorns:   { name: 'Thorn patch',  trap: true, age: 0, cost: 0,  leaf: 25, time: 6, hp: 240, r: 38, max: 6, dmg: 7, slow: 0.6, wear: 0.7, does: 'Slows enemies and hurts them for as long as they stand in it. It wears down with use' },
  sap:      { name: 'Sticky sap',   trap: true, age: 0, cost: 15, leaf: 15, time: 6, hp: 120, r: 32, max: 4, hold: 3, again: 8, uses: 10, does: 'Glues enemies to the spot for 3 seconds. Good for ten catches' },
  twig:     { name: 'Twig snapper', trap: true, age: 1, cost: 0,  leaf: 40, time: 9, hp: 180, r: 22, max: 4, dmg: 24, blast: 66, fling: 72, rearm: 12, uses: 6, does: 'A bent twig that whips enemies away when they step on it, then bends back. Good for six snaps' },
  puffball: { name: 'Puffball',     trap: true, age: 1, cost: 20, leaf: 20, time: 7, hp: 50,  r: 20, max: 4, cloud: 92, sick: 8, does: 'A mushroom that pops once, poisoning every enemy around it for 8 seconds' },
  // near: how far past the edge of the water it may stand. soak: seconds until the fish takes the bait.
  net:      { name: 'Fish trap', trap: true, age: 0, cost: 15, leaf: 45, time: 10, hp: 200, r: 24, max: 3, near: 112, soak: 18, does: 'A baited basket. Set it beside a pond or an ice hole, and 18 seconds later it catches the fish for good. You get the fish as food' },
  hole:  { name: 'Worm tunnel', age: 1, cost: 180, time: 16, hp: 420, r: 23, max: 4, sight: 170, does: 'An earthworm digs a tunnel from your nest to a spot you pick. Your ants take it by themselves whenever it is quicker' },
};
// How close an enemy ant, or its firefly, must come to notice a trap.
export const NOTICE = { ant: 62, firefly: 220 };
// Spiders jump: the range in which they do, the crouch before and the time in the air, how long they rest, and how hard they land.
export const LEAP = { min: 45, max: 165, crouch: 0.4, air: 0.45, rest: 7, bite: 1.6, daze: 0.6, climb: 0.72 };
export const TUNNEL = { min: 420, fromFoe: 330 };
// Chambers that stand beside the home nest once dug. at: the direction, measured from the way the colony faces.
// Losing one costs a level of that chamber.
export const HOUSES = {
  den:     { at: -1.4, r: 33, hp: 560 },
  acid:    { at: 1.4, r: 31, hp: 480 },
  nursery: { at: 2.2, r: 32, hp: 480 },
  larder:  { at: -2.2, r: 34, hp: 520 },
};
export const HOUSE = { far: 186, perLevel: 140, mend: 6, fromNest: 400 };
export const BUILD = { gap: 52, fromFoe: 440, fromNest: 95, repair: 22 };

// Hills: slow to climb, but ants on top see further and hit harder than anyone below. Streams: slow to wade.
export const TERRAIN = { slope: 0.75, high: 1.2, sight: 1.35, wade: 0.55, flood: 0.38, stream: 27, current: 13, rush: 20 };
// Showers fall on the whole map. Scent washes away, streams swell and nothing can fly.
export const SHOWER = { first: 170, every: 165, lasts: 30, wash: 9 };
// Hot ground: damage a second to anything standing in lava, and how long before an eruption the ground shakes. ICE: speed, grip and glide.
export const LAVA = { burn: 16, warn: 9 };
export const ICE = { speed: 1.25, grip: 2.6, glide: 0.8, snow: 0.88 };

// Studied one at a time, without keeping the diggers busy.
export const RESEARCH = {
  attack: { name: 'Sharper bites',  cost: [50, 90, 140], leaf: [30, 60, 100], time: [25, 35, 45], age: [0, 1, 2], does: ['All your ants hit 10% harder', 'All your ants hit 20% harder', 'All your ants hit 30% harder'] },
  armor:  { name: 'Thicker shells', cost: [50, 90, 140], leaf: [30, 60, 100], time: [25, 35, 45], age: [0, 1, 2], does: ['Workers and fighters take 8% less damage', 'Workers and fighters take 16% less damage', 'Workers and fighters take 24% less damage'] },
  legs:   { name: 'Quicker legs',   cost: [50, 90, 140], leaf: [30, 60, 100], time: [25, 35, 45], age: [0, 1, 2], does: ['Workers and fighters walk 6% faster', 'Workers and fighters walk 12% faster', 'Workers and fighters walk 18% faster'] },
  venom:  { name: 'Poison bites',   cost: [100], leaf: [60], time: [35],         age: [1],       rules: 'thorns', does: ['Bitten enemies keep losing health for 4 seconds. Choosing this gives up thorny shells'] },
  thorns: { name: 'Thorny shells',  cost: [100], leaf: [60], time: [35],         age: [1],       rules: 'venom', does: ['Enemies that bite your ants get hurt too. Choosing this gives up poison bites'] },
  forage: { name: 'Bigger loads',   cost: [60, 110], leaf: [30, 70], time: [25, 40],     age: [0, 1],    does: ['Workers carry one more piece each trip', 'Workers carry two more pieces each trip'] },
  blast:  { name: 'Bigger blasts',  cost: [80, 130], leaf: [50, 90], time: [30, 40],     age: [1, 2],    does: ['Exploding ants burst 20% wider', 'Exploding ants burst 40% wider'] },
  wings:  { name: 'Wings',          cost: [150], leaf: [110], time: [45],         age: [2],       does: ['Soldiers can fly over walls, rocks and water for a short time'] },
  cloak:  { name: 'Scent cloak',    cost: [130], leaf: [90], time: [45],         age: [2],       does: ['Any of your ants can hide for a short time. Nothing can see or attack them until they bite'] },
};
export const STUDY = { attack: 0.1, armor: 0.08, legs: 0.06, venom: 3, sick: 4, thorns: 0.3 };

// One special move for each kind of fighter, each ant on its own timer.
// Digging in: seconds to get under, how close an enemy must come before fighters burst out or anyone is noticed, and the surprise bite.
export const DUG = { takes: 1, spring: 95, spot: 42, bite: 2 };
// A queen without a nest: guards that come out with her, how long enemies nearby are stunned, what a new nest costs and the seconds it takes with
// and without that food, how strong the new nest is, and how far from the enemy nest it must be.
export const EXILE = { guards: 3, shock: 170, stun: 3.5, cost: 100, time: 12, slow: 18, nest: 0.6, fromFoe: 480 };
export const MOVES = {
  fly:   { name: 'Fly',        by: 'soldier', cool: 45, lasts: 10, speed: 1.7, research: 'wings', does: 'Soldiers fly over anything for 10 seconds, and only acid can hit them. They land to fight' },
  burst: { name: 'Acid burst', by: 'spitter', cool: 18, r: 48, does: 'Each spitter\'s next shot splashes everyone near its target' },
  web:   { name: 'Web',        by: 'weaver',  cool: 20, lasts: 14, r: 92, slow: 0.4, does: 'Covers the ground in a sticky web that slows enemies for 14 seconds' },
  powder: { name: 'Sleep powder', by: 'flutter', cool: 26, lasts: 6, r: 78, rest: 8, does: 'The butterfly drops sleeping powder on a spot you pick. Enemies there sleep for 6 seconds, and a bite wakes them' },
  slam:  { name: 'Slam',       by: 'major',   cool: 20, r: 80, dmg: 32, does: 'Majors hit every enemy around them and knock them back' },
  boom:  { name: 'Blow up',    by: 'popper',  cool: 0, does: 'Exploding ants burst right where they stand, splashing every enemy around them' },
  hide:  { name: 'Hide',       by: 'any',     cool: 45, lasts: 12, research: 'cloak', does: 'Ants vanish for 12 seconds. Nothing can see or attack them, until they bite' },
};

// What sets each kind of colony apart. Numbers multiply the ones in UNITS and NEST.
export const KINDS = {
  black:   { name: 'black ants', adj: 'black', hp: 1, speed: 1, cost: 1, nest: 1, note: 'All-rounders' },
  red:     { name: 'red ants', adj: 'red', hp: 1, speed: 1, cost: 1, nest: 1, note: 'All-rounders' },
  termite: { name: 'termites', adj: 'termite', hp: 1.3, speed: 0.85, cost: 1.06, nest: 1.25, note: 'Slow but tough' },
  fire:    { name: 'fire ants', adj: 'fire ant', hp: 0.78, speed: 1.12, cost: 0.88, nest: 0.9, cap: 1.15, wave: 1.35, note: 'Cheap, fast, weak' },
};

// Wild insects guard a spot. armor is the share of a bite that gets through; acid ignores it.
export const GUARD = {
  spider: { near: 210, chase: 270, drop: 'carcass' },
  beetle: { near: 130, chase: 190, drop: 'meat' },
  mantis: { near: 230, chase: 290, drop: 'mantis' },
  antlion: { near: 95, chase: 105, drop: 'meat' },
  centipede: { drop: 'feast' },
  frog: { near: 140, chase: 160, drop: 'frog' },
  dragon: { near: 175, chase: 290, drop: 'dragon' },
  gnome: { near: 125, chase: 250, drop: 'lunch' },
  fairy: { near: 0, chase: 380, drop: 'cake' },
  robot: { near: 215, chase: 300, drop: 'cell' },
  xeno: { near: 140, chase: 220, drop: 'xeno' },
  alien: { near: 220, chase: 290, drop: 'alien' },
};

// Outposts: hold the ground beside one alone for a few seconds and it feeds your colony until someone takes it.
export const POST = { r: 100, take: 7, pay: 0.9, sight: 190 };
// Night falls on every map but the first. Everyone sees less, except near a light.
export const NIGHT = { first: 200, every: 250, lasts: 75, dusk: 7, sight: 0.55 };
export const NURSE = { r: 120, heal: 6, most: 3 };

// An antlion lies hidden under a pit of loose sand. Workers know to walk around it.
export const PIT = { r: 72, slow: 0.5, pull: 16 };
// A centipede crosses the map through the middle, so it is as near to one nest as to the other.
export const CROSSING = { first: 300, every: 230, stay: 130 };

// Wasps hit both colonies at once, in equal numbers, so a raid never decides who is ahead by luck.
export const RAID = { first: 300, every: 180, warn: 10, size: 2, max: 4, stay: 18 };

// Leafy plants never run out: they grow back, all of it in LEAF.regrow seconds. share: the part of the workers that cuts leaves for each choice.
// big: how much larger plants are than the maps say. load: leaves count for this much more than what a worker carries. short: with this much food and few leaves, workers sort it out themselves.
export const LEAF = { regrow: 300, bare: 3, worth: 40, start: 80, big: 1.5, load: 1.5, share: { food: 0.08, even: 0.38, leaves: 0.7 }, short: { food: 200, share: 0.55 }, plenty: 320 };
// After you order fighters out of a fight: how far apart they may be to leave together, and what they still react to once they get there.
export const PART = { near: 90, together: 500, wary: 80, lasts: 12, leash: 140 };
// Trouble from outside, one kind per map. It only strikes the middle ground: at least safe from either home, and no more than off
// nearer to one than to the other. It never harms buildings, wild bugs or ants under the ground.
export const TROUBLE = { first: 260, every: 170, spread: 50, safe: 520, off: 620, warn: 5 };
export const GLASS = { lasts: 26, r: 32, speed: 40, dps: 30, crowd: 90 };
export const STEPS = { r: 72, lead: 2.3, gap: 1.5, stride: 165, dmg: 110, shows: 4 };
// The snowman can be destroyed. stays: seconds before he leaves, longer while he is under attack. sees: how close an ant must come for him to aim at it.
export const SNOW = { hp: 620, stays: 85, sees: 270, balls: 13, gap: 1.5, r: 54, lead: 1.9, dmg: 14, chill: 4, slow: 0.5, shows: 3 };
// A bird circles, then dives a few times. takes: how many bugs one dive catches. cover: how close to a rock or pot is safe.
export const BIRD = { dives: 3, gap: 6.5, r: 58, lead: 2.4, dmg: 120, shows: 2.4, takes: 3, cover: 34, crowd: 80 };
// The volcano's own dangers. GAS: each vent hisses, then fumes, then rests, in turns. FIRE: a dragonfly draws breath, then breathes a cone of flame.
// LEAPER: a lava centipede bubbles up, arcs over the bank and dives back in, hurting whoever it lands among.
export const GAS = { every: 45, warn: 4, lasts: 13, r: 92, sick: 2.5 };
// What an acid bomber drops: a splash where it lands, then a puddle that burns for a while.
export const ACID = { falls: 0.45, r: 46, lasts: 4, dps: 6, near: 30 };
// An exploding ant swells for fuse seconds, then bursts. edge: the share of the damage felt at the rim. crowd: how many enemies it wants close together before it goes off by itself.
export const BOOM = { r: 115, wider: 0.2, near: 12, fuse: 0.6, edge: 0.55, early: 0.5, crowd: 3, big: 120 };
export const FIRE = { wind: 0.8, lasts: 1.1, rest: 5, reach: 140, wide: 0.34, dps: 26, hover: 92 };
export const LEAPER = { first: 95, every: 13, spread: 5, warn: 1.7, air: 1.35, near: 105, side: 160, bite: 34, r: 30, most: 5 };
// The pond. FISH: circles below, then arcs out over the bank at an ant near the edge. bank: how near. out: how far past the edge it reaches.
// FROG: sits on the bank and flicks its tongue at one bug within reach, then swallows. It hops along the bank now and then, and when it is hurt.
export const FISH = { hp: 420, big: 760, first: 70, every: 14, spread: 5, warn: 1.4, air: 1.1, bank: 52, out: 34, bite: 75, r: 26, most: 1 };
export const FROG = { reach: 130, wind: 0.75, lick: 0.45, rest: 7, miss: 2, dmg: 90, stay: 20, spread: 8, flee: 6, hop: 0.6 };
// SPRAY: a can of bug spray crosses the patch along a marked lane, and the clouds it leaves hang around. MOWER: runs from edge to edge along a marked strip.
export const SPRAY = { speed: 115, r: 78, step: 52, hangs: 6.5, dps: 9, sick: 2.5 };
export const MOWER = { speed: 270, half: 62, long: 52, dps: 340, step: 48, shows: 45 };
// GNOME: a statue until someone comes close. It shakes awake, waddles after them and brings its shovel down on a marked spot, then turns back to stone at home.
export const GNOME = { wake: 1.2, wind: 0.75, reach: 58, r: 44, dmg: 46, rest: 1.7, sees: 200, nap: 5 };
// FAIRY: flits after the nearest ants and shakes slowing dust over them. It never hurts anyone.
export const FAIRY = { wind: 0.7, r: 76, lasts: 4.5, slow: 0.5, rest: 6.5, hover: 60, flee: 2.2 };
// On the volcano spiders, gnomes and fairies burn; on the ice, gnomes and fairies freeze. web, dust, coals: damage each second.
// FROST: how long fairy frost holds an ant still, and how long a gnome's icy shovel chills it.
export const EMBER = { web: 7, webLasts: 8, webRest: 11, dust: 4, coals: 11, coalsR: 38, coalsLast: 3.5 };
export const FROST = { hold: 1.2, chill: 3.5 };
// The moon. speed: how much faster everyone walks. FENCE: poles that rest, crackle as a warning, then spark. again: how soon the same ant can be zapped twice.
// BEAM: a robot shows a red line, then fires along it. BLINK: aliens vanish and turn up beside their prey. UFO: whoever stays in its light too long is gone.
export const MOON = { speed: 1.12 };
export const FENCE = { half: 75, pole: 13, every: 11, warn: 1.6, on: 3.4, near: 13, dmg: 26, daze: 0.7, fling: 30, again: 1.3 };
export const BEAM = { wind: 1.15, set: 0.3, lasts: 0.7, rest: 3.8, reach: 270, wide: 11, dps: 62, hover: 150 };
export const BLINK = { wind: 0.45, min: 70, max: 235, rest: { xeno: 6, alien: 8, blinker: 6 } };
// How long the tamed ones rest: the dragonfly between breaths, and the frog after a meal or a miss. sweep: how far the dragonfly swings its fire to each side.
export const TAME = { breath: 3.5, sweep: 0.45, meal: 4, miss: 1.5 };
export const UFO = { lasts: 24, r: 44, speed: 47, lift: 1.3, gap: 1.6, most: 5, crowd: 90 };
export const METEOR = { count: 10, gap: 1.8, r: 56, lead: 2.5, dmg: 75, shows: 5 };
export const BURST = { count: 9, gap: 2, r: 50, lead: 2.6, dmg: 40, dps: 12, shows: 6 };
// Food and leaves that float down each stream, in mirrored pairs. They catch on the stony crossings for a while, then drift on.
export const DRIFT = { first: 40, every: 42, speed: 25, snag: 13, amount: { seeds: 70, berry: 90, raft: 90 } };
// When a treat lands in the middle ground, about as far from one nest as the other.
export const TREAT = { first: 130, every: 105, spread: 25, most: 2, even: 240 };
// Things that never move but snatch an ant that comes within reach. wind: the warning. rest: how long a meal lasts. miss: the wait after an empty snap.
// How each wild thing picks its spot. home: least distance from a home nest. r: its own size. gap: clear ground to the next rock.
// food, post, apart: least distance from food, aphid farms and other wild things. road: how far it keeps off the ways armies march. up: may live on a hill.
export const SETTLE = {
  lair: { home: 520, r: 50, gap: 30, food: 178, post: 0, apart: 0, up: true },
  beetle: { home: 470, r: 34, gap: 30, food: 130, post: 170, apart: 300, up: true },
  flytrap: { home: 420, r: 22, gap: 50, food: 95, post: 165, apart: 170, road: 105 },
  hole: { home: 420, r: 34, gap: 50, food: 95, post: 165, apart: 170 },
  pit: { home: 420, r: 72, gap: 6, food: 82, post: 180, apart: 200 },
  gas: { home: 460, r: 40, gap: 12, food: 75, post: 200, apart: 220 },
  fence: { home: 450, r: 88, gap: 45, food: 110, post: 165, apart: 200, road: 105, up: true },
  robot: { home: 600, r: 40, gap: 25, food: 130, post: 200, apart: 230, up: true },
  frog: { home: 490, r: 24, gap: 8, food: 125, post: 190, apart: 190 },
  gnome: { home: 500, r: 26, gap: 25, food: 128, post: 195, apart: 190 },
  fairy: { home: 560, r: 16, gap: 0, food: 45, post: 100, apart: 150, up: true },
  dragon: { home: 620, r: 40, gap: 0, food: 150, post: 200, apart: 260, up: true },
};
export const SNAP = {
  hole:    { body: 34, reach: 80, wind: 0.65, rest: 10, miss: 2.5, dmg: 95, hp: 440 },
  flytrap: { body: 20, reach: 64, wind: 0.75, rest: 14, miss: 2.5, dmg: 95, hp: 460 }, // fighters can kill both
};
export const FOODS = {
  fish:    { name: 'Fish', amount: 420, r: 34, rich: 1.5, dot: '#f4a95a' },
  carrot:  { name: 'Snowman\'s carrot', amount: 340, r: 28, rich: 2, dot: '#ff8a2c' },
  greens:  { name: 'Flytrap leaves', amount: 180, r: 26 },
  // Treats. rich: how much more each load is worth. melt: food lost each second. bits: how many pieces it lands in.
  candy:    { name: 'Gummy candy', amount: 130, r: 24, rich: 3, dot: '#ff4f9a' },
  cookie:   { name: 'Cookie', amount: 420, r: 36, rich: 1.5, dot: '#d99a4e' },
  strawb:   { name: 'Strawberry', amount: 300, r: 32, rich: 2, dot: '#f0324a' },
  honey:    { name: 'Drop of honey', amount: 140, r: 26, rich: 3, dot: '#ffb21c' },
  chip:     { name: 'Potato chip', amount: 280, r: 34, rich: 2, dot: '#ffd95a' },
  lunch:    { name: 'Gnome\'s lunch', amount: 380, r: 32, rich: 1.5, dot: '#e8c07a' },
  cake:     { name: 'Fairy cake', amount: 160, r: 25, rich: 2.5, dot: '#ff9ccf' },
  acorn:    { name: 'Acorn', amount: 420, r: 30, rich: 1.5, dot: '#a8692c' },
  popcorn:  { name: 'Popcorn', amount: 75, r: 17, rich: 2, bits: 4, dot: '#fff3c9' },
  icepop:   { name: 'Ice pop', amount: 420, r: 34, rich: 2, melt: 2, dot: '#ff7a4a' },
  chestnut: { name: 'Roasted chestnut', amount: 360, r: 28, rich: 1.5, dot: '#7a3b1e' },
  mallow:   { name: 'Toasted marshmallow', amount: 200, r: 27, rich: 2.5, dot: '#fff0dc' },
  raft:    { name: 'Floating leaf', amount: 90, r: 22 },
  leaf:    { name: 'Leafy plant', amount: 260, r: 30 },
  seeds:   { name: 'Seeds', amount: 200, r: 26 },
  berry:   { name: 'Berry', amount: 360, r: 30 },
  biscuit: { name: 'Biscuit crumb', amount: 800, r: 42 },
  meat:    { name: 'Dead beetle', amount: 160, r: 24 },
  wasp:    { name: 'Dead wasp', amount: 40, r: 16 },
  feast:   { name: 'Dead centipede', amount: 480, r: 34 },
  mantis:  { name: 'Dead mantis', amount: 560, r: 34 },
  dragon:  { name: 'Dead dragonfly', amount: 340, r: 28, dot: '#ff7a2c' },
  cheese:  { name: 'Moon cheese', amount: 800, r: 42 },
  jelly:   { name: 'Star jelly', amount: 170, r: 26, rich: 3, dot: '#7dffd0' },
  astro:   { name: 'Astronaut ice cream', amount: 380, r: 32, rich: 1.5, dot: '#ffc4dc' },
  cell:    { name: 'Power cell', amount: 380, r: 26, dot: '#6dff8a' },
  xeno:    { name: 'Dead alien bug', amount: 170, r: 24 },
  alien:   { name: 'Dead alien', amount: 560, r: 34 },
  frog:    { name: 'Dead frog', amount: 420, r: 30 },
  carcass: { name: 'Dead spider', amount: 300, r: 28 },
};

// towers and study: how many towers the rival builds and how many research levels it takes.
// menu: shown when picking a single battle. The rest are steps used by the campaign.
export const LEVELS = {
  first:  { name: 'Gentle', gather: 0.55, firstWave: 330, wave: 2, grow: 2, think: 2, workers: 13, powers: [], towers: 0, traps: 0, study: 0, nests: 0, allies: {} },
  easy:   { name: 'Easy', menu: true,   gather: 0.7,  firstWave: 270, wave: 3, grow: 3, think: 1.6, workers: 16, powers: ['alarm'], towers: 1, traps: 1, study: 2, nests: 0, allies: { bee: 1, fly: 1 } },
  medium: { name: 'Medium', gather: 0.85, firstWave: 240, wave: 5, grow: 5, think: 1.2, workers: 19, powers: ['alarm'], towers: 1, traps: 2, study: 4, nests: 1, allies: { bee: 1, rhino: 1 } },
  normal: { name: 'Normal', menu: true, gather: 1,    firstWave: 220, wave: 10, grow: 7, think: 1,  workers: 21, powers: ['alarm', 'frenzy'], towers: 2, traps: 3, study: 4, nests: 1, allies: { bee: 1, popper: 1, rhino: 1, weaver: 1, fly: 2 } },
  tough:  { name: 'Tough',  gather: 0.92, firstWave: 210, wave: 7, grow: 4, think: 1, workers: 22, powers: ['alarm', 'frenzy'], towers: 2, traps: 4, study: 4, nests: 1, allies: { bee: 2, popper: 1, bomber: 1, rhino: 1, weaver: 1, fly: 2, flutter: 1 } },
  hard:   { name: 'Hard', menu: true,   gather: 1.25, firstWave: 150, wave: 7, grow: 6, think: 0.6, workers: 28, powers: ['alarm', 'frenzy', 'brood', 'rain'], towers: 4, traps: 7, study: 10, nests: 2, allies: { bee: 3, popper: 2, bomber: 2, rhino: 3, weaver: 2, champion: 1, fly: 4, flutter: 2 } },
};
// Rival armies go around the middle by this point or the one opposite.
export const FLANK = { x: 660, y: 420 };
