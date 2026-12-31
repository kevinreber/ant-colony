import { SOUNDS, soundOf } from '../js/nature.js';
import { turning } from '../js/recap.js';
import { TUNES, melody } from '../js/music.js';
import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { Game, LAIR } from '../js/sim.js';
import { RivalAI } from '../js/ai.js';
import { FLANK, WILD, WORLD } from '../js/config.js';
import { MAPS, MAP_NAMES, MAP_ABOUT, terrain } from '../js/maps.js';
import { GARDENS, REWARDS, RULES, TAMED, earned, foeTraits, offer, starsFor } from '../js/campaign.js';
import { challenge, setup, open, dayOf, streak, better, asked, message, TWISTS } from '../js/daily.js';
import { place, marksAt } from '../js/count.js';
import { SCENES, LASTS, stage, feed } from '../js/title.js';
import { STEP, NEST, UNITS } from '../js/config.js';
import { HARMS, stung } from '../js/danger.js';

// npm test splits the tests over four processes, and each takes every fourth one.
const [part, parts] = (process.env.PART || '0/1').split('/').map(Number); let seen = 0;
const test = (name, fn) => { if (seen++ % parts === part) nodeTest(name, fn); };

const run = (g, secs, ...ais) => {
  for (let i = 0; i < secs / STEP && g.winner === null; i++) { for (const a of ais) a.step(STEP); g.step(STEP); g.events.length = 0; }
};

test('workers feed the nest without being told', () => {
  const g = new Game(); run(g, 60);
  assert.ok(g.colonies[0].stats.gathered > 50);
});

test('hatching costs food, takes time and respects the nest limit', () => {
  const g = new Game(), c = g.colonies[0]; c.food = 500;
  assert.equal(g.hatch(0, 'worker'), ''); assert.equal(c.food, 490);
  g.cancelHatch(0); assert.equal(c.food, 500);
  for (let i = 0; i < 40; i++) g.hatch(0, 'worker');
  assert.equal(g.pop(0), NEST.cap); assert.match(g.hatch(0, 'worker'), /full/);
  run(g, 5); assert.equal(g.count(0), 7);
});

test('soldiers need a den, and a finished den unlocks them', () => {
  const g = new Game(); g.colonies[0].food = 500;
  assert.match(g.hatch(0, 'soldier'), /den/);
  assert.equal(g.dig(0, 'den'), ''); assert.equal(g.dig(0, 'larder'), 'Already digging');
  run(g, 13); assert.equal(g.hatch(0, 'soldier'), '');
});

test('ants walk around rocks to reach their goal', () => {
  const g = new Game(); g.ants = []; g.foods = []; g.rocks = g.rocks.filter(k => k.kind !== 'flytrap'); g.snapL = null; const r = g.rocks[2], a = g.spawn('soldier', 0, r.x - 200, r.y + 1);
  g.command(0, [a.id], { x: r.x + 200, y: r.y }); run(g, 14);
  assert.ok(Math.hypot(a.x - r.x - 200, a.y - r.y) < 25, `${a.x},${a.y}`);
});

test('no ant ever gets stuck inside a rock or off the map', () => {
  const g = new Game({ seed: 4 }), ais = [new RivalAI(g, 0), new RivalAI(g, 1)];
  for (let i = 0; i < 40 && g.winner === null; i++) {
    run(g, 10, ...ais);
    for (const a of g.ants) {
      assert.ok(a.x >= 0 && a.x <= 2400 && a.y >= 0 && a.y <= 1600);
      if (!UNITS[a.type].flies) for (const r of g.rocks) assert.ok(Math.hypot(a.x - r.x, a.y - r.y) > r.r - 4);
    }
  }
});

test('retreating soldiers go home instead of fighting', () => {
  const g = new Game(), a = g.spawn('soldier', 0, 800, 900); g.spawn('soldier', 1, 840, 900);
  g.command(0, [a.id], { retreat: true }); run(g, 3);
  assert.equal(a.target, null); assert.equal(a.order.kind, 'retreat');
});

test('a big enough army kills the spider, which leaves food', () => {
  const g = new Game(), ids = Array.from({ length: 14 }, (_, i) => g.spawn('soldier', 0, LAIR.x - 200 - i * 8, LAIR.y).id);
  g.command(0, ids, { targetId: g.spider.id }); run(g, 25);
  assert.ok(g.spider.hp <= 0); assert.ok(g.foods.some(f => f.kind === 'carcass'));
});

test('a colony that does nothing loses', () => {
  const g = new Game(); run(g, 1500, new RivalAI(g, 1)); assert.equal(g.winner, 1);
});

test('a colony that attacks can win', () => {
  const g = new Game(), ids = Array.from({ length: 30 }, () => g.spawn('soldier', 0, 1900, 420).id);
  g.command(0, ids, { nest: 1 }); run(g, 120); assert.ok(g.winner === 0 || g.colonies[1].out); if (g.winner === null) { g.command(0, ids, { nest: 1 }); run(g, 60); } assert.equal(g.winner, 0);
});

test('the same seed always plays out the same way', () => {
  const play = () => { const g = new Game({ seed: 9 }); run(g, 200, new RivalAI(g, 0), new RivalAI(g, 1)); return [g.colonies[0].food, g.colonies[1].food, g.ants.length]; };
  assert.deepEqual(play(), play());
});

test('ages must come in order, need a den, and toughen living ants', () => {
  const g = new Game(), c = g.colonies[0], a = g.ants[0], hp = a.maxHp; c.food = c.leaves = 5000;
  assert.match(g.advance(0), /den/); assert.match(g.dig(0, 'acid'), /mound/);
  c.chambers.den = 1; assert.equal(g.advance(0), ''); assert.match(g.dig(0, 'larder'), /Already/);
  run(g, 21); assert.equal(c.age, 1); assert.ok(a.maxHp > hp); assert.equal(g.dig(0, 'acid'), '');
  assert.match(g.hatch(0, 'major'), /great hill/); run(g, 17); assert.equal(g.advance(0), ''); run(g, 31);
  assert.equal(c.age, 2); assert.equal(g.hatch(0, 'major'), ''); assert.match(g.advance(0), /Already/);
});

test('beetle shells blunt bites but not acid', () => {
  const g = new Game(), b = g.ants.find(a => a.type === 'beetle'), soldier = g.spawn('soldier', 0, 100, 100), spitter = g.spawn('spitter', 0, 100, 100), hp = b.hp;
  g.hurt(b, 10, soldier); assert.equal(b.hp, hp - 4); g.hurt(b, 10, spitter); assert.equal(b.hp, hp - 14);
});

test('workers leave guarded food alone', () => {
  const g = new Game(), a = g.ants[0]; g.colonies[0].explored.fill(1);
  assert.ok(!g.guarded(g.pickFood(a, g.colonies[0])));
});

test('wasps warn, raid both colonies equally, then leave', () => {
  const g = new Game({ seed: 2 }), wasps = t => g.ants.filter(a => a.type === 'wasp' && a.prey === t).length; let warned = 0;
  while (!wasps(0) && g.time < 400) { g.step(STEP); warned += g.events.filter(e => e.kind === 'wasps').length; g.events.length = 0; }
  assert.equal(warned, 2); assert.equal(wasps(0), 2); assert.equal(wasps(1), 2);
  run(g, 60); assert.equal(wasps(0) + wasps(1), 0);
});

test('powers: rally speeds fighters, alarm shelters workers, brood hatches, rain burns', () => {
  const g = new Game(), c = g.colonies[0], s = g.spawn('soldier', 0, 500, 900), base = g.bite(s);
  assert.equal(g.power(0, 'frenzy'), ''); assert.ok(g.bite(s) > base); assert.match(g.power(0, 'frenzy'), /Ready in/);
  const w = g.spawn('worker', 0, c.x + 30, c.y), foe = g.spawn('soldier', 1, 2000, 100); g.power(0, 'alarm'); g.hurt(w, 10, foe); assert.equal(w.hp, w.maxHp);
  assert.match(g.power(0, 'brood'), /mound/); c.age = 2; c.food = 500; for (let i = 0; i < 4; i++) g.hatch(0, 'worker');
  const n = g.count(0); assert.equal(g.power(0, 'brood'), ''); run(g, 0.3); assert.equal(g.count(0), n + 4);
  assert.match(g.power(0, 'rain', { x: 2300, y: 100 }), /see/);
  const e = g.spawn('soldier', 1, c.x + 300, c.y); e.order.x = e.x; g.see(); assert.equal(g.power(0, 'rain', e), ''); const hp = e.hp; run(g, 0.2); assert.ok(e.hp < hp);
});

test('a saved match loads back the same and plays on', () => {
  const g = new Game({ seed: 5, kinds: ['black', 'termite'] }), ai = new RivalAI(g, 1); run(g, 260, new RivalAI(g, 0), ai);
  const d = JSON.parse(JSON.stringify(g.save())), h = Game.load(d);
  assert.equal(h.time, g.time); assert.equal(h.ants.length, g.ants.length); assert.equal(h.colonies[1].kind, 'termite'); assert.ok(g.colonies[0].explored.every((v, i) => !v || h.colonies[0].explored[i]));
  const next = new RivalAI(h, 1); Object.assign(next, JSON.parse(JSON.stringify(ai.save()))); run(h, 60, next); assert.ok(h.time > g.time + 59 || h.winner !== null);
});

test('termites are tougher, slower and dearer', () => {
  const g = new Game({ kinds: ['black', 'termite'] }), a = g.spawn('soldier', 0, 500, 500), b = g.spawn('soldier', 1, 1900, 1100);
  assert.ok(b.maxHp > a.maxHp); assert.ok(g.cost(1, 'soldier') > g.cost(0, 'soldier')); assert.ok(g.colonies[1].maxHp > g.colonies[0].maxHp);
});

test('every map is fair to walk: open flanks and nests, and no gap an army could jam in', () => {
  for (const map of Object.keys(MAPS)) {
    const g = new Game({ map }), spots = [...g.colonies, FLANK, { x: 2400 - FLANK.x, y: 1600 - FLANK.y }, { x: 480, y: 1160 }];
    g.rocks.forEach((a, i) => {
      for (const p of spots) assert.ok(Math.hypot(a.x - p.x, a.y - p.y) > a.r + 60, `${map}: a block sits on a key spot ${a.x},${a.y}`);
      for (const f of g.foods) assert.ok(Math.hypot(a.x - f.x, a.y - f.y) > a.r + f.r, `${map}: food under a block ${f.x},${f.y}`);
      for (const b of g.rocks.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 45, `${map}: blocks too close ${a.x},${a.y} and ${b.x},${b.y}`);
    });
    const s = g.spawn('soldier', 0, 480, 1160); s.hp = s.maxHp = 1e6; g.command(0, [s.id], { nest: 1 });
    for (let i = 0; i < 90 / STEP && g.colonies[1].low === 1; i++) g.step(STEP);
    assert.ok(g.colonies[1].low < 1, `${map}: a soldier never reached the far nest`);
  }
});

test('traits stack and the campaign offers three different ones', () => {
  const a = new Game(), b = new Game({ traits: { shell: 2, jaws: 1, stores: 1, brood: 1, dig: 1, royal: 1 } });
  assert.ok(b.ants[0].maxHp > a.ants[0].maxHp); assert.equal(b.colonies[0].food, 140); assert.equal(b.count(0), 9); assert.equal(b.colonies[1].food, 60);
  const s = b.spawn('soldier', 0, 500, 500); assert.ok(b.bite(s) > UNITS.soldier.dmg);
  for (let i = 0; i < 6; i++) assert.equal(new Set(offer(i)).size, 3);
  assert.deepEqual(starsFor({ par: 10 }, 9, 0.4), [true, true, false]);
});

