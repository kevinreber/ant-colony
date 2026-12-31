// The whole game world, with no drawing and no browser APIs, so it can run in tests.
import { EVERY } from './recap.js';
import { BOOM, SIZES, SQUARE, RUIN, EMBER, FROST, GNOME, FAIRY, FLANK, SETTLE, FISH, FROG, ACID, SPRAY, MOWER, MOON, FENCE, BEAM, BLINK, UFO, METEOR, WORLD, FOG_CELL, TRAIL_CELL, PLAYER, WILD, UNITS, CHAMBERS, AGES, AGE_HP, AGE_NEST_HP, NEST, GUARD, RAID, FOODS, POWERS, FRENZY, KINDS, BUILDS, BUILD, HOUSES, HOUSE, RESEARCH, STUDY, MOVES, TERRAIN, SHOWER, LAVA, ICE, DUG, EXILE, PIT, CROSSING, TUNNEL, POST, LEAF, PART, STEP, NOTICE, LEAP, DRIFT, TAME, TREAT, SNAP, BIRD, TROUBLE, GAS, FIRE, LEAPER, GLASS, STEPS, SNOW, BURST, NIGHT, NURSE } from './config.js';
import { MAPS, terrain, plan, images, spin } from './maps.js';

const { hypot, max, min, floor, ceil, PI, atan2, cos, sin, sqrt } = Math;
export const LAIR = { x: 0, y: 0 };
// Switches the world to a size. Everything that measures the map reads WORLD, LAIR and FLANK, so only one game's size can be in force at a time.
export function resize(size) {
  const s = SIZES[size], four = size === 'four', w = four ? SQUARE : 2400 * s, h = four ? SQUARE : 1600 * s;
  Object.assign(WORLD, { w, h, size, s, four, area: w * h / 3840000, fw: ceil(w / FOG_CELL), fh: ceil(h / FOG_CELL), tw: ceil(w / TRAIL_CELL), th: ceil(h / TRAIL_CELL), gw: w / 20, gh: h / 20 });
  LAIR.x = w / 2; LAIR.y = h / 2; FLANK.x = 660 * s; FLANK.y = four ? h - 1180 : 420 * s;
}
resize('small');

// What the ground is like in every 20 by 20 cell. Worked out once for each map.
const FLAT = 0, HIGH = 1, STREAM = 2, SLOPE = 3, FROZEN = 4, lands = {}, ways = {};
const cellOf = (x, y) => min(WORLD.gh - 1, max(0, floor(y / 20))) * WORLD.gw + min(WORLD.gw - 1, max(0, floor(x / 20))), midOf = c => ({ x: c % WORLD.gw * 20 + 10, y: floor(c / WORLD.gw) * 20 + 10 });
// risen: lava has covered every crossing except the one in the middle.
function landOf(map, risen = false) {
  const key = WORLD.size + map + (risen ? '+' : ''); if (lands[key]) return lands[key];
  const T = terrain(map), { hills, ice, streams } = T, fords = risen ? T.fords.slice(0, 1) : T.fords, G = new Uint8Array(WORLD.gw * WORLD.gh);
  for (let j = 0; j < WORLD.gh; j++) for (let i = 0; i < WORLD.gw; i++) {
    const x = i * 20 + 10, y = j * 20 + 10, near = ([a, b, r]) => hypot(a - x, b - y) < r;
    if (streams.some(l => l.some((p, n) => n && toLine(x, y, l[n - 1], p) < TERRAIN.stream)) && !fords.some(near)) G[j * WORLD.gw + i] = STREAM;
    else if (ice.some(near)) G[j * WORLD.gw + i] = FROZEN;
    else for (const h of hills) { const d = hypot(h[0] - x, h[1] - y) / h[2]; if (d < 1) G[j * WORLD.gw + i] = d < 0.76 ? HIGH : SLOPE; }
  }
  // Rounding must never favor one side.
  if (WORLD.four) for (let c = 0; c < G.length; c++) { const all = images(midOf(c)).map(p => cellOf(p.x, p.y)); if (all.every(o => o >= c)) for (const o of all) G[o] = G[c]; }
  else for (let c = G.length >> 1; c < G.length; c++) G[c] = G[G.length - 1 - c];
  return lands[key] = G;
}
// Finding a way round lava. For a target cell, says for every cell which one to step to next. Worked out once and kept.
function wayTo(map, risen, rocks, goal) {
  const key = WORLD.size + map + (risen ? '+' : ''), W = ways[key] ||= { near: null, to: new Map() }; if (W.to.has(goal)) return W.to.get(goal);
  const G = landOf(map, risen);
  W.cost ||= Array.from(G, (l, c) => { const p = midOf(c); if (l === STREAM || rocks.some(k => dist(k, p) < k.r + 6)) return 0; return [-1, 1, -WORLD.gw, WORLD.gw, -WORLD.gw - 1, WORLD.gw + 1, 1 - WORLD.gw, WORLD.gw - 1].some(o => G[c + o] === STREAM) ? 3 : 1; });
  const next = new Int16Array(WORLD.gw * WORLD.gh).fill(-1), D = new Float32Array(WORLD.gw * WORLD.gh).fill(1e9), Q = [goal]; D[goal] = 0; next[goal] = goal;
  for (let h = 0; h < Q.length; h++) {
    const c = Q[h], cx = c % WORLD.gw, cy = floor(c / WORLD.gw);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const x = cx + i, y = cy + j, n = y * WORLD.gw + x; if ((!i && !j) || x < 0 || y < 0 || x >= WORLD.gw || y >= WORLD.gh || !W.cost[n]) continue;
      if (i && j && (G[cy * WORLD.gw + x] === STREAM || G[y * WORLD.gw + cx] === STREAM)) continue;
      const d = D[c] + W.cost[n] * (i && j ? 1.414 : 1); if (d < D[n] - 0.01) { D[n] = d; next[n] = c; Q.push(n); }
    }
  }
  W.to.set(goal, next); return next;
}
const clearWay = (G, a, x, y) => { const n = ceil(hypot(x - a.x, y - a.y) / 12); for (let i = 1; i <= n; i++) if (G[cellOf(a.x + (x - a.x) * i / n, a.y + (y - a.y) * i / n)] === STREAM) return false; return true; };
function toLine(x, y, [ax, ay], [bx, by]) { const dx = bx - ax, dy = by - ay, t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return hypot(ax + dx * t - x, ay + dy * t - y); }

export function rng(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  next.state = () => s; next.set = v => { s = v; };
  return next;
}
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => max(a, min(b, v));

// Workers and bees fetch food. Everyone else marches with the army.
export const hand = type => type === 'worker' || type === 'bee' || type === 'fly';
// Leaves, growing or afloat.
const leafy = f => f.kind === 'leaf' || f.kind === 'raft';

// Who can hit things in the air, and who the alien bug hunts.
const reachesUp = a => a.type === 'spitter' || a.type === 'drake' || a.type === 'croaker', soft = b => !!b && b.team < WILD && (hand(b.type) || b.type === 'spitter');

export class Game {
  constructor({ seed = 1, gather = [1, 1], kinds = ['black', 'red'], map = 'meadow', size = 'small', traits = {}, foeTraits = {}, rules = [] } = {}) {
    this.rules = rules; this.prizes = []; // prizes: the bugs the player has won, which only the player may hatch
    this.size = kinds.length > 2 ? 'four' : size; this.fit(); this.rand = rng(seed); this.time = 0; this.nextId = 1; this.winner = null;
    this.map = map; this.hot = MAPS[map].weather === 'lava'; this.crawlAt = CROSSING.first; this.wetAt = SHOWER.first; this.wet = 0; this.ants = []; this.foods = []; this.rocks = []; this.builds = []; this.shots = []; this.rains = []; this.webs = []; this.drops = []; this.puddles = []; this.harms = []; this.posts = []; this.events = [];
    this.byId = new Map(); this.visT = 0; this.dropT = 50; this.raidT = RAID.first; this.raids = 0; this.raidFrom = null; this.driftAt = DRIFT.first; this.treatAt = TREAT.first; this.trouble = null; this.jumps = []; this.jumpAt = LEAPER.first; this.vents = []; this.fences = []; this.turns = 0; this.troubleAt = TROUBLE.first / this.often('wild'); this.marks = [];
    // The first rival lives in the far corner. With three colonies the corner above yours stays empty, and its food is there for the taking.
    this.homes = images({ x: 360 * WORLD.s, y: WORLD.four ? WORLD.h - 360 : 1240 * WORLD.s }); const seats = WORLD.four ? [0, 2, 1, 3] : [0, 1];
    this.colonies = kinds.map((kind, id) => { const at = this.homes[seats[id]], c = this.makeColony(id, at.x, at.y, gather[id] ?? 1, kind, id === PLAYER ? traits : foeTraits); c.seat = seats[id]; return c; });
    this.layout();
    for (const c of this.colonies) for (let i = 0; i < 6 + 3 * this.has(c.id, 'brood'); i++) this.spawn('worker', c.id, c.x + cos(i) * 55, c.y + sin(i) * 55);
    this.guards(); this.see();
  }

  // How many times as often something happens under one of the harder rules.
  often(rule) { return this.rules.includes(rule) ? 2 : 1; }
  // Makes the world this game's size again, after another game used a different one.
  fit() { if (WORLD.size !== this.size) resize(this.size); }
  makeColony(id, x, y, gather, kind, traits) {
    const hp = NEST.hp * KINDS[kind].nest;
    return { id, x, y, gather, kind, traits, low: 1, isNest: true, r: NEST.r, hp, maxHp: hp, fx: { frenzy: 0, alarm: 0 }, ready: { frenzy: 0, alarm: 0, brood: 0, rain: 0 }, food: 60 + 80 * (traits.stores || 0), leaves: MAPS[this.map].calm ? 0 : LEAF.start, lean: 'even', cd: 0, hurtT: -99, alertT: -99,
      chambers: { larder: 0, nursery: 0, den: 0, acid: 0, gate: 0 }, age: 0, dig: null, research: { attack: 0, armor: 0, legs: 0, forage: 0, blast: 0, wings: 0, cloak: 0, venom: 0, thorns: 0 }, study: null, queue: [], rally: null, workRally: null, spit: 0,
      explored: new Uint8Array(WORLD.fw * WORLD.fh), visible: new Uint8Array(WORLD.fw * WORLD.fh), trail: new Float32Array(WORLD.tw * WORLD.th),
      stats: { hatched: 0, lost: 0, kills: 0, gathered: 0, leaves: 0, line: [], by: {}, best: null } };
  }

  layout() {
    const M = plan(this.map), pair = (fn, x, y, ...a) => { for (const q of images({ x, y })) fn(q.x, q.y, ...a); };
    const block = (x, y, r, kind = 'rock') => this.rocks.push({ x, y, r, kind, seed: this.rand() });
    if (M.centre) block(LAIR.x, LAIR.y, ...M.centre);
    for (const b of M.block) pair(block, ...b);
    for (const f of M.food) pair((x, y, k) => this.addFood(k, x, y), ...f);
    this.plant(); if (WORLD.s > 1) this.fill(pair, block);
    // Everything wild settles somewhere new each match, in mirrored pairs and clear of both home nests.
    const W = this.seats = { lair: { ...LAIR }, beetle: [], pit: [], dragon: [], frog: [], robot: [], gnome: [], fairy: [] };
    if (M.biscuit && !M.calm) W.lair = this.nestle('lair', LAIR);
    if (M.biscuit) this.addFood(M.moon ? 'cheese' : 'biscuit', W.lair.x, W.lair.y).prize = true;
    if (M.calm) return;
    for (const p of this.seated('beetle', M.beetle)) { W.beetle.push(p); pair((bx, by) => { this.addFood('berry', bx, by, 520).prize = true; }, p.x, p.y); }
    // Two outposts, each the same distance from both nests, moved to the nearest open ground.
    const side = this.rand() < 0.5 ? 1 : -1, away = (400 + this.rand() * 170) * WORLD.s, both = images, [ux, uy] = WORLD.four ? [0, 1.45] : [0.464 * side, 0.886 * side];
    for (let i = 0; i < 400; i++) {
      const s = 15 * sqrt(i), p = { x: LAIR.x + ux * away + cos(i * 2.39996) * s, y: LAIR.y + uy * away + sin(i * 2.39996) * s };
      if (both(p).some(q => this.land(q) === STREAM || (this.hot && terrain(this.map).fords.some(f => hypot(f[0] - q.x, f[1] - q.y) < f[2] + 60)) || this.rocks.some(k => dist(k, q) < k.r + 48) || this.foods.some(f => dist(f, q) < f.r + 45) || q.y < 90 || q.y > WORLD.h - 90 || W.beetle.some(b => dist(b, q) < 170) || (M.spider && dist(W.lair, q) < 270))) continue;
      for (const q of both(p)) this.posts.push({ ...q, owner: null, by: null, t: 0 }); break;
    }
    const trap = M.ice ? 'hole' : 'flytrap'; for (const p of this.seated(trap, M.snap)) { pair(block, p.x, p.y, SNAP[trap].body, trap); this.snapL = null; }
    this.sprout();
    for (const p of this.seated('pit', M.pit)) W.pit.push(p);
    let i = 0; for (const p of this.seated('gas', M.gas)) { const n = i++; pair((vx, vy) => this.vents.push({ x: vx, y: vy, i: n }), p.x, p.y); }
    for (const p of this.seated('frog', M.frog)) W.frog.push(p);
    i = 0; for (const p of this.seated('fence', M.fence)) {
      const n = i++, a = this.rand() * PI, dx = cos(a) * FENCE.half, dy = sin(a) * FENCE.half;
      images(p).forEach((f, k) => { const o = WORLD.four ? spin(dx, dy, k) : { x: dx, y: dy }; this.fences.push({ x: f.x, y: f.y, a: WORLD.four ? a - k * PI / 2 : a, i: n }); block(f.x + o.x, f.y + o.y, FENCE.pole, 'pole'); block(f.x - o.x, f.y - o.y, FENCE.pole, 'pole'); });
    }
    for (const k of ['robot', 'dragon', 'gnome', 'fairy']) for (const p of this.seated(k, M[k])) W[k].push(p);
  }
  // Finds a spot for each wild thing in a list, one at a time so that each keeps clear of the last. A large map gets one more of everything, if it fits.
  * seated(kind, list) {
    if (!list?.length) return; for (const [x, y] of list) yield this.nestle(kind, { x, y });
    if (WORLD.s > 1) { const p = this.nestle(kind, null); if (p) yield p; }
  }
  // More rocks, food and leaves for the extra ground of a large map. The same every time, because lava paths are worked out once for each map.
  fill(pair, block) {
    const M = plan(this.map), r = rng(this.map.length * 131 + 7), [me, foe] = this.colonies, kinds = M.block.filter(b => b[3] !== 'water'), flip = p => ({ x: WORLD.w - p.x, y: WORLD.h - p.y });
    const T = terrain(this.map), dry = [landOf(this.map, false), landOf(this.map, true)];
    const put = (n, size, home, apart, add) => {
      for (let i = 0; i < 1500 && n; i++) {
        const p = { x: 80 + r() * (WORLD.w - 160), y: 80 + r() * (WORLD.h - 160) }, R = size(), q = flip(p); if (dist(p, me) > dist(p, foe) || dist(p, me) < home || dist(p, q) < 420) continue;
        if (dry.some(G => [0, 1, 2, 3, 4, 5, 6, 7, 8].some(k => { const l = G[cellOf(p.x + (k ? cos(k * PI / 4) * (R + 25) : 0), p.y + (k ? sin(k * PI / 4) * (R + 25) : 0))]; return l === STREAM || l === HIGH || l === SLOPE; }))) continue;
        if (T.fords.some(f => hypot(f[0] - p.x, f[1] - p.y) < f[2] + R + 60) || [FLANK, flip(FLANK)].some(k => dist(k, p) < R + 100) || this.rocks.some(k => dist(k, p) < k.r + R + 62) || this.foods.some(f => min(dist(f, p), dist(f, q)) < f.r + R + apart)) continue;
        add(p, R); n--;
      }
    };
    put(4, () => 44 + floor(r() * 24), 520, 40, (p, R) => pair(block, p.x, p.y, R, kinds[floor(r() * kinds.length)][3]));
    let k = 0; put(3, () => 26, 480, 170, p => { const kind = k++ % 2 ? 'berry' : 'seeds'; pair((x, y) => this.addFood(kind, x, y), p.x, p.y); });
    if (M.leaf) put(1, () => 40, 700, 200, p => pair((x, y) => this.addFood('leaf', x, y, 480 * LEAF.big), p.x, p.y));
  }

