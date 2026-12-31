// Shows what is hurting the player's ants: a name on whatever does it, a red ring around its reach, and a flash of color on the ants themselves.
import { UNITS, BUILDS } from './config.js';

const TAU = Math.PI * 2, { max, min, sin, cos } = Math;
// What each harm is called, its color, and which picture it gets. Wild creatures use their own name and a pair of jaws.
export const HARMS = {
  gas: ['Poison gas', '#c6e84a', 'cloud'], poison: ['Poisoned', '#c6e84a', 'cloud'], spray: ['Bug spray', '#d6f55a', 'cloud'],
  acid: ['Acid', '#a5e01f', 'drop'], rain: ['Acid rain', '#a5e01f', 'drop'],
  lava: ['Lava', '#ff8a1f', 'flame'], burst: ['Lava burst', '#ff8a1f', 'flame'], coals: ['Hot coals', '#ff8a1f', 'flame'], web: ['Burning web', '#ff8a1f', 'flame'], embers: ['Embers', '#ff8a1f', 'flame'], dragon: ['Fire dragonfly', '#ff8a1f', 'flame'], leaper: ['Lava centipede', '#ff8a1f', 'jaws'], heat: ['Burning glass', '#ffd04a', 'flame'],
  zap: ['Sparking poles', '#6fd8ff', 'bolt'], robot: ['Robot laser', '#ff7a6a', 'bolt'], ufo: ['Flying saucer', '#8dffd6', 'bolt'],
  stomp: ['Footstep', '#e8c08a', 'burst'], snowball: ['Snowball', '#cfe8ff', 'burst'], bird: ['Bird', '#e8c08a', 'jaws'], meteor: ['Meteor', '#ffb05a', 'burst'], mower: ['Lawn mower', '#ffe27a', 'burst'], gnome: ['Garden gnome', '#ffb08a', 'burst'], boom: ['Exploding ant', '#ffc928', 'burst'],
  fish: ['Fish', '#8fd0ee', 'jaws'], hole: ['Fish', '#8fd0ee', 'jaws'], flytrap: ['Flytrap', '#ff8aa0', 'jaws'],
  thorns: [BUILDS.thorns.name, '#ffd9b8', 'burst'], twig: [BUILDS.twig.name, '#ffd9b8', 'burst'], shells: ['Thorny shells', '#ffd9b8', 'burst'],
};
const known = k => HARMS[k] || [UNITS[k]?.name || 'Danger', '#ff9a7a', 'jaws'];
export const harmName = k => UNITS[k]?.name || known(k)[0];
const FRESH = 0.35, HIT = 1.2; // seconds an ant keeps its color, and is counted, after it was last hurt