const ready = () => { const g = new Game(), c = g.colonies[0]; g.foods = g.foods.filter(f => f.kind !== 'leaf'); c.food = c.leaves = 5000; c.chambers.den = 1; c.age = 2; c.explored.fill(1); return [g, c]; };
test('workers build walls that stop enemy fighters but not their own', () => {
  const [g, c] = ready(), ids = g.ants.filter(a => !a.team && a.type === 'worker').map(a => a.id), line = Array.from({ length: 5 }, (_, i) => ({ x: 480, y: 780 + i * 52 }));
  assert.match(g.build(0, 'wall', [{ x: c.x, y: c.y }], ids), /nest/); assert.equal(g.build(0, 'wall', line, ids), ''); assert.equal(g.builds.length, 5); assert.equal(c.leaves, 5000 - 75); assert.equal(c.food, 5000);
  run(g, 60); assert.ok(g.builds.every(b => b.done === 1 && b.hp === b.maxHp)); assert.ok(g.ants.filter(a => !a.team && a.type === 'worker').every(a => a.order.kind === 'gather'));
  const own = g.spawn('soldier', 0, 440, 896); g.command(0, [own.id], { x: 560, y: 896 }); run(g, 3); assert.ok(own.x > 520, 'own ants climb over'); own.hp = 0;
  const foe = g.spawn('soldier', 1, 560, 880); foe.order = { kind: 'move', x: 300, y: 880, path: [] }; foe.hp = foe.maxHp = 1e6;
  run(g, 2.5); assert.ok(foe.x > 480 + 30, 'the enemy is held outside');
});
test('towers shoot, patrols go back and forth, and holding ants never chase', () => {
  const [g] = ready(), ids = g.ants.filter(a => !a.team && a.type === 'worker').map(a => a.id); assert.equal(g.build(0, 'tower', [{ x: 520, y: 950 }], ids), ''); run(g, 25); assert.equal(g.builds[0].done, 1);
  const foe = g.spawn('soldier', 1, 660, 900); foe.order = { kind: 'hold', x: 660, y: 900 }; run(g, 3); assert.ok(foe.hp < foe.maxHp); g.ants = g.ants.filter(a => a !== foe);
  const p = g.spawn('soldier', 0, 420, 960); g.command(0, [p.id], { patrol: true, x: 420, y: 800 }); let up = 0, down = 0; for (let i = 0; i < 30; i++) { run(g, 0.5); if (p.y < 830) up++; if (up && p.y > 930) down++; } assert.ok(up && down);
  const h = g.spawn('soldier', 0, 900, 1000), bait = g.spawn('worker', 1, 960, 1000); bait.order = { kind: 'move', x: 960, y: 1000 }; g.command(0, [h.id], { hold: true }); run(g, 2); assert.ok(Math.hypot(h.x - 900, h.y - 1000) < 15);
});
test('research needs a den and stacks, and wings carry soldiers over walls and rocks', () => {
  const g0 = new Game(); g0.colonies[0].food = 500; assert.match(g0.learn(0, 'attack'), /den/);
  const [g, c] = ready(); g.ants = g.ants.filter(a => a.type !== 'fairy'); const s = g.spawn('soldier', 0, 600, 1300), base = g.bite(s); assert.match(g.move(0, 'fly', [s.id]), /Research/);
  assert.equal(g.learn(0, 'attack'), ''); assert.match(g.learn(0, 'armor'), /Already/); run(g, 26); assert.ok(Math.abs(g.bite(s) / base - 1.1) < 1e-9);
  assert.equal(g.learn(0, 'wings'), ''); run(g, 46); const k = g.rocks[0]; s.x = k.x - k.r - 60; s.y = k.y; g.command(0, [s.id], { x: k.x + k.r + 60, y: k.y }); assert.equal(g.move(0, 'fly', [s.id]), '');
  let over = false; for (let i = 0; i < 100; i++) { g.step(STEP); over ||= Math.hypot(s.x - k.x, s.y - k.y) < k.r - 20; } assert.ok(over); assert.equal(s.air, 0); assert.match(g.move(0, 'fly', [s.id]), /Ready in/);
});
test('chambers stand beside the nest, and losing one costs a level at a time', () => {
  const g = new Game(), c = g.colonies[0]; c.food = c.leaves = 5000; assert.equal(g.dig(0, 'den'), ''); const b = g.house(0, 'den'); assert.ok(b && b.done < 1); run(g, 13); assert.equal(b.done, 1); assert.equal(c.chambers.den, 1);
  c.age = 1; assert.equal(g.dig(0, 'den'), ''); run(g, 19); assert.equal(c.chambers.den, 2); assert.equal(g.builds.length, 1);
  const foe = { type: 'soldier', team: 1, id: 1 }; g.hurt(b, 1e5, foe); assert.equal(c.chambers.den, 1); assert.equal(b.hp, b.maxHp); g.hurt(b, 1e5, foe); g.step(STEP); assert.equal(c.chambers.den, 0); assert.equal(g.builds.length, 0); assert.match(g.hatch(0, 'soldier'), /den/);
  assert.equal(g.dig(0, 'den'), ''); g.hurt(g.house(0, 'den'), 1e5, foe); g.step(STEP); assert.equal(c.dig, null); assert.equal(c.chambers.den, 0);
});
test('every map has dry, open ground for all four chambers of both colonies', () => {
  for (const map of Object.keys(MAPS)) for (const team of [0, 1]) {
    const g = new Game({ map }); for (const k of ['den', 'acid', 'nursery', 'larder']) g.found(team, k);
    for (const b of g.builds) { assert.notEqual(g.land(b), 2, map); assert.ok(g.rocks.every(k => Math.hypot(k.x - b.x, k.y - b.y) > k.r + b.r), `${map} ${b.kind}`); assert.ok(g.builds.every(q => q === b || Math.hypot(q.x - b.x, q.y - b.y) > q.r + b.r), `${map} ${b.kind}`); assert.ok(Math.hypot(b.x - g.colonies[team].x, b.y - g.colonies[team].y) < 260, `${map} ${b.kind}`); }
  }
});
test('a new nest takes in food, hatches a second egg and adds room, but does not keep a fallen colony alive', () => {
  const [g, c] = ready(), ids = g.ants.filter(a => !a.team && a.type === 'worker').map(a => a.id), was = g.cap(0);
  assert.match(g.build(0, 'nest', [{ x: 560, y: 1180 }], ids), /another nest/); assert.equal(g.build(0, 'nest', [{ x: 460, y: 620 }], ids), ''); run(g, 45);
  assert.equal(g.bases(0).length, 2); assert.equal(g.cap(0), was + 15); const n = g.bases(0)[1]; assert.equal(g.base(0, { x: 450, y: 600 }), n);
  const w = g.spawn('worker', 0, 430, 540); w.carry = 5; const got = c.stats.gathered; run(g, 2.5); assert.ok(c.stats.gathered >= got + 5, 'food dropped at the new nest');
  g.hatch(0, 'soldier'); g.hatch(0, 'soldier'); run(g, 1); assert.ok(c.queue[0].t > 0 && c.queue[1].t > 0);
  const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.equal(h.bases(0).length, 2); c.fled = true; g.hurt(c, 1e6, { type: 'soldier', team: 1 }); assert.equal(g.winner, 1);
});
test('workers fight when asked, repair the nest and buildings, and start at their rally food', () => {
  const [g, c] = ready(), ids = g.ants.filter(a => !a.team && a.type === 'worker').map(a => a.id), foe = g.spawn('soldier', 1, 520, 1130); foe.order = { kind: 'hold', x: 520, y: 1130 }; foe.hp = 20;
  g.command(0, ids, { fight: true, x: 500, y: 1140 }); run(g, 16); assert.ok(foe.hp <= 0); run(g, 12); assert.ok(ids.every(i => !g.byId.has(i) || g.byId.get(i).order.kind === 'gather'));
  assert.equal(g.broken(0, c), null); const den = g.found(0, 'den'); den.done = 1; den.hp = 200; c.hp -= 100; c.hurtT = 1e9; den.hurtT = 1e9; g.command(0, ids, { repair: true }); run(g, 40); assert.equal(den.hp, den.maxHp); assert.equal(c.hp, c.maxHp);
  const f = g.foods.find(q => q.x < 700 && !g.guarded(q)); c.workRally = { x: f.x, y: f.y, foodId: f.id }; g.hatch(0, 'worker'); const was = new Set(g.ants.map(a => a.id)); for (let i = 0; i < 300 && c.queue.length; i++) g.step(STEP); const w = g.ants.find(a => !was.has(a.id) && !a.team); assert.equal(w.order.foodId, f.id);
});
test('hidden ants are ignored until they bite, and a stone gate spits acid', () => {
  const [g, c] = ready(), s = g.spawn('soldier', 0, 500, 700), foe = g.spawn('soldier', 1, 560, 700); foe.order = { kind: 'guard', x: 560, y: 700 }; assert.match(g.move(0, 'hide', [s.id]), /Research/); c.research.cloak = 1; assert.equal(g.move(0, 'hide', [s.id]), '');
  run(g, 3); assert.equal(s.hp, s.maxHp); assert.equal(foe.hp, foe.maxHp); g.command(0, [s.id], { targetId: foe.id }); run(g, 3); assert.ok(!g.hidden(s)); assert.ok(foe.hp < foe.maxHp && s.hp < s.maxHp); assert.match(g.move(0, 'hide', [s.id]), /Ready in/);
  const n = g.spawn('soldier', 1, c.x + 210, c.y); n.order = { kind: 'hold', x: n.x, y: n.y }; run(g, 2); assert.equal(n.hp, n.maxHp); c.chambers.gate = 1; run(g, 4); assert.ok(n.hp < n.maxHp);
});
test('builds, research and flight survive a save', () => {
  const [g, c] = ready(); g.build(0, 'tower', [{ x: 520, y: 950 }], [g.ants[0].id]); c.research.armor = 2; g.learn(0, 'attack'); run(g, 3);
  const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.equal(h.builds.length, 1); assert.equal(h.byId.get(h.builds[0].id), h.builds[0]); assert.equal(h.colonies[0].research.armor, 2); assert.equal(h.colonies[0].study.key, 'attack'); run(h, 5);
});

test('terrain is fair, dry where it must be, and changes sight, speed and damage', () => {
  for (const map of Object.keys(MAPS)) {
    const g = new Game({ map }); for (const f of g.foods) assert.notEqual(g.land(f), 2, `${map}: food in a stream ${f.x},${f.y}`);
    for (const c of g.colonies) for (let i = 0; i < 12; i++) assert.equal(g.land({ x: c.x + Math.cos(i) * 130, y: c.y + Math.sin(i) * 130 }), 0, `${map}: a nest needs flat ground`);
    for (let x = 10; x < 2400; x += 20) for (let y = 10; y < 1600; y += 20) assert.equal(g.land({ x, y }), g.land({ x: 2400 - x, y: 1600 - y }), `${map}: not mirrored at ${x},${y}`);
  }
  const g = new Game({ map: 'meadow' }), up = g.spawn('soldier', 0, 430, 720), low = g.spawn('soldier', 1, 430, 860); assert.ok(g.high(up)); assert.ok(g.edge(up, low) > 1); assert.equal(g.edge(low, up), 1);
});
test('a shower washes out trails, grounds fliers and passes', () => {
  const [g, c] = ready(); g.snapL = []; const s = g.spawn('soldier', 0, 600, 1300); c.research.wings = 1; run(g, 165); c.trail.fill(1); assert.ok(!g.raining()); assert.equal(g.move(0, 'fly', [s.id]), ''); g.command(0, [s.id], { x: 600, y: 200 });
  run(g, 6); assert.ok(g.raining()); assert.ok(!g.inAir(s)); s.ready = 0; assert.match(g.move(0, 'fly', [s.id]), /wet/); run(g, 6); assert.ok(c.trail[0] < 0.1); run(g, 26); assert.ok(!g.raining());
});

test('creatures and hazards settle somewhere new each match, in fair pairs, clear of nests, food and farms', () => {
  for (const [map, M] of Object.entries(MAPS)) {
    if (M.calm) continue; const seen = new Set(); let stuck = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = new Game({ map, seed }), d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), wild = g.ants.filter(a => a.lair), note = `${map} ${seed}`; stuck += g.stuck || 0;
      const things = [...wild.map(a => ({ ...a.lair, type: a.type, r: 0 })), ...g.snaps().map(k => ({ ...k, type: 'snap' })), ...g.vents.map(v => ({ ...v, type: 'gas', r: 0 })), ...g.fences.map(v => ({ ...v, type: 'fence', r: 0 }))]; for (const t of things) seen.add(`${t.type} ${Math.round(t.x)}`);
      assert.equal(wild.filter(a => a.type === 'antlion').length, 2 * (M.pit || []).length); assert.equal(g.snaps().length, 2 * (M.snap || []).length); assert.equal(g.vents.length, 2 * (M.gas || []).length); assert.equal(g.posts.length, 2, note);
      for (const t of things) {
        assert.ok(g.colonies.every(c => d(c, t) > 400), `${note}: ${t.type} near a nest`); assert.notEqual(g.land(t), 2, `${note}: ${t.type} in a stream`);
        if (!['spider', 'mantis', 'alien'].includes(t.type)) assert.ok(things.some(q => q.type === t.type && Math.abs(q.x + t.x - 2400) + Math.abs(q.y + t.y - 1600) < 1), `${note}: ${t.type} has no twin`); else assert.ok(Math.abs(d(t, g.colonies[0]) - d(t, g.colonies[1])) < 240, note);
        if (t.type === 'antlion') assert.ok(g.foods.every(f => d(f, t) > 96) && g.rocks.every(k => d(k, t) > k.r + 74), `${note}: a pit is too close to something`);
        if (t.type === 'snap') assert.ok(g.foods.every(f => d(f, t) > t.r + f.r) && g.posts.every(p => d(p, t) > t.r + 60), `${note}: a trap covers food or a farm`);
      }
      for (const [i, a] of g.rocks.entries()) for (const b of g.rocks.slice(i + 1)) assert.ok(d(a, b) > a.r + b.r + 45, `${note}: a gap too narrow`);
      for (const f of g.foods) { assert.ok(g.rocks.every(k => d(k, f) > k.r + f.r), note); assert.notEqual(g.land(f), 2, note); }
    }
    assert.ok(stuck <= 1, `${map}: ${stuck} things found no room`); assert.ok(seen.size > 60, `${map}: only ${seen.size} spots`);
  }
  const g = new Game({ map: 'lava', seed: 9 }), s = JSON.parse(JSON.stringify(g.save())); assert.deepEqual(Game.load(s).vents, g.vents); delete s.vents; assert.equal(Game.load(s).vents.length, 6);
});

