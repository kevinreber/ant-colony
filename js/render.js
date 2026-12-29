// Draws the world onto a canvas. Reads the game, never changes it.
import { WORLD, UNITS, NEST, FOG_CELL, PLAYER, WILD } from './config.js';
import { FW, FH, TW, TH, rng } from './sim.js';

const TAU = Math.PI * 2, { cos, sin, max, min, floor } = Math;
export const SKIN = [
  { body: '#1c1a22', mid: '#37333f', shine: '#7d7789', leg: '#24212b', trail: [38, 74, 190], dot: '#3f7bff' },
  { body: '#a81d15', mid: '#d23a26', shine: '#ff9a7a', leg: '#8a170f', trail: [214, 40, 24], dot: '#ff4a33' },
];
const DARK = '#24140c';
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const oval = (g, x, y, rx, ry, fill, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill(); };

// ---------- ants ----------
const FRAMES = 6, SS = 4, BOX = 44, sprites = new Map();
function paintAnt(g, type, skin, f) {
  const big = type === 'soldier' ? 1.32 : type === 'spitter' ? 1.18 : 1;
  g.scale(big, big); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = skin.leg; g.lineWidth = 1.15;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const sw = sin((f / FRAMES) * TAU + (i % 2 ? Math.PI : 0) + (s > 0 ? Math.PI : 0)) * 1.7;
    const bx = 1.8 - i * 1.7, fx = 6.5 - i * 6.2 + sw, kx = (bx + fx) / 2 + 0.6 - i * 0.5;
    g.beginPath(); g.moveTo(bx, s * 1.2); g.lineTo(kx, s * 4.8); g.lineTo(fx, s * 8); g.stroke();
  }
  g.lineWidth = 0.8;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(8, s * 1.3); g.quadraticCurveTo(10.5, s * 3.6, 13.2, s * 2.6 + sin(f / FRAMES * TAU) * 0.5); g.stroke(); }
  // abdomen
  const ab = type === 'spitter' ? 5 : 3.6, al = type === 'spitter' ? 6 : 4.9;
  oval(g, -6.6, 0, al, ab, type === 'spitter' ? '#e0a100' : skin.body);
  if (type === 'spitter') { oval(g, -6.9, 0, al * 0.78, ab * 0.74, '#ffd23c'); g.strokeStyle = skin.body; g.lineWidth = 1.1; for (const x of [-9, -6.4, -3.9]) { g.beginPath(); g.ellipse(x, 0, 0.9, ab * 0.85, 0, -1.5, 1.5); g.stroke(); } }
  else { g.strokeStyle = skin.mid; g.lineWidth = 0.7; for (const x of [-8.6, -6.4, -4.4]) { g.beginPath(); g.ellipse(x, 0, 0.9, ab * 0.82, 0, -1.5, 1.5); g.stroke(); } }
  oval(g, -7.4, -ab * 0.42, al * 0.42, ab * 0.18, skin.shine);
  // waist, thorax, head
  oval(g, -1.5, 0, 1.2, 1.1, skin.leg); oval(g, 1.4, 0, 3.1, 2.1, skin.body); oval(g, 1.7, -0.8, 1.6, 0.6, skin.mid);
  const hr = type === 'soldier' ? 4.1 : 2.8, hx = type === 'soldier' ? 7 : 6.2;
  g.strokeStyle = type === 'soldier' ? '#f1d9a8' : skin.leg; g.lineWidth = type === 'soldier' ? 1.5 : 0.9;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(hx + hr * 0.7, s * hr * 0.55); g.quadraticCurveTo(hx + hr * 1.7, s * hr * 0.75, hx + hr * 1.6, s * 0.4); g.stroke(); }
  oval(g, hx, 0, hr * 0.92, hr, skin.body); oval(g, hx + 0.3, -hr * 0.45, hr * 0.42, hr * 0.2, skin.shine);
  for (const s of [-1, 1]) oval(g, hx + hr * 0.35, s * hr * 0.72, 0.6, 0.6, '#fff4dc');
}
export function antSprite(type, team, f = 0) {
  const key = type + team + f; let c = sprites.get(key);
  if (!c) { c = make(BOX * SS, BOX * SS); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(SS, SS); paintAnt(g, type, SKIN[team], f); sprites.set(key, c); }
  return c;
}
function paintSpider(g, a, t) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const an = (0.45 + i * 0.52) * s, sw = a.moving ? sin(a.step * 1.1 + i * 1.9 + (s > 0 ? 3 : 0)) * 0.16 : sin(t * 1.5 + i) * 0.03;
    const k = an + sw, kx = cos(k) * 27, ky = sin(k) * 27, fx = cos(k + 0.1 * s) * 50, fy = sin(k + 0.1 * s) * 50;
    g.strokeStyle = '#3c2a3f'; g.lineWidth = 5; g.beginPath(); g.moveTo(cos(k) * 8, sin(k) * 8); g.lineTo(kx, ky); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    g.strokeStyle = '#d9b98a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(kx * 0.96, ky * 0.96); g.lineTo(kx * 1.06, ky * 1.06); g.stroke();
  }
  oval(g, -17, 0, 21, 18, '#4a3350'); oval(g, -17, 0, 14, 7, '#d9b98a'); oval(g, -17, 0, 9, 3.4, '#4a3350'); oval(g, -22, -9, 8, 3, '#7d6184', -0.3);
  oval(g, 9, 0, 12, 10, '#5a4060');
  for (const s of [-1, 1]) { oval(g, 16, s * 3.2, 2.4, 2.4, '#fff'); oval(g, 16.8, s * 3.2, 1.3, 1.3, '#111'); oval(g, 13, s * 6.6, 1.5, 1.5, '#fff'); g.strokeStyle = '#2a1b2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(19, s * 4); g.lineTo(25, s * 2); g.stroke(); }
}

