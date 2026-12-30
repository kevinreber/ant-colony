// Walks a new player through the first garden, one small step at a time.
// Each step points at the thing to use and ends when the player has really done it.
import { PLAYER, RIVAL } from './config.js';
import { hand } from './sim.js';

const fighters = g => g.ants.filter(a => a.team === PLAYER && !hand(a.type)).length;

export const LESSONS = [
  { say: () => 'Your workers find food by themselves. Hatch four more to bring it in faster.', at: '[data-hatch=worker]', done: g => g.colonies[PLAYER].stats.hatched + g.colonies[PLAYER].queue.length >= 4 },
  { say: t => (t ? 'Drag to look around, and pinch to zoom.' : 'Look around: push the pointer against an edge of the window, or slide two fingers on a trackpad.'), done: (g, s) => s.moved > 260 },
  { say: () => 'You will need fighters. Dig a soldier den. It costs 60 food.', at: '[data-dig=den]', done: g => g.colonies[PLAYER].chambers.den > 0 || g.colonies[PLAYER].dig?.key === 'den' },
  { say: () => 'The den takes a few seconds to dig. Then hatch five soldiers.', at: '[data-hatch=soldier]', done: g => fighters(g) >= 5 },
  { say: () => 'Select your army with this button.', at: '[data-sel=fighters]', done: (g, s) => s.army },
  { say: t => `${t ? 'Tap' : 'Click'} any open ground to march them there. They fight whatever they meet.`, done: (g, s) => s.orders > 0 },
  { say: () => 'Now grow your burrow into a mound. Every ant gets tougher, and new chambers open.', at: '#grow', done: g => g.colonies[PLAYER].age > 0 || g.colonies[PLAYER].dig?.key === 'age' },
  { say: () => 'Open Research and pick sharper bites. Research helps every ant, and it runs while you dig.', at: () => (document.getElementById('research').hidden ? '[data-tab=research]' : '[data-learn=attack]'), done: g => !!g.colonies[PLAYER].study || Object.values(g.colonies[PLAYER].research).some(Boolean) },
  { say: () => 'The red nest is in the far corner. Raise ten or more fighters, then march there. You can use the map.', at: '#mini', done: g => g.knows(PLAYER, g.colonies[RIVAL].x, g.colonies[RIVAL].y) },
  { say: t => `There it is. ${t ? 'Tap' : 'Click'} the nest itself to attack it, and use rally scent when the fight starts.`, at: '[data-power=frenzy]', done: g => g.colonies[RIVAL].hp < g.colonies[RIVAL].maxHp * 0.7 },
];

export class Coach {
  constructor(box) { this.box = box; this.step = -1; this.lit = null; box.querySelector('button').addEventListener('click', () => this.stop()); }
  start(step = 0) { this.step = step; this.seen = { moved: 0, army: false, orders: 0 }; }
  stop() { this.step = -1; this.box.hidden = true; this.light(null); }
  get on() { return this.step >= 0; }
  light(el) { if (el === this.lit) return; this.lit?.classList.remove('hint'); el?.classList.add('hint'); this.lit = el; }
  update(game, touch, phone = false, reach = q => document.querySelector(q)) {
    if (!this.on) return;
    while (LESSONS[this.step]?.done(game, this.seen)) { this.step++; this.seen.orders = 0; }
    const l = LESSONS[this.step]; if (!l) { this.stop(); return; }
    const el = l.at ? reach(typeof l.at === 'function' ? l.at() : l.at) : null, open = el?.dataset.sheet, text = l.say(touch) + (open ? ` Tap ${open === 'nest' ? 'Nest' : 'Powers'} below.` : ''), p = this.box.firstElementChild;
    this.light(el); if (p.textContent !== text) p.textContent = text;
    this.box.hidden = false;
    const w = this.box.offsetWidth, h = this.box.offsetHeight, r = el?.getBoundingClientRect(), mid = r ? r.left + r.width / 2 : innerWidth / 2;
    if (phone) { // just above the buttons and whatever is open, pointing down at the one to press
      const top = innerHeight - parseFloat(getComputedStyle(document.getElementById('squad')).height) - parseFloat(document.getElementById('app').style.getPropertyValue('--dock') || 0), low = r && r.top > innerHeight / 2 - 40, x = Math.max(8, Math.min(innerWidth - w - 8, (low ? mid : innerWidth / 2) - w / 2));
      this.box.classList.toggle('free', !low); this.box.style.left = `${x}px`; this.box.style.top = `${top - h - 22}px`; this.box.style.setProperty('--tip', `${mid - x}px`); return;
    }
    const nest = document.getElementById('nest').getBoundingClientRect().top, squad = document.getElementById('squad').offsetHeight + (document.getElementById('acts').offsetHeight || 0);
    const x = Math.max(8, Math.min(innerWidth - w - 8, mid - w / 2));
    this.box.classList.toggle('free', !r); this.box.style.left = `${x}px`; this.box.style.top = `${r ? Math.max(8, (r.top >= nest ? nest - squad - 14 : r.top) - h - 18) : innerWidth < 600 ? 56 : 118}px`; this.box.style.setProperty('--tip', `${mid - x}px`);
  }
}