test('pond fish leap at ants near the bank, and frogs lick, rest, hop and can be beaten', () => {
  const quiet = g => { g.troubleAt = g.crawlAt = g.raidT = g.treatAt = 1e9; g.colonies.forEach(c => { c.gather = 0; }); g.ants = g.ants.filter(a => a.type === 'frog'); return g; };
  for (let seed = 1; seed < 6; seed++) { const g = quiet(new Game({ map: 'pond', seed })); assert.equal(g.ants.length, 4); run(g, 120); for (const f of g.ants) { const k = g.pool(f); assert.ok(Math.abs(Math.hypot(f.x - k.x, f.y - k.y) - k.r) < 50, 'stays on the bank'); assert.ok(g.colonies.every(c => Math.hypot(c.x - f.x, c.y - f.y) > 480)); } }
  const g = quiet(new Game({ map: 'pond' })), k = g.rocks.find(r => r.kind === 'water'), all = g.ants; g.ants = []; const put = (x, y) => { const a = g.spawn('soldier', 0, x, y); a.order = { kind: 'hold', x, y }; return a; };
  const near = put(k.x, k.y - k.r - 20), far = put(k.x, k.y - k.r - 110); g.jumpAt = 0; run(g, 1); assert.equal(near.hp, near.maxHp, 'there is a warning'); run(g, 2); assert.ok(near.hp < near.maxHp && far.hp === far.maxHp);
  const f = all[0]; g.jumpAt = 1e9; f.hopAt = 1e9; g.ants = [f]; const w = Math.atan2(f.y - g.pool(f).y, f.x - g.pool(f).x), a = put(f.x + Math.cos(w) * 80, f.y + Math.sin(w) * 80), b = put(f.x + Math.cos(w) * 110, f.y + Math.sin(w) * 110); run(g, 0.5); assert.ok(a.hp === a.maxHp); run(g, 1.2); assert.ok(a.hp < a.maxHp && b.hp === b.maxHp); const was = b.hp; a.hp = 0; run(g, 3); assert.equal(b.hp, was, 'it rests');
  const h = Game.load(JSON.parse(JSON.stringify(g.save()))); run(h, 5); g.hurt(f, 1e5, { type: 'soldier', team: 0 }); run(g, 0.1); assert.ok(g.foods.some(q => q.kind === 'frog'));
});

test('antlions stay hidden, drag in fighters and leave workers alone', () => {
  const g = new Game({ map: 'meadow' }), a = g.ants.find(q => q.type === 'antlion'); assert.ok(g.buried(a)); const s = g.spawn('soldier', 0, a.x + 55, a.y); s.order = { kind: 'hold', x: s.x, y: s.y }; run(g, 2.5); assert.ok(s.hp < s.maxHp); assert.ok(!g.buried(a));
  const w = g.spawn('worker', 0, a.x - 200, a.y); s.hp = 0; w.order = { kind: 'gather', scout: { x: a.x + 200, y: a.y + 4 } }; let near = 1e9; for (let i = 0; i < 150; i++) { w.seekT = 1; g.step(STEP); near = Math.min(near, Math.hypot(w.x - a.x, w.y - a.y)); } assert.ok(near > 66 && w.hp === w.maxHp, `worker came within ${near}`);
});
test('a centipede crosses every map it visits and leaves', () => {
  for (const map of Object.keys(MAPS).filter(m => MAPS[m].centipede)) { const g = new Game({ map }); g.colonies.forEach(c => { c.gather = 0; }); g.ants = g.ants.filter(a => a.lair); g.time = 299; let seen = 0; while (g.time < 460) { g.step(STEP); if (g.ants.some(a => a.tail)) seen = g.time; } assert.ok(seen > 310 && seen < 445, `${map}: ${seen}`); }
});

const camp = () => { const g = new Game({ map: 'meadow' }), c = g.colonies[0]; c.age = 2; c.food = c.leaves = 5000; c.chambers.den = 1; c.chambers.larder = 3; c.explored.fill(1); return [g, c]; };
test('allies need an age and have a limit, bees gather and ladybugs heal', () => {
  const [g, c] = camp(); c.age = 0; assert.match(g.hatch(0, 'bee'), /mound/); c.age = 2; for (let i = 0; i < UNITS.bee.max; i++) assert.equal(g.hatch(0, 'bee'), ''); assert.notEqual(g.hatch(0, 'bee'), ''); c.queue = [];
  g.ants = g.ants.filter(a => a.team !== 0); const b = g.spawn('bee', 0, c.x + 90, c.y - 60), had = c.stats.gathered; run(g, 60); assert.ok(b.hp > 0 && c.stats.gathered > had + 20, `${c.stats.gathered - had}`);
  const l = g.spawn('ladybug', 0, 500, 1000), s = g.spawn('soldier', 0, 530, 1000); for (const a of [l, s]) a.order = { kind: 'hold', x: a.x, y: a.y }; s.hp = 20; run(g, 5); assert.ok(s.hp > 30);
});
test('webs slow enemies only', () => {
  const walk = web => { const [g] = camp(), w = g.spawn('weaver', 0, 560, 700); w.order = { kind: 'hold', x: 560, y: 700 }; w.ready = 1e9; const e = g.spawn('worker', 1, 560, 760), f = g.spawn('worker', 0, 560, 800); if (web) g.web(w, { x: 560, y: 780 }); for (const a of [e, f]) a.order = { kind: 'move', x: 900, y: a.y }; e.maxHp = e.hp = 1e6; run(g, 1); return [e.x, f.x]; };
  const [e0, f0] = walk(false), [e1, f1] = walk(true); assert.ok(e1 - 560 < (e0 - 560) * 0.75, `${e0} ${e1}`); assert.ok(f1 - 560 > (f0 - 560) * 0.9);
});
test('a tunnel carries ants, and both ends fall together', () => {
  for (const map of Object.keys(MAPS)) { const g = new Game({ map }); for (const c of g.colonies) { const p = g.nook(c, 0, 0.45, 172, 23); assert.ok(g.rocks.every(k => Math.hypot(k.x - p.x, k.y - p.y) > k.r + 23), `${map}: no room for a tunnel`); } }
  const spot = { x: 870, y: 860 }, time = dig => { const [g, c] = camp(); if (dig) { assert.equal(g.tunnel(0, spot), ''); run(g, 25); assert.equal(g.tunnels(0).length, 1); } const s = g.spawn('soldier', 0, c.x + 120, c.y); g.command(0, [s.id], { x: spot.x, y: spot.y }); let t = 0; while (Math.hypot(s.x - spot.x, s.y - spot.y) > 60 && t < 40) { g.step(STEP); t += STEP; } return [t, g]; };
  const [slow] = time(false), [fast, g] = time(true); assert.ok(fast < slow, `${fast} against ${slow}`);
  const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.equal(h.tunnels(0).length, 1); g.hurt(g.builds.find(b => b.kind === 'hole'), 1e6, { type: 'soldier', team: 1 }); run(g, 1); assert.equal(g.builds.filter(b => b.kind === 'hole').length, 0);
});
test('fighters take an aphid farm, which then pays', () => {
  const [g, c] = camp(), p = g.posts[0]; assert.ok(g.posts.length >= 2); g.ants = []; g.spawn('worker', 0, p.x + 40, p.y + 40).order = { kind: 'hold', x: p.x + 40, y: p.y + 40 }; run(g, 9); assert.equal(p.owner, null);
  const s = g.spawn('soldier', 0, p.x + 45, p.y); s.order = { kind: 'hold', x: s.x, y: s.y }; run(g, 9); assert.equal(p.owner, 0); g.ants = []; const f = c.food; run(g, 10); assert.ok(c.food > f + 5); assert.equal(Game.load(JSON.parse(JSON.stringify(g.save()))).posts[0].owner, 0);
});
test('poison and thorns exclude each other and both hurt', () => {
  const [g, c] = camp(); assert.equal(g.learn(0, 'venom'), ''); run(g, 90); assert.equal(c.research.venom, 1); assert.notEqual(g.learn(0, 'thorns'), '');
  const duel = key => { const [g, c] = camp(); if (key) c.research[key] = 1; const s = g.spawn('soldier', 0, 560, 700), e = g.spawn('soldier', 1, 580, 700); for (const a of [s, e]) { a.maxHp = a.hp = 5000; a.order = { kind: 'guard', x: a.x, y: a.y }; } run(g, 10); return e.hp; };
  const plain = duel(); assert.ok(duel('venom') < plain); assert.ok(duel('thorns') < plain);
});
test('night comes and goes, and not in the lesson garden', () => {
  const [g] = camp(); assert.equal(g.night(), 0); g.time = 230; assert.equal(g.night(), 1); g.time = 300; assert.equal(g.night(), 0); const q = new Game({ map: 'step' }); q.time = 230; assert.equal(q.night(), 0); assert.equal(q.posts.length, 0);
  g.time = 230; const f = g.spawn('firefly', 0, 600, 700), e = g.spawn('soldier', 1, 660, 700); e.shy = 0; assert.ok(g.lit(e, 0)); assert.ok(!g.lit({ x: 1500, y: 200 }, 0)); f.hp = 0; assert.ok(!g.lit(e, 0));
});

test('ants cross lava only where it is safe, and an eruption burns the outer crossings', () => {
  const walk = (from, to, at = 0) => { const g = new Game({ map: 'lava' }); g.ants = []; g.foods = []; g.vents = []; g.jumpAt = 1e9; g.colonies.forEach(c => { c.gather = 0; }); g.time = at; const s = g.spawn('soldier', 0, from.x, from.y); g.command(0, [s.id], to); let t = 0; while (Math.hypot(s.x - to.x, s.y - to.y) > 40 && t < 60) { g.step(STEP); t += STEP; } return [s, t, g]; };
  for (const [a, b] of [[[900, 1050], [1350, 1300]], [[560, 1180], [1700, 1000]], [[960, 1420], [1230, 1520]], [[1500, 900], [700, 1250]]]) { const [s, t] = walk({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }); assert.ok(t < 60, `${a} to ${b} took too long, at ${s.x},${s.y}`); assert.equal(s.hp, s.maxHp); }
  const [s, t, g] = walk({ x: 900, y: 1200 }, { x: 1300, y: 1200 }, 171); assert.ok(g.wet > 0); assert.ok(t < 60 && s.hp === s.maxHp);
  const h = new Game({ map: 'lava' }), q = h.spawn('soldier', 0, 1060, 1205); q.order = { kind: 'hold', x: q.x, y: q.y }; h.time = 168; run(h, 5); assert.ok(h.erupting() && !h.raining()); assert.ok(q.hp < q.maxHp); h.colonies[0].age = 2; h.colonies[0].leaves = 500; h.colonies[0].food = 999; assert.match(h.canBuild(0, 'tower', 1060, 1205), /Lava|see/);
});
test('ice makes ants fast but slow to turn and stop', () => {
  const g = new Game({ map: 'ice' }); g.ants = []; g.foods = []; g.rocks = g.rocks.filter(k => k.kind !== 'hole'); g.snapL = null; const s = g.spawn('soldier', 0, 1050, 840), top = UNITS.soldier.speed; g.command(0, [s.id], { x: 1350, y: 840 }); run(g, 1); assert.ok(s.x - 1050 > top * 1.1); assert.ok(s.glide > 0);
  s.order = { kind: 'hold', x: s.x, y: s.y }; const x = s.x; let far = x; for (let i = 0; i < 20; i++) { g.step(STEP); far = Math.max(far, s.x); } assert.ok(far > x + 6, `${far - x}`); run(g, 4); const at = s.x; run(g, 2); assert.ok(Math.abs(s.x - at) < 3, 'comes to rest');
});

test('buried ants are hidden, ambush what comes close and answer new orders', () => {
  const [g] = camp(); g.ants = g.ants.filter(a => a.lair); const s = g.spawn('soldier', 0, 560, 700), w = g.spawn('worker', 0, 700, 700), b = g.spawn('bee', 0, 600, 640); g.command(0, [s.id, w.id, b.id], { dig: 'in' }); assert.equal(b.order.kind, 'gather'); b.hp = 0; run(g, 2); assert.ok(g.dug(s) && g.dug(w) && g.unseen(s, 1));
  const e = g.spawn('soldier', 1, 560, 860); e.order = { kind: 'guard', x: 560, y: 860 }; e.maxHp = e.hp = 1000; run(g, 2); assert.ok(g.dug(s)); assert.equal(s.hp, s.maxHp); assert.equal(e.target, null);
  const one = pounce => { const [g] = camp(), s = g.spawn('soldier', 0, 560, 700); if (pounce) s.pounce = 1e9; return g.bite(s); }; assert.ok(one(true) > one(false) * 1.9);
  e.order = { kind: 'move', x: 560, y: 640, path: [] }; let up = 0; for (let i = 0; i < 200 && !up; i++) { g.step(STEP); if (!g.dug(s)) up = 1; } assert.ok(up); run(g, 2); assert.ok(e.hp < 1000);
  g.command(0, [w.id], { gather: true }); assert.ok(!g.dug(w)); g.command(0, [w.id], { dig: 'in' }); run(g, 2); const f = g.spawn('firefly', 1, 800, 700); assert.ok(!g.unseen(w, 1)); f.hp = 0;
  const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.ok(h.dug(h.byId.get(w.id))); h.command(0, [w.id], { dig: 'up' }); assert.ok(!h.dug(h.byId.get(w.id)));
});