  // A free spot for something wild, on the player's half; the rival's half gets the same one mirrored. spare: where it goes if nothing fits.
  nestle(kind, spare) {
    const M = MAPS[this.map], S = SETTLE[kind], [me, ...foes] = this.homes, W = this.seats, dry = [landOf(this.map, false), landOf(this.map, true)], others = p => images(p).slice(1), flanks = images(FLANK); if (kind === 'lair' && WORLD.four) return { ...LAIR };
    // The ways armies march. Whatever bites everyone who passes stays off them.
    const ways = !S.road ? [] : WORLD.four ? [...foes.map(f => [me, f]), [me, flanks[0]], [me, flanks[1]], [flanks[0], flanks[3]], [flanks[1], flanks[2]]] : [[me, foes[0]], [me, FLANK], [FLANK, foes[0]], [me, flanks[1]], [flanks[1], foes[0]]];
    const wild = [...W.beetle, ...W.pit, ...W.dragon, ...W.frog, ...W.robot, ...W.gnome, ...W.fairy, ...this.fences, ...this.vents].flatMap(images), snaps = this.snaps(), ponds = this.rocks.filter(k => k.kind === 'water');
    for (let i = 0; i < 2500; i++) {
      let p, bank = null;
      if (kind === 'lair') { const t = (this.rand() - 0.5) * 2 * (M.mantis ? 170 : 360) * WORLD.s, u = (this.rand() - 0.5) * 220 * WORLD.s; p = { x: LAIR.x + 0.464 * t + 0.886 * u, y: LAIR.y + 0.886 * t - 0.464 * u }; }
      else if (kind === 'hole' && i < 1500) { const all = terrain(this.map).ice, [x, y, r] = all[floor(this.rand() * all.length)], a = this.rand() * PI * 2, d = sqrt(this.rand()) * (r - S.r - 14); p = { x: x + cos(a) * d, y: y + sin(a) * d }; }
      else if (kind === 'frog') { bank = ponds[floor(this.rand() * ponds.length)]; p = beside(bank, this.rand() * PI * 2); }
      else p = { x: 90 + this.rand() * (WORLD.w - 180), y: 90 + this.rand() * (WORLD.h - 180) };
      const near = dist(p, me), far = min(...foes.map(f => dist(p, f))); if (near < S.home || far < S.home || (kind !== 'lair' && near > far) || (kind !== 'lair' && others(p).some(q => dist(p, q) < 260))) continue;
      if (dry.some(G => [0, 1, 2, 3, 4, 5, 6, 7, 8].some(k => { const l = G[cellOf(p.x + (k ? cos(k * PI / 4) * S.r : 0), p.y + (k ? sin(k * PI / 4) * S.r : 0))]; return l === STREAM || (l === HIGH && !S.up); }))) continue;
      if (this.rocks.some(k => k !== bank && dist(k, p) < k.r + S.r + S.gap) || this.foods.some(f => images(p).some(q => dist(f, q) < f.r + S.food)) || this.posts.some(q => dist(q, p) < S.post)) continue;
      if (snaps.some(k => dist(k, p) < k.r + S.r + 60) || wild.some(q => dist(q, p) < S.apart) || (kind !== 'lair' && M.biscuit && images(p).some(q => dist(W.lair, q) < S.apart)) || flanks.some(q => dist(q, p) < S.r + 90)) continue;
      if (ways.some(([a, b]) => { const n = dist(a, b), t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (n * n), 0, 1); return hypot(a.x + (b.x - a.x) * t - p.x, a.y + (b.y - a.y) * t - p.y) < S.road; })) continue;
      return p;
    }
    if (!spare) return null; this.stuck = (this.stuck || 0) + 1; return { x: spare.x, y: spare.y };
  }

  // Guards stand beside the best food.
  guards() {
    const M = MAPS[this.map], W = this.seats; const all = (type, p, dx = 0, dy = 0) => images(p).forEach((q, i) => { const o = spin(dx, dy, i); this.wild(type, q.x, q.y, o.x, o.y); }); for (const p of W.pit) all('antlion', p);
    this.spider = M.spider ? this.wild(M.moon ? 'alien' : M.mantis ? 'mantis' : 'spider', W.lair.x, W.lair.y, 0, -70) : null;
    for (const f of W.frog) for (const p of images(f)) { const a = this.wild('frog', p.x, p.y, 0, 0); a.a = outward(this.pool(a), a); a.hopAt = FROG.stay + this.rand() * FROG.spread; }
    for (const k of ['dragon', 'robot']) for (const p of W[k]) all(k, p, 60);
    for (const k of ['gnome', 'fairy']) for (const p of W[k]) all(k, p);
    const bug = M.moon ? 'xeno' : 'beetle'; for (const p of W.beetle) all(bug, p, -52, -30);
  }

  plant() { for (const [x, y, n] of plan(this.map).leaf || []) for (const q of images({ x, y })) this.addFood('leaf', q.x, q.y, n * LEAF.big); }
  addFood(kind, x, y, amount = FOODS[kind].amount) {
    const f = { id: this.nextId++, isFood: true, kind, x, y, amount, max: amount, r: FOODS[kind].r, danger: [-99, -99, -99, -99], seed: this.rand(), born: this.time };
    this.foods.push(f); this.byId.set(f.id, f); return f;
  }

  spawn(type, team, x, y) {
    const u = UNITS[type], hp = u.hp * (team < WILD ? (1 + AGE_HP * this.colonies[team].age) * KINDS[this.colonies[team].kind].hp * (1 + 0.12 * this.has(team, 'shell')) : 1);
    const a = { id: this.nextId++, type, team, x, y, ox: x, oy: y, r: u.r, a: this.rand() * PI * 2, hp, maxHp: hp, cd: 0,
      carry: 0, work: 0, target: null, seekT: this.rand() * 0.3, flee: 0, order: { kind: hand(type) ? 'gather' : 'guard', x, y }, moving: false, ready: 0, air: 0, block: 0, burst: false, step: this.rand() * 4, biteT: -9, hurtT: -9 };
    this.ants.push(a); this.byId.set(a.id, a); return a;
  }

  // A wild insect that guards the spot x, y and rests beside it.
  wild(type, x, y, dx, dy) { const a = this.spawn(type, WILD, x + dx, y + dy); a.lair = { x, y }; a.rest = { x: x + dx, y: y + dy }; return a; }

  // ---------- questions ----------
  // The ground where ants should tread. Lava counts as risen from the first tremor.
  footing() { return landOf(this.map, this.hot && (this.erupting() || this.time > this.wetAt - LAVA.warn)); }
  // The nearest ground to a spot that is not lava.
  dry(x, y) { const G = this.footing(); if (G[cellOf(x, y)] !== STREAM) return { x, y }; for (let i = 1; i < 500; i++) { const s = 5 * sqrt(i), p = { x: clamp(x + cos(i * 2.4) * s, 10, WORLD.w - 10), y: clamp(y + sin(i * 2.4) * s, 10, WORLD.h - 10) }; if (G[cellOf(p.x, p.y)] !== STREAM) return p; } return { x, y }; }
  // Where to head so as to reach x, y without touching lava.
  round(a, x, y) {
    const G = this.footing(), here = cellOf(a.x, a.y); if (G[here] === STREAM) return this.dry(a.x, a.y); if (clearWay(G, a, x, y)) return { x, y };
    const N = wayTo(this.map, G !== landOf(this.map), this.rocks, cellOf(x, y)); let c = here, best = { x, y };
    for (let i = 0; i < 16; i++) { const n = N[c]; if (n < 0 || n === c) break; const p = midOf(n); if (i && !clearWay(G, a, p.x, p.y)) break; best = p; c = n; }
    return best;
  }
  land(p) { return landOf(this.map, this.erupting())[min(WORLD.gh - 1, max(0, floor(p.y / 20))) * WORLD.gw + min(WORLD.gw - 1, max(0, floor(p.x / 20)))]; }
  high(p) { return this.land(p) === HIGH; }
  raining() { return this.wet > this.time && !this.hot; }
  erupting() { return this.wet > this.time && this.hot; }
  // How dark it is, from 0 by day to 1 at night.
  night() {
    const N = NIGHT, often = this.often('nights'), p = this.time - N.first / often; if (p < 0 || MAPS[this.map].calm) return 0;
    const q = p % (N.every / often); return q > N.lasts + N.dusk ? 0 : min(1, q / N.dusk, (N.lasts + N.dusk - q) / N.dusk);
  }
  // Hitting downhill hurts more.
  edge(a, t) { return this.high(a) && !this.high(t) ? TERRAIN.high : 1; }
  count(team, type) { let n = 0; for (const a of this.ants) if (a.team === team && (!type || a.type === type)) n++; return n; }
  cap(team) { return Math.round((NEST.cap + NEST.larderCap * this.colonies[team].chambers.larder + BUILDS.nest.room * max(0, this.bases(team).length - 1)) * (KINDS[this.colonies[team].kind].cap || 1)); }
  pop(team) { return this.count(team) + this.colonies[team].queue.length; }
  cost(team, type) { return Math.round(UNITS[type].cost * KINDS[this.colonies[team].kind].cost); }
  has(team, trait) { return this.colonies[team].traits[trait] || 0; }
  hatchTime(team, type) { return UNITS[type].hatch / (1 + 0.5 * this.colonies[team].chambers.nursery); }
  canSee(team, x, y) { return !!this.colonies[team].visible[floor(clamp(y, 0, WORLD.h - 1) / FOG_CELL) * WORLD.fw + floor(clamp(x, 0, WORLD.w - 1) / FOG_CELL)]; }
  knows(team, x, y) { return !!this.colonies[team].explored[floor(clamp(y, 0, WORLD.h - 1) / FOG_CELL) * WORLD.fw + floor(clamp(x, 0, WORLD.w - 1) / FOG_CELL)]; }
  guarded(p) { return this.vents.some(v => dist(p, v) < GAS.r + 12 && this.fumes(v)) || this.fences.some(f => dist(p, f) < FENCE.half + 25 && this.sparks(f)) || this.ants.some(a => a.lair && a.hp > 0 && dist(p, a.lair) < GUARD[a.type].near); }

  // Every colony still in the match except one, and the closest of them to a spot.
  foes(team) { return this.colonies.filter(c => c.id !== team && !c.dead); }
  foe(team, p = this.colonies[team]) { let best = null, bd = 1e9; for (const c of this.foes(team)) { const d = dist(c, p); if (d < bd) { bd = d; best = c; } } return best || this.colonies.find(c => c.id !== team); }
  // How far a spot is from the nearest colony, and how much further from the next one.
  between(p) { const d = this.foes(WILD).map(c => dist(c, p)).sort((a, b) => a - b); return { near: d[0], off: d.length > 1 ? d[1] - d[0] : 0 }; }
  // Which way a colony faces: toward the middle of the map, as 1 or -1 along each side.
  ahead(c) { return WORLD.four ? { x: c.x < LAIR.x ? 1 : -1, y: c.y < LAIR.y ? 1 : -1 } : c.id ? { x: -1, y: 1 } : { x: 1, y: -1 }; }
  // The home nest and every finished new nest of a colony.
  bases(team) {
    if (this.baseT !== this.time) { this.baseT = this.time; this.baseL = this.colonies.map(c => [...(c.out ? [] : [c]), ...this.builds.filter(b => b.kind === 'nest' && b.team === c.id && b.done >= 1 && b.hp > 0)]); }
    return this.baseL[team];
  }
  // The queen while she is out of the nest, and what an enemy has to destroy right now.
  queen(team) { return this.ants.find(a => a.type === 'queen' && a.team === team && a.hp > 0); }
  seat(team) { const c = this.colonies[team]; return (c.out && this.queen(team)) || c; }
  base(team, p) { const L = this.bases(team); let best = L[0] || this.seat(team); for (let i = 1; i < L.length; i++) if (dist(L[i], p) < dist(best, p)) best = L[i]; return best; }
  house(team, key) { return this.builds.find(b => b.house && b.team === team && b.kind === key && b.hp > 0); }

  // ---------- orders ----------
  // Each returns '' on success or a short reason the player can read.
  hatch(team, type) {
    const c = this.colonies[team], u = UNITS[type];
    if (!this.bases(team).length) return 'Your queen needs a new nest first';
    if (u.prize && (team !== PLAYER || !this.prizes.includes(type))) return 'Win it in the campaign first';
    if (u.needsAge > c.age) return `Grow into a ${AGES[u.needsAge].name.toLowerCase()} first`;
    if (u.needs && !c.chambers[u.needs]) return `Dig ${u.needs === 'den' ? 'a soldier den' : 'an acid pit'} first`;
    if (this.pop(team) >= this.cap(team)) return 'Nest is full. Dig a larder for more room';
    if (u.max && this.count(team, type) + c.queue.filter(q => q.type === type).length >= u.max) return u.max > 1 ? `You can have ${u.max} at once` : 'You can have one at a time';
    const cost = this.cost(team, type);
    if (c.food < cost) return `Need ${cost} food`;
    c.food -= cost; c.queue.push({ type, t: 0 }); return '';
  }
  cancelHatch(team) {
    const q = this.colonies[team].queue.pop();
    if (q) this.colonies[team].food += this.cost(team, q.type);
  }
  // What level lv of a chamber, study or building costs.
  price(d, lv = 0) {
    const at = v => (Array.isArray(v) ? v[lv] : v) || 0, food = at(d.cost), leaves = at(d.leaf);
    return MAPS[this.map].calm ? { food: food + leaves, leaves: 0 } : { food, leaves };
  }
  // What a colony still lacks to pay a price, in words, or ''.
  lack(team, p) {
    const c = this.colonies[team], need = [[p.food - c.food, 'food'], [p.leaves - c.leaves, 'leaves']].filter(([n]) => n > 0);
    return need.length ? `Needs ${need.map(([n, w]) => `${Math.ceil(n)} more ${w}`).join(' and ')}` : '';
  }
  pay(team, p) { const c = this.colonies[team]; c.food -= p.food; c.leaves -= p.leaves; }
  dig(team, key) {
    const c = this.colonies[team], d = CHAMBERS[key], lv = c.chambers[key];
    if (c.out) return 'Your queen needs a new nest first';
    if (c.dig) return 'Already digging';
    if (lv >= d.cost.length) return 'Fully dug';
    if (d.age[lv] > c.age) return `Grow into a ${AGES[d.age[lv]].name.toLowerCase()} first`;
    const p = this.price(d, lv), no = this.lack(team, p); if (no) return no;
    this.pay(team, p); c.dig = { key, t: 0, total: d.time[lv] * 0.8 ** this.has(team, 'dig') }; if (HOUSES[key] && !lv) this.found(team, key); return '';
  }
  // Marks out a chamber beside the nest, as near to its usual place as there is room for.
  found(team, key) {
    const c = this.colonies[team], h = HOUSES[key], face = atan2(LAIR.y - c.y, LAIR.x - c.x); let at = null;
    for (let i = 0; i < 60 && !at; i++) {
      const an = face + h.at + (i % 2 ? 1 : -1) * ceil(i / 2 % 10) * 0.13, d = HOUSE.far + floor(i / 20) * 34, p = { x: c.x + cos(an) * d, y: c.y + sin(an) * d * 0.92 };
      if (p.x < 45 || p.y < 45 || p.x > WORLD.w - 45 || p.y > WORLD.h - 45 || this.land(p) === STREAM) continue;
      if (this.rocks.some(k => dist(k, p) < k.r + h.r) || this.foods.some(f => dist(f, p) < f.r + h.r) || this.builds.some(q => dist(q, p) < q.r + h.r + 4)) continue;
      at = p;
    }
    at ||= { x: c.x + cos(face + h.at) * HOUSE.far, y: c.y + sin(face + h.at) * HOUSE.far * 0.92 };
    const b = { id: this.nextId++, isBuild: true, house: true, kind: key, team, ...at, r: h.r, maxHp: h.hp, hp: h.hp * 0.15, done: 0, cd: 0, hurtT: -99, seed: this.rand() };
    this.builds.push(b); this.byId.set(b.id, b); return b;
  }
  // key: one of POWERS. Acid rain also needs a spot the colony can see.
  power(team, key, at) {
    const c = this.colonies[team], p = POWERS[key];
    if (p.age > c.age) return `Grow into a ${AGES[p.age].name.toLowerCase()} first`;
    if (c.ready[key] > this.time) return `Ready in ${ceil(c.ready[key] - this.time)} seconds`;
    if (key === 'brood') { if (!c.queue.length) return 'No eggs to hatch'; for (const q of c.queue) q.t = 1; }
    else if (key === 'rain') { if (!at || !this.canSee(team, at.x, at.y)) return 'Pick a spot your ants can see'; this.rains.push({ x: at.x, y: at.y, team, until: this.time + p.lasts, t: 0 }); }
    else c.fx[key] = this.time + p.lasts;
    c.ready[key] = this.time + p.cool * 0.8 ** this.has(team, 'royal'); this.emit('power', at || c, { team, key }); return '';
  }
  // ---------- things afloat, and things that snatch ----------
  runDrift(dt) {
    if (this.hot || !MAPS[this.map].stream) return; const { streams, fords } = terrain(this.map);
    if (this.time >= this.driftAt) {
      this.driftAt = this.time + DRIFT.every; const kind = ['seeds', 'raft', 'berry', 'raft'][floor(this.rand() * 4)];
      streams.forEach((l, line) => { const f = this.addFood(kind, l[0][0], l[0][1], DRIFT.amount[kind]); f.r = 20; Object.assign(f, { line, at: 0, wait: 0, ford: fords.findIndex(q => hypot(q[0] - f.x, q[1] - f.y) < q[2]) }); });
    }
    for (const f of this.foods) if (f.line !== undefined) {
      if (f.wait > 0) { f.wait -= dt; continue; }
      const l = streams[f.line]; let go = DRIFT.speed * (this.raining() ? 1.7 : 1) * dt;
      while (go > 0 && f.at < l.length - 1) { const [x, y] = l[f.at + 1], d = hypot(x - f.x, y - f.y); if (d > go) { f.x += (x - f.x) / d * go; f.y += (y - f.y) / d * go; go = 0; } else { f.x = x; f.y = y; f.at++; go -= d; } }
      if (f.at >= l.length - 1 || f.y < 12 || f.y > WORLD.h - 12) f.amount = 0;
      const k = fords.findIndex(q => hypot(q[0] - f.x, q[1] - f.y) < 22); if (k >= 0 && k !== f.ford) { f.ford = k; f.wait = DRIFT.snag; }
    }
  }
  // A treat now and then, worth more per load than plain food, for both sides to race to.
  runTreats(dt) {
    for (const f of this.foods) if (FOODS[f.kind].melt) f.amount -= FOODS[f.kind].melt * dt;
    const L = MAPS[this.map].treats; if (!L || this.time < this.treatAt) return;
    this.treatAt = this.time + TREAT.every + (this.rand() - 0.5) * 2 * TREAT.spread;
    const here = this.foods.filter(f => FOODS[f.kind].rich); if (new Set(here.map(f => f.born)).size >= TREAT.most) return;
    const kind = L[floor(this.rand() * L.length)], D = FOODS[kind], room = (D.bits ? 45 : 0) + D.r;
    for (let i = 0; i < 40; i++) {
      const p = this.spot();
      if (this.between(p).off > TREAT.even * WORLD.s || this.guarded(p) || dist(p, LAIR) < 230 || this.fences.some(f => dist(f, p) < 125 + room) || this.land(p) === STREAM || (this.hot && this.footing()[cellOf(p.x, p.y)] === STREAM)) continue;
      if (this.rocks.some(k => dist(k, p) < k.r + room + 22) || this.snaps().some(k => dist(k, p) < k.r + room + 15) || [...this.pits(), ...this.posts, ...this.builds].some(k => dist(k, p) < (k.r || 60) + room + 25) || this.foods.some(f => dist(f, p) < f.r + room + 25)) continue;
      for (let n = 0; n < (D.bits || 1); n++) { const t = n / (D.bits || 1) * 6.28 + 0.5, q = D.bits ? 38 : 0; this.addFood(kind, p.x + cos(t) * q, p.y + sin(t) * q); }
      for (const c of this.colonies) this.uncover(c, p, 130);
      this.emit('treat', p, { what: kind }); return;
    }
  }
  // Flytraps and fish are alive: they can be targeted, hurt and destroyed. A fish belongs to its hole or pond, which stays behind, empty.
  sprout() { const fish = MAPS[this.map].fish; for (const k of this.rocks) if (!k.empty && (SNAP[k.kind] || (fish && k.kind === 'water'))) { k.id ??= this.nextId++; if (k.hp === undefined) k.hp = k.maxHp = SNAP[k.kind]?.hp || (k.r > 150 ? FISH.big : FISH.hp); k.isTrap = true; k.team = WILD; this.byId.set(k.id, k); } }
  // Both colonies smell a treat, so its spot is known without a scout.
  uncover(c, p, r) { for (let j = 0; j < WORLD.fh; j++) for (let i = 0; i < WORLD.fw; i++) if (hypot((i + 0.5) * FOG_CELL - p.x, (j + 0.5) * FOG_CELL - p.y) < r) c.explored[j * WORLD.fw + i] = 1; }
  beasts() { return this.rocks.filter(k => k.isTrap); }
  // Where a fish is right now. In a pond it circles near the edge, and swims to whoever bites it.
  fishAt(k) { return k.kind === 'water' ? { x: k.x + cos(k.swim || 0) * (k.r - 30), y: k.y + sin(k.swim || 0) * (k.r - 30) } : k; }
  // The water with a fish in it that a fish trap at p would reach.
  fishy(p, reach = BUILDS.net.near) { let best = null, bd = reach; for (const k of this.beasts()) if (k.kind !== 'flytrap') { const d = dist(k, p) - k.r; if (d < bd) { bd = d; best = k; } } return best; }
  // The best place for a fish trap near p: just out of the fish's reach, on the side p is on or facing home.
  netSpot(team, p) {
    const k = this.fishy(p, 190); if (!k) return null; const w = outward(k, dist(k, p) > k.r ? p : this.base(team, k)), far = k.r + 88; let no = null;
    for (let i = 0; i < 24; i++) { const a = w + (i % 2 ? 1 : -1) * ceil(i / 2) * 0.26, q = { x: k.x + cos(a) * far, y: k.y + sin(a) * far }; no ||= q; if (!/way|wet|loose|seen/.test(this.canBuild(team, 'net', q.x, q.y))) return q; }
    return no;
  }
  // Every fish hole and flytrap, with how far it reaches as r.
  snaps() { return this.snapL ||= this.rocks.filter(k => SNAP[k.kind] && !k.empty).map(k => ({ x: k.x, y: k.y, r: SNAP[k.kind].reach, air: k.kind === 'flytrap', k })); }
  runSnaps() {
    for (const { k, r, air } of this.snaps()) {
      if (this.time < (k.ready || 0)) continue; const D = SNAP[k.kind]; let prey = null, bd = 1e9;
      for (const a of this.ants) if (a.hp > 0 && (a.team < WILD || (air && a.type === 'wasp')) && a.order.kind !== 'dug' && (air || !this.inAir(a))) { const d = dist(a, k); if (d < r + a.r && d < bd) { bd = d; prey = a; } }
      if (!k.strike) { if (prey) k.strike = this.time + D.wind; continue; }
      if (this.time < k.strike) continue;
      k.strike = 0; k.bit = this.time; k.ready = this.time + (prey ? D.rest : D.miss); k.fed = !!prey; k.tx = prey ? prey.x : k.x + 30; k.ty = prey ? prey.y : k.y;
      if (prey) { this.emit('snap', prey, { what: k.kind, team: prey.team }); this.hurt(prey, D.dmg, undefined, k.kind, k); }
    }
  }
  // ---------- trouble from outside ----------
  // Whether a spot is in the middle ground, where trouble can strike.
  // Whether a vent is quiet (0), hissing (1) or full of gas (2). It follows the clock, so both halves of the map always match.
  fumes(v) { const t = (this.time + v.i * GAS.every / 3) % GAS.every - (GAS.every - GAS.lasts - GAS.warn); return this.time < 60 || t < 0 ? 0 : t < GAS.warn ? 1 : 2; }
  // What a pair of poles is doing: 0 resting, 1 crackling, 2 sparking.
  sparks(f) { const t = (this.time + f.i * 4.3) % FENCE.every - (FENCE.every - FENCE.on - FENCE.warn); return this.time < 45 || t < 0 ? 0 : t < FENCE.warn ? 1 : 2; }
  runFences() {
    for (const f of this.fences) {
      const now = this.sparks(f); if (now !== (f.was || 0)) { f.was = now; if (now) this.emit(now === 1 ? 'crackle' : 'sparks', f, {}); } if (now < 2) continue;
      const cx = cos(f.a), cy = sin(f.a);
      for (const a of this.ants) {
        if (!this.touchable(a) || this.inAir(a) || a.shock > this.time) continue; const dx = a.x - f.x, dy = a.y - f.y, s = dy * cx - dx * cy; if (Math.abs(dx * cx + dy * cy) > FENCE.half || Math.abs(s) > FENCE.near + a.r * 0.5) continue;
        a.shock = this.time + FENCE.again; const k = s < 0 ? -1 : 1, p = this.free(a.x - cy * FENCE.fling * k, a.y + cx * FENCE.fling * k, a.r); a.x = p.x; a.y = p.y; a.daze = max(a.daze || 0, this.time + FENCE.daze); this.hurt(a, FENCE.dmg, undefined, 'zap', f, FENCE.half); this.emit('zap', a, { team: a.team });
      }
    }
  }
  // A robot keeps its distance, shows where it will fire, then sweeps nobody but whoever is still on that line.
  runRobot(a, dt) {
    const B = a.beam, { chase } = GUARD.robot;
    if (B) {
      if (this.time < B.at) { if (a.target?.hp > 0 && this.time < B.at - BEAM.set) a.a = turn(a.a, atan2(a.target.y - a.y, a.target.x - a.x), dt * 3); return; }
      if (!B.shot) { B.shot = true; this.emit('laser', a, {}); }
      if (this.time < B.at + BEAM.lasts) { const cx = cos(a.a), cy = sin(a.a); for (const b of this.ants) if (this.touchable(b)) { const dx = b.x - a.x, dy = b.y - a.y, l = dx * cx + dy * cy; if (l > 0 && l < BEAM.reach + b.r && Math.abs(dy * cx - dx * cy) < BEAM.wide + b.r * 0.6) this.hurt(b, BEAM.dps * dt, a); } return; }
      a.beam = null; a.ready = this.time + BEAM.rest;
    }
    if (a.target && (a.target.hp <= 0 || dist(a.target, a.lair) > chase)) a.target = null;
    if (a.seekT <= 0) { a.seekT = 0.3; const t = this.nearest(a, WILD, UNITS.robot.aggro); if (t && dist(t, a.lair) < chase - 20) a.target = t; }
    const t = a.target;
    if (t) {
      const d = dist(a, t); if (d < BEAM.reach - 25 && !(a.ready > this.time)) { a.beam = { at: this.time + BEAM.wind }; this.emit('aim', a, {}); return; }
      const w = atan2(a.y - t.y, a.x - t.x) + 0.35; if (Math.abs(d - BEAM.hover) > 25) this.go(a, t.x + cos(w) * BEAM.hover, t.y + sin(w) * BEAM.hover, dt); a.a = turn(a.a, atan2(t.y - a.y, t.x - a.x), dt * 8); return;
    }
    const n = floor(this.time / 6 + a.id) % 4 * PI / 2 + PI / 4; this.go(a, a.lair.x + cos(n) * 85, a.lair.y + sin(n) * 85, dt, 0.7); if (this.time - a.hurtT > 8) a.hp = min(a.maxHp, a.hp + 12 * dt);
  }
  // Aliens vanish, then turn up on the far side of their prey.
  blink(a) {
    const t = a.target; if (a.gone0) { if (this.time < a.gone0) return true; a.gone0 = 0; if (!(t?.hp > 0)) return false; const d = dist(a, t) || 1, k = t.r + a.r + 5, p = this.free(t.x + (t.x - a.x) / d * k, t.y + (t.y - a.y) / d * k, a.r); this.emit('blink', a, { x2: p.x, y2: p.y }); a.x = a.ox = p.x; a.y = a.oy = p.y; a.a = atan2(t.y - a.y, t.x - a.x); return false; }
    const d = t ? dist(a, t) : 0; if (!t || a.ready > this.time || d < BLINK.min || d > BLINK.max) return false; a.gone0 = this.time + BLINK.wind; a.ready = this.time + BLINK.rest[a.type]; return true;
  }
  // The saucer drifts after the thickest crowd. An ant has to stay in the light for a moment to be taken.
  abduct(T, dt) {
    if (this.time >= T.until || T.took >= UFO.most) { if (!T.off) { T.off = true; T.until = min(T.until, this.time + 1.5); } if (this.time >= T.until) this.endTrouble(); return; }
    if (this.time < T.next) return; this.hunt(T, UFO, dt);
    for (const a of this.ants) { if (!this.touchable(a) || a.type === 'queen') continue; if (dist(a, T) < UFO.r + a.r * 0.4) { a.lift = (a.lift || 0) + dt; if (a.lift > UFO.lift && T.took < UFO.most && this.time >= (T.pick || 0)) { T.took++; T.pick = this.time + UFO.gap; this.emit('beamed', a, { team: a.team }); this.hurt(a, 1e5, undefined, 'ufo'); } } else if (a.lift) a.lift = max(0, a.lift - dt * 2); }
  }
  runGas() {
    for (const v of this.vents) {
      const now = this.fumes(v); if (now !== (v.was || 0)) { v.was = now; if (now) this.emit(now === 1 ? 'hiss' : 'gas', v, {}); } if (now < 2) continue;
      for (const a of this.ants) if (this.touchable(a) && dist(a, v) < GAS.r + a.r * 0.5) {
        if (!(a.sick > this.time)) { const c = this.colonies[a.team]; if (this.time > (c.gasT || 0)) { c.gasT = this.time + 25; this.emit('choke', a, { team: a.team }); } }
        this.harm(a, 'gas', v, GAS.r); a.sick = max(a.sick || 0, this.time + GAS.sick); a.sickBy = WILD; if (hand(a.type) && a.order.kind === 'gather') a.flee = max(a.flee, 1.5);
      }
    }
  }
  // Where the head of a leaping centipede, or any part of it, is over the ground. q runs from 0 to 1.
  arc(j, q) { const m = 1 - q; return { x: m * m * j.x + 2 * m * q * j.cx + q * q * j.x2, y: m * m * j.y + 2 * m * q * j.cy + q * q * j.y2 }; }
  runLeapers() {
    const { leapers, fish } = MAPS[this.map]; if (!leapers && !fish) return;
    const P = fish ? FISH : LEAPER, [up, down] = fish ? ['ripple', 'plunge'] : ['bubble', 'surge'];
    if (fish) { for (const k of this.beasts()) if (k.kind === 'water') k.swim = this.time - (k.hurtT ?? -99) < 3 ? turn(k.swim || 0, k.toward, 0.1) : (k.swim ?? k.seed * 6) + 0.004; if (this.time >= this.jumpAt) this.sendFish(); }
    if (leapers && this.time >= this.jumpAt) {
      this.jumpAt = this.time + LEAPER.every + (this.rand() - 0.5) * 2 * LEAPER.spread; const { streams } = terrain(this.map), able = [];
      for (const l of streams) for (let i = 0; i + 11 < l.length; i += 2) {
        const p = { x: l[i][0], y: l[i][1] }, e = { x: l[i + 11][0], y: l[i + 11][1] }, m = { x: (p.x + e.x) / 2, y: (p.y + e.y) / 2 }, n = dist(p, e); if (n < 90 || this.land(p) !== STREAM || this.land(e) !== STREAM) continue;
        const near = this.ants.filter(a => this.touchable(a) && !this.inAir(a) && dist(a, m) < LEAPER.near), t = near.length ? near[floor(this.rand() * near.length)] : null, nx = (e.y - p.y) / n, ny = (p.x - e.x) / n, s = t ? ((t.x - m.x) * nx + (t.y - m.y) * ny > 0 ? 1 : -1) : this.rand() < 0.5 ? 1 : -1;
        able.push({ ...p, x2: e.x, y2: e.y, cx: m.x + nx * s * LEAPER.side, cy: m.y + ny * s * LEAPER.side, prey: !!t });
      }
      const hot = able.filter(j => j.prey), L = hot.length ? hot : able; if (L.length) { const j = L[floor(this.rand() * L.length)]; j.at = this.time + LEAPER.warn; j.hit = []; this.jumps.push(j); this.emit('bubble', j, {}); }
    }
    for (const j of this.jumps) {
      const q = (this.time - j.at) / P.air; if (q < 0) continue; if (!j.up) { j.up = true; this.emit(down, j, {}); } if (q >= 1 && !j.down) { j.down = true; this.emit(down, { x: j.x2, y: j.y2 }, {}); }
      if (q < 0.15 || q > 0.85) continue; const p = this.arc(j, q);
      for (const a of this.ants) if (j.hit.length < P.most && !j.hit.includes(a.id) && this.touchable(a) && !this.inAir(a) && dist(a, p) < P.r + a.r) { j.hit.push(a.id); if (j.hit.length === 1) this.emit(fish ? 'gulp' : 'scald', a, { team: a.team, by: 'fish' }); this.hurt(a, P.bite, undefined, fish ? 'fish' : 'leaper'); }
    }
    this.jumps = this.jumps.filter(j => this.time < j.at + P.air * 1.6);
  }
  // A fish picks an ant near a bank and swims there. With nobody about, one sometimes jumps for the fun of it.
  sendFish() {
    this.jumpAt = this.time + FISH.every + (this.rand() - 0.5) * 2 * FISH.spread; const ponds = this.rocks.filter(k => k.kind === 'water' && !k.empty), near = []; if (!ponds.length) return;
    for (const k of ponds) for (const a of this.ants) if (this.touchable(a) && !this.inAir(a) && dist(a, k) < k.r + FISH.bank) near.push([k, a]);
    const [k, t] = near.length ? near[floor(this.rand() * near.length)] : [ponds[floor(this.rand() * ponds.length)], null];
    const w = t ? outward(k, t) : this.rand() * PI * 2, e = min(0.62, 80 / k.r) * (this.rand() < 0.5 ? 1 : -1), in_ = k.r * 0.7, mid = in_ * cos(e), far = 2 * (t ? k.r + FISH.out : k.r * 0.8) - mid, at = (d, v) => ({ x: k.x + cos(v) * d, y: k.y + sin(v) * d });
    const s = at(in_, w - e), f = at(in_, w + e), c = at(far, w), j = { ...s, x2: f.x, y2: f.y, cx: c.x, cy: c.y, prey: !!t, fish: true, pond: k.id, at: this.time + FISH.warn, hit: [] };
    this.jumps.push(j); this.emit('ripple', j, {});
  }
  // The pond a frog sits beside.
  pool(a) { let best = null, bd = 1e9; for (const k of this.rocks) if (k.kind === 'water') { const d = dist(a, k) - k.r; if (d < bd) { bd = d; best = k; } } return best; }
  runFrog(a, dt) {
    const H = a.hop, T = a.tongue;
    if (H) { const q = min(1, (this.time - H.at) / FROG.hop); a.x = H.x + (H.x2 - H.x) * q; a.y = H.y + (H.y2 - H.y) * q; if (q >= 1) { a.hop = null; a.a = outward(this.pool(a), a); } return; }
    a.x = a.lair.x; a.y = a.lair.y; const food = b => b.hp > 0 && (this.touchable(b) || b.type === 'wasp') && !this.hidden(b);
    if (T) {
      const b = this.byId.get(T.id); if (!T.out && b) a.a = turn(a.a, atan2(b.y - a.y, b.x - a.x), dt * 12);
      if (!T.out && this.time >= T.at) {
        const got = b && food(b) && dist(a, b) < FROG.reach + 26; T.out = this.time; T.x = b ? b.x : a.x + cos(a.a) * 90; T.y = b ? b.y : a.y + sin(a.a) * 90; T.got = !!got; a.ready = this.time + (got ? FROG.rest : FROG.miss);
        this.emit('lick', a, {}); if (got) { this.emit('gulp', b, { team: b.team, by: 'frog' }); this.hurt(b, FROG.dmg, undefined, 'frog', a); }
      }
      if (T.out && this.time > T.out + FROG.lick) a.tongue = null; return;
    }
    if (this.time - a.hurtT > 8) a.hp = min(a.maxHp, a.hp + 12 * dt);
    if (this.time >= a.hopAt || (this.time - a.hurtT < 0.5 && this.time > (a.fledAt || 0))) { a.hopAt = this.time + FROG.stay + (this.rand() - 0.5) * 2 * FROG.spread; a.fledAt = this.time + FROG.flee; if (this.hopOn(a)) return; }
    if (a.ready > this.time || a.seekT > 0) return; a.seekT = 0.2; let prey = null, bd = FROG.reach;
    for (const b of this.ants) if (food(b)) { const d = dist(a, b); if (d < bd) { bd = d; prey = b; } }
    if (prey) { a.tongue = { id: prey.id, at: this.time + FROG.wind, out: 0 }; this.emit('croak', a, {}); }
  }
  // Moves a frog to another free spot on the same bank, on its own half of the map.
  hopOn(a) {
    const k = this.pool(a), w = outward(k, a), side = p => { const d = this.homes.map(h => dist(h, p)); return d.indexOf(min(...d)); }, S = SETTLE.frog;
    for (let i = 0; i < 12; i++) {
      const p = beside(k, w + (this.rand() < 0.5 ? 1 : -1) * (70 + this.rand() * 90) / k.r); if (this.homes.some(h => dist(p, h) < S.home) || side(p) !== side(a) || p.x < 40 || p.y < 40 || p.x > WORLD.w - 40 || p.y > WORLD.h - 40 || this.land(p) === STREAM) continue;
      if (this.rocks.some(q => q !== k && dist(q, p) < q.r + 30) || this.foods.some(q => dist(q, p) < q.r + 60) || this.builds.some(b => dist(b, p) < b.r + 40) || this.posts.some(q => dist(q, p) < 140) || this.ants.some(b => b.type === 'frog' && b !== a && dist(b, p) < 90)) continue;
      a.hop = { x: a.x, y: a.y, x2: p.x, y2: p.y, at: this.time }; a.a = atan2(p.y - a.y, p.x - a.x); a.lair = { ...p }; a.rest = { ...p }; this.emit('hop', a, {}); return true;
    }
    return false;
  }
  // Circles its home, then hovers near whoever comes close and breathes fire at them.
  // A gnome is a statue until it wakes. near: the closest ant on foot that it can see.
  // Burning webs, and the embers a lava fairy leaves on ants.
  smoulder(dt) {
    const L = this.webs.filter(w => w.fire); for (const a of this.ants) {
      if (a.hp <= 0 || a.order?.kind === 'dug' || (a.type === 'antlion' && this.buried(a))) continue;
      const w = !this.inAir(a) && L.find(w => w.team !== a.team && dist(w, a) < MOVES.web.r); if (w) { if (!(a.singed > this.time)) this.emit('singed', a, { team: a.team }); a.singed = this.time + 1; this.hurt(a, EMBER.web * dt, { type: 'web', team: w.team }, 'web', w, MOVES.web.r); }
      if (a.dusty > this.time && a.team < WILD) this.hurt(a, EMBER.dust * dt, { type: 'embers', team: WILD }, 'embers');
    }
  }
  runGnome(a, dt) {
    const S = a.swing, near = r => { let best = null, bd = r; for (const b of this.ants) if (this.touchable(b) && !this.inAir(b) && !(this.hidden(b) && !this.lit(b, WILD))) { const d = dist(a, b); if (d < bd && dist(b, a.lair) < GUARD.gnome.chase) { bd = d; best = b; } } return best; };
    if (!a.awake) {
      a.a = 0; if (this.time - a.hurtT > 8) a.hp = min(a.maxHp, a.hp + 12 * dt);
      if (a.seekT <= 0) { a.seekT = 0.2; if (this.time - a.hurtT < 0.5 || (!(a.napT > this.time) && near(UNITS.gnome.aggro))) { a.awake = this.time; this.emit('stir', a, {}); } }
      return;
    }
    if (this.time < a.awake + GNOME.wake) return;
    if (S) {
      if (this.time < S.at) return;
      a.swing = null; a.ready = this.time + GNOME.rest; this.emit('shovel', S, { r: GNOME.r });
      for (const b of this.ants) if (this.touchable(b) && !this.inAir(b) && dist(b, S) < GNOME.r + b.r * 0.5) { if (MAPS[this.map].ice) b.chill = this.time + FROST.chill; this.hurt(b, GNOME.dmg, a); }
      if (this.hot) this.marks.push({ kind: 'coals', x: S.x, y: S.y, r: EMBER.coalsR, from: this.time, at: this.time, until: this.time + EMBER.coalsLast, hit: true }); return;
    }
    if (a.target && (a.target.hp <= 0 || !this.touchable(a.target) || this.inAir(a.target) || dist(a.target, a.lair) > GUARD.gnome.chase)) a.target = null;
    if (a.seekT <= 0) { a.seekT = 0.3; a.target = near(GNOME.sees) || a.target; }
    const t = a.target;
    if (t) {
      const d = dist(a, t); if (Math.abs(t.x - a.x) > 6) a.face = t.x < a.x ? -1 : 1;
      if (d < GNOME.reach + t.r) { if (!(a.ready > this.time)) { a.swing = { x: t.x, y: t.y, at: this.time + GNOME.wind }; this.emit('heave', a, {}); } } else this.go(a, t.x, t.y, dt); return;
    }
    if (Math.abs(a.rest.x - a.x) > 6) a.face = a.rest.x < a.x ? -1 : 1;
    const d = this.go(a, a.rest.x, a.rest.y, dt); if (d < a.r + 3 && d > 0) { const s = min(1, UNITS.gnome.speed * dt / d); a.x += (a.rest.x - a.x) * s; a.y += (a.rest.y - a.y) * s; }
    if (d < 3) { a.awake = 0; a.napT = this.time + GNOME.nap; }
  }
  runFairy(a, dt) {
    const D = a.shake; if (this.time - a.hurtT < 0.1) { a.shyT = this.time + FAIRY.flee; a.shake = null; }
    if (D && this.time >= D.at) {
      a.shake = null; a.ready = this.time + FAIRY.rest; this.emit('dust', D, { r: FAIRY.r }); for (const b of this.ants) if (this.touchable(b) && dist(b, D) < FAIRY.r + b.r * 0.5) { b.dusty = this.time + FAIRY.lasts; if (MAPS[this.map].ice) b.iced = this.time + FROST.hold; this.emit('dusted', b, { team: b.team }); }
      return;
    }
    if (D) return;
    if (a.target && (a.target.hp <= 0 || dist(a.target, a.lair) > GUARD.fairy.chase)) a.target = null;
    if (a.seekT <= 0) { a.seekT = 0.4; const t = this.nearest(a, WILD, UNITS.fairy.aggro); if (t && dist(t, a.lair) < GUARD.fairy.chase - 20) a.target = t; }
    const t = a.target, w = this.time * 1.7 + a.id;
    if (a.shyT > this.time) { this.go(a, a.lair.x + cos(a.id) * 60, a.lair.y + sin(a.id) * 60, dt, 1.5); return; }
    if (t) {
      const d = dist(a, t); if (d < FAIRY.hover + 25 && !(a.ready > this.time)) { a.shake = { x: t.x, y: t.y, at: this.time + FAIRY.wind }; this.emit('giggle', a, {}); return; }
      const R = FAIRY.hover + (a.ready > this.time ? 70 : 0); this.go(a, t.x + cos(w) * R, t.y + sin(w) * R, dt); return;
    }
    this.go(a, a.lair.x + cos(w * 0.5) * 120, a.lair.y + sin(w) * 60, dt, 0.6); if (this.time - a.hurtT > 8) a.hp = min(a.maxHp, a.hp + 8 * dt);
  }
  runDragon(a, dt) {
    const F = a.fire, { chase } = GUARD.dragon;
    if (F) {
      if (this.time < F.at) { if (a.target?.hp > 0) a.a = turn(a.a, atan2(a.target.y - a.y, a.target.x - a.x), dt * 5); return; }
      if (this.time < F.at + FIRE.lasts) { for (const b of this.ants) if (this.touchable(b)) { const d = dist(a, b), w = atan2(b.y - a.y, b.x - a.x) - a.a; if (d < FIRE.reach + b.r && (d < 26 || cos(w) > cos(FIRE.wide))) this.hurt(b, FIRE.dps * dt, a); } return; }
      a.fire = null; a.ready = this.time + FIRE.rest;
    }
    if (a.target && (a.target.hp <= 0 || dist(a.target, a.lair) > chase)) a.target = null;
    if (a.seekT <= 0) { a.seekT = 0.3; const t = this.nearest(a, WILD, UNITS.dragon.aggro); if (t && dist(t, a.lair) < chase - 20) a.target = t; }
    const t = a.target;
    if (t) {
      const d = dist(a, t); if (d < FIRE.hover + 25 && a.ready <= this.time) { a.fire = { at: this.time + FIRE.wind }; this.emit('inhale', a, {}); return; }
      const w = atan2(a.y - t.y, a.x - t.x) + (a.ready > this.time ? 0.5 : 0); this.go(a, t.x + cos(w) * FIRE.hover, t.y + sin(w) * FIRE.hover, dt); a.a = turn(a.a, atan2(t.y - a.y, t.x - a.x), dt * 14); return;
    }
    const w = this.time * 0.55 + a.id; this.go(a, a.lair.x + cos(w) * 105, a.lair.y + sin(w) * 80, dt, 0.6); if (this.time - a.hurtT > 8) a.hp = min(a.maxHp, a.hp + 12 * dt);
  }
  exposed(p) {
    const { near, off } = this.between(p); return near > TROUBLE.safe && off < TROUBLE.off * WORLD.s && p.x > 40 && p.y > 40 && p.x < WORLD.w - 40 && p.y < WORLD.h - 40;
  }
  spot() { for (let i = 0; i < 60; i++) { const p = { x: 60 + this.rand() * (WORLD.w - 120), y: 60 + this.rand() * (WORLD.h - 120) }; if (this.exposed(p)) return p; } return { ...LAIR }; }
  // Whether trouble can touch an ant.
  touchable(a) { return a.team < WILD && a.hp > 0 && a.order.kind !== 'dug'; }
  runTrouble(dt) {
    const M = MAPS[this.map], T = this.trouble, kind = T ? T.kind : M.trouble[this.turns % M.trouble.length];
    if (!T && kind === 'snow' && this.melted) { /* the snowman is gone for good */ }
    else if (!T) {
      const wait = ['glass', 'bird', 'spray', 'mower'].includes(kind) ? this.raining() || this.dark || this.night() > 0 : this.hot && (this.erupting() || this.wetAt - this.time < 32);
      if (this.time >= this.troubleAt) { if (wait) this.troubleAt = this.time + 8; else this.startTrouble(kind); }
    } else if (kind === 'glass') this.burn(T, dt);
    else if (kind === 'spray' || kind === 'mower') this.sweep(T, dt);
    else if (kind === 'ufo') this.abduct(T, dt);
    else if (this.time >= T.next && T.left.length) this.drop(T);
    else if (T.isMan && this.time < max(T.leaves, T.hurtT + 15)) { if (this.time >= T.next && this.guard(T)) this.drop(T); }
    else if (!T.left.length && !this.marks.some(m => m.kind !== 'mown' && m.kind !== 'coals')) this.endTrouble();
    for (const m of this.marks) {
      if (!m.hit && this.time >= m.at) {
        m.hit = true; const D = { stomp: STEPS, snowball: SNOW, burst: BURST, bird: BIRD, meteor: METEOR }[m.kind]; this.emit(m.kind, m, {});
        if (m.kind === 'bird') { for (const a of this.ants.filter(a => this.touchable(a) && !this.covered(a) && dist(a, m) < m.r + a.r).sort((a, b) => dist(a, m) - dist(b, m)).slice(0, BIRD.takes)) this.hurt(a, D.dmg, undefined, 'bird'); continue; }
        for (const a of this.ants) if (this.touchable(a) && !(this.inAir(a) && m.kind !== 'stomp') && dist(a, m) < m.r) { if (m.kind === 'snowball') a.chill = this.time + SNOW.chill; this.hurt(a, D.dmg, undefined, m.kind, m.kind === 'burst' ? m : null, m.r * 0.8); }
      }
      if (m.kind === 'cloud') for (const a of this.ants) if (this.touchable(a) && dist(a, m) < m.r + a.r * 0.5) { this.hurt(a, SPRAY.dps * dt, undefined, 'spray', m, m.r); a.sick = max(a.sick || 0, this.time + SPRAY.sick); a.sickBy = WILD; if (hand(a.type) && a.order.kind === 'gather') a.flee = max(a.flee, 1.2); }
      if (m.kind === 'coals') for (const a of this.ants) if (this.touchable(a) && !this.inAir(a) && dist(a, m) < m.r) this.hurt(a, EMBER.coals * dt, undefined, 'coals', m, m.r);
      if (m.hit && m.kind === 'burst') for (const a of this.ants) if (this.touchable(a) && !this.inAir(a) && dist(a, m) < m.r * 0.8) this.hurt(a, BURST.dps * dt, undefined, 'burst', m, m.r * 0.8);
    }
    this.marks = this.marks.filter(m => m.until > this.time);
  }
  endTrouble() { if (this.trouble?.isMan) this.byId.delete(this.trouble.id); this.trouble = null; this.troubleAt = this.time + (TROUBLE.every + (this.rand() - 0.5) * 2 * TROUBLE.spread) / this.often('wild'); }
  // The bug spray and the mower: both follow a straight lane, from T.a0 to T.b0, that shows before they come.
  lane(kind) {
    const wide = kind === 'spray', long = WORLD.four ? 2000 : 1200 * WORLD.s, w = WORLD.four ? this.rand() * PI * 2 : 1.088 + (this.rand() - 0.5) * (wide ? 0.9 : 0.34), cx = cos(w), cy = sin(w), off = (this.rand() - 0.5) * (wide ? 460 : 240) * WORLD.s, at = d => ({ x: LAIR.x + cx * d + cy * off, y: LAIR.y + cy * d - cx * off });
    const inside = q => (wide ? this.exposed(q) : q.x > 0 && q.y > 0 && q.x < WORLD.w && q.y < WORLD.h); let lo = 0, hi = 0; while (inside(at(lo - 20)) && lo > -long) lo -= 20; while (inside(at(hi + 20)) && hi < long) hi += 20;
    if (!wide) { lo -= 170; hi += 170; } return this.rand() < 0.5 ? [at(lo), at(hi)] : [at(hi), at(lo)];
  }
  sweep(T, dt) {
    if (this.time < T.next) return; const mow = T.kind === 'mower', D = mow ? MOWER : SPRAY, n = dist(T.a0, T.b0), cx = cos(T.a), cy = sin(T.a);
    T.went = min(n, T.went + D.speed * dt); T.x = T.a0.x + cx * T.went; T.y = T.a0.y + cy * T.went;
    while (T.laid <= T.went) {
      const x = T.a0.x + cx * T.laid, y = T.a0.y + cy * T.laid, lasts = mow ? MOWER.shows : SPRAY.hangs; T.laid += D.step;
      if (x > -30 && y > -30 && x < WORLD.w + 30 && y < WORLD.h + 30) this.marks.push({ kind: mow ? 'mown' : 'cloud', hit: true, x, y, r: mow ? MOWER.half : SPRAY.r, a: T.a, from: this.time, at: this.time, until: this.time + lasts });
    }
    if (mow) for (const a of this.ants) { const dx = a.x - T.x, dy = a.y - T.y; if (this.touchable(a) && !this.inAir(a) && Math.abs(dx * cx + dy * cy) < MOWER.long + a.r && Math.abs(dy * cx - dx * cy) < MOWER.half + a.r * 0.5) this.hurt(a, MOWER.dps * dt, undefined, 'mower'); }
    if (T.went >= n) this.endTrouble();
  }
  // A bird can't land beside anything tall, so ants there are safe from it.
  covered(p) { return this.rocks.some(k => k.kind !== 'water' && !SNAP[k.kind] && dist(k, p) < k.r + BIRD.cover); }
  startTrouble(kind) {
    this.turns++;
    const p = this.spot(), T = this.trouble = { kind, x: p.x, y: p.y, from: this.time, next: this.time + TROUBLE.warn, left: [] };
    if (kind === 'spray' || kind === 'mower') { const [a, b] = this.lane(kind); Object.assign(T, { a0: a, b0: b, a: atan2(b.y - a.y, b.x - a.x), went: 0, laid: 0, x: clamp(a.x, 40, WORLD.w - 40), y: clamp(a.y, 40, WORLD.h - 40) }); }
    else if (kind === 'ufo') Object.assign(T, { until: this.time + TROUBLE.warn + UFO.lasts, took: 0 });
    else if (kind === 'glass') T.until = this.time + TROUBLE.warn + GLASS.lasts;
    else if (kind === 'steps') {
      // One walk across the open ground, along a new line each time.
      const s = this.rand() < 0.5 ? 1 : -1, off = (this.rand() - 0.5) * 420, w0 = WORLD.four ? this.rand() * PI * 2 : 1.088 + (this.rand() - 0.5) * 0.8, cx = cos(w0), cy = sin(w0); T.a = atan2(cy * s, cx * s);
      for (let n = WORLD.four ? 8 : floor(6 * WORLD.s), i = -n; i <= n; i++) { const w = i * STEPS.stride * s, side = off + (i % 2 ? 38 : -38), q = { x: LAIR.x + cx * w + cy * side, y: LAIR.y + cy * w - cx * side, foot: i % 2 ? 1 : -1 }; if (this.exposed(q)) T.left.push(q); }
      Object.assign(T, { x: T.left[0].x, y: T.left[0].y });
    } else if (kind === 'bird') { const s = floor(this.rand() * 2); T.left = Array.from({ length: BIRD.dives }, (_, i) => i + s); }
    else { T.left = Array.from({ length: kind === 'snow' ? SNOW.balls : kind === 'meteor' ? METEOR.count : BURST.count }, (_, i) => i); if (kind === 'snow') { let q; for (let i = 0; i < 30; i++) { const x = ((WORLD.four ? 1090 : 640) + this.rand() * 620) * WORLD.s, y = 150 + this.rand() * 120; q = WORLD.four ? images({ x, y })[floor(this.rand() * 4)] : this.rand() < 0.5 ? { x, y } : { x: WORLD.w - x, y: WORLD.h - y + 60 }; q.y = min(q.y, WORLD.h - 70); if (this.rocks.every(k => dist(k, q) > k.r + 70)) break; } Object.assign(T, q, { isMan: true, id: this.nextId++, team: WILD, r: 38, hp: SNOW.hp, maxHp: SNOW.hp, hurtT: -99, leaves: this.time + SNOW.stays }); this.byId.set(T.id, T); } }
    this.emit('trouble', T, { what: kind });
  }
  // The next footstep, snowball or burst. Snowballs and bursts look for ants of each colony in turn.
  // The nearest ant that has come too close to the snowman.
  guard(T) { let best = null, bd = SNOW.sees; for (const a of this.ants) if (this.touchable(a) && !this.hidden(a)) { const d = dist(a, T); if (d < bd) { bd = d; best = a; } } return best; }
  drop(T) {
    const D = { steps: STEPS, snow: SNOW, burst: BURST, bird: BIRD, meteor: METEOR }[T.kind], q = T.left.shift(), L = this.foes(WILD), whose = L[q % L.length]?.id; let p = q;
    if (T.kind === 'bird') {
      // It goes for the thickest crowd in the open, of each colony in turn.
      const open = this.ants.filter(a => this.touchable(a) && this.exposed(a) && !this.covered(a)); let bs = 0; p = null;
      for (const a of open) { const n = open.filter(b => dist(a, b) < BIRD.crowd).length + (a.team === whose ? 100 : 0); if (n > bs) { bs = n; p = a; } }
      for (let i = 0; i < 20 && (!p || this.covered(p)); i++) p = this.spot(); T.x = p.x; T.y = p.y;
    } else if (T.isMan && this.guard(T)) { const a = this.guard(T); p = { x: a.x + (this.rand() - 0.5) * 50, y: a.y + (this.rand() - 0.5) * 50 }; }
    else if (T.kind !== 'steps') {
      const near = this.rand() < 0.75 ? this.ants.filter(a => a.team === whose && this.touchable(a) && this.exposed(a)) : []; p = this.spot();
      if (near.length) { const a = near[floor(this.rand() * near.length)], t = { x: a.x + (this.rand() - 0.5) * 70, y: a.y + (this.rand() - 0.5) * 70 }; if (this.exposed(t)) p = t; }
    }
    this.marks.push({ kind: { steps: 'stomp', snow: 'snowball', burst: 'burst', bird: 'bird', meteor: 'meteor' }[T.kind], x: p.x, y: p.y, r: D.r, from: this.time, at: this.time + D.lead, until: this.time + D.lead + D.shows, a: T.a, foot: p.foot, sx: T.x, sy: T.y });
    T.next = this.time + D.gap;
  }
  // The hot spot under a magnifying glass creeps toward the thickest crowd it can reach.
  burn(T, dt) {
    if (this.time >= T.until || this.raining() || this.dark) { this.endTrouble(); return; }
    if (this.time < T.next) return;
    this.hunt(T, GLASS, dt);
    for (const a of this.ants) if (this.touchable(a) && dist(a, T) < GLASS.r + a.r) this.hurt(a, GLASS.dps * dt, undefined, 'heat', T, GLASS.r);
  }
  // Creeps toward the thickest crowd in the open.
  hunt(T, D, dt) {
    if (!(T.look > this.time)) {
      T.look = this.time + 0.5; let best = null, bs = -1e9; const open = this.ants.filter(a => this.touchable(a) && this.exposed(a));
      for (const a of open) { const s = min(8, open.filter(b => dist(a, b) < D.crowd).length) * 55 - dist(a, T); if (s > bs) { bs = s; best = a; } }
      T.to = best ? { x: best.x, y: best.y } : dist(T, T.to || T) < 20 || !T.to ? this.spot() : T.to;
    }
    const d = dist(T, T.to), s = min(d, D.speed * dt), q = d ? { x: T.x + (T.to.x - T.x) / d * s, y: T.y + (T.to.y - T.y) / d * s } : T; if (this.exposed(q)) { T.x = q.x; T.y = q.y; }
  }
  // How far an ant stands inside danger that can be seen coming, with the way out, or null.
  peril(a) {
    const T = this.trouble, at = (p, r) => { const d = dist(a, p); return d < r + a.r + 12 ? { x: p.x + ((a.x - p.x) / d || 1) * (r + 60), y: p.y + ((a.y - p.y) / d || 0) * (r + 60) } : null; };
    if (T?.kind === 'glass' && this.time >= T.next) { const out = at(T, GLASS.r + 22); if (out) return out; }
    if (T?.kind === 'ufo' && !T.off && this.time >= T.next) { const out = at(T, UFO.r + 25); if (out) return out; }
    for (const f of this.fences) if (this.sparks(f)) { const dx = a.x - f.x, dy = a.y - f.y, s = dy * cos(f.a) - dx * sin(f.a), l = dx * cos(f.a) + dy * sin(f.a), k = s < 0 ? -1 : 1; if (Math.abs(l) < FENCE.half && Math.abs(s) < FENCE.near + a.r + 10) return { x: a.x - sin(f.a) * 50 * k, y: a.y + cos(f.a) * 50 * k }; }
    if (T?.a0) { const w = T.kind === 'mower' ? MOWER.half : SPRAY.r, dx = a.x - T.a0.x, dy = a.y - T.a0.y, l = dx * cos(T.a) + dy * sin(T.a), s = dy * cos(T.a) - dx * sin(T.a); if (Math.abs(s) < w + a.r + 14 && l > T.went - 90 && l < dist(T.a0, T.b0) + 40) { const o = (s < 0 ? -1 : 1) * (w + 65); return { x: T.a0.x + cos(T.a) * l - sin(T.a) * o, y: T.a0.y + sin(T.a) * l + cos(T.a) * o }; } }
    for (const m of this.marks) if (!m.hit || m.kind === 'burst' || m.kind === 'coals' || m.kind === 'cloud') { const out = at(m, m.r); if (out) return out; }
    for (const w of this.webs) if (w.fire && w.team !== a.team && !this.inAir(a)) { const out = at(w, MOVES.web.r); if (out) return out; }
    for (const p of this.puddles) if (p.team !== a.team && !this.inAir(a)) { const out = at(p, ACID.r * 0.8 - 12); if (out) return out; }
    return null;
  }
  runRains(dt) {
    for (const r of this.rains) if ((r.t -= dt) <= 0) {
      r.t = 0.5; const by = { type: 'spitter', team: r.team }, hit = POWERS.rain.dps * 0.5;
      for (const a of this.ants) if (a.team !== r.team && a.hp > 0 && dist(a, r) < POWERS.rain.r + a.r) this.hurt(a, hit, by, 'rain', r, POWERS.rain.r);
      for (const foe of this.foes(r.team)) if (dist(foe, r) < POWERS.rain.r) this.hurt(foe, hit * 3, by);
    }
    this.rains = this.rains.filter(r => r.until > this.time);
  }
  advance(team) {
    const c = this.colonies[team], next = AGES[c.age + 1];
    if (!next) return 'Already a great hill';
    if (c.out) return 'Your queen needs a new nest first';
    if (c.dig) return 'Your diggers are busy';
    if (!c.chambers.den) return 'Dig a soldier den first';
    if (c.food < next.cost) return `Need ${next.cost} food`;
    c.food -= next.cost; c.dig = { key: 'age', t: 0, total: next.time * 0.8 ** this.has(team, 'dig') }; return '';
  }
  // Research runs beside digging, one subject at a time.
  learn(team, key) {
    const c = this.colonies[team], d = RESEARCH[key], lv = c.research[key];
    if (c.out) return 'Your queen needs a new nest first';
    if (c.study) return 'Already researching';
    if (d.rules && c.research[d.rules]) return `You chose ${RESEARCH[d.rules].name.toLowerCase()} instead`;
    if (lv >= d.cost.length) return 'Fully researched';
    if (!c.chambers.den) return 'Dig a soldier den first';
    if (d.age[lv] > c.age) return `Grow into a ${AGES[d.age[lv]].name.toLowerCase()} first`;
    const p = this.price(d, lv), no = this.lack(team, p); if (no) return no;
    this.pay(team, p); c.study = { key, t: 0, total: d.time[lv] }; return '';
  }
  // Why a wall or tower can't go here, or ''.
  canBuild(team, kind, x, y) {
    const c = this.colonies[team], b = BUILDS[kind], p = { x, y };
    if (b.age > c.age) return `Grow into a ${AGES[b.age].name.toLowerCase()} first`;
    if (this.builds.filter(q => q.team === team && q.kind === kind).length >= b.max) return `You can have ${b.max} ${b.name.toLowerCase()}s at once`;
    const no = this.lack(team, this.price(b)); if (no) return no;
    if (x < 25 || y < 25 || x > WORLD.w - 25 || y > WORLD.h - 25 || !this.knows(team, x, y)) return 'Pick a place your ants have seen';
    if (kind === 'hole' && dist(p, c) < TUNNEL.min) return 'Too close to home to need a tunnel';
    if (this.posts.some(q => dist(q, p) < b.r + 34)) return 'Something is in the way';
    if (this.foes(team).some(f => dist(p, f) < (kind === 'hole' ? TUNNEL.fromFoe : BUILD.fromFoe))) return 'Too close to the enemy nest';
    if (dist(p, c) < BUILD.fromNest + b.r) return 'Too close to your nest';
    if (kind === 'nest' && [c, ...this.builds.filter(q => q.kind === 'nest' && q.team === team)].some(q => dist(q, p) < HOUSE.fromNest)) return 'Too close to another nest. Spread out';
    if (this.rocks.some(k => dist(k, p) < k.r + b.r * 0.6) || this.foods.some(f => dist(f, p) < f.r + b.r + 8) || this.builds.some(q => dist(q, p) < (q.kind === 'wall' && kind === 'wall' ? BUILD.gap - 3 : q.r + b.r))) return 'Something is in the way';
    if (this.land(p) === STREAM || (this.hot && landOf(this.map, true)[cellOf(p.x, p.y)] === STREAM)) return this.hot ? 'Lava can reach this spot' : 'The ground is too wet here';
    if (kind === 'net' && !this.fishy(p)) return 'Set it beside a pond or ice hole that has a fish in it';
    if (this.pits().some(q => dist(q, p) < q.r + b.r)) return 'The sand is too loose here';
    return '';
  }
  // Marks out one or more of a kind and sends the given workers to build them. Returns '' if at least one was placed.
  build(team, kind, spots, ids) {
    let first = null, no = 'Pick a place your ants have seen';
    for (const p of spots) {
      no = this.canBuild(team, kind, p.x, p.y); if (no) continue;
      const d = BUILDS[kind], b = { id: this.nextId++, isBuild: true, kind, team, x: p.x, y: p.y, r: d.r, maxHp: d.hp, hp: d.hp * 0.15, done: 0, cd: 0, hurtT: -9, seed: this.rand() };
      this.pay(team, this.price(d)); this.builds.push(b); this.byId.set(b.id, b); first ||= b;
    }
    if (!first) return no;
    this.command(team, ids, { buildId: first.id }); return '';
  }
  // An earthworm digs from beside the nest to the spot p. Both ends open together, and losing one closes the other.
  tunnel(team, p) {
    if (this.colonies[team].out) return 'Your queen needs a new nest first';
    const no = this.canBuild(team, 'hole', p.x, p.y); if (no) return no;
    const c = this.colonies[team], d = BUILDS.hole, face = atan2(LAIR.y - c.y, LAIR.x - c.x), ends = [this.nook(c, face, 0.45 * (this.tunnels(team).length ? -1 : 1), 172, d.r), p]; this.pay(team, this.price(d));
    const [a, b] = ends.map(q => { const h = { id: this.nextId++, isBuild: true, kind: 'hole', team, x: q.x, y: q.y, r: d.r, maxHp: d.hp, hp: d.hp * 0.15, done: 0, cd: 0, hurtT: -99, seed: this.rand() }; this.builds.push(h); this.byId.set(h.id, h); return h; });
    a.pair = b.id; b.pair = a.id; a.home = true; return '';
  }
  // Open ground about far away from a nest, near the given direction.
  nook(c, face, off, far, r) {
    for (let i = 0; i < 90; i++) {
      const an = face + off + (i % 2 ? 1 : -1) * ceil(i / 2 % 15) * 0.21, d = far + floor(i / 30) * 40, p = { x: c.x + cos(an) * d, y: c.y + sin(an) * d };
      if (p.x < 45 || p.y < 45 || p.x > WORLD.w - 45 || p.y > WORLD.h - 45 || this.land(p) === STREAM) continue;
      if (![...this.rocks, ...this.foods, ...this.builds].some(k => dist(k, p) < k.r + r + 6)) return p;
    }
    return { x: c.x + cos(face + off) * far, y: c.y + sin(face + off) * far };
  }
  // Every open tunnel of a colony, as pairs of ends.
  tunnels(team) {
    if (this.tunT !== this.time) { this.tunT = this.time; this.tunL = this.colonies.map(({ id: n }) => this.builds.filter(b => b.kind === 'hole' && b.team === n && b.home && b.done >= 1 && b.hp > 0 && this.byId.has(b.pair)).map(b => [b, this.byId.get(b.pair)])); }
    return this.tunL[team];
  }
  // The end of a tunnel to walk to when that beats walking the d that is left, with the end it leads to.
  shortcut(a, tx, ty, d) {
    let best = null, bd = d * 0.78 - 40;
    for (const [p, q] of this.tunnels(a.team)) for (const [from, to] of [[p, q], [q, p]]) { const l = dist(a, from) + hypot(to.x - tx, to.y - ty); if (l < bd) { bd = l; best = [from, to]; } }
    return best;
  }
  // Running water carries along whoever is wading, from the middle of the map to its edges. Slow ants can still make headway.
  flow(dt) {
    if (this.hot || !MAPS[this.map].stream) return; const { streams } = terrain(this.map);
    for (const a of this.ants) {
      if (a.lair || a.tail || a.order.kind === 'dug' || this.inAir(a) || this.land(a) !== STREAM) continue; let bd = 1e9, bx = 0, by = 0;
      for (const l of streams) for (let i = 1; i < l.length; i++) { const p = { x: l[i - 1][0], y: l[i - 1][1] }, q = { x: l[i][0], y: l[i][1] }, d = toLine(a.x, a.y, l[i - 1], l[i]), n = dist(p, q); if (d < bd) { bd = d; bx = (q.x - p.x) / n; by = (q.y - p.y) / n; } }
      const wet = this.raining(), v = min(wet ? TERRAIN.rush : TERRAIN.current, UNITS[a.type].speed * (wet ? TERRAIN.flood : TERRAIN.wade) * 0.65) * dt; a.x = clamp(a.x + bx * v, 8, WORLD.w - 8); a.y = clamp(a.y + by * v, 8, WORLD.h - 8);
    }
  }
  // Sends the nearest rested butterfly to drop its powder on a spot.
  powder(team, ids, p) {
    const L = ids.map(i => this.byId.get(i)).filter(a => a && a.team === team && a.type === 'flutter' && a.hp > 0), able = L.filter(a => (a.ready || 0) <= this.time && a.order.kind !== 'powder').sort((a, b) => dist(a, p) - dist(b, p));
    if (!L.length) return 'Select a butterfly first'; if (!able.length) return L.some(a => a.order.kind === 'powder') ? 'Already on its way' : `Ready in ${ceil(min(...L.map(a => a.ready)) - this.time)} seconds`;
    able[0].order = { kind: 'powder', x: clamp(p.x, 10, WORLD.w - 10), y: clamp(p.y, 10, WORLD.h - 10) }; able[0].target = null; return '';
  }
  dust(a) {
    const m = MOVES.powder; a.ready = this.time + m.cool; this.emit('powder', a, { team: a.team });
    // Nobody can be kept asleep: after a nap an ant stays awake for a while.
    for (const b of this.ants) if (b.team !== a.team && b.hp > 0 && b.type !== 'queen' && b.type !== 'mantis' && b.order?.kind !== 'dug' && !(b.fresh > this.time) && dist(a, b) < m.r + b.r) { b.nap = this.time + m.lasts; b.fresh = b.nap + m.rest; b.moving = false; }
  }
  // On the volcano webs are spun of fire.
  web(a, at) { const wild = a.team === WILD; this.webs.push({ x: at.x, y: at.y, team: a.team, fire: this.hot, until: this.time + (wild ? EMBER.webLasts : MOVES.web.lasts) }); a.ready = this.time + (wild ? EMBER.webRest : MOVES.web.cool); this.emit('web', at, { team: a.team }); }
  // Uses a special move with every given ant that is able to. Returns '' or a reason.
  move(team, key, ids) {
    const m = MOVES[key], c = this.colonies[team], list = ids.map(i => this.byId.get(i)).filter(a => a && a.team === team && (m.by === 'any' || a.type === m.by) && a.hp > 0), when = key === 'hide' ? 'shy' : 'ready';
    if (!list.length) return `Select ${m.by}s first`;
    if (m.research && !c.research[m.research]) return `Research ${RESEARCH[m.research].name.toLowerCase()} first`;
    const able = list.filter(a => (a[when] || 0) <= this.time);
    if (key === 'fly' && this.raining()) return 'Too wet to fly';
    if (!able.length) return `Ready in ${ceil(min(...list.map(a => a[when])) - this.time)} seconds`;
    let used = 0;
    for (const a of able) {
      if (key === 'fly') { a.air = this.time + m.lasts; a.block = 0; a.target = null; }
      else if (key === 'hide') { a.hid = this.time + m.lasts; a.target = null; }
      else if (key === 'web') this.web(a, this.nearest(a, team, 190) || a);
      else if (key === 'burst') a.burst = true;
      else if (key === 'boom') this.prime(a);
      else {
        const near = this.ants.filter(b => b.team !== team && b.hp > 0 && !this.inAir(b) && dist(a, b) < m.r + b.r), wall = this.builds.filter(b => b.team !== team && dist(a, b) < m.r + b.r);
        if (!near.length && !wall.length) continue;
        for (const b of [...near, ...wall]) { this.hurt(b, m.dmg, a); if (!b.isBuild && !b.lair && !b.tail) { const d = dist(a, b) || 1, p = this.free(b.x + (b.x - a.x) / d * 34, b.y + (b.y - a.y) / d * 34, b.r); b.x = p.x; b.y = p.y; } }
        this.emit('slam', a, { team });
      }
      a[when] = this.time + m.cool; used++;
    }
    return used ? '' : 'No enemies close enough';
  }
  hidden(a) { return a.hid > this.time || this.dug(a); }
  dug(a) { return a.order?.kind === 'dug' && this.time >= a.order.at + DUG.takes; }
  // Hidden, and nothing gives it away to the given side.
  unseen(a, team) { return this.hidden(a) && !this.lit(a, team); }
  // Climbs out of the ground.
  emerge(a, pounce) { a.order = hand(a.type) ? { kind: 'gather' } : { kind: 'guard', x: a.x, y: a.y }; if (pounce) a.pounce = this.time + 3; this.emit('burrow', a, { team: a.team }); }
  // The nearest thing of a colony's that workers could mend or finish. The home nest is known as 'home'.
  broken(team, p) {
    const c = this.colonies[team]; let best = !c.out && c.hp < c.maxHp ? 'home' : null, bd = best ? dist(c, p) : 1e9;
    for (const b of this.builds) if (b.team === team && (b.done < 1 ? !b.house && b.kind !== 'hole' : b.hp < b.maxHp)) { const d = dist(b, p); if (d < bd) { bd = d; best = b.id; } }
    return best;
  }
  // A firefly shows its colony whoever hides near it.
  lit(p, team) { return (p.order?.kind === 'dug' && this.ants.some(a => a.team === team && a.hp > 0 && UNITS[a.type].aggro && dist(a, p) < DUG.spot)) || team < WILD && this.ants.some(a => a.type === 'firefly' && a.team === team && a.hp > 0 && dist(a, p) < 220); }
  // True when a can't get at t, because t flies too high for it. Spitters always can, and so can other fliers.
  beyond(a, t) { return t.air > this.time ? !reachesUp(a) : !!UNITS[t.type]?.high && !reachesUp(a) && !UNITS[a.type]?.flies && !(a.air > this.time); }
  // Acid that is on its way down, and the puddles it leaves.
  runAcid(dt) {
    for (const d of this.drops) if (this.time >= d.at) {
      const by = { type: 'spitter', team: d.team }, near = b => b.team !== d.team && b.hp > 0 && dist(b, d) < ACID.r + b.r; d.dead = true; this.emit('acid', d, { team: d.team });
      for (const b of this.ants) if (near(b) && !this.inAir(b) && b.order?.kind !== 'dug' && !(b.type === 'antlion' && this.buried(b))) { if (b.team < WILD) this.warnAcid(b); this.hurt(b, d.dmg, by, 'acid'); }
      for (const b of this.builds) if (near(b)) this.hurt(b, d.dmg, by);
      for (const k of this.beasts()) if (k.hp > 0 && dist(k, d) < ACID.r + k.r) this.hurt(k, d.dmg, by);
      for (const c of this.foes(d.team)) if (!c.out && dist(c, d) < ACID.r + c.r) this.hurt(c, d.dmg, by);
      this.puddles.push({ x: d.x, y: d.y, team: d.team, from: this.time, until: this.time + ACID.lasts });
    }
    this.drops = this.drops.filter(d => !d.dead); this.puddles = this.puddles.filter(p => p.until > this.time);
    if (this.puddles.length) for (const a of this.ants) if (a.hp > 0 && !this.inAir(a) && a.order?.kind !== 'dug' && !(a.type === 'antlion' && this.buried(a))) { const p = this.puddles.find(q => q.team !== a.team && dist(q, a) < ACID.r * 0.8); if (p) this.hurt(a, ACID.dps * dt, { type: 'spitter', team: p.team }, 'acid'); }
  }
  warnAcid(a) { const c = this.colonies[a.team]; if (this.time > (c.acidT || 0)) { c.acidT = this.time + 60; this.emit('bombed', a, { team: a.team }); } }
  // Hover over a target and let go.
  bombard(a, t, dt) {
    if (dist(a, t) > max(ACID.near, t.r * 0.7)) { this.go(a, t.x, t.y, dt); return; }
    a.a = turn(a.a, atan2(t.y - a.y, t.x - a.x), dt * 3); if (a.cd > 0) return;
    a.hid = 0; a.cd = UNITS.bomber.cd * (0.92 + this.rand() * 0.16); a.biteT = this.time;
    this.drops.push({ x: t.x, y: t.y, fx: a.x, fy: a.y, from: this.time, at: this.time + ACID.falls, team: a.team, dmg: this.bite(a) });
  }
  inAir(a) { return a.air > this.time || (a.leap && this.time >= a.leap.at) || !!UNITS[a.type]?.flies; }
  grown(c) {
    c.age++; c.maxHp += AGE_NEST_HP; c.hp += AGE_NEST_HP;
    // Ants already alive toughen up too, and heal by the amount they gain.
    for (const a of this.ants) if (a.team === c.id) { const gain = UNITS[a.type].hp * AGE_HP * KINDS[c.kind].hp * (1 + 0.12 * this.has(c.id, 'shell')); a.maxHp += gain; a.hp += gain; }
    this.emit('age', c, { team: c.id, age: c.age });
  }
  // goal: { x, y } for a march, plus targetId (enemy ant), nest (enemy nest) or foodId. path adds stops on the way.
  canDig(a) { return a.type !== 'queen' && !UNITS[a.type].flies && !this.inAir(a) && ![STREAM, FROZEN].includes(this.land(a)); }
  command(team, ids, goal) {
    const list = ids.map(i => this.byId.get(i)).filter(a => a && a.team === team && a.hp > 0);
    const spots = spiral(list.length), home = this.colonies[team];
    const away = goal.heed ? this.parting(team, list, goal) : null;
    const cx = list.reduce((s, a) => s + a.x, 0) / (list.length || 1), cy = list.reduce((s, a) => s + a.y, 0) / (list.length || 1);
    // Closest ants take the closest spots, which keeps groups from crossing over themselves.
    if (goal.x != null) list.sort((a, b) => hypot(a.x - cx, a.y - cy) - hypot(b.x - cx, b.y - cy));
    list.forEach((a, i) => {
      a.target = null; a.flee = 0; a.work = 0; a.block = 0;
      if (a.order.kind === 'settle') home.food += a.order.paid;
      if (goal.settle) {
        if (a.type !== 'queen' || this.canSettle(team, a)) return; const near = !!this.haven(team, a), paid = near ? 0 : min(EXILE.cost, floor(home.food)); home.food -= paid;
        a.order = { kind: 'settle', x: a.x, y: a.y, t: 0, paid, total: near ? 2 : EXILE.time + EXILE.slow * (1 - paid / EXILE.cost) }; return;
      }
      if (goal.dig) { if (goal.dig === 'up') { if (a.order.kind === 'dug') this.emerge(a); } else if (this.canDig(a) && a.order.kind !== 'dug') { a.order = { kind: 'dug', x: a.x, y: a.y, at: this.time }; this.emit('burrow', a, { team }); } return; }
      if (a.order.kind === 'dug') this.emit('burrow', a, { team });
      if (goal.retreat) { const s = spots[i], h = this.base(team, a), f = this.ahead(home); a.order = { kind: 'retreat', x: h.x + s.x + f.x * 80, y: h.y + s.y + f.y * 60 }; }
      else if (goal.foodId && hand(a.type)) a.order = { kind: 'gather', foodId: goal.foodId, told: true };
      else if (goal.gather) { if (hand(a.type)) a.order = { kind: 'gather' }; }
      else if (goal.buildId) { if (a.type === 'worker') a.order = { kind: 'build', id: goal.buildId }; }
      else if (goal.repair) { const id = a.type === 'worker' && this.broken(team, a); if (id) a.order = { kind: 'build', id, repair: true }; }
      else if (goal.fight && a.type === 'worker') { const p = this.free(goal.x + spots[i].x, goal.y + spots[i].y, a.r); a.order = { kind: 'fight', x: p.x, y: p.y, calm: 0 }; }
      else if (goal.hold) { if (!hand(a.type)) a.order = { kind: 'hold', x: a.x, y: a.y }; }
      else if (goal.patrol) { if (!hand(a.type)) a.order = { kind: 'patrol', to: 1, ends: [{ x: a.x, y: a.y }, this.free(goal.x + spots[i].x, goal.y + spots[i].y, a.r)] }; }
      else if ((goal.targetId || goal.nest != null) && a.type !== 'worker' && !UNITS[a.type].aggro) {
        // Helpers that don't fight stop a little short of the enemy. Bees carry on with their work.
        const t = goal.targetId ? this.byId.get(goal.targetId) : this.seat(goal.nest); if (!t || hand(a.type)) return;
        const d = dist(a, t) || 1, k = max(0, d - t.r - 130) / d, p = this.free(a.x + (t.x - a.x) * k + spots[i].x / 2, a.y + (t.y - a.y) * k + spots[i].y / 2, a.r); a.order = { kind: 'move', x: p.x, y: p.y, path: [] };
      }
      else if (goal.targetId) a.order = { kind: 'attack', targetId: goal.targetId };
      else if (goal.nest != null) a.order = { kind: 'attack', nest: goal.nest };
      else {
        const p = this.free(goal.x + spots[i].x, goal.y + spots[i].y, a.r);
        a.order = { kind: 'move', x: p.x, y: p.y, path: (goal.path || []).map(q => ({ x: q.x + spots[i].x, y: q.y + spots[i].y })) }; if (away?.has(a)) a.order.leave = true;
      }
    });
  }
  free(x, y, r) {
    x = clamp(x, 15, WORLD.w - 15); y = clamp(y, 15, WORLD.h - 15);
    this.houses(); for (const k of this.blocks) { const dx = x - k.x, dy = y - k.y, d = hypot(dx, dy) || 1, R = k.r + r + 4; if (d < R) { x = k.x + dx / d * R; y = k.y + dy / d * R; } }
    return this.hot ? this.dry(x, y) : { x, y };
  }

  // ---------- one tick ----------
  step(dt) {
    this.fit();
    if (this.winner !== null) { this.fly(dt); return; }
    this.time += dt; if (this.harms.length) this.harms = this.harms.filter(h => this.time - h.last < 1.4);
    for (const a of this.ants) { a.ox = a.x; a.oy = a.y; a.moving = false; }
    for (const c of this.colonies) this.runNest(c, dt);
    if (this.hot && this.time >= this.wetAt - LAVA.warn && this.shook !== this.wetAt) { this.shook = this.wetAt; this.emit('rumble', LAIR, {}); }
    if (MAPS[this.map].showers && this.time >= this.wetAt) { this.wet = this.time + SHOWER.lasts; this.wetAt = this.time + SHOWER.every; this.emit('shower', LAIR, {}); }
    if (MAPS[this.map].wasps && !((this.raining() || this.dark) && this.raidT <= RAID.warn && !this.raidFrom)) this.runRaid(dt);
    if (MAPS[this.map].centipede && this.time >= this.crawlAt) {
      this.crawlAt = this.time + CROSSING.every; const west = WORLD.four ? 900 : 700, x = (west + this.rand() * 1000) * WORLD.s, up = this.rand() < 0.5, a = this.spawn('centipede', WILD, x, up ? 12 : WORLD.h - 12);
      a.a = up ? PI / 2 : -PI / 2; a.exit = { x: (west + this.rand() * 1000) * WORLD.s, y: up ? WORLD.h - 10 : 10 }; a.stay = CROSSING.stay; a.tail = Array.from({ length: 10 }, () => [a.x, a.y]); this.emit('centipede', a, {});
    }
    if (MAPS[this.map].trouble) this.runTrouble(dt);
    this.runGas(); this.runFences(); this.runLeapers(); this.runDrift(dt); this.flow(dt); this.runTreats(dt); this.runSnaps();
    // Every ten seconds, write down how strong each army is.
    if (floor(this.time / EVERY) > floor((this.time - dt) / EVERY)) for (const c of this.colonies) c.stats.line.push(this.ants.reduce((s, a) => s + (a.team === c.id && !hand(a.type) ? UNITS[a.type].cost || 0 : 0), 0));
    this.runRains(dt); this.runBuilds(dt); this.runTraps(dt); this.runPosts(dt); this.webs = this.webs.filter(w => w.until > this.time); this.runAcid(dt); if (this.hot) this.smoulder(dt);
    const dark = this.night() > 0.5; if (dark !== !!this.dark) { this.dark = dark; this.emit(dark ? 'night' : 'dawn', LAIR, {}); }
    this.load = new Map(); this.cutters = [0, 0, 0, 0]; this.hands = [0, 0, 0, 0];
    for (const a of this.ants) if (a.type === 'worker' && a.order.kind === 'gather') { this.hands[a.team]++; const id = a.order.foodId; if (id) { this.load.set(id, (this.load.get(id) || 0) + 1); if (this.byId.has(id) && leafy(this.byId.get(id))) this.cutters[a.team]++; } }
    for (const a of this.ants) if (a.hp > 0) this.think(a, dt);
    this.fly(dt);
    this.separate(); this.scorch(dt); this.slide(dt);
    this.bury();
    if ((this.visT -= dt) <= 0) { this.visT = 0.25; this.see(); }
    if ((this.dropT -= dt) <= 0) { this.dropT = 40; this.dropFood(); }
  }

  // Wasps come from the edge nearest each nest, mirrored, with a warning first.
  runRaid(dt) {
    this.raidT -= dt;
    if (!this.raidFrom && this.raidT <= RAID.warn) {
      const x = this.rand() < 0.5 ? 10 : (200 + this.rand() * 500) * WORLD.s, y = x === 10 ? ((WORLD.four ? WORLD.h - 900 : 700) + this.rand() * 700) * WORLD.s : WORLD.h - 10;
      this.raidFrom = images({ x, y });
      for (const c of this.foes(WILD)) this.emit('wasps', this.raidFrom[c.seat], { team: c.id });
    }
    if (this.raidT > 0) return;
    const n = min(RAID.max, RAID.size + this.raids++);
    for (const c of this.foes(WILD)) for (let i = 0; i < n; i++) {
      const p = this.raidFrom[c.seat], a = this.spawn('wasp', WILD, clamp(p.x + (i % 3 - 1) * 26, 8, WORLD.w - 8), clamp(p.y + (i % 2 * 2 - 1) * 20, 8, WORLD.h - 8));
      a.prey = c.id; a.exit = p; a.stay = RAID.stay;
    }
    this.raidFrom = null; this.raidT = RAID.every;
  }
  runPosts(dt) {
    for (const p of this.posts) {
      const here = [0, 0, 0, 0]; for (const a of this.ants) if (a.team < WILD && a.hp > 0 && UNITS[a.type].aggro && dist(a, p) < POST.r) here[a.team]++;
      const total = here[0] + here[1] + here[2] + here[3], lone = total ? here.indexOf(total) : -1, side = lone < 0 ? null : lone;
      if (side !== null && side !== p.owner) { if (p.by !== side) { p.by = side; p.t = 0; } if ((p.t += dt) >= POST.take) { const was = p.owner; p.owner = side; p.t = 0; this.emit('post', p, { team: side, was }); } }
      else if (!total || side === p.owner) p.t = max(0, p.t - dt);
      if (p.owner !== null) { const c = this.colonies[p.owner], n = POST.pay * c.gather * dt; c.food += n; c.stats.gathered += n; }
    }
  }
  // A ladybug mends the ants around it that need it most.
  nurse(a, dt) {
    const near = this.ants.filter(b => b.team === a.team && b !== a && b.hp > 0 && b.hp < b.maxHp && dist(a, b) < NURSE.r).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp).slice(0, NURSE.most);
    for (const b of near) { b.hp = min(b.maxHp, b.hp + NURSE.heal * dt); b.healT = this.time; }
  }
  runWasp(a, dt) {
    a.stay -= dt;
    if (a.stay <= 0) { if (this.go(a, a.exit.x, a.exit.y, dt) < 20) a.gone = true; return; }
    if (a.target && a.target.hp <= 0) a.target = null;
    if (a.seekT <= 0) {
      // Workers are the easy meal. Anyone else will do if none are about.
      a.seekT = 0.5; let best = null, bd = 1e9;
      for (const b of this.ants) if (b.team === a.prey && b.hp > 0 && !this.hidden(b)) { const d = dist(a, b) + (b.type === 'worker' ? 0 : 220); if (d < bd) { bd = d; best = b; } }
      a.target = best;
    }
    if (a.target) return this.engage(a, a.target, dt);
    const c = this.colonies[a.prey]; this.go(a, c.x + cos(this.time + a.id) * 130, c.y + sin(this.time + a.id) * 130, dt);
  }

  // Crawls from edge to edge, stopping for anything that comes close.
  crawl(a, dt) {
    a.stay -= dt; const [hx, hy] = a.tail[0]; if (hypot(a.x - hx, a.y - hy) > 15) { a.tail.pop(); a.tail.unshift([a.x, a.y]); }
    if (a.target && (a.target.hp <= 0 || dist(a, a.target) > 200)) a.target = null;
    if (a.seekT <= 0) { a.seekT = 0.3; a.target = this.nearest(a, WILD, UNITS.centipede.aggro, true) || null; }
    if (a.target && a.stay > 0) return this.engage(a, a.target, dt);
    if (this.go(a, a.exit.x, a.exit.y, dt, a.stay > 0 ? 1 : 2) < 24) a.gone = true;
  }

  // The nest has fallen. The queen breaks out with a few guards, and the blast stuns whoever stands close.
  breakOut(c) {
    c.hp = 0; c.out = c.fled = true; c.dig = null; c.queue = []; c.rally = c.workRally = null; c.chambers.gate = 0; this.baseT = -1;
    for (const a of this.ants) if (a.team !== c.id && dist(a, c) < EXILE.shock && !a.lair) { const d = dist(a, c) || 1, p = this.free(a.x + (a.x - c.x) / d * 45, a.y + (a.y - c.y) / d * 45, a.r); a.x = p.x; a.y = p.y; a.daze = this.time + EXILE.stun; }
    const q = this.spawn('queen', c.id, c.x, c.y); q.order = { kind: 'guard', x: q.x, y: q.y };
    for (let i = 0; i < EXILE.guards; i++) { const g = this.spawn('soldier', c.id, c.x + cos(i * 2.1) * 42, c.y + sin(i * 2.1) * 42); g.order = { kind: 'guard', x: g.x, y: g.y }; }
    this.emit('exile', c, { team: c.id, id: q.id });
  }
  // Whether a queen can found her nest at p. Returns '' or a reason.
  canSettle(team, p) {
    if (this.haven(team, p)) return '';
    if (p.x < 110 || p.y < 110 || p.x > WORLD.w - 110 || p.y > WORLD.h - 110) return 'Too close to the edge';
    if (this.foes(team).some(f => !f.out && dist(f, p) < EXILE.fromFoe)) return 'Too close to the enemy nest';
    if ([STREAM, FROZEN].includes(landOf(this.map, this.hot)[cellOf(p.x, p.y)])) return 'The ground here is no good for a nest';
    if (this.rocks.some(k => dist(k, p) < k.r + 62) || this.foods.some(f => dist(f, p) < f.r + 50) || this.posts.some(q => dist(q, p) < 110) || this.builds.some(b => dist(b, p) < b.r + 60) || this.pits().some(q => dist(q, p) < q.r + 60)) return 'Not enough room here. Move her to open ground';
    return '';
  }
  // A second nest of her own that the queen can simply move into.
  haven(team, p) { return this.builds.find(b => b.team === team && b.kind === 'nest' && b.done >= 1 && b.hp > 0 && dist(b, p) < b.r + 70); }
  settle(a, dt) {
    const o = a.order, c = this.colonies[a.team]; a.x = o.x; a.y = o.y; a.a = turn(a.a, sin(this.time * 2) * 2, dt * 2); if ((o.t += dt) < o.total) return;
    const h = this.haven(a.team, a), hp = NEST.hp * KINDS[c.kind].nest * EXILE.nest + AGE_NEST_HP * c.age; c.x = h ? h.x : a.x; c.y = h ? h.y : a.y; c.maxHp = Math.round(hp); c.hp = h ? min(c.maxHp, h.hp) : c.maxHp;
    if (h) { this.builds = this.builds.filter(b => b !== h); this.byId.delete(h.id); }
    c.out = false; c.hurtT = -99; c.trail.fill(0); a.gone = true; this.baseT = this.houseT = -1; this.emit('settled', c, { team: c.id });
  }
  runNest(c, dt) {
    if (c.dead) return;
    const site = c.dig && this.house(c.id, c.dig.key); if (site && site.done < 1) { const k = min(0.99, c.dig.t / c.dig.total); site.hp = min(site.maxHp, site.hp + site.maxHp * 0.85 * (k - site.done)); site.done = k; }
    if (c.dig && (c.dig.t += dt) >= c.dig.total) {
      const k = c.dig.key; c.dig = null;
      if (k === 'age') this.grown(c);
      else {
        c.chambers[k]++;
        if (k === 'gate') { c.maxHp += NEST.gateHp; c.hp += NEST.gateHp; }
        const b = HOUSES[k] && (this.house(c.id, k) || this.found(c.id, k)); if (b) { b.done = 1; b.hp = b.maxHp = HOUSES[k].hp + HOUSE.perLevel * (c.chambers[k] - 1); }
        this.emit('dug', b || c, { team: c.id, key: k });
      }
    }
    if (c.study && (c.study.t += dt) >= c.study.total) { const k = c.study.key; c.study = null; c.research[k]++; this.emit('learned', c, { team: c.id, key: k }); }
    // Every nest hatches one egg at a time. After a quick hatch the rest follow on the next ticks.
    const homes = this.bases(c.id);
    for (let i = min(homes.length, c.queue.length) - 1; i >= 0; i--) {
      const q = c.queue[i], h = homes[i]; if ((q.t += dt / this.hatchTime(c.id, q.type)) < 1) continue;
      c.queue.splice(i, 1); c.stats.hatched++;
      const to = this.ahead(c), an = (WORLD.four ? atan2(to.y, to.x) : c.id ? PI : 0) + (this.rand() - 0.5) * 2.2, a = this.spawn(q.type, c.id, h.x + cos(an) * 52, h.y + sin(an) * 52);
      if (!hand(q.type)) {
        const p = c.rally || { x: c.x + to.x * 120, y: c.y + to.y * 80 }, s = spiral(14)[floor(this.rand() * 14)];
        const f = this.free(p.x + s.x, p.y + s.y, a.r); a.order = { kind: 'move', ...f, path: [] };
      }
      else if (c.workRally) { const w = c.workRally, f = w.foodId && this.byId.get(w.foodId); if (f && f.amount > 0) a.order = { kind: 'gather', foodId: f.id, told: true }; else if (!w.foodId) a.order = { kind: 'move', ...this.free(w.x, w.y, a.r), path: [] }; }
      this.emit('hatch', a, { team: c.id, type: q.type });
    }
    if (c.out) return;
    if (this.time - c.hurtT > 6) c.hp = min(c.maxHp, c.hp + NEST.regen * dt);
    if (c.chambers.gate && (c.spit = (c.spit || 0) - dt) <= 0) { const S = NEST.spit, t = this.nearest(c, c.id, S.range); c.spit = t ? S.cd / c.chambers.gate : 0.2; if (t) this.shots.push({ x: c.x, y: c.y - 20, ox: c.x, oy: c.y - 20, t, dmg: S.dmg, by: { type: 'spitter', team: c.id }, team: c.id }); }
    if ((c.cd -= dt) <= 0) {
      const foe = this.nearest(c, c.id, NEST.reach, true) || this.ants.find(b => UNITS[b.type].high && b.team !== c.id && b.hp > 0 && dist(b, c) < NEST.reach);
      if (foe) { c.cd = NEST.cd * (c.fx.alarm > this.time ? 0.5 : 1); this.hurt(foe, NEST.dmg + NEST.gateDmg * c.chambers.gate, c); this.emit('bite', foe, {}); }
    }
    for (let i = 0; i < c.trail.length; i++) if (c.trail[i] > 0) c.trail[i] = max(0, c.trail[i] - 0.035 * dt * (this.raining() ? SHOWER.wash : 1));
  }

  runBuilds(dt) {
    for (const b of this.builds) if (b.kind === 'hole') { if (b.done < 1) { const k = min(dt / BUILDS.hole.time, 1 - b.done); b.done += k; b.hp = min(b.maxHp, b.hp + b.maxHp * 0.85 * k); if (b.done > 0.9999) { b.done = 1; if (!b.home) this.emit('built', b, { team: b.team, what: 'hole' }); } } if (!this.byId.has(b.pair)) b.hp = 0; }
    for (const b of this.builds) if ((b.house || b.kind === 'nest') && b.done >= 1) {
      if (b.hp < b.maxHp && this.time - b.hurtT > 10) b.hp = min(b.maxHp, b.hp + HOUSE.mend * dt);
      if (b.kind === 'nest' && (b.cd -= dt) <= 0) { const foe = this.nearest(b, b.team, BUILDS.nest.reach, true); if (foe) { b.cd = NEST.cd; this.hurt(foe, BUILDS.nest.dmg, this.colonies[b.team]); this.emit('bite', foe, {}); } }
    }
    for (const b of this.builds) if (b.kind === 'tower' && b.done >= 1 && (b.cd -= dt) <= 0) {
      const d = BUILDS.tower, t = this.nearest(b, b.team, d.range); b.cd = t ? d.cd : 0.2;
      if (t) this.shots.push({ x: b.x, y: b.y - 34, ox: b.x, oy: b.y - 34, t, dmg: d.dmg * this.edge(b, t), by: { type: 'spitter', team: b.team }, team: b.team });
    }
  }
  construct(a, dt) {
    const o = a.order, home = this.colonies[a.team], b = o.id === 'home' ? home : this.byId.get(o.id);
    if (!b || b.hp <= 0 || b.out || (b.done < 1 ? b.house || b.kind === 'hole' : b.hp >= b.maxHp)) {
      // Finished here, so help with the next one nearby or go back to work.
      if (o.repair) { const id = this.broken(a.team, a); a.order = id ? { kind: 'build', id, repair: true } : { kind: 'gather' }; return; }
      let next = null, bd = 520; for (const q of this.builds) if (q.team === a.team && q.done < 1 && !q.house && q.kind !== 'hole') { const d = dist(a, q); if (d < bd) { bd = d; next = q; } }
      a.order = next ? { kind: 'build', id: next.id } : { kind: 'gather' }; return;
    }
    if (this.go(a, b.x, b.y, dt, 1, b.r + 4) > b.r + a.r + 8) return;
    a.a = turn(a.a, atan2(b.y - a.y, b.x - a.x), dt * 8); a.work += dt; if (a.work > 0.5) { a.work = 0; a.biteT = this.time; this.emit('build', b, { team: a.team }); }
    if (b.done < 1) { const k = min(dt / BUILDS[b.kind].time, 1 - b.done); b.done += k; b.hp = min(b.maxHp, b.hp + b.maxHp * 0.85 * k); if (b.done > 0.9999) { b.done = 1; this.emit('built', b, { team: b.team, what: b.kind }); } }
    else b.hp = min(b.maxHp, b.hp + (b === home ? NEST.repair : BUILD.repair) * dt);
  }

  // An antlion can't be found until it strikes or is struck.
  buried(a) { return this.time - max(a.biteT, a.hurtT) > 4; }
  // land: only count enemies on the ground, for anyone who can't reach up.
  nearest(p, team, reach, land = false) {
    let best = null, bd = reach;
    for (const b of this.ants) {
      if (b.team === team || b.hp <= 0 || (this.hidden(b) && !this.lit(b, team)) || (land && (b.air > this.time || UNITS[b.type].high || (land === 'below' && this.inAir(b)))) || (b.type === 'antlion' && this.buried(b)) || (b.type === 'gnome' && !b.awake)) continue;
      const d = dist(p, b) - b.r; if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  // Which of these fighters should drop their fight and go. Everyone near an enemy does, with those beside them,
  // unless the spot itself is among enemies: that is an order to fight there.
  parting(team, list, goal) {
    const foes = this.ants.filter(b => b.team !== team && b.hp > 0 && !this.unseen(b, team) && !(b.type === 'antlion' && this.buried(b))), solid = this.builds.filter(b => b.team !== team && b.hp > 0 && this.spots(team, b)); solid.push(...this.foes(team).filter(c => !c.out && this.knows(team, c.x, c.y)));
    if (goal.x == null || [...foes, ...solid].some(b => dist(b, goal) < PART.near + b.r)) return null;
    const busy = list.filter(a => !hand(a.type) && (a.target || [...foes, ...solid].some(b => dist(a, b) < UNITS[a.type].aggro + b.r + 70)));
    return new Set(list.filter(a => !hand(a.type) && busy.some(b => dist(a, b) < PART.together)));
  }
  // One stride of a march. Returns true on arrival.
  march(a, o, dt) {
    const wp = o.path[0]; if (wp) { if (this.go(a, wp.x, wp.y, dt) < 60) o.path.shift(); return false; }
    const d = this.go(a, o.x, o.y, dt); if (d < 45) o.near = (o.near || 0) + dt; return d < 6 || o.near > 2.5;
  }
  think(a, dt) {
    a.cd -= dt; a.seekT -= dt; if (a.leap) { if (this.time < a.leap.at && (a.daze > this.time || a.nap > this.time)) a.leap = null; else return this.spring(a, dt); } if (a.daze > this.time || a.nap > this.time) return; if (a.target?.order && this.unseen(a.target, a.team)) a.target = null;
    if (a.lair || a.tail || a.type === 'wasp') { if (a.sick > this.time && (a.hp -= STUDY.venom * dt) <= 0) { a.hp = 0.01; this.hurt(a, 9, { type: 'spitter', team: a.sickBy }); return; } return a.type === 'dragon' ? this.runDragon(a, dt) : a.type === 'frog' ? this.runFrog(a, dt) : a.type === 'gnome' ? this.runGnome(a, dt) : a.type === 'fairy' ? this.runFairy(a, dt) : a.type === 'robot' ? this.runRobot(a, dt) : a.lair ? this.runWild(a, dt) : a.tail ? this.crawl(a, dt) : this.runWasp(a, dt); }
    // Poison works slowly, whatever else is going on.
    if (a.sick > this.time && a.team === PLAYER && !this.harms.some(h => (h.k === 'gas' || h.k === 'spray') && h.hit.get(a.id) === this.time)) this.harm(a, 'poison');
    if (a.sick > this.time && (a.hp -= STUDY.venom * dt) <= 0) { a.hp = 0.01; this.hurt(a, 9, { type: 'spitter', team: a.sickBy }); return; }
    if (a.fuse) { a.moving = false; if (this.time >= a.fuse) this.blow(a); return; }
    if (a.gone0 && this.blink(a)) { a.moving = false; return; }
    if (a.fire) return this.breathe(a, dt);
    if (a.tongue) return this.lash(a, dt);
    const o = a.order, home = this.colonies[a.team];
    if (o.kind === 'settle') return this.settle(a, dt);
    if (o.kind === 'dug') {
      if (this.time < o.at + DUG.takes || a.seekT > 0 || !UNITS[a.type].aggro) return;
      a.seekT = 0.2; const t = this.nearest(a, a.team, DUG.spring, a.type !== 'spitter'); if (t) { this.emerge(a, true); a.target = t; a.seekT = 1; } return;
    }
    if (a.type === 'worker' && home.fx.alarm > this.time) { const h = this.base(a.team, a); if (this.go(a, h.x, h.y, dt, 1.4, 20) < 66) this.deliver(a, home); return; }
    if (a.air && this.raining()) a.air = min(a.air, this.time);
    if (a.air) { if (a.air > this.time || this.rocks.some(k => dist(a, k) < k.r + a.r)) return this.glide(a, dt); a.air = 0; }
    if (a.block) { const b = this.byId.get(a.block); if (b && b.hp > 0 && dist(a, b) < a.r + b.r + 18) return this.engage(a, b, dt); a.block = 0; }
    if (o.kind === 'retreat') { if (this.go(a, o.x, o.y, dt, 1.08) < 8) a.order = { kind: 'guard', x: a.x, y: a.y }; return; }
    if (o.kind === 'powder') { if (this.go(a, o.x, o.y, dt) < a.r + 3) { this.dust(a); const h = this.base(a.team, a), d = dist(a, h) || 1; a.order = { kind: 'move', x: a.x + (h.x - a.x) / d * 130, y: a.y + (h.y - a.y) / d * 130, path: [] }; } return; }
    if (o.kind === 'attack') {
      const t = o.nest != null ? this.seat(o.nest) : this.byId.get(o.targetId);
      if (t && t.hp > 0 && !(t.team !== a.team && this.hidden(t) && !this.lit(t, a.team))) return this.engage(a, t, dt);
      a.order = a.type === 'worker' ? { kind: 'gather' } : { kind: 'guard', x: a.x, y: a.y }; return;
    }
    if (a.type === 'worker') {
      if (o.kind === 'build') return this.construct(a, dt);
      if (o.kind === 'move') { if (this.go(a, o.x, o.y, dt) < 8) { o.wait = (o.wait || 0) + dt; if (o.wait > 4) a.order = { kind: 'gather' }; } return; }
      if (o.kind === 'fight') {
        if (a.target && (a.target.hp <= 0 || this.beyond(a, a.target))) a.target = null;
        if (a.seekT <= 0) { a.seekT = 0.3; a.target = this.nearest(a, a.team, 170, true) || this.nearTower(a, 170, true); }
        if (a.target) { o.calm = 0; return this.engage(a, a.target, dt); }
        if (this.go(a, o.x, o.y, dt) < 14 && (o.calm += dt) > 6) a.order = { kind: 'gather' }; return;
      }
      if (o.kind === 'guard') { a.order = { kind: 'gather' }; return; }
      return this.gather(a, dt, home);
    }
    if (a.type === 'bee' || a.type === 'fly') {
      if (o.kind === 'move') { if (this.go(a, o.x, o.y, dt) < 8 && (o.wait = (o.wait || 0) + dt) > 4) a.order = { kind: 'gather' }; return; }
      if (o.kind !== 'gather') a.order = { kind: 'gather' };
      return this.gather(a, dt, home);
    }
    if (a.type === 'ladybug') this.nurse(a, dt);
    // Soldiers and spitters pick their own fights while marching or guarding.
    const u = UNITS[a.type], land = a.type === 'bomber' ? 'below' : !reachesUp(a); if (u.royal && o.kind === 'move') { if (this.go(a, o.x, o.y, dt) < 10) a.order = { kind: 'guard', x: a.x, y: a.y }; return; }
    if ((o.kind === 'hold' || (u.royal && o.kind === 'guard')) && u.aggro) { // a queen never chases
      if (a.seekT <= 0) { a.seekT = 0.2; const t = this.nearest(a, a.team, this.reach(a) + a.r, land); a.target = t || this.nearTower(a, this.reach(a) + a.r, true); }
      if (a.target && a.target.hp > 0 && dist(a, a.target) - a.r - a.target.r <= this.reach(a)) return this.engage(a, a.target, dt);
      if (hypot(a.x - o.x, a.y - o.y) > 12) this.go(a, o.x, o.y, dt); return;
    }
    // Told to break off: go, whatever is biting, and settle in there without being drawn back.
    if (o.kind === 'move' && o.leave) { a.target = null; if (this.march(a, o, dt)) a.order = { kind: 'guard', x: o.x, y: o.y, calm: true, wary: this.time + PART.lasts }; return; }
    if (a.target && (this.beyond(a, a.target) || (land === 'below' && this.inAir(a.target)))) a.target = null;
    if (a.target && (a.target.hp <= 0 || dist(a, a.target) > u.aggro * 1.7)) a.target = null;
    if (o.kind === 'guard' && a.target && hypot(a.x - o.x, a.y - o.y) > (o.wary > this.time ? PART.leash : 300)) { a.target = null; a.seekT = 1.5; }
    if (a.seekT <= 0 && u.aggro && !this.hidden(a)) { // hidden ants walk on by
      a.seekT = 0.25 + this.rand() * 0.1;
      const eye = o.wary > this.time && this.time - a.hurtT > 2 ? PART.wary : u.aggro;
      let t = this.nearest(a, a.team, eye, land) || this.nearTower(a, eye + 50); if (o.calm && t?.lair && this.time - a.hurtT > 2) t = null; // and leave sleeping beetles alone
      if (a.type === 'popper' && t && !this.worthy(a, t)) t = null;
      if (a.type === 'blinker' && !soft(a.target)) { const s = this.behind(a, eye); if (s) { a.target = s; return this.engage(a, s, dt); } }
      // Spitters go for bombers first, since hardly anyone else can.
      const high = a.type === 'spitter' && this.ants.find(b => UNITS[b.type].high && b.team !== a.team && b.hp > 0 && dist(a, b) < u.aggro && !this.unseen(b, a.team)); if (high) { a.target = high; return this.engage(a, high, dt); }
      if (!t) for (const foe of this.foes(a.team)) if (!foe.out && dist(a, foe) < eye + 60) t = foe;
      t ||= this.nearTower(a, eye, true);
      if (t && (!a.target || a.target.isNest || a.target.isBuild || dist(a, t) < dist(a, a.target) - 12)) a.target = t;
    }
    if (a.target) return this.engage(a, a.target, dt);
    if (o.kind === 'patrol') { const p = o.ends[o.to]; if (this.go(a, p.x, p.y, dt) < 12) o.to = 1 - o.to; }
    else if (o.kind === 'move') {
      if (this.march(a, o, dt)) a.order = { kind: 'guard', x: o.x, y: o.y };
    } else if (hypot(a.x - o.x, a.y - o.y) > 16) this.go(a, o.x, o.y, dt);
  }

  // any: chambers and new nests count too, not only towers.
  nearTower(a, reach, any) { let best = null, bd = reach; for (const b of this.builds) if ((b.kind === 'tower' || (any && b.kind !== 'wall' && !BUILDS[b.kind]?.trap)) && b.team !== a.team && b.hp > 0) { const d = dist(a, b) - b.r; if (d < bd) { bd = d; best = b; } } return best; }
  // In the air: head straight for wherever the order leads, and land there.
  glide(a, dt) {
    const o = a.order; a.target = null; let t = o.kind === 'attack' ? (o.nest != null ? this.seat(o.nest) : this.byId.get(o.targetId)) : o.kind === 'patrol' ? o.ends[o.to] : o;
    if (!t || t.hp <= 0) t = a;
    if (this.go(a, t.x, t.y, dt, MOVES.fly.speed) < (t.r ? t.r + 26 : 8) && !this.rocks.some(k => dist(a, k) < k.r + a.r)) a.air = 0;
    if (o.path?.length) o.path = [];
  }
  reach(a) {
    const u = UNITS[a.type];
    return a.type === 'spitter' && a.team < WILD && this.colonies[a.team].chambers.acid > 1 ? u.range * 1.3 : u.range;
  }
  bite(a) {
    const u = UNITS[a.type], k = a.team < WILD && this.colonies[a.team].fx.frenzy > this.time ? FRENZY.dmg : 1, j = a.team < WILD ? (1 + 0.12 * this.has(a.team, 'jaws')) * (1 + STUDY.attack * this.colonies[a.team].research.attack) : 1;
    const s = a.pounce > this.time ? DUG.bite : 1; a.pounce = 0;
    return s * k * j * (a.type === 'soldier' || a.type === 'major' ? u.dmg * (1 + 0.25 * max(0, this.colonies[a.team].chambers.den - 1)) : u.dmg);
  }
  // What a tamed creature is busy with: a colony's nest or queen, or anything with an id.
  aimed(m) { return m.nest != null ? this.seat(m.nest) : this.byId.get(m.id); }
  // The closest worker or spitter of a rival, for the alien bug to turn up beside.
  behind(a, reach) { let best = null, bd = reach; for (const b of this.ants) if (soft(b) && b.team !== a.team && b.hp > 0 && !this.inAir(b) && !this.unseen(b, a.team)) { const d = dist(a, b); if (d < bd) { bd = d; best = b; } } return best; }
  // A tamed dragonfly: one breath burns every enemy in front of it, buildings and nests too. It never burns its own side.
  breathe(a, dt) {
    const F = a.fire, t = this.aimed(F.to); a.moving = false;
    if (this.time < F.at) { if (t?.hp > 0) a.a = turn(a.a, atan2(t.y - a.y, t.x - a.x), dt * 5); return; }
    if (this.time >= F.at + FIRE.lasts) { a.fire = null; a.ready = this.time + TAME.breath; return; }
    F.a ??= a.a; a.a = F.a + TAME.sweep * sin((this.time - F.at) / FIRE.lasts * PI * 2); // it swings its head from side to side, to catch the whole crowd
    a.biteT = this.time; const dmg = this.bite(a) * dt, burn = b => { const d = dist(a, b), w = atan2(b.y - a.y, b.x - a.x) - a.a; if (d < FIRE.reach + b.r && (d < 26 + b.r || cos(w) > cos(FIRE.wide))) this.hurt(b, dmg, a); };
    for (const b of [...this.ants]) if (b.team !== a.team && b.hp > 0 && !this.dug(b) && !(b.type === 'antlion' && this.buried(b))) burn(b);
    for (const b of [...this.builds]) if (b.team !== a.team && b.hp > 0) burn(b);
    for (const k of this.beasts()) if (k.hp > 0) burn(k); if (this.trouble?.isMan) burn(this.trouble);
    for (const c of this.foes(a.team)) if (!c.out) burn(c);
  }
  // A tamed frog: one lick, then a rest.
  lash(a, dt) {
    const T = a.tongue, b = this.aimed(T); a.moving = false;
    if (!T.out) {
      if (b) a.a = turn(a.a, atan2(b.y - a.y, b.x - a.x), dt * 12); if (this.time < T.at) return;
      const got = b?.hp > 0 && !b.out && dist(a, b) - b.r < FROG.reach + 26 && !this.dug(b), solid = b?.isNest || b?.isBuild;
      T.out = this.time; T.x = b ? b.x : a.x + cos(a.a) * 90; T.y = b ? b.y : a.y + sin(a.a) * 90; T.got = !!got && !solid; T.team = b?.team; a.biteT = this.time; a.ready = this.time + (got ? TAME.meal : TAME.miss);
      this.emit('lick', a, {}); if (got) this.hurt(b, this.bite(a) * (solid ? UNITS.croaker.siege : 1), a);
    } else if (this.time > T.out + FROG.lick) a.tongue = null;
  }
  // Is this worth an exploding ant's life? A crowd, a building or something big is.
  worthy(a, t) { return t.isNest || t.isBuild || t.isTrap || t.isMan || t.maxHp > BOOM.big || this.ants.filter(b => b.team === t.team && b.hp > 0 && dist(b, t) < this.blast(a.team) * 0.7).length >= BOOM.crowd; }
  // How far a side's exploding ants reach.
  blast(team) { return BOOM.r * (1 + BOOM.wider * (this.colonies[team].research.blast || 0)); }
  prime(a) { if (!a.fuse) { a.fuse = this.time + BOOM.fuse; a.hid = 0; a.moving = false; this.emit('swell', a, { team: a.team }); } }
  blow(a, part = 1) {
    if (a.blown) return; a.blown = true; const full = this.bite(a) * part, R = this.blast(a.team);
    if (a.hp > 0) { a.hp = 0; this.colonies[a.team].stats.lost++; }
    this.emit('boom', a, { team: a.team, big: part === 1, r: R });
    const harm = (b, r, k = 1) => { const d = dist(a, b) - r; if (d < R) this.hurt(b, full * k * (1 - (1 - BOOM.edge) * clamp(d / R, 0, 1)), a, 'boom'); }, siege = UNITS.popper.siege;
    for (const b of [...this.ants]) if (b.team !== a.team && b.hp > 0 && !this.inAir(b) && !this.dug(b) && !(b.type === 'antlion' && this.buried(b))) harm(b, b.r);
    for (const b of [...this.builds]) if (b.team !== a.team && b.hp > 0) harm(b, b.r, siege);
    for (const k of this.beasts()) harm(k, k.r); if (this.trouble?.isMan) harm(this.trouble, this.trouble.r);
    for (const c of this.foes(a.team)) if (!c.out) harm(c, c.r, siege);
  }
  engage(a, t, dt) {
    if (a.type === 'popper') { if (dist(a, t) - a.r - t.r > BOOM.near) this.go(a, t.x, t.y, dt); else this.prime(a); return; }
    if (a.type === 'bomber') return this.bombard(a, t, dt);
    if (a.type === 'drake') {
      const far = dist(a, t) - t.r; if (far < FIRE.hover && !(a.ready > this.time)) { a.fire = { at: this.time + FIRE.wind, to: t.isNest ? { nest: t.id } : { id: t.id } }; a.hid = 0; this.emit('inhale', a, {}); return; }
      const w = atan2(a.y - t.y, a.x - t.x) + (a.ready > this.time ? 0.5 : 0), R = FIRE.hover * 0.85 + t.r; this.go(a, t.x + cos(w) * R, t.y + sin(w) * R, dt); a.a = turn(a.a, atan2(t.y - a.y, t.x - a.x), dt * 14); return;
    }
    if (a.type === 'croaker') {
      if (dist(a, t) - t.r > UNITS.croaker.range) { this.go(a, t.x, t.y, dt); return; } a.a = turn(a.a, atan2(t.y - a.y, t.x - a.x), dt * 8);
      if (!(a.ready > this.time)) { a.tongue = { ...(t.isNest ? { nest: t.id } : { id: t.id }), at: this.time + FROG.wind, out: 0 }; a.hid = 0; this.emit('croak', a, {}); } return;
    }
    if (a.type === 'blinker') { a.target = t; if (this.blink(a)) { a.hid = 0; return; } }
    const d = dist(a, t) - a.r - t.r; if (d < 40 && this.beyond(a, t)) { a.a = turn(a.a, atan2(t.y - a.y, t.x - a.x), dt * 12); return; }
    if (this.pounce(a, t)) return;
    if ((a.type === 'weaver' || (this.hot && a.type === 'spider')) && d < 130 && !(a.ready > this.time) && !t.isNest && !t.isBuild) this.web(a, t);
    if (d > this.reach(a)) { this.go(a, t.x, t.y, dt); return; }
    const to = atan2(t.y - a.y, t.x - a.x), slow = UNITS[a.type].turn; a.a = turn(a.a, to, dt * (slow || 12));
    if (a.cd > 0 || (slow && cos(to - a.a) < 0.8)) return;
    a.hid = 0; a.cd = UNITS[a.type].cd * (0.92 + this.rand() * 0.16); a.biteT = this.time;
    if (a.type === 'spitter') this.shots.push({ x: a.x, y: a.y, ox: a.x, oy: a.y, t, dmg: this.bite(a) * this.edge(a, t), by: a, team: a.team, burst: a.burst }), a.burst = false;
    else {
      const hit = this.bite(a) * this.edge(a, t) * (t.isNest || t.isBuild ? UNITS[a.type].siege || 1 : 1), ant = !t.isNest && !t.isBuild; this.hurt(t, hit, a);
      const venom = a.team < WILD ? Math.max(UNITS[a.type].sting || 0, this.colonies[a.team].research.venom ? STUDY.sick : 0) : 0; if (ant && venom) { t.sick = max(t.sick || 0, this.time + venom); t.sickBy = a.team; }
      if (ant && t.team < WILD && this.colonies[t.team].research.thorns) this.hurt(a, hit * STUDY.thorns, { type: 'thorns', team: t.team }, 'shells');
      this.emit('bite', { x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 }, { big: !!a.lair || !!a.tail || a.r > 19 });
    }
  }

  gather(a, dt, home) {
    const h = this.base(a.team, a);
    if (a.flee > 0) { a.flee -= dt; if (this.go(a, h.x, h.y, dt, 1.15) < 60) { a.flee = 0; this.deliver(a, home); } return; }
    if (a.carry > 0) {
      const k = floor(a.y / TRAIL_CELL) * WORLD.tw + floor(a.x / TRAIL_CELL);
      if (a.type === 'worker') home.trail[k] = min(1, home.trail[k] + dt * 0.55);
      if (this.go(a, h.x, h.y, dt) < h.r) this.deliver(a, home);
      return;
    }
    const o = a.order; let f = o.foodId && this.byId.get(o.foodId);
    if (!f || this.bare(f) || (!o.told && (this.time - f.danger[a.team] < 18 || this.guarded(f)))) {
      f = null; o.told = false; o.foodId = null;
      if (a.seekT <= 0) { a.seekT = 0.5; f = this.pickFood(a, home); if (f) { o.foodId = f.id; o.scout = null; } }
    }
    if (f) {
      const d = this.go(a, f.x, f.y, dt, 1, f.r + 2);
      if (d < f.r + a.r + 3) {
        a.work += dt; a.a = turn(a.a, atan2(f.y - a.y, f.x - a.x), dt * 8);
        if (a.work > 1.3) { a.work = 0; const n = min(UNITS[a.type].carry + this.has(a.team, 'carry') + home.research.forage, f.amount); f.amount -= n; a.carry = n; a.carryKind = f.kind === 'raft' ? 'leaf' : f.kind; }
      }
      return;
    }
    // Nothing known to eat, so go and look for some.
    if (!o.scout || this.go(a, o.scout.x, o.scout.y, dt) < 30) {
      let best = null, bs = 1e9;
      for (let i = 0; i < 14; i++) {
        const p = { x: 40 + this.rand() * (WORLD.w - 80), y: 40 + this.rand() * (WORLD.h - 80) };
        const s = dist(a, p) + (this.knows(a.team, p.x, p.y) ? 900 : 0) + (this.guarded(p) ? 3000 : 0) + (this.foes(a.team).some(f => dist(p, f) < 420) ? 2000 : 0);
        if (s < bs) { bs = s; best = p; }
      }
      o.scout = this.free(best.x, best.y, a.r);
    }
  }
  deliver(a, home) {
    if (!a.carry) return;
    const n = a.carry * home.gather * (a.carryKind === 'leaf' ? LEAF.load : FOODS[a.carryKind]?.rich || 1), leaf = a.carryKind === 'leaf', o = a.order; a.carry = 0;
    if (leaf) { home.leaves += n; home.stats.leaves += n; } else { home.food += n; home.stats.gathered += n; }
    // Swap jobs when too many workers do this one.
    if (a.type !== 'worker' || o.kind !== 'gather' || o.told || !this.cutters) return;
    const want = this.wantCutters(a.team), have = this.cutters[a.team];
    if (leaf ? have > want + 0.5 : have < want - 0.5) o.foodId = null;
  }
  bare(f) { return f.amount <= (f.kind === 'leaf' ? LEAF.bare : 0); }
  // How many workers should be cutting leaves now.
  wantCutters(team) {
    const c = this.colonies[team], n = this.hands[team], share = LEAF.share[c.lean];
    if (MAPS[this.map].calm || (n < 3 && c.lean !== 'leaves')) return 0; if (c.lean !== 'even') return n * share;
    const short = c.food > LEAF.short.food && c.leaves < c.food / 3 && c.leaves < LEAF.plenty; // plenty to eat, but nothing to build with
    return max(c.leaves > LEAF.plenty ? 0 : 1, n * (short ? LEAF.short.share : n < 10 || c.leaves > LEAF.plenty ? share / 2 : share));
  }
  pickFood(a, home) {
    if (a.type !== 'worker' || !this.cutters) return this.nearFood(a, home, false);
    const leaf = this.cutters[a.team] < this.wantCutters(a.team) - 0.5, f = (leaf && this.nearFood(a, home, true)) || this.nearFood(a, home, false); // with no food in sight, better to scout than to pile up leaves
    if (f && leafy(f)) this.cutters[a.team]++;
    return f;
  }
  nearFood(a, home, leaf) {
    let best = null, bs = 1e9; const rivals = this.foes(a.team);
    for (const f of this.foods) {
      if (leafy(f) !== leaf || f.amount <= (f.kind === 'leaf' ? LEAF.worth : 0) || !this.knows(a.team, f.x, f.y) || this.guarded(f) || this.time - f.danger[a.team] < 18) continue;
      if (rivals.some(c => dist(f, c) < 330 || dist(f, this.base(c.id, f)) < 230)) continue;
      const s = dist(this.base(a.team, f), f) + dist(a, f) * 0.4 + (this.load?.get(f.id) || 0) * 14; if (s < bs) { bs = s; best = f; }
    }
    if (best && this.load) this.load.set(best.id, (this.load.get(best.id) || 0) + 1);
    return best;
  }

  runWild(a, dt) {
    const { chase } = GUARD[a.type];
    if (a.type === 'antlion') for (const b of this.ants) if (b.team < WILD && b.hp > 0 && !this.inAir(b)) { const d = dist(a, b); if (d < PIT.r && d > 14) { b.x += (a.x - b.x) / d * PIT.pull * dt; b.y += (a.y - b.y) / d * PIT.pull * dt; } }
    if (a.target && (a.target.hp <= 0 || dist(a.target, a.lair) > chase)) a.target = null;
    if (a.seekT <= 0) { a.seekT = 0.3; const t = this.nearest(a, WILD, UNITS[a.type].aggro, true); if (t && dist(t, a.lair) < chase - 30) a.target = t; }
    if (BLINK.rest[a.type] && this.blink(a)) return;
    if (a.target) return this.engage(a, a.target, dt);
    if (this.go(a, a.rest.x, a.rest.y, dt, 0.5) < 10 && this.time - a.hurtT > 8) a.hp = min(a.maxHp, a.hp + 12 * dt);
  }

  // Where antlions lie, shaped like rocks so that workers steer around them.
  pits() { if (this.pitT !== this.time) { this.pitT = this.time; this.pitL = this.ants.filter(a => a.type === 'antlion' && a.hp > 0).map(a => ({ x: a.x, y: a.y, r: PIT.r })); } return this.pitL; }
  houses() { if (this.houseT !== this.time) { this.houseT = this.time; this.houseL = this.builds.filter(b => b.house); const solid = this.builds.filter(b => b.house || b.kind === 'tower');
    // Food is an obstacle too, though a smaller one the more of it is eaten. Whatever floats is not.
    const heaps = this.foods.filter(f => f.line === undefined && f.amount > 0).map(f => ({ x: f.x, y: f.y, r: f.r * 0.85 * (0.6 + 0.4 * f.amount / f.max), heap: true }));
    this.blocks = [...this.rocks, ...solid, ...heaps]; this.pools = this.rocks.filter(k => k.kind === 'water' || k.kind === 'hole'); this.perches = [...this.rocks.filter(k => !this.pools.includes(k)), ...solid, ...heaps, ...this.builds.filter(b => b.kind === 'wall' && b.done >= 1)]; } return this.houseL; }
  // Spiders climb over anything but water. How high up one is at a spot, or 0 on the ground.
  climber(a) { return a.type === 'spider' || a.type === 'weaver'; }
  perch(x, y, r) {
    let h = 0; this.houses(); for (const k of this.perches) { const dx = x - k.x, dy = y - k.y, R = k.r + r * 0.55; if (dx > R || dx < -R || dy > R || dy < -R) continue; const q = clamp((R - hypot(dx, dy)) / (r * 0.9), 0, 1); h = max(h, q * q * (3 - 2 * q) * (k.kind === 'tower' ? 50 : min(32, k.r * 0.7))); }
    return h;
  }
  // A spider crouches, leaps at where its prey stood, and lands with a hard bite. Anyone who kept moving gets away.
  pounce(a, t) {
    const d = dist(a, t); if (!this.climber(a) || t.isNest || t.isBuild || t.isTrap || a.order.kind === 'hold' || a.jumpAt > this.time || d < LEAP.min || d > LEAP.max || a.stuck > this.time || this.inAir(t)) return false;
    if ((a.lair && dist(t, a.lair) > GUARD[a.type].chase) || this.rocks.some(k => (k.kind === 'water' || k.kind === 'hole') && dist(k, t) < k.r)) return false;
    a.leap = { x0: a.x, y0: a.y, x: t.x, y: t.y, at: this.time + LEAP.crouch, land: this.time + LEAP.crouch + LEAP.air }; a.jumpAt = this.time + LEAP.rest; a.glide = 0; return true;
  }
  spring(a, dt) {
    const L = a.leap; a.a = turn(a.a, atan2(L.y - a.y, L.x - a.x), dt * 14); if (this.time < L.at) return;
    const q = min(1, (this.time - L.at) / LEAP.air); a.x = L.x0 + (L.x - L.x0) * q; a.y = L.y0 + (L.y - L.y0) * q; a.moving = true; if (q < 1) return;
    a.leap = null; a.biteT = this.time; a.cd = UNITS[a.type].cd; this.emit('pounce', a, { team: a.team });
    let t = null, bd = a.r + 20; for (const b of this.ants) if (b.team !== a.team && b.hp > 0 && !this.inAir(b) && b.order.kind !== 'dug') { const d = dist(a, b) - b.r; if (d < bd) { bd = d; t = b; } }
    if (t) { t.daze = max(t.daze || 0, this.time + LEAP.daze); this.hurt(t, this.bite(a) * LEAP.bite, a); this.emit('bite', t, { big: true }); }
  }
  // A fish trap waits, then lands its fish. If the fish is already gone, so is the trap.
  soak(b, dt) {
    const k = this.fishy(b, BUILDS.net.near + 6); if (!k) { b.hp = 0; this.emit('worn', b, { team: b.team, what: 'net' }); return; }
    b.soak = (b.soak || 0) + dt; if (b.soak >= BUILDS.net.soak) { b.hp = 0; this.hurt(k, 1e6, { x: b.x, y: b.y, team: b.team, net: true }); }
  }
  // Traps catch whoever is on foot. Each one wears out in the end.
  runTraps(dt) {
    for (const b of this.builds) {
      const D = BUILDS[b.kind]; if (!D?.trap || b.done < 1 || b.hp <= 0) continue; b.cd -= dt; const on = [];
      if (b.kind === 'net') this.soak(b, dt);
      for (const a of this.ants) {
        if (a.team === b.team || a.hp <= 0) continue; const d = dist(a, b); if (!b.seen && a.team < WILD && d < (a.type === 'firefly' ? NOTICE.firefly : NOTICE.ant)) b.seen = true;
        if (b.kind !== 'net' && d < b.r + a.r * 0.4 && !this.inAir(a) && a.order.kind !== 'dug' && a.type !== 'antlion') on.push(a);
      }
      if (!on.length) continue; const by = { type: 'thorns', team: b.team }, near = R => this.ants.filter(a => a.team !== b.team && a.hp > 0 && !this.inAir(a) && a.order.kind !== 'dug' && dist(a, b) < R + a.r); let used = 0;
      if (b.kind === 'thorns') { for (const a of on) a.prick = this.time + 0.1; if (b.cd <= 0) { b.cd = 0.5; for (const a of on) { this.hurt(a, D.dmg / 2, by, 'thorns', b, b.r); used += D.dmg / 2 * D.wear; } this.emit('prick', b, {}); } }
      else if (b.kind === 'sap') { for (const a of on) if (!(a.gummed > this.time)) { a.stuck = this.time + D.hold; a.gummed = this.time + D.again; used += b.maxHp / D.uses; if (used >= b.hp) break; } }
      else if (b.kind === 'twig') { if (b.cd > 0) continue; b.cd = D.rearm; b.sprung = this.time; used = b.maxHp / D.uses; for (const a of near(D.blast)) { const d = dist(a, b) || 1, p = this.free(a.x + (a.x - b.x) / d * D.fling, a.y + (a.y - b.y) / d * D.fling, a.r); if (a.type !== 'queen' && !a.tail && !a.lair) { a.x = p.x; a.y = p.y; } a.daze = max(a.daze || 0, this.time + 0.8); this.hurt(a, D.dmg, by, 'twig'); } this.emit('twig', b, {}); }
      else { used = b.hp; for (const a of near(D.cloud)) { a.sick = this.time + D.sick; a.sickBy = b.team; this.hurt(a, 3, by, 'poison'); } this.emit('spores', b, {}); }
      if (used && !b.sprang) { b.sprang = true; if (on.some(a => a.team < WILD)) this.emit('trapped', b, { team: b.team, what: b.kind }); }
      if (used && (b.hp -= used) <= 0) { b.hp = 0; this.emit('worn', b, { team: b.team, what: b.kind }); }
    }
  }
  // Whether one side can see a building. Traps stay hidden until noticed.
  spots(team, b) { return b.team === team || !BUILDS[b.kind]?.trap || !!b.seen; }
  // Walk toward a point, sliding around rocks. Returns the distance left.
  go(a, tx, ty, dt, mul = 1, stop = 0) {
    const walks = this.hot && !a.tail && !this.inAir(a); if (walks) { const p = this.dry(tx, ty); tx = p.x; ty = p.y; }
    let dx = tx - a.x, dy = ty - a.y; const d = hypot(dx, dy);
    if (d < 3 || d < stop + a.r || a.stuck > this.time || a.iced > this.time) return d;
    let via = null; if (a.team < WILD && d > 320 && !this.inAir(a) && this.tunnels(a.team).length && (via = this.shortcut(a, tx, ty, d))) {
      const [p, q] = via; if (dist(a, p) < p.r + a.r) { this.emit('burrow', p, { team: a.team }); a.x = a.ox = q.x + (tx > q.x ? 1 : -1) * (q.r + a.r); a.y = a.oy = q.y + (this.rand() - 0.5) * 30; this.emit('burrow', q, { team: a.team }); return d; }
      dx = p.x - a.x; dy = p.y - a.y;
    }
    if (walks) { const p = this.round(a, a.x + dx, a.y + dy); dx = p.x - a.x; dy = p.y - a.y; }
    const left = hypot(dx, dy) || 1; dx /= left; dy /= left;
    // Someone who got stuck follows the way out until it ends.
    const D = a.detour; if (D) { while (D.way.length && hypot(D.way[0][0] - a.x, D.way[0][1] - a.y) < 9) D.way.shift(); if (!D.way.length || this.time > D.until || hypot(D.x - tx, D.y - ty) > 90) a.detour = null; else { dx = D.way[0][0] - a.x; dy = D.way[0][1] - a.y; const n = hypot(dx, dy) || 1; dx /= n; dy /= n; } }
    // Ants at work keep clear of pits, fish holes and flytraps. Marching armies don't look.
    this.houses(); const wary = hand(a.type) && a.order.kind === 'gather', up = this.inAir(a);
    if (!a.detour) for (const k of up ? (wary ? this.snaps().filter(q => q.air) : []) : wary ? [...this.blocks, ...this.pits(), ...this.fences.filter(f => this.sparks(f)).map(f => ({ x: f.x, y: f.y, r: FENCE.half + 16 })), ...this.snaps(), ...this.ants.filter(f => (f.type === 'frog' || f.type === 'gnome') && f.hp > 0).map(f => ({ x: f.x, y: f.y, r: 95 })), ...this.vents.filter(v => this.fumes(v)).map(v => ({ x: v.x, y: v.y, r: GAS.r }))] : this.climber(a) ? this.pools : this.blocks) {
      if (k.x === tx && k.y === ty) continue; // that is where it is going
      const cx = k.x - a.x, cy = k.y - a.y, R = k.r + a.r + 5, along = cx * dx + cy * dy;
      if (along <= 0 || along > min(left, R + 50)) continue;
      const side = dx * cy - dy * cx;
      if (Math.abs(side) >= R) continue;
      const cd = hypot(cx, cy) || 1, s = side > 0 ? 1 : -1, tX = cy / cd * s, tY = -cx / cd * s;
      const w = clamp(1.25 - (cd - R) / 60, 0, 1);
      dx = dx * (1 - w) + tX * w; dy = dy * (1 - w) + tY * w;
      const n = hypot(dx, dy) || 1; dx /= n; dy /= n;
    }
    let v = UNITS[a.type].speed * mul;
    if (a.team < WILD) { const c = this.colonies[a.team]; v *= KINDS[c.kind].speed * (1 + STUDY.legs * c.research.legs) * (1 + 0.08 * this.has(a.team, 'feet')); if (a.type !== 'worker' && c.fx.frenzy > this.time) v *= FRENZY.speed; }
    if (a.team < WILD) { const tr = this.colonies[a.team].trail[floor(a.y / TRAIL_CELL) * WORLD.tw + floor(a.x / TRAIL_CELL)]; v *= 1 + 0.25 * min(1, tr * 2); }
    if (!this.inAir(a) && !a.lair && !a.tail) { const l = this.land(a); if (l === STREAM) v *= this.hot ? 1 : this.raining() ? TERRAIN.flood : TERRAIN.wade; else if (l === SLOPE) v *= TERRAIN.slope; if (this.pits().some(p => dist(p, a) < p.r)) v *= PIT.slow; }
    if (MAPS[this.map].moon && !this.inAir(a)) v *= MOON.speed;
    if (!this.inAir(a)) for (const w of this.webs) if (w.team !== a.team && dist(w, a) < MOVES.web.r) { v *= MOVES.web.slow; break; }
    if (a.chill > this.time) v *= SNOW.slow; if (a.dusty > this.time) v *= FAIRY.slow; if (a.prick > this.time) v *= BUILDS.thorns.slow; if (this.climber(a) && this.perch(a.x, a.y, a.r)) v *= LEAP.climb;
    if (!this.inAir(a) && MAPS[this.map].ice) {
      if (this.raining()) v *= ICE.snow;
      if (this.land(a) === FROZEN && !a.lair) {
        // Little grip: the old direction only slowly gives way to the new one.
        v *= ICE.speed; if (a.glide && left > 70) { const w = min(1, dt * ICE.grip), x = a.sx + (dx - a.sx) * w, y = a.sy + (dy - a.sy) * w, n = hypot(x, y) || 1; dx = x / n; dy = y / n; }
        a.sx = dx; a.sy = dy; a.glide = min(v * ICE.glide, left * 3);
      } else a.glide = 0;
    }
    if (walks) { const G = this.footing(); if (G[cellOf(a.x, a.y)] !== STREAM) for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4]) { const x = dx * cos(t) - dy * sin(t), y = dx * sin(t) + dy * cos(t); if (G[cellOf(a.x + x * 5, a.y + y * 5)] !== STREAM) { dx = x; dy = y; break; } } }
    const s = min(v * dt, left);
    a.x = clamp(a.x + dx * s, 8, WORLD.w - 8); a.y = clamp(a.y + dy * s, 8, WORLD.h - 8);
    a.a = turn(a.a, atan2(dy, dx), dt * 9); a.moving = true; a.step += s / 5;
    // Hardly any headway for a while means it is caught between obstacles.
    if (!(this.time - a.legT < 1.5)) { a.legT = this.time; a.legX = a.x; a.legY = a.y; a.legs = 0; } a.legs += s;
    if (this.time - a.legT > 0.6) { if (!up && !this.climber(a) && !a.detour && d > 24 && hypot(a.x - a.legX, a.y - a.legY) < a.legs * 0.35 && !(a.lostT > this.time)) { a.lostT = this.time + 2.5; this.wayOut(a, tx, ty); } a.legT = -9; }
    return d;
  }
  // Searches the ground nearby for a way around whatever is blocking an ant, toward the reachable spot closest to where it is going.
  wayOut(a, tx, ty) {
    const C = 12, H = 21, W = H * 2 + 1, near = this.blocks.filter(k => dist(k, a) < k.r + H * C * 1.5 && !(k.x === tx && k.y === ty)), from = new Int32Array(W * W).fill(-1), px = c => a.x + (c % W - H) * C, py = c => a.y + (floor(c / W) - H) * C, G = this.hot && this.footing();
    const open = c => { const x = px(c), y = py(c); return x > 10 && y > 10 && x < WORLD.w - 10 && y < WORLD.h - 10 && !(G && G[cellOf(x, y)] === STREAM) && !near.some(k => { const X = x - k.x, Y = y - k.y, R = k.r + a.r + 1; return X * X + Y * Y < R * R; }); };
    const s = H * W + H, Q = [s]; from[s] = s; let best = s, bd = hypot(a.x - tx, a.y - ty) - 12;
    for (let i = 0; i < Q.length; i++) { const c = Q[i], cx = c % W; const d = hypot(px(c) - tx, py(c) - ty); if (d < bd) { bd = d; best = c; if (d < C) break; } for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const n = c + ox + oy * W; if (cx + ox < 0 || cx + ox >= W || n < 0 || n >= W * W || from[n] >= 0) continue; if (open(n)) { from[n] = c; Q.push(n); } } }
    if (best === s) return; const way = []; for (let c = best; c !== s; c = from[c]) way.unshift([px(c), py(c)]); a.detour = { way, x: tx, y: ty, until: this.time + 9 };
  }

  separate() {
    const L = this.ants;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], dx = b.x - a.x; if (a.order.kind === 'dug' || b.order.kind === 'dug') continue; if (this.inAir(a) !== this.inAir(b)) continue; if (dx > 40 || dx < -40) continue;
      const dy = b.y - a.y; if (dy > 40 || dy < -40) continue;
      // Workers squeeze past each other, or busy trails would jam.
      const busy = a.type === 'worker' && b.type === 'worker' && a.team === b.team;
      const R = (a.r + b.r) * (busy ? 0.55 : 1), d = hypot(dx, dy) || 0.01; if (d >= R) continue;
      if (a.type === 'antlion' || b.type === 'antlion') continue;
      const push = (R - d) * (busy ? 0.12 : 0.3), wa = a.type === 'queen' ? 0 : b.type === 'queen' ? 1 : b.r / (a.r + b.r), nx = dx / d, ny = dy / d;
      a.x -= nx * push * wa; a.y -= ny * push * wa; b.x += nx * push * (1 - wa); b.y += ny * push * (1 - wa);
    }
    // Enemy walls and towers stop fighters, who then turn on whatever is in their way.
    for (const b of this.builds) if (!BUILDS[b.kind]?.trap) for (const a of L) {
      if (a.team === b.team || this.climber(a) || a.team >= WILD || !UNITS[a.type].aggro || this.inAir(a)) continue;
      const dx = a.x - b.x, dy = a.y - b.y, R = b.r + a.r; if (dx > R || dx < -R || dy > R || dy < -R) continue;
      const d = hypot(dx, dy) || 1; if (d >= R) continue;
      a.x = b.x + dx / d * R; a.y = b.y + dy / d * R; if (!a.block && a.moving && cos(a.a) * dx + sin(a.a) * dy < -d * 0.35) a.block = b.id;
    }
    // Nothing on foot gets through a rock, a heap of food, a tower or a chamber, whoever built it. Only spiders climb.
    this.houses(); for (const a of L) if (!this.inAir(a)) for (const k of this.climber(a) ? this.pools : a.order.kind === 'dug' ? this.rocks : this.blocks) {
      const dx = a.x - k.x, dy = a.y - k.y, R = k.r + a.r; if (dx > R || dx < -R || dy > R || dy < -R) continue;
      const d = hypot(dx, dy) || 1; if (d < R) { const s = k.heap ? min(R, d + 2) : R; a.x = k.x + dx / d * s; a.y = k.y + dy / d * s; } // food that lands on someone nudges them out
    }
    for (const a of L) { a.x = clamp(a.x, 8, WORLD.w - 8); a.y = clamp(a.y, 8, WORLD.h - 8); }
  }

  fly(dt) {
    for (const s of this.shots) {
      s.ox = s.x; s.oy = s.y;
      const dx = s.t.x - s.x, dy = s.t.y - s.y, d = hypot(dx, dy), v = 330 * dt;
      if (d < v + s.t.r * 0.6) { s.dead = true; if (s.t.hp > 0) this.hurt(s.t, s.dmg, s.by); this.emit('splash', s, { big: !!s.burst }); if (s.burst) for (const b of this.ants) if (b !== s.t && b.team !== s.team && b.hp > 0 && dist(b, s) < MOVES.burst.r + b.r) this.hurt(b, s.dmg, s.by); }
      else { s.x += dx / d * v; s.y += dy / d * v; }
    }
    this.shots = this.shots.filter(s => !s.dead);
  }

  scorch(dt) {
    if (!this.hot) return;
    for (const a of this.ants) { if (a.tail || this.inAir(a) || this.land(a) !== STREAM) { a.burn = 0; continue; } a.burn = (a.burn || 0) + dt; if (a.burn > 0.3) this.hurt(a, LAVA.burn * dt, undefined, 'lava'); }
  }
  // An ant that stops on ice keeps sliding for a moment.
  slide(dt) {
    for (const a of this.ants) if (a.glide && !a.moving) { if (a.glide < 4 || a.hp <= 0 || this.land(a) !== FROZEN) { a.glide = 0; continue; } const p = this.free(a.x + a.sx * a.glide * dt, a.y + a.sy * a.glide * dt, a.r); a.x = p.x; a.y = p.y; a.glide *= 1 - 3 * dt; }
  }
  // Notes what is hurting the player's ants, for the drawing to show. It changes nothing in the match and is not saved.
  // k: what it is. from: the thing that does it, if it has a place of its own. r: how far that reaches.
  harm(t, k, from = null, r = 0) {
    if (t.team !== PLAYER || t.isBuild || t.isNest) return;
    let h = this.harms.find(q => q.k === k && (from || q.from ? q.from === from : dist(q, t) < 170)); if (!h) this.harms.push(h = { k, from, r, x: t.x, y: t.y, born: this.time, hit: new Map() });
    h.last = this.time; h.hit.set(t.id, this.time); h.x += (t.x - h.x) * 0.08; h.y += (t.y - h.y) * 0.08;
  }
  // what, from and r: see harm. Wild creatures need none of them.
  hurt(t, dmg, by, what, from, r) {
    if (t.hp <= 0) return;
    if (t.type === 'worker' && this.colonies[t.team].fx.alarm > this.time && dist(t, this.base(t.team, t)) < 75) return; // safe inside
    const armor = UNITS[t.type]?.armor; if (armor && by?.type !== 'spitter') dmg *= armor;
    if (t.team < WILD && !t.isBuild) dmg *= 1 - STUDY.armor * this.colonies[t.team].research.armor;
    const beast = by?.team === WILD && by.id !== undefined && by.type; if (what || beast) this.harm(t, what || beast, from || (!what && beast !== 'wasp' ? by : null), r);
    t.hp -= dmg; t.hurtT = this.time; t.nap = 0;
    if (t.isMan) {
      if (t.hp > 0) return; this.melted = true; this.endTrouble(); this.marks = this.marks.filter(m => m.hit); const p = this.free(t.x, t.y, 28);
      this.addFood('carrot', p.x, p.y); this.emit('wildDead', t, { by: by && (by.isNest ? by.id : by.team), type: 'snowman' }); return;
    }
    if (t.isTrap && t.kind !== 'flytrap') {
      if (by?.x !== undefined) t.toward = outward(t, by); if (t.hp > 0) return;
      // The fish is dead, and the water is safe from now on. It lands on the side it was caught from.
      t.hp = 0; t.isTrap = false; t.empty = true; t.strike = 0; this.byId.delete(t.id); this.snapL = null; this.jumps = this.jumps.filter(j => j.pond !== t.id || j.up);
      const w = by?.x !== undefined ? t.toward : outward(t, LAIR), p = this.free(t.x + cos(w) * (t.r + 44), t.y + sin(w) * (t.r + 44), 34); this.addFood('fish', p.x, p.y); this.houseT = -1;
      this.emit('wildDead', t, { by: by && (by.isNest ? by.id : by.team), type: 'fish', netted: !!by?.net }); return;
    }
    if (t.isTrap) {
      if (t.hp > 0) return; this.rocks = this.rocks.filter(k => k !== t); this.byId.delete(t.id); this.snapL = null; this.houseT = -1;
      this.addFood('greens', t.x, t.y); this.emit('wildDead', t, { by: by && (by.isNest ? by.id : by.team), type: 'flytrap' }); return;
    }
    const team = t.isNest ? t.id : t.team;
    if (team < WILD) {
      const c = this.colonies[team];
      if (by && this.time - c.alertT > 12) { c.alertT = this.time; this.emit('alarm', t, { team, by: beast || '', nest: !!t.isNest, built: t.isBuild && t.kind }); }
    }
    if (t.isNest) { t.low = min(t.low, max(0, t.hp) / t.maxHp); if (t.hp <= 0) { if (t.fled) { t.hp = 0; this.fall(t, by); } else this.breakOut(t); } return; }
    if (t.house && t.hp <= 0) {
      // A chamber falls one level at a time, and with the last level the building goes too.
      const c = this.colonies[team], k = t.kind, left = t.done < 1 ? 0 : --c.chambers[k];
      if (left) t.hp = t.maxHp = HOUSES[k].hp + HOUSE.perLevel * (left - 1); else if (c.dig?.key === k) c.dig = null;
      this.emit('broke', t, { team, what: k, left }); return;
    }
    if (t.isBuild) { if (t.hp <= 0) this.emit('broke', t, { team, what: t.kind }); return; }
    if (t.order.kind === 'dug') this.emerge(t);
    if (hand(t.type) && t.order.kind === 'gather') {
      t.flee = 2.5; const f = this.byId.get(t.order.foodId); if (f) f.danger[t.team] = this.time;
    } else if (UNITS[t.type].aggro && !t.target && t.order.kind !== 'retreat' && t.order.kind !== 'attack' && !t.order.leave && by?.id !== undefined) t.target = by;
    if (t.hp <= 0) {
      if (team < WILD) this.colonies[team].stats.lost++;
      const k = by && (by.isNest ? by.id : by.team); if (k < WILD) { const s = this.colonies[k].stats; s.kills++; if (by.order) { s.by[by.type] = (s.by[by.type] || 0) + 1; by.kills = (by.kills || 0) + 1; if (!(s.best?.kills >= by.kills)) s.best = { type: by.type, kills: by.kills }; } }
      if (t.type === 'popper') this.blow(t, BOOM.early); else this.emit({ gnome: 'shatter', fairy: 'poof' }[t.type] || 'die', t, { team: t.team, type: t.type, a: t.a });
      if (t.type === 'queen') { const c = this.colonies[team]; c.x = t.x; c.y = t.y; this.fall(c, by); }
      if (t.type === 'wasp') { const p = this.free(t.x, t.y, 16); this.addFood('wasp', p.x, p.y); }
      if (t.lair || t.tail) { this.addFood(GUARD[t.type].drop, t.x, t.y); this.emit('wildDead', t, { by: k, type: t.type }); }
    }
  }
  // A colony is finished. The match ends when that is the player's, or when only one is left. Otherwise its ants scatter, and its stores are there for the others.
  fall(c, by) {
    c.dead = true; this.fell = c.id; const left = this.foes(WILD), k = by && (by.isNest ? by.id : by.team), army = q => this.ants.reduce((s, a) => s + (a.team === q.id ? UNITS[a.type].cost || 0 : 0), 0);
    if (c.id === PLAYER || left.length < 2) this.winner = (left.find(q => q.id === k) || left.sort((a, b) => army(b) - army(a))[0]).id;
    this.emit('fall', c, { team: c.id, by: k, left: left.length }); if (this.winner !== null) return;
    Object.assign(c, { hp: 0, out: true, dig: null, study: null, queue: [], rally: null, workRally: null }); c.trail.fill(0); this.baseT = this.houseT = this.tunT = -1;
    for (const a of this.ants) if (a.team === c.id) { a.gone = true; if (a.hp > 0 && a.type !== 'queen') this.emit('scatter', a, { team: a.team, type: a.type, a: a.a }); }
    for (const b of this.builds) if (b.team === c.id) b.hp = 0;
    for (const p of this.posts) { if (p.owner === c.id) p.owner = null; if (p.by === c.id) { p.by = null; p.t = 0; } }
    for (const [kind, dx, dy] of RUIN) { const p = this.free(c.x + dx, c.y + dy, 20); this.addFood(kind, p.x, p.y); }
  }
  bury() {
    if (this.builds.some(b => b.hp <= 0)) { for (const b of this.builds) if (b.hp <= 0) this.byId.delete(b.id); this.builds = this.builds.filter(b => b.hp > 0); }
    for (const a of this.ants) if (a.gone) a.hp = 0;
    if (this.ants.some(a => a.hp <= 0)) { for (const a of this.ants) if (a.hp <= 0) this.byId.delete(a.id); this.ants = this.ants.filter(a => a.hp > 0); }
    for (const f of this.foods) if (f.kind === 'leaf') f.amount = min(f.max, Math.max(0, f.amount) + f.max / LEAF.regrow * STEP);
    if (this.foods.some(f => f.amount <= 0)) { for (const f of this.foods) if (f.amount <= 0) this.byId.delete(f.id); this.foods = this.foods.filter(f => f.amount > 0); }
  }

  // Fresh food falls in mirrored pairs, so late games stay supplied and fair.
  dropFood() {
    if (this.foods.filter(f => f.kind !== 'wasp' && f.kind !== 'leaf' && f.line === undefined && !FOODS[f.kind].rich).length > 15 * WORLD.area) return;
    for (let i = 0; i < 40; i++) {
      const x = 80 + this.rand() * (WORLD.w - 160), y = 80 + this.rand() * (WORLD.h - 160), p = { x, y };
      if (this.colonies.some(c => dist(c, p) < 260) || dist(p, LAIR) < 260 || this.guarded(p)) continue;
      if (this.land(p) === STREAM || this.rocks.some(k => dist(k, p) < k.r + 50) || this.posts.some(q => dist(q, p) < 90) || this.foods.some(f => dist(f, p) < 130) || this.builds.some(b => dist(b, p) < 70 || images(p).some(q => dist(b, q) < 70))) continue;
      const k = this.rand() < 0.55 ? 'seeds' : 'berry';
      for (const q of images(p)) this.addFood(k, q.x, q.y); return;
    }
  }

  see() {
    for (const c of this.colonies) {
      const dim = 1 - this.night() * (1 - NIGHT.sight); c.visible.fill(0); if (c.dead) continue; if (!c.out) this.light(c, c.x, c.y, NEST.sight * (0.5 + dim / 2));
      for (const a of this.ants) if (a.team === c.id) this.light(c, a.x, a.y, UNITS[a.type].sight * (a.type === 'firefly' ? 1 : dim) * (this.high(a) ? TERRAIN.sight : 1));
      for (const b of this.builds) if (b.team === c.id && b.done >= 1) this.light(c, b.x, b.y, (BUILDS[b.kind]?.sight || 90) * (0.5 + dim / 2) * (this.high(b) ? TERRAIN.sight : 1));
      for (const p of this.posts) if (p.owner === c.id) this.light(c, p.x, p.y, POST.sight);
    }
  }
  light(c, x, y, r) {
    const x0 = max(0, floor((x - r) / FOG_CELL)), x1 = min(WORLD.fw - 1, floor((x + r) / FOG_CELL)), y0 = max(0, floor((y - r) / FOG_CELL)), y1 = min(WORLD.fh - 1, floor((y + r) / FOG_CELL));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const dx = (i + 0.5) * FOG_CELL - x, dy = (j + 0.5) * FOG_CELL - y;
      if (dx * dx + dy * dy < r * r) { c.visible[j * WORLD.fw + i] = 1; c.explored[j * WORLD.fw + i] = 1; }
    }
  }
  // ---------- saving ----------
  // Plain data only. Ants choose their targets again after loading, which takes a moment.
  save() {
    const { map, size, rules, crawlAt, wet, wetAt, time, nextId, visT, dropT, raidT, raids, raidFrom, foods, rains, builds, webs, posts, dark, trouble, troubleAt, marks, driftAt, treatAt, turns, jumps, jumpAt, drops, puddles, vents, fences, melted } = this;
    return { wild: WILD, map, size, rules, crawlAt, wet, wetAt, time, nextId, visT, dropT, raidT, raids, raidFrom, foods, rains, builds, webs, posts, dark, trouble, troubleAt, marks, driftAt, treatAt, turns, jumps, jumpAt, drops, puddles, vents, fences, melted, rand: this.rand.state(), spider: this.spider?.id,
      ants: this.ants.map(a => ({ ...a, target: null })), rocks: this.rocks,
      colonies: this.colonies.map(c => ({ ...c, visible: 0, trail: 0, explored: [...c.explored].join('') })) };
  }
  static load(d) {
    if (d.troubleAt === undefined) d = { ...d, trouble: null, marks: [], troubleAt: d.time + TROUBLE.every }; // saved before there was trouble
    if (!d.wild) for (const k of [...d.ants, ...d.rocks, ...d.webs, ...(d.drops || []), ...(d.puddles || []), ...(d.trouble ? [d.trouble] : [])]) { if (k.team === 2) k.team = WILD; if (k.sickBy === 2) k.sickBy = WILD; } // saved when wild things were side 2
    const g = new Game({ map: d.map, size: d.size, kinds: d.colonies.map(c => c.kind) }), { rand, spider, colonies, wild, ...rest } = d;
    if (d.driftAt === undefined && g.snaps().length && !rest.rocks.some(k => SNAP[k.kind])) delete rest.rocks; // saved before there were any
    for (const k of ['driftAt', 'treatAt', 'turns', 'jumps', 'jumpAt', 'drops', 'puddles', 'fences']) if (rest[k] === undefined) delete rest[k];
    if (!rest.vents) rest.vents = (MAPS[d.map].gas || []).flatMap(([x, y], i) => [{ x, y, i }, { x: WORLD.w - x, y: WORLD.h - y, i }]); // saved when vents had fixed places
    Object.assign(g, rest); g.snapL = null; g.rand.set(rand); g.shots = []; g.events = [];
    g.colonies.forEach((c, i) => { const { visible, trail, explored, ...own } = colonies[i]; own.seat ??= i; own.research = { ...c.research, ...own.research }; own.stats = { ...c.stats, ...own.stats }; Object.assign(c, own); c.explored = Uint8Array.from(explored, Number); });
    if (!g.foods.some(f => f.kind === 'leaf')) g.plant(); // a match saved before there were leaves
    g.byId = new Map([...g.ants, ...g.foods, ...g.builds].map(e => [e.id, e])); g.sprout(); if (g.trouble?.isMan) g.byId.set(g.trouble.id, g.trouble); g.spider = g.byId.get(spider) || { hp: 0 }; g.baseT = g.houseT = g.pitT = g.tunT = -1; g.see(); return g;
  }
  emit(kind, at, more) { if (this.events.length < 400) this.events.push({ kind, x: at.x, y: at.y, ...more }); }
}

const outward = (k, p) => atan2(p.y - k.y, p.x - k.x), beside = (k, w) => ({ x: k.x + cos(w) * (k.r * 1.06 + 22), y: k.y + sin(w) * (k.r * 1.06 + 22) });
export function spiral(n) {
  const out = []; for (let i = 0; i < n; i++) { const r = 15 * sqrt(i), t = i * 2.39996; out.push({ x: cos(t) * r, y: sin(t) * r }); } return out;
}
function turn(a, b, k) { let d = (b - a) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return a + d * min(1, k); }
