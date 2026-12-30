// The rival colony. It plays by the player's rules through the same orders;
// only LEVELS.gather in config.js bends them, and the menu says so.
import { FLANK, WORLD, MOVES, FOODS, UNITS, CHAMBERS, LEVELS, RESEARCH, BUILDS, HOUSE, KINDS } from './config.js';
import { hand } from './sim.js';


const fighterCount = (g, team) => g.ants.filter(a => a.team === team && UNITS[a.type].aggro).length;

export class RivalAI {
  constructor(game, team, level = 'normal') {
    Object.assign(this, { game, team, level: LEVELS[level], t: 0.5, wave: [], waveSize: Math.round(LEVELS[level].wave * (KINDS[game.colonies[team].kind].wave || 1)), sent: 0, lane: team, waves: 0 });
  }
  step(dt) { if ((this.t -= dt) <= 0) { this.t = this.level.think; if (this.game.colonies[this.team].out) this.exile(); else { this.grow(); this.study(); } this.fight(); this.queen(); this.tricks(); this.dodge(); this.snack(); } }
  save() { const { t, wave, waveSize, sent, lane, waves, prize, squad, postAt, refuge } = this; return { t, wave, waveSize, sent, lane, waves, prize, squad, postAt, refuge }; }

  // The next chamber worth digging, or null.
  plan(workers, fighters) {
    const g = this.game, c = g.colonies[this.team], ch = c.chambers, open = k => ch[k] < CHAMBERS[k].cost.length && CHAMBERS[k].age[ch[k]] <= c.age;
    if (!ch.den) return workers >= 8 ? 'den' : null;
    if (g.pop(this.team) >= g.cap(this.team) - 4 && open('larder')) return 'larder';
    if (ch.nursery < 1 && workers >= 11) return 'nursery';
    if (c.age < 1 && workers >= 13 && fighters >= 4) return 'age';
    if (!ch.acid && open('acid') && fighters >= 5) return 'acid';
    if (g.time > 240 && ch.den < 2 && open('den')) return 'den';
    if (g.time > 280 && ch.nursery < 2 && open('nursery')) return 'nursery';
    if (g.time > 330 && c.age === 1 && workers >= 16 && fighters >= 8) return 'age';
    if (g.time > 340 && ch.gate < 1 && open('gate')) return 'gate';
    if (g.time > 400) for (const k of ['den', 'nursery', 'acid', 'larder', 'gate']) if (open(k)) return k;
    return null;
  }
  grow() {
    const g = this.game, me = this.team, c = g.colonies[me], workers = g.count(me, 'worker'), soldiers = g.count(me, 'soldier'), spitters = g.count(me, 'spitter'), majors = g.count(me, 'major');
    const next = c.dig ? null : this.plan(workers, soldiers + spitters + majors);
    const age = next === 'age', dear = next && !age && g.price(CHAMBERS[next], c.chambers[next]).leaves > c.leaves;
    c.lean = workers < 9 || (c.leaves > 220 && !dear) ? 'food' : dear || (g.time > 260 && c.leaves < 60) ? 'leaves' : 'even';
    if (next && !dear) {
      if (!(age ? g.advance(me) : g.dig(me, next))) return;
      if (!this.threat() && workers >= 6) return; // save up for it
    }
    const want = Math.min(this.level.workers, 10 + g.time / 14);
    // Recruit another bug now and then, saving a little for it.
    const pal = c.age > 0 && fighterCount(g, me) >= 4 && !this.threat() && Object.entries(this.level.allies || {}).find(([k, most]) => UNITS[k].needsAge <= c.age && (!UNITS[k].needs || c.chambers[UNITS[k].needs]) && g.count(me, k) + c.queue.filter(q => q.type === k).length < most);
    if (pal && g.pop(me) < g.cap(me)) { const cost = g.cost(me, pal[0]); if (c.food >= cost) g.hatch(me, pal[0]); else if (c.food > cost * 0.45 && c.queue.length) return; }
    const bombed = g.ants.some(a => a.team === 1 - me && a.type === 'bomber' && g.canSee(me, a.x, a.y)); // only spitters reach those
    for (let i = 0; i < 3 && c.queue.length < 3; i++) {
      const queued = c.queue.filter(q => q.type === 'worker').length;
      const type = workers + queued < want && !(this.threat() && c.chambers.den) ? 'worker' : c.age === 2 && majors * 5 < soldiers ? 'major' : c.chambers.acid && spitters * (bombed ? 1 : 2) < soldiers ? 'spitter' : 'soldier';
      if (g.hatch(me, type)) break;
    }
  }
  // Research and towers, paid for out of food to spare.
  study() {
    const g = this.game, me = this.team, c = g.colonies[me], r = c.research, spare = g.time > 420 ? 40 : 110;
    if (!c.chambers.den || g.time < 170 || this.threat()) return;
    const wants = c.age > 0 && g.time > 270 + 240 * g.builds.filter(b => b.team === me && b.kind === 'nest').length && g.bases(me).length <= (this.level.nests || 0), keep = wants ? 60 : 0; // leaves set aside for a new nest
    const known = Object.values(r).reduce((a, b) => a + b, 0);
    if (!c.study && known < this.level.study) for (const k of ['attack', 'forage', 'armor', 'legs', g.rocks[0]?.seed < 0.5 ? 'venom' : 'thorns', ...(this.level.allies?.popper ? ['blast'] : []), 'wings', 'cloak'].sort((a, b) => r[a] - r[b])) {
      const d = RESEARCH[k]; if (r[k] < d.cost.length && d.age[r[k]] <= c.age) { const p = g.price(d, r[k]); if (c.food >= p.food + spare && c.leaves >= p.leaves + keep) g.learn(me, k); break; }
    }
    const mine = g.builds.filter(b => b.team === me), towers = mine.filter(b => b.kind === 'tower').length, hands = g.ants.filter(a => a.team === me && a.type === 'worker' && a.order.kind === 'gather' && !a.carry).slice(0, 3).map(a => a.id);
    if (hands.length < 3) return;
    if (c.age > 0 && towers < this.level.towers && !g.lack(me, g.price(BUILDS.tower)) && c.leaves >= 80 + keep) {
      // Fan the towers out on the side that faces the other colony.
      const an = Math.atan2(WORLD.h / 2 - c.y, WORLD.w / 2 - c.x) + [0.35, -0.45, 0.95, -1.05][towers % 4], at = d => ({ x: c.x + Math.cos(an) * d, y: c.y + Math.sin(an) * d });
      for (const d of [200, 230, 170, 260]) if (!g.build(me, 'tower', [at(d)], hands)) return;
    }
    // Booby traps go further out, across the way an army would come.
    if (g.time > 150 && mine.filter(b => BUILDS[b.kind]?.trap).length < (this.level.traps || 0) && c.leaves >= 45 + keep + (c.age && towers < this.level.towers ? 80 : 0)) {
      const kind = ['thorns', 'sap', 'twig', 'puffball'][Math.floor(g.rand() * (c.age ? 4 : 2))], an = Math.atan2(WORLD.h / 2 - c.y, WORLD.w / 2 - c.x) + (g.rand() - 0.5) * 1.5, d = 250 + g.rand() * 190;
      if (!g.build(me, kind, [{ x: c.x + Math.cos(an) * d, y: c.y + Math.sin(an) * d }], hands)) return;
    }
    // A fish on our side of the map is a nuisance and a meal, so set a basket for it.
    if ((this.level.traps || 0) > 1 && g.time > 210 && !g.lack(me, g.price(BUILDS.net)) && c.leaves >= 45 + keep && !mine.some(b => b.kind === 'net')) {
      const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), k = g.beasts().filter(k => k.kind !== 'flytrap' && far(k, c) < far(k, g.colonies[1 - me]) + 60 && g.knows(me, k.x, k.y)).sort((a, b) => far(a, c) - far(b, c))[0], p = k && g.netSpot(me, k);
      if (p && !g.build(me, 'net', [p], hands)) return;
    }
    const nests = mine.filter(b => b.kind === 'nest').length, site = c.age > 0 && g.time > 300 + 240 * nests && nests < (this.level.nests || 0) && !g.lack(me, g.price(BUILDS.nest)) && this.settle();
    if (site && !g.build(me, 'nest', [site], hands)) return;
    const hurt = mine.find(b => b.done < 1 ? !b.house : b.hp < b.maxHp * 0.7); if (hurt && !g.ants.some(a => a.team === me && a.order.kind === 'build')) g.command(me, hands, { buildId: hurt.id });
  }
  // The best place for a new nest: beside plenty of food, away from home, on our side of the map.
  settle() {
    const g = this.game, me = this.team, c = g.colonies[me], foe = g.colonies[1 - me], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); let best = null, bs = 250;
    for (const f of g.foods) {
      const d = far(f, c); if (f.line !== undefined || FOODS[f.kind].rich || d < HOUSE.fromNest || d > 1000 || far(f, foe) < d + 80 || !g.knows(me, f.x, f.y) || g.guarded(f)) continue;
      let s = -d * 0.4; for (const q of g.foods) if (far(q, f) < 330 && far(q, c) > 330 && !g.guarded(q)) s += q.amount;
      if (s <= bs) continue;
      for (let i = 0; i < 8; i++) { const an = Math.atan2(c.y - f.y, c.x - f.x) + [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 3.1][i], p = { x: f.x + Math.cos(an) * (f.r + 62), y: f.y + Math.sin(an) * (f.r + 62) }; if (!g.canBuild(me, 'nest', p.x, p.y)) { best = p; bs = s; break; } }
    }
    return best;
  }
  // Step out from under a shadow. Slower rivals think less often, so they are caught more.
  dodge() {
    const g = this.game; if (this.level.study < 4 || (!g.trouble && !g.marks.length && !g.puddles.length)) return;
    for (const a of g.ants) if (a.team === this.team && UNITS[a.type].aggro && !a.target && a.order.kind !== 'settle') { const out = g.peril(a); if (out) g.command(this.team, [a.id], out); }
  }
  // Send a few workers after a treat, once for each.
  snack() {
    const g = this.game, f = g.foods.find(q => FOODS[q.kind].rich && q.born !== this.ate && g.knows(this.team, q.x, q.y) && !g.guarded(q)); if (!f || g.time - f.born > 60) return; this.ate = f.born;
    const w = g.ants.filter(a => a.team === this.team && a.type === 'worker' && a.order.kind === 'gather' && !a.carry).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y)).slice(0, this.level.study >= 4 ? 5 : 2);
    if (w.length) g.command(this.team, w.map(a => a.id), { x: f.x, y: f.y, foodId: f.id });
  }
  // Special moves in the thick of a fight.
  tricks() {
    if (this.level.study < 4) return; const g = this.game, me = this.team, on = g.ants.filter(a => a.team === me && a.ready <= g.time && (a.target || a.block || a.order.kind === 'attack'));
    const of = t => on.filter(a => a.type === t).map(a => a.id);
    // A butterfly puts the thickest crowd nearby to sleep.
    for (const a of g.ants) if (a.team === me && a.type === 'flutter' && !(a.ready > g.time) && a.order.kind !== 'powder') {
      const near = g.ants.filter(b => b.team === 1 - me && !hand(b.type) && g.canSee(me, b.x, b.y) && !g.unseen(b, me) && Math.hypot(a.x - b.x, a.y - b.y) < 420); let best = null, bn = 3;
      for (const b of near) { const n = near.filter(q => Math.hypot(q.x - b.x, q.y - b.y) < MOVES.powder.r).length; if (n > bn) { bn = n; best = b; } }
      if (best) g.powder(me, [a.id], best);
    }
    if (g.colonies[me].research.wings) { const stuck = on.filter(a => a.type === 'soldier' && a.block).map(a => a.id); if (stuck.length) g.move(me, 'fly', stuck); }
    if (g.colonies[me].research.cloak) { const foe = g.colonies[1 - me], near = this.wave.filter(i => { const a = g.byId.get(i); return a && Math.hypot(a.x - foe.x, a.y - foe.y) < 520; }); if (near.length > 4 && near.length > this.wave.length / 2) g.move(me, 'hide', near); }
    if (of('spitter').length) g.move(me, 'burst', of('spitter')); if (of('major').length) g.move(me, 'slam', of('major'));
  }
  // Powers, used when they would matter.
  queen() {
    const g = this.game, me = this.team, c = g.colonies[me], t = this.threat(), can = this.level.powers;
    const busy = g.ants.filter(a => a.team === me && UNITS[a.type].aggro && a.target).length;
    if (busy >= 5 && can.includes('frenzy')) g.power(me, 'frenzy');
    if (g.time - c.alertT < 2 && (t || g.ants.some(a => a.prey === me))) g.power(me, 'alarm');
    if (can.includes('brood') && c.queue.length >= 3 && (t || g.time > 300)) g.power(me, 'brood');
    if (can.includes('rain') && c.age === 2 && c.ready.rain <= g.time) {
      for (const a of g.ants) if (a.team === 1 - me && a.type !== 'worker' && g.canSee(me, a.x, a.y) && g.ants.filter(b => b.team === a.team && Math.hypot(a.x - b.x, a.y - b.y) < 90).length >= 5) { g.power(me, 'rain', { x: a.x, y: a.y }); break; }
    }
  }
  // Without a nest: get the queen away from the enemy and dig a new one.
  exile() {
    const g = this.game, me = this.team, q = g.queen(me), foe = g.colonies[1 - me]; if (!q || q.order.kind === 'settle') return;
    const near = p => Math.min(...g.ants.filter(a => a.team === 1 - me && UNITS[a.type].aggro).map(a => Math.hypot(a.x - p.x, a.y - p.y)), 900), own = g.bases(me);
    const guard = g.ants.filter(a => a.team === me && UNITS[a.type].aggro && a !== q && !a.target && Math.hypot(a.x - q.x, a.y - q.y) > 140).map(a => a.id); this.wave = []; if (guard.length) g.command(me, guard, { x: q.x, y: q.y });
    if (this.refuge && Math.hypot(q.x - this.refuge.x, q.y - this.refuge.y) < 40) { if (!g.canSettle(me, q)) { g.command(me, [q.id], { settle: true }); return; } this.refuge = null; }
    if (this.refuge && q.order.kind === 'move') return;
    let best = own[0], bs = -1e9;
    if (!best) for (let i = 0; i < 90; i++) { const p = { x: 120 + i % 10 * 240, y: 130 + Math.floor(i / 10) * 167 }, d = Math.hypot(p.x - q.x, p.y - q.y), s = Math.min(600, near(p)) - d * 0.7 + Math.min(700, Math.hypot(p.x - foe.x, p.y - foe.y)) * 0.3; if (s > bs && !g.canSettle(me, p)) { bs = s; best = p; } }
    if (best) { this.refuge = { x: best.x, y: best.y }; g.command(me, [q.id], this.refuge); }
  }
  threat() {
    const g = this.game, homes = g.bases(this.team); let best = null, bd = 380;
    for (const a of g.ants) if (a.team === 1 - this.team && UNITS[a.type].aggro && !g.hidden(a)) for (const c of homes) { const d = Math.hypot(a.x - c.x, a.y - c.y); if (d < bd) { bd = d; best = a; } }
    return best;
  }
  fight() {
    const g = this.game, me = this.team, c = g.colonies[me], foe = g.colonies[1 - me];
    const army = g.ants.filter(a => a.team === me && UNITS[a.type].aggro && a.type !== 'queen'); if (c.out) return;
    const away = new Set(this.wave), home = army.filter(a => !away.has(a.id)), t = this.threat();
    if (t) {
      const free = home.filter(a => !a.target).map(a => a.id);
      if (free.length) g.command(me, free, { x: t.x, y: t.y });
      if (g.time - c.hurtT < 2 && home.length < 4) g.command(me, g.ants.filter(a => a.team === me && a.type === 'worker' && a.order.kind === 'gather').slice(0, 12).map(a => a.id), { targetId: t.id });
    }
    if (this.wave.length) {
      this.wave = this.wave.filter(id => g.byId.has(id));
      if (this.wave.length < this.sent * 0.3 && foe.hp > foe.maxHp * 0.25) { g.command(me, this.wave, { retreat: true }); this.wave = []; return; }
      const idle = this.wave.filter(id => g.byId.get(id).order.kind === 'guard' && !g.byId.get(id).target);
      const prize = g.byId.get(this.prize); if (idle.length) g.command(me, idle, prize ? { targetId: prize.id } : { nest: foe.id });
      return;
    }
    // Send a few fighters to an outpost it doesn't hold.
    this.squad = (this.squad || []).filter(id => g.byId.has(id));
    if (this.level.wave > 2 && g.time > (this.postAt || 190) && !t) {
      const post = g.posts.filter(p => p.owner !== me).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0], spare = home.filter(a => !a.target);
      this.postAt = g.time + 45; if (post && spare.length >= 6) { this.squad = spare.slice(0, 4).map(a => a.id); g.command(me, this.squad, { x: post.x, y: post.y + 45 }); }
    }
    // Fighters left at an outpost it holds dig in and wait for visitors.
    if (this.level.study >= 4 && !t) { const own = g.posts.filter(p => p.owner === me), wait = this.squad.filter(id => { const a = g.byId.get(id); return a.order.kind === 'guard' && !a.target && own.some(p => Math.hypot(p.x - a.x, p.y - a.y) < 90); }); if (wait.length) g.command(me, wait, { dig: 'in' }); }
    if (!t && g.time > this.level.firstWave && home.length >= this.waveSize) {
      // Go around the spider, by one side and then the other.
      this.lane = 1 - this.lane;
      const via = this.lane ? FLANK : { x: WORLD.w - FLANK.x, y: WORLD.h - FLANK.y };
      this.wave = home.slice(0, this.waveSize).map(a => a.id); this.sent = this.wave.length; this.waveSize = Math.min(34, this.waveSize + Math.round(this.level.grow * (KINDS[c.kind].wave || 1)));
      // Now and then go for a new nest it has found, or for a chamber, instead of the home nest.
      const out = g.builds.find(b => b.team !== me && b.kind === 'nest' && g.knows(me, b.x, b.y)), soft = g.builds.filter(b => b.team !== me && b.house && g.knows(me, b.x, b.y)), raid = this.waves++;
      const to = this.level.study < 4 ? null : out && raid % 2 ? out : raid % 3 === 1 ? soft[raid % soft.length] : null; this.prize = to?.id;
      if (to && to === out) g.command(me, this.wave, { x: to.x + (me ? 80 : -80), y: to.y + (me ? -60 : 60) });
      else g.command(me, this.wave, { x: foe.x + (me ? 90 : -90), y: foe.y + (me ? -90 : 90), path: [via] });
      g.emit('march', c, { team: me });
    }
  }
}