test('a fallen nest frees the queen, who can found one new nest', () => {
  const [g, c] = camp(), by = { type: 'soldier', team: 1 }; g.ants = g.ants.filter(a => a.team !== 1); const e = g.spawn('soldier', 1, c.x + 70, c.y); g.hurt(c, 1e6, by); assert.equal(g.winner, null); assert.ok(c.out && g.queen(0)); assert.ok(e.daze > g.time); assert.match(g.hatch(0, 'worker'), /queen/); e.hp = 0;
  run(g, 1); const q = g.queen(0); g.command(0, [q.id], { x: 700, y: 1050 }); run(g, 14); assert.equal(g.canSettle(0, { x: 5, y: 5 }) !== '', true);
  const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.ok(h.queen(0) && h.colonies[0].out);
  let spot = null; for (let i = 0; i < 200 && !spot; i++) { const p = { x: 200 + (i * 97) % 700, y: 500 + (i * 61) % 900 }; if (!g.canSettle(0, p)) spot = p; } assert.ok(spot); q.x = spot.x; q.y = spot.y; q.order = { kind: 'guard', ...spot }; const f = c.food; g.command(0, [q.id], { settle: true }); assert.ok(c.food < f); run(g, 14);
  assert.ok(!c.out && !g.queen(0) && c.hp > 0); assert.ok(Math.hypot(c.x - spot.x, c.y - spot.y) < 20); assert.equal(g.hatch(0, 'worker'), ''); g.hurt(c, 1e6, by); assert.equal(g.winner, 1);
});
test('killing the queen ends the match, and she can move into a second nest', () => {
  const [g, c] = camp(); g.hurt(c, 1e6, { type: 'soldier', team: 1 }); g.hurt(g.queen(0), 1e6, { type: 'soldier', team: 1 }); assert.equal(g.winner, 1);
  const [k, d] = camp(); assert.equal(k.build(0, 'nest', [{ x: 900, y: 1000 }], [k.ants[0].id]), ''); k.builds[0].done = 1; k.builds[0].hp = k.builds[0].maxHp; k.hurt(d, 1e6, { type: 'soldier', team: 1 }); assert.equal(k.bases(0).length, 1); const q = k.queen(0); q.x = 960; q.y = 1000; k.command(0, [q.id], { settle: true }); run(k, 3); assert.ok(!d.out && d.x === 900); assert.equal(k.bases(0).length, 1);
});
test('a rival queen finds a place and rebuilds when left alone, on every map', () => {
  for (const map of Object.keys(MAPS)) { const g = new Game({ map }); g.ants = g.ants.filter(a => a.team); g.colonies[1].food = 200; g.hurt(g.colonies[1], 1e6, { type: 'soldier', team: 0 }); run(g, 75, new RivalAI(g, 1)); assert.ok(!g.colonies[1].out && g.colonies[1].hp > 0, `${map}: still wandering`); }
});

test('workers cut leaves, split themselves as asked, and plants grow back', () => {
  const got = lean => { const g = new Game({ map: 'meadow' }), c = g.colonies[0]; c.explored.fill(1); for (let i = 0; i < 12; i++) g.spawn('worker', 0, c.x + 80 + i * 4, c.y); c.lean = lean; run(g, 90); assert.ok(g.foods.filter(f => f.kind === 'leaf').length === 6); return c.stats; };
  const f = got('food'), e = got('even'), l = got('leaves'); assert.ok(f.leaves < e.leaves && e.leaves < l.leaves, `${f.leaves} ${e.leaves} ${l.leaves}`); assert.ok(f.gathered > e.gathered && e.gathered > l.gathered);
  const g = new Game({ map: 'meadow' }), p = g.foods.find(q => q.kind === 'leaf'); g.ants = []; p.amount = 0; run(g, 60); assert.ok(p.amount > p.max * 0.15 && p.amount < p.max * 0.25);
});
test('leaves pay for building and research, except in the first garden, where food pays for everything', () => {
  const [g, c] = ready(); c.leaves = 20; assert.match(g.learn(0, 'attack'), /10 more leaves/); assert.match(g.dig(0, 'gate'), /leaves/); c.leaves = 100; assert.equal(g.learn(0, 'attack'), ''); assert.equal(c.leaves, 70); assert.equal(c.food, 4950);
  const h = new Game({ map: 'step' }), d = h.colonies[0]; d.chambers.den = 1; d.food = 79; assert.ok(!h.foods.some(f => f.kind === 'leaf')); assert.match(h.learn(0, 'attack'), /1 more food/); d.food = 80; assert.equal(h.learn(0, 'attack'), ''); assert.equal(d.food, 0);
});
test('a match saved before there were leaves still loads and plays', () => {
  const g = new Game({ map: 'pond' }), s = JSON.parse(JSON.stringify(g.save())); s.foods = s.foods.filter(f => f.kind !== 'leaf'); for (const c of s.colonies) { delete c.leaves; delete c.lean; delete c.stats.leaves; }
  const h = Game.load(s); assert.equal(h.foods.filter(f => f.kind === 'leaf').length, 6); run(h, 60, new RivalAI(h, 0), new RivalAI(h, 1)); assert.ok(h.colonies.every(c => c.leaves >= 0 && c.stats.leaves >= 0));
});

test('trouble strikes only the middle ground, hurts both sides and spares nests and buried ants', () => {
  for (const [map, M] of Object.entries(MAPS)) {
    const g = new Game({ map, seed: 5 }); if (!M.trouble) { assert.ok(M.calm, map); run(g, 1); g.troubleAt = 0; run(g, 20); assert.equal(g.trouble, null); continue; }
    assert.ok(g.colonies.every(c => !g.exposed(c) && !g.exposed({ x: c.x + 400, y: c.y - 300 }))); assert.ok(g.exposed({ x: 1200, y: 800 }) && g.exposed({ x: 900, y: 300 }));
    g.ants = []; g.colonies.forEach(c => { c.gather = 0; }); const lot = [];
    for (const [x, y, team] of [[900, 420, 0], [1500, 1180, 1], [1000, 700, 0], [1400, 900, 1], [1100, 1000, 0], [1300, 600, 1]]) for (let i = 0; i < 9; i++) { const a = g.spawn('soldier', team, x + i % 3 * 22, y + Math.floor(i / 3) * 22); a.order = { kind: 'hold', x: a.x, y: a.y }; a.hp = a.maxHp = 1e5; lot.push(a); }
    const low = lot[0]; low.order = { kind: 'dug', x: low.x, y: low.y, at: -9 }; g.raidT = g.crawlAt = g.wetAt = 1e9; const nests = g.colonies.map(c => c.hp);
    g.time = 90; g.troubleAt = 0; const hurt = new Set(); let seen = 0, stray = 0; for (let i = 0; i < (map === 'ice' ? 130 : 40) * 30; i++) { g.step(STEP); if (g.trouble?.kind === 'glass' && !g.exposed(g.trouble)) stray++; for (const a of lot) if (a.hp < 1e5) hurt.add(a.id); for (const m of g.marks) { seen++; if (m.kind === 'mown' ? g.colonies.some(c => Math.hypot(c.x - m.x, c.y - m.y) < 600) : !g.exposed(m)) stray++; } if (g.trouble) seen++; }
    assert.ok(seen > 0 && stray === 0, map); assert.equal(g.trouble, null, `${map}: it ends`); assert.ok(g.troubleAt > g.time); assert.deepEqual(g.colonies.map(c => c.hp), nests);
    assert.ok(hurt.size > 1, `${map}: ants are hurt`); assert.equal(low.hp, 1e5, map);
  }
});
test('bug spray and the mower follow the lane they showed', () => {
  for (const [map, kind] of [['patch', 'spray'], ['lawn', 'mower']]) for (let seed = 1; seed < 12; seed++) {
    const g = new Game({ map, seed }); g.ants = []; g.colonies.forEach(c => { c.gather = 0; }); g.raidT = g.crawlAt = g.wetAt = 1e9; g.time = 90; g.startTrouble(kind); const T = g.trouble, at = (l, s) => ({ x: T.a0.x + Math.cos(T.a) * l - Math.sin(T.a) * s, y: T.a0.y + Math.sin(T.a) * l + Math.cos(T.a) * s });
    const n = Math.hypot(T.b0.x - T.a0.x, T.b0.y - T.a0.y), put = q => { const a = g.spawn('worker', 0, q.x, q.y); a.order = { kind: 'dug', x: q.x, y: q.y, at: 1e9 }; a.order = { kind: 'hold', x: q.x, y: q.y }; return a; }; assert.ok(n > 500, `${map} ${seed} ${n}`);
    const inn = put(at(n / 2, 0)), out = put(at(n / 2, 190)), far = put(at(n / 2, -190)); for (const a of [inn, out, far]) { a.nap = 1e9; }
    let soon = 0; for (let i = 0; i < 30 * 4.5; i++) g.step(STEP); soon = inn.hp; assert.equal(soon, inn.maxHp); run(g, 25); assert.ok(inn.hp < inn.maxHp, `${map} ${seed}`); assert.equal(out.hp, out.maxHp); assert.equal(far.hp, far.maxHp); assert.equal(g.trouble, null);
  }
});
test('on the moon poles spark, robots fire along a line, aliens blink and the saucer takes only those who stay', () => {
  const moon = () => { const g = new Game({ map: 'moon', seed: 3 }); g.troubleAt = 1e9; g.colonies.forEach(c => { c.gather = 0; }); return g; };
  let g = moon(); assert.equal(g.fences.length, 4); assert.equal(g.rocks.filter(k => k.kind === 'pole').length, 8); g.ants = []; const f = g.fences[0], w = g.spawn('worker', 0, f.x, f.y); w.nap = 1e9; w.order = { kind: 'hold', x: f.x, y: f.y };
  while (g.sparks(f) < 2) { assert.equal(w.hp, w.maxHp); g.step(STEP); } run(g, 0.2); assert.ok(w.hp < w.maxHp); assert.ok(g.guarded(f)); const s = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual(s.fences, JSON.parse(JSON.stringify(g.fences)));
  g = moon(); const r = g.ants.find(a => a.type === 'robot'); g.ants = [r]; const v = g.spawn('soldier', 0, r.x + 150, r.y); v.nap = 1e9; let aimed = 0; for (let i = 0; i < 30 * 6; i++) { g.step(STEP); v.nap = 1e9; if (r.beam && !r.beam.shot) { aimed++; r.beam.was ??= v.hp; assert.equal(v.hp, r.beam.was); } } assert.ok(aimed > 20 && v.hp < v.maxHp);
  g = moon(); const x = g.ants.find(a => a.type === 'xeno'); g.ants = [x]; const p = g.spawn('soldier', 0, x.x + 115, x.y); p.order = { kind: 'hold', x: p.x, y: p.y }; x.target = p; let hop = 0; for (let i = 0; i < 60; i++) { const ox = x.x; g.step(STEP); if (Math.abs(x.x - ox) > 60) hop++; } assert.equal(hop, 1);
  g = moon(); g.ants = []; const stay = g.spawn('soldier', 0, 1200, 800); stay.nap = 1e9; g.startTrouble('ufo'); Object.assign(g.trouble, { x: 1200, y: 800 }); run(g, 9); assert.ok(stay.hp <= 0); assert.equal(g.trouble.took, 1);
});
test('a gnome is a statue until ants come close, warns before each swing, and a fairy only slows', () => {
  const make = map => { const g = new Game({ map, seed: 4 }); g.troubleAt = g.raidT = g.crawlAt = g.wetAt = 1e9; g.snapL = []; return g; };
  let g = make('patch'); assert.equal(g.ants.filter(a => a.type === 'gnome').length, 4); const n = g.ants.find(a => a.type === 'gnome'); g.ants = [n]; run(g, 5); assert.ok(!n.awake); assert.equal(g.nearest(n, 0, 300), null);
  const v = g.spawn('worker', 0, n.x + 70, n.y); v.maxHp = v.hp = 500; let warned = 0; for (let i = 0; i < 150; i++) { v.nap = 1e9; g.step(STEP); if (n.swing) { warned++; } if (!warned) assert.equal(v.hp, 500); } assert.ok(warned > 15 && v.hp < 500); assert.equal(g.nearest(v, 0, 300), n);
  v.hp = 0; run(g, 20); assert.ok(!n.awake && Math.hypot(n.x - n.rest.x, n.y - n.rest.y) < 10); g.hurt(n, 1e4, { type: 'spitter', team: 0 }); assert.ok(g.foods.some(f => f.kind === 'lunch'));
  g = make('meadow'); const f = g.ants.find(a => a.type === 'fairy'); g.ants = [f]; const w = g.spawn('soldier', 0, f.x + 90, f.y); let slow = false; for (let i = 0; i < 300; i++) { w.nap = 1e9; g.step(STEP); slow ||= w.dusty > g.time; } assert.ok(slow); assert.equal(w.hp, w.maxHp);
  assert.equal(Game.load(JSON.parse(JSON.stringify(g.save()))).ants.filter(a => a.type === 'fairy').length, 1);
});
test('on the volcano webs, fairy dust and gnome shovels burn, and on the ice they freeze', () => {
  const make = map => { const g = new Game({ map, seed: 4 }); g.troubleAt = g.raidT = g.crawlAt = g.wetAt = g.jumpAt = 1e9; g.snapL = []; g.vents = []; g.colonies.forEach(c => { c.gather = 0; }); return g; }, still = a => { a.maxHp = a.hp = 900; a.order = { kind: 'hold', x: a.x, y: a.y }; return a; };
  let g = make('lava'); const p = g.spider; g.ants = [p]; const v = still(g.spawn('worker', 0, p.x + 90, p.y)); let web = false; for (let i = 0; i < 90; i++) { g.step(STEP); web ||= g.webs.some(w => w.fire && w.team === WILD); } assert.ok(web);
  g = make('lava'); g.ants = []; const own = still(g.spawn('soldier', 0, 900, 1000)), foe = still(g.spawn('soldier', 1, 900, 1060)); g.webs.push({ x: 900, y: 1030, team: 0, fire: true, until: g.time + 5 }); own.nap = foe.nap = 1e9; g.smoulder(1); assert.equal(own.hp, 900); assert.ok(foe.hp < 900);
  for (const map of ['lava', 'ice']) {
    g = make(map); const f = g.ants.find(a => a.type === 'fairy'); g.ants = [f]; const w = still(g.spawn('soldier', 0, f.x + 80, f.y)); let iced = false; for (let i = 0; i < 300; i++) { g.step(STEP); iced ||= w.iced > g.time; } assert.ok(w.dusty > 0); assert.equal(iced, map === 'ice'); assert.equal(w.hp < 900, map === 'lava');
    g = make(map); const n = g.ants.find(a => a.type === 'gnome'); g.ants = [n]; const q = still(g.spawn('soldier', 0, n.x + 60, n.y)); let coals = false; for (let i = 0; i < 150; i++) { q.nap = 1e9; g.step(STEP); coals ||= g.marks.some(m => m.kind === 'coals'); } assert.ok(q.hp < 900); assert.equal(coals, map === 'lava'); assert.equal(q.chill > 0, map === 'ice');
  }
});
test('the rival steps out from under a shadow, and trouble survives a save', () => {
  const g = new Game({ map: 'pond' }); g.ants = []; const s = g.spawn('soldier', 1, 1000, 500), ai = new RivalAI(g, 1); s.order = { kind: 'guard', x: 1000, y: 500 }; g.troubleAt = 1e9;
  g.marks = [{ kind: 'stomp', x: 1010, y: 500, r: 72, from: 0, at: 2.3, until: 6, a: 0, foot: 1 }]; assert.ok(g.peril(s)); run(g, 2.6, ai); assert.equal(s.hp, s.maxHp);
  g.troubleAt = 0; run(g, 7); assert.ok(g.trouble); const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual(h.marks, JSON.parse(JSON.stringify(g.marks))); run(h, 5);
  const old = JSON.parse(JSON.stringify(g.save())); delete old.trouble; delete old.troubleAt; delete old.marks; const o = Game.load(old); assert.equal(o.trouble, null); assert.ok(o.troubleAt > o.time); run(o, 3);
});