// ---------- still scenery ----------
function paintGround(rocks) {
  const c = make(WORLD.w, WORLD.h), g = c.getContext('2d'), r = rng(77);
  g.fillStyle = '#dba45c'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 90; i++) {
    const x = r() * WORLD.w, y = r() * WORLD.h, R = 90 + r() * 230, k = g.createRadialGradient(x, y, 0, x, y, R), col = r() < 0.5 ? '255,214,140' : '176,108,52';
    k.addColorStop(0, `rgba(${col},.3)`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  const grit = ['#c58a45', '#efc583', '#b3753a', '#f7d9a2', '#a56a38'];
  for (let i = 0; i < 15000; i++) { const s = 0.6 + r() * r() * 2.6; oval(g, r() * WORLD.w, r() * WORLD.h, s, s * 0.75, grit[floor(r() * 5)], r() * 3); }
  for (let i = 0; i < 330; i++) { const x = r() * WORLD.w, y = r() * WORLD.h, s = 3 + r() * 5; oval(g, x + 1.5, y + 2.5, s, s * 0.7, 'rgba(90,45,15,.35)'); oval(g, x, y, s, s * 0.7, ['#b98a63', '#cdb396', '#98755b'][floor(r() * 3)], r()); oval(g, x - s * 0.25, y - s * 0.25, s * 0.45, s * 0.2, 'rgba(255,240,210,.6)'); }
  // twigs
  for (let i = 0; i < 26; i++) {
    const x = r() * WORLD.w, y = r() * WORLD.h, an = r() * TAU, L = 40 + r() * 90; g.save(); g.translate(x, y); g.rotate(an); g.lineCap = 'round';
    g.strokeStyle = 'rgba(80,40,14,.35)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-L / 2, 4); g.lineTo(L / 2, 5); g.stroke();
    g.strokeStyle = '#7b4a26'; g.lineWidth = 5; g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, 5, L / 2, 0); g.moveTo(L * 0.1, 2); g.lineTo(L * 0.25, -14); g.stroke();
    g.strokeStyle = '#a56c3e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L / 2, -1); g.quadraticCurveTo(0, 3, L / 2, -1); g.stroke(); g.restore();
  }
  // fallen leaves
  for (let i = 0; i < 34; i++) {
    const s = 26 + r() * 40, col = [['#d9652b', '#f29a4b'], ['#8d9a2f', '#bcc653'], ['#c43f2e', '#ea7a52'], ['#7e8f35', '#aebb4e']][floor(r() * 4)];
    g.save(); g.translate(r() * WORLD.w, r() * WORLD.h); g.rotate(r() * TAU);
    const leaf = () => { g.beginPath(); g.moveTo(-s, 0); g.bezierCurveTo(-s * 0.4, -s * 0.75, s * 0.5, -s * 0.6, s, 0); g.bezierCurveTo(s * 0.5, s * 0.6, -s * 0.4, s * 0.75, -s, 0); };
    g.save(); g.translate(3, 6); leaf(); g.fillStyle = 'rgba(80,40,14,.3)'; g.fill(); g.restore();
    leaf(); g.fillStyle = col[0]; g.fill(); g.save(); g.clip(); g.fillStyle = col[1]; g.fillRect(-s, -s, s * 2, s); g.strokeStyle = 'rgba(90,40,10,.45)'; g.lineWidth = 1.4;
    for (let k = -3; k < 4; k++) { g.beginPath(); g.moveTo(k * s * 0.26, 0); g.lineTo(k * s * 0.26 + s * 0.2, -s * 0.6); g.moveTo(k * s * 0.26, 0); g.lineTo(k * s * 0.26 + s * 0.2, s * 0.6); g.stroke(); } g.restore();
    g.strokeStyle = 'rgba(90,40,10,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-s * 1.2, 0); g.lineTo(s * 0.95, 0); g.stroke(); g.restore();
  }
  // grass, thick along the edges
  const tuft = (x, y, n, h) => { for (let i = 0; i < n; i++) { const an = -Math.PI / 2 + (r() - 0.5) * 2.4, L = h * (0.6 + r() * 0.7), bx = x + (r() - 0.5) * 14, ex = bx + cos(an) * L, ey = y + sin(an) * L; g.beginPath(); g.moveTo(bx - 3, y); g.quadraticCurveTo(bx + cos(an) * L * 0.3 - 2, y - L * 0.6, ex, ey); g.quadraticCurveTo(bx + cos(an) * L * 0.4 + 3, y - L * 0.5, bx + 3, y); g.fillStyle = ['#5c8a2e', '#77a63a', '#3f6d24', '#93bd4c'][floor(r() * 4)]; g.fill(); } };
  for (let i = 0; i < 46; i++) { const x = r() * WORLD.w, y = r() * WORLD.h; oval(g, x + 4, y + 2, 17, 6, 'rgba(70,40,12,.3)'); tuft(x, y, 7, 26); }
  for (let x = 0; x < WORLD.w; x += 17) { tuft(x, 8 + r() * 14, 4, 20); tuft(x, WORLD.h + 4, 5, 42); }
  for (let y = 0; y < WORLD.h; y += 24) { tuft(4, y, 4, 30); tuft(WORLD.w - 4, y, 4, 30); }
  for (const k of rocks) paintRock(g, k);
  return c;
}
function paintRock(g, k) {
  const r = rng(k.seed * 1e9), pts = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; pts.push([cos(a) * k.r * (0.92 + r() * 0.12), sin(a) * k.r * (0.9 + r() * 0.12)]); }
  const shape = m => { g.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % 11], x = (p[0] + q[0]) / 2 * m, y = (p[1] + q[1]) / 2 * m; i ? g.quadraticCurveTo(p[0] * m, p[1] * m, x, y) : g.moveTo(x, y); }); g.quadraticCurveTo(pts[0][0] * m, pts[0][1] * m, (pts[0][0] + pts[1][0]) / 2 * m, (pts[0][1] + pts[1][1]) / 2 * m); };
  g.save(); g.translate(k.x + 8, k.y + 13); shape(1.04); g.fillStyle = 'rgba(80,40,14,.42)'; g.fill(); g.restore();
  g.save(); g.translate(k.x, k.y); shape(1); g.fillStyle = '#7d7480'; g.fill(); g.clip();
  g.save(); g.translate(-k.r * 0.13, -k.r * 0.17); shape(0.86); g.fillStyle = '#9d939c'; g.fill(); g.translate(-k.r * 0.08, -k.r * 0.1); shape(0.6); g.fillStyle = '#bab0b4'; g.fill(); g.restore();
  for (let i = 0; i < 26; i++) oval(g, (r() - 0.5) * k.r * 2, (r() - 0.5) * k.r * 2, 1 + r() * 3, 1 + r() * 2, r() < 0.5 ? 'rgba(60,50,62,.35)' : 'rgba(255,255,255,.35)');
  for (let i = 0; i < 9; i++) oval(g, -k.r * 0.6 + r() * k.r * 0.7, k.r * 0.4 + r() * k.r * 0.5, 5 + r() * 9, 4 + r() * 5, ['#6f9a37', '#557f2b', '#8db64b'][floor(r() * 3)]);
  g.restore();
}
function paintFood(g, f) {
  const left = f.amount / f.max, r = rng(f.seed * 1e9); g.save(); g.translate(f.x, f.y);
  if (f.kind === 'seeds') {
    const n = max(1, Math.ceil(left * 22));
    for (let i = 0; i < 22; i++) { const d = 25 * Math.sqrt(i / 22), t = i * 2.4 + r(), x = cos(t) * d, y = sin(t) * d * 0.85, an = r() * 3; if (i >= n) continue;
      oval(g, x + 1.5, y + 3, 7, 4.2, 'rgba(80,40,14,.4)', an); oval(g, x, y, 7, 4.2, '#5d8f2c', an); oval(g, x - 0.8, y - 1, 5, 2.4, '#a4cf4f', an); }
  } else if (f.kind === 'berry') {
    const R = 12 + 20 * Math.sqrt(left); oval(g, 4, 8, R, R * 0.92, 'rgba(80,40,14,.4)'); oval(g, 0, 0, R, R * 0.96, '#6d1f7c'); oval(g, -R * 0.1, -R * 0.12, R * 0.82, R * 0.76, '#9736a3'); oval(g, -R * 0.34, -R * 0.4, R * 0.3, R * 0.18, '#eab0ee', -0.6);
    g.fillStyle = '#4e9430'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 5 * TAU + 0.3); g.beginPath(); g.moveTo(0, -2.5); g.lineTo(R * 0.5, 0); g.lineTo(0, 2.5); g.fill(); g.restore(); }
  } else if (f.kind === 'biscuit') {
    const R = 18 + 28 * Math.sqrt(left), P = m => { g.beginPath(); const q = rng(5); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, d = R * m * (0.86 + q() * 0.2); g.lineTo(cos(a) * d, sin(a) * d * 0.9); } g.closePath(); };
    g.save(); g.translate(6, 11); P(1); g.fillStyle = 'rgba(80,40,14,.45)'; g.fill(); g.restore(); P(1); g.fillStyle = '#a8621f'; g.fill(); g.translate(-3, -5); P(0.92); g.fillStyle = '#f4bd62'; g.fill();
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * R * 0.68; oval(g, cos(a) * d, sin(a) * d * 0.9, 4.5, 3.8, '#54270f'); oval(g, cos(a) * d - 1, sin(a) * d * 0.9 - 1, 1.6, 1, '#94532d'); }
  } else { g.scale(0.6 + 0.4 * left, 0.6 + 0.4 * left); g.globalAlpha = 0.95; g.rotate(2.6); paintSpider(g, { moving: false, step: 0 }, 0); }
  g.restore();
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.cam = { x: 400, y: 1200, z: 1 }; this.bits = []; this.pings = [];
    this.fogC = make(FW, FH); this.fogA = new Float32Array(FW * FH).fill(1); this.trC = [make(TW, TH), make(TW, TH)]; this.fogOn = true; this.shake = 0;
  }
  start(game) { this.game = game; this.ground = paintGround(game.rocks); this.fogA.fill(1); this.bits = []; this.pings = []; this.trT = 0; }
  resize() {
    const d = min(window.devicePixelRatio || 1, 2), b = this.cv.getBoundingClientRect(); this.w = b.width || 1; this.h = b.height || 1; this.d = d;
    this.cv.width = Math.round(this.w * d); this.cv.height = Math.round(this.h * d); this.clampCam();
  }
  minZoom() { return max(0.32, min(this.w / WORLD.w, this.h / WORLD.h)); }
  clampCam() {
    const c = this.cam; c.z = max(this.minZoom(), min(2.4, c.z)); const hw = this.w / 2 / c.z, hh = this.h / 2 / c.z, m = 40;
    c.x = hw * 2 > WORLD.w + m * 2 ? WORLD.w / 2 : max(hw - m, min(WORLD.w - hw + m, c.x)); c.y = hh * 2 > WORLD.h + m * 2 ? WORLD.h / 2 : max(hh - m, min(WORLD.h - hh + m, c.y));
  }
  toWorld(sx, sy) { return { x: (sx - this.w / 2) / this.cam.z + this.cam.x, y: (sy - this.h / 2) / this.cam.z + this.cam.y }; }
  toScreen(x, y) { return { x: (x - this.cam.x) * this.cam.z + this.w / 2, y: (y - this.cam.y) * this.cam.z + this.h / 2 }; }
  shown(x, y) { return !this.fogOn || this.game.canSee(PLAYER, x, y); }

  puff(x, y, n, cols, v = 40, life = 0.5) { if (this.bits.length > 500) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); this.bits.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, t: 0, life: life * (0.6 + Math.random() * 0.7), c: cols[floor(Math.random() * cols.length)], r: 1 + Math.random() * 2 }); } }
  event(e) {
    if (!this.shown(e.x, e.y) && e.kind !== 'fall') return;
    if (e.kind === 'bite') this.puff(e.x, e.y, e.big ? 7 : 3, ['#fff1cf', '#ffd27a'], 55, 0.25);
    if (e.kind === 'splash') this.puff(e.x, e.y, 7, ['#d8ff3e', '#a5e01f', '#fff'], 50, 0.35);
    if (e.kind === 'die') { this.puff(e.x, e.y, e.type === 'spider' ? 40 : 9, e.team === WILD ? ['#7d6184', '#d9b98a'] : [SKIN[e.team].body, SKIN[e.team].mid], 60, 0.6); if (e.team < 2) this.bits.push({ x: e.x, y: e.y, body: e, t: 0, life: 9, vx: 0, vy: 0 }); }
    if (e.kind === 'dug') this.puff(e.x, e.y, 30, ['#8a5a30', '#c58a45', '#5d3517'], 90, 0.9);
    if (e.kind === 'fall') { this.puff(e.x, e.y, 160, ['#8a5a30', '#ffcf6b', '#5d3517', '#fff'], 220, 1.8); this.shake = 14; }
  }
  ping(x, y, hostile) { this.pings.push({ x, y, t: 0, hostile }); }

  // k: how far we are between the last two ticks, 0 to 1
  draw(k, dt, ui) {
    const { g, cam, game: G, d } = this; const t = G.time;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = DARK; g.fillRect(0, 0, this.cv.width, this.cv.height);
    this.shake *= 0.92; const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    g.setTransform(cam.z * d, 0, 0, cam.z * d, (this.w / 2 - cam.x * cam.z + sx) * d, (this.h / 2 - cam.y * cam.z + sy) * d);
    const vx0 = cam.x - this.w / 2 / cam.z - 60, vx1 = cam.x + this.w / 2 / cam.z + 60, vy0 = cam.y - this.h / 2 / cam.z - 60, vy1 = cam.y + this.h / 2 / cam.z + 60;
    const on = p => p.x > vx0 && p.x < vx1 && p.y > vy0 && p.y < vy1;
    g.drawImage(this.ground, 0, 0); this.trails(dt);
    for (const c of G.colonies) if (on(c)) this.nest(c, t);
    for (const f of G.foods) if (on(f)) { const drop = min(1, (t - f.born) / 0.5); if (drop < 1 && f.born > 1) { g.save(); g.translate(0, -(1 - drop) * 160); paintFood(g, f); g.restore(); } else paintFood(g, f); }
    for (const b of this.bits) if (b.body && on(b)) { g.globalAlpha = min(1, (b.life - b.t) / 3) * 0.75; this.ant(b.body.type, b.body.team, b.x, b.y, b.body.a, 0, true); g.globalAlpha = 1; }
    const sel = ui.selected || new Set();
    for (const a of G.ants) if (sel.has(a.id) && on(a)) { const x = a.ox + (a.x - a.ox) * k, y = a.oy + (a.y - a.oy) * k; g.beginPath(); g.ellipse(x, y, a.r * 1.75, a.r * 1.6, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8 / Math.sqrt(cam.z); g.stroke(); }
    for (const a of G.ants) {
      if (!on(a) || (a.team && !this.shown(a.x, a.y))) continue;
      let x = a.ox + (a.x - a.ox) * k, y = a.oy + (a.y - a.oy) * k; const bite = t - a.biteT; if (bite < 0.16) { const l = sin(bite / 0.16 * Math.PI) * 5; x += cos(a.a) * l; y += sin(a.a) * l; }
      if (a.type === 'spider') { g.save(); g.translate(x + 5, y + 12); g.rotate(a.a); oval(g, -8, 0, 32, 20, 'rgba(60,30,10,.4)'); g.restore(); g.save(); g.translate(x, y); g.rotate(a.a); paintSpider(g, a, t); g.restore(); }
      else { this.ant(a.type, a.team, x, y, a.a, a.moving ? floor(a.step * 1.6) % FRAMES : 0); if (a.carry) { const hx = x + cos(a.a) * 14, hy = y + sin(a.a) * 14; oval(g, hx, hy, 4.2, 3.6, { seeds: '#7db336', berry: '#9736a3', biscuit: '#f4bd62' }[a.carryKind] || '#7d6184'); oval(g, hx - 1, hy - 1.2, 1.5, 1, 'rgba(255,255,255,.7)'); } }
    }
    for (const s of G.shots) { const x = s.ox + (s.x - s.ox) * k, y = s.oy + (s.y - s.oy) * k; if (!this.shown(x, y)) continue; oval(g, x, y + 5, 3, 2, 'rgba(60,30,10,.35)'); oval(g, x, y, 4, 4, '#a5e01f'); oval(g, x - 1, y - 1, 1.8, 1.6, '#f3ffc0'); }
    for (const b of this.bits) { b.t += dt; if (b.body) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.94; b.vy *= 0.94; g.globalAlpha = max(0, 1 - b.t / b.life); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    this.bits = this.bits.filter(b => b.t < b.life);
    for (const a of G.ants) if (on(a) && a.hp < a.maxHp && (sel.has(a.id) || t - a.hurtT < 4) && this.shown(a.x, a.y)) this.bar(a.x, a.y - a.r * 2.1 - 5, a.type === 'spider' ? 60 : 22, a.hp / a.maxHp, a.team);
    for (const c of G.colonies) if (on(c) && this.shown(c.x, c.y) && (c.hp < c.maxHp || ui.hover === c)) this.bar(c.x, c.y - 88, 110, c.hp / c.maxHp, c.id);
    if (this.fogOn) this.fog(dt);
    if (ui.hover?.isFood) { const f = ui.hover; g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.arc(f.x, f.y, f.r + 12, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (ui.rally) { const p = ui.rally; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - 30); g.stroke(); g.fillStyle = '#3f7bff'; g.beginPath(); g.moveTo(p.x, p.y - 31); g.lineTo(p.x + 19, p.y - 24); g.lineTo(p.x, p.y - 16); g.fill(); }
    for (const p of this.pings) { p.t += dt; const q = p.t / 0.6; g.globalAlpha = max(0, 1 - q); g.strokeStyle = p.hostile ? '#ff2b14' : '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 7 + q * 24, 0, TAU); g.stroke(); } g.globalAlpha = 1; this.pings = this.pings.filter(p => p.t < 0.6);
    if (ui.box) { const b = ui.box; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = 'rgba(255,255,255,.18)'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; const x = min(b.x0, b.x1), y = min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0); g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); }
  }
  ant(type, team, x, y, a, f, flat) {
    const g = this.g, s = BOX * 1.22; if (!flat) { g.save(); g.translate(x + 2.5, y + 4.5); g.rotate(a); oval(g, -1, 0, UNITS[type].r * 1.55, UNITS[type].r * 0.65, 'rgba(70,34,10,.36)'); g.restore(); }
    g.save(); g.translate(x, y); g.rotate(a); g.drawImage(antSprite(type, team, f), -s / 2, -s / 2, s, s); g.restore();
  }
  bar(x, y, w, v, team) { const g = this.g, h = w > 50 ? 8 : 4; g.fillStyle = 'rgba(30,14,6,.85)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); g.fillStyle = team === PLAYER ? (v > 0.35 ? '#9ddb3c' : '#ffd23c') : team === WILD ? '#d9a6e6' : '#ff5a3c'; g.fillRect(x - w / 2, y, w * max(0, v), h); }
  nest(c, t) {
    const g = this.g, lv = Object.values(c.chambers).reduce((a, b) => a + b, 0), R = 70 + min(lv, 14) * 2.2, r = rng(9 + c.id);
    oval(g, c.x + 7, c.y + 12, R, R * 0.86, 'rgba(80,40,14,.38)');
    oval(g, c.x, c.y, R, R * 0.88, '#a9672f'); oval(g, c.x - 3, c.y - 5, R * 0.86, R * 0.74, '#c98544'); oval(g, c.x - 5, c.y - 9, R * 0.66, R * 0.54, '#e0a45f');
    for (let i = 0; i < 90; i++) { const a = r() * TAU, d = R * (0.42 + r() * 0.62); oval(g, c.x + cos(a) * d, c.y + sin(a) * d * 0.87, 1.5 + r() * 3.4, 1.5 + r() * 2.4, ['#8a5122', '#f0bf7d', '#b87436', '#6e3d18'][floor(r() * 4)]); }
    if (c.chambers.gate) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; oval(g, c.x + cos(a) * 37, c.y + sin(a) * 31 + 2, 9, 8, '#6d6470'); oval(g, c.x + cos(a) * 37 - 1, c.y + sin(a) * 31, 7.5, 6, c.chambers.gate > 1 ? '#cfc6c9' : '#a59ba3'); }
    oval(g, c.x, c.y, 27, 22, '#5b3115'); oval(g, c.x, c.y + 3, 23, 17, '#1d0d05');
    if (c.hp <= 0) return;
    // flag leaf in the colony's colour
    const w = sin(t * 2 + c.id) * 2; g.strokeStyle = '#5b3115'; g.lineWidth = 3; g.beginPath(); g.moveTo(c.x + 38, c.y - 18); g.lineTo(c.x + 38, c.y - 66); g.stroke(); g.fillStyle = SKIN[c.id].dot; g.beginPath(); g.moveTo(c.x + 38, c.y - 67); g.quadraticCurveTo(c.x + 56, c.y - 76 + w, c.x + 74, c.y - 56 + w); g.quadraticCurveTo(c.x + 54, c.y - 46 + w, c.x + 38, c.y - 48); g.fill();
  }
  trails(dt) {
    if ((this.trT -= dt) <= 0) { this.trT = 0.2; this.game.colonies.forEach((c, n) => { const h = this.trC[n].getContext('2d'), im = h.createImageData(TW, TH), [R, G, B] = SKIN[n].trail; for (let i = 0; i < c.trail.length; i++) if (c.trail[i] > 0.02) { im.data[i * 4] = R; im.data[i * 4 + 1] = G; im.data[i * 4 + 2] = B; im.data[i * 4 + 3] = min(1, c.trail[i] * 1.5) * 105; } h.putImageData(im, 0, 0); }); }
    for (const c of this.trC) this.g.drawImage(c, 0, 0, TW * 30, TH * 30);
  }
  fog(dt) {
    const c = this.game.colonies[PLAYER], h = this.fogC.getContext('2d'), im = h.createImageData(FW, FH), k = min(1, dt * 5);
    for (let i = 0; i < this.fogA.length; i++) { const to = c.visible[i] ? 0 : c.explored[i] ? 0.4 : 0.97; this.fogA[i] += (to - this.fogA[i]) * k; im.data[i * 4] = 36; im.data[i * 4 + 1] = 20; im.data[i * 4 + 2] = 12; im.data[i * 4 + 3] = this.fogA[i] * 255; }
    h.putImageData(im, 0, 0); this.g.imageSmoothingQuality = 'high'; this.g.drawImage(this.fogC, 0, 0, WORLD.w, WORLD.h);
  }
  minimap(cv, alarm) {
    const g = cv.getContext('2d'), G = this.game, s = cv.width / WORLD.w; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.ground, 0, 0, cv.width, cv.height); g.setTransform(s, 0, 0, s, 0, 0);
    for (const f of G.foods) if (G.knows(PLAYER, f.x, f.y)) oval(g, f.x, f.y, 30, 30, { seeds: '#4c8a1c', berry: '#8a2f98', biscuit: '#fff0c4', carcass: '#5a4060' }[f.kind]);
    if (this.fogOn) g.drawImage(this.fogC, 0, 0, WORLD.w, WORLD.h);
    for (const a of G.ants) if (!a.team || this.shown(a.x, a.y)) oval(g, a.x, a.y, a.type === 'spider' ? 45 : 19, a.type === 'spider' ? 45 : 19, a.team === WILD ? '#4a3350' : a.team ? '#ff3b22' : '#fff');
    for (const c of G.colonies) if (!c.id || G.knows(PLAYER, c.x, c.y)) { oval(g, c.x, c.y, 74, 74, '#fff'); oval(g, c.x, c.y, 56, 56, SKIN[c.id].dot); }
    if (alarm && alarm.t > 0) { g.strokeStyle = '#ff2b14'; g.lineWidth = 24; g.beginPath(); g.arc(alarm.x, alarm.y, 60 + (alarm.t % 0.7) * 260, 0, TAU); g.stroke(); }
    const w = this.w / this.cam.z, hh = this.h / this.cam.z; g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(this.cam.x - w / 2, this.cam.y - hh / 2, w, hh);
  }
}