// Small pictures, about 14 wide, around 0, 0.
const ICON = {
  flame(g) { g.moveTo(0, -8); g.bezierCurveTo(1, -3, 6, -2, 6, 3); g.bezierCurveTo(6, 9, -6, 9, -6, 3); g.bezierCurveTo(-6, 0, -4, -1, -3.5, -3); g.bezierCurveTo(-2, -2, 0, -4, 0, -8); g.fill(); },
  cloud(g) { for (const [x, y, r] of [[-4, 2, 3.6], [0, -2.2, 4.6], [4.2, 1.6, 3.8], [0, 3, 3.6]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); },
  drop(g) { g.moveTo(0, -8); g.bezierCurveTo(2, -3, 5.5, 0, 5.5, 3); g.bezierCurveTo(5.5, 9, -5.5, 9, -5.5, 3); g.bezierCurveTo(-5.5, 0, -2, -3, 0, -8); g.fill(); },
  bolt(g) { g.moveTo(2, -8); g.lineTo(-5, 1.5); g.lineTo(-0.8, 1.5); g.lineTo(-2, 8); g.lineTo(5, -2); g.lineTo(0.8, -2); g.closePath(); g.fill(); },
  burst(g) { for (let i = 0; i < 16; i++) { const r = i % 2 ? 3.4 : 8, a = i / 16 * TAU; g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); g.fill(); },
  jaws(g) { for (const s of [-1, 1]) { g.moveTo(s * 1.5, 7); g.quadraticCurveTo(s * 10, 3, s * 5, -7); g.quadraticCurveTo(s * 5, -1, s * 1, 0); g.lineTo(s * 3.4, 2.6); g.closePath(); } g.fill(); },
};

// The color of each ant that is being hurt right now, by its id.
export function stung(G) {
  const out = new Map(); for (const h of G.harms) for (const [id, t] of h.hit) if (G.time - t < FRESH) out.set(id, known(h.k)[1]); return out;
}
// On the ground: a glow under each ant that is being hurt.
export function glows(g, G, hurt, k) {
  if (!hurt.size) return; const q = 0.5 + 0.18 * sin(G.time * 9);
  for (const a of G.ants) { const c = hurt.get(a.id); if (!c) continue; g.globalAlpha = q; g.fillStyle = c; g.beginPath(); g.ellipse(a.ox + (a.x - a.ox) * k, a.oy + (a.y - a.oy) * k, a.r * 1.9, a.r * 1.7, 0, 0, TAU); g.fill(); } g.globalAlpha = 1;
}
// Red always means the same thing: this is hurting your ants now. Around a creature it hugs the body, around a cloud or a fire it shows how far that reaches.
export function rings(g, G, z, k) {
  for (const h of G.harms) {
    const f = h.from, age = G.time - h.last; if (!f || f.hp <= 0 || age > 1) continue;
    const r = h.r || f.r * 1.9, x = f.ox === undefined ? f.x : f.ox + (f.x - f.ox) * k, y = f.oy === undefined ? f.y : f.oy + (f.y - f.oy) * k, p = r + 2.5 * sin(G.time * 7); g.globalAlpha = 1 - age;
    if (h.r) { g.fillStyle = 'rgba(255,40,20,.1)'; g.beginPath(); g.arc(x, y, p, 0, TAU); g.fill(); }
    for (const [w, c] of [[8, 'rgba(40,8,4,.55)'], [4, '#ff3a22']]) { g.strokeStyle = c; g.lineWidth = w / Math.sqrt(z); g.beginPath(); g.arc(x, y, p, 0, TAU); g.stroke(); }
  }
  g.globalAlpha = 1;
}

// Names, in window pixels so they stay readable at any zoom. Each sits above what does the harm, or above the ants when it has no place of its own.
export class Labels {
  constructor() { this.seen = new Map(); }
  draw(g, view, dt) {
    const G = view.game, { cam, w, h, d } = view, few = w < 600 || h < 480, size = few ? 12 : 13.5, most = few ? 3 : 5, list = [];
    for (const m of G.harms) {
      if (m.from?.hp <= 0) continue; let n = 0; for (const t of m.hit.values()) if (G.time - t < HIT) n++; let s = this.seen.get(m);
      const p = m.from || m, x = (p.x - cam.x) * cam.z + w / 2, y = (p.y - (m.from ? (m.r || top(p)) : 34) - cam.y) * cam.z + h / 2;
      if (x < -20 || x > w + 20 || y < -20 || y > h + 60) { this.seen.delete(m); continue; }
      if (!s) this.seen.set(m, s = { x, y, wx: cam.x, wy: cam.y, z: cam.z, up: 0, age: 0, n: 0 });
      // Follows smoothly, but sticks to the ground when the view itself moves.
      if (s.z !== cam.z) { s.x = x; s.y = y; } else { s.x -= (cam.x - s.wx) * cam.z; s.y -= (cam.y - s.wy) * cam.z; const q = 1 - Math.exp(-dt * 9); s.x += (x - s.x) * q; s.y += (y - s.y) * q; }
      s.wx = cam.x; s.wy = cam.y; s.z = cam.z; s.age += dt; s.n = n || s.n; list.push([m, s]);
    }
    for (const m of this.seen.keys()) if (!G.harms.includes(m)) this.seen.delete(m);
    // The ones that hurt the most ants, with a head start for those already on show so they don't flicker. Poison that lingers comes last: its cause matters more.
    const weight = ([m, s]) => (m.k === 'poison' ? 0.2 : 1) * s.n + (s.on ? 2 : 0), show = list.sort((a, b) => weight(b) - weight(a)).slice(0, most); for (const [, s] of list) s.on = false; for (const [, s] of show) s.on = true;
    show.sort((a, b) => a[0].born - b[0].born); const boxes = [];
    g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `800 ${size}px Figtree,system-ui,sans-serif`; g.lineJoin = 'round';
    for (const [m, s] of show) {
      const [name, color, icon] = known(m.k), count = s.n > 1 ? `×${s.n}` : '', H = size + 11, tw = g.measureText(name).width, W = H + 4 + tw + (count ? 7 + g.measureText(count).width : 0) + 9;
      const x = max(W / 2 + 6, min(w - W / 2 - 6, s.x)); const y0 = max(s.y, (view.head || 58) + H / 2 + 6); let to = 0; const hits = y => boxes.find(b => Math.abs(b.x - x) < (b.W + W) / 2 + 4 && Math.abs(b.y - y) < H + 3);
      for (let i = 0, b; i < most && (b = hits(y0 + to)); i++) to = b.y - H - 4 - y0;
      s.up += (to - s.up) * (s.age < 0.05 ? 1 : min(1, dt * 12)); boxes.push({ x, y: y0 + to, W });
      const pop = min(1, s.age / 0.14), out = min(1, max(0, (1.4 - (G.time - m.last)) / 0.35));
      g.save(); g.globalAlpha = pop * out; g.translate(x, y0 + s.up); g.scale(0.7 + 0.3 * pop, 0.7 + 0.3 * pop);
      g.fillStyle = 'rgba(26,12,6,.93)'; g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); g.roundRect(-W / 2, -H / 2, W, H, 6); g.fill(); g.stroke();
      g.save(); g.translate(-W / 2 + H / 2 + 1, 0); g.scale(size / 15, size / 15); g.fillStyle = color; g.beginPath(); ICON[icon](g); g.restore();
      g.fillStyle = '#fff3dc'; g.fillText(name, -W / 2 + H + 4, 0.5); if (count) { g.fillStyle = color; g.fillText(count, -W / 2 + H + 11 + tw, 0.5); } g.restore();
    }
    g.restore();
  }
}
// How far above a creature its name goes, clear of the health bar.
const top = a => a.r * 2.1 + (a.type === 'fairy' ? 60 : a.type === 'gnome' ? 54 : UNITS[a.type]?.flies ? 44 : 24);