test('food floats down the streams in fair pairs, stops at crossings, can be fetched and leaves the map', () => {
  for (const map of ['meadow', 'pond', 'lawn']) {
    const g = new Game({ map }); g.ants = []; g.troubleAt = g.crawlAt = 1e9; run(g, 41); const F = g.foods.filter(f => f.line !== undefined); assert.equal(F.length, 2, map); let rested = false;
    for (let i = 0; i < 100; i++) { run(g, 1); if (F.some(f => f.wait > 0)) rested = true; const [a, b] = F; if (a.amount > 0) assert.ok(Math.hypot(a.x + b.x - 2400, a.y + b.y - 1600) < 1, map); } assert.ok(rested, map); assert.ok(F.every(f => !g.foods.includes(f)), `${map}: gone`);
  }
  const g = new Game({ map: 'pond' }), c = g.colonies[0]; g.troubleAt = 1e9; c.explored.fill(1); run(g, 48); const f = g.foods.find(q => q.line === 0), w = Array.from({ length: 4 }, (_, i) => g.spawn('worker', 0, f.x - 120, f.y + i * 9)), had = f.amount; g.command(0, w.map(a => a.id), { x: f.x, y: f.y, foodId: f.id }); run(g, 9); assert.ok(f.amount < had);
  for (const map of ['step', 'lava', 'ice']) { const h = new Game({ map }); h.ants = []; run(h, 60); assert.ok(!h.foods.some(q => q.line !== undefined)); }
});
test('fish and flytraps snatch one ant at a time, then rest, and working ants go around', () => {
  for (const [map, kind] of [['ice', 'hole'], ['meadow', 'flytrap']]) {
    const g = new Game({ map }); g.ants = []; g.troubleAt = g.crawlAt = g.raidT = 1e9; const { k, r } = g.snaps()[0]; assert.equal(k.kind, kind); const put = (type, x, y = k.y) => { const a = g.spawn(type, 0, x, y); a.order = { kind: 'hold', x, y }; return a; };
    const a = put('soldier', k.x - r + 5), b = put('soldier', k.x + r - 5); run(g, 0.4); assert.equal(g.ants.length, 2, 'there is a warning'); run(g, 5); assert.equal(g.ants.length, 1); run(g, 12); assert.equal(g.ants.length, 0);
    k.ready = 0; const d = put('soldier', k.x - r + 5); d.order = { kind: 'dug', x: d.x, y: d.y, at: 0 }; run(g, 4); assert.equal(d.hp, d.maxHp); d.hp = 0;
    const f = g.addFood('seeds', k.x + 190, k.y), w = g.spawn('worker', 0, k.x - 190, k.y); w.order = { kind: 'gather', foodId: f.id, told: true }; let near = 1e9; for (let i = 0; i < 240; i++) { g.step(STEP); near = Math.min(near, Math.hypot(w.x - k.x, w.y - k.y)); } assert.ok(w.hp === w.maxHp && near > r - 8, `${near}`);
    const s = JSON.parse(JSON.stringify(g.save())); s.rocks = s.rocks.filter(q => q.kind !== kind); delete s.driftAt; const h = Game.load(s); assert.equal(h.snaps().length, g.snaps().length); run(h, 2);
  }
});
test('flies fetch food quickly by themselves', () => {
  const g = new Game({ map: 'patch' }), c = g.colonies[0]; g.ants = []; c.age = 1; c.food = 200; assert.equal(g.hatch(0, 'fly'), ''); run(g, 6); assert.equal(g.count(0, 'fly'), 1); const had = c.stats.gathered; run(g, 25); assert.ok(c.stats.gathered >= had + 8);
});

test('every map has a name and a description', () => { for (const k of Object.keys(MAPS)) assert.ok(MAP_NAMES[k] && MAP_ABOUT[k], k); });

test('a bird takes turns with the magnifying glass, catches a few in the open and misses ants under cover', () => {
  const g = new Game({ map: 'meadow', seed: 4 }); g.ants = []; g.raidT = g.crawlAt = g.wetAt = 1e9; g.time = 60; const kinds = []; for (let i = 0; i < 4; i++) { g.troubleAt = 0; run(g, 0.1); kinds.push(g.trouble.kind); g.trouble = null; g.marks = []; } assert.deepEqual(kinds, ['glass', 'bird', 'glass', 'bird']);
  const put = (x, y, kind = 'hold') => { const a = g.spawn('soldier', 0, x, y); a.order = { kind, x, y, at: 0 }; a.hp = a.maxHp = 1e4; return a; }; const c = { x: 1300, y: 960 }; assert.ok(g.exposed(c) && !g.covered(c));
  const open = Array.from({ length: 8 }, (_, i) => put(c.x + (i % 4) * 14, c.y + (i >> 2) * 14)), dug = put(c.x + 8, c.y + 40, 'dug'), rock = g.rocks.find(k => !k.kind || k.kind === 'rock'), safe = put(rock.x + rock.r + 14, rock.y);
  g.startTrouble('bird'); let dives = 0; for (let i = 0; i < 40 * 30 && g.trouble; i++) { g.events.length = 0; const was = open.map(a => a.hp); g.step(STEP); if (g.events.some(e => e.kind === 'bird')) { dives++; assert.ok(open.filter((a, n) => a.hp < was[n]).length <= 3); } }
  assert.equal(dives, 3); assert.equal(g.trouble, null); assert.ok(open.some(a => a.hp < 1e4)); assert.equal(dug.hp, 1e4); assert.equal(safe.hp, 1e4);
});

test('nothing on foot stands inside a tower or a chamber, but fliers pass over', () => {
  for (const team of [0, 1]) for (const type of ['worker', 'soldier', 'rhino', 'bee']) {
    const [g] = ready(); g.ants = []; g.snapL = []; const b = { id: g.nextId++, isBuild: true, kind: 'tower', team: 0, x: 560, y: 896, r: 23, maxHp: 1e6, hp: 1e6, done: 1, cd: 1e9, hurtT: -99, seed: 0.5 }; g.builds.push(b); g.byId.set(b.id, b); const h = { ...b, id: g.nextId++, kind: 'den', house: true, x: 700, r: 33 }; g.builds.push(h); g.byId.set(h.id, h);
    const a = g.spawn(type, team, 440, 896); a.hp = a.maxHp = 1e6; a.order = { kind: 'move', x: 860, y: 896, path: [] }; let near = 1e9; for (let i = 0; i < 30 * 14; i++) { a.target = null; g.step(STEP); for (const q of [b, h]) near = Math.min(near, Math.hypot(a.x - q.x, a.y - q.y) - q.r); if (a.x > 800) break; }
    if (type === 'bee') assert.ok(near < 0, 'flies over'); else assert.ok(near > 0, `${type} ${team} ${near}`); if (!team) assert.ok(a.x > 800, `${type} gets past: ${a.x}`);
  }
});
test('treats fall about midway, suit the map, pay more per load, and the rival goes for them too', () => {
  for (const [map, M] of Object.entries(MAPS)) {
    const g = new Game({ map, seed: 3 }); g.ants = []; g.raidT = g.crawlAt = g.troubleAt = 1e9; let n = 0; for (let i = 0; i < 6; i++) { g.treatAt = 0; g.events.length = 0; g.step(STEP); const e = g.events.find(q => q.kind === 'treat'); if (e) { n++; assert.ok(M.treats.includes(e.what)); const [a, b] = g.colonies.map(c => Math.hypot(c.x - e.x, c.y - e.y)); assert.ok(Math.abs(a - b) <= 240 && g.knows(0, e.x, e.y) && g.knows(1, e.x, e.y), map); g.foods = g.foods.filter(f => !M.treats.includes(f.kind)); } }
    if (M.calm) assert.equal(n, 0); else assert.ok(n >= 3, `${map} ${n}`);
  }
  assert.ok(!MAPS.lava.treats.includes('candy'));
  const g = new Game({ map: 'patch' }), c = g.colonies[0], w = g.spawn('worker', 0, c.x, c.y); w.carry = 4; w.carryKind = 'honey'; const had = c.food; g.deliver(w, c); assert.equal(c.food - had, 12 * c.gather);
  g.treatAt = 0; const ai = new RivalAI(g, 1); run(g, 3, ai); const f = g.foods.find(q => MAPS.patch.treats.includes(q.kind)); assert.ok(f && g.ants.some(a => a.team === 1 && a.order.foodId === f.id));
  const h = new Game({ map: 'ice' }); h.ants = []; const p = h.addFood('icepop', 1000, 700); run(h, 10); assert.ok(p.amount < 402 && p.amount > 398);
});

test('sleeping powder puts enemies to sleep once, a bite wakes them, and the rival uses it too', () => {
  const [g, c] = ready(); g.ants = []; g.snapL = []; c.age = 1; const b = g.spawn('flutter', 0, 500, 896), foe = Array.from({ length: 5 }, (_, i) => { const a = g.spawn('soldier', 1, 640 + i * 16, 896); a.order = { kind: 'hold', x: a.x, y: a.y }; return a; }), far = g.spawn('soldier', 1, 900, 896), mate = g.spawn('worker', 0, 660, 930); far.order = { kind: 'hold', x: 900, y: 896 };
  assert.match(g.powder(0, [mate.id], { x: 670, y: 896 }), /butterfly/); assert.equal(g.powder(0, [b.id], { x: 670, y: 896 }), ''); for (let i = 0; i < 200 && !(b.ready > g.time); i++) { b.hp = b.maxHp; g.step(STEP); }
  assert.ok(foe.every(a => a.nap > g.time)); assert.ok(!(far.nap > g.time) && !(mate.nap > g.time)); g.hurt(foe[0], 1, mate); assert.ok(!(foe[0].nap > g.time)); assert.match(g.powder(0, [b.id], { x: 670, y: 896 }), /Ready in/);
  b.ready = 0; const was = foe.map(a => a.nap); g.dust({ ...b, x: 670, y: 896 }); assert.deepEqual(foe.map(a => a.nap), was, 'no second nap straight away');
  const h = new Game({ map: 'patch' }), e = h.colonies[1]; h.ants = []; e.age = 1; const f = h.spawn('flutter', 1, e.x - 200, e.y + 100); for (let i = 0; i < 6; i++) h.spawn('soldier', 0, e.x - 380 + i * 12, e.y + 180).hp = 9e3; const ai = new RivalAI(h, 1, 'hard'); h.see(); ai.tricks(); assert.equal(f.order.kind, 'powder');
});
test('fighters can destroy a flytrap for good, and it leaves food', () => {
  const g = new Game({ map: 'patch' }); g.ants = []; g.troubleAt = g.crawlAt = g.raidT = g.treatAt = 1e9; const n = g.snaps().length, { k } = g.snaps()[0], L = Array.from({ length: 9 }, (_, i) => g.spawn('soldier', 0, k.x - 130, k.y + i * 12 - 50)); assert.ok(k.isTrap && g.byId.get(k.id) === k);
  g.command(0, L.map(a => a.id), { targetId: k.id }); run(g, 4); assert.ok(k.hp < k.maxHp); const h = Game.load(JSON.parse(JSON.stringify(g.save()))), q = h.byId.get(k.id); assert.ok(q && q.hp === k.hp && h.rocks.includes(q)); h.rand.set(1); run(h, 40);
  assert.equal(h.snaps().length, n - 1); assert.ok(!h.byId.has(k.id) && h.foods.some(f => f.kind === 'greens')); assert.ok(h.ants.filter(a => a.team === 0).length >= 4);
  const s = JSON.parse(JSON.stringify(h.save())); assert.equal(Game.load(s).snaps().length, n - 1);
});

