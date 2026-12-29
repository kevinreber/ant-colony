// The rival colony. It plays by the player's rules through the same orders;
// only LEVELS.gather in config.js bends them, and the menu says so.
import { WORLD, UNITS, CHAMBERS, LEVELS } from './config.js';

export const FLANK = { x: 660, y: 420 };

export class RivalAI {
  constructor(game, team, level = 'normal') {
    Object.assign(this, { game, team, level: LEVELS[level], t: 0.5, wave: [], waveSize: LEVELS[level].wave, sent: 0, lane: team });
  }
  step(dt) { if ((this.t -= dt) <= 0) { this.t = this.level.think; this.grow(); this.fight(); this.queen(); } }
  save() { const { t, wave, waveSize, sent, lane } = this; return { t, wave, waveSize, sent, lane }; }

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
    if (next) {
      if (!(next === 'age' ? g.advance(me) : g.dig(me, next))) return;
      if (!this.threat() && workers >= 6) return; // save up for it
    }
    const want = Math.min(this.level.workers, 10 + g.time / 14);
    for (let i = 0; i < 3 && c.queue.length < 3; i++) {
      const queued = c.queue.filter(q => q.type === 'worker').length;
      const type = workers + queued < want && !(this.threat() && c.chambers.den) ? 'worker' : c.age === 2 && majors * 5 < soldiers ? 'major' : c.chambers.acid && spitters * 2 < soldiers ? 'spitter' : 'soldier';
      if (g.hatch(me, type)) break;
    }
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
  threat() {
    const g = this.game, c = g.colonies[this.team]; let best = null, bd = 380;
    for (const a of g.ants) if (a.team === 1 - this.team && a.type !== 'worker') { const d = Math.hypot(a.x - c.x, a.y - c.y); if (d < bd) { bd = d; best = a; } }
    return best;
  }
  fight() {
    const g = this.game, me = this.team, c = g.colonies[me], foe = g.colonies[1 - me];
    const army = g.ants.filter(a => a.team === me && UNITS[a.type].aggro);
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
      if (idle.length) g.command(me, idle, { nest: foe.id });
      return;
    }
    if (!t && g.time > this.level.firstWave && home.length >= this.waveSize) {
      // Go around the spider, by one side and then the other.
      this.lane = 1 - this.lane;
      const via = this.lane ? FLANK : { x: WORLD.w - FLANK.x, y: WORLD.h - FLANK.y };
      this.wave = home.slice(0, this.waveSize).map(a => a.id); this.sent = this.wave.length; this.waveSize = Math.min(34, this.waveSize + this.level.grow);
      g.command(me, this.wave, { x: foe.x + (me ? 90 : -90), y: foe.y + (me ? -90 : 90), path: [via] });
      g.emit('march', c, { team: me });
    }
  }
}