test('a stream carries wading ants along, faster in the rain, but not those in the air or on a crossing', () => {
  const g = new Game({ map: 'meadow' }); g.ants = []; const at = (type, x, y) => { const a = g.spawn(type, 0, x, y); a.x = x; a.y = y; return a; }, a = at('soldier', 1020, 1215), b = at('bee', 1020, 1215), c = at('soldier', 1003, 1155), y = [a.y, b.y, c.y];
  for (let i = 0; i < 30; i++) g.flow(STEP); const dry = a.y - y[0]; assert.ok(dry > 8 && dry < 16, String(dry)); assert.equal(b.y, y[1]); assert.equal(c.y, y[2]);
  const up = at('major', 1020, 1240); up.order = { kind: 'move', x: 1010, y: 1130, path: [] }; for (let i = 0; i < 450; i++) { g.go(up, 1010, 1130, STEP); g.flow(STEP); } assert.ok(up.y < 1200, 'even a major can wade upstream');
});

const trapped = (kind, foes, x = 560) => { const [g, c] = ready(); g.ants = []; g.snapL = []; const w = g.spawn('worker', 0, x - 30, 896); assert.equal(g.build(0, kind, [{ x, y: 896 }], [w.id]), ''); run(g, 12); const b = g.builds[0]; assert.equal(b.done, 1, kind); w.hp = 0; return [g, b, foes.map(([t, dx, dy]) => { const a = g.spawn(t, 1, x + dx, 896 + dy); a.order = { kind: 'hold', x: a.x, y: a.y }; return a; }), c]; };
test('each booby trap does its job on enemies only, stays hidden until close, and wears out', () => {
  let [g, b, [a, far]] = trapped('thorns', [['soldier', 10, 0], ['soldier', 200, 0]]); const own = g.spawn('worker', 0, b.x, b.y); own.order = { kind: 'move', x: b.x, y: b.y, wait: -99 }; assert.ok(!g.spots(1, b)); run(g, 2); assert.ok(a.hp < a.maxHp - 8 && far.hp === far.maxHp && own.hp > 0); assert.ok(b.hp < b.maxHp && g.spots(1, b) && g.spots(0, b));
  a.hp = a.maxHp = 1e6; a.order = { kind: 'hold', x: a.x, y: a.y }; run(g, 90); assert.ok(!g.builds.includes(b), 'worn out');
  [g, b, [a]] = trapped('sap', [['soldier', 100, 0]]); a.order = { kind: 'move', x: 400, y: 896, path: [] }; run(g, 2.5); const x = a.x; assert.ok(a.stuck > g.time); run(g, 1); assert.ok(Math.abs(a.x - x) < 6); run(g, 4); assert.ok(a.x < 520, 'free again');
  [g, b, [a]] = trapped('twig', [['soldier', 5, 0]]); g.step(STEP); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 60 && a.hp < a.maxHp && a.daze > g.time); assert.ok(b.hp > 0 && b.cd > 5);
  [g, b, [a, far]] = trapped('puffball', [['soldier', 5, 0], ['soldier', 70, 0]]); const bee = g.spawn('bee', 1, b.x, b.y); run(g, 1); assert.ok(a.sick > g.time && far.sick > g.time && !bee.sick); assert.ok(!g.builds.includes(b));
});
test('nobody on foot walks through rocks, food or towers, except spiders', () => {
  const g = new Game({ map: 'patch' }); g.ants = []; g.raidT = g.treatAt = g.troubleAt = g.crawlAt = 1e9; g.foods = []; const f = g.addFood('cookie', 700, 1100), k = g.rocks.find(q => q.kind !== 'flytrap'); const cross = (type, team, o) => { const a = g.spawn(type, team, o.x - 110, o.y + 4); let near = 1e9; for (let i = 0; i < 600; i++) { a.ox = a.x; a.oy = a.y; g.time += STEP; g.go(a, o.x + 130, o.y + 4, STEP); g.separate(); near = Math.min(near, Math.hypot(a.x - o.x, a.y - o.y)); } const there = a.x > o.x + 100; g.ants = []; return [near, there]; };
  for (const [type, team] of [['soldier', 0], ['worker', 1], ['beetle', WILD], ['rhino', 0]]) for (const o of [f, k]) { const [near, there] = cross(type, team, o); assert.ok(near > o.r * 0.84 + UNITS[type].r - 4, `${type} ${near}`); assert.ok(there, `${type} got round`); }
  for (const [type, team] of [['spider', WILD], ['weaver', 0]]) { const [near, there] = cross(type, team, k); assert.ok(near < 15 && there, `${type} climbs`); } assert.ok(g.perch(k.x, k.y, 26) > 15); assert.equal(g.perch(k.x + 300, 60, 26), 0);
});
test('a spider crouches, leaps and lands a hard bite, but misses whoever moves away', () => {
  const set = () => { const g = new Game({ map: 'meadow' }); g.ants = []; g.raidT = g.treatAt = g.troubleAt = g.crawlAt = 1e9; const s = g.spawn('weaver', 0, 520, 1100), t = g.spawn('soldier', 1, 640, 1100); s.ready = 1e9; t.hp = t.maxHp = 500; t.order = { kind: 'hold', x: 640, y: 1100 }; g.command(0, [s.id], { targetId: t.id }); return [g, s, t]; };
  let [g, s, t] = set(); g.step(STEP); assert.ok(s.leap); let high = false; for (let i = 0; i < 40 && s.leap; i++) { g.step(STEP); high ||= g.inAir(s); } assert.ok(high && !s.leap && t.hp < 490 && t.daze > g.time); assert.ok(Math.hypot(s.x - t.x, s.y - t.y) < 45);
  [g, s, t] = set(); g.step(STEP); t.x = 800; t.order.x = 800; for (let i = 0; i < 30 && s.leap; i++) g.step(STEP); assert.equal(t.hp, 500);
});

test('the volcano: gas poisons and scares workers off, dragonflies breathe fire, and centipedes leap from the lava', () => {
  const make = () => { const g = new Game({ map: 'lava' }); g.ants = []; g.raidT = g.treatAt = g.troubleAt = g.crawlAt = g.jumpAt = 1e9; g.wetAt = 1e9; return g; }; let g = make(); const v = g.vents[0]; assert.equal(g.vents.length, 6); g.time = 61; while (g.fumes(v) !== 2) g.time += 0.5;
  const s = g.spawn('soldier', 0, v.x, v.y), dug = g.spawn('soldier', 0, v.x + 20, v.y); s.order = { kind: 'hold', x: v.x, y: v.y }; dug.order = { kind: 'dug', x: dug.x, y: dug.y, at: g.time - 5 }; run(g, 3); assert.ok(s.sick > g.time && s.hp < s.maxHp && !dug.sick); assert.ok(g.guarded(v)); assert.equal(g.fumes(v), g.fumes(g.vents[1]));
  g = make(); g.time = 1; const d = g.spawn('dragon', WILD, 1020, 650); d.lair = { x: 1020, y: 650 }; d.rest = d.lair; const t = g.spawn('major', 0, 1120, 700); t.order = { kind: 'hold', x: 1120, y: 700 }; let fire = false; for (let i = 0; i < 150; i++) { g.step(STEP); fire ||= !!d.fire; } assert.ok(fire && t.hp < t.maxHp - 12); t.hp = 0; run(g, 20); assert.ok(Math.hypot(d.x - 1020, d.y - 650) < 150);
  g = make(); const { streams } = terrain('lava'), [x, y] = streams[0][14], near = Array.from({ length: 30 }, (_, i) => { const a = g.spawn('major', 0, x - 65 - i % 3 * 22, y - 100 + (i / 3 | 0) * 24); a.order = { kind: 'hold', x: a.x, y: a.y }; return a; }); g.jumpAt = 0; g.step(STEP); assert.equal(g.jumps.length, 1); assert.ok(g.jumps[0].prey); g.jumpAt = 1e9; const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.equal(h.jumps.length, 1); run(g, 4); assert.equal(g.jumps.length, 0); assert.ok(near.some(a => a.hp < a.maxHp));
  const G = new Game({ map: 'lava' }); assert.equal(G.ants.filter(a => a.type === 'dragon').length, 2); for (const c of G.colonies) for (const l of streams) assert.ok(l.every(p => Math.hypot(p[0] - c.x, p[1] - c.y) > 380)); for (const f of G.foods) assert.notEqual(G.land(f), 2, f.kind);
});

test('acid bombers splash crowds and buildings from out of reach, and only some can hit back', () => {
  const [g, c] = ready(); g.ants = []; g.foods = []; g.snapL = []; g.builds = []; c.age = 1; c.food = 999; assert.match(g.hatch(0, 'bomber'), /great hill/); c.age = 2; c.chambers.acid = 0; assert.match(g.hatch(0, 'bomber'), /acid pit/); c.chambers.acid = 1; assert.equal(g.hatch(0, 'bomber'), ''); c.queue = [];
  const b = g.spawn('bomber', 0, 560, 896), foe = Array.from({ length: 4 }, (_, i) => { const a = g.spawn('soldier', 1, 680 + i * 14, 896); a.order = { kind: 'hold', x: a.x, y: a.y }; return a; }), mate = g.spawn('worker', 0, 690, 920); mate.order = { kind: 'move', x: 690, y: 920, wait: -99 };
  mate.hp = mate.maxHp = 9e3; for (const a of foe) a.hp = a.maxHp = 500; run(g, 12); assert.ok(foe.filter(a => a.hp < 460).length >= 3, 'a splash hits many'); assert.equal(b.hp, b.maxHp, 'soldiers cannot reach it'); assert.ok(g.puddles.every(p => p.team === 0));
  const s = g.spawn('spitter', 1, b.x + 60, b.y); s.hp = s.maxHp = 900; run(g, 4); assert.ok(b.hp < b.maxHp, 'spitters can');
  const h = new Game({ map: 'patch' }), e = h.colonies[1]; h.ants = []; const f = h.spawn('bomber', 0, e.x - 260, e.y); h.command(0, [f.id], { nest: 1 }); const hp = e.hp; e.chambers.gate = 0; let low = hp; for (let i = 0; i < 400; i++) { h.step(STEP); low = Math.min(low, e.hp); } assert.ok(low < hp - 10, 'it bombs nests'); assert.ok(f.hp < f.maxHp, 'nests bite back');
  const k = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.ok(Array.isArray(k.drops) && Array.isArray(k.puddles)); run(k, 1);
});

test('fighters sent out of a fight leave it, and stay out of it', () => {
  const start = () => { const g = new Game({ map: 'step' }); g.ants = []; const L = Array.from({ length: 6 }, (_, i) => g.spawn('soldier', 0, 1100 + i * 12, 800)); g.spawn('major', 1, 1150, 850); g.see(); run(g, 1.5); return [g, L]; };
  const [g, L] = start(); assert.ok(L.some(a => a.target)); g.command(0, L.map(a => a.id), { x: 700, y: 800, heed: true }); run(g, 4); for (const a of L.filter(q => q.hp > 0)) { assert.equal(a.target, null); assert.ok(a.x < 1000, `still at ${a.x}`); }
  // Clicking on the enemy's ground still means fight.
  const [h, K] = start(), foe = h.ants.find(a => a.team === 1); h.command(0, K.map(a => a.id), { x: foe.x + 30, y: foe.y, heed: true }); assert.ok(K.every(a => !a.order.leave)); run(h, 1); assert.ok(K.some(a => a.target));
});
test('workers turn to leaves by themselves when food piles up', () => {
  const g = new Game({ map: 'meadow' }), c = g.colonies[0]; c.explored.fill(1); g.hands = [4, 0]; c.food = 1100; c.leaves = 20; assert.ok(g.wantCutters(0) >= 2); c.leaves = 900; assert.ok(g.wantCutters(0) < 1);
});
test('a match writes down army strength, kills and its turning point', () => {
  const g = new Game({ map: 'step' }); g.ants = []; const a = g.spawn('major', 0, 1200, 800); g.spawn('soldier', 1, 1230, 800).hp = 5; run(g, 21); const s = g.colonies[0].stats; assert.equal(s.line.length, 2); assert.equal(s.line[0], 110); assert.deepEqual(s.best, { type: 'major', kills: 1 }); assert.equal(s.by.major, 1); assert.equal(a.kills, 1);
  assert.equal(turning([0, 10, 10, 50, 90, 90], [0, 30, 40, 20, 10, 0]), 30); assert.equal(turning([5, 10, 20, 30], [0, 0, 0, 0]), 0); assert.equal(turning([5, 5, 5, 5], [9, 9, 9, 9]), null);
});
test('melodies repeat themselves and stay in their scale', () => {
  for (const t of Object.values(TUNES)) { const m = melody(t); assert.equal(m.length, 64); assert.deepEqual(m.slice(16, 28), m.slice(0, 12)); assert.ok(m.every(n => n === null || t.scale.includes(((n % 12) + 12) % 12))); assert.ok(m.filter(n => n !== null).length > 12); }
});

test('every hazard and creature that makes an event has a sound', () => {
  for (const [kind, what] of [['bird'], ['trouble', 'bird'], ['trouble', 'glass'], ['trouble', 'steps'], ['trouble', 'snow'], ['trouble', 'burst'], ['snap', 'hole'], ['snap', 'flytrap'], ['hiss'], ['inhale'], ['bubble'], ['surge'], ['ripple'], ['plunge'], ['croak'], ['lick'], ['hop'], ['burst'], ['stomp'], ['snowball'], ['wasps'], ['centipede'], ['rumble']]) assert.ok(SOUNDS[soundOf({ kind, what })], `${kind} ${what}`);
});

test('a large map is about twice the ground, just as fair, with more to find, and keeps its size in a save', () => {
  for (const [map, M] of Object.entries(MAPS)) {
    let stuck = 0, small = 0, large = 0; const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (let seed = 1; seed <= 20; seed++) {
      small += new Game({ map, seed }).foods.length; const g = new Game({ map, seed, size: 'large' }), W = 3360, H = 2240, note = `${map} ${seed}`, twin = p => ({ x: W - p.x, y: H - p.y }); large += g.foods.length; stuck += g.stuck || 0;
      const wild = g.ants.filter(a => a.lair).map(a => a.lair);
      for (const c of g.colonies) { for (const t of [...wild, ...g.vents, ...g.fences, ...g.snaps()]) assert.ok(d(c, t) > 400, `${note}: something wild near a nest`); for (let i = 0; i < 12; i++) assert.equal(g.land({ x: c.x + Math.cos(i) * 130, y: c.y + Math.sin(i) * 130 }), 0, note); }
      for (const [i, a] of g.rocks.entries()) { assert.ok([...g.colonies, FLANK, twin(FLANK)].every(p => d(a, p) > a.r + 60), `${note}: a block on a key spot ${a.x},${a.y}`); assert.ok(g.rocks.some(q => d(q, twin(a)) < 2), note); for (const b of g.rocks.slice(i + 1)) assert.ok(d(a, b) > a.r + b.r + 45, `${note}: blocks too close ${a.x},${a.y} ${b.x},${b.y}`); }
      for (const f of g.foods) { assert.ok(f.x > 40 && f.y > 40 && f.x < W - 40 && f.y < H - 40, note); assert.ok(g.rocks.every(k => d(k, f) > k.r + f.r), `${note}: food under a block ${f.x},${f.y}`); assert.notEqual(g.land(f), 2, `${note}: food in a stream ${f.x},${f.y}`); }
      if (seed === 1) {
        for (let x = 10; x < W; x += 20) for (let y = 10; y < H; y += 20) assert.equal(g.land({ x, y }), g.land({ x: W - x, y: H - y }), `${note}: not mirrored at ${x},${y}`);
        const s = g.spawn('soldier', 0, g.colonies[0].x + 120, g.colonies[0].y - 80); s.hp = s.maxHp = 1e6; g.command(0, [s.id], { nest: 1 }); for (let i = 0; i < 130 / STEP && g.colonies[1].low === 1; i++) g.step(STEP); assert.ok(g.colonies[1].low < 1, `${map}: a soldier never reached the far nest`);
      }
    }
    assert.ok(stuck <= 1, `${map}: ${stuck} things found no room`); assert.ok(large > small, `${map}: ${large} against ${small}`);
  }
  // Two sizes can be open at once, such as a preview beside a match.
  const big = new Game({ map: 'lava', size: 'large' }), little = new Game({ map: 'lava' }); assert.equal(WORLD.w, 2400); run(big, 1); assert.equal(WORLD.w, 3360); const h = Game.load(JSON.parse(JSON.stringify(big.save()))); assert.equal(h.size, 'large'); run(h, 1); run(little, 1); assert.equal(WORLD.w, 2400);
  const old = JSON.parse(JSON.stringify(little.save())); delete old.size; run(Game.load(old), 1); assert.equal(WORLD.w, 2400);
});

test('fish can be killed or trapped for good, in ice holes and ponds, and they leave food', () => {
  for (const [map, kind] of [['ice', 'hole'], ['pond', 'water']]) {
    const calm = g => { g.ants = []; g.colonies.forEach(c => { c.gather = 0; }); g.troubleAt = g.crawlAt = g.raidT = g.treatAt = g.dropT = 1e9; return g; };
    let g = calm(new Game({ map })), k = g.beasts().find(q => q.kind === kind), n = g.beasts().length; const L = Array.from({ length: 12 }, (_, i) => { const p = g.free(k.x - k.r - 90 - i % 3 * 16, k.y + Math.floor(i / 3) * 16, 10); return g.spawn('soldier', 0, p.x, p.y); });
    g.command(0, L.map(a => a.id), { targetId: k.id }); run(g, 5); assert.ok(k.hp < k.maxHp, map); const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.equal(h.byId.get(k.id).hp, k.hp); run(h, 40);
    assert.equal(h.beasts().length, n - 1, map); const f = h.foods.find(q => q.kind === 'fish'); assert.ok(f && h.rocks.every(r => Math.hypot(r.x - f.x, r.y - f.y) > r.r + 10), map); assert.ok(h.ants.length >= 7, `${map}: ${h.ants.length} left`);
    const q = h.rocks.find(r => r.empty); assert.equal(q.kind, kind); const w = h.spawn('soldier', 0, q.x - q.r - 14, q.y); w.order = { kind: 'hold', x: w.x, y: w.y }; h.jumpAt = 0; run(h, 20); assert.equal(w.hp, w.maxHp, 'safe now'); assert.equal(Game.load(JSON.parse(JSON.stringify(h.save()))).beasts().length, n - 1);
    // The basket
    g = calm(new Game({ map })); const c = g.colonies[0]; c.leaves = 200; c.food = 200; c.explored.fill(1); k = g.beasts().filter(q => q.kind === kind).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0]; assert.match(g.canBuild(0, 'net', c.x + 180, c.y), /beside a pond/);
    const p = g.netSpot(0, k), hands = [0, 1, 2].map(i => g.spawn('worker', 0, c.x + 60, c.y + i * 20)); assert.equal(g.build(0, 'net', [p], hands.map(a => a.id)), ''); run(g, 60); assert.ok(k.empty, `${map}: caught`); assert.ok(hands.every(a => a.hp > 0), `${map}: the workers are safe`); assert.ok(!g.builds.some(b => b.kind === 'net') && g.foods.some(q => q.kind === 'fish'));
  }
});
test('the snowman can be destroyed, fights back, and then stays gone', () => {
  const g = new Game({ map: 'ice', seed: 4 }); g.ants = []; g.colonies.forEach(c => { c.gather = 0; }); g.raidT = g.crawlAt = g.wetAt = g.treatAt = 1e9; g.time = 90; g.troubleAt = 0; run(g, 1); const T = g.trouble; assert.ok(T.isMan && g.byId.get(T.id) === T);
  const L = Array.from({ length: 10 }, (_, i) => { const p = g.free(T.x + 20 * i - 90, T.y + (T.y < 800 ? 230 : -230), 10); return g.spawn('soldier', 0, p.x, p.y); }); g.command(0, L.map(a => a.id), { targetId: T.id }); run(g, 9); assert.ok(L.some(a => a.hp < a.maxHp), 'he throws at them'); const h = Game.load(JSON.parse(JSON.stringify(g.save()))); assert.equal(h.trouble.hp, T.hp); run(h, 30);
  assert.ok(h.melted && !h.trouble && h.foods.some(f => f.kind === 'carrot')); assert.ok(h.ants.filter(a => !a.team).length >= 7); h.troubleAt = 0; run(h, 5); assert.equal(h.trouble, null); const q = Game.load(JSON.parse(JSON.stringify(h.save()))); q.troubleAt = 0; run(q, 5); assert.equal(q.trouble, null);
});
test('every battle behind the title screen stays busy, in the middle of its map', () => {
  assert.ok(new Set(SCENES.map(s => s.map)).size === SCENES.length);
  for (let n = 0; n < SCENES.length; n++) {
    const g = stage(n), s = g.stage, near = team => g.ants.filter(a => a.team === team && a.type !== 'worker' && Math.hypot(a.x - s.x, a.y - s.y) < 420).length; let bites = 0;
    for (let i = 0; i < LASTS / STEP; i++) { feed(g); g.step(STEP); bites += g.events.filter(e => e.kind === 'bite').length; g.events.length = 0; if (i % 40 === 0) for (const team of [0, 1]) assert.ok(near(team) >= 6, `${SCENES[n].map}: ${near(team)} of side ${team} left at ${(i * STEP).toFixed(0)}s`); }
    assert.ok(bites > 100, `${SCENES[n].map}: ${bites} bites`); assert.equal(g.winner, null);
  }
});

test('exploding ants burst in a crowd, on buildings and on command, and early at half strength', () => {
  const [g, c] = ready(); g.ants = []; g.foods = []; g.snapL = []; g.builds = []; c.chambers.acid = 0; assert.match(g.hatch(0, 'popper'), /acid pit/); c.chambers.acid = 1; assert.equal(g.hatch(0, 'popper'), ''); c.queue = []; const still = (type, team, x, y) => { const a = g.spawn(type, team, x, y); a.order = { kind: 'hold', x, y }; a.hp = a.maxHp = 500; a.cd = 1e9; return a; };
  const lone = still('worker', 1, 700, 896); lone.hp = lone.maxHp = 20; const p = g.spawn('popper', 0, 600, 896); run(g, 4); assert.ok(p.hp > 0, 'one worker is not worth it'); lone.hp = 0;
  const foes = [0, 1, 2, 3].map(i => still('soldier', 1, 700 + i * 12, 896)), mate = still('soldier', 0, 700, 930); run(g, 5); assert.ok(p.hp <= 0 && !g.ants.includes(p)); assert.ok(foes.every(a => a.hp < 470), 'it hits them all'); assert.equal(mate.hp, 500, 'friends are safe'); assert.equal(c.stats.lost, 1); for (const a of foes) a.hp = 0; mate.hp = 0; run(g, 0.1);
  const q = g.spawn('popper', 0, 600, 896), near = still('soldier', 1, 640, 896), full = () => { near.hp = 500; }; q.order = { kind: 'hold', x: 600, y: 896 }; full(); g.hurt(q, 999, near); const half = 500 - near.hp; assert.ok(half > 10); run(g, 0.1); full(); const r = g.spawn('popper', 0, 600, 896); r.order = { kind: 'hold', x: 600, y: 896 }; assert.equal(g.move(0, 'boom', [r.id]), ''); const k = Game.load(JSON.parse(JSON.stringify(g.save()))); run(g, 1); assert.ok(500 - near.hp > half * 1.8, `${500 - near.hp} against ${half}`); run(k, 1); assert.ok(!k.ants.some(a => a.type === 'popper'));
  const h = new Game({ map: 'patch' }), e = h.colonies[1]; h.ants = []; const s = h.spawn('popper', 0, e.x - 200, e.y); s.hp = s.maxHp = 9e3; h.command(0, [s.id], { nest: 1 }); let low = e.hp; const was = e.hp; for (let i = 0; i < 300; i++) { h.step(STEP); low = Math.min(low, e.hp); } assert.ok(low < was - 100, 'nests feel it twice');
  const n = new Game(), row = [0, 1].flatMap(team => Array.from({ length: 6 }, (_, i) => n.spawn('popper', team, 700 + i * 10, 896 + team * 12))); n.hurt(row[0], 999, row[6]); run(n, 2); assert.ok(row.every(a => a.hp <= 0 || a.hp <= a.maxHp), 'chains end');
});

test('research makes exploding ants reach further', () => {
  const hit = lv => { const [g, c] = ready(); g.ants = []; g.foods = []; g.snapL = []; g.builds = []; c.research.blast = lv; const p = g.spawn('popper', 0, 600, 896), foes = [100, 135, 158, 190].map(d => { const a = g.spawn('soldier', 1, 600 + d, 896); a.order = { kind: 'hold', x: a.x, y: a.y }; a.hp = a.maxHp = 500; return a; }); g.move(0, 'boom', [p.id]); run(g, 0.8); return foes.filter(a => a.hp < 500).length; };
  assert.deepEqual([0, 1, 2].map(hit), [1, 2, 3]); const [g, c] = ready(); c.age = 0; assert.match(g.learn(0, 'blast'), /mound/); c.age = 1; assert.equal(g.learn(0, 'blast'), '');
});

const crowd = (o = {}) => new Game({ kinds: ['black', 'red', 'fire', 'termite'], ...o });

test('with three or four colonies every map is a square that is equally fair from each corner', () => {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const map of Object.keys(MAPS)) for (const seed of [1, 2, 3]) {
    const g = crowd({ map, seed }), W = WORLD.w, note = `${map} ${seed}`, turns = p => [p, { x: W - p.y, y: p.x }, { x: W - p.x, y: W - p.y }, { x: p.y, y: W - p.x }]; assert.equal(WORLD.h, W); assert.equal(g.stuck || 0, 0, note);
    assert.equal(new Set(g.colonies.map(c => `${c.x < W / 2},${c.y < W / 2}`)).size, 4, `${note}: a nest in every corner`);
    for (const a of g.rocks) { assert.ok(turns(a).every(q => g.rocks.some(k => d(k, q) < 2)), `${note}: a block without its twins`); assert.ok(g.colonies.every(c => d(a, c) > a.r + 60), note); for (const b of g.rocks) if (a !== b) assert.ok(d(a, b) > a.r + b.r + 45, `${note}: blocks too close ${a.x},${a.y}`); }
    for (const f of g.foods) { assert.ok(turns(f).every(q => g.foods.some(k => k.kind === f.kind && d(k, q) < 2)), `${note}: food without its twins`); assert.ok(g.rocks.every(k => d(k, f) > k.r + f.r), `${note}: food under a block`); assert.notEqual(g.land(f), 2, `${note}: food in a stream`); }
    for (const a of g.ants.filter(a => a.lair)) assert.ok(g.colonies.every(c => d(c, a.lair) > 400), `${note}: ${a.type} near a nest`);
    if (seed === 1) for (let x = 10; x < W; x += 40) for (let y = 10; y < W; y += 40) { const k = g.land({ x, y }); assert.ok(turns({ x, y }).every(q => g.land(q) === k), `${note}: ground differs at ${x},${y}`); }
  }
  const three = new Game({ kinds: ['black', 'red', 'fire'] }); assert.equal(three.colonies.length, 3); assert.equal(WORLD.w, WORLD.h);
});

const slay = (g, id, team) => { const c = g.colonies[id]; c.fled = true; g.hurt(c, 1e6, { team, type: 'soldier', x: c.x, y: c.y }); g.step(STEP); };

test('a fallen rival leaves food and the match goes on, until one colony is left or the player falls', () => {
  const g = crowd(); run(g, 5); const food = g.foods.length; slay(g, 2, 3);
  assert.equal(g.winner, null); assert.ok(g.colonies[2].dead); assert.ok(!g.ants.some(a => a.team === 2)); assert.ok(g.foods.length > food, 'its stores are left behind');
  run(g, 20); assert.ok(!g.ants.some(a => a.team === 2), 'nothing hatches there again'); slay(g, 1, 0); assert.equal(g.winner, null); slay(g, 3, 0); assert.equal(g.winner, 0);
  const h = crowd(); run(h, 5); slay(h, 0, 2); assert.equal(h.winner, 2, 'whoever takes your nest wins');
});

test('three rivals march on each other as well as on the player', () => {
  const g = crowd({ seed: 1 }), ais = [1, 2, 3].map(i => new RivalAI(g, i, 'normal')), on = new Set();
  for (let i = 0; i < 480 / STEP && g.winner === null; i++) { for (const a of ais) a.step(STEP); g.step(STEP); for (const e of g.events) if (e.kind === 'march') { assert.notEqual(e.team, e.on); on.add(e.on === 0 ? 'you' : 'each other'); } g.events.length = 0; }
  assert.equal(on.size, 2);
});

test('a match with four colonies survives a save, also after one fell', () => {
  const g = crowd({ seed: 3, map: 'lava' }); run(g, 60, ...[0, 1, 2, 3].map(i => new RivalAI(g, i))); slay(g, 3, 1); const h = Game.load(JSON.parse(JSON.stringify(g.save())));
  assert.equal(h.colonies.length, 4); assert.ok(h.colonies[3].dead); assert.equal(h.size, 'four'); assert.deepEqual(h.colonies.map(c => [c.x, c.y, c.seat]), g.colonies.map(c => [c.x, c.y, c.seat])); assert.equal(h.ants.length, g.ants.length); run(h, 30, new RivalAI(h, 1)); assert.ok(h.time > g.time + 29);
});

test('a match saved when wild creatures were side 2 still has them wild', () => {
  const g = new Game({ map: 'patch' }), s = JSON.parse(JSON.stringify(g.save())); delete s.wild; for (const k of [...s.ants, ...s.rocks]) if (k.team === WILD) k.team = 2; for (const c of s.colonies) delete c.seat;
  const h = Game.load(s), n = q => q.ants.filter(a => a.team === WILD).length; assert.ok(n(g) > 0); assert.equal(n(h), n(g)); run(h, 20, new RivalAI(h, 0), new RivalAI(h, 1)); assert.ok(h.time > 19);
});

test('everyone gets the same daily challenge, and it changes every day', () => {
  assert.equal(dayOf(new Date(2026, 11, 30, 0, 1)), 1); assert.equal(dayOf(new Date(2026, 11, 30, 23, 59)), 1); assert.equal(dayOf(new Date(2027, 0, 1)), 3);
  assert.equal(dayOf(new Date(2027, 6, 1, 0, 30)) - dayOf(new Date(2027, 5, 30, 23, 30)), 1);
  for (let n = 1; n < 400; n++) {
    const a = challenge(n), b = challenge(n + 1); assert.deepEqual(a, challenge(n));
    assert.notEqual(a.map, b.map); assert.notEqual(a.twist, b.twist); assert.notEqual(a.own, a.foe); assert.ok(MAPS[a.map] && TWISTS[a.twist] && a.par);
  }
});

test('the rule of the day holds for both colonies', () => {
  const play = twist => { const C = { ...challenge(1), twist, own: 'black', foe: 'red' }; return open(new Game(setup(C)), C); };
  const places = g => JSON.stringify([g.rocks, g.foods, g.ants.map(a => [a.x, a.y])]); assert.equal(places(play('feet')), places(play('feet')));
  for (const k of Object.keys(TWISTS)) { const [a, b] = play(k).colonies; assert.deepEqual([a.traits, a.food, a.leaves], [b.traits, b.food, b.leaves]); }
  const g = play('brood'); assert.equal(g.count(0), 15); assert.equal(g.count(1), 15);
});

test('daily results: days in a row, the best try and the link to share', () => {
  const won = { day: true }; assert.equal(streak({ 3: won, 4: won, 5: won }, 5), 3); assert.equal(streak({ 3: won, 4: won }, 5), 2); assert.equal(streak({ 3: won, 5: {} }, 5), 0);
  const w = t => ({ won: true, time: t }), l = t => ({ won: false, time: t }); assert.ok(better(w(900), l(1000)) && better(w(500), w(600)) && better(l(600), l(500)) && !better(l(900), w(1000)) && better(l(1), undefined));
  const text = message(challenge(2), { won: true, time: 754.6, stars: [true, true, false], try: 2 }); assert.match(text, /12:34 on try 2/);
  assert.deepEqual(asked(new URL(text.match(/https:\S+/)[0]).search, 2), { n: 2, t: 754 });
  assert.equal(asked('?x=1', 5), null); assert.deepEqual(asked('?daily', 5), { n: 5, t: 0 }); assert.deepEqual(asked('?daily=99&t=<b>', 5), { n: 5, t: 0 }); assert.equal(asked('?daily=6', 5).n, 6);
});

test('anonymous counts name the match, and a saved match does not repeat its marks', () => {
  assert.deepEqual([{ garden: 0, level: 'first' }, { level: 'easy' }, { daily: 4, level: 'easy' }].map(place), ['garden-1', 'battle-easy', 'daily']);
  assert.deepEqual([0, 59, 60, 299, 300, 5000].map(marksAt), [0, 0, 1, 2, 3, 5]);
});

test('each garden earns one thing, and gardens won earlier count', () => {
  assert.equal(REWARDS.length, GARDENS.length); assert.equal(new Set(REWARDS.map(r => r.key)).size, REWARDS.length);
  const at = n => ({ stars: Array.from({ length: n }, () => [true, false, false]) }), all = n => ['look', 'rule', 'bug'].flatMap(k => earned(at(n), k)); assert.deepEqual(all(0), []); assert.equal(all(8).length, 8);
  const full = { stars: Array.from({ length: 8 }, () => [true, true, true]) }; assert.deepEqual(earned(full, 'bug'), ['scorpion', 'croaker', 'drake', 'blinker']); for (const k of Object.values(TAMED)) assert.ok(UNITS[k].prize);
  assert.deepEqual(earned(at(5), 'bug'), ['scorpion']); assert.deepEqual(earned(at(4), 'bug'), []);
  for (const r of REWARDS) if (r.kind === 'rule') assert.ok(RULES[r.key]); else if (r.kind === 'bug') assert.ok(UNITS[r.key].prize);
});

test('only a player who won the scorpion can hatch it, and its sting poisons', () => {
  const g = new Game(); for (const c of g.colonies) { c.food = 999; c.age = 2; }
  assert.match(g.hatch(0, 'scorpion'), /campaign/); g.prizes = ['scorpion']; assert.equal(g.hatch(0, 'scorpion'), ''); assert.match(g.hatch(1, 'scorpion'), /campaign/);
  const s = g.spawn('scorpion', 0, 800, 900), foe = g.spawn('major', 1, 830, 900); run(g, 3); assert.ok(foe.sick > g.time); assert.equal(foe.sickBy, 0); assert.ok(s.hp > 0);
});

test('harder rules: a head start for rivals, more night and more trouble, kept in a saved match', () => {
  const g = new Game({ foeTraits: foeTraits(['head']) }); assert.equal(g.count(1), 15); assert.equal(g.count(0), 6); assert.equal(g.colonies[1].food - g.colonies[0].food, 320);
  const dark = q => { let n = 0; for (q.time = 0; q.time < 1500; q.time++) n += q.night() > 0.5; return n / 1500; }; assert.ok(dark(new Game({ rules: ['nights'] })) > 0.5); assert.ok(dark(new Game()) < 0.35);
  assert.ok(new Game({ rules: ['wild'] }).troubleAt < new Game().troubleAt); assert.deepEqual(Game.load(JSON.parse(JSON.stringify(new Game({ rules: ['wild'] }).save()))).rules, ['wild']);
  const old = JSON.parse(JSON.stringify(new Game().save())); delete old.rules; assert.deepEqual(Game.load(old).rules, []);
});

test('the game knows what is hurting your ants, and forgets it once it stops', () => {
  const g = new Game({ map: 'lava' }), v = g.vents[0]; g.time = 100; while (g.fumes(v) !== 2) g.time += 0.5; g.time += 1;
  const mine = g.spawn('soldier', 0, v.x, v.y), theirs = g.spawn('soldier', 1, v.x + 20, v.y); for (const a of [mine, theirs]) a.order = { kind: 'hold', x: a.x, y: a.y }; g.step(STEP);
  const h = g.harms.find(q => q.k === 'gas'); assert.equal(h.from, v); assert.deepEqual([...h.hit.keys()], [mine.id]); assert.ok(stung(g).has(mine.id));
  assert.ok(!g.harms.some(q => q.k === 'poison')); mine.x = mine.ox = g.colonies[0].x; mine.y = mine.oy = g.colonies[0].y + 60; g.step(STEP); assert.ok(g.harms.some(q => q.k === 'poison'));
  assert.equal(JSON.parse(JSON.stringify(g.save())).harms, undefined); run(g, 6); assert.equal(g.harms.filter(q => q.hit.has(mine.id)).length, 0);
});

test('a wild creature is named and marked, but a rival ant is not', () => {
  const g = new Game(), a = g.spawn('major', 0, 700, 400), b = g.ants.find(q => q.type === 'beetle'), foe = g.spawn('soldier', 1, 700, 420);
  g.hurt(a, 5, foe); assert.equal(g.harms.length, 0); g.hurt(a, 5, b); g.hurt(foe, 5, b); assert.equal(g.harms.length, 1); assert.equal(g.harms[0].from, b); assert.equal(g.harms[0].k, 'beetle');
});

test('everything that hurts ants on the wildest maps has a name', () => {
  for (const map of ['lava', 'moon', 'pond']) {
    const g = new Game({ map }), ais = [new RivalAI(g, 0), new RivalAI(g, 1)], met = new Set();
    for (let i = 0; i < 360 / STEP && g.winner === null; i++) { for (const a of ais) a.step(STEP); g.step(STEP); g.events.length = 0; for (const h of g.harms) met.add(h.k); }
    assert.ok(met.size > 1, map); for (const k of met) assert.ok(HARMS[k] || UNITS[k]?.name, `${map}: ${k}`);
  }
});

test('a tamed dragonfly burns a crowd but not its own side, and foot soldiers cannot reach it', () => {
  const g = new Game(), d = g.spawn('drake', 0, 700, 900), pal = g.spawn('soldier', 0, 760, 900), foes = [0, 1, 2, 3].map(i => g.spawn('soldier', 1, 790, 880 + i * 14)); pal.order = { kind: 'hold', x: 760, y: 900 }; pal.maxHp = pal.hp = 9000;
  const was = foes.map(f => f.hp); for (let i = 0; i < 4 / STEP; i++) { g.step(STEP); g.events.length = 0; }
  assert.ok(foes.filter((f, i) => f.hp < was[i]).length >= 3); assert.equal(d.hp, d.maxHp); const s = g.spawn('spitter', 1, d.x + 90, d.y); run(g, 5); assert.ok(d.hp < d.maxHp || s.hp <= 0);
});

test('a tamed frog swallows an enemy, then rests, and an alien bug blinks to the spitters', () => {
  const g = new Game(), f = g.spawn('croaker', 0, 700, 900), a = g.spawn('soldier', 1, 780, 900), b = g.spawn('soldier', 1, 790, 910); for (const q of [a, b]) q.order = { kind: 'hold', x: q.x, y: q.y }; run(g, 2.2); assert.equal([a, b].filter(q => q.hp <= 0).length, 1); assert.ok(f.ready > g.time);
  const h = new Game(), x = h.spawn('blinker', 0, 700, 900); h.spawn('soldier', 1, 780, 900); const s = h.spawn('spitter', 1, 880, 900); run(h, 1.2); assert.ok(Math.hypot(x.x - s.x, x.y - s.y) < 60);
});

test('tamed creatures survive a saved match in the middle of what they are doing', () => {
  const g = new Game(); g.spawn('drake', 0, 700, 900); g.spawn('croaker', 0, 700, 940); g.spawn('blinker', 0, 700, 860); for (let i = 0; i < 6; i++) g.spawn('soldier', 1, 800, 860 + i * 14); g.colonies[1].hp = 300; g.spawn('drake', 0, g.colonies[1].x - 90, g.colonies[1].y); g.spawn('croaker', 0, g.colonies[1].x - 90, g.colonies[1].y + 30);
  let h = g; for (let i = 0; i < 12; i++) { run(h, 0.9); h = Game.load(JSON.parse(JSON.stringify(h.save()))); } assert.ok(h.colonies[1].hp < 300 || h.colonies[1].out);
});
