// Draws the world onto a canvas. Reads the game, never changes it.
import { BOOM, EMBER, GNOME, FAIRY, SPRAY, MOWER, FENCE, BEAM, BLINK, UFO, METEOR, FISH, FROG, ACID, GAS, FIRE, LEAPER, GLASS, SNAP, FOODS, WORLD, UNITS, NEST, POWERS, PIT, BUILDS, CHAMBERS, POST, MOVES, NURSE, LAVA, FOG_CELL, PLAYER, WILD } from './config.js';
import { MAPS, terrain } from './maps.js';
import { rng, hand, resize } from './sim.js';
import { Labels, stung, glows, rings } from './danger.js';

const TAU = Math.PI * 2, { cos, sin, max, min, floor, atan2 } = Math;
const SKINS = {
  black:
  { body: '#1c1a22', mid: '#37333f', shine: '#7d7789', leg: '#24212b', band: '#4d9bff', trail: [38, 74, 190], dot: '#3f7bff' },
  red: { body: '#a81d15', mid: '#d23a26', shine: '#ff9a7a', leg: '#8a170f', band: '#ffc53d', trail: [214, 40, 24], dot: '#ff4a33' },
  fire: { body: '#d9540f', mid: '#f07a1c', shine: '#ffd98a', leg: '#6b1f0a', band: '#3a120a', trail: [226, 110, 20], dot: '#ff8a1f' },
  termite: { body: '#f6e8c8', mid: '#d8b98a', shine: '#ffffff', leg: '#5a2d6b', band: '#7c3fa8', trail: [150, 70, 190], dot: '#a45be0' },
};
// Bold colours a player can give each side, whatever kind of ants they are. The band and outline stay white.
const team = (name, body, mid, shine, leg, trail) => ({ name, body, mid, shine, leg, band: '#ffffff', trail, dot: body });
export const TEAMS = {
  blue: team('Blue', '#2468f2', '#5a92ff', '#cfe0ff', '#123a94', [36, 96, 240]),
  red: team('Red', '#e02a1f', '#ff6350', '#ffd0c6', '#8a120c', [224, 40, 30]),
  orange: team('Orange', '#ff8a0f', '#ffb04d', '#ffe9c7', '#9c4a00', [255, 138, 15]),
  purple: team('Purple', '#8d3be0', '#b277f5', '#ecd9ff', '#4f1690', [140, 60, 224]),
  green: team('Green', '#12a150', '#46cc7e', '#cdf7dc', '#075c2b', [18, 160, 80]),
  pink: team('Pink', '#f0409a', '#ff80be', '#ffe0ef', '#94195a', [240, 64, 154]),
};
// Looks won in the campaign, for the player's own ants. deco paints the belly. like: the team color and the kind of ant that look too close to it.
const look1 = (skin, like, deco) => ({ ...skin, like, deco });
export const LOOKS = {
  honey: look1({ ...team('Honey', '#d98806', '#ffc130', '#fff3bd', '#5e3004', [235, 170, 20]), band: '#7a3a04' }, { team: 'orange', kind: 'fire' }, g => { oval(g, -6.4, 0.5, 3.3, 2.2, '#ffd95c'); oval(g, -7.6, -1.2, 1.9, 0.9, '#fffbe0'); for (const [x, y] of [[-4.6, 1.5], [-6.8, 1.9], [-8.6, 0.9]]) oval(g, x, y, 0.6, 0.6, '#c97a04'); }),
  pearl: look1(team('Pearl', '#e6ddf2', '#b9a4e0', '#ffffff', '#6d5a94', [190, 160, 230]), { team: 'pink', kind: 'termite' }, g => { oval(g, -6.6, 0, 3.9, 2.8, '#f7b9dc'); oval(g, -6.9, -0.5, 3.2, 2.1, '#a8e6e2'); oval(g, -7.2, -0.9, 2.2, 1.3, '#fff7d9'); oval(g, -7.8, -1.4, 1, 0.6, '#fff'); }),
  frost: look1(team('Frost', '#a9dcf7', '#6db9e8', '#ffffff', '#2f6a9c', [90, 180, 235]), { team: 'blue', kind: 'termite' }, g => { oval(g, -6.6, 0, 3.9, 2.8, '#5aa9dc'); g.strokeStyle = '#fff'; g.lineWidth = 0.75; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(-6.6 - cos(a) * 2.9, -sin(a) * 2.7); g.lineTo(-6.6 + cos(a) * 2.9, sin(a) * 2.7); g.stroke(); } }),
  stardust: look1({ ...team('Stardust', '#3b2a86', '#6a4fd0', '#c9b6ff', '#1d1348', [110, 80, 220]), band: '#ffd75a', dot: '#6a4fd0' }, { team: 'purple', kind: 'black' }, g => { oval(g, -6.6, 0, 4.1, 2.9, '#241765'); oval(g, -6, 0.4, 2.8, 1.5, '#5a3fc4', -0.4); for (const [x, y, r] of [[-8.7, -0.9, 0.75], [-5.2, -1.4, 0.55], [-6.7, 1.3, 0.8], [-4.2, 0.8, 0.5], [-9, 1.1, 0.45]]) oval(g, x, y, r, r, '#ffe27a'); }),
};
const dyed = k => TEAMS[k] || LOOKS[k];
// The skins of the colonies on the map, set when a match starts.
export const SKIN = [SKINS.black, SKINS.red, SKINS.fire, SKINS.termite];
const DARK = '#160d07', RIM = 480;
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const oval = (g, x, y, rx, ry, fill, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = fill; g.fill(); };

// ---------- ants ----------
const FRAMES = 6, SS = 4, BOX = 64, sprites = new Map();
// age 0 to 2 adds colony bands. lv is the den or acid pit level: longer jaws, armour, or a fuller sac.
function paintAnt(g, type, skin, f, age, lv) {
  const big = type === 'major' ? 1.9 : type === 'soldier' ? 1.32 : type === 'spitter' ? 1.18 : 1;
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
  const heavy = type === 'soldier' || type === 'major', up = type === 'spitter' && lv > 1 ? 1.2 : 1;
  const ab = type === 'spitter' ? 5 * up : 3.6, al = type === 'spitter' ? 6 * up : 4.9;
  oval(g, -6.6, 0, al, ab, type === 'spitter' ? (up > 1 ? '#86b800' : '#e0a100') : skin.body);
  if (type === 'spitter') { oval(g, -6.9, 0, al * 0.78, ab * 0.74, up > 1 ? '#d2f53a' : '#ffd23c'); g.strokeStyle = skin.body; g.lineWidth = 1.1; for (const x of [-9, -6.4, -3.9]) { g.beginPath(); g.ellipse(x, 0, 0.9, ab * 0.85, 0, -1.5, 1.5); g.stroke(); } }
  else { g.strokeStyle = skin.mid; g.lineWidth = 0.7; for (const x of [-8.6, -6.4, -4.4]) { g.beginPath(); g.ellipse(x, 0, 0.9, ab * 0.82, 0, -1.5, 1.5); g.stroke(); } }
  oval(g, -7.4, -ab * 0.42, al * 0.42, ab * 0.18, skin.shine);
  if (skin.deco && type !== 'spitter') skin.deco(g);
  if (age && type !== 'spitter') { g.strokeStyle = skin.band; g.lineWidth = 1.3; for (const x of age > 1 ? [-8.4, -5.2] : [-6.6]) { g.beginPath(); g.ellipse(x, 0, 1, ab * 0.9, 0, -1.55, 1.55); g.stroke(); } }
  // waist, thorax, head
  oval(g, -1.5, 0, 1.2, 1.1, skin.leg); oval(g, 1.4, 0, 3.1, 2.1, skin.body); oval(g, 1.7, -0.8, 1.6, 0.6, skin.mid);
  if (age) oval(g, 1.4, 0, age > 1 ? 1.5 : 1, 1.7, skin.band);
  if (heavy && lv > 2) for (const s of [-1, 1]) { g.fillStyle = '#e9d3a2'; g.beginPath(); g.moveTo(-0.6, s * 1.6); g.lineTo(1.4, s * 4.2); g.lineTo(3.2, s * 1.6); g.fill(); }
  const hr = heavy ? 4.1 : 2.8, hx = heavy ? 7 : 6.2, jaw = heavy ? 1 + 0.22 * max(0, lv - 1) : 1;
  g.strokeStyle = heavy ? (lv > 1 ? '#fff3c4' : '#f1d9a8') : skin.leg; g.lineWidth = heavy ? 1.5 * jaw : 0.9;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(hx + hr * 0.7, s * hr * 0.55); g.quadraticCurveTo(hx + hr * 1.7 * jaw, s * hr * 0.75 * jaw, hx + hr * 1.6 * jaw, s * 0.4); g.stroke(); }
  oval(g, hx, 0, hr * 0.92, hr, skin.body); if (type === 'major') { oval(g, hx - 0.6, 0, 1.5, hr * 0.8, skin.band); }
  oval(g, hx + 0.3, -hr * 0.45, hr * 0.42, hr * 0.2, skin.shine);
  for (const s of [-1, 1]) oval(g, hx + hr * 0.35, s * hr * 0.72, 0.6, 0.6, '#fff4dc');
}
export function antSprite(type, team, f = 0, age = 0, lv = 1) {
  const key = [type, team, f, age, lv].join(); let c = sprites.get(key);
  if (!c) { c = make(BOX * SS, BOX * SS); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(SS, SS); paintAnt(g, type, SKIN[team], f, age, lv); sprites.set(key, c); }
  return c;
}
// The same ant in one flat colour: grey for a body, white for the spirit that leaves it.
const tinted = new Map();
function tintSprite(type, team, age, col) {
  const key = [type, team, age, col].join(); let c = tinted.get(key);
  if (!c) { const s = look(type, team, age); c = make(s.width, s.height); const g = c.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); tinted.set(key, c); }
  return c;
}
// Fills a small canvas with a soldier of the given kind of colony, for the menu.
// The whole of a map from above, with both nests marked. Whatever moves from match to match is left out.
export function mapPreview(c, game, dots) {
  const g = c.getContext('2d'), s = c.width / WORLD.w; g.save(); g.clearRect(0, 0, c.width, c.height); g.drawImage(paintGround(game.rocks.filter(k => k.kind !== 'hole' && k.kind !== 'flytrap'), s, MAPS[game.map].theme, game.map), 0, 0, c.width, c.height); g.scale(s, s);
  for (const f of game.foods) if (!f.prize) { g.save(); g.translate(f.x, f.y); g.scale(1.5, 1.5); g.translate(-f.x, -f.y); paintFood(g, f); g.restore(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 92px Alegreya,serif';
  game.colonies.forEach((n, i) => { const k = WORLD.s; g.save(); g.translate(n.x, n.y); g.scale(k, k); g.translate(-n.x, -n.y); const S = dots[i], word = i ? 'Rival' : 'You', w = g.measureText(word).width + 70; oval(g, n.x, n.y, 86, 86, '#fff'); oval(g, n.x, n.y, 66, 66, S); const x = max(w / 2 + 20, min(WORLD.w - w / 2 - 20, n.x)), y = n.y + (n.y < WORLD.h / 2 ? 1 : -1) * 160; g.fillStyle = '#2b170c'; g.beginPath(); g.roundRect(x - w / 2, y - 62, w, 124, 40); g.fill(); g.fillStyle = '#fff0d2'; g.fillText(word, x, y + 4); g.restore(); });
  g.restore();
}
export const teamDot = (kind, colour) => (dyed(colour) || SKINS[kind]).dot;
// look: one of LOOKS to wear instead.
export function antPortrait(c, kind, look) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.save(); g.translate(c.width / 2, c.height / 2); g.scale(4.6, 4.6); paintAnt(g, 'soldier', LOOKS[look] || SKINS[kind], 0, 1, 1); g.restore(); }
// The same soldier at any size and place in a picture, facing left if flip is set.
export function antAt(g, kind, x, y, size, flip) { g.save(); g.translate(x, y); g.scale(flip ? -size : size, size); paintAnt(g, 'soldier', SKINS[kind], 0, 1, 1); g.restore(); }
// pose: how far the body is raised off its feet, in the spider's own frame, and how much it is climbing, crouching or stretched out in the air.
// A fire-breathing dragonfly, facing right. draw: how far it has drawn breath, from 0 to 1.
function paintDragon(g, a, t, draw = 0) {
  g.lineCap = 'round'; for (const [x, L, w, ph] of [[2, 46, 1.75, 0], [-6, 42, 2.15, 1.4]]) for (const s of [-1, 1]) { const f = sin(t * 46 + ph + (a.id || 0)) * 0.16; g.save(); g.translate(x, s * 4); g.rotate(s * (w + f - 0.35)); g.globalAlpha *= 0.62; oval(g, L * 0.52, 0, L * 0.54, 6.4, '#ffd9a0'); g.strokeStyle = '#a8431a'; g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.moveTo(3, 0); g.lineTo(L, 0); g.stroke(); oval(g, L * 0.9, 0, 4, 3, '#a8431a'); g.restore(); }
  for (let i = 7; i > 0; i--) { const y = sin(t * 4 + i * 0.5) * i * 0.35; oval(g, -8 - i * 6.6, y, 4.8, 4.6 - i * 0.24, '#4a1410'); oval(g, -8 - i * 6.6, y, 3.4, 3.1 - i * 0.18, i % 2 ? '#ff5a1c' : '#c2260e'); }
  oval(g, -1, 0, 12, 8.6, '#4a1410'); oval(g, -1, 0, 10, 6.8, '#d93a12'); oval(g, -2, -2.6, 6, 2.4, '#ff9a4a'); oval(g, 14, 0, 7.4, 8, '#4a1410'); for (const s of [-1, 1]) { oval(g, 15, s * 5, 5, 4.6, '#ffc21a'); oval(g, 16.4, s * 5.4, 2, 2, '#4a1410'); }
  if (draw > 0) { g.globalAlpha = 0.35 + 0.3 * sin(t * 40); oval(g, 25, 0, 9 * draw, 8 * draw, '#ff8a1f'); g.globalAlpha = 1; oval(g, 24, 0, 4.6 * draw, 4 * draw, '#ffe27a'); }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The same creatures in other colors: they burn on the volcano and freeze on the ice. clime says which look is being painted.
const CLIMES = {
  hot: {
    '#3c2a3f': '#2a0f0a', '#d9b98a': '#ffb01f', '#4a3350': '#7a1a0c', '#7d6184': '#ff6a1f', '#5a4060': '#b32a0e', '#2a1b2c': '#1c0906',
    '#1d3f8a': '#1f1413', '#3f74d6': '#4a2a26', '#8f1414': '#8a2205', '#e23a2a': '#ff7a14', '#cfc9bd': '#d9480f', '#fffdf5': '#ffc83a', '#f6c39a': '#b5563a', '#d98e5f': '#7a2f1e', '#f2b68a': '#b5563a', '#ee8f72': '#ff5a2a', '#e9e4d6': '#ffe27a', '#a01818': '#ffe27a', '#b9c2cd': '#ff8a3a', '#3a2415': '#140a09', '#6b4526': '#3a201c',
    '#716d64': '#241715', '#a5a196': '#4f3834', '#5b5852': '#1c100f', '#8d897f': '#3d2a27', '#bab5aa': '#6b4c46', '#b5b0a5': '#6b4c46', '#918d83': '#8a2a0c', '#cbc6ba': '#c2481a', '#aaa59a': '#5a403b', '#a39f95': '#4f3834', '#a8a399': '#6b4c46', '#c4bfb3': '#ff8a1f',
    '#ff7fc0': '#ff5a14', '#b83e86': '#9a2205', '#d8f6ff': '#ffb84a', '#8fc3ea': '#e0520f', '#ffc84f': '#ff3a10', '#e8a13a': '#a81f05', '#ffe45c': '#fff0a0', '#ff9a9a': '#ff6a3a',
  },
  ice: {
    '#1d3f8a': '#2f6f96', '#3f74d6': '#7cc8e8', '#8f1414': '#3f86b8', '#e23a2a': '#d4f1ff', '#cfc9bd': '#8fc4de', '#fffdf5': '#f2fcff', '#f6c39a': '#cfe3f2', '#d98e5f': '#86aecb', '#f2b68a': '#cfe3f2', '#ee8f72': '#8fb6e6', '#a01818': '#1a5fae', '#3a2415': '#24506e', '#6b4526': '#4a86a8', '#2a1a10': '#24506e', '#5e3a1c': '#5b93b3', '#b9c2cd': '#e6f8ff',
    '#716d64': '#6da3c2', '#a5a196': '#a9d6ea', '#5b5852': '#5b8fae', '#8d897f': '#84b6d0', '#bab5aa': '#c4e6f4', '#b5b0a5': '#c4e6f4', '#918d83': '#84b6d0', '#cbc6ba': '#e2f5fc', '#aaa59a': '#b8e0f0', '#a39f95': '#a9d6ea', '#a8a399': '#a9d6ea', '#c4bfb3': '#d8f1fb', '#66625a': '#4f86a6',
    '#ff7fc0': '#6fc2f0', '#b83e86': '#2f7fb8', '#ffc84f': '#f4fbff', '#e8a13a': '#a4cfe6', '#ffe45c': '#eafcff', '#f9cfa8': '#dfeefa', '#ff9a9a': '#9fc6f5', '#f3b48c': '#cfe3f2', '#d8f6ff': '#c4ecff', '#8fc3ea': '#5fa8d8',
  },
};
let clime = null;
const tone = c => (clime && CLIMES[clime][c]) || c, dressed = (map, paint) => { clime = MAPS[map].weather === 'lava' ? 'hot' : MAPS[map].ice ? 'ice' : null; paint(); clime = null; };
const GLITTER = { hot: ['#ffd23c', '#ff7a14', '#ff3a10'], ice: ['#ffffff', '#a8e4ff', '#6fc2f0'], null: ['#ffe45c', '#ff9ce0', '#fff'] }, glitter = map => GLITTER[MAPS[map].weather === 'lava' ? 'hot' : MAPS[map].ice ? 'ice' : null];
function paintSpider(g, a, t, pose = {}) {
  const { bx = 0, by = 0, climb = 0, crouch = 0, fly = 0 } = pose;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const an = (0.45 + i * 0.52) * s, sw = a.moving ? sin(a.step * 1.1 + i * 1.9 + (s > 0 ? 3 : 0)) * 0.16 : sin(t * 1.5 + i) * 0.03;
    // While climbing the feet reach out and pull in by turns. In the air the front pairs stretch forward and the back pairs trail.
    const grip = climb * (0.5 + 0.5 * sin(a.step * 1.5 + i * 2.1 + (s > 0 ? 1.6 : 0))), k = (fly ? (i < 2 ? 0.3 + i * 0.28 : 2.35 + (i - 2) * 0.35) * s : an + sw * (1 + climb)), len = 50 * (1 - 0.3 * grip + 0.12 * fly - 0.12 * crouch), knee = 27 * (1 + 0.16 * crouch + 0.1 * climb);
    const kx = cos(k) * knee + bx * 1.35, ky = sin(k) * knee + by * 1.35, fx = cos(k + 0.1 * s) * len, fy = sin(k + 0.1 * s) * len;
    g.strokeStyle = tone('#3c2a3f'); g.lineWidth = 5; g.beginPath(); g.moveTo(cos(k) * 8 + bx, sin(k) * 8 + by); g.lineTo(kx, ky); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    g.strokeStyle = tone('#d9b98a'); g.lineWidth = 2.4; g.beginPath(); g.moveTo(kx * 0.96, ky * 0.96); g.lineTo(kx * 1.06, ky * 1.06); g.stroke();
  }
  g.translate(bx, by);
  oval(g, -17, 0, 21, 18, tone('#4a3350')); oval(g, -17, 0, 14, 7, tone('#d9b98a')); oval(g, -17, 0, 9, 3.4, tone('#4a3350')); oval(g, -22, -9, 8, 3, tone('#7d6184'), -0.3);
  oval(g, 9, 0, 12, 10, tone('#5a4060'));
  for (const s of [-1, 1]) { oval(g, 16, s * 3.2, 2.4, 2.4, tone('#fff')); oval(g, 16.8, s * 3.2, 1.3, 1.3, tone('#111')); oval(g, 13, s * 6.6, 1.5, 1.5, tone('#fff')); g.strokeStyle = tone('#2a1b2c'); g.lineWidth = 3; g.beginPath(); g.moveTo(19, s * 4); g.lineTo(25, s * 2); g.stroke(); }
}

function paintBeetle(g, a, t) {
  g.lineCap = 'round'; g.strokeStyle = '#10302f'; g.lineWidth = 4.5;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const sw = a.moving ? sin(a.step * 1.2 + i * 2 + (s > 0 ? 3 : 0)) * 4 : 0, x = 9 - i * 12; g.beginPath(); g.moveTo(x, s * 12); g.lineTo(x + 5 - i * 4 + sw / 2, s * 23); g.lineTo(x + 7 - i * 9 + sw, s * 31); g.stroke(); }
  g.strokeStyle = '#0c2423'; g.lineWidth = 5; g.beginPath(); g.moveTo(22, 0); g.quadraticCurveTo(38, 2, 41, -9); g.stroke();
  oval(g, 20, 0, 9, 9, '#0f2f2e'); oval(g, 10, 0, 11, 17, '#14524d'); oval(g, 11, -6, 6, 5, '#2f8d80');
  oval(g, -9, 0, 23, 20, '#0f4a46'); oval(g, -9, -1.5, 20, 17, '#1b7a6e'); oval(g, -13, -8, 11, 4.5, '#6fd8bd', -0.2); oval(g, -15, 8, 9, 3, '#38a694', 0.2);
  g.strokeStyle = '#0c2f2d'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, 0); g.lineTo(-32, 0); g.stroke();
  for (const s of [-1, 1]) oval(g, 24, s * 6, 2, 2, '#ffe27a');
}
function paintWasp(g, a, t, dead) {
  g.lineCap = 'round'; g.strokeStyle = '#2a1a10'; g.lineWidth = 1.6;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(3 - i * 3, s * 3); g.lineTo(-3 - i * 5, s * 9); g.stroke(); }
  g.fillStyle = '#ffc21a'; g.beginPath(); g.moveTo(-4, 0); g.quadraticCurveTo(-9, 9, -18, 5); g.quadraticCurveTo(-26, 2, -31, 0); g.quadraticCurveTo(-26, -2, -18, -5); g.quadraticCurveTo(-9, -9, -4, 0); g.fill();
  g.strokeStyle = '#2a1a10'; g.lineWidth = 2.8; for (const [x, h] of [[-9, 5], [-14.5, 5], [-20, 3.4]]) { g.beginPath(); g.ellipse(x, 0, 1.2, h, 0, -1.5, 1.5); g.stroke(); }
  g.lineWidth = 1.6; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-36, 0); g.stroke();
  oval(g, 2, 0, 7, 5.4, '#2a1a10'); oval(g, 2, -2, 4, 1.8, '#ffc21a'); oval(g, 11, 0, 4.6, 5.4, '#ffc21a'); for (const s of [-1, 1]) { oval(g, 12.6, s * 3.2, 2.2, 1.9, '#7a1d12'); g.lineWidth = 1.2; g.beginPath(); g.moveTo(14, s * 1.6); g.quadraticCurveTo(18, s * 5, 22, s * 5); g.stroke(); }
  const flap = dead ? 0.5 : 0.5 + sin(t * 70 + (a.id || 0)) * 0.5;
  for (const s of [-1, 1]) for (const k of [0, 1]) { g.save(); g.rotate(s * (1.95 + flap * 0.35 + k * 0.42)); g.globalAlpha = dead ? 0.5 : 0.62; oval(g, 15 - k * 3, 0, 14 - k * 3, 4.6 - k, '#fdf6e4'); g.strokeStyle = '#c39a5a'; g.lineWidth = 0.7; g.stroke(); g.restore(); }
}
const paintWings = (g, t, id) => { const flap = 0.5 + sin(t * 60 + id) * 0.5; for (const s of [-1, 1]) for (const k of [0, 1]) { g.save(); g.rotate(s * (1.9 + flap * 0.4 + k * 0.4)); g.globalAlpha = 0.7; oval(g, 17 - k * 3, 0, 16 - k * 3, 5.2 - k, '#fdf9ec'); g.strokeStyle = '#a99a84'; g.lineWidth = 0.8; g.stroke(); g.restore(); } };
// Walls and towers. A half-built one is lower, with loose crumbs around it.
// Booby traps, flat on the ground. Thorns and sap shrink as they wear down.
function paintTrap(g, b, t, water) {
  const skin = SKIN[b.team], r = rng(b.seed * 1e9), R = b.r, q = 0.35 + 0.65 * b.done, w = b.done < 1 ? 1 : 0.6 + 0.4 * b.hp / b.maxHp; g.save(); g.translate(b.x, b.y); g.scale(q, q); g.lineCap = 'round'; g.lineJoin = 'round';
  if (b.kind === 'net') paintNet(g, b, t, water);
  else if (b.kind === 'thorns') {
    oval(g, 2, 5, R * w * 1.05, R * w * 0.9, 'rgba(60,30,10,.28)');
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + r(), L = R * w, x0 = cos(a) * L, y0 = sin(a) * L * 0.86, x1 = cos(a + 2.1 + r()) * L, y1 = sin(a + 2.1 + r()) * L * 0.86, cx = (r() - 0.5) * L * 0.9, cy = (r() - 0.5) * L * 0.9;
      for (const [lw, c] of [[5.5, '#3c2413'], [3.4, i % 3 ? '#7a4a26' : '#5f7a2c']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke(); }
      for (let n = 1; n < 7; n++) { const p = n / 7, m = 1 - p, x = m * m * x0 + 2 * m * p * cx + p * p * x1, y = m * m * y0 + 2 * m * p * cy + p * p * y1, tx = 2 * m * (cx - x0) + 2 * p * (x1 - cx), ty = 2 * m * (cy - y0) + 2 * p * (y1 - cy), l = Math.hypot(tx, ty) || 1, s = n % 2 ? 1 : -1; g.fillStyle = '#f3dfb4'; g.strokeStyle = '#3c2413'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - tx / l * 2.8, y - ty / l * 2.8); g.lineTo(x - ty / l * 10 * s, y + tx / l * 10 * s - 2); g.lineTo(x + tx / l * 2.8, y + ty / l * 2.8); g.closePath(); g.stroke(); g.fill(); }
    }
    for (let i = 0; i < 3; i++) oval(g, (r() - 0.5) * R * w, (r() - 0.5) * R * w, 3.6, 3.4, '#d6324a');
  } else if (b.kind === 'sap') {
    const blob = (m, dy, c) => { const e = rng(b.seed * 1e9 + 5); g.fillStyle = c; g.beginPath(); const P = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, d = R * w * m * (0.84 + e() * 0.3); return [cos(a) * d, sin(a) * d * 0.84 + dy]; }); P.forEach((p, i) => { const n = P[(i + 1) % 10], x = (p[0] + n[0]) / 2, y = (p[1] + n[1]) / 2; i ? g.quadraticCurveTo(p[0], p[1], x, y) : g.moveTo(x, y); }); const n = P[1]; g.quadraticCurveTo(P[0][0], P[0][1], (P[0][0] + n[0]) / 2, (P[0][1] + n[1]) / 2); g.fill(); };
    blob(1.1, 3, 'rgba(70,34,6,.4)'); blob(1.04, 0, '#a85a08'); blob(0.92, -1.5, '#e8920f'); blob(0.62, -3, '#ffc04a');
    for (let i = 0; i < 5; i++) { const x = (r() - 0.5) * R * 1.1 * w, y = (r() - 0.5) * R * 0.9 * w, z = 2 + r() * 3; oval(g, x, y, z, z * 0.9, 'rgba(255,236,180,.6)'); oval(g, x + 0.6, y + 0.7, z * 0.62, z * 0.55, '#f0a22a'); }
    oval(g, -R * 0.34 * w, -R * 0.36 * w, 9 * w, 3.4 * w, 'rgba(255,255,255,.75)', -0.5);
  } else if (b.kind === 'twig') {
    // Bent down and tied while set, whipping upright for a moment, then slowly bending back
    const since = t - (b.sprung ?? -99), up = since < 0.16 ? since / 0.16 : since < 0.7 ? 1 : max(0, 1 - (since - 0.7) / 11.3), sway = since < 1.4 ? sin(since * 34) * 7 * (1.4 - since) : 0, tx = 30 - 24 * up + sway, ty = 7 - 60 * up;
    oval(g, 4, 6, 34, 13, 'rgba(60,30,10,.3)'); for (let i = 0; i < 7; i++) oval(g, -24 + (r() - 0.5) * 16, 3 + (r() - 0.5) * 10, 4 + r() * 3, 3 + r() * 2, ['#8a5a30', '#a59ba3', '#c58a45'][i % 3]);
    for (const [lw, c] of [[8, '#3c2413'], [5.2, '#8c5a2e'], [1.8, '#c99355']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(-24, 3); g.quadraticCurveTo(-18, -38 - 12 * up, tx, ty); g.stroke(); }
    g.save(); g.translate(tx, ty); g.rotate(0.5 - up * 1.8); leafShape(g, 0, 17, 6, '#7cc04a', '#3f7a22'); g.restore();
    if (up < 0.05) { g.strokeStyle = '#f3dfb4'; g.lineWidth = 2; g.beginPath(); g.moveTo(tx - 1, ty); g.lineTo(27, 13); g.moveTo(20, 13); g.lineTo(34, 13); g.stroke(); g.fillStyle = '#5b3115'; g.fillRect(24, 10, 6, 8); }
  } else {
    const p = 1 + sin(t * 2.4 + b.id) * 0.035; oval(g, 5, 9, R * 1.15, R * 0.66, 'rgba(60,30,10,.35)'); oval(g, 0, 9, R * 0.5, R * 0.34, '#d9c7a0');
    for (const [x, y, z] of [[-15, 8, 0.36], [16, 6, 0.42], [0, 0, 1]]) { oval(g, x, y, R * z * p, R * z * 0.92 * p, '#8f7a5c'); oval(g, x - z, y - 1.6 * z, R * z * 0.92 * p, R * z * 0.83 * p, '#ece0c4'); oval(g, x - R * z * 0.28, y - R * z * 0.34, R * z * 0.42, R * z * 0.26, '#fffaf0', -0.4); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * 0.5, d = R * (0.35 + r() * 0.35); oval(g, cos(a) * d, sin(a) * d * 0.85, 2 + r(), 1.6 + r(), '#a98f68'); } oval(g, 1, -3, 4, 3, '#5e6d2a'); oval(g, 1, -3, 2.4, 1.7, '#2f3812');
  }
  oval(g, -R * 0.8, R * 0.66, 4.4, 4, '#2b170c'); oval(g, -R * 0.8, R * 0.66, 3, 2.7, skin.dot); g.restore();
}
function paintBuild(g, b, t) {
  const skin = SKIN[b.team], r = rng(b.seed * 1e9), q = 0.35 + 0.65 * b.done, R = b.r; g.save(); g.translate(b.x, b.y);
  if (b.done < 1) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; oval(g, cos(a) * (R + 6), sin(a) * (R + 4), 2.6, 2, '#8a5122'); }
  if (b.kind === 'wall') {
    const z = R / 17; oval(g, 4 * z, 7 * z, R * 1.12, R * 0.95, 'rgba(70,34,10,.4)'); oval(g, 0, 2, R * 1.08, R * 0.95, '#8a5228'); oval(g, -1, -7 * q * z, R * 0.96, R * 0.8, '#b9763c'); oval(g, -3 * z, -10 * q * z, R * 0.7, R * 0.52, '#d99a5a');
    for (let i = 0; i < 10 * z; i++) { const a = r() * TAU, d = r() * R * 0.8; oval(g, cos(a) * d, sin(a) * d * 0.8 - 6 * q * z, 2 + r() * 2.6, 1.6 + r() * 2, ['#a59ba3', '#e6bd85', '#7d4b24', '#cfc6c9'][floor(r() * 4)]); }
    oval(g, 0, -11 * q * z, 3.4 * z, 2.6 * z, skin.dot);
  } else {
    const h = 58 * q; oval(g, 9, 9, R * 1.35, R * 0.95, 'rgba(70,34,10,.4)'); oval(g, 0, 4, R * 1.22, R * 0.86, '#8a5228');
    const cone = (l, w, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(-R * l, 5); g.quadraticCurveTo(-R * 0.62 * l, -h * 0.5, -R * 0.55 * l, -h); g.lineTo(R * 0.55 * w, -h); g.quadraticCurveTo(R * 0.62 * w, -h * 0.5, R * w, 5); g.quadraticCurveTo(0, 17, -R * l, 5); g.fill(); };
    cone(1, 1, '#a9672f'); cone(1, 0.25, '#cf8f50'); for (let i = 0; i < 9; i++) oval(g, (r() - 0.5) * R * 1.2, -r() * h * 0.85, 2 + r() * 2, 1.6 + r() * 1.6, i % 2 ? '#7d4b24' : '#eebd80');
    oval(g, 0, -h, R * 0.66, R * 0.42, '#7a4520'); oval(g, 0, -h - 1, R * 0.52, R * 0.31, b.done < 1 ? '#3a200f' : '#a5e01f'); if (b.done >= 1) oval(g, -3 + sin(t * 2 + b.id) * 2, -h - 3, 4, 1.8, '#f3ffc0');
    g.strokeStyle = '#5b3115'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(R * 0.55, -h + 2); g.lineTo(R * 0.55, -h - 26); g.stroke(); g.fillStyle = skin.dot; g.beginPath(); g.moveTo(R * 0.55, -h - 27); g.lineTo(R * 0.55 + 19, -h - 20 + sin(t * 3 + b.id) * 2); g.lineTo(R * 0.55, -h - 12); g.fill();
  }
  g.restore();
}
// Chambers that stand beside the nest. They fill up and gain parts with every level, and rise out of the ground while being dug.
function paintHouse(g, b, lv, t) {
  const skin = SKIN[b.team], r = rng(b.seed * 1e9), R = b.r, q = 0.3 + 0.7 * b.done, n = max(1, lv); g.save(); g.translate(b.x, b.y);
  const line = (w, col, ...p) => { g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
  oval(g, 6, 9, R * 1.2, R * 0.98, 'rgba(70,34,10,.4)'); oval(g, 0, 3, R * 1.14, R * 0.96, '#8a5228'); oval(g, -1, 0, R * 1.06, R * 0.86, '#a9672f');
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = R * (0.85 + r() * 0.3); oval(g, cos(a) * d, sin(a) * d * 0.85 + 1, 1.6 + r() * 2.8, 1.4 + r() * 2, ['#6e3d18', '#e6bd85', '#c98544', '#7d4b24'][floor(r() * 4)]); }
  if (b.done < 1) { oval(g, 0, 0, R * 0.8 * q, R * 0.6 * q, '#5b3115'); oval(g, 0, 2, R * 0.62 * q, R * 0.44 * q, '#1d0d05'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + t; oval(g, cos(a) * R * 0.95, sin(a) * R * 0.8, 3.4, 2.8, '#d9985a'); } g.restore(); return; }
  if (b.kind === 'den') {
    // A strong dome with a jaw gate, and one row of thorns for each level
    const h = R * (0.72 + 0.12 * n); oval(g, 0, -h * 0.3, R * 0.95, R * 0.8, '#b9763c'); oval(g, -2, -h * 0.55, R * 0.76, R * 0.6, '#d4934f'); oval(g, -5, -h * 0.75, R * 0.45, R * 0.32, '#edba78');
    for (let k = 0; k < n; k++) for (let i = 0; i < 7; i++) { const a = Math.PI * (1.04 + 0.92 * i / 6), d = R * (0.92 - k * 0.24), x = cos(a) * d, y = sin(a) * d * 0.75 - h * (0.22 + k * 0.22); g.fillStyle = '#5b3115'; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + cos(a) * 7, y - 14); g.lineTo(x + 4, y); g.fill(); }
    oval(g, 0, R * 0.42, R * 0.42, R * 0.36, '#5b3115'); oval(g, 0, R * 0.46, R * 0.33, R * 0.28, '#1d0d05');
    for (const s of [-1, 1]) { line(10, '#5b3115', s * R * 0.62, R * 0.1, s * R * 0.72, R * 0.8, s * R * 0.12, R * 0.86); line(6, '#f1d9a8', s * R * 0.62, R * 0.1, s * R * 0.72, R * 0.8, s * R * 0.12, R * 0.86); }
  } else if (b.kind === 'acid') {
    const p = R * (0.6 + 0.09 * n); oval(g, 0, -4, p + 9, p * 0.8 + 7, '#6e3d18'); oval(g, 0, -6, p + 5, p * 0.8 + 3, '#c98544'); oval(g, 0, -4, p, p * 0.76, '#5f8f12'); oval(g, 0, -2, p - 3, p * 0.68, '#a5e01f'); oval(g, -p * 0.3, -p * 0.24, p * 0.36, p * 0.16, '#e6ff8c');
    for (let i = 0; i < 3 + n * 2; i++) { const k = (t * 0.5 + i * 0.37) % 1, x = sin(i * 2.4) * p * 0.6, y = cos(i * 3.1) * p * 0.36 - 2; g.globalAlpha = 1 - k; oval(g, x, y - k * 9, 2 + k * 4.5, 2 + k * 4, '#f3ffc0'); } g.globalAlpha = 1;
    for (let i = 0; i < n * 2; i++) { const s = i % 2 ? 1 : -1, x = s * R * (0.86 - (i > 1 ? 0.26 : 0)), y = -R * (0.3 + (i > 1 ? 0.35 : 0)); oval(g, x, y, 9, 7, '#8a5228'); oval(g, x, y - 9, 6, 9, '#d4934f'); oval(g, x, y - 16, 5, 3, '#a5e01f'); }
  } else if (b.kind === 'nursery') {
    // A mossy bowl of eggs
    oval(g, 0, -5, R * 0.96, R * 0.78, '#7d4b24'); oval(g, 0, -4, R * 0.86, R * 0.68, '#5d7f2c'); oval(g, 0, -2, R * 0.76, R * 0.58, '#86a83e');
    for (let i = 0; i < 3 + n * 4; i++) { const d = R * 0.6 * Math.sqrt((i + 0.4) / (3 + n * 4)), a = i * 2.4, x = cos(a) * d, y = sin(a) * d * 0.7 - 3, w = sin(t * 2 + i) * 0.12; g.save(); g.translate(x, y); g.rotate(w + i); oval(g, 1.5, 2.5, 5.2, 7.4, 'rgba(50,40,10,.4)'); oval(g, 0, 0, 5.2, 7.4, '#fff6df'); oval(g, -1.5, -2.4, 1.6, 2.4, '#fff'); g.restore(); }
    for (let i = 0; i < 5; i++) { const a = Math.PI * (1.1 + 0.8 * i / 4), x = cos(a) * R, y = sin(a) * R * 0.75 - 4; line(3, '#5d7f2c', x, y, x + cos(a) * 4, y - 8, x + cos(a) * 9 + sin(t * 1.6 + i) * 1.6, y - 15); }
  } else {
    // A store that fills with seeds and berries, under a leaf roof
    oval(g, 0, -4, R * 0.98, R * 0.8, '#7d4b24'); oval(g, 0, -2, R * 0.84, R * 0.64, '#3a200f');
    const m = 8 + n * 9; for (let i = 0; i < m; i++) { const d = R * 0.7 * Math.sqrt(1 - i / m), a = i * 2.4, up = i / m * (5 + n * 4), x = cos(a) * d, y = sin(a) * d * 0.7 - up; oval(g, x + 1, y + 2, 6, 4.6, 'rgba(40,20,6,.45)'); if (i % 5 === 4) { oval(g, x, y, 6.2, 6, '#9736a3'); oval(g, x - 2, y - 2, 1.8, 1.5, '#e6b0ee'); } else { oval(g, x, y, 6.4, 4.4, i % 3 ? '#a4cf4f' : '#ffd23c', a); oval(g, x - 1, y - 1.4, 2.4, 1, 'rgba(255,255,255,.55)', a); } }
    g.fillStyle = '#4c8a1c'; g.beginPath(); g.moveTo(-R * 1.05, -R * 0.2); g.quadraticCurveTo(-R * 0.5, -R * 1.35, R * 0.95, -R * 0.75); g.quadraticCurveTo(R * 0.1, -R * 0.45, -R * 1.05, -R * 0.2); g.fill(); line(2.4, '#8cc63a', -R * 1.02, -R * 0.22, -R * 0.2, -R * 0.85, R * 0.9, -R * 0.74);
  }
  line(3, '#5b3115', R * 0.95, 0, R * 0.95, -14, R * 0.95, -30); g.fillStyle = skin.dot; g.beginPath(); g.moveTo(R * 0.95, -31); g.lineTo(R * 0.95 + 17, -24 + sin(t * 3 + b.id) * 2); g.lineTo(R * 0.95, -17); g.fill();
  g.restore();
}
// The pit is always there to see. The antlion itself only shows while it fights.
function paintPit(g, x, y, theme, r0) {
  const R = PIT.r; for (const [m, k] of [[1.08, 0.25], [0.92, 0.3], [0.72, 0.34], [0.5, 0.4], [0.28, 0.6]]) { oval(g, x, y, R * m, R * m * 0.92, `rgba(${theme.dark},${k})`); g.strokeStyle = `rgba(${theme.light},.55)`; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, R * m, R * m * 0.92, 0, 0.3, 2.1); g.stroke(); }
  const r = rng(r0 * 1e9); for (let i = 0; i < 34; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R; oval(g, x + cos(a) * d, y + sin(a) * d * 0.92, 1 + r() * 2.4, 1 + r() * 1.7, theme.grit[i % 5]); } oval(g, x, y, 11, 9, 'rgba(30,12,4,.75)');
}
function paintAntlion(g, a, t) {
  const snap = t - a.biteT < 0.3 ? 0.25 : 0.75; oval(g, -8, 0, 17, 14, '#6b4a2e'); oval(g, -10, -2, 13, 9, '#927049'); for (let i = 0; i < 5; i++) oval(g, -20 + i * 5, (i % 2 ? 6 : -6), 2.4, 2, '#4a3120');
  oval(g, 8, 0, 9, 8, '#7d5937'); for (const s of [-1, 1]) { oval(g, 11, s * 5, 2, 2, '#ffe27a'); g.strokeStyle = '#33200f'; g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); g.moveTo(14, s * 4); g.quadraticCurveTo(28, s * 20 * snap + s * 3, 36, s * 5 * snap); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(25, s * 13 * snap + s * 2); g.lineTo(26, s * 5 * snap); g.stroke(); }
}
function paintMantis(g, a, t) {
  const hit = t - a.biteT < 0.35 ? sin((t - a.biteT) / 0.35 * Math.PI) : 0; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const sw = a.moving ? sin(a.step + i * 2 + s) * 5 : 0; g.strokeStyle = '#3f7a2c'; g.lineWidth = 4; g.beginPath(); g.moveTo(-4 - i * 9, s * 5); g.lineTo(-8 - i * 16 + sw, s * 26); g.lineTo(-16 - i * 20 + sw, s * 42); g.stroke(); }
  oval(g, -32, 0, 30, 11, '#4b8f34'); oval(g, -34, -3, 24, 6, '#86c653'); g.strokeStyle = '#2f6322'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-60, 0); g.lineTo(-6, 0); g.stroke(); oval(g, 8, 0, 20, 5.5, '#5da83f'); oval(g, 8, -1.6, 15, 2, '#a5dc6c');
  for (const s of [-1, 1]) { const ex = 34 + hit * 22, ey = s * (15 - hit * 8); g.strokeStyle = '#4b8f34'; g.lineWidth = 7; g.beginPath(); g.moveTo(19, s * 4); g.lineTo(24 + hit * 8, s * 21); g.lineTo(ex + 6, ey); g.stroke(); g.strokeStyle = '#d5f08a'; g.lineWidth = 3; g.beginPath(); g.moveTo(27 + hit * 9, s * 18); g.lineTo(ex + 5, ey); g.stroke(); g.strokeStyle = '#2f4d1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex + 6, ey); g.lineTo(ex + 14, ey - s * 7); g.stroke(); }
  g.fillStyle = '#79bd4b'; g.beginPath(); g.moveTo(26, -10); g.lineTo(42, 0); g.lineTo(26, 10); g.quadraticCurveTo(22, 0, 26, -10); g.fill(); for (const s of [-1, 1]) { oval(g, 28, s * 9, 4.6, 4, '#ffe27a'); oval(g, 29.5, s * 9.4, 1.6, 1.6, '#1a1208'); g.strokeStyle = '#3f7a2c'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(38, s * 2); g.quadraticCurveTo(50, s * 7, 60, s * 15); g.stroke(); }
}
// Drawn from the tail to the head, in world space.
function paintCentipede(g, a, x, y, t) {
  const P = [[x, y], ...a.tail]; g.lineCap = 'round';
  for (let i = P.length - 1; i > 0; i--) { const [px, py] = P[i], [qx, qy] = P[i - 1], an = Math.atan2(qy - py, qx - px) || a.a, r = 13 * (i > 7 ? 1.25 - i * 0.055 : 1); oval(g, px + 6, py + 9, r * 1.1, r * 0.9, 'rgba(50,24,10,.35)'); g.save(); g.translate(px, py); g.rotate(an); for (const s of [-1, 1]) { const sw = sin(t * 11 - i * 0.9 + (s > 0 ? 1.6 : 0)) * 5; g.strokeStyle = '#f0a02c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, s * 8); g.lineTo(sw * 0.4 + 2, s * 18); g.lineTo(sw - 3, s * 25); g.stroke(); } oval(g, 0, 0, r * 0.95, r, '#5a1c14'); oval(g, 1, 0, r * 0.7, r * 0.8, i % 2 ? '#a83a22' : '#8f2d1c'); oval(g, 1, -r * 0.4, r * 0.4, r * 0.16, '#e98a5c'); g.restore(); }
  g.save(); g.translate(x, y); g.rotate(a.a); oval(g, 0, 0, 15, 14, '#5a1c14'); oval(g, 1, 0, 12, 11, '#c8482a'); for (const s of [-1, 1]) { oval(g, 7, s * 6, 2.6, 2.6, '#ffe27a'); g.strokeStyle = '#2b0f08'; g.lineWidth = 4; g.beginPath(); g.moveTo(12, s * 7); g.quadraticCurveTo(24, s * 10, 23, s * 2); g.stroke(); g.strokeStyle = '#f0a02c'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, s * 3); g.quadraticCurveTo(26, s * 10, 38, s * 17 + sin(t * 6 + s) * 4); g.stroke(); } g.restore();
}
// ---- Bugs that join a colony. Each faces right and wears the colony's colour.
const sash = (g, x, w, h, skin) => { oval(g, x, 0, w + 1.6, h + 1.6, '#fff'); oval(g, x, 0, w, h, skin.dot); };
function flaps(g, a, t, x, L, W, speed) { const f = sin(t * speed + (a.id || 0)) * 0.3; for (const s of [-1, 1]) { g.save(); g.translate(x, s * 3); g.rotate(s * (1.95 + f)); g.globalAlpha *= 0.7; oval(g, L * 0.55, 0, L * 0.6, W, '#fdfaf0'); g.strokeStyle = '#b9a77e'; g.lineWidth = 0.8; g.stroke(); g.restore(); } }
function paintBee(g, a, t, skin) {
  g.lineCap = 'round'; g.strokeStyle = '#2a1a10'; g.lineWidth = 2; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(5 - i * 5, s * 7); g.lineTo(2 - i * 7, s * 14); g.stroke(); }
  oval(g, -9, 0, 15, 12, '#2a1a10'); g.save(); g.beginPath(); g.ellipse(-9, 0, 15, 12, 0, 0, TAU); g.clip(); g.fillStyle = '#ffc21a'; g.fillRect(-13, -14, 6.5, 28); g.fillRect(-1, -14, 6, 28); g.fillStyle = '#fff6df'; g.fillRect(-26, -14, 6, 28); g.restore();
  oval(g, 7, 0, 9.5, 9.5, '#ffb80f'); oval(g, 5, -3.5, 5, 3, '#ffe07a'); sash(g, 4, 3, 5, skin); oval(g, 16, 0, 5.5, 6, '#2a1a10'); for (const s of [-1, 1]) { oval(g, 18, s * 3, 1.7, 1.7, '#fff'); g.lineWidth = 1.4; g.strokeStyle = '#2a1a10'; g.beginPath(); g.moveTo(20, s * 2); g.quadraticCurveTo(25, s * 4, 26, s * 8); g.stroke(); if (a.carry) oval(g, -4, s * 13, 5, 4, '#ffd23c'); }
  flaps(g, a, t, 3, 22, 7, 60);
}
function paintFly(g, a, t, skin) {
  g.lineCap = 'round'; g.strokeStyle = '#20242a'; g.lineWidth = 1.5; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(4 - i * 4, s * 4); g.lineTo(3 - i * 7, s * 10); g.stroke(); }
  oval(g, -8, 0, 9, 6.5, '#2f3f4a'); oval(g, -9, -2, 6, 2.6, '#5fb0a0'); oval(g, 3, 0, 6.5, 6, '#3a4650'); sash(g, 0, 2.2, 4.4, skin); oval(g, 11, 0, 4, 5, '#20242a'); for (const s of [-1, 1]) { oval(g, 12, s * 4, 4, 3.6, '#c4302a'); oval(g, 13, s * 4.6, 1.3, 1, '#ffb0a4'); if (a.carry) oval(g, -2, s * 9, 3.6, 3, '#ffd23c'); }
  flaps(g, a, t, 0, 17, 5, 70);
}
function paintFlutter(g, a, t, skin) {
  const f = 0.55 + 0.45 * Math.abs(cos(t * 7 + a.id)); g.globalAlpha *= 0.96;
  for (const s of [-1, 1]) { g.save(); g.scale(1, s * f); for (const [m, c] of [[1, '#4b2a86'], [0.84, '#b98af5']]) { g.fillStyle = c; g.beginPath(); g.moveTo(5, 1); g.bezierCurveTo(8, 14 * m, 24 * m, 40 * m, 9, 36 * m); g.bezierCurveTo(-3, 33 * m, -2, 12, 0, 1); g.fill(); g.beginPath(); g.moveTo(-1, 1); g.bezierCurveTo(-8, 8, -30 * m, 17 * m, -22 * m, 28 * m); g.bezierCurveTo(-14, 33 * m, -4, 16, 1, 1); g.fill(); } oval(g, 10, 26, 3.6, 4.4, '#ffe27a'); oval(g, -14, 21, 3.2, 3.6, '#ffd0f0'); g.restore(); }
  oval(g, 0, 0, 13, 3.4, '#2b1a3c'); sash(g, 2, 2, 3.2, skin); oval(g, 13, 0, 3.6, 3.4, '#2b1a3c'); g.strokeStyle = '#2b1a3c'; g.lineWidth = 1.3; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(15, s); g.quadraticCurveTo(21, s * 3, 24, s * 8); g.stroke(); oval(g, 24, s * 8, 1.4, 1.4, '#2b1a3c'); }
}
function paintFirefly(g, a, t, skin) {
  const k = 0.7 + 0.3 * sin(t * 3 + (a.id || 0)); g.globalAlpha *= 1; g.save(); g.globalAlpha *= 0.35 * k; oval(g, -14, 0, 17, 15, '#f4ff7a'); g.restore();
  g.lineCap = 'round'; g.strokeStyle = '#2b2016'; g.lineWidth = 1.6; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(4 - i * 4, s * 4); g.lineTo(2 - i * 6, s * 10); g.stroke(); }
  oval(g, -13, 0, 9, 7, '#d8ff3e'); oval(g, -14, -2, 5, 3, '#fbffd0'); oval(g, -2, 0, 11, 7, '#3b2a1c'); oval(g, -3, -2.5, 8, 2, '#6d5136'); sash(g, 4, 2.4, 4.6, skin); oval(g, 10, 0, 5, 5.5, '#c8452c'); for (const s of [-1, 1]) { oval(g, 12.5, s * 2.8, 1.5, 1.5, '#fff'); g.lineWidth = 1.2; g.beginPath(); g.moveTo(14, s * 2); g.quadraticCurveTo(19, s * 4, 21, s * 9); g.stroke(); }
  flaps(g, a, t, 1, 18, 5, 46);
}
function paintLadybug(g, a, t, skin) {
  g.lineCap = 'round'; g.strokeStyle = '#1c1418'; g.lineWidth = 3; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const w = a.moving ? sin(a.step * 1.4 + i * 2 + s) * 3 : 0; g.beginPath(); g.moveTo(7 - i * 7, s * 11); g.lineTo(7 - i * 9 + w, s * 18); g.stroke(); }
  oval(g, 13, 0, 6.5, 8, '#1c1418'); for (const s of [-1, 1]) { oval(g, 15, s * 4.4, 2.4, 2, '#fff'); g.lineWidth = 1.4; g.beginPath(); g.moveTo(18, s * 2); g.lineTo(23, s * 6); g.stroke(); }
  oval(g, -3, 0, 17, 15, '#a01c14'); oval(g, -3, -1, 15.5, 13.5, '#e23a26'); oval(g, -6, -7, 8, 3, '#ff8a72', -0.2); g.lineWidth = 1.8; g.beginPath(); g.moveTo(13, 0); g.lineTo(-19, 0); g.stroke(); for (const [x, y, r] of [[5, 6.5, 3], [-5, 8, 3.2], [-13, 4.6, 2.6], [5, -6.5, 3], [-5, -8, 3.2], [-13, -4.6, 2.6]]) oval(g, x, y, r, r, '#1c1418');
  oval(g, -3, 0, 6.6, 6.6, '#fff'); g.fillStyle = '#e23a26'; g.fillRect(-7.5, -1.5, 9, 3); g.fillRect(-4.5, -4.5, 3, 9); sash(g, 9, 2, 5, skin);
}
function paintBomber(g, a, t, skin) {
  const drop = t - a.biteT < 0.3 ? sin((t - a.biteT) / 0.3 * Math.PI) : 0; g.lineCap = 'round'; g.strokeStyle = '#5a2408'; g.lineWidth = 2.4;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(9 - i * 7, s * 7); g.lineTo(9 - i * 10, s * 13); g.lineTo(4 - i * 11, s * 17); g.stroke(); }
  flaps(g, a, t, 0, 30, 8, 55); oval(g, -23 - drop * 4, 0, 6 + drop * 3, 5 + drop * 3, '#7fb512'); oval(g, -24 - drop * 4, -1.5, 3, 2, '#efffa8');
  oval(g, -9, 0, 17, 11.5, '#c9571a'); g.strokeStyle = '#7c300c'; g.lineWidth = 1.6; for (const x of [-20, -14, -8]) { g.beginPath(); g.moveTo(x, -8); g.quadraticCurveTo(x - 3, 0, x, 8); g.stroke(); }
  // Its wing cases stand open in flight
  for (const s of [-1, 1]) { g.save(); g.translate(4, s * 5); g.rotate(-s * 0.5); oval(g, -13, s * 5, 17, 7.5, '#122650'); oval(g, -13, s * 4.4, 15, 5.8, '#2b56a8'); oval(g, -9, s * 2.6, 8, 1.8, '#8fbcff'); g.restore(); }
  oval(g, 9, 0, 8, 8.5, '#d9651f'); oval(g, 8, -3, 4.5, 2.6, '#ffb070'); sash(g, 6, 3, 5, skin); oval(g, 18, 0, 6, 5.6, '#c9571a');
  for (const s of [-1, 1]) { oval(g, 20, s * 3.4, 1.9, 1.9, '#1a0d06'); g.strokeStyle = '#5a2408'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(22, s * 2); g.quadraticCurveTo(29, s * 4, 32, s * 10); g.stroke(); }
}
// The exploding ant: a rusty ant with a swollen belly of yellow goo. It balloons and shakes before it bursts.
function paintPopper(g, a, t, skin) {
  const q = a.fuse ? clamp(1 - (a.fuse - t) / BOOM.fuse, 0, 1) : 0, jig = q * sin(t * 70) * 1.6, z = 1 + q * 0.55 + (q ? 0 : 0.03 * sin(t * 5 + (a.id || 0))); g.lineCap = 'round'; g.strokeStyle = '#5a1f0c'; g.lineWidth = 2;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const sw = a.moving ? sin(a.step + (i % 2 ? Math.PI : 0) + (s > 0 ? Math.PI : 0)) * 3 : 0; g.beginPath(); g.moveTo(5 - i * 3, s * 3); g.lineTo(9 - i * 8 + sw * 0.5, s * 10); g.lineTo(12 - i * 12 + sw, s * 16); g.stroke(); }
  g.save(); g.translate(-13 - q * 3, jig); g.scale(z, z); oval(g, 0, 0, 13.5, 11, '#8c2f12'); oval(g, 0, 0, 12, 9.6, q > 0.5 ? '#fff08a' : '#ffc928'); oval(g, -1, 2.5, 9, 5.5, '#f39a12');
  g.strokeStyle = '#a13a14'; g.lineWidth = 2; for (const x of [-7, 0, 7]) { const h = Math.sqrt(1 - x * x / 160) * 9.4; g.beginPath(); g.moveTo(x, -h); g.quadraticCurveTo(x - 3, 0, x, h); g.stroke(); } oval(g, 2, -4.5, 4.5, 2, '#fff9d2'); g.restore();
  oval(g, 1, 0, 3, 2.6, '#8c2f12'); oval(g, 6, 0, 6, 4.6, '#b5441a'); oval(g, 6, -1.4, 3.6, 1.6, '#e8834a'); sash(g, 5, 2.4, 3.6, skin); oval(g, 14, 0, 5.6, 5.4, '#b5441a'); oval(g, 13.5, -1.8, 3, 1.6, '#e8834a');
  for (const s of [-1, 1]) { oval(g, 16, s * 3.2, 1.5, 1.7, '#1a0d06'); g.strokeStyle = '#5a1f0c'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(18, s * 1.8); g.lineTo(22, s * 6); g.lineTo(28, s * 7); g.stroke(); }
}
// The scorpion, won in the campaign: the tail arches over its back and whips forward when it strikes.
function paintScorpion(g, a, t, skin) {
  const q = t - a.biteT < 0.32 ? sin((t - a.biteT) / 0.32 * Math.PI) : 0, sway = sin(t * 1.8 + (a.id || 0)) * 2 * (1 - q); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#4a1d12'; g.lineWidth = 2.6;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const sw = a.moving ? sin(a.step * 1.1 + i * 1.7 + (s > 0 ? 3 : 0)) * 3 : 0, x = 9 - i * 6; g.beginPath(); g.moveTo(x, s * 6); g.lineTo(x + 5 - i * 4 + sw * 0.5, s * 15); g.lineTo(x + 6 - i * 7 + sw, s * 22); g.stroke(); }
  for (const s of [-1, 1]) {
    g.strokeStyle = '#4a1d12'; g.lineWidth = 5; g.beginPath(); g.moveTo(12, s * 6); g.lineTo(20, s * 15); g.lineTo(29, s * 13); g.stroke(); g.strokeStyle = '#a8452a'; g.lineWidth = 2.6; g.stroke();
    g.save(); g.translate(33, s * 12); g.rotate(-s * (0.15 + q * 0.3)); oval(g, 0, 0, 8, 5.4, '#4a1d12'); oval(g, 0, 0, 6.6, 4, '#c25a34'); oval(g, -1, -1.2, 3.4, 1.3, '#f0a072');
    g.strokeStyle = '#4a1d12'; g.lineWidth = 3; g.beginPath(); g.moveTo(5, -3); g.quadraticCurveTo(13, -5, 15, -s * 0.5); g.moveTo(5, 3); g.quadraticCurveTo(13, 5, 15, 1.5); g.stroke(); g.restore();
  }
  for (let i = 4; i >= 0; i--) { const x = -16 + i * 5.4, h = 7 + i * 0.9; oval(g, x, 0, 6.4, h + 1.4, '#4a1d12'); oval(g, x, 0, 5, h, i % 2 ? '#a8452a' : '#b9502f'); oval(g, x + 0.5, -h * 0.4, 3, h * 0.24, '#e88a5c'); }
  oval(g, 11, 0, 9, 9, '#4a1d12'); oval(g, 11, 0, 7.6, 7.6, '#c25a34'); oval(g, 10, -3, 4.4, 2, '#f0a072'); for (const s of [-1, 1]) oval(g, 15, s * 2.6, 1.7, 1.7, '#ffe27a'); sash(g, -3, 3, 6, skin);
  // The tail, drawn over the body, with the sting held above the head
  const P = []; for (let i = 0; i <= 6; i++) { const k = i / 6; P.push([-19 - sin(k * Math.PI) * 15 * (1 - q * 0.7) + k * k * (20 + q * 40), sin(k * Math.PI) * (11 * (1 - q * 0.6)) + sway * k]); }
  P.forEach(([x, y], i) => { const r = 5.4 - i * 0.35; oval(g, x + 1.5, y + 3, r, r, 'rgba(50,20,10,.25)'); oval(g, x, y, r + 1.2, r + 1.2, '#4a1d12'); oval(g, x, y, r, r, i % 2 ? '#c25a34' : '#d9683e'); oval(g, x - 1, y - 1.4, r * 0.5, r * 0.3, '#f7b48c'); });
  const [x, y] = P[6]; oval(g, x + 4, y, 5.6, 5, '#4a1d12'); oval(g, x + 4, y, 4.2, 3.6, '#b9e02f'); oval(g, x + 3, y - 1, 1.8, 1, '#f6ffcf'); g.strokeStyle = '#2a0f08'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + 8, y); g.quadraticCurveTo(x + 13, y - 1, x + 15, y + 3); g.stroke();
}
// A bug by itself in the middle of a small canvas, for the menu.
export function bugPortrait(c, type) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.save(); g.translate(c.width / 2, c.height / 2); g.scale(1.7, 1.7); ALLY[type](g, { step: 0, biteT: -9, id: 0 }, 0, SKINS.black); g.restore(); }
const ALLY = {
  scorpion: paintScorpion,
  croaker: (g, a, t, skin) => { g.save(); g.scale(0.82, 0.82); paintFrog(g, a, t); sash(g, -9, 4, 10, skin); g.restore(); },
  drake: (g, a, t, skin) => { paintDragon(g, a, t, a.fire && t < a.fire.at ? 1 - (a.fire.at - t) / FIRE.wind : 0); sash(g, -1, 3, 5.5, skin); },
  blinker: (g, a, t, skin) => { g.save(); g.scale(0.86, 0.86); paintXeno(g, a, t); sash(g, -1, 3, 8, skin); g.restore(); },
  popper: paintPopper,
  bomber: paintBomber,
  bee: paintBee, fly: paintFly, flutter: paintFlutter, firefly: paintFirefly, ladybug: paintLadybug,
  rhino: (g, a, t, skin) => { paintBeetle(g, a, t); const j = t - a.biteT < 0.25 ? 6 : 0; g.lineJoin = 'round'; g.strokeStyle = '#0c2423'; g.lineWidth = 9; g.beginPath(); g.moveTo(20, 0); g.quadraticCurveTo(36 + j, 0, 46 + j, -7); g.stroke(); g.strokeStyle = '#6fd8bd'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(24, -2); g.quadraticCurveTo(36 + j, -2, 43 + j, -7); g.stroke(); sash(g, -4, 5, 15, skin); },
  weaver: (g, a, t, skin, pose) => { g.scale(0.74, 0.74); paintSpider(g, a, t, pose); sash(g, -3, 4, 10, skin); },
  champion: (g, a, t, skin) => { g.scale(0.9, 0.9); paintMantis(g, a, t); sash(g, 6, 4, 8, skin); },
};
const allySprites = new Map();
export function allySprite(type, team) {
  const key = type + team; let c = allySprites.get(key);
  if (!c) { c = make(420, 420); const g = c.getContext('2d'); g.translate(210, 210); g.scale(3, 3); ALLY[type](g, { step: 0, biteT: -9, id: 0 }, 0, SKIN[team]); allySprites.set(key, c); }
  return c;
}
const look = (type, team, age) => (type === 'queen' ? antSprite('major', team, 0, age, 1) : UNITS[type].ally ? allySprite(type, team) : antSprite(type, team, 0, age, 1));
// ---------- the moon's own ----------
function paintRobot(g, a, t, aim = 0) {
  const roll = a.moving ? (a.step * 3) % 6 : 0; for (const s of [-1, 1]) { box(g, -22, s * 19 - 6, 44, 12, 5, '#2b2f3d'); g.strokeStyle = '#596074'; g.lineWidth = 2; for (let x = -18; x < 22; x += 6) { g.beginPath(); g.moveTo(x + roll - 3, s * 19 - 5); g.lineTo(x + roll - 3, s * 19 + 5); g.stroke(); } }
  box(g, -20, -16, 38, 32, 8, '#5b647c'); box(g, -18, -15, 34, 27, 7, '#dfe4ee'); box(g, -14, -10, 14, 18, 4, '#9aa5bd'); for (const y of [-5, 1, 6]) box(g, -11, y - 1.2, 8, 2.4, 1, '#5b647c');
  oval(g, 9, 0, 13, 12.5, '#3a4157'); oval(g, 9, -1, 11.5, 11, '#f2f5fb'); box(g, 11, -8, 8, 16, 4, '#1b2030'); const eye = aim ? '#ff3b2a' : '#4fe3ff', h = 5.4 - aim * 2.4; oval(g, 15, 0, 3 + aim * 1.4, h, eye); if (aim) { g.globalAlpha = 0.45 * aim; oval(g, 16, 0, 9, 10, '#ff3b2a'); g.globalAlpha = 1; }
  g.strokeStyle = '#5b647c'; g.lineWidth = 2; g.beginPath(); g.moveTo(-14, -12); g.lineTo(-24, -22); g.stroke(); oval(g, -24, -22, 3, 3, sin(t * 6 + (a.id || 0)) > 0 ? '#ff5a3c' : '#7a2a20');
}
function paintXeno(g, a, t) {
  g.lineCap = 'round'; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const sw = a.moving ? sin(a.step * 1.4 + i * 1.7 + (s > 0 ? 3 : 0)) * 4 : 0, x = 10 - i * 8; g.strokeStyle = '#3a1466'; g.lineWidth = 3.6; g.beginPath(); g.moveTo(x, s * 8); g.quadraticCurveTo(x + 4 + sw, s * 24, x - 4 + sw, s * 28); g.stroke(); oval(g, x - 4 + sw, s * 28, 2.4, 2.4, '#7dffd0'); }
  oval(g, -12, 0, 18, 14, '#3a1466'); oval(g, -12, -1, 15.5, 11.5, '#7a35c9'); for (const [x, y, r] of [[-18, -4, 3.6], [-9, 5, 3], [-7, -5, 2.4], [-20, 4, 2.4]]) { const q = 0.6 + 0.4 * sin(t * 4 + x); g.globalAlpha *= q; oval(g, x, y, r, r, '#8dffd6'); g.globalAlpha /= q; }
  oval(g, 9, 0, 11, 10, '#3a1466'); oval(g, 9, -1, 9, 8, '#9a55e6'); for (const [x, y, r] of [[14, 0, 3.8], [10, -6, 2.6], [10, 6, 2.6]]) { oval(g, x, y, r, r, '#eafff6'); oval(g, x + 1, y, r * 0.5, r * 0.5, '#14062b'); }
}
function paintAlien(g, a, t) {
  g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const w = Math.PI * (0.62 + i * 0.152), wave = sin(t * 3 + i * 1.3) * 0.22 + (a.moving ? sin(a.step + i) * 0.12 : 0), L = 34; for (const [lw, c] of [[9, '#1d5a34'], [5.5, '#4fbf6a']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(cos(w) * 10, sin(w) * 10); g.quadraticCurveTo(cos(w + wave) * L * 0.7, sin(w + wave) * L * 0.7, cos(w - wave) * L, sin(w - wave) * L); g.stroke(); } }
  const hit = t - (a.biteT ?? -9) < 0.25 ? 8 : 0; for (const s of [-1, 1]) { for (const [lw, c] of [[8, '#1d5a34'], [4.6, '#7fe08f']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(4, s * 14); g.quadraticCurveTo(22, s * 26, 32 + hit, s * (13 - hit)); g.stroke(); } for (const f of [-0.5, 0, 0.5]) { g.lineWidth = 2.6; g.beginPath(); g.moveTo(32 + hit, s * (13 - hit)); g.lineTo(32 + hit + cos(f) * 7, s * (13 - hit) + sin(f) * 7); g.stroke(); } }
  oval(g, 0, 0, 25, 22, '#1d5a34'); oval(g, -1, -1, 22.5, 19.5, '#58cf74'); oval(g, -7, -8, 9, 5, '#a9f5b0', -0.4); for (const s of [-1, 1]) { oval(g, 12, s * 8, 8, 5.4, '#0d1420', s * 0.5); oval(g, 14, s * 7 - 1.6, 2.6, 1.5, '#d6f7ff', s * 0.5); g.strokeStyle = '#1d5a34'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-4, s * 12); g.quadraticCurveTo(-2, s * 26, 5 + sin(t * 4 + s) * 3, s * 31); g.stroke(); oval(g, 5 + sin(t * 4 + s) * 3, s * 31, 3.6, 3.6, '#ffe45c'); }
}
const paintWild = (g, a, t, pose) => ({ robot: (g, a, t) => paintRobot(g, a, t, a.beam && !a.beam.shot ? 1 - max(0, a.beam.at - t) / BEAM.wind : a.beam ? 1 : 0), xeno: paintXeno, alien: paintAlien, beetle: paintBeetle, spider: paintSpider, antlion: paintAntlion, mantis: paintMantis, frog: paintFrog }[a.type])(g, a, t, pose);

// ---------- still scenery ----------
// The sun sits top left, so everything tall throws a shadow down and to the right that fades with distance.
function cast(g, x, y, r, tall, dark = 0.34) {
  const an = 0.72, L = r * (1 + tall * 1.5); g.save(); g.translate(x, y); g.rotate(an); const k = g.createLinearGradient(0, 0, L, 0); k.addColorStop(0, `rgba(52,26,30,${dark})`); k.addColorStop(0.55, `rgba(52,26,30,${dark * 0.8})`); k.addColorStop(1, 'rgba(52,26,30,0)');
  g.fillStyle = k; g.beginPath(); g.moveTo(0, -r * 0.98); g.quadraticCurveTo(L * 0.8, -r * 0.9, L, 0); g.quadraticCurveTo(L * 0.8, r * 0.9, 0, r * 0.98); g.closePath(); g.fill(); g.restore();
}
// Hills and streams. Everything still about them is painted here once.
const trace = (g, line) => { g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
function paintLand(g, map, theme, vents = []) {
  const { hills, fords, streams, ice } = terrain(map), r = rng(41), hot = MAPS[map].weather === 'lava'; g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [x, y, R] of ice) {
    const edge = m => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, d = R * m * (1 + 0.025 * sin(a * 5 + x) + 0.018 * sin(a * 9 + y)); g.lineTo(x + cos(a) * d, y + sin(a) * d); } g.closePath(); };
    edge(1.07); g.fillStyle = '#f7fcff'; g.fill(); edge(1.01); g.fillStyle = '#7fb4d3'; g.fill(); edge(0.98); g.fillStyle = '#a9d6ea'; g.fill(); edge(0.7); g.fillStyle = '#97c9e2'; g.fill(); g.save(); edge(0.98); g.clip();
    for (let i = 0; i < R / 9; i++) { const px = x + (r() - 0.5) * R * 2, py = y + (r() - 0.5) * R * 2, L = 20 + r() * R * 0.4; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2 + r() * 9; g.beginPath(); g.moveTo(px, py); g.lineTo(px + L, py - L * 0.6); g.stroke(); }
    g.strokeStyle = 'rgba(70,128,166,.6)'; g.lineWidth = 1.8; for (let i = 0; i < R / 16; i++) { let px = x + (r() - 0.5) * R * 1.7, py = y + (r() - 0.5) * R * 1.7, a = r() * TAU; g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.2; px += cos(a) * (10 + r() * 22); py += sin(a) * (10 + r() * 22); g.lineTo(px, py); } g.stroke(); } g.restore();
  }
  for (const { x, y } of vents) { oval(g, x, y, 40, 32, 'rgba(150,170,40,.22)'); oval(g, x, y, 25, 19, '#4a3336'); oval(g, x, y - 1, 21, 15, '#c9c23a'); oval(g, x, y, 15, 10, '#6d7a1e'); oval(g, x, y + 1, 10, 6, '#1f220a'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r(); oval(g, x + cos(a) * 28, y + sin(a) * 21, 4 + r() * 4, 3 + r() * 3, ['#5e4344', '#c9c23a', '#4a3336'][i % 3]); } }
  if (hot) for (const l of streams) for (const [w, col] of [[120, 'rgba(255,110,30,.10)'], [92, 'rgba(255,120,30,.16)']]) { trace(g, l); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
  for (const [w, col] of hot ? [[76, `rgba(${theme.dark},.7)`], [66, '#33191a'], [56, '#c22d0e'], [42, '#f0641a'], [22, '#ffb22e']] : [[74, `rgba(${theme.dark},.55)`], [64, '#8a7440'], [55, '#3b8ea3'], [40, '#2f7f94'], [18, '#2a6f8c']]) for (const l of streams) { trace(g, l); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
  for (const l of streams) for (const [x, y] of l) for (const s of [-1, 1]) if (r() < 0.8) { const q = 4 + r() * 7, a = r() * 9, px = x + s * (29 + r() * 6), py = y + a; oval(g, px + 1, py + 3, q, q * 0.7, 'rgba(50,34,14,.4)'); oval(g, px, py, q, q * 0.7, (hot ? ['#4a3336', '#5e4344', '#38262a'] : ['#a59a92', '#c4bab0', '#8b827e'])[floor(r() * 3)]); }
  for (const [x, y, R] of fords) if (streams.length) {
    const k = g.createRadialGradient(x, y, R * 0.6, x, y, R * 1.05); k.addColorStop(0, theme.base); k.addColorStop(1, `rgba(${theme.light},0)`); oval(g, x, y, R * 0.86, R * 0.8, theme.base); g.fillStyle = k; g.beginPath(); g.arc(x, y, R * 1.05, 0, TAU); g.fill();
    for (let i = 0; i < R / 3; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.85, q = 4 + r() * 8; oval(g, x + cos(a) * d + 1.5, y + sin(a) * d + 3, q, q * 0.75, 'rgba(60,40,16,.35)'); oval(g, x + cos(a) * d, y + sin(a) * d, q, q * 0.75, (hot ? ['#6b4a47', '#805a54', '#573a3a'] : ['#cfc4b6', '#b5a99d', '#e2d8c8'])[floor(r() * 3)]); }
  }
  for (const [x, y, R] of hills) {
    // Light falls from the top left, so the far side of each step is dark.
    oval(g, x + 16, y + 22, R * 1.04, R, `rgba(${theme.dark},.75)`);
    for (const [m, up] of [[1, 0], [0.88, 7], [0.76, 14]]) { oval(g, x + 5, y - up + 9, R * m, R * m * 0.96, `rgba(${theme.dark},.7)`); oval(g, x, y - up, R * m, R * m * 0.95, theme.base); g.strokeStyle = `rgba(${theme.light},.95)`; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - up, R * m - 3, R * m * 0.95 - 3, 0, Math.PI * 0.95, Math.PI * 1.75); g.stroke(); }
    const k = g.createRadialGradient(x - R * 0.25, y - 14 - R * 0.25, 0, x, y - 14, R * 0.76); k.addColorStop(0, `rgba(${theme.light},.95)`); k.addColorStop(1, `rgba(${theme.light},0)`); g.fillStyle = k; g.beginPath(); g.ellipse(x, y - 14, R * 0.74, R * 0.7, 0, 0, TAU); g.fill();
    for (let i = 0; i < R * 1.6; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.95, q = 0.8 + r() * 2.4; oval(g, x + cos(a) * d, y - 8 + sin(a) * d * 0.94, q, q * 0.75, theme.grit[floor(r() * 5)]); }
  }
  g.restore();
}
function paintGround(rocks, scale, theme, map, vents) {
  const c = make(WORLD.w * scale, WORLD.h * scale), g = c.getContext('2d'), r = rng(77); g.scale(scale, scale);
  g.fillStyle = theme.base; g.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 90; i++) {
    const x = r() * WORLD.w, y = r() * WORLD.h, R = 90 + r() * 230, k = g.createRadialGradient(x, y, 0, x, y, R), col = r() < 0.5 ? theme.light : theme.dark;
    k.addColorStop(0, `rgba(${col},.3)`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(x - R, y - R, R * 2, R * 2);
  }
  if (theme.litter === 'ash') for (let i = 0; i < 46 * WORLD.area; i++) { let x = r() * WORLD.w, y = r() * WORLD.h, a = r() * TAU; const P = [[x, y]]; for (let k = 0; k < 7; k++) { a += (r() - 0.5) * 1.5; x += cos(a) * (14 + r() * 26); y += sin(a) * (14 + r() * 26); P.push([x, y]); } for (const [w, col] of [[9, 'rgba(60,28,30,.55)'], [3.6, '#d9481a'], [1.4, '#ffb13c']]) { trace(g, P); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = col; g.stroke(); } }
  const plain = theme.litter === 'snow' || theme.litter === 'moon' || theme.litter === 'ash', grit = theme.grit, petals = theme.litter === 'petals';
  for (let i = 0; i < 15000 * WORLD.area; i++) { const s = 0.6 + r() * r() * 2.6; oval(g, r() * WORLD.w, r() * WORLD.h, s, s * 0.75, grit[floor(r() * 5)], r() * 3); }
  for (let i = 0; i < 330 * WORLD.area; i++) { const x = r() * WORLD.w, y = r() * WORLD.h, s = 3 + r() * 5; oval(g, x + 1.5, y + 2.5, s, s * 0.7, 'rgba(90,45,15,.35)'); oval(g, x, y, s, s * 0.7, (theme.litter === 'moon' ? ['#6b7189', '#aab0c4', '#7f869c'] : ['#b98a63', '#cdb396', '#98755b'])[floor(r() * 3)], r()); oval(g, x - s * 0.25, y - s * 0.25, s * 0.45, s * 0.2, 'rgba(255,240,210,.6)'); }
  paintLand(g, map, theme, vents);
  if (theme.litter === 'moon') {
    for (let i = 0; i < 80 * WORLD.area; i++) { const x = r() * WORLD.w, y = r() * WORLD.h, R = 9 + r() * r() * 62; if (terrain(map).hills.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + R)) continue; oval(g, x, y, R * 1.16, R * 0.98, 'rgba(208,214,232,.55)'); oval(g, x, y, R, R * 0.84, '#6b7189'); oval(g, x + R * 0.09, y + R * 0.1, R * 0.84, R * 0.68, '#858ca1'); g.strokeStyle = 'rgba(38,42,66,.5)'; g.lineWidth = 1 + R * 0.07; g.beginPath(); g.ellipse(x, y, R * 0.94, R * 0.78, 0, 3.4, 5.4); g.stroke(); }
    // boot prints of whoever was here before
    for (let k = 0; k < 4; k++) { let x = (300 + r() * 1800) * WORLD.s, y = (200 + r() * 1200) * WORLD.s, a = r() * TAU; for (let i = 0; i < 13; i++) { a += (r() - 0.5) * 0.3; x += cos(a) * 44; y += sin(a) * 44; g.save(); g.translate(x, y); g.rotate(a); g.translate(0, i % 2 ? 11 : -11); box(g, -15, -7, 30, 14, 7, 'rgba(44,48,74,.35)'); g.strokeStyle = 'rgba(208,214,232,.45)'; g.lineWidth = 2; for (let n = -10; n < 12; n += 5) { g.beginPath(); g.moveTo(n, -5); g.lineTo(n, 5); g.stroke(); } g.restore(); } }
  }
  // twigs
  for (let i = 0; i < (theme.bare ? 0 : 26); i++) {
    const x = r() * WORLD.w, y = r() * WORLD.h, an = r() * TAU, L = 40 + r() * 90; g.save(); g.translate(x, y); g.rotate(an); g.lineCap = 'round';
    g.strokeStyle = 'rgba(80,40,14,.35)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-L / 2, 4); g.lineTo(L / 2, 5); g.stroke();
    g.strokeStyle = '#7b4a26'; g.lineWidth = 5; g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, 5, L / 2, 0); g.moveTo(L * 0.1, 2); g.lineTo(L * 0.25, -14); g.stroke();
    g.strokeStyle = '#a56c3e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L / 2, -1); g.quadraticCurveTo(0, 3, L / 2, -1); g.stroke(); g.restore();
  }
  // snow drifts
  if (theme.litter === 'snow') for (let i = 0; i < 120 * WORLD.area; i++) { const x = r() * WORLD.w, y = r() * WORLD.h, s = 24 + r() * 60; if (terrain(map).ice.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + s)) continue; oval(g, x + 5, y + 7, s, s * 0.36, 'rgba(118,152,186,.4)'); oval(g, x, y, s, s * 0.34, '#fbfdff'); }
  // fallen leaves
  for (let i = 0; i < (plain ? 0 : petals ? 90 : 34); i++) {
    const s = petals ? 13 + r() * 12 : 26 + r() * 40, col = petals ? [['#d8496f', '#f58fa6'], ['#e56b86', '#ffc0cb'], ['#f3dfe2', '#ffffff'], ['#e0a820', '#ffdf6b']][floor(r() * 4)] : [['#d9652b', '#f29a4b'], ['#8d9a2f', '#bcc653'], ['#c43f2e', '#ea7a52'], ['#7e8f35', '#aebb4e']][floor(r() * 4)];
    g.save(); g.translate(r() * WORLD.w, r() * WORLD.h); g.rotate(r() * TAU);
    const leaf = () => { g.beginPath(); g.moveTo(-s, 0); g.bezierCurveTo(-s * 0.4, -s * 0.75, s * 0.5, -s * 0.6, s, 0); g.bezierCurveTo(s * 0.5, s * 0.6, -s * 0.4, s * 0.75, -s, 0); };
    g.save(); g.translate(3, 6); leaf(); g.fillStyle = 'rgba(80,40,14,.3)'; g.fill(); g.restore();
    leaf(); g.fillStyle = col[0]; g.fill(); g.save(); g.clip(); g.fillStyle = col[1]; g.fillRect(-s, -s, s * 2, s); g.strokeStyle = 'rgba(90,40,10,.45)'; g.lineWidth = 1.4;
    for (let k = -3; k < 4; k++) { g.beginPath(); g.moveTo(k * s * 0.26, 0); g.lineTo(k * s * 0.26 + s * 0.2, -s * 0.6); g.moveTo(k * s * 0.26, 0); g.lineTo(k * s * 0.26 + s * 0.2, s * 0.6); g.stroke(); } g.restore();
    g.strokeStyle = 'rgba(90,40,10,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-s * 1.2, 0); g.lineTo(s * 0.95, 0); g.stroke(); g.restore();
  }
  // grass, thick along the edges
  const tuft = (x, y, n, h) => { if (theme.litter === 'moon') return; for (let i = 0; i < n; i++) { const an = -Math.PI / 2 + (r() - 0.5) * 2.4, L = h * (0.6 + r() * 0.7), bx = x + (r() - 0.5) * 14, ex = bx + cos(an) * L, ey = y + sin(an) * L; g.beginPath(); g.moveTo(bx - 3, y); g.quadraticCurveTo(bx + cos(an) * L * 0.3 - 2, y - L * 0.6, ex, ey); g.quadraticCurveTo(bx + cos(an) * L * 0.4 + 3, y - L * 0.5, bx + 3, y); g.fillStyle = (theme.blades || ['#5c8a2e', '#77a63a', '#3f6d24', '#93bd4c'])[floor(r() * 4)]; g.fill(); } };
  const wet = terrain(map).streams.flat();
  for (let i = 0; i < theme.grass * WORLD.area; i++) { const x = r() * WORLD.w, y = r() * WORLD.h; if (wet.some(p => Math.hypot(p[0] - x, p[1] - y) < 42)) continue; oval(g, x + 4, y + 2, 17, 6, 'rgba(70,40,12,.3)'); tuft(x, y, 7, 26); }
  for (let x = 0; x < WORLD.w; x += 17) { tuft(x, 8 + r() * 14, 4, 20); tuft(x, WORLD.h + 4, 5, 42); }
  for (let y = 0; y < WORLD.h; y += 24) { tuft(4, y, 4, 30); tuft(WORLD.w - 4, y, 4, 30); }
  // The last stretch darkens towards the edge, to meet the undergrowth outside.
  for (const [x0, y0, x1, y1] of [[0, 0, 80, 0], [WORLD.w, 0, WORLD.w - 80, 0], [0, 0, 0, 80], [0, WORLD.h, 0, WORLD.h - 80]]) { const k = g.createLinearGradient(x0, y0, x1, y1); k.addColorStop(0, 'rgba(22,13,7,.3)'); k.addColorStop(1, 'rgba(22,13,7,0)'); g.fillStyle = k; g.fillRect(0, 0, WORLD.w, WORLD.h); }
  for (const k of rocks) if (k.kind !== 'water' && k.kind !== 'magma' && !SNAP[k.kind]) cast(g, k.x, k.y, k.r, k.kind === 'cabbage' ? 0.55 : k.kind === 'pole' ? 2.4 : 0.9);
  for (const k of rocks) if (k.kind !== 'flytrap') (BLOCKS[k.kind] || paintRock)(g, k); // flytraps can be destroyed, so they are drawn live
  return c;
}
// Other things that stand in the way. All are round, so ants slide around them just like rocks.
const BLOCKS = {
  moonrock: (g, k) => paintRock(g, k, ['#565c74', '#80879e', '#adb4c8'], null),
  pole(g, k) { oval(g, k.x + 5, k.y + 7, 17, 14, 'rgba(20,22,44,.45)'); oval(g, k.x, k.y, 16, 14, '#3a4157'); oval(g, k.x, k.y - 1.5, 13.5, 11.5, '#8b95ad'); oval(g, k.x, k.y - 2, 8, 7, '#2b2f3d'); for (let i = 0; i < 6; i++) oval(g, k.x + cos(i * 1.047) * 11, k.y - 1.5 + sin(i * 1.047) * 9.4, 1.5, 1.5, '#ffd23c'); },
  lander(g, k) {
    const R = k.r; g.save(); g.translate(k.x, k.y); g.rotate(0.4); oval(g, 10, 14, R, R * 0.92, 'rgba(20,22,44,.4)'); g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785, x = cos(a) * R * 0.95, y = sin(a) * R * 0.95; for (const [w, c] of [[9, '#4a4f63'], [4.5, '#c9cfdd']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(cos(a - 0.25) * R * 0.5, sin(a - 0.25) * R * 0.5); g.lineTo(x, y); g.lineTo(cos(a + 0.25) * R * 0.5, sin(a + 0.25) * R * 0.5); g.stroke(); } oval(g, x, y, R * 0.17, R * 0.16, '#4a4f63'); oval(g, x, y - 1, R * 0.13, R * 0.12, '#e3e7f0'); }
    const oct = (m, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; g.lineTo(cos(a) * R * m, sin(a) * R * m); } g.fill(); }; oct(0.72, '#7a5a14'); oct(0.67, '#e8b23a'); g.strokeStyle = 'rgba(255,240,180,.7)'; g.lineWidth = 2; const r = rng(k.seed * 1e9); for (let i = 0; i < 14; i++) { const a = r() * TAU, d = R * (0.4 + r() * 0.24); g.beginPath(); g.moveTo(cos(a) * d, sin(a) * d); g.lineTo(cos(a + 0.2) * d * 0.9, sin(a + 0.2) * d * 0.9); g.stroke(); }
    oct(0.47, '#6d748a'); oct(0.43, '#dfe4ee'); oval(g, 0, 0, R * 0.2, R * 0.2, '#4a4f63'); oval(g, 0, -1, R * 0.16, R * 0.16, '#a9b4cc'); oval(g, R * 0.27, 0, R * 0.08, R * 0.12, '#1b2030'); g.strokeStyle = '#c9cfdd'; g.lineWidth = 3; g.beginPath(); g.moveTo(-R * 0.25, -R * 0.2); g.lineTo(-R * 0.4, -R * 0.42); g.stroke(); oval(g, -R * 0.42, -R * 0.45, R * 0.15, R * 0.1, '#f4f6fb', 0.8); g.restore();
  },
  hole(g, k) {
    const r = rng(k.seed * 1e9), edge = m => { const q = rng(k.seed * 1e9); g.beginPath(); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, d = k.r * m * (0.94 + q() * 0.16); g.lineTo(k.x + cos(a) * d, k.y + sin(a) * d * 0.94); } g.closePath(); };
    g.strokeStyle = 'rgba(90,135,170,.55)'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r(); g.beginPath(); g.moveTo(k.x + cos(a) * k.r, k.y + sin(a) * k.r); g.lineTo(k.x + cos(a + 0.12) * k.r * 1.5, k.y + sin(a + 0.12) * k.r * 1.5); g.lineTo(k.x + cos(a - 0.05) * k.r * (1.8 + r() * 0.4), k.y + sin(a - 0.05) * k.r * 1.9); g.stroke(); }
    edge(1.2); g.fillStyle = '#ffffff'; g.fill(); edge(1.04); g.fillStyle = '#8fc0dc'; g.fill(); edge(0.94); g.fillStyle = '#1d4a68'; g.fill(); edge(0.7); g.fillStyle = '#14364f'; g.fill();
  },
  flytrap(g, k) {
    oval(g, k.x + 6, k.y + 9, 36, 30, 'rgba(50,30,12,.32)'); for (let i = 0; i < 8; i++) { g.save(); g.translate(k.x, k.y); g.rotate(i / 8 * TAU + k.seed * 6); leafShape(g, 6, 40, 8, i % 2 ? '#5d9a35' : '#78b544', '#355f1c'); g.restore(); }
  },
  basalt: (g, k) => paintRock(g, k, ['#38282c', '#54403f', '#75605a'], null),
  berg(g, k) { paintRock(g, k, ['#6fa6c9', '#a3d0e6', '#e2f4fc'], ['#ffffff', '#f1f9fd', '#d9ecf6']); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.5; for (const [a, b] of [[2.6, 5.2], [3.6, 0.4]]) { g.beginPath(); g.moveTo(k.x + cos(a) * k.r * 0.7, k.y + sin(a) * k.r * 0.7); g.lineTo(k.x + cos(b) * k.r * 0.4, k.y + sin(b) * k.r * 0.4); g.stroke(); } },
  pine(g, k) {
    const r = rng(k.seed * 1e9); oval(g, k.x + 9, k.y + 14, k.r, k.r * 0.96, 'rgba(60,84,116,.4)');
    for (const [m, c1] of [[1.04, '#2c5c46'], [0.8, '#37705a'], [0.57, '#468670'], [0.34, '#5a9c84']]) { const n = 13, off = r() * 3, star = (q, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU + off, d = k.r * m * (i % 2 ? 0.68 : 1) * q; g.lineTo(k.x + cos(a) * d, k.y - (1 - m) * 16 + sin(a) * d); } g.fill(); }; star(1, c1); g.save(); g.translate(-k.r * 0.05, -k.r * 0.07); star(0.8, '#f4fafd'); g.restore(); star(0.62, c1); }
    oval(g, k.x, k.y - 14, k.r * 0.13, k.r * 0.13, '#ffffff');
  },
  magma(g, k) {
    const r = rng(k.seed * 1e9), R = k.r, h = g.createRadialGradient(k.x, k.y, R * 0.8, k.x, k.y, R * 1.7); h.addColorStop(0, 'rgba(255,110,30,.42)'); h.addColorStop(1, 'rgba(255,110,30,0)'); g.fillStyle = h; g.fillRect(k.x - R * 1.7, k.y - R * 1.7, R * 3.4, R * 3.4);
    const edge = m => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, d = R * m * (1 + 0.04 * sin(a * 5 + k.seed * 9) + 0.03 * sin(a * 9)); g.lineTo(k.x + cos(a) * d, k.y + sin(a) * d); } g.closePath(); };
    for (const [m, col] of [[1.12, '#38262a'], [0.98, '#b3260c'], [0.84, '#ea5a16'], [0.6, '#ff9422'], [0.34, '#ffd04a']]) { edge(m); g.fillStyle = col; g.fill(); }
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = R * (0.35 + r() * 0.5), s = 5 + r() * 11; oval(g, k.x + cos(a) * d, k.y + sin(a) * d, s, s * 0.6, '#5a1f16', r() * 3); }
    for (let i = 0; i < R / 3; i++) { const a = r() * TAU, d = R * (1.04 + r() * 0.12), s = 5 + r() * 9; oval(g, k.x + cos(a) * d, k.y + sin(a) * d, s, s * 0.75, ['#4a3336', '#5e4344', '#38262a'][floor(r() * 3)]); }
  },
  water(g, k) {
    const r = rng(k.seed * 1e9), R = k.r;
    const edge = m => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, d = R * m * (1 + 0.025 * sin(a * 5 + k.seed * 9) + 0.02 * sin(a * 9)); g.lineTo(k.x + cos(a) * d, k.y + sin(a) * d); } g.closePath(); };
    edge(1.09); g.fillStyle = '#8a7440'; g.fill(); edge(1.0); g.fillStyle = '#2f7f94'; g.fill(); edge(0.86); g.fillStyle = '#2a6f8c'; g.fill(); edge(0.62); g.fillStyle = '#235c7c'; g.fill();
    g.strokeStyle = 'rgba(214,244,246,.55)'; g.lineWidth = 2.5; g.lineCap = 'round';
    for (let i = 0; i < R / 9; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.8, x = k.x + cos(a) * d, y = k.y + sin(a) * d, L = 8 + r() * 20; g.beginPath(); g.moveTo(x - L / 2, y); g.quadraticCurveTo(x, y - 4, x + L / 2, y); g.stroke(); }
    for (let i = 0; i < R / 26; i++) { const a = r() * TAU, d = (0.3 + r() * 0.5) * R, x = k.x + cos(a) * d, y = k.y + sin(a) * d, s = 13 + r() * 15, t = r() * TAU; g.fillStyle = 'rgba(12,44,60,.4)'; g.beginPath(); g.ellipse(x + 4, y + 5, s, s * 0.85, 0, 0, TAU); g.fill(); g.fillStyle = '#5d9a3a'; g.beginPath(); g.moveTo(x, y); g.ellipse(x, y, s, s * 0.85, 0, t, t + 5.7); g.fill(); g.fillStyle = '#7fb84e'; g.beginPath(); g.moveTo(x, y); g.ellipse(x - 1, y - 1, s * 0.75, s * 0.62, 0, t + 0.2, t + 5.5); g.fill(); if (i % 3 === 0) for (let p = 0; p < 6; p++) oval(g, x + cos(p) * 5, y + sin(p) * 4, 5, 3, p % 2 ? '#ffd3e0' : '#fff3f6', p); }
    for (let i = 0; i < R / 5; i++) { const a = r() * TAU, d = R * (1.02 + r() * 0.08), s = 5 + r() * 8; oval(g, k.x + cos(a) * d + 1, k.y + sin(a) * d + 3, s, s * 0.7, 'rgba(60,40,16,.4)'); oval(g, k.x + cos(a) * d, k.y + sin(a) * d, s, s * 0.7, ['#a59a92', '#c4bab0', '#8b827e'][floor(r() * 3)]); }
  },
  cabbage(g, k) {
    const r = rng(k.seed * 1e9); oval(g, k.x + 8, k.y + 12, k.r * 1.08, k.r, 'rgba(60,30,10,.45)');
    for (const [m, n, c1, c2] of [[1.04, 8, '#3f7a34', '#2f6029'], [0.8, 7, '#5f9e42', '#4b8537'], [0.56, 6, '#8cc257', '#74ab48'], [0.34, 5, '#c3e384', '#a5cd68']]) for (let i = 0; i < n; i++) {
      const a = i / n * TAU + r() * 0.4 + m * 3, d = k.r * m * 0.48, x = k.x + cos(a) * d, y = k.y + sin(a) * d, s = k.r * m * 0.62; g.save(); g.translate(x, y); g.rotate(a); oval(g, 0, 0, s, s * 0.84, c2); oval(g, -2, -2, s * 0.9, s * 0.72, c1); g.strokeStyle = 'rgba(235,250,200,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-s * 0.6, 0); g.lineTo(s * 0.7, 0); g.moveTo(-s * 0.1, 0); g.lineTo(s * 0.35, -s * 0.45); g.moveTo(-s * 0.1, 0); g.lineTo(s * 0.35, s * 0.45); g.stroke(); g.restore();
    }
  },
  pot(g, k) {
    const r = rng(k.seed * 1e9), R = k.r; oval(g, k.x + 11, k.y + 16, R * 1.04, R, 'rgba(60,26,10,.45)');
    oval(g, k.x, k.y, R, R, '#a34a28'); oval(g, k.x - 2, k.y - 3, R * 0.95, R * 0.94, '#cf6a3c'); oval(g, k.x, k.y, R * 0.8, R * 0.8, '#8a3b1f'); oval(g, k.x, k.y + 2, R * 0.76, R * 0.75, '#4a2c1a');
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * R * 0.6; g.save(); g.translate(k.x + cos(a) * d, k.y + sin(a) * d); g.rotate(a); oval(g, 0, 0, R * 0.24, R * 0.12, ['#3f7a34', '#5f9e42', '#4b8537'][i % 3]); g.restore(); }
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), d = R * 0.36, x = k.x + cos(a) * d, y = k.y + sin(a) * d, s = R * 0.2; for (let p = 0; p < 6; p++) oval(g, x + cos(p * 1.05) * s * 0.7, y + sin(p * 1.05) * s * 0.7, s * 0.62, s * 0.5, p % 2 ? '#e2486c' : '#f0718c', p); oval(g, x, y, s * 0.5, s * 0.45, '#b52549'); }
  },
};
function paintRock(g, k, [dark, mid, light] = ['#7d7480', '#9d939c', '#bab0b4'], moss = ['#6f9a37', '#557f2b', '#8db64b']) {
  const r = rng(k.seed * 1e9), pts = []; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; pts.push([cos(a) * k.r * (0.92 + r() * 0.12), sin(a) * k.r * (0.9 + r() * 0.12)]); }
  const shape = m => { g.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % 11], x = (p[0] + q[0]) / 2 * m, y = (p[1] + q[1]) / 2 * m; i ? g.quadraticCurveTo(p[0] * m, p[1] * m, x, y) : g.moveTo(x, y); }); g.quadraticCurveTo(pts[0][0] * m, pts[0][1] * m, (pts[0][0] + pts[1][0]) / 2 * m, (pts[0][1] + pts[1][1]) / 2 * m); };
  g.save(); g.translate(k.x + 8, k.y + 13); shape(1.04); g.fillStyle = 'rgba(80,40,14,.42)'; g.fill(); g.restore();
  g.save(); g.translate(k.x, k.y); shape(1); g.fillStyle = dark; g.fill(); g.clip();
  g.save(); g.translate(-k.r * 0.13, -k.r * 0.17); shape(0.86); g.fillStyle = mid; g.fill(); g.translate(-k.r * 0.08, -k.r * 0.1); shape(0.6); g.fillStyle = light; g.fill(); g.restore();
  for (let i = 0; i < 26; i++) oval(g, (r() - 0.5) * k.r * 2, (r() - 0.5) * k.r * 2, 1 + r() * 3, 1 + r() * 2, r() < 0.5 ? 'rgba(60,50,62,.35)' : 'rgba(255,255,255,.35)');
  if (moss) for (let i = 0; i < 9; i++) oval(g, -k.r * 0.6 + r() * k.r * 0.7, k.r * 0.4 + r() * k.r * 0.5, 5 + r() * 9, 4 + r() * 5, moss[floor(r() * 3)]);
  g.restore();
}
// Shade from an unseen tree overhead. Drifts slowly across the ground on High.
function paintShade() {
  const c = make(700, 500), g = c.getContext('2d'), r = rng(31); g.scale(0.25, 0.25);
  for (let i = 0; i < 26; i++) {
    const x = r() * 2800, y = r() * 2000, an = r() * TAU; g.save(); g.translate(x, y); g.rotate(an);
    g.fillStyle = 'rgb(70,42,60)';
    for (let k = 0; k < 9; k++) { g.beginPath(); const s = k % 2 ? 1 : -1, L = 95 + r() * 60; g.ellipse(k * 42 - 170, s * 55, L, 34, s * 0.9, 0, TAU); g.fill(); }
    g.restore();
  }
  const b = make(350, 250), h = b.getContext('2d'); h.filter = 'blur(3px)'; h.drawImage(c, 0, 0, 350, 250); return b;
}
// ---------- trouble from outside ----------
// Plants need air, so on the moon each one grows under a little dome.
function dome(g, f) { const R = f.r + 15; g.save(); g.translate(f.x, f.y - 4); g.globalAlpha = 0.2; oval(g, 0, 0, R, R * 0.94, '#bfeaff'); g.globalAlpha = 0.85; g.strokeStyle = '#dfe9f6'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, R, R * 0.94, 0, 0, TAU); g.stroke(); g.globalAlpha = 0.4; g.lineWidth = 1.6; for (const q of [0.35, 0.72]) { g.beginPath(); g.ellipse(0, 0, R * q, R * 0.94, 0, 0, TAU); g.stroke(); } g.globalAlpha = 0.8; g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, 0, R * 0.8, R * 0.74, 0, 3.5, 4.3); g.stroke(); g.restore(); }
function paintCan(g, T, t) {
  const on = t >= T.next, inn = min(1, (t - T.from) / 1.6), x = T.x - cos(T.a) * 40, y = T.y - 92 - (1 - inn) * 420 + sin(t * 5) * 4; g.save();
  g.globalAlpha = 0.22 * inn; oval(g, T.x, T.y, 60, 42, '#2b170c'); g.globalAlpha = 1; if (on) for (let i = 0; i < 16; i++) { const q = (t * 2.6 + i / 16) % 1, s = ((i * 7) % 11 - 5) / 5; g.globalAlpha = 0.55 * (1 - q); oval(g, x + (T.x - x) * q + s * 52 * q, y + 14 + (T.y - y) * q, 5 + q * 20, 4 + q * 16, '#e9f7a8'); }
  g.globalAlpha = 1; g.translate(x, y); g.rotate(-0.22 + (on ? sin(t * 9) * 0.05 : 0)); g.scale(1.25, 1.25); box(g, -30, -128, 60, 112, 12, '#7c1a14'); box(g, -28, -126, 52, 108, 10, '#d8382a'); box(g, -22, -122, 9, 100, 4, 'rgba(255,255,255,.35)'); box(g, -29, -92, 56, 46, 2, '#fff6dc');
  g.strokeStyle = '#d8382a'; g.lineWidth = 7; g.beginPath(); g.arc(-1, -69, 17, 0, TAU); g.stroke(); oval(g, -1, -69, 5, 9, '#2b170c'); g.strokeStyle = '#2b170c'; g.lineWidth = 2; for (const s of [-1, 1]) for (const q of [-5, 0, 5]) { g.beginPath(); g.moveTo(-1, -69 + q); g.lineTo(-1 + s * 10, -69 + q * 1.7); g.stroke(); } g.strokeStyle = '#d8382a'; g.lineWidth = 5; g.beginPath(); g.moveTo(-13, -81); g.lineTo(11, -57); g.stroke();
  box(g, -22, -18, 44, 11, 4, '#9aa0a8'); box(g, -10, -8, 20, 15, 4, '#e8e4d8'); oval(g, 0, 8, 6, 3.4, '#3a3a3a'); g.restore(); g.globalAlpha = 1;
}
function paintMower(g, T, t) {
  if (t < T.next) return; const W = MOWER.half, j = sin(t * 70) * 1.2; g.save(); g.translate(T.x, T.y); g.rotate(T.a); g.save(); g.rotate(-T.a); g.translate(12, 18); g.rotate(T.a); box(g, -72, -W - 8, 140, W * 2 + 16, 20, 'rgba(30,30,10,.4)'); g.restore(); g.translate(0, j);
  g.strokeStyle = '#3c3f45'; g.lineWidth = 9; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-50, s * 38); g.lineTo(-190, s * 30); g.stroke(); } g.strokeStyle = '#1f2125'; g.lineWidth = 15; g.beginPath(); g.moveTo(-190, -34); g.lineTo(-190, 34); g.stroke();
  for (const [x, s] of [[46, -1], [46, 1], [-48, -1], [-48, 1]]) { box(g, x - 20, s * (W + 5) - 9, 40, 18, 6, '#1f2125'); g.fillStyle = '#55585f'; for (let i = 0; i < 4; i++) g.fillRect(x - 17 + ((i * 10 + t * 120) % 34), s * (W + 5) - 8, 3, 16); }
  box(g, -64, -W, 132, W * 2, 22, '#7c1a10'); box(g, -61, -W + 3, 124, W * 2 - 9, 20, '#e2452a'); box(g, -50, -W + 9, 100, 12, 6, 'rgba(255,255,255,.3)'); box(g, 40, -W + 16, 18, W * 2 - 34, 7, '#fff0c9'); oval(g, -4, 0, 37, 35, '#2b2d33'); oval(g, -4, -2, 33, 31, '#565a63'); for (let i = 0; i < 8; i++) { g.save(); g.translate(-4, -2); g.rotate(i / 8 * TAU + t * 11); box(g, 12, -2, 16, 4, 2, '#2b2d33'); g.restore(); } oval(g, -4, -2, 9, 9, '#ffc21a'); box(g, -52, 14, 20, 26, 6, '#2b2d33'); g.restore();
}
function paintSaucer(g, T, t) {
  const inn = min(1, (t - T.from) / 3), out = min(1, max(0, (T.until - t) / 1.5)), k = inn * out, x = T.x + sin(t * 1.4) * 6, y = T.y - 150 - (1 - k) * 620, live = t >= T.next && !T.off; g.save();
  g.globalAlpha = 0.25 * k; oval(g, T.x, T.y, 80, 50, '#14162c'); const beam = live ? 1 : max(0, (t - T.next + 1.5) / 1.5) * 0.4 * (T.off ? 0 : 1);
  if (beam > 0) { g.globalAlpha = 0.3 * beam; g.fillStyle = '#9dffd6'; g.beginPath(); g.moveTo(x - 22, y + 14); g.lineTo(T.x - UFO.r, T.y); g.ellipse(T.x, T.y, UFO.r, UFO.r * 0.62, 0, Math.PI, 0, true); g.lineTo(x + 22, y + 14); g.fill(); g.globalAlpha = 0.45 * beam; oval(g, T.x, T.y, UFO.r, UFO.r * 0.9, '#b8ffe4'); g.globalAlpha = 0.9 * beam; g.strokeStyle = '#eafff6'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1, w = UFO.r * (1 - q * 0.6); g.globalAlpha = 0.7 * beam * (1 - q); g.beginPath(); g.ellipse(T.x + (x - T.x) * q, T.y - q * 130, w, w * 0.5, 0, 0, TAU); g.stroke(); } }
  g.globalAlpha = 1; g.translate(x, y); g.rotate(sin(t * 1.4) * 0.06); oval(g, 0, -22, 42, 34, '#2f6f8c'); oval(g, 0, -24, 38, 31, '#a9ecff'); oval(g, 0, -20, 14, 15, '#58cf74'); for (const s of [-1, 1]) oval(g, s * 6, -23, 4, 5.4, '#0d1420', s * 0.4); oval(g, -14, -38, 10, 5, 'rgba(255,255,255,.8)', -0.5);
  oval(g, 0, 4, 98, 31, '#3a4157'); oval(g, 0, 0, 96, 28, '#aeb8ce'); oval(g, -12, -7, 66, 12, '#e6ebf5'); oval(g, 0, 11, 50, 13, '#545d76'); for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI, on = (floor(t * 6) + i) % 3 === 0; oval(g, cos(a) * 80, 3 + sin(a) * 17, 5.4, 4.6, on ? '#fff3a0' : ['#ff5a7a', '#4fe3ff', '#ffb02e'][i % 3]); } g.restore(); g.globalAlpha = 1;
}
// The sole of a shoe, toe to the right, s long.
function sole(g, s) { g.beginPath(); g.ellipse(s * 0.2, 0, s * 0.31, s * 0.2, 0, 0, TAU); g.ellipse(-s * 0.3, 0, s * 0.2, s * 0.155, 0, 0, TAU); g.rect(-s * 0.3, -s * 0.13, s * 0.45, s * 0.26); }
// On the ground: a shadow where something is about to land, and what it leaves behind.
function paintMark(g, m, t) {
  const q = min(1, (t - m.from) / (m.at - m.from)), fade = min(1, m.until - t); g.save(); g.translate(m.x, m.y);
  if (m.kind === 'stomp') {
    g.rotate(m.a); g.scale(1, m.foot); g.globalAlpha = m.hit ? 0.3 * fade : 0.12 + 0.4 * q; g.fillStyle = '#2a160a'; sole(g, m.hit ? 150 : 210 - 55 * q); g.fill();
    if (m.hit) { g.globalAlpha = 0.35 * fade; g.strokeStyle = '#2a160a'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-54 + i * 26, -18); g.lineTo(-46 + i * 26, 18); g.stroke(); } }
  } else if (m.kind === 'mown') {
    g.rotate(m.a); const L = MOWER.step / 2 + 1, W = MOWER.half; g.globalAlpha = 0.8 * fade * min(1, (t - m.from) * 6); for (const [y, c] of [[-W, '#c3cf74'], [0, '#8fa84a']]) { g.fillStyle = c; g.fillRect(-L, y, L * 2, W); } g.fillStyle = 'rgba(60,84,24,.35)'; for (const y of [-W, -2, W - 4]) g.fillRect(-L, y, L * 2, 4);
  } else if (m.kind === 'cloud') { // the clouds hang over the ants, so they are drawn later
  } else if (m.kind === 'meteor') {
    if (!m.hit) { g.globalAlpha = 0.15 + 0.35 * q; oval(g, 0, 0, m.r * (0.35 + 0.6 * q), m.r * (0.3 + 0.52 * q), '#14162c'); g.globalAlpha = 0.9; g.strokeStyle = '#ffb02e'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.arc(0, 0, m.r, 0, TAU); g.stroke(); }
    else { g.globalAlpha = fade; oval(g, 0, 0, m.r * 1.02, m.r * 0.88, 'rgba(214,220,236,.7)'); oval(g, 0, 0, m.r * 0.84, m.r * 0.7, '#4a4f68'); const hot = max(0, 1 - (t - m.at) / 3); g.globalAlpha = fade * hot; oval(g, 0, 0, m.r * 0.6, m.r * 0.5, '#ff6a1c'); oval(g, 0, 0, m.r * 0.36, m.r * 0.3, '#ffd04a'); g.globalAlpha = fade; const r = rng(m.x * 7 + 1); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = m.r * (0.3 + r() * 0.75), s = 3 + r() * 6; oval(g, cos(a) * d, sin(a) * d, s, s * 0.8, '#343850'); } }
  } else if (m.kind === 'snowball') {
    if (!m.hit) { g.globalAlpha = 0.15 + 0.3 * q; oval(g, 0, 0, m.r * (0.4 + 0.6 * q), m.r * (0.34 + 0.52 * q), '#27405c'); g.globalAlpha = 0.8; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.setLineDash([9, 8]); g.beginPath(); g.arc(0, 0, m.r, 0, TAU); g.stroke(); }
    else { g.globalAlpha = 0.95 * fade; const r = rng(m.x * 7 + 1); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, d = m.r * (0.5 + r() * 0.42), s = 9 + r() * 11; oval(g, cos(a) * d + 2, sin(a) * d + 4, s, s * 0.8, 'rgba(70,105,140,.3)'); oval(g, cos(a) * d, sin(a) * d, s, s * 0.8, '#fff'); } oval(g, 0, 0, m.r * 0.6, m.r * 0.52, '#f4faff'); }
  } else {
    const r = rng(m.x * 7 + 1), glow = m.hit ? fade : q;
    if (!m.hit) { g.globalAlpha = 0.25 * q + 0.1 * sin(t * 12) * q; oval(g, 0, 0, m.r, m.r * 0.9, '#ff6a1c'); g.globalAlpha = 0.4 + 0.6 * q; }
    g.strokeStyle = '#3a120c'; g.lineCap = 'round'; for (const [w, col] of [[7, '#3a120c'], [3.4, '#ffb02e']]) { const k = rng(m.x * 7 + 1); g.lineWidth = w; g.strokeStyle = col; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + k(), d = m.r * (0.55 + k() * 0.45) * (m.hit ? 1.1 : q); g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a) * d * 0.5 + (k() - 0.5) * 12, sin(a) * d * 0.5 + (k() - 0.5) * 12); g.lineTo(cos(a) * d, sin(a) * d); g.stroke(); } }
    if (m.hit) { g.globalAlpha = min(1, glow); const R = m.r * 0.8 * (0.6 + 0.4 * min(1, (t - m.at) * 4)); g.fillStyle = '#7a1f10'; g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, d = R * (0.95 + 0.16 * sin(i * 2.6 + m.x)); g.lineTo(cos(a) * d, sin(a) * d * 0.9); } g.fill(); oval(g, 0, 0, R * 0.84, R * 0.74, '#ff5a1c'); oval(g, -3, -2, R * 0.55, R * 0.46, '#ffb02e'); for (let i = 0; i < 4; i++) { const z = (t * 0.9 + r()) % 1, a = r() * TAU, d = R * 0.5 * r(); oval(g, cos(a) * d, sin(a) * d, 7 * z, 6 * z, '#ffe27a'); } }
  }
  g.restore();
}
// A shoe coming down seen from above, up: 1 is high, 0 is on the ground.
function paintShoe(g, m, up) {
  g.save(); g.translate(m.x - up * 150, m.y - up * 230); g.rotate(m.a); g.scale(1 + up * 0.7, (1 + up * 0.7) * m.foot); g.globalAlpha = min(1, 1.5 - up * 1.4);
  g.fillStyle = '#f7f1e4'; sole(g, 162); g.fill(); g.fillStyle = '#d8432e'; sole(g, 146); g.fill();
  g.fillStyle = '#f7f1e4'; g.beginPath(); g.ellipse(62, 0, 17, 22, 0, -1.4, 1.4); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(2 + i * 13, -13); g.lineTo(6 + i * 13, 13); g.stroke(); }
  oval(g, -44, 0, 27, 21, '#8f2417'); oval(g, -44, 0, 21, 16, '#3f5f9e'); g.fillStyle = '#3f5f9e'; g.restore();
}
function paintSnowman(g, T, t, arm) {
  const hop = Math.abs(sin(t * 3)) * 5; g.save(); g.translate(T.x, T.y); oval(g, 12, 44, 62, 20, 'rgba(50,80,115,.35)'); g.translate(0, -hop);
  for (const [y, r] of [[18, 46], [-34, 34], [-78, 25]]) { oval(g, 0, y, r, r * 0.95, '#a9c6dc'); oval(g, -3, y - 3, r * 0.93, r * 0.88, '#fff'); }
  g.strokeStyle = '#5b3a22'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, -40); g.lineTo(-62, -22); g.moveTo(28, -40); g.lineTo(28 + 34 * cos(arm), -40 + 40 * sin(arm)); g.stroke();
  for (const y of [-42, -26]) oval(g, 0, y, 3.6, 3.6, '#22303c'); g.lineWidth = 9; g.strokeStyle = '#d8432e'; g.beginPath(); g.moveTo(-23, -58); g.quadraticCurveTo(0, -48, 23, -58); g.moveTo(14, -54); g.lineTo(20, -30); g.stroke();
  for (const s of [-1, 1]) { oval(g, s * 9, -82, 4, 4.6, '#22303c'); g.lineWidth = 3.4; g.strokeStyle = '#22303c'; g.beginPath(); g.moveTo(s * 16, -95); g.lineTo(s * 5, -89); g.stroke(); }
  g.beginPath(); g.arc(0, -63, 8, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.fillStyle = '#ff8a2c'; g.beginPath(); g.moveTo(-3, -79); g.lineTo(3, -72); g.lineTo(-22, -70); g.fill();
  g.fillStyle = '#22303c'; g.fillRect(-27, -103, 54, 7); g.fillRect(-17, -132, 34, 32); g.fillStyle = '#d8432e'; g.fillRect(-17, -109, 34, 6); g.restore();
}
// The lens hangs over its hot spot on a long handle.
// A robin from above, facing right. spread: 0 with folded wings, 1 in full flight. shade: paint only its shadow.
function paintBird(g, spread, peck, shade) {
  const c = (x, y, rx, ry, col, a = 0) => oval(g, x, y, rx, ry, shade || col, a); g.lineCap = 'round';
  g.fillStyle = shade || '#5a4028'; g.beginPath(); g.moveTo(-40, -9); g.lineTo(-92, -20); g.lineTo(-86, 0); g.lineTo(-92, 20); g.lineTo(-40, 9); g.fill();
  for (const s of [-1, 1]) {
    const w = 30 + spread * 88; g.fillStyle = shade || '#6b4c30'; g.beginPath(); g.moveTo(24, s * 14); g.quadraticCurveTo(26 - spread * 6, s * w * 0.9, -8 - spread * 12, s * w); g.quadraticCurveTo(-50 + spread * 8, s * w * 0.72, -44, s * 14); g.fill();
    if (!shade) { g.strokeStyle = '#4a3220'; g.lineWidth = 2.5; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(-6 - i * 7, s * 18); g.lineTo(-4 - i * 9, s * (18 + (w - 24) * (0.9 - i * 0.1))); g.stroke(); } }
  }
  c(-6, 0, 46, 25, '#7d5a3a'); c(-10, -7, 30, 9, '#94704c'); const x = 40 + peck * 15;
  c(26, 0, 20, 20, '#e2602a'); c(x, 0, 19, 17, '#7d5a3a'); g.fillStyle = shade || '#ffc22e'; g.beginPath(); g.moveTo(x + 15, -7); g.lineTo(x + 38, 0); g.lineTo(x + 15, 7); g.fill();
  if (!shade) { c(x + 6, 0, 11, 13, '#e2602a'); for (const s of [-1, 1]) { c(x + 5, s * 10, 4.4, 4.2, '#fff'); c(x + 6, s * 10.6, 2.8, 2.8, '#14100c'); } }
}
// It circles as a shadow, drops onto a mark, pecks, and climbs away.
function paintBirds(g, T, m, t) {
  const place = (x, y, a, size, high, spread, peck, k) => {
    if (k <= 0) return; g.save(); g.globalAlpha = 0.34 * k; g.translate(x + 12 + high * 0.25, y + 14 + high * 0.2); g.rotate(a); g.scale(size, size); paintBird(g, spread, peck, '#1d1108'); g.restore();
    if (high < 600) { g.save(); g.globalAlpha = min(1, (600 - high) / 260) * k; g.translate(x, y - high); g.rotate(a); g.scale(size, size); paintBird(g, spread, peck); g.restore(); }
  }, flap = 0.8 + 0.2 * sin(t * 13);
  if (m) {
    const q = (t - m.from) / (m.at - m.from), s = t - m.at, a = -0.7;
    if (q < 1) { g.setLineDash([10, 9]); g.lineWidth = 4; g.strokeStyle = `rgba(255,70,30,${0.4 + 0.5 * q})`; g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.stroke(); g.setLineDash([]); const f = max(0, (1 - q) / 0.45); place(m.x - 25, m.y + 20, a, 1.3 + min(1, f) * 0.5, f * 620, flap, 0, min(1, q * 3)); }
    else if (s < 1.3) place(m.x - 25, m.y + 20, a, 1.3, 0, s < 0.2 ? 0.6 - s * 3 : 0, max(0, sin(s * 15)), 1);
    else { const u = (s - 1.3) / 1.1; place(m.x - 25 + u * 420, m.y + 20 - u * 220, a + 0.4, 1.3 + u * 0.4, u * 420, flap, 0, 1 - u); }
  } else if (T) { const p = t * 1.1, k = min(1, (t - T.from) / 1.2); place(T.x + cos(p) * 130, T.y + sin(p) * 95, p + Math.PI / 2, 1.8, 900, 0.95, 0, k); }
}
function paintGlass(g, T, t) {
  const warm = min(1, max(0, (t - T.from) / (T.next - T.from))), out = min(1, max(0, (T.until - t) / 1.2)), k = min(warm * 1.4, 1) * out, x = T.x - 46 - (1 - k) * 260, y = T.y - 104 - (1 - k) * 320, R = 92;
  if (warm > 0.4) {
    const h = (warm - 0.4) / 0.6 * out, hot = t >= T.next; g.globalAlpha = 0.13 * h; g.fillStyle = '#fff3b0'; g.beginPath(); g.moveTo(x - R * 0.9, y + 12); g.lineTo(T.x - 14, T.y); g.lineTo(T.x + 14, T.y); g.lineTo(x + R * 0.9, y + 12); g.fill();
    const S = GLASS.r * (hot ? 1 : 1.9 - 0.9 * h) + sin(t * 14) * 1.6; g.globalAlpha = 0.3 * h; oval(g, T.x, T.y, S * 1.7, S * 1.6, '#ffb02e'); g.globalAlpha = 0.6 * h; oval(g, T.x, T.y, S, S * 0.94, '#ffe27a'); g.globalAlpha = 0.95 * h; oval(g, T.x, T.y, S * 0.5, S * 0.46, '#fffdf0');
    if (hot) { g.globalAlpha = 0.45 * h; for (let i = 0; i < 4; i++) { const q = (t * 0.7 + i / 4) % 1; g.globalAlpha = 0.4 * (1 - q) * h; oval(g, T.x + sin(t * 2 + i * 2) * 12, T.y - 10 - q * 62, 6 + q * 12, 5 + q * 10, '#6d6258'); } }
  }
  g.globalAlpha = 0.95 * k; g.save(); g.translate(x, y); g.lineCap = 'round'; g.save(); g.rotate(-2.3); g.strokeStyle = '#4a2814'; g.lineWidth = 34; g.beginPath(); g.moveTo(R + 34, 0); g.lineTo(R + 210, 0); g.stroke(); g.strokeStyle = '#8f5528'; g.lineWidth = 24; g.beginPath(); g.moveTo(R + 34, -3); g.lineTo(R + 210, -3); g.stroke(); g.strokeStyle = '#c9ced6'; g.lineWidth = 20; g.beginPath(); g.moveTo(R + 4, 0); g.lineTo(R + 26, 0); g.stroke(); g.restore();
  g.globalAlpha = 0.16 * k; oval(g, 0, 0, R, R, '#cfeaff'); g.globalAlpha = 0.95 * k; g.strokeStyle = '#6e7580'; g.lineWidth = 15; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); g.strokeStyle = '#dfe4ea'; g.lineWidth = 8; g.beginPath(); g.arc(-1, -2, R, 0, TAU); g.stroke();
  g.globalAlpha = 0.5 * k; g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, R * 0.74, 3.5, 4.5); g.stroke(); g.restore(); g.globalAlpha = 1;
}
// A fish seen from above, facing right. open: how wide its mouth is. wag: how far the tail swings.
function paintFish(g, open, wag = 0) {
  g.save(); g.translate(-26, 0); g.rotate(wag); g.fillStyle = '#3f7a5a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-24, -16); g.lineTo(-17, 0); g.lineTo(-24, 16); g.fill(); g.restore(); g.fillStyle = '#3f7a5a';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(6, s * 10); g.lineTo(-10, s * 25); g.lineTo(-9, s * 9); g.fill(); }
  oval(g, 0, 0, 34, 14, '#2f5f48'); oval(g, 0, 0, 32, 12.4, '#5fa57a'); oval(g, -2, -3, 27, 6.5, '#a5d6a0'); for (let i = 0; i < 5; i++) oval(g, -20 + i * 8, 3 + (i % 2) * 3, 2.6, 2, '#2f5f48');
  if (open > 0.05) { g.fillStyle = '#7a1f22'; g.beginPath(); g.moveTo(14, 0); g.arc(17, 0, 18, -0.75 * open, 0.75 * open); g.fill(); } for (const s of [-1, 1]) { oval(g, 17, s * 8.5, 4.6, 4.2, '#fff3b0'); oval(g, 18, s * 8.8, 2.2, 2.4, '#111'); }
}
// A frog seen from above, facing right. It crouches before its tongue goes out, and stretches its legs in a hop.
function paintFrog(g, a, t) {
  const H = a.hop ? clamp((t - a.hop.at) / FROG.hop, 0, 1) : 0, up = sin(H * Math.PI), T = a.tongue, wind = T && !T.out ? 1 - clamp((T.at - t) / FROG.wind, 0, 1) : 0, puff = 1 + 0.05 * sin(t * 2.6 + (a.id || 0)) + wind * 0.12;
  g.save(); g.scale(1 + up * 0.35, 1 + up * 0.35); g.lineCap = g.lineJoin = 'round';
  for (const s of [-1, 1]) for (const [w, col] of [[11, '#234d1c'], [7.5, '#4f9a35']]) {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-15, s * 13); g.lineTo(-10 - up * 18, s * (32 - up * 14)); g.lineTo(-32 - up * 20, s * (27 - up * 11)); g.stroke();
    g.lineWidth = w * 0.7; g.beginPath(); g.moveTo(12, s * 13); g.lineTo(17 + up * 11, s * (24 - up * 4)); g.lineTo(27 + up * 13, s * (21 - up * 3)); g.stroke();
    g.lineWidth = w * 0.42; for (const [x, y, d] of [[-32 - up * 20, 27 - up * 11, -1], [27 + up * 13, 21 - up * 3, 1]]) for (const f of [-0.6, 0, 0.6]) { g.beginPath(); g.moveTo(x, s * y); g.lineTo(x + d * 9 * cos(f), s * y + 9 * sin(f)); g.stroke(); }
  }
  g.save(); g.scale(1 - wind * 0.06, puff); oval(g, -4, 0, 29, 21.5, '#234d1c'); oval(g, -4, 0, 27, 19.5, '#5cad3c'); oval(g, -7, 0, 20, 12, '#86cc58'); g.restore();
  for (const s of [-1, 1]) { g.strokeStyle = '#c9ea8a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(8, s * 10); g.quadraticCurveTo(-10, s * 15, -27, s * 8); g.stroke(); } for (const [x, y, r] of [[-15, -5, 3.6], [-6, 6, 4], [-20, 5, 2.6], [1, -5, 2.8]]) oval(g, x, y, r, r * 0.85, '#2f6d24');
  oval(g, 17, 0, 13, 16, '#234d1c'); oval(g, 16.5, 0, 11.6, 14.4, '#5cad3c'); for (const s of [-1, 1]) { oval(g, 17, s * 12, 7.2, 7, '#234d1c'); oval(g, 17, s * 12, 5.6, 5.4, '#ffd23c'); oval(g, 18.6, s * 12, 1.9, 4, '#16210f'); }
  g.strokeStyle = '#234d1c'; g.lineWidth = 1.8; g.beginPath(); g.arc(14, 0, 13.4, -0.8, 0.8); g.stroke(); g.restore();
}
// The part of a fish hole or flytrap that moves.
// A fish trap: a woven basket beside the water, with a line that twitches more as the fish comes closer.
function paintNet(g, b, t, k) {
  const q = min(1, (b.soak || 0) / BUILDS.net.soak), w = sin(t * (3 + q * 16)) * (1 + q * 3);
  if (k && b.done >= 1) { const a = atan2(k.y - b.y, k.x - b.x), L = Math.hypot(k.x - b.x, k.y - b.y) - k.r * 0.8, x = cos(a) * L, y = sin(a) * L; g.strokeStyle = '#fff1cf'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(x / 2, y / 2 - 16 + w, x, y); g.stroke(); oval(g, x, y + w * 0.6, 5.5, 5.5, '#fff'); oval(g, x, y - 1.5 + w * 0.6, 5.5, 3.6, '#e23a2a'); }
  g.rotate(w * 0.012 * q); oval(g, 4, 12, 28, 13, 'rgba(60,30,10,.32)'); oval(g, 0, 5, 24, 17, '#7a4a26'); oval(g, 0, 3, 22, 14.5, '#c98544');
  g.strokeStyle = '#8c5a2e'; g.lineWidth = 2; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(i * 8, -10 + Math.abs(i) * 2); g.lineTo(i * 7, 17 - Math.abs(i) * 2.5); g.stroke(); } for (const y of [1, 8]) { g.beginPath(); g.ellipse(0, y, 21, 9, 0, 0.1, Math.PI - 0.1); g.stroke(); }
  oval(g, 0, -5, 17, 8.5, '#5b3216'); oval(g, 0, -4, 14, 6.4, '#2b140a'); g.strokeStyle = '#e0a867'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-17, -5); g.quadraticCurveTo(0, -36, 17, -5); g.stroke();
}
function paintSnap(g, k, t) {
  const D = SNAP[k.kind], since = t - (k.bit ?? -99), warn = k.strike ? 1 - max(0, k.strike - t) / D.wind : 0, an = atan2((k.ty ?? k.y) - k.y, (k.tx ?? k.x + 1) - k.x), far = Math.hypot((k.tx ?? k.x) - k.x, (k.ty ?? k.y) - k.y);
  g.save(); g.translate(k.x, k.y); g.setLineDash([8, 11]); g.lineWidth = 2 + warn * 2; g.strokeStyle = warn ? `rgba(255,60,30,${0.5 + 0.4 * warn})` : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(0, 0, D.reach, 0, TAU); g.stroke(); g.setLineDash([]); g.lineCap = 'round';
  const out = since < 0.6 ? sin(since / 0.6 * Math.PI) : 0;
  if (k.kind === 'hole') {
    if (!out) { const a = t * (warn ? 3 : 0.7) + k.seed * 6; g.save(); g.rotate(a); g.globalAlpha = 0.55; oval(g, 0, 15, 14, 5, '#071c2c'); g.beginPath(); g.moveTo(-11, 15); g.lineTo(-20, 9); g.lineTo(-20, 21); g.fillStyle = '#071c2c'; g.fill(); g.restore(); }
    for (const q0 of warn ? [0, 0.5] : [0]) { const q = (t * (warn ? 2.4 : 0.35) + q0 + k.seed) % 1; g.globalAlpha = (1 - q) * (warn ? 0.9 : 0.4); g.strokeStyle = '#d9f2ff'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 28 * q, 25 * q, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1;
    if (out) {
      const L = max(30, far) * out; g.rotate(an); g.translate(L - 30, 0); oval(g, 4, 12, 40, 12, 'rgba(20,50,75,.3)'); g.translate(0, -out * 14);
      g.fillStyle = '#c8632c'; g.beginPath(); g.moveTo(-34, 0); g.lineTo(-54, -17); g.lineTo(-48, 0); g.lineTo(-54, 17); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(4, s * 12); g.lineTo(-14, s * 27); g.lineTo(-12, s * 11); g.fill(); }
      oval(g, -2, 0, 38, 16.5, '#d97a34'); oval(g, -4, -4, 32, 9, '#f4a95a'); for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(140,60,20,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(-18 + i * 11, 0, 9, -1, 1); g.stroke(); }
      const m = 0.25 + 0.5 * out; g.fillStyle = '#5a1414'; g.beginPath(); g.moveTo(16, 0); g.arc(20, 0, 16, -m, m); g.fill(); for (const s of [-1, 1]) { oval(g, 17, s * 10, 5, 4.6, '#fff'); oval(g, 18.5, s * 10, 2.5, 2.5, '#111'); }
    }
  } else {
    const busy = k.fed && t < (k.ready || 0) && !out, shut = out ? 0.12 : busy ? 0.16 + 0.05 * sin(t * 7) : 0.72 + 0.05 * sin(t * 1.6 + k.seed * 9) + warn * 0.25;
    const a = since < 20 ? an : k.seed * 6 + sin(t * 0.5) * 0.3, L = out ? 20 + (far - 20) * out : 14; g.rotate(a); g.strokeStyle = '#4f8a2c'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(L - 6, 0); g.stroke(); g.translate(L, 0); oval(g, 12, 12, 26, 13, 'rgba(50,30,12,.25)');
    for (const s of [-1, 1]) {
      g.save(); g.rotate(s * shut); g.fillStyle = '#5d9a35'; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(10, s * 25, 38, s * 6); g.quadraticCurveTo(18, s * -2, -6, 0); g.fill(); g.fillStyle = busy ? '#7fbf4a' : '#e2445c'; g.beginPath(); g.moveTo(0, s * 1); g.quadraticCurveTo(12, s * 17, 33, s * 5); g.quadraticCurveTo(16, 0, 0, s * 1); g.fill();
      g.strokeStyle = '#e9f7b8'; g.lineWidth = 2.2; for (let i = 0; i < 6; i++) { const x = 5 + i * 6; g.beginPath(); g.moveTo(x, s * -0.5); g.lineTo(x + 2, s * -8); g.stroke(); } g.restore();
    }
    if (busy) oval(g, 14, 0, 9, 7, '#6fae3e');
  }
  g.restore();
}
// A leaf along the x axis, from x = a to x = b.
function leafShape(g, a, b, w, fill, vein) {
  const m = a + (b - a) * 0.45; g.fillStyle = fill; g.beginPath(); g.moveTo(a, 0); g.quadraticCurveTo(m, -w * 1.5, b, 0); g.quadraticCurveTo(m, w * 1.5, a, 0); g.fill();
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(a, 0); g.quadraticCurveTo(m, -w * 1.5, b, 0); g.fill(); g.strokeStyle = vein; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a, 0); g.lineTo(b - 3, 0); g.stroke();
}
const box = (g, x, y, w, h, q, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); };
// A garden gnome, standing upright and facing right. wake: 0 for a statue, up to 1 when awake. lift: how high the shovel is raised, or below 0 as it comes down.
function paintGnome(g, a, t, wake, lift) {
  const walk = a.moving && wake >= 1 ? sin(a.step * 0.9) : 0, stone = (c, s) => tone(wake >= 1 ? c : s); g.lineCap = 'round'; g.rotate(walk * 0.09);
  for (const s of [-1, 1]) { const y = 12 - max(0, walk * s) * 5; oval(g, s * 7 + 2, y, 9, 5.5, stone('#3a2415', '#5b5852')); oval(g, s * 7 + 2, y - 1.5, 7, 3.5, stone('#6b4526', '#8d897f')); }
  const arm = lift > 0 ? -1.3 * lift : -lift * 1.1; g.save(); g.translate(13, -12); g.rotate(arm); g.strokeStyle = stone('#5e3a1c', '#66625a'); g.lineWidth = 4; g.beginPath(); g.moveTo(3, 20); g.lineTo(9, -26); g.stroke(); g.save(); g.translate(10, -32); g.rotate(0.13); box(g, -7, -11, 14, 17, 5, '#474d57'); box(g, -5.5, -9.5, 11, 13, 4, stone('#b9c2cd', '#a39f95')); g.restore(); oval(g, 5, 0, 5, 4.6, stone('#f2b68a', '#b5b0a5')); g.restore();
  g.beginPath(); g.moveTo(-15, 10); g.quadraticCurveTo(-19, -12, -9, -20); g.lineTo(9, -20); g.quadraticCurveTo(19, -12, 15, 10); g.closePath(); g.fillStyle = stone('#1d3f8a', '#716d64'); g.fill(); g.beginPath(); g.moveTo(-12, 7); g.quadraticCurveTo(-15, -10, -7, -18); g.lineTo(6, -18); g.quadraticCurveTo(12, -10, 10, 7); g.closePath(); g.fillStyle = stone('#3f74d6', '#a5a196'); g.fill();
  box(g, -16, -1, 32, 5, 2, stone('#2a1a10', '#5b5852')); box(g, -4, -2, 8, 7, 2, stone('#ffd23c', '#c4bfb3'));
  oval(g, 1, -25, 12, 10.5, stone('#d98e5f', '#8d897f')); oval(g, 1, -26, 10.5, 9, stone('#f6c39a', '#bab5aa'));
  g.beginPath(); g.moveTo(-11, -26); g.quadraticCurveTo(-13, -8, 2, -1); g.quadraticCurveTo(16, -9, 13, -26); g.quadraticCurveTo(2, -17, -11, -26); g.fillStyle = stone('#cfc9bd', '#918d83'); g.fill(); g.beginPath(); g.moveTo(-9, -24); g.quadraticCurveTo(-10, -9, 2, -4); g.quadraticCurveTo(13, -10, 11, -24); g.quadraticCurveTo(2, -16, -9, -24); g.fillStyle = stone('#fffdf5', '#cbc6ba'); g.fill();
  if (wake > 0.4) for (const s of [-1, 1]) { oval(g, 3 + s * 4.6, -27, 2.8, 2.8, '#fff'); oval(g, 4 + s * 4.6, -27, 1.5, 1.7, wake >= 1 ? '#a01818' : '#33302a'); g.strokeStyle = stone('#e9e4d6', '#8d897f'); g.lineWidth = 2.4; g.beginPath(); g.moveTo(3 + s * 8, -32); g.lineTo(3 + s * 1.6, -29.6); g.stroke(); } else for (const s of [-1, 1]) { g.strokeStyle = '#66625a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(1 + s * 4.6, -27); g.lineTo(5 + s * 4.6, -27); g.stroke(); }
  oval(g, 4, -22.5, 3.8, 3.2, stone('#ee8f72', '#a8a399'));
  g.beginPath(); g.moveTo(-14, -30); g.quadraticCurveTo(-8, -52, -3 + walk * 2, -66); g.quadraticCurveTo(10, -52, 16, -30); g.quadraticCurveTo(1, -37, -14, -30); g.fillStyle = stone('#8f1414', '#716d64'); g.fill(); g.beginPath(); g.moveTo(-11, -32.5); g.quadraticCurveTo(-6, -50, -3 + walk * 2, -61); g.quadraticCurveTo(6, -50, 10, -33.5); g.quadraticCurveTo(0, -38, -11, -32.5); g.fillStyle = stone('#e23a2a', '#aaa59a'); g.fill();
}
// A fairy hovering upright. shake: her wand is up.
function paintFairy(g, a, t, shake) {
  g.lineCap = 'round'; for (const s of [-1, 1]) for (const [L, w, y] of [[25, 0.65, -14], [18, -0.35, -9]]) { const f = sin(t * 38 + (a.id || 0)) * 0.2; g.save(); g.translate(s * 2, y); g.scale(s, 1); g.rotate(-w + f); g.globalAlpha = 0.72; oval(g, L * 0.55, 0, L * 0.55, 7, tone('#d8f6ff')); g.strokeStyle = tone('#8fc3ea'); g.lineWidth = 1.2; g.stroke(); g.globalAlpha = 1; g.restore(); }
  g.strokeStyle = tone('#f3b48c'); g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2.5, 2); g.lineTo(s * 3 - 3 + sin(t * 4 + s) * 1.5, 13); g.stroke(); }
  g.beginPath(); g.moveTo(-3, -15); g.lineTo(-11, 3); for (let i = 0; i < 4; i++) g.lineTo(-11 + 5.5 * i + 2.75, i % 1 ? 3 : 7), g.lineTo(-11 + 5.5 * (i + 1), 3); g.lineTo(3, -15); g.closePath(); g.fillStyle = tone('#ff7fc0'); g.fill(); g.strokeStyle = tone('#b83e86'); g.lineWidth = 1.4; g.stroke();
  const h = shake ? -28 + sin(t * 30) * 3 : -8 + sin(t * 3) * 2; g.strokeStyle = tone('#f6c39a'); g.lineWidth = 2.8; g.beginPath(); g.moveTo(3, -12); g.lineTo(11, h + 3); g.moveTo(-3, -12); g.lineTo(-9, -5); g.stroke(); g.strokeStyle = tone('#fff2c4'); g.lineWidth = 2; g.beginPath(); g.moveTo(11, h + 3); g.lineTo(17, h - 8); g.stroke();
  g.fillStyle = tone('#ffe45c'); g.beginPath(); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU - 1.57, R = (i % 2 ? 2.6 : 6) * (shake ? 1.4 : 1); g.lineTo(17.5 + cos(q) * R, h - 10 + sin(q) * R); } g.fill();
  oval(g, 0, -22, 8, 8.4, tone('#e8a13a')); oval(g, 0, -20.5, 6.4, 6.4, tone('#f9cfa8')); g.beginPath(); g.arc(0, -22, 7.6, Math.PI, TAU); g.quadraticCurveTo(1, -21, -7.6, -22); g.fillStyle = tone('#ffc84f'); g.fill(); oval(g, 0, -31, 3.6, 3.4, tone('#ffc84f')); for (const s of [-1, 1]) { oval(g, s * 2.6, -20, 1.2, 1.6, tone('#3a2415')); oval(g, s * 4.3, -17.6, 1.5, 1, tone('#ff9a9a')); }
}
const TREATS = {
  lunch(g) {
    oval(g, 5, 10, 38, 24, 'rgba(60,35,14,.35)'); g.save(); g.rotate(-0.2); box(g, -33, -22, 66, 44, 4, '#f7f3ea'); g.fillStyle = 'rgba(214,50,50,.75)'; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(-33 + i * 11, -22 + j * 11, 11, 11); g.restore();
    const T = (d, c) => { g.beginPath(); g.moveTo(-22, 13 - d); g.lineTo(22, 13 - d); g.lineTo(4, -15 - d); g.closePath(); g.fillStyle = c; g.fill(); g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = 5; g.stroke(); }; T(0, '#a8692c'); T(3, '#f3dba6'); T(5, '#e23a2a'); T(7, '#7cc04a'); T(9, '#ffd24a'); T(12, '#a8692c'); T(13.5, '#f6e3b4');
  },
  cake(g) {
    oval(g, 4, 11, 22, 13, 'rgba(60,35,14,.35)'); g.beginPath(); g.moveTo(-17, -2); g.lineTo(-12, 15); g.lineTo(12, 15); g.lineTo(17, -2); g.closePath(); g.fillStyle = '#7fc6f0'; g.fill(); g.strokeStyle = '#4b93c4'; g.lineWidth = 1.6; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 5, -1); g.lineTo(i * 3.6, 14); g.stroke(); }
    for (const [y, r, c] of [[-3, 20, '#d9589a'], [-5, 18.5, '#ff9ccf'], [-12, 13.5, '#ffb4dc'], [-19, 8, '#ffd0ea']]) oval(g, 0, y, r, r * 0.52, c); for (const [x, y, c] of [[-11, -7, '#ffe45c'], [9, -8, '#8dffd6'], [-3, -14, '#fff'], [6, -15, '#ffe45c'], [1, -5, '#9ad4ff']]) oval(g, x, y, 1.8, 1.4, c); oval(g, 0, -24, 4.4, 4.4, '#e2203a'); oval(g, -1.3, -25.4, 1.4, 1.2, '#ffb0b0');
  },
  jelly(g, r, f) {
    oval(g, 5, 9, 28, 20, 'rgba(20,22,44,.4)'); const S = (m, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 50; i++) { const a = i / 50 * TAU, d = m * (24 + 7 * cos(a * 5)); g.lineTo(cos(a - 1.57) * d, sin(a - 1.57) * d); } g.fill(); }; S(1.05, '#1f8f72'); S(0.94, '#5df0c0'); S(0.6, '#a8ffe2'); for (let i = 0; i < 7; i++) oval(g, (r() - 0.5) * 28, (r() - 0.5) * 26, 2, 2, '#fffbd0'); oval(g, -8, -11, 6, 3, 'rgba(255,255,255,.85)', -0.4);
  },
  astro(g) {
    g.rotate(-0.25); oval(g, 6, 11, 40, 25, 'rgba(20,22,44,.42)'); box(g, -36, -22, 72, 44, 6, '#8f97ab'); box(g, -34, -21, 68, 40, 5, '#e9edf5'); g.strokeStyle = '#b9c1d2'; g.lineWidth = 2; for (const x of [-30, 30]) { g.beginPath(); g.moveTo(x, -20); g.lineTo(x, 18); g.stroke(); } for (const [y, c] of [[-14, '#7a4a30'], [-4, '#fff3d6'], [6, '#ff9cc0']]) box(g, -23, y, 46, 10, 2, c); for (let i = 0; i < 12; i++) oval(g, -20 + (i * 17) % 40, -11 + (i * 11) % 25, 1.3, 1, 'rgba(60,30,30,.4)');
  },
  candy(g, r) { // three gummy drops
    const C = [['#e8246f', '#ff6fa8'], ['#19a65a', '#66dd96'], ['#f28a00', '#ffc04d']];
    [[-13, 5], [13, 8], [1, -13]].forEach(([x, y], i) => { oval(g, x + 4, y + 7, 15, 12, 'rgba(60,30,10,.35)'); oval(g, x, y, 15, 14, C[i][0]); oval(g, x - 1, y - 2, 11.5, 10, C[i][1]); for (let n = 0; n < 9; n++) oval(g, x + (r() - 0.5) * 22, y + (r() - 0.5) * 20, 1.1, 1.1, '#fff'); oval(g, x - 4, y - 6, 4.5, 2.6, 'rgba(255,255,255,.8)', -0.5); });
  },
  cookie(g, r) {
    oval(g, 6, 10, 38, 35, 'rgba(60,30,10,.4)'); oval(g, 0, 0, 38, 36, '#a8682a'); oval(g, -2, -3, 35, 32, '#dda257');
    for (let i = 0; i < 11; i++) { const a = r() * TAU, d = r() * 27; oval(g, cos(a) * d - 2, sin(a) * d * 0.9 - 3, 5, 4.2, '#4a2412'); oval(g, cos(a) * d - 3, sin(a) * d * 0.9 - 4.5, 1.8, 1.1, '#8d5532'); }
  },
  strawb(g) {
    g.rotate(0.4); g.save(); g.translate(5, 9); g.fillStyle = 'rgba(60,30,10,.4)'; const P = () => { g.beginPath(); g.moveTo(-26, -8); g.bezierCurveTo(-30, -36, 30, -36, 27, -8); g.bezierCurveTo(25, 14, 8, 34, 0, 36); g.bezierCurveTo(-8, 34, -25, 14, -26, -8); g.fill(); }; P(); g.restore(); g.fillStyle = '#c3142c'; P(); g.save(); g.translate(-2, -3); g.scale(0.86, 0.86); g.fillStyle = '#f0324a'; P(); g.restore();
    for (const [x, y] of [[-14, -8], [0, -10], [14, -8], [-8, 4], [8, 4], [0, 16], [-15, 5], [15, 5], [-5, 24]]) oval(g, x, y, 1.5, 2.6, '#ffe38a'); oval(g, -12, -18, 6, 3, 'rgba(255,255,255,.6)', -0.5);
    for (let i = 0; i < 5; i++) { g.save(); g.translate(0, -27); g.rotate(i / 5 * TAU + 0.3); leafShape(g, 0, 17, 5, '#4faa35', '#2c6b1b'); g.restore(); }
  },
  honey(g) {
    oval(g, 3, 5, 31, 25, 'rgba(90,45,5,.35)'); g.fillStyle = '#e08a00'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, d = 27 + sin(a * 3 + 1) * 4 + sin(a * 5) * 2; g.lineTo(cos(a) * d, sin(a) * d * 0.84); } g.fill(); oval(g, -1, -2, 22, 17, '#ffb21c'); oval(g, 2, 3, 13, 9, '#ffcf55'); oval(g, -10, -9, 8, 3.6, 'rgba(255,255,255,.85)', -0.5); oval(g, 27, 15, 5, 4, '#ffb21c');
  },
  chip(g) {
    g.rotate(-0.3); oval(g, 6, 11, 38, 25, 'rgba(60,30,10,.38)'); oval(g, 0, 0, 38, 27, '#d99a1f'); oval(g, 0, -2, 35, 24, '#ffdc68'); g.strokeStyle = '#efb93a'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = -3; i < 4; i++) { const h = 20 * Math.sqrt(1 - (i / 4) ** 2); g.beginPath(); g.moveTo(i * 9, -h - 1); g.quadraticCurveTo(i * 9 + 5, 0, i * 9, h - 3); g.stroke(); } oval(g, 14, 8, 4, 2.6, '#c98a1c'); oval(g, -20, -5, 3, 2, '#c98a1c');
  },
  acorn(g) {
    g.rotate(0.7); oval(g, 6, 8, 33, 24, 'rgba(60,30,10,.4)'); g.fillStyle = '#9a5a22'; g.beginPath(); g.moveTo(-6, -22); g.bezierCurveTo(26, -24, 34, -6, 41, 0); g.bezierCurveTo(34, 6, 26, 24, -6, 22); g.fill(); g.fillStyle = '#c98a45'; g.beginPath(); g.moveTo(-4, -17); g.bezierCurveTo(18, -19, 26, -6, 33, -3); g.bezierCurveTo(20, 1, 8, 3, -4, 2); g.fill();
    oval(g, -14, 0, 15, 26, '#5e3a1c'); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) oval(g, -22 + i * 5.4, -17 + j * 8.4 + (i % 2) * 3, 2.6, 3.3, '#86572c'); g.strokeStyle = '#4a2c14'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, 0); g.lineTo(-38, -5); g.stroke();
  },
  popcorn(g, r) {
    oval(g, 3, 6, 18, 14, 'rgba(60,30,10,.35)'); const L = Array.from({ length: 6 }, (_, i) => [cos(i / 6 * TAU + r()) * 9, sin(i / 6 * TAU + r()) * 8]); for (const [x, y] of L) oval(g, x, y, 9, 8.4, '#ecd08a'); for (const [x, y] of L) oval(g, x - 1, y - 2, 7.4, 6.6, '#fffaf0'); oval(g, 0, 0, 7, 6, '#fff'); oval(g, 3, 4, 4, 3, '#e3a83a');
  },
  icepop(g, r, f) {
    oval(g, 6, 8, 40 * (1.3 - 0.3 * f.amount / f.max), 24, 'rgba(255,130,80,.35)'); g.rotate(-0.5); box(g, 24, -4.5, 32, 9, 4, '#a8753c'); box(g, 25, -4, 30, 6, 3, '#e2b57a'); box(g, -36, -17, 64, 34, 16, '#e2452a'); box(g, -36, -17, 42, 34, 16, '#ff9d2e'); box(g, -36, -17, 22, 34, 16, '#ffd84a'); for (const y of [-6, 6]) box(g, -26, y - 2, 44, 4, 2, 'rgba(255,255,255,.35)'); oval(g, -22, -11, 8, 2.6, 'rgba(255,255,255,.85)');
  },
  chestnut(g) {
    oval(g, 5, 9, 32, 26, 'rgba(30,14,8,.45)'); g.fillStyle = '#54240f'; g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(20, -24, 34, -8, 29, 10); g.bezierCurveTo(22, 28, -22, 28, -29, 10); g.bezierCurveTo(-34, -8, -20, -24, 0, -30); g.fill(); oval(g, -3, -2, 22, 17, '#7a3b1e'); oval(g, 0, 17, 21, 7, '#d8ab72'); g.strokeStyle = '#ffe0a0'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-9, -13); g.lineTo(8, 3); g.moveTo(8, -13); g.lineTo(-9, 3); g.stroke(); oval(g, -14, -9, 5, 2.6, 'rgba(255,255,255,.5)', -0.7);
  },
  mallow(g) {
    g.rotate(0.35); oval(g, 6, 11, 30, 21, 'rgba(30,14,8,.4)'); box(g, -26, -20, 52, 42, 14, '#d9b98f'); box(g, -26, -22, 52, 38, 14, '#fff6e8'); box(g, -26, -22, 52, 12, 9, '#c98a45'); box(g, -22, -21, 40, 6, 5, '#8a5224'); oval(g, 17, 5, 5, 8, 'rgba(201,138,69,.6)'); oval(g, -14, 2, 4, 6, 'rgba(255,255,255,.9)');
  },
};
// Dead bugs are gray, whatever they were in life, under a small sign that says they are food.
const DEAD = new Set(['wasp', 'meat', 'feast', 'mantis', 'dragon', 'carcass', 'frog', 'xeno', 'alien']), bodies = new Map();
function corpse(kind) {
  let c = bodies.get(kind); if (c) return c;
  const s = make(320, 320), a = s.getContext('2d'); a.translate(160, 160); a.scale(2, 2); paintFood(a, { kind, x: 0, y: 0, amount: 1, max: 1, seed: 0 }, true);
  c = make(320, 320); const g = c.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, 320, 320); g.globalCompositeOperation = 'destination-in'; g.drawImage(s, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(168,162,154,.5)'; g.fillRect(0, 0, 320, 320); bodies.set(kind, c); return c;
}
function paintFood(g, f, raw) {
  if (!raw && DEAD.has(f.kind)) {
    const k = 0.62 + 0.38 * f.amount / f.max, up = f.r + 13; g.save(); g.translate(f.x, f.y); g.save(); g.rotate(f.seed * 6); g.scale(k, k); g.drawImage(corpse(f.kind), -80, -80, 160, 160); g.restore();
    oval(g, 0, -up, 10, 10, '#241a12'); g.strokeStyle = '#e8bb57'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, -up, 10, 0, TAU); g.stroke(); oval(g, -2, 1.8 - up, 5, 3.6, '#a4cf4f'); oval(g, 2.6, -1.8 - up, 4.2, 3.2, '#ffd23c'); g.restore(); return;
  }
  const left = f.amount / f.max, r = rng(f.seed * 1e9); g.save(); g.translate(f.x, f.y);
  if (f.line !== undefined) { g.strokeStyle = 'rgba(225,248,252,.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 3, 33 + sin(f.x + f.y) * 2, 25, 0, 0, TAU); g.stroke(); if (f.kind !== 'raft') g.scale(0.72, 0.72); }
  if (f.kind === 'seeds') {
    const n = max(1, Math.ceil(left * 22));
    for (let i = 0; i < 22; i++) { const d = 25 * Math.sqrt(i / 22), t = i * 2.4 + r(), x = cos(t) * d, y = sin(t) * d * 0.85, an = r() * 3; if (i >= n) continue;
      oval(g, x + 1.5, y + 3, 7, 4.2, 'rgba(80,40,14,.4)', an); oval(g, x, y, 7, 4.2, '#5d8f2c', an); oval(g, x - 0.8, y - 1, 5, 2.4, '#a4cf4f', an); }
  } else if (f.kind === 'frog') { g.save(); g.scale(0.75 + 0.25 * left, 0.75 + 0.25 * left); g.rotate(f.seed * 6); paintFrog(g, { id: 0 }, 0); g.restore();
  } else if (f.kind === 'dragon') { g.save(); g.scale(0.7 + 0.3 * left, 0.7 + 0.3 * left); g.rotate(f.seed * 6); oval(g, -14, 7, 40, 12, 'rgba(50,20,10,.3)'); g.globalAlpha = 0.75; paintDragon(g, { id: 0 }, 0); g.restore();
  } else if (f.kind === 'fish') { const z = 0.75 + 0.35 * left; g.rotate(f.seed * 6); g.scale(z, z); oval(g, 4, 8, 38, 14, 'rgba(50,30,12,.28)'); paintFish(g, 0, 0.2);
  } else if (f.kind === 'carrot') { const z = 0.7 + 0.4 * left; g.rotate(-0.5 + f.seed); g.scale(z, z); oval(g, 3, 8, 32, 10, 'rgba(50,30,12,.28)'); g.fillStyle = '#ff8a2c'; g.beginPath(); g.moveTo(-18, -11); g.quadraticCurveTo(12, -11, 34, 2); g.quadraticCurveTo(10, 12, -18, 11); g.quadraticCurveTo(-25, 0, -18, -11); g.fill(); g.strokeStyle = '#c9601a'; g.lineWidth = 2; for (const x of [-10, 0, 10]) { g.beginPath(); g.moveTo(x, -8 + x * 0.2); g.lineTo(x + 2, -1); g.stroke(); } for (const a of [2.6, 3.14, 3.7]) { g.save(); g.translate(-18, 0); g.rotate(a); leafShape(g, 0, 20, 5, '#5d9a35', '#355f1c'); g.restore(); }
  } else if (f.kind === 'greens') { g.scale(0.6 + 0.4 * left, 0.6 + 0.4 * left); for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * 1.1 + f.seed * 6); oval(g, 14, 5, 15, 7, 'rgba(50,30,12,.25)'); leafShape(g, 1, 28, 8, i % 2 ? '#5d9a35' : '#78b544', '#355f1c'); g.restore(); } oval(g, 0, 0, 9, 7, '#e2445c'); oval(g, -1, -2, 5, 3, '#ff8a9c');
  } else if (f.kind === 'raft') { g.rotate(f.seed * 6); const S = 0.65 + 0.35 * left; g.scale(S, S); oval(g, 3, 6, 34, 14, 'rgba(20,50,60,.3)'); leafShape(g, -36, 36, 15, '#6cc04a', '#2f6d1e');
  } else if (f.kind === 'leaf') {
    // A rosette seen from above. Cut leaves leave their stalks, and grow back.
    const n = Math.ceil(left * 13), S = 0.8 + 0.35 * min(1, f.max / 700); g.scale(S, S); oval(g, 4, 7, 32, 28, 'rgba(60,35,14,.3)');
    for (let i = 0; i < 13; i++) {
      const inner = i > 7, an = i * 2.4 + f.seed * 6, len = inner ? 24 : 39; g.save(); g.rotate(an); g.strokeStyle = '#3f7a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(i < n ? len - 6 : 13, 0); g.stroke();
      if (i < n) { leafShape(g, 7, len, inner ? 8 : 11, inner ? '#7ed058' : '#55a83c', '#2f6d1e'); }
      g.restore();
    }
    oval(g, 0, 0, 5, 5, '#b9ec7c');
  } else if (f.kind === 'berry') {
    const R = 12 + 20 * Math.sqrt(left); oval(g, 4, 8, R, R * 0.92, 'rgba(80,40,14,.4)'); oval(g, 0, 0, R, R * 0.96, '#6d1f7c'); oval(g, -R * 0.1, -R * 0.12, R * 0.82, R * 0.76, '#9736a3'); oval(g, -R * 0.34, -R * 0.4, R * 0.3, R * 0.18, '#eab0ee', -0.6);
    g.fillStyle = '#4e9430'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i / 5 * TAU + 0.3); g.beginPath(); g.moveTo(0, -2.5); g.lineTo(R * 0.5, 0); g.lineTo(0, 2.5); g.fill(); g.restore(); }
  } else if (TREATS[f.kind]) { const s = 0.6 + 0.4 * Math.sqrt(left); g.scale(s, s); TREATS[f.kind](g, r, f);
  } else if (f.kind === 'cheese') {
    const R = 18 + 28 * Math.sqrt(left); oval(g, 6, 11, R, R * 0.86, 'rgba(20,22,44,.45)'); const W = (m, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU, d = R * m * (1 + 0.05 * sin(a * 3) + 0.04 * sin(a * 7)); g.lineTo(cos(a) * d, sin(a) * d * 0.9); } g.fill(); }; W(1, '#c58a12'); g.translate(-2, -5); W(0.95, '#ffd84a'); W(0.8, '#ffe683'); for (let i = 0; i < 8; i++) { const a = r() * TAU, d = r() * R * 0.68, s = 3 + r() * 6; oval(g, cos(a) * d, sin(a) * d * 0.9, s, s * 0.85, '#c58a12'); oval(g, cos(a) * d + 1, sin(a) * d * 0.9 + 1.4, s * 0.78, s * 0.62, '#eebb30'); }
  } else if (f.kind === 'cell') {
    g.rotate(0.5); g.scale(0.75 + 0.25 * left, 0.75 + 0.25 * left); oval(g, 5, 9, 30, 17, 'rgba(20,22,44,.45)'); box(g, 22, -6, 7, 12, 2, '#9aa5bd'); box(g, -26, -14, 49, 28, 6, '#2b2f3d'); box(g, -23, -11, 43, 22, 4, '#454c61'); box(g, -20, -8, 37 * left + 2, 16, 3, '#6dff8a'); box(g, -20, -8, 37 * left + 2, 5, 3, '#d0ffd9'); for (const [x, y, s] of [[-30, 11, 6], [18, 17, 5], [29, 12, 4]]) oval(g, x, y, s, s * 0.8, '#8dffa4');
  } else if (f.kind === 'xeno') { g.scale(0.65 + 0.35 * left, 0.65 + 0.35 * left); g.rotate(f.seed * 6); paintXeno(g, { moving: false }, 0);
  } else if (f.kind === 'alien') { const s = 0.6 + 0.35 * left; g.scale(s, s); g.rotate(f.seed * 6); paintAlien(g, { moving: false }, 0);
  } else if (f.kind === 'biscuit') {
    const R = 18 + 28 * Math.sqrt(left), P = m => { g.beginPath(); const q = rng(5); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, d = R * m * (0.86 + q() * 0.2); g.lineTo(cos(a) * d, sin(a) * d * 0.9); } g.closePath(); };
    g.save(); g.translate(6, 11); P(1); g.fillStyle = 'rgba(80,40,14,.45)'; g.fill(); g.restore(); P(1); g.fillStyle = '#a8621f'; g.fill(); g.translate(-3, -5); P(0.92); g.fillStyle = '#f4bd62'; g.fill();
    for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * R * 0.68; oval(g, cos(a) * d, sin(a) * d * 0.9, 4.5, 3.8, '#54270f'); oval(g, cos(a) * d - 1, sin(a) * d * 0.9 - 1, 1.6, 1, '#94532d'); }
  } else if (f.kind === 'wasp') { g.scale(0.65 + 0.35 * left, 0.65 + 0.35 * left); g.rotate(f.seed * 6); paintWasp(g, {}, 0, true);
  } else if (f.kind === 'meat') { g.scale(0.6 + 0.4 * left, 0.6 + 0.4 * left); g.rotate(2.2); g.globalAlpha = 0.9; paintBeetle(g, { moving: false }, 0); g.globalAlpha = 1; oval(g, -8, 2, 11, 8, '#e79a86'); oval(g, -10, 0, 7, 4, '#f6c3b2');
  } else if (f.kind === 'feast') { const s = 0.55 + 0.35 * left; g.scale(s, s); g.globalAlpha = 0.92; paintCentipede(g, { a: -1.57, tail: Array.from({ length: 10 }, (_, i) => { const q = (i + 1) * 0.5; return [cos(q) * (30 - i) - 6, sin(q) * (30 - i)]; }) }, 24, 0, 0);
  } else if (f.kind === 'mantis') { const s = 0.6 + 0.35 * left; g.scale(s, s); g.globalAlpha = 0.92; g.rotate(0.7); paintMantis(g, { moving: false, step: 0, biteT: -9 }, 0);
  } else { g.scale(0.6 + 0.4 * left, 0.6 + 0.4 * left); g.globalAlpha = 0.95; g.rotate(2.6); paintSpider(g, { moving: false, step: 0 }, 0); }
  g.restore();
}

// A small picture of a map, for the campaign screen.
export function mapPicture(c, map) {
  const was = WORLD.size; resize('small');
  const M = MAPS[map], g = c.getContext('2d'), s = c.width / 900, r = rng(5); g.save(); g.scale(s, s); g.fillStyle = M.theme.base; g.fillRect(0, 0, 900, 900);
  for (let i = 0; i < 700; i++) { const q = 2 + r() * 7; oval(g, r() * 900, r() * 900, q, q * 0.7, M.theme.grit[i % 5]); }
  g.save(); g.translate(0, -90); g.scale(0.62, 0.62); paintLand(g, map, M.theme); g.restore();
  const list = M.centre ? [[450, 420, M.centre[0] * 1.2, M.centre[1]]] : []; for (const [x, y, q, kind] of M.block) list.push([x * 0.62, y * 0.62 - 90, q * 1.35, kind]);
  list.forEach(([x, y, q, kind], i) => (BLOCKS[kind] || paintRock)(g, { x, y, r: q, seed: 0.13 + i * 0.07 })); g.restore(); resize(was);
}

export class Renderer {
  constructor(canvas) { this.head = this.foot = 0;
    this.cv = canvas; this.g = canvas.getContext('2d'); this.cam = { x: 400, y: 1200, z: 1 }; this.bits = []; this.goo = []; this.pings = [];
    this.fogOn = true; this.shake = 0; this.rich = true; this.words = []; this.rings = []; this.nips = []; this.colours = null; this.film = false; // film: no health bars, for the title screen
  }
  // colours: null for the ants' natural looks, or the names of the team colours, yours first.
  dress(colours = this.colours) { this.colours = colours; this.game?.colonies.forEach((c, i) => { SKIN[i] = dyed(colours?.[i]) || SKINS[c.kind]; }); sprites.clear(); allySprites.clear(); this.trT = 0; }
  // With team colours on, everyone stands on a disc of their side's colour.
  discs(on, k, t) {
    if (!this.colours?.[1]) return; const g = this.g, G = this.game; // a look alone, without team colours, needs no discs
    for (const { id: team } of G.colonies) {
      g.beginPath(); for (const a of G.ants) if (a.team === team && on(a) && a.order.kind !== 'dug' && (!team || (this.shown(a.x, a.y) && !G.unseen(a, 0)))) { const x = a.ox + (a.x - a.ox) * k, y = a.oy + (a.y - a.oy) * k, R = a.r * 1.5; g.moveTo(x + R, y); g.arc(x, y, R, 0, TAU); }
      g.fillStyle = SKIN[team].dot; g.globalAlpha = 0.28; g.fill(); g.globalAlpha = 0.9; g.strokeStyle = SKIN[team].dot; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
    }
  }
  start(game) {
    this.game = game; game.fit(); if (this.fogC?.width !== WORLD.fw || this.fogC.height !== WORLD.fh || this.trC.length !== game.colonies.length) { this.fogC = make(WORLD.fw, WORLD.fh); this.fogA = new Float32Array(WORLD.fw * WORLD.fh); this.trC = game.colonies.map(() => make(WORLD.tw, WORLD.th)); }
    this.dress(); this.paintAll(); this.wetness = game.raining() ? 1 : 0; this.words = []; this.rings = []; this.goo = []; this.fogA.fill(1); this.bits = []; this.pings = []; this.trT = 0; }
  // What lies past the edge of the map: more of the same ground, overgrown and in shadow, so the view never ends in a black strip.
  paintRim() {
    const T = MAPS[this.game.map].theme, M = RIM, r = rng(19), c = make((WORLD.w + M * 2) / 2, (WORLD.h + M * 2) / 2), g = c.getContext('2d'); g.scale(0.5, 0.5); g.translate(M, M); g.fillStyle = T.base; g.fillRect(-M, -M, WORLD.w + M * 2, WORLD.h + M * 2);
    const spots = Array.from({ length: 2600 * WORLD.s }, () => { const side = r() < 0.6, d = r() * r() * M; return side ? [r() * (WORLD.w + M * 2) - M, r() < 0.5 ? -d : WORLD.h + d + 20] : [r() < 0.5 ? -d - 6 : WORLD.w + d + 6, r() * (WORLD.h + M * 2) - M]; }).sort((a, b) => a[1] - b[1]);
    for (const [x, y] of spots) {
      if (T.bare || (T.litter === 'snow' && r() < 0.6)) { const s = 9 + r() * 24; oval(g, x + 4, y + 7, s, s * 0.7, 'rgba(20,10,12,.4)'); oval(g, x, y, s, s * 0.75, T.grit[floor(r() * 5)]); oval(g, x - s * 0.25, y - s * 0.25, s * 0.45, s * 0.25, 'rgba(255,255,255,.16)'); continue; }
      for (let i = 0; i < 7; i++) { const an = -Math.PI / 2 + (r() - 0.5) * 1.9, L = 26 + r() * 40, bx = x + (r() - 0.5) * 24, ex = bx + cos(an) * L, ey = y + sin(an) * L; g.beginPath(); g.moveTo(bx - 4, y); g.quadraticCurveTo(bx - 2, y - L * 0.6, ex, ey); g.quadraticCurveTo(bx + 4, y - L * 0.5, bx + 4, y); g.fillStyle = (T.blades || ['#5c8a2c', '#7aa83c', '#3f6b24', '#8fbf4c'])[floor(r() * 4)]; g.fill(); }
    }
    const night = T.litter === 'moon', far = night ? '9,10,26' : '22,13,7';
    // Darker the further out you look.
    for (const [x0, y0, x1, y1] of [[0, 0, -M, 0], [WORLD.w, 0, WORLD.w + M, 0], [0, 0, 0, -M], [0, WORLD.h, 0, WORLD.h + M]]) { const k = g.createLinearGradient(x0, y0, x1, y1); k.addColorStop(0, `rgba(${far},.3)`); k.addColorStop(0.35, `rgba(${far},${night ? 0.9 : 0.72})`); k.addColorStop(1, `rgba(${far},1)`); g.fillStyle = k; if (x1 !== x0) g.fillRect(min(x0, x1), -M, M, WORLD.h + M * 2); else g.fillRect(-M, min(y0, y1), WORLD.w + M * 2, M); }
    if (night) for (let i = 0; i < 900; i++) { const x = r() * (WORLD.w + M * 2) - M, y = r() * (WORLD.h + M * 2) - M, d = max(-x, x - WORLD.w, -y, y - WORLD.h); if (d < 60) continue; const s = 1 + r() * r() * 3.4; g.globalAlpha = min(1, d / 160) * (0.4 + r() * 0.6); oval(g, x, y, s, s, ['#fff', '#cfe0ff', '#ffe9b8'][floor(r() * 3)]); } g.globalAlpha = 1;
    return c;
  }
  paintAll() { this.rim = this.paintRim(); this.ground = paintGround(this.game.rocks, (this.rich ? 1.6 : 1) * (WORLD.area > 1.5 ? 0.8 : 1), MAPS[this.game.map].theme, this.game.map, this.game.vents); this.shade ||= paintShade(); }
  setRich(on) { if (on === this.rich) return; this.rich = on; if (this.game) { this.paintAll(); this.resize(); } }
  resize() {
    const d = min(window.devicePixelRatio || 1, this.rich ? 2 : 1), b = this.cv.getBoundingClientRect(); this.w = b.width || 1; this.h = b.height || 1; this.d = d;
    this.cv.width = Math.round(this.w * d); this.cv.height = Math.round(this.h * d); this.clampCam();
  }
  minZoom() { return max(0.32, min(this.w / WORLD.w, this.h / WORLD.h)); }
  clampCam() {
    const c = this.cam; c.z = max(this.minZoom(), min(2.4, c.z)); const hw = this.w / 2 / c.z, hh = this.h / 2 / c.z, m = 40, up = m + this.head / c.z, down = m + this.foot / c.z; // head and foot: how much of the window buttons cover on a phone
    c.x = hw * 2 > WORLD.w + m * 2 ? WORLD.w / 2 : max(hw - m, min(WORLD.w - hw + m, c.x)); c.y = hh * 2 > WORLD.h + up + down ? (WORLD.h + down - up) / 2 : max(hh - up, min(WORLD.h - hh + down, c.y));
  }
  toWorld(sx, sy) { return { x: (sx - this.w / 2) / this.cam.z + this.cam.x, y: (sy - this.h / 2) / this.cam.z + this.cam.y }; }
  toScreen(x, y) { return { x: (x - this.cam.x) * this.cam.z + this.w / 2, y: (y - this.cam.y) * this.cam.z + this.h / 2 }; }
  // ---------- things that only move for show, on High ----------
  // Grass that leans with the wind, in the same places every time for a map.
  grass(t, on) {
    if (this.blades?.map !== WORLD.size + this.game.map) {
      const r = rng(613), list = [], M = MAPS[this.game.map]; const petals = M.theme.litter === 'petals';
      for (let i = 0; i < (M.theme.blades ? M.theme.bare ? 0 : 50 : 190) * WORLD.area; i++) { const x = r() * WORLD.w, y = r() * WORLD.h; if (terrain(this.game.map).ice.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + 20) || terrain(this.game.map).streams.some(l => l.some(p => Math.hypot(p[0] - x, p[1] - y) < 44)) || this.game.rocks.some(k => Math.hypot(k.x - x, k.y - y) < k.r + 14) || this.game.colonies.some(c => Math.hypot(c.x - x, c.y - y) < 150)) continue; list.push({ x, y, s: 0.7 + r() * 0.8, k: r() * 9, f: r() < (petals ? 0.4 : 0.14) ? ['#ffffff', '#ffd23c', '#ff8fb0'][floor(r() * 3)] : null }); }
      this.blades = { map: WORLD.size + this.game.map, list };
    }
    const g = this.g; g.lineCap = 'round';
    const near = this.blades.list.filter(on); for (const b of near) oval(g, b.x + 6, b.y + 3, 14 * b.s, 5 * b.s, 'rgba(60,34,14,.26)');
    for (const [c, col] of (MAPS[this.game.map].theme.blades || ['#5c8a2c', '#7fae3c', '#a3cc55']).slice(0, 3).entries()) { g.strokeStyle = col; g.lineWidth = 2.6 - c * 0.4; g.beginPath(); for (const b of near) for (let i = c; i < 8; i += 3) { const lean = sin(t * 1.3 + b.x * 0.008 + b.k + i * 0.3) * 4 + (i - 3.5) * 4, h = (17 + (i * 7 % 11)) * b.s, x = b.x + (i - 3.5) * 2; g.moveTo(x, b.y); g.quadraticCurveTo(x + lean * 0.2, b.y - h * 0.6, x + lean * b.s, b.y - h); } g.stroke(); }
    for (const b of near) if (b.f) { const x = b.x + sin(t * 1.3 + b.x * 0.008 + b.k) * 4 * b.s, y = b.y - 27 * b.s; for (let p = 0; p < 5; p++) oval(g, x + cos(p * 1.257) * 3.6, y + sin(p * 1.257) * 3.2, 2.8, 2.4, b.f); oval(g, x, y, 2.1, 1.9, b.f === '#ffd23c' ? '#c9791a' : '#ffc21a'); }
  }
  // Butterflies wander over the view and hide from the rain.
  flutter(t, dt) {
    if (MAPS[this.game.map].theme.blades) return;
    this.flies ||= [0, 1, 2].map(i => ({ x: 500 + i * 640, y: 500 + i * 260, a: i * 2, col: [['#f28a2e', '#3a2016'], ['#7fc4f0', '#23486e'], ['#fff3c4', '#c98a3a']][i], k: i * 7 }));
    const g = this.g; for (const b of this.flies) {
      const dry = 1 - (this.wetness || 0); b.a += sin(t * 0.7 + b.k) * dt * 1.6 + sin(t * 2.9 + b.k * 2) * dt * 2; b.x += cos(b.a) * 62 * dt; b.y += sin(b.a) * 62 * dt; if (b.x < 60 || b.x > WORLD.w - 60 || b.y < 60 || b.y > WORLD.h - 60) b.a = Math.atan2(WORLD.h / 2 - b.y, WORLD.w / 2 - b.x);
      if (dry < 0.05 || !this.shown(b.x, b.y)) continue; const open = 0.35 + 0.65 * Math.abs(sin(t * 9 + b.k)), up = 42 + sin(t * 3 + b.k) * 7;
      g.globalAlpha = 0.24 * dry; oval(g, b.x + 24, b.y + 20, 13 * open, 8, '#2b170c', b.a); g.globalAlpha = dry; g.save(); g.translate(b.x, b.y - up); g.rotate(b.a);
      for (const s of [-1, 1]) { g.save(); g.scale(1, s * open); oval(g, 3, 9, 9, 9, b.col[1], 0.5); oval(g, 3, 9, 7, 7.2, b.col[0], 0.5); oval(g, -7, 7, 7, 6.4, b.col[1]); oval(g, -7, 7, 5.2, 4.8, b.col[0]); oval(g, 6, 12, 1.8, 1.8, '#fff'); g.restore(); }
      oval(g, 0, 0, 9, 1.8, '#2b170c'); g.restore(); g.globalAlpha = 1;
    }
  }
  // Light over the finished view: darker corners always, and a low golden sun as a match goes on.
  glow() {
    const late = Math.round(max(0, min(1, (this.game.time - 240) / 600)) * (1 - (this.wetness || 0)) * 30) / 30;
    if (this.glowAt !== late) {
      // Painted small and stretched, because full-size gradients are slow.
      this.glowAt = late; const c = this.glowC ||= make(96, 60), q = c.getContext('2d'); q.clearRect(0, 0, 96, 60);
      const k = q.createLinearGradient(0, 0, 96, 60); k.addColorStop(0, `rgba(255,186,84,${0.27 * late})`); k.addColorStop(0.5, `rgba(255,140,70,${0.1 * late})`); k.addColorStop(1, `rgba(92,40,96,${0.24 * late})`); q.fillStyle = k; q.fillRect(0, 0, 96, 60);
      const v = q.createRadialGradient(48, 30, 27, 48, 30, 66); v.addColorStop(0, 'rgba(36,16,10,0)'); v.addColorStop(1, 'rgba(36,16,10,.34)'); q.fillStyle = v; q.fillRect(0, 0, 96, 60);
    }
    const g = this.g; g.save(); g.setTransform(this.d, 0, 0, this.d, 0, 0); g.drawImage(this.glowC, 0, 0, this.w, this.h); g.restore();
  }
  // Cracks and smoke on a nest or tower that has taken a beating.
  worn(x, y, r, v, seed, t) {
    if (v > 0.7) return; const g = this.g, q = rng(seed * 997 + 5), n = v > 0.4 ? 3 : 6; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < n; i++) { let a = q() * TAU, px = x + cos(a) * r * 0.42, py = y + sin(a) * r * 0.36; g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 4; k++) { a += (q() - 0.5) * 1.3; px += cos(a) * r * 0.14; py += sin(a) * r * 0.12; g.lineTo(px, py); } g.strokeStyle = '#2b140a'; g.lineWidth = max(1.6, r * 0.035); g.stroke(); }
    if (v < 0.4 && this.rich && Math.random() < 0.25) this.bits.push({ x: x + (Math.random() - 0.5) * r * 0.7, y: y - r * 0.2, vx: 9, vy: -46, t: 0, life: 1.7, c: ['#5b463c', '#86736a', '#ff9a4a'][floor(Math.random() * 3)], r: 2.5 + Math.random() * 5 });
  }
  shown(x, y) { return !this.fogOn || this.game.canSee(PLAYER, x, y); }

  puff(x, y, n, cols, v = 40, life = 0.5) { if (this.bits.length > 500) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); this.bits.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, t: 0, life: life * (0.6 + Math.random() * 0.7), c: cols[floor(Math.random() * cols.length)], r: 1 + Math.random() * 2 }); } }
  event(e) {
    if (!this.shown(e.x, e.y) && e.kind !== 'fall' && e.kind !== 'exile') return;
    if (e.kind === 'bite') { this.puff(e.x, e.y, e.big ? 7 : 3, ['#fff1cf', '#ffd27a'], 55, 0.25); if (this.nips.length < 60) this.nips.push({ x: e.x, y: e.y, a: Math.random() * TAU, t: 0, r: e.big ? 17 : 9 }); }
    if (e.kind === 'stomp') { this.puff(e.x, e.y, 46, ['#c58a45', '#fff1cf', '#8a5a30'], 190, 0.8); this.shake = max(this.shake, 9); this.ring(e.x, e.y, 100); }
    if (e.kind === 'snowball') { this.puff(e.x, e.y, 26, ['#fff', '#dcebf6', '#b9d4e8'], 130, 0.6); this.ring(e.x, e.y, 60); }
    if (e.kind === 'bird') { this.puff(e.x, e.y, 26, ['#c58a45', '#fff1cf', '#7d5a3a'], 150, 0.7); this.ring(e.x, e.y, 70); this.shake = max(this.shake, 4); }
    if (e.kind === 'meteor') { this.puff(e.x, e.y, 54, ['#cdd2e0', '#747a90', '#ff9a3c', '#ffe27a'], 200, 1); this.shake = max(this.shake, 8); this.ring(e.x, e.y, 95); }
    if (e.kind === 'zap') this.puff(e.x, e.y, 12, ['#eafcff', '#6fd8ff', '#fff3a0'], 130, 0.35);
    if (e.kind === 'stir') this.puff(e.x, e.y - 10, 16, ['#bab5aa', '#8d897f'], 60, 0.6);
    if (e.kind === 'shovel') { this.ring(e.x, e.y, e.r); this.puff(e.x, e.y, 22, ['#a5713e', '#d9b98a', '#7a5230'], 110, 0.6); }
    if (e.kind === 'shatter') { this.ring(e.x, e.y, 50); this.puff(e.x, e.y - 20, 46, ['#e23a2a', '#3f74d6', '#fffdf5', '#bab5aa'], 150, 0.9); }
    if (e.kind === 'poof') this.puff(e.x, e.y - 24, 44, glitter(this.game.map), 110, 1);
    if (e.kind === 'dust') { this.ring(e.x, e.y, e.r); for (let i = 0; i < 50; i++) { const q = Math.random() * TAU, d = Math.sqrt(Math.random()) * e.r; this.bits.push({ x: e.x + cos(q) * d, y: e.y + sin(q) * d - 28, vx: (Math.random() - 0.5) * 12, vy: 14 + Math.random() * 14, t: 0, life: 1.4 + Math.random() * 1.4, c: glitter(this.game.map)[i % 3], r: 1.4 + Math.random() * 2.2 }); } }
    if (e.kind === 'blink') { this.puff(e.x, e.y, 20, ['#8dffd6', '#9a55e6', '#fff'], 100, 0.5); this.puff(e.x2, e.y2, 20, ['#8dffd6', '#9a55e6', '#fff'], 100, 0.5); this.ring(e.x2, e.y2, 45); }
    if (e.kind === 'beamed') { this.puff(e.x, e.y - 40, 18, ['#b8ffe4', '#fff'], 80, 0.7); this.ring(e.x, e.y, 60); }
    if (e.kind === 'burst') { this.puff(e.x, e.y, 60, ['#ff5a1c', '#ffb02e', '#ffe27a', '#5a1a10'], 170, 1); this.shake = max(this.shake, 6); this.ring(e.x, e.y, 80); }
    if (e.kind === 'snap') { this.puff(e.x, e.y, 16, e.what === 'hole' ? ['#fff', '#8fd0ee', '#cfeaf8'] : ['#c9ee7a', '#e2445c', '#fff'], 100, 0.5); this.ring(e.x, e.y, 45); }
    if (e.kind === 'acid') { this.ring(e.x, e.y, 46); this.puff(e.x, e.y, 18, ['#d8ff3e', '#a5e01f', '#5f8f0c'], 110, 0.5); }
    if (e.kind === 'splash') this.puff(e.x, e.y, 7, ['#d8ff3e', '#a5e01f', '#fff'], 50, 0.35);
    if (e.kind === 'scatter') this.puff(e.x, e.y, 7, ['#c58a45', '#8a5a30', SKIN[e.team].mid], 90, 0.8);
    if (e.kind === 'die') { this.puff(e.x, e.y, e.team === WILD ? (e.type === 'wasp' ? 14 : 40) : 9, e.type === 'wasp' ? ['#ffc21a', '#2a1a10', '#fdf6e4'] : e.team === WILD ? ['#7d6184', '#d9b98a'] : [SKIN[e.team].body, SKIN[e.team].mid], 60, 0.6); if (e.team < WILD) this.bits.push({ x: e.x, y: e.y, body: e, t: 0, life: 2.4, vx: 0, vy: 0 }); }
    if (e.kind === 'build') this.puff(e.x, e.y, 3, ['#c58a45', '#8a5a30'], 40, 0.4);
    if (e.kind === 'built') { this.puff(e.x, e.y, 14, ['#c58a45', '#ffe27a'], 70, 0.6); this.ring(e.x, e.y, 45); }
    if (e.kind === 'broke') this.puff(e.x, e.y, 30, ['#8a5a30', '#c58a45', '#5d3517'], 90, 0.8);
    if (e.kind === 'burrow') this.puff(e.x, e.y, 9, ['#8a5a30', '#c58a45'], 70, 0.45);
    if (e.kind === 'powder') { this.ring(e.x, e.y, MOVES.powder.r); for (let i = 0; i < 46; i++) { const q = Math.random() * TAU, d = Math.sqrt(Math.random()) * MOVES.powder.r; this.bits.push({ x: e.x + cos(q) * d, y: e.y + sin(q) * d - 26, vx: (Math.random() - 0.5) * 12, vy: 12 + Math.random() * 14, t: 0, life: 1.6 + Math.random() * 1.2, c: ['#c9a2ff', '#e8d4ff', '#ffd0f0'][i % 3], r: 1.6 + Math.random() * 2.8 }); } }
    if (e.kind === 'plunge') { this.puff(e.x, e.y, 22, ['#fff', '#8fd0ee', '#cfeaf8'], 120, 0.6); this.ring(e.x, e.y, 40); }
    if (e.kind === 'surge') { this.puff(e.x, e.y, 34, ['#ff5a1c', '#ffb02e', '#ffe27a'], 150, 0.8); this.ring(e.x, e.y, 46); this.shake = max(this.shake, 3); }
    if (e.kind === 'gas') this.puff(e.x, e.y, 24, ['#b8d43a', '#dcec7a'], 120, 1);
    if (e.kind === 'pounce') { this.ring(e.x, e.y, 46); this.puff(e.x, e.y, 16, ['#c58a45', '#fff1cf', '#8a5a30'], 120, 0.5); this.shake = max(this.shake, 3); }
    if (e.kind === 'prick') this.puff(e.x + (Math.random() - 0.5) * 40, e.y + (Math.random() - 0.5) * 30, 3, ['#f3dfb4', '#d6324a'], 45, 0.35);
    if (e.kind === 'twig') { this.ring(e.x, e.y, BUILDS.twig.blast); this.puff(e.x, e.y, 20, ['#c58a45', '#fff1cf', '#7cc04a'], 170, 0.5); this.shake = max(this.shake, 4); }
    if (e.kind === 'spores') { this.ring(e.x, e.y, BUILDS.puffball.cloud); this.puff(e.x, e.y, 16, ['#ece0c4', '#a98f68'], 110, 0.6); for (let i = 0; i < 60; i++) { const q = Math.random() * TAU, d = Math.sqrt(Math.random()) * BUILDS.puffball.cloud; this.bits.push({ x: e.x + cos(q) * d * 0.4, y: e.y + sin(q) * d * 0.4, vx: cos(q) * d * 1.9, vy: sin(q) * d * 1.9 - 8, t: 0, life: 1.4 + Math.random() * 1.6, c: ['#b9c24a', '#8f9a2e', '#dfe39a'][i % 3], r: 3 + Math.random() * 5 }); } }
    if (e.kind === 'worn') this.puff(e.x, e.y, 12, ['#8a5a30', '#c58a45'], 70, 0.5);
    if (e.kind === 'web') this.ring(e.x, e.y, MOVES.web.r);
    if (e.kind === 'post') { this.ring(e.x, e.y, 170); this.ring(e.x, e.y, 110); }
    if (e.kind === 'boom') {
      const R = e.r || BOOM.r; this.ring(e.x, e.y, R); this.shake = max(this.shake, e.big ? 6 : 3); this.puff(e.x, e.y, e.big ? 46 : 22, ['#ffc928', '#fff08a', '#f39a12', '#8c2f12'], e.big ? 210 : 130, 0.6);
      for (let i = 0; i < (e.big ? 34 : 14); i++) { const q = Math.random() * TAU, d = Math.sqrt(Math.random()) * R * 0.95; this.goo.push({ x: e.x + cos(q) * d, y: e.y + sin(q) * d, r: 3 + Math.random() * 8 * (1.2 - d / R), until: this.game.time + 5 + Math.random() * 3 }); }
    }
    if (e.kind === 'slam') { this.ring(e.x, e.y, 85); this.puff(e.x, e.y, 22, ['#c58a45', '#fff1cf'], 130, 0.5); this.shake = max(this.shake, 4); }
    if (e.kind === 'splash' && e.big) { this.ring(e.x, e.y, 50); this.puff(e.x, e.y, 18, ['#d8ff3e', '#a5e01f'], 90, 0.5); }
    if (e.kind === 'learned') { this.ring(e.x, e.y, 150); this.sparkle(a => a.team === e.team && (e.key === 'forage' ? a.type === 'worker' : e.key === 'wings' ? a.type === 'soldier' : !hand(a.type))); }
    if (e.kind === 'dug') {
      this.puff(e.x, e.y, 30, ['#8a5a30', '#c58a45', '#5d3517'], 90, 0.9); this.ring(e.x, e.y, 130);
      const who = { den: ['soldier', 'major'], acid: ['spitter'] }[e.key]; if (who && this.game.colonies[e.team].chambers[e.key] > 1) this.sparkle(a => a.team === e.team && who.includes(a.type));
    }
    if (e.kind === 'age') { this.shake = 9; this.puff(e.x, e.y, 120, ['#ffe27a', '#fff', SKIN[e.team].dot, '#c58a45'], 260, 1.6); for (const r of [170, 300, 430]) this.ring(e.x, e.y, r); this.sparkle(a => a.team === e.team); }
    if (e.kind === 'exile') { this.puff(e.x, e.y, 120, ['#8a5a30', '#ffcf6b', '#5d3517', '#fff'], 200, 1.4); this.shake = 12; this.ring(e.x, e.y, 170); this.ring(e.x, e.y, 110); this.say(e.x, e.y - 40, 'The queen!'); }
    if (e.kind === 'settled') { this.puff(e.x, e.y, 40, ['#8a5a30', '#c58a45', '#fff'], 120, 0.9); this.ring(e.x, e.y, 120); }
    if (e.kind === 'fall') { this.puff(e.x, e.y, 160, ['#8a5a30', '#ffcf6b', '#5d3517', '#fff'], 220, 1.8); this.shake = 14; }
  }
  ring(x, y, r) { this.rings.push({ x, y, r, t: 0 }); }
  say(x, y, text) { this.words.push({ x, y, text, t: 0 }); }
  sparkle(f) { for (const a of this.game.ants) if (f(a) && this.shown(a.x, a.y)) { this.ring(a.x, a.y, 30); this.puff(a.x, a.y, 5, ['#ffe27a', '#fff'], 45, 0.8); } }
  // Celebration drawn over everything: spreading rings and rising words.
  cheer(dt) {
    const g = this.g;
    for (const r of this.rings) { r.t += dt; const q = min(1, r.t / 0.9); g.globalAlpha = 1 - q; g.strokeStyle = '#ffe27a'; g.lineWidth = r.r > 60 ? 9 * (1 - q) + 1 : 3; g.beginPath(); g.arc(r.x, r.y, r.r * (1 - (1 - q) ** 3), 0, TAU); g.stroke(); }
    this.rings = this.rings.filter(r => r.t < 0.9);
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const w of this.words) { w.t += dt; const s = 21 / Math.sqrt(this.cam.z); g.font = `800 ${s}px Alegreya, Georgia, serif`; g.globalAlpha = min(1, (2.6 - w.t) * 2, w.t * 6); const y = w.y - 105 - w.t * 16; g.strokeStyle = '#2b170c'; g.lineWidth = s / 4; g.strokeText(w.text, w.x, y); g.fillStyle = '#ffe27a'; g.fillText(w.text, w.x, y); }
    this.words = this.words.filter(w => w.t < 2.5); g.globalAlpha = 1;
  }
  // High graphics only: drifting tree shade and motes in the sun.
  air(dt) {
    const g = this.g; this.airT = (this.airT || 0) + dt; const t = this.airT;
    if (!MAPS[this.game.map].moon) { g.globalAlpha = 0.2; g.drawImage(this.shade, -200 + sin(t * 0.21) * 34, -200 + cos(t * 0.17) * 22, WORLD.w + 400, WORLD.h + 400); } g.globalAlpha = 1;
    this.motes ||= Array.from({ length: 70 }, () => [Math.random(), Math.random(), 0.5 + Math.random()]);
    const w = this.w / this.cam.z, h = this.h / this.cam.z, x0 = this.cam.x - w / 2, y0 = this.cam.y - h / 2;
    for (const m of this.motes) { const x = x0 + (((m[0] * w + t * 9 * m[2] - x0 * 0.3) % w) + w) % w, y = y0 + (((m[1] * h - t * 5 * m[2] - y0 * 0.3 + sin(t * m[2] + m[0] * 9) * 9) % h) + h) % h; g.fillStyle = `rgba(255,248,214,${0.3 + 0.3 * sin(t * 1.4 * m[2] + m[1] * 20)})`; g.beginPath(); g.arc(x, y, 1.7 * m[2], 0, TAU); g.fill(); }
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
    g.drawImage(this.rim, -RIM, -RIM, WORLD.w + RIM * 2, WORLD.h + RIM * 2); g.drawImage(this.ground, 0, 0, WORLD.w, WORLD.h); this.water(t); this.trails(dt);
    if (this.rich) this.grass(t, on);
    for (const p of G.posts) if (on(p)) this.post(p, t); this.webbing(t, on);
    for (const a of G.ants) if (a.type === 'antlion' && on(a)) paintPit(g, a.x, a.y, MAPS[G.map].theme, a.x / WORLD.w);
    this.track(t); for (const m of G.marks) if (on(m) && this.shown(m.x, m.y)) paintMark(g, m, t);
    this.goo = this.goo.filter(s => s.until > t); for (const s of this.goo) if (on(s)) { g.globalAlpha = min(1, (s.until - t) / 2) * 0.75; oval(g, s.x, s.y, s.r * 1.25, s.r, '#d98a0c'); oval(g, s.x - s.r * 0.15, s.y - s.r * 0.2, s.r, s.r * 0.74, '#ffc928'); } g.globalAlpha = 1;
    // How far a swelling ant is about to reach
    for (const a of G.ants) if (a.fuse && on(a) && (!a.team || this.shown(a.x, a.y))) { const R = G.blast(a.team), q = clamp(1 - (a.fuse - t) / BOOM.fuse, 0, 1); g.globalAlpha = 0.12 + 0.16 * q; oval(g, a.x, a.y, R, R, '#ffc928'); g.globalAlpha = 0.9; g.strokeStyle = '#fff08a'; g.lineWidth = 2.5; g.beginPath(); g.arc(a.x, a.y, R, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    this.spotlight(ui, t);
    this.paths(); for (const c of G.colonies) if (on(c) && !c.out) { if (this.rich) cast(g, c.x, c.y, 58 + c.age * 24, 0.45 + c.age * 0.25, 0.3); this.nest(c, t); if (!c.id || this.shown(c.x, c.y)) this.worn(c.x, c.y, 66 + c.age * 22, c.hp / c.maxHp, c.id + 1, t); }
    for (const f of G.foods) if (FOODS[f.kind].rich && on(f) && G.knows(PLAYER, f.x, f.y)) { g.fillStyle = '#fff3a8'; for (let i = 0; i < 8; i++) { const q = t * 0.35 + i / 8 * TAU, R = f.r + 22 + sin(t * 3 + i) * 4; g.globalAlpha = 0.5 + 0.4 * sin(t * 4 + i * 2); g.beginPath(); g.arc(f.x + cos(q) * R, f.y + sin(q) * R, 2.8, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    for (const f of G.foods) if (on(f)) { const drop = min(1, (t - f.born) / 0.5); if (drop < 1 && f.born > 1) { g.save(); g.translate(0, -(1 - drop) * 160); paintFood(g, f); g.restore(); } else paintFood(g, f); if (f.kind === 'leaf' && MAPS[G.map].moon) dome(g, f); }
    for (const b of this.bits) if (b.body && on(b)) this.corpse(b);
    for (const b of [...G.builds].sort((p, q) => p.y - q.y)) if (on(b) && (!b.team || this.shown(b.x, b.y)) && G.spots(PLAYER, b)) { const flat = BUILDS[b.kind]?.trap; if (this.rich && b.kind !== 'wall' && !flat) cast(g, b.x, b.y, b.r * 0.9, (b.kind === 'tower' ? 1.6 : 0.55) * b.done, 0.36); this.build(b, t); if (b.done >= 1 && !flat) this.worn(b.x, b.y - (b.kind === 'tower' ? 26 : 5), b.r * 1.1, b.hp / b.maxHp, b.id, t); }
    // Glow under rallied fighters, and a pulse around a nest on alarm
    for (const a of G.ants) if (a.team < WILD && !hand(a.type) && G.colonies[a.team].fx.frenzy > t && on(a) && (!a.team || this.shown(a.x, a.y))) { g.globalAlpha = 0.45 + 0.2 * sin(t * 12 + a.id); oval(g, a.x, a.y, a.r * 2, a.r * 1.8, '#ffb400'); g.globalAlpha = 1; }
    for (const c of G.colonies) if (c.fx.alarm > t && !c.out && on(c) && (!c.id || this.shown(c.x, c.y))) for (const k of [0, 0.5]) { const q = (t * 1.3 + k) % 1; g.globalAlpha = 1 - q; g.strokeStyle = '#ffe27a'; g.lineWidth = 6; g.beginPath(); g.arc(c.x, c.y, 70 + q * 110, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    this.discs(on, k, t); const sel = ui.selected || new Set();
    for (const a of G.ants) if (sel.has(a.id) && on(a)) { const x = a.ox + (a.x - a.ox) * k, y = a.oy + (a.y - a.oy) * k; g.beginPath(); g.ellipse(x, y, a.r * 1.75, a.r * 1.6, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8 / Math.sqrt(cam.z); g.stroke(); }
    const hurt = this.film ? new Map() : stung(G); if (!this.film) glows(g, G, hurt, k);
    this.routes(sel); const moon = MAPS[G.map].moon;
    for (const a of G.ants) {
      if (UNITS[a.type].flies || a.air > t || !on(a) || (a.team && !this.shown(a.x, a.y))) continue;
      let x = a.ox + (a.x - a.ox) * k, y = a.oy + (a.y - a.oy) * k; const bite = t - a.biteT; if (bite < 0.16) { const l = sin(bite / 0.16 * Math.PI) * 5; x += cos(a.a) * l; y += sin(a.a) * l; }
      if (a.type === 'antlion' && G.buried(a)) continue; if (a.team && G.unseen(a, 0)) continue; if (a.order.kind === 'dug') { this.mound(a, x, y, min(1, t - a.order.at), t); continue; } if (G.hidden(a)) g.globalAlpha = 0.38;
      if (a.lift) { y -= min(1, a.lift / UFO.lift) * 26; oval(g, x, y + 30, a.r, a.r * 0.6, 'rgba(20,22,44,.4)'); } else if (moon && a.moving && a.team < WILD) { const up = Math.abs(sin(t * 5.5 + a.id * 1.7)) * 8; oval(g, x + up * 0.5, y + 4, a.r * 1.1, a.r * 0.6, 'rgba(20,22,44,.28)'); y -= up; }
      if (a.gone0) { const q = max(0, (a.gone0 - t) / BLINK.wind); g.globalAlpha = 0.25 + 0.65 * q * Math.abs(sin(t * 40)); }
      if (G.climber(a)) this.spider(a, x, y, t);
      else if (a.tail) paintCentipede(g, a, x, y, t);
      else if (UNITS[a.type].ally) { g.save(); g.translate(x + 5, y + 8); g.rotate(a.a); oval(g, -3, 0, a.r * 1.5, a.r, 'rgba(60,30,10,.36)'); g.restore(); if (a.type === 'ladybug') { g.strokeStyle = 'rgba(255,150,140,.45)'; g.lineWidth = 2; g.setLineDash([7, 9]); g.beginPath(); g.arc(x, y, NURSE.r, 0, TAU); g.stroke(); g.setLineDash([]); } g.save(); g.translate(x, y); g.rotate(a.a); ALLY[a.type](g, a, t, SKIN[a.team]); g.restore(); }
      else if (a.type === 'gnome') {
        const S = a.swing, w = a.awake ? min(1, (t - a.awake) / GNOME.wake) : 0, since = t - (a.ready || -9) + GNOME.rest, shake = w > 0 && w < 1 ? sin(t * 55) * 2 : 0;
        if (S) { const q = 1 - max(0, S.at - t) / GNOME.wind; g.globalAlpha = 0.2 + 0.25 * q; oval(g, S.x, S.y, GNOME.r, GNOME.r * 0.92, '#ff4a2e'); g.globalAlpha = 0.9; g.strokeStyle = '#ffd9b8'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(S.x, S.y, GNOME.r * q, GNOME.r * 0.92 * q, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
        if (this.rich) cast(g, x, y + 8, 17, 1.7, 0.34); oval(g, x + 3, y + 13, 21, 9, 'rgba(60,30,10,.4)'); g.save(); g.translate(x + shake, y); g.scale((a.face || 1) * 1.12, 1.12); dressed(G.map, () => paintGnome(g, a, t, w, S ? min(1, (t - S.at + GNOME.wind) / 0.35) : since < 0.35 ? -1 + since / 0.35 : 0)); g.restore(); if (G.hot && w >= 1 && this.rich && Math.random() < 0.2) this.bits.push({ x: x + (Math.random() - 0.5) * 24, y: y - 30, vx: 0, vy: -28, t: 0, life: 0.8, c: glitter(G.map)[floor(Math.random() * 3)], r: 1.5 + Math.random() * 2 });
      }
      else if (a.lair) { g.save(); g.translate(x + 5, y + (a.type === 'spider' ? 12 : 8) + (a.hop ? 16 : 0)); g.rotate(a.a); oval(g, -6, 0, 32, 20, 'rgba(60,30,10,.4)'); g.restore(); g.save(); g.translate(x, y); g.rotate(a.a); paintWild(g, a, t); g.restore(); }
      else { this.ant(a.type, a.team, x, y, a.a, a.moving ? floor(a.step * 1.6) % FRAMES : 0); if (!a.team && !this.film && a.type !== 'queen') this.flash(a, x, y, t, hurt.get(a.id)); if (a.carry && a.carryKind === 'leaf') { g.save(); g.translate(x + cos(a.a) * 5, y + sin(a.a) * 5 - 5); oval(g, 2, 8, 11, 5, 'rgba(50,28,10,.22)'); g.rotate(a.a + 0.5 + Math.sin(t * 9 + a.id) * 0.09); leafShape(g, -12, 16, 8, '#63bb44', '#2f6d1e'); g.restore(); } else if (a.carry) { const hx = x + cos(a.a) * 14, hy = y + sin(a.a) * 14; oval(g, hx, hy, 4.2, 3.6, { seeds: '#7db336', berry: '#9736a3', biscuit: '#f4bd62', meat: '#e79a86', wasp: '#ffc21a' }[a.carryKind] || FOODS[a.carryKind]?.dot || '#7d6184'); oval(g, hx - 1, hy - 1.2, 1.5, 1, 'rgba(255,255,255,.7)'); } }
      g.globalAlpha = 1;
    }
    for (const { k } of G.snaps()) if (on(k) && (k.isTrap ? G.knows(PLAYER, k.x, k.y) || !this.fogOn : this.shown(k.x, k.y))) { if (k.kind === 'flytrap') BLOCKS.flytrap(g, k); if (this.shown(k.x, k.y)) { paintSnap(g, k, t); if (this.bars || k.hp < k.maxHp || ui.hover === k) this.bar(k.x, k.y - 46, 54, k.hp / k.maxHp, WILD); } }
    // The fish in each pond: a shape under the water that thrashes when it is bitten.
    for (const k of G.beasts()) if (k.kind === 'water') { const q = G.fishAt(k); if (!on(k) || !this.shown(q.x, q.y)) continue; const mad = t - (k.hurtT ?? -99) < 0.7, big = k.r > 150 ? 1.25 : 0.95; g.save(); g.translate(q.x, q.y); g.rotate((k.swim || 0) + Math.PI / 2 + (mad ? sin(t * 30) * 0.4 : 0)); g.scale(big, big); g.globalAlpha = mad ? 0.95 : 0.62; paintFish(g, mad ? 0.6 : 0, sin(t * (mad ? 26 : 5)) * 0.35); g.restore(); g.globalAlpha = 1; if (mad && this.rich && Math.random() < 0.4) this.puff(q.x, q.y, 2, ['#fff', '#cfeaf8'], 80, 0.4); if (this.bars || k.hp < k.maxHp || ui.hover === k) this.bar(q.x, q.y - 40, 60, k.hp / k.maxHp, WILD); }
    this.spirits(on);
    // Wasps fly above everything, with their shadow well below them
    for (const a of G.ants) if (UNITS[a.type].flies && on(a) && (!a.team || this.shown(a.x, a.y)) && !(a.team && G.unseen(a, 0))) {
      const dip = t - a.biteT < 0.25 ? sin((t - a.biteT) / 0.25 * Math.PI) * 14 : 0, x = a.ox + (a.x - a.ox) * k, y = a.oy + (a.y - a.oy) * k, up = 20 + sin(t * 5 + a.id) * 3 - dip;
      g.save(); g.translate(x + 9, y + 10); g.rotate(a.a); oval(g, -8, 0, 19, 6, 'rgba(60,30,10,.3)'); g.restore();
      if (a.type === 'fairy') {
        const D = a.shake; if (D) { g.globalAlpha = 0.75; g.strokeStyle = glitter(G.map)[1]; g.lineWidth = 2.5; g.setLineDash([4, 9]); g.beginPath(); g.arc(D.x, D.y, FAIRY.r, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
        g.globalAlpha = 0.3 + 0.08 * sin(t * 5); oval(g, x, y - up - 10, 34, 34, G.hot ? '#ff8a2a' : MAPS[G.map].ice ? '#bfeaff' : '#ffe9a8'); g.globalAlpha = 1; for (let i = 0; i < 6; i++) { const q = (t * 0.7 + i / 6) % 1; g.globalAlpha = 1 - q; oval(g, x + sin(i * 2.4 + t * 1.5) * 15, y - up + 4 + q * 28, 2, 2, glitter(G.map)[i % 3]); } g.globalAlpha = 1;
        g.save(); g.translate(x, y - up); g.scale(cos(a.a) < 0 ? -1.15 : 1.15, 1.15); dressed(G.map, () => paintFairy(g, a, t, D)); g.restore(); continue;
      }
      g.save(); g.translate(x, y - up); g.rotate(a.a); if (G.hidden(a)) g.globalAlpha = 0.38; if (a.type === 'wasp') { g.scale(1.15, 1.15); paintWasp(g, a, t); } else if (a.type === 'dragon') { g.scale(1.2, 1.2); paintDragon(g, a, t, a.fire && t < a.fire.at ? 1 - (a.fire.at - t) / FIRE.wind : 0); } else ALLY[a.type](g, a, t, SKIN[a.team]); g.restore();
    }
    for (const d of G.drops) if (this.shown(d.x, d.y)) { const q = clamp((t - d.from) / (d.at - d.from), 0, 1), x = d.fx + (d.x - d.fx) * q, y = d.fy + (d.y - d.fy) * q, h = 26 * (1 - q * q); oval(g, x, y + 3, 4 + q * 5, 2 + q * 3, 'rgba(40,30,10,.35)'); g.save(); g.translate(x, y - h); oval(g, 0, 0, 6.5, 8.5, '#5f8f0c'); oval(g, 0, 0.5, 5, 6.8, '#a5e01f'); oval(g, -1.6, -2, 1.8, 2.6, '#f3ffc0'); g.restore(); }
    for (const a of G.ants) if ((a.type === 'frog' || (a.type === 'croaker' && a.tongue)) && on(a) && this.shown(a.x, a.y)) this.tongue(a, t);
    // Fairy dust on whoever it slows
    for (const a of G.ants) if (a.dusty > t && on(a) && this.shown(a.x, a.y) && !(a.team && G.unseen(a, 0))) for (let i = 0; i < 3; i++) { const q = t * 2.6 + a.id + i * 2.1; g.globalAlpha = 0.55 + 0.45 * sin(t * 9 + i * 2); oval(g, a.x + cos(q) * a.r * 1.3, a.y - 5 + sin(q) * a.r * 0.8, 2, 2, glitter(G.map)[i % 2]); } g.globalAlpha = 1;
    // Whoever is frozen stiff stands in a block of ice.
    for (const a of G.ants) if (a.iced > t && on(a) && this.shown(a.x, a.y) && !(a.team && G.unseen(a, 0))) { const R = a.r + 9; g.globalAlpha = 0.5; box(g, a.x - R, a.y - R, R * 2, R * 2, 7, '#a8e4ff'); g.globalAlpha = 0.95; g.strokeStyle = '#f2fcff'; g.lineWidth = 2; g.beginPath(); g.roundRect(a.x - R, a.y - R, R * 2, R * 2, 7); g.moveTo(a.x - R + 5, a.y - R * 0.2); g.lineTo(a.x - R * 0.2, a.y - R + 5); g.moveTo(a.x - R + 6, a.y + R * 0.3); g.lineTo(a.x - R * 0.5, a.y); g.stroke(); g.globalAlpha = 1; }
    this.volcano(t, on); if (!this.film) rings(g, G, cam.z, k);
    // Dust behind marching fighters, and a flash where a bite lands
    if (this.rich && !(this.wetness > 0.3)) for (const a of G.ants) if (a.moving && !hand(a.type) && a.team < WILD && !(a.air > t) && Math.random() < 0.07 && on(a) && this.shown(a.x, a.y) && this.bits.length < 260) this.bits.push({ x: a.x - cos(a.a) * a.r, y: a.y - sin(a.a) * a.r, vx: (Math.random() - 0.5) * 14, vy: -9, t: 0, life: 0.8, c: 'rgba(236,196,136,.6)', r: 2 + Math.random() * 3.4 });
    g.lineCap = 'round'; for (const n of this.nips) { n.t += dt; const q = n.t / 0.18; if (q > 1) continue; g.globalAlpha = 1 - q; g.strokeStyle = '#fff8e0'; g.lineWidth = 3 * (1 - q) + 0.6; for (const s of [0, Math.PI]) { g.beginPath(); g.arc(n.x, n.y, n.r * (0.6 + q * 0.7), n.a + s, n.a + s + 1.1); g.stroke(); } } g.globalAlpha = 1; this.nips = this.nips.filter(n => n.t < 0.18);
    for (const a of G.ants) if (a.air > t && on(a) && !(a.team && G.unseen(a, 0)) && (!a.team || this.shown(a.x, a.y))) {
      const x = a.ox + (a.x - a.ox) * k, y = a.oy + (a.y - a.oy) * k, up = 24 + sin(t * 6 + a.id) * 3; oval(g, x + 8, y + 9, a.r * 1.5, a.r * 0.7, 'rgba(60,30,10,.3)');
      this.ant(a.type, a.team, x, y - up, a.a, 0, true); g.save(); g.translate(x, y - up); g.rotate(a.a); paintWings(g, t, a.id); g.restore();
    }
    for (const r of G.rains) {
      const R = POWERS.rain.r; g.globalAlpha = 0.14 + 0.05 * sin(t * 9); oval(g, r.x, r.y, R, R, '#a5e01f'); g.globalAlpha = 1; g.strokeStyle = '#d8ff3e'; g.lineWidth = 3; g.beginPath(); g.arc(r.x, r.y, R, 0, TAU); g.stroke();
      g.strokeStyle = '#efffa8'; g.lineWidth = 2.5; for (let i = 0; i < 34; i++) { const a = i * 2.4, d = R * Math.sqrt((i + 0.5) / 34), f = (t * 2.2 + i * 0.37) % 1, x = r.x + cos(a) * d, y = r.y + sin(a) * d; if (f < 0.8) { const q = (0.8 - f) * 110; g.beginPath(); g.moveTo(x + 4, y - q - 14); g.lineTo(x, y - q); g.stroke(); } else { g.beginPath(); g.ellipse(x, y, (f - 0.8) * 40, (f - 0.8) * 24, 0, 0, TAU); g.stroke(); } }
    }
    for (const s of G.shots) { const x = s.ox + (s.x - s.ox) * k, y = s.oy + (s.y - s.oy) * k; if (!this.shown(x, y)) continue; oval(g, x, y + 5, 3, 2, 'rgba(60,30,10,.35)'); oval(g, x, y, 4, 4, '#a5e01f'); oval(g, x - 1, y - 1, 1.8, 1.6, '#f3ffc0'); }
    for (const b of this.bits) { b.t += dt; if (b.body) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.94; b.vy *= 0.94; g.globalAlpha = max(0, 1 - b.t / b.life); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    this.bits = this.bits.filter(b => b.t < b.life);
    for (const a of G.ants) if (on(a) && (this.bars || (a.hp < a.maxHp && (sel.has(a.id) || t - a.hurtT < 4 || a.sick > t))) && !(a.team && G.unseen(a, 0)) && !(a.type === 'antlion' && G.buried(a)) && this.shown(a.x, a.y)) this.bar(a.x, a.y - a.r * 2.1 - (a.type === 'fairy' ? 44 : a.type === 'gnome' ? 38 : UNITS[a.type].flies ? 26 : 5) - (this.lift?.get(a.id) || 0), a.lair || a.tail ? 60 : a.r > 18 ? 48 : a.r > 13 ? 34 : 22, a.hp / a.maxHp, a.team);
    for (const b of G.builds) if (on(b) && (!b.team || this.shown(b.x, b.y)) && G.spots(PLAYER, b)) { if (b.house && G.colonies[b.team].dig?.key === b.kind) this.bar(b.x, b.y + b.r + 14, 44, G.colonies[b.team].dig.t / G.colonies[b.team].dig.total, WILD); if (b.done < 1) { if (!b.house) this.bar(b.x, b.y + b.r + 5, 34, b.done, WILD); } else if (b.hp < b.maxHp || this.bars) this.bar(b.x, b.y + b.r + 5, 34, b.hp / b.maxHp, b.team); }
    for (const a of G.ants) if (a.order.kind === 'settle' && on(a) && (!a.team || this.shown(a.x, a.y))) { this.bar(a.x, a.y + 42, 70, a.order.t / a.order.total, WILD); if (this.rich && Math.random() < 0.3) this.puff(a.x + (Math.random() - 0.5) * 50, a.y + (Math.random() - 0.5) * 40, 2, ['#8a5a30', '#c58a45'], 60, 0.5); }
    for (const a of G.ants) if (a.nap > t && on(a) && this.shown(a.x, a.y)) for (let i = 0; i < 2; i++) { const q = (t * 0.6 + i / 2 + a.id * 0.13) % 1; g.globalAlpha = q < 0.2 ? q * 5 : 1 - q; g.font = `800 ${11 + q * 9}px Figtree,sans-serif`; g.lineWidth = 3; g.strokeStyle = '#3a2360'; g.fillStyle = '#fff'; g.textAlign = 'center'; const x = a.x + 6 + q * 13 + sin(q * 6) * 3, y = a.y - a.r - q * 26; g.strokeText('z', x, y); g.fillText('z', x, y); g.globalAlpha = 1; }
    for (const a of G.ants) if (a.daze > t && on(a) && this.shown(a.x, a.y)) for (let i = 0; i < 3; i++) oval(g, a.x + cos(t * 5 + i * 2.1) * 13, a.y - a.r - 9 + sin(t * 5 + i * 2.1) * 4, 2.6, 2.6, '#ffe27a');
    for (const c of G.colonies) if (!c.out && on(c) && this.shown(c.x, c.y) && (this.bars || c.hp < c.maxHp || ui.hover === c)) this.bar(c.x, c.y - 88, 110, c.hp / c.maxHp, c.id);
    if (this.rich) { this.air(dt); this.flutter(t, min(dt, 0.05)); }
    if (this.fogOn) this.fog(dt);
    this.giants(t);
    this.dusk(t); if (this.rich) this.glow();
    this.shower(dt);
    if (!this.film) (this.labels ||= new Labels()).draw(g, this, dt);
    this.cheer(dt);
    this.cursor(ui, t);
    if (ui.hover?.isFood) { const f = ui.hover; g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.arc(f.x, f.y, f.r + 12, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (ui.plan) this.plans(ui.plan);
    for (const p of G.posts) if (on(p) && ((ui.mouse && Math.hypot(ui.mouse.x - p.x, ui.mouse.y - p.y) < 70) || (p.owner === null && this.shown(p.x, p.y)))) { const s = 15 / Math.sqrt(cam.z), y = p.y + POST.r + 20, name = p.owner === null ? 'Aphid farm: hold it for food' : p.owner ? 'Enemy aphid farm' : 'Your aphid farm'; g.font = `800 ${s}px Alegreya, Georgia, serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#2b170c'; g.lineWidth = s / 3.5; g.strokeText(name, p.x, y); g.fillStyle = '#ffe27a'; g.fillText(name, p.x, y); }
    const eat = ui.hover; if (eat?.isFood && eat.amount > 0) { const s = 15 / Math.sqrt(cam.z), name = `${FOODS[eat.kind].name}, ${Math.ceil(eat.amount)} ${eat.kind === 'leaf' || eat.kind === 'raft' ? 'leaves' : 'food'}`, y = eat.y - eat.r - (DEAD.has(eat.kind) ? 32 : 14); g.font = `800 ${s}px Alegreya, Georgia, serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#2b170c'; g.lineWidth = s / 3.5; g.strokeText(name, eat.x, y); g.fillStyle = '#f3e6cc'; g.fillText(name, eat.x, y); }
    const h = ui.hover; if (h?.isBuild && h.kind !== 'wall' && h.hp > 0) { const s = 15 / Math.sqrt(cam.z), name = h.house ? `${CHAMBERS[h.kind].name}${h.done < 1 ? '' : `, level ${G.colonies[h.team].chambers[h.kind]}`}` : BUILDS[h.kind].name; g.font = `800 ${s}px Alegreya, Georgia, serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#2b170c'; g.lineWidth = s / 3.5; const y = h.y - h.r - (h.kind === 'tower' ? 52 : 30); g.strokeText(name, h.x, y); g.fillStyle = '#ffe27a'; g.fillText(name, h.x, y); }
    if (ui.aim === 'patrol' && ui.mouse) { const p = ui.mouse; g.strokeStyle = '#ffd23c'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.stroke(); }
    if (ui.aim === 'powder' && ui.mouse) { const p = ui.mouse; g.globalAlpha = 0.28; oval(g, p.x, p.y, MOVES.powder.r, MOVES.powder.r, '#c9a2ff'); g.globalAlpha = 1; g.strokeStyle = '#e8d4ff'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, MOVES.powder.r, 0, TAU); g.stroke(); }
    if (ui.aim === 'rain' && ui.mouse) { const p = ui.mouse; g.globalAlpha = 0.25; oval(g, p.x, p.y, POWERS.rain.r, POWERS.rain.r, '#a5e01f'); g.globalAlpha = 1; g.strokeStyle = '#d8ff3e'; g.lineWidth = 3; g.setLineDash([12, 9]); g.beginPath(); g.arc(p.x, p.y, POWERS.rain.r, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (ui.selected) { const c = G.colonies[PLAYER]; for (const [p, col] of [[c.rally, '#3f7bff'], [c.workRally, '#ffd23c']]) if (p) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - 34); g.stroke(); g.fillStyle = col; g.beginPath(); g.moveTo(p.x, p.y - 35); g.lineTo(p.x + 21, p.y - 27); g.lineTo(p.x, p.y - 18); g.fill(); } }
    for (const p of this.pings) { p.t += dt; const q = p.t / 0.6; g.globalAlpha = max(0, 1 - q); g.strokeStyle = p.hostile ? '#ff2b14' : '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 7 + q * 24, 0, TAU); g.stroke(); } g.globalAlpha = 1; this.pings = this.pings.filter(p => p.t < 0.6);
    if (ui.box) { const b = ui.box; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = 'rgba(255,255,255,.18)'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; const x = min(b.x0, b.x1), y = min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0); g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); }
  }
  // Lava creeps along with bright veins. In an eruption it covers every crossing but the middle one.
  magma(t, up, streams, fords) {
    const g = this.g, shake = !this.game.erupting() && this.game.time > this.game.wetAt - LAVA.warn, open = up > 0.3 ? fords.slice(0, 1) : fords, dry = p => open.some(f => Math.hypot(f[0] - p[0], f[1] - p[1]) < f[2] * 0.86 + 6); g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const lay = (w, col, off = 0) => { g.strokeStyle = col; g.lineWidth = w; for (const l of streams) { g.beginPath(); l.forEach((p, n) => (n && !dry(p) ? g.lineTo(p[0] + off, p[1]) : g.moveTo(p[0] + off, p[1]))); g.stroke(); } };
    if (up > 0.02) { g.globalAlpha = up; lay(64 + 8 * up, '#8f1f0b'); lay(56, '#d8420f'); lay(38, '#ff8a1f'); g.globalAlpha = 1; }
    lay(20, `rgba(255,214,84,${0.35 + 0.25 * sin(t * 1.4)})`); g.setLineDash([26, 60]); g.lineDashOffset = -t * 15; lay(6, 'rgba(255,240,160,.85)', 6); g.setLineDash([18, 74]); g.lineDashOffset = -t * 11; lay(9, 'rgba(110,24,14,.75)', -11); g.setLineDash([]);
    if (shake) for (const f of fords.slice(1)) { g.strokeStyle = `rgba(255,70,30,${0.55 + 0.4 * sin(t * 9)})`; g.lineWidth = 6; g.setLineDash([14, 10]); g.beginPath(); g.arc(f[0], f[1], f[2] * 0.9, 0, TAU); g.stroke(); g.setLineDash([]); }
    g.restore(); if (shake && this.rich) this.shake = max(this.shake, 2.2);
    if (Math.random() < 0.5) { const l = streams[floor(Math.random() * streams.length)], p = l[floor(Math.random() * l.length)]; if (!dry(p) && this.shown(p[0], p[1]) && this.bits.length < 400) this.bits.push({ x: p[0] + (Math.random() - 0.5) * 40, y: p[1], vx: (Math.random() - 0.5) * 24, vy: -40 - Math.random() * 60 * (1 + up), t: 0, life: 1 + Math.random(), c: ['#ffd04a', '#ff8a1f', '#ff5a1a'][floor(Math.random() * 3)], r: 1.5 + Math.random() * 2.2 }); }
  }
  // Gas, dragon fire and lava centipedes, drawn over the ants.
  // The lane that bug spray or the mower is about to take.
  track(t) {
    const T = this.game.trouble, g = this.g; if (!T?.a0) return; const mow = T.kind === 'mower', n = Math.hypot(T.b0.x - T.a0.x, T.b0.y - T.a0.y), W = mow ? MOWER.half : SPRAY.r, from = min(n, max(0, T.went)), q = min(1, (t - T.from) * 1.5), col = mow ? '255,226,122' : '214,245,90';
    g.save(); g.translate(T.a0.x, T.a0.y); g.rotate(T.a); g.fillStyle = `rgba(${col},${(0.13 + 0.05 * sin(t * 6)) * q})`; g.fillRect(from, -W, n - from, W * 2); g.strokeStyle = `rgba(${col},${0.85 * q})`; g.lineWidth = 3.5; g.setLineDash([18, 12]); g.lineDashOffset = -t * 40; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(from, s * W); g.lineTo(n, s * W); g.stroke(); } g.setLineDash([]);
    g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; for (let x = 60 + (t * 90) % 120; x < n; x += 120) if (x > from) { g.beginPath(); g.moveTo(x - 14, -22); g.lineTo(x + 6, 0); g.lineTo(x - 14, 22); g.stroke(); } g.restore();
  }
  // Lightning between the poles, and robots taking aim.
  moonlife(t, on) {
    const g = this.g, G = this.game; g.lineCap = 'round';
    for (const f of G.fences) if (on(f) && this.shown(f.x, f.y)) {
      const s = G.sparks(f), dx = cos(f.a) * FENCE.half, dy = sin(f.a) * FENCE.half, up = 34, glow = s === 2 ? 1 : s ? 0.5 + 0.5 * sin(t * 22) : 0.25;
      for (const k of [-1, 1]) { const x = f.x + dx * k, y = f.y + dy * k; g.strokeStyle = '#3a4157'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y - up); g.stroke(); g.strokeStyle = '#b4bdd2'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x - 1, y - 3); g.lineTo(x - 1, y - up); g.stroke(); for (const q of [12, 20]) { g.strokeStyle = '#e8b23a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 6, y - q); g.lineTo(x + 6, y - q); g.stroke(); } g.globalAlpha = 0.35 * glow; oval(g, x, y - up, 20, 20, '#6fd8ff'); g.globalAlpha = 1; oval(g, x, y - up, 8, 8, '#2f7fd0'); oval(g, x, y - up, 6, 6, glow > 0.6 ? '#eafcff' : '#7fbfe8'); }
      if (s) { // a dashed line on the ground is the warning, the bolts are the real thing
        g.globalAlpha = s === 1 ? 0.5 + 0.4 * sin(t * 14) : 0.9; g.strokeStyle = '#8fe4ff'; g.lineWidth = 3; g.setLineDash([9, 9]); g.beginPath(); g.moveTo(f.x - dx, f.y - dy); g.lineTo(f.x + dx, f.y + dy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
        const bolt = (h, w, col, k) => { const r = rng(floor(t * 24) * 31 + k * 977 + f.i); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 11; i++) { const q = i / 11, j = i && i < 11 ? (r() - 0.5) * 26 : 0; g.lineTo(f.x - dx + dx * 2 * q - sin(f.a) * j, f.y - dy + dy * 2 * q - h + cos(f.a) * j); } g.stroke(); };
        if (s === 2) for (const [h, k] of [[up, 0], [20, 1], [7, 2]]) { bolt(h, 7, 'rgba(90,190,255,.45)', k); bolt(h, 2.6, '#f2fdff', k); } else if (sin(t * 31) > 0.5) bolt(up, 1.6, 'rgba(170,230,255,.8)', 0);
      }
    }
    for (const a of G.ants) if (a.beam && on(a) && this.shown(a.x, a.y)) {
      const q = 1 - max(0, a.beam.at - t) / BEAM.wind; g.save(); g.translate(a.x, a.y - 4); g.rotate(a.a);
      if (t < a.beam.at) { g.strokeStyle = `rgba(255,60,40,${0.35 + 0.5 * q})`; g.lineWidth = 2 + (q > 0.75 ? 2 : 0); g.setLineDash(q > 0.75 ? [] : [12, 8]); g.beginPath(); g.moveTo(20, 0); g.lineTo(BEAM.reach, 0); g.stroke(); g.setLineDash([]); }
      else { const w = min(1, (a.beam.at + BEAM.lasts - t) * 5) * (1 + 0.15 * sin(t * 60)); for (const [k, c] of [[2, 'rgba(255,50,30,.28)'], [1.1, 'rgba(255,90,60,.8)'], [0.45, '#fff2e8']]) { g.strokeStyle = c; g.lineWidth = BEAM.wide * 2 * k * w; g.beginPath(); g.moveTo(20, 0); g.lineTo(BEAM.reach, 0); g.stroke(); } oval(g, BEAM.reach, 0, 13 * w, 13 * w, '#ffb08a'); }
      g.restore();
    }
  }
  volcano(t, on) {
    const g = this.g, G = this.game; if (G.fences.length || G.seats?.robot.length || MAPS[G.map].moon) this.moonlife(t, on);
    for (const v of G.vents) if (on(v) && this.shown(v.x, v.y)) {
      const s = G.fumes(v); if (!s) continue; const cyc = (G.time + v.i * GAS.every / 3) % GAS.every - (GAS.every - GAS.lasts - GAS.warn), q = s === 1 ? 0 : min(1, (cyc - GAS.warn) / 1.5) * min(1, (GAS.warn + GAS.lasts - cyc) / 1.5);
      g.strokeStyle = s === 1 ? `rgba(210,240,90,${0.5 + 0.4 * sin(t * 9)})` : 'rgba(210,240,90,.55)'; g.lineWidth = 3; g.setLineDash([11, 9]); g.beginPath(); g.arc(v.x, v.y, GAS.r, 0, TAU); g.stroke(); g.setLineDash([]);
      if (q > 0) for (let i = 0; i < 17; i++) { const a = i * 2.4 + t * (i % 2 ? 0.22 : -0.17), d = GAS.r * 0.82 * Math.sqrt((i + 0.4) / 17), R = 30 + 9 * sin(t * 0.9 + i * 1.7); g.globalAlpha = q * (0.17 + (i % 3) * 0.05); oval(g, v.x + cos(a) * d, v.y + sin(a) * d * 0.94 - 6, R, R * 0.86, ['#b8d43a', '#8fae2a', '#dcec7a'][i % 3]); } g.globalAlpha = 1;
      if (s === 1 && this.rich && Math.random() < 0.4) this.bits.push({ x: v.x + (Math.random() - 0.5) * 22, y: v.y, vx: (Math.random() - 0.5) * 20, vy: -50 - Math.random() * 40, t: 0, life: 0.9, c: '#cfe35a', r: 2 + Math.random() * 4 });
    }
    for (const a of G.ants) if (a.fire && t >= a.fire.at && on(a) && this.shown(a.x, a.y)) {
      const q = min(1, (t - a.fire.at) / 0.18), L = FIRE.reach * q; g.save(); g.translate(a.x, a.y - 16); g.rotate(a.a); g.translate(26, 0);
      for (const [w, l, c] of [[1.12, 1, 'rgba(200,40,10,.5)'], [0.82, 0.94, 'rgba(255,110,24,.75)'], [0.5, 0.8, 'rgba(255,200,60,.9)'], [0.2, 0.55, '#fff3b0']]) { const X = L * l - 20, W = Math.tan(FIRE.wide) * X * w; g.fillStyle = c; g.beginPath(); g.moveTo(0, -3); for (let i = 1; i <= 6; i++) { const p = i / 6; g.lineTo(X * p, -W * p - sin(t * 38 + i * 2.1) * 5 * p); } g.quadraticCurveTo(X * 1.22 + sin(t * 31) * 6, 0, X, W + sin(t * 35) * 5); for (let i = 5; i > 0; i--) { const p = i / 6; g.lineTo(X * p, W * p + sin(t * 41 + i * 1.7) * 5 * p); } g.closePath(); g.fill(); }
      g.restore(); if (this.bits.length < 420) for (let i = 0; i < 2; i++) { const w = a.a + (Math.random() - 0.5) * 0.6, d = Math.random() * L; this.bits.push({ x: a.x + cos(w) * d, y: a.y + sin(w) * d - 10, vx: cos(w) * 90, vy: sin(w) * 90 - 25, t: 0, life: 0.5 + Math.random() * 0.4, c: ['#ffd04a', '#ff8a1f', '#5a3a36'][i + (Math.random() < 0.3 ? 1 : 0)], r: 2 + Math.random() * 3 }); }
    }
    for (const j of G.jumps) if (on(j) && this.shown(j.x, j.y)) {
      const q = (t - j.at) / (j.fish ? FISH : LEAPER).air; if (j.fish) { this.fish(j, q, t); continue; }
      if (q < 0) for (const [x, y] of [[j.x, j.y], [j.x2, j.y2]]) { const e = 1 + q * LEAPER.air / LEAPER.warn; for (let i = 0; i < 7; i++) { const p = (t * 1.6 + i * 0.37) % 1, a = i * 2.4; g.globalAlpha = 1 - p; oval(g, x + cos(a) * 17, y + sin(a) * 12, 3 + p * 9 * (0.4 + e), 2.4 + p * 7 * (0.4 + e), i % 2 ? '#ffe27a' : '#ff8a1f'); } g.globalAlpha = 0.35 + 0.35 * sin(t * 12); g.strokeStyle = '#ffd04a'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 30 + 6 * e, 0, TAU); g.stroke(); g.globalAlpha = 1; }
      else {
        const N = 13, at = i => { const s = q - i * 0.042; return s > 0 && s < 1 ? { ...G.arc(j, s), h: sin(s * Math.PI) * 62, s } : null; };
        for (let i = 0; i < N; i++) { const p = at(i); if (p) oval(g, p.x + p.h * 0.25 + 4, p.y + 8, 15, 10, 'rgba(50,16,8,.3)'); }
        for (let i = N - 1; i >= 0; i--) { const p = at(i); if (!p) continue; const n = G.arc(j, min(1, p.s + 0.02)), nh = sin(min(1, p.s + 0.02) * Math.PI) * 62, an = atan2(n.y - nh - (p.y - p.h), n.x - p.x), R = i ? 14 * (i > 9 ? 1.5 - i * 0.06 : 1) : 16; g.save(); g.translate(p.x, p.y - p.h); g.rotate(an); g.globalAlpha = 0.3; oval(g, 0, 0, R * 1.8, R * 1.7, '#ff6a1c'); g.globalAlpha = 1; g.lineCap = 'round'; for (const s of [-1, 1]) { g.strokeStyle = '#ffb02e'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(0, s * 8); g.lineTo(sin(t * 20 + i + s) * 5, s * 21); g.stroke(); } oval(g, 0, 0, R, R * 0.92, '#33100c'); oval(g, 0, 0, R * 0.78, R * 0.72, i ? '#ff6a1c' : '#ff8a1f'); oval(g, -1, 0, R * 0.4, R * 0.42, '#ffe27a');
          if (!i) for (const s of [-1, 1]) { oval(g, 8, s * 6, 3.4, 3.4, '#fff3b0'); oval(g, 9, s * 6, 1.6, 1.6, '#33100c'); g.strokeStyle = '#33100c'; g.lineWidth = 5; g.beginPath(); g.moveTo(12, s * 7); g.quadraticCurveTo(29, s * 13, 27, s * 1.5); g.stroke(); } g.restore(); }
      }
    }
  }
  // Moving glints on the streams, which rise over their banks in the rain.
  water(t) {
    const g = this.g, { streams, fords } = terrain(this.game.map); if (!streams.length) return; const wet = this.wetness || 0; if (this.game.hot) { this.magma(t, wet, streams, fords); return; }
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    if (wet > 0.02) { g.beginPath(); g.rect(0, 0, WORLD.w, WORLD.h); for (const [x, y, R] of fords) { g.moveTo(x + R * 0.8, y); g.arc(x, y, R * 0.8, 0, TAU, true); } g.clip('evenodd'); for (const l of streams) { trace(g, l); g.strokeStyle = `rgba(59,142,163,${0.75 * wet})`; g.lineWidth = 58 + 16 * wet; g.stroke(); } }
    g.strokeStyle = 'rgba(224,248,250,.5)'; g.lineWidth = 2.4; streams.forEach((l, i) => { for (const k of [0, 1]) { g.setLineDash([16, 70 + k * 31]); g.lineDashOffset = -t * (34 + k * 13) - i * 40; g.beginPath(); l.forEach((p, n) => { const x = p[0] + (k ? 9 : -8), dry = fords.some(f => Math.hypot(f[0] - p[0], f[1] - p[1]) < f[2] + 6); n && !dry ? g.lineTo(x, p[1]) : g.moveTo(x, p[1]); }); g.stroke(); } });
    g.restore();
  }
  // A soft light on the ground under the mouse, so it is never lost in a busy fight.
  spotlight(ui, t) {
    const p = ui.glow && ui.mouse; if (!p) return; const g = this.g, R = 58 / Math.sqrt(this.cam.z), L = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, R); L.addColorStop(0, 'rgba(255,248,205,.5)'); L.addColorStop(0.55, 'rgba(255,240,180,.22)'); L.addColorStop(1, 'rgba(255,240,180,0)'); oval(g, p.x, p.y, R, R, L);
  }
  // Over everything: a small ring at the mouse, or one around whatever it points at. Red is an enemy, green is yours, white is anything else.
  cursor(ui, t) {
    const p = ui.glow && ui.mouse; if (!p || ui.aim) return; const g = this.g, h = ui.hover, z = Math.sqrt(this.cam.z); g.lineCap = 'round';
    if (!h || h.isFood || h.hp <= 0) { if (h?.isFood) return; g.globalAlpha = 0.85; for (const [w, c] of [[4.5 / z, 'rgba(43,23,12,.55)'], [2.2 / z, '#fff6cf']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(p.x, p.y, 13 / z, 0, TAU); g.stroke(); } g.globalAlpha = 1; return; }
    const q = h.isTrap && h.kind === 'water' ? this.game.fishAt(h) : h, team = h.isNest ? h.id : h.team, r = (h.isNest ? 72 : h.kind === 'water' ? 34 : h.r * 1.35) + 7 + sin(t * 6) * 1.5, c = team === PLAYER ? '#a8f04a' : team === WILD ? '#ffb03a' : '#ff5a3c';
    g.globalAlpha = 0.16; oval(g, q.x, q.y, r, r, c); g.globalAlpha = 1; for (const [w, k] of [[5.5 / z, 'rgba(30,14,6,.6)'], [3 / z, c]]) { g.strokeStyle = k; g.lineWidth = w; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(q.x, q.y, r, t * 0.8 + i * TAU / 4, t * 0.8 + i * TAU / 4 + 1.05); g.stroke(); } }
  }
  // Rain over the whole view, drawn in screen space.
  shower(dt) {
    const g = this.g, to = this.game.wet > this.game.time ? 1 : 0; this.wetness = (this.wetness || 0) + (to - (this.wetness || 0)) * min(1, dt * 0.9); const w = this.wetness; if (w < 0.02) return;
    this.dropT = (this.dropT || 0) + dt;
    if (this.game.hot || MAPS[this.game.map].weather === 'snow') {
      // Snow drifts down. Ash and embers rise.
      const hot = this.game.hot, n = floor(this.w * this.h / (this.rich ? 4200 : 9000) * w), T = this.dropT; g.save(); g.setTransform(this.d, 0, 0, this.d, 0, 0); g.fillStyle = hot ? `rgba(120,20,6,${0.2 * w})` : `rgba(226,238,250,${0.2 * w})`; g.fillRect(0, 0, this.w, this.h);
      for (const c of [0, 1]) { g.fillStyle = hot ? ['#ffb13c', '#3a2426'][c] : ['#ffffff', '#eaf4fb'][c]; g.beginPath(); for (let i = c; i < n; i += 2) { const p = (T * (0.12 + i % 7 * 0.025) + i * 0.618) % 1, x = (i * 97.3 % (this.w + 80)) - 40 + sin(T * 1.2 + i) * 16, y = hot ? this.h - p * this.h : p * (this.h + 20) - 10, r = (hot ? 0.9 : 1.5) + i % 4 * 0.6; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill(); } g.restore(); return;
    }
    g.save(); g.setTransform(this.d, 0, 0, this.d, 0, 0); g.fillStyle = `rgba(28,44,70,${0.26 * w})`; g.fillRect(0, 0, this.w, this.h);
    const n = floor(this.w * this.h / (this.rich ? 5200 : 9000) * w); g.strokeStyle = 'rgba(214,234,250,.55)'; g.lineWidth = 1.4; g.beginPath();
    for (let i = 0; i < n; i++) { const p = (this.dropT * (1.5 + i % 5 * 0.16) + i * 0.618) % 1, x = (i * 97.3 % (this.w + 120)) - p * 60, y = p * (this.h + 60) - 30; g.moveTo(x, y); g.lineTo(x - 4, y + 19); } g.stroke();
    g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < n / 3; i++) { const q = floor(this.dropT * 2.4 + i * 0.37), p = (this.dropT * 2.4 + i * 0.37) % 1, x = (i * 61.7 + q * 137) % this.w, y = (i * 43.1 + q * 211) % this.h; g.moveTo(x + 3 + p * 6, y); g.ellipse(x, y, 3 + p * 6, 1.6 + p * 3, 0, 0, TAU); } g.stroke(); g.restore();
  }
  // Dashed lines show where selected fighters patrol.
  routes(sel) {
    const g = this.g, seen = []; g.strokeStyle = 'rgba(255,210,60,.85)'; g.lineWidth = 2.5; g.setLineDash([10, 8]);
    for (const id of sel) { const o = this.game.byId.get(id)?.order; if (o?.kind !== 'patrol' || seen.some(p => Math.hypot(p.x - o.ends[1].x, p.y - o.ends[1].y) < 90)) continue; seen.push(o.ends[1]); g.beginPath(); g.moveTo(o.ends[0].x, o.ends[0].y); g.lineTo(o.ends[1].x, o.ends[1].y); g.stroke(); }
    g.setLineDash([]);
  }
  build(b, t) {
    const g = this.g, c = this.game.colonies[b.team];
    if (b.house) { paintHouse(g, b, c.chambers[b.kind], t); return; }
    if (b.kind === 'hole') { this.hole(b, t); return; }
    if (BUILDS[b.kind].trap) { paintTrap(g, b, t, b.kind === 'net' && this.game.fishy(b, 120)); return; }
    if (b.kind !== 'nest') { paintBuild(g, b, t); return; }
    const k = 0.45 + 0.55 * b.done; g.save(); g.translate(b.x, b.y); g.scale(k, k); g.translate(-b.x, -b.y);
    this.nest({ id: b.team, kind: c.kind, x: b.x, y: b.y, age: 0, chambers: {}, hp: b.done < 1 ? 0 : 1 }, t); g.restore();
  }
  // How far a frog reaches, redder before it strikes, and its tongue.
  tongue(a, t) {
    const g = this.g, T = a.tongue, warn = T && !T.out ? 1 - clamp((T.at - t) / FROG.wind, 0, 1) : 0; if (a.hop) return;
    g.setLineDash([8, 11]); g.lineWidth = 2 + warn * 2; g.strokeStyle = warn ? `rgba(255,60,30,${0.5 + 0.4 * warn})` : 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(a.x, a.y, FROG.reach, 0, TAU); g.stroke(); g.setLineDash([]);
    if (!T?.out) return; const q = clamp((t - T.out) / FROG.lick, 0, 1), k = q < 0.25 ? q / 0.25 : 1 - (q - 0.25) / 0.75, mx = a.x + cos(a.a) * 29, my = a.y + sin(a.a) * 29, x = mx + (T.x - mx) * k, y = my + (T.y - my) * k;
    g.lineCap = 'round'; for (const [w, c] of [[9, '#8a1f38'], [6, '#ff7d96']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(mx, my); g.lineTo(x, y); g.stroke(); } oval(g, x, y, 9, 8, '#8a1f38'); oval(g, x, y, 7, 6, '#ff9aae'); if (T.got && q > 0.2) this.ant('worker', T.team < WILD ? T.team : PLAYER, x, y, a.a + t * 9, 0);
  }
  // A pond fish: rings on the water, then a leap over the bank and back.
  fish(j, q, t) {
    const g = this.g, G = this.game;
    if (q < 0) { const e = clamp(1 + q * FISH.air / FISH.warn, 0, 1); for (let i = 0; i < 3; i++) { const p = (t * 1.3 + i / 3) % 1; g.globalAlpha = (1 - p) * (0.4 + 0.5 * e); g.strokeStyle = '#e4fbff'; g.lineWidth = 3; g.beginPath(); g.ellipse(j.x, j.y, 8 + p * 34, 6 + p * 27, 0, 0, TAU); g.stroke(); } g.globalAlpha = 0.3 + 0.4 * e; oval(g, j.x, j.y, 25, 9, '#0c2f40', atan2(j.cy - j.y, j.cx - j.x)); g.globalAlpha = 1; return; }
    if (q >= 1) return;
    const p = G.arc(j, q), n = G.arc(j, min(1, q + 0.03)), h = sin(q * Math.PI) * 40, nh = sin(min(1, q + 0.03) * Math.PI) * 40, open = clamp(1 - Math.abs(q - 0.42) * 3.4, 0, 1);
    oval(g, p.x + 6, p.y + 10, 36, 12, 'rgba(30,40,30,.3)', atan2(n.y - p.y, n.x - p.x)); g.save(); g.translate(p.x, p.y - h); g.rotate(atan2(n.y - nh - p.y + h, n.x - p.x)); g.scale(1.1, 1.1); paintFish(g, open, sin(t * 26) * 0.3); g.restore();
    if (this.rich && Math.random() < 0.5) this.bits.push({ x: p.x, y: p.y - h, vx: (Math.random() - 0.5) * 50, vy: 20, t: 0, life: 0.5, c: '#cfeaf8', r: 2 + Math.random() * 2.5 });
  }
  // A dying ant jumps, rolls onto its back, turns grey and shrivels.
  corpse(b) {
    const { type, team, a } = b.body, g = this.g, age = this.game.colonies[team].age, s = UNITS[type].ally ? 140 : BOX * 1.22 * (1 + age * 0.07), q = min(1, b.t / 0.32), roll = cos(q * Math.PI), end = max(0, (b.t - 1.3) / 1.1), k = 0.86 - end * 0.35;
    g.save(); g.globalAlpha = (1 - end) * 0.55; oval(g, b.x, b.y + 2, UNITS[type].r * 1.9 * q, UNITS[type].r * 1.4 * q, '#5b2a16'); g.globalAlpha = 1 - end;
    g.translate(b.x, b.y - sin(q * Math.PI) * 14); g.rotate(a + q * 0.9); g.scale(k * (1 - q * 0.14), k * (Math.abs(roll) < 0.12 ? 0.12 : roll)); g.drawImage(q < 0.5 ? look(type, team, age) : tintSprite(type, team, age, 'rgba(126,116,108,.86)'), -s / 2, -s / 2, s, s); g.restore();
  }
  // Its spirit floats up, so a death stands out even in a crowd.
  spirits(on) {
    const g = this.g; for (const b of this.bits) if (b.body && b.t < 1.5 && on(b)) {
      const q = b.t / 1.5, { type, team } = b.body, s = UNITS[type].ally ? 110 : BOX * 0.95; g.save(); g.globalAlpha = 0.85 * (1 - q); g.translate(b.x + sin(q * 7) * 5, b.y - 10 - q * 46); g.rotate(-Math.PI / 2); g.drawImage(tintSprite(type, team, 0, '#fffdf2'), -s / 2, -s / 2, s, s); g.restore();
      if (!team) { g.save(); g.globalAlpha = 1 - q; g.lineCap = 'round'; for (const [w, col] of [[7, '#fff'], [4, '#e0301e']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(b.x - 7, b.y - 7); g.lineTo(b.x + 7, b.y + 7); g.moveTo(b.x + 7, b.y - 7); g.lineTo(b.x - 7, b.y + 7); g.stroke(); } g.restore(); }
    }
  }
  // Someone dug in: fresh earth, with two feelers sticking out.
  mound(a, x, y, p, t) {
    const g = this.g, R = a.r * 1.5, T = MAPS[this.game.map].theme; if (p < 1) { g.globalAlpha = 1 - p; this.ant(UNITS[a.type].ally ? 'soldier' : a.type, a.team, x, y, a.a, floor(t * 14) % FRAMES); g.globalAlpha = 1; }
    oval(g, x + 3, y + 5, R * 1.15 * p, R * 0.8 * p, `rgba(${T.dark},.6)`); oval(g, x, y, R * 1.1 * p, R * 0.78 * p, `rgb(${T.dark})`); oval(g, x - 1, y - 3, R * 0.86 * p, R * 0.56 * p, T.base); const r = rng(a.id * 77); for (let i = 0; i < 9; i++) { const q = r() * TAU, d = R * (0.6 + r() * 0.6) * p; oval(g, x + cos(q) * d, y + sin(q) * d * 0.7, 2 + r() * 2.4, 1.6 + r() * 1.6, T.grit[i % 5]); }
    const w = sin(t * 2.2 + a.id) * 2.5; g.strokeStyle = '#1c1a22'; g.lineWidth = 2; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 2, y - 4); g.quadraticCurveTo(x + s * 4, y - 12, x + s * 9 + w, y - 14 * p); g.stroke(); oval(g, x + s * 9 + w, y - 14 * p, 2, 2, SKIN[a.team].dot); }
  }
  // A worm hole: loose earth, a dark mouth and the worm looking out.
  hole(b, t) {
    const g = this.g, R = b.r, k = 0.5 + 0.5 * b.done, r = rng(b.seed * 1e9); g.save(); g.translate(b.x, b.y); g.scale(k, k); oval(g, 5, 7, R * 1.35, R * 1.05, 'rgba(70,34,10,.4)'); oval(g, 0, 2, R * 1.3, R * 1.02, '#8a5228'); oval(g, -1, -2, R * 1.12, R * 0.84, '#c98544');
    for (let i = 0; i < 22; i++) { const a = r() * TAU, d = R * (0.86 + r() * 0.4); oval(g, cos(a) * d, sin(a) * d * 0.8, 2 + r() * 3, 1.8 + r() * 2.4, ['#6e3d18', '#e6bd85', '#a9672f'][floor(r() * 3)]); }
    oval(g, 0, 0, R * 0.78, R * 0.58, '#5b3115'); oval(g, 0, 2, R * 0.66, R * 0.46, '#1d0d05'); oval(g, 0, -R * 0.62, 5, 3.4, SKIN[b.team].dot);
    const up = b.done < 1 ? 1 : max(0, sin(t * 0.7 + b.id)), sway = sin(t * (b.done < 1 ? 6 : 1.7) + b.id) * 6; if (up > 0.05) { g.lineCap = 'round'; for (const [w, col] of [[13, '#a8515a'], [9, '#e58f92']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(2, 4); g.quadraticCurveTo(4, -8 * up, 6 + sway, -22 * up); g.stroke(); } g.strokeStyle = '#c96a72'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-1 + i, -i * 6 * up); g.lineTo(8 + i, -i * 6 * up - 1); g.stroke(); } }
    g.restore();
  }
  // An outpost: a plant whose aphids give honeydew to whoever holds the ground around it.
  post(p, t) {
    const g = this.g, own = p.owner === null ? null : SKIN[p.owner], w = sin(t * 1.3 + p.x) * 2; g.setLineDash([14, 10]); g.strokeStyle = own ? own.dot : 'rgba(255,250,230,.75)'; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, POST.r, 0, TAU); g.stroke(); g.setLineDash([]); if (own) { g.globalAlpha = 0.12; oval(g, p.x, p.y, POST.r, POST.r, own.dot); g.globalAlpha = 1; }
    if (p.t > 0 && p.by !== null) { g.strokeStyle = SKIN[p.by].dot; g.lineWidth = 9; g.beginPath(); g.arc(p.x, p.y, POST.r, -Math.PI / 2, -Math.PI / 2 + TAU * p.t / POST.take); g.stroke(); }
    g.save(); g.translate(p.x, p.y); oval(g, 8, 10, 46, 32, 'rgba(60,34,10,.36)');
    for (let i = 0; i < 7; i++) { g.save(); g.rotate(i / 7 * TAU + w * 0.012); g.fillStyle = i % 2 ? '#4c8a1c' : '#5fa026'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(22, -19, 50, 0); g.quadraticCurveTo(22, 19, 0, 0); g.fill(); g.strokeStyle = '#a4cf4f'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, 0); g.lineTo(43, 0); g.stroke(); g.restore(); }
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 9 + i * 2.7, x = cos(a) * d, y = sin(a) * d + sin(t * 2 + i) * 0.8; oval(g, x + 1, y + 2, 5.5, 4.4, 'rgba(20,40,6,.4)'); oval(g, x, y, 5.4, 4.4, '#c9ee7a', a); oval(g, x - 1.4, y - 1.4, 2, 1.3, '#f6ffd8'); if (own) oval(g, x + 5, y - 3 - (t * 4 + i) % 3, 2, 2.2, '#ffd23c'); }
    if (own) { g.strokeStyle = '#5b3115'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -58); g.stroke(); g.fillStyle = own.dot; g.beginPath(); g.moveTo(0, -59); g.quadraticCurveTo(18, -68 + w, 34, -50 + w); g.quadraticCurveTo(16, -40 + w, 0, -42); g.fill(); }
    g.restore();
  }
  webbing(t, on) {
    const g = this.g;
    for (const p of this.game.puddles) if (on(p) && this.shown(p.x, p.y)) {
      const k = min(1, (p.until - t) / 1.2, (t - p.from) * 7 + 0.2), R = ACID.r * 0.8 * (0.85 + 0.15 * min(1, (t - p.from) * 5)); if (k <= 0) continue; g.save(); g.translate(p.x, p.y); g.globalAlpha = 0.75 * k;
      for (const [m, c] of [[1, '#5f8f0c'], [0.88, '#a5e01f'], [0.6, '#c9f24a']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14 * TAU, r = R * m * (0.9 + 0.1 * sin(u * 3 + p.x) + 0.07 * sin(u * 5 + p.y)); g[i ? 'lineTo' : 'moveTo'](cos(u) * r, sin(u) * r * 0.86); } g.fill(); }
      for (let i = 0; i < 5; i++) { const q = (t * 1.3 + i * 0.29) % 1, u = i * 2.4 + p.x; g.globalAlpha = k * (1 - q); g.strokeStyle = '#f3ffc0'; g.lineWidth = 1.4; g.beginPath(); g.arc(cos(u) * R * 0.55, sin(u) * R * 0.45, 1 + q * 5, 0, TAU); g.stroke(); } g.restore();
    }
    for (const w of this.game.webs) if (on(w)) { const R = MOVES.web.r, k = min(1, (w.until - t) / 2, (MOVES.web.lasts - (w.until - t)) * 4); if (w.fire && k > 0) { g.globalAlpha = (0.2 + 0.05 * sin(t * 8 + w.x)) * k; oval(g, w.x, w.y, R, R, '#ff5a14'); for (let i = 0; i < 16; i++) { const q = (t * 1.1 + i * 0.37) % 1, u = i * 2.4, d = R * Math.sqrt((i + 0.5) / 16); g.globalAlpha = k * (1 - q) * 0.9; const x = w.x + cos(u) * d, y = w.y + sin(u) * d - q * 20; oval(g, x, y, 4.5 * (1 - q * 0.6), 7.5 * (1 - q * 0.5), '#ff7a14'); oval(g, x, y + 2, 2.2, 4 * (1 - q * 0.5), '#ffe27a'); } g.globalAlpha = 1; } if (k <= 0) continue; g.save(); g.translate(w.x, w.y); g.globalAlpha = 0.16 * k; oval(g, 0, 0, R, R, w.fire ? '#ff9a2a' : '#fff'); g.globalAlpha = 0.8 * k; g.strokeStyle = w.fire ? '#ffb02a' : '#fdfcf6'; g.lineWidth = w.fire ? 2.6 : 1.7; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.moveTo(0, 0); g.lineTo(cos(a) * R, sin(a) * R); } for (let q = 1; q < 6; q++) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, r = R * q / 5.4; g.moveTo(cos(a) * r, sin(a) * r); g.quadraticCurveTo(cos((a + b) / 2) * r * 0.86, sin((a + b) / 2) * r * 0.86, cos(b) * r, sin(b) * r); } g.stroke(); g.restore(); }
  }
  // Things far bigger than any ant, drawn over the fog so nobody is caught without warning.
  giants(t) {
    const g = this.g, T = this.game.trouble;
    if (T?.kind === 'glass') paintGlass(g, T, t);
    for (const m of this.game.marks) if (m.kind === 'cloud' && this.shown(m.x, m.y)) { const q = min(1, (t - m.from) * 2.5) * min(1, (m.until - t) / 1.6), z = (0.6 + 0.4 * min(1, (t - m.from) * 1.5)) * m.r; for (let i = 0; i < 6; i++) { const a = i * 2.4 + t * 0.25 + m.x, d = z * 0.5 * ((i % 3) / 2); g.globalAlpha = q * 0.15; oval(g, m.x + cos(a) * d, m.y + sin(a) * d - 8, z * 0.66, z * 0.58, ['#e3f59a', '#c2e04a', '#f4fbd0'][i % 3]); } g.globalAlpha = 1; }
    if (T?.kind === 'spray' && t < T.next + 99) paintCan(g, T, t); if (T?.kind === 'mower') paintMower(g, T, t); if (T?.kind === 'ufo') paintSaucer(g, T, t);
    for (const m of this.game.marks) if (m.kind === 'meteor' && !m.hit) { const q = (t - m.from) / (m.at - m.from), k = max(0, (q - 0.55) / 0.45); if (k > 0) { const x = m.x + (1 - k) * 420, y = m.y - (1 - k) * 760; g.save(); g.translate(x, y); g.rotate(2.08); g.globalAlpha = 0.8; for (const [L, w, c] of [[190, 22, 'rgba(255,90,28,.5)'], [130, 15, '#ff9a3c'], [76, 9, '#ffe27a']]) { g.fillStyle = c; g.beginPath(); g.moveTo(8, -w); g.lineTo(-L, sin(t * 40) * 5); g.lineTo(8, w); g.fill(); } g.globalAlpha = 1; oval(g, 6, 0, 24, 22, '#3a2c36'); oval(g, 8, -2, 19, 17, '#6b5560'); oval(g, 14, -5, 6, 5, '#ffb02e'); g.restore(); } }
    if (T?.kind === 'bird') paintBirds(g, T, this.game.marks.find(m => m.kind === 'bird'), t);
    for (const m of this.game.marks) {
      const q = (t - m.from) / (m.at - m.from);
      if (m.kind === 'stomp') { const up = q < 1 ? max(0, (1 - q) * 4) : max(0, (t - m.at - 0.55) * 2.6); if (up < 1) paintShoe(g, m, up); }
      if (m.kind === 'snowball' && q < 1) { const x = m.sx + 40 + (m.x - m.sx - 40) * q, y = m.sy - 60 + (m.y - m.sy + 60) * q - sin(q * Math.PI) * 190; oval(g, x + 3, y + 3, 17, 16, '#a9c6dc'); oval(g, x, y, 16, 15, '#fff'); }
    }
    if (T?.kind === 'snow') { const last = this.game.marks.filter(m => !m.hit).at(-1), since = last ? t - last.from : 9; g.save(); if (t - T.hurtT < 0.25) g.translate(sin(t * 60) * 3, 0); paintSnowman(g, T, t, since < 0.5 ? 1.2 - since * 5 : -1.2); g.restore(); if (T.isMan) this.bar(T.x, T.y - 152, 80, T.hp / T.maxHp, WILD); }
  }
  // Night: a dark blue wash with holes cut around everything that gives light. Painted small and stretched.
  dusk(t) {
    const G = this.game, n = G.night(); if (!n) return; const W = 192, H = Math.round(W * this.h / this.w), c = this.nightC?.height === H ? this.nightC : (this.nightC = make(W, H)), q = c.getContext('2d'), z = this.cam.z * W / this.w, X = x => (x - this.cam.x) * z + W / 2, Y = y => (y - this.cam.y) * z + H / 2;
    q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, W, H); q.fillStyle = `rgba(13,17,64,${0.66 * n})`; q.fillRect(0, 0, W, H);
    const L = []; for (const k of G.colonies) if (!k.out && (!k.id || this.shown(k.x, k.y))) L.push([k.x, k.y, 250, 0.8]);
    for (const b of G.builds) if (b.kind !== 'wall' && !BUILDS[b.kind]?.trap && b.done >= 1 && (!b.team || this.shown(b.x, b.y))) L.push([b.x, b.y, b.kind === 'nest' ? 220 : 120, 0.65]);
    for (const p of G.posts) if (p.owner !== null && (!p.owner || this.shown(p.x, p.y))) L.push([p.x, p.y, 170, 0.6]);
    for (const w of G.webs) if (w.fire && this.shown(w.x, w.y)) L.push([w.x, w.y, 190, 0.8]); for (const a of G.ants) if (a.fire && t >= a.fire.at) L.push([a.x, a.y, 210, 0.9]); else if (a.type === 'fairy' && this.shown(a.x, a.y)) L.push([a.x, a.y - 25, 150, 0.8]);
    for (const f of G.fences) if (G.sparks(f) === 2) L.push([f.x, f.y, 190, 0.9]); for (const a of G.ants) if (a.beam && t >= a.beam.at) L.push([a.x + cos(a.a) * 130, a.y + sin(a.a) * 130, 210, 0.8]); if (G.trouble?.kind === 'ufo') L.push([G.trouble.x, G.trouble.y, 260, 0.85]);
    if (G.hot) { for (const l of terrain(G.map).streams) for (let i = 0; i < l.length; i += 5) L.push([l[i][0], l[i][1], 150, 0.6]); for (const k of G.rocks) if (k.kind === 'magma') L.push([k.x, k.y, 190, 0.7]); }
    const flies = G.ants.filter(a => a.type === 'firefly' && (!a.team || (this.shown(a.x, a.y) && !G.unseen(a, 0)))); for (const a of flies) L.push([a.x, a.y - 20, 300 + sin(t * 3 + a.id) * 14, 1]);
    q.globalCompositeOperation = 'destination-out'; for (const [x, y, r, s] of L) { const px = X(x), py = Y(y), pr = r * z; if (px < -pr || py < -pr || px > W + pr || py > H + pr) continue; const f = q.createRadialGradient(px, py, 0, px, py, pr); f.addColorStop(0, `rgba(0,0,0,${s})`); f.addColorStop(0.55, `rgba(0,0,0,${s * 0.7})`); f.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = f; q.fillRect(px - pr, py - pr, pr * 2, pr * 2); }
    const g = this.g; g.save(); g.setTransform(this.d, 0, 0, this.d, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, this.w, this.h); g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; for (const a of flies) for (const [r, k] of [[64, 0.1], [34, 0.16], [14, 0.4]]) { g.globalAlpha = k * n; oval(g, a.x - cos(a.a) * 13, a.y - 20 - sin(a.a) * 13, r, r, '#f0ff6a'); } g.restore();
  }
  // Trodden earth between a nest and its chambers.
  paths() {
    const g = this.g, G = this.game; g.lineCap = 'round';
    for (const b of G.builds) if (b.house && !G.colonies[b.team].out && Math.hypot(b.x - G.colonies[b.team].x, b.y - G.colonies[b.team].y) < 300 && (!b.team || this.shown(b.x, b.y))) { const c = G.colonies[b.team]; for (const [w, col] of [[26, 'rgba(110,62,26,.35)'], [15, 'rgba(235,190,130,.45)']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(c.x, c.y); g.quadraticCurveTo((c.x + b.x) / 2 + (b.y - c.y) * 0.12, (c.y + b.y) / 2 - (b.x - c.x) * 0.12, b.x, b.y); g.stroke(); } }
  }
  // Where a wall, tower or new nest would go: green if it can, red if it can't.
  plans(plan) {
    const g = this.g; for (const p of plan.spots) { const col = p.ok ? '#b8f04a' : '#ff5a3c', R = BUILDS[plan.kind].r; g.globalAlpha = 0.35; oval(g, p.x, p.y, R, R, col); g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, R, 0, TAU); g.stroke(); if (plan.kind === 'tower') { g.setLineDash([12, 9]); g.beginPath(); g.arc(p.x, p.y, BUILDS.tower.range, 0, TAU); g.stroke(); g.setLineDash([]); } }
  }
  ant(type, team, x, y, a, f, flat) {
    if (type === 'queen') {
      // A great striped abdomen behind, a crown in front.
      const g = this.g, S = SKIN[team], t = this.game.time; this.ant('major', team, x, y, a, f, flat); g.save(); g.translate(x, y); g.rotate(a);
      oval(g, -25, 0, 25, 15, S.dot); oval(g, -25, 0, 22.5, 12.8, '#2a1a16'); for (let i = 0; i < 4; i++) { g.strokeStyle = i % 2 ? '#ffd23c' : S.dot; g.lineWidth = 3.4; g.beginPath(); g.ellipse(-36 + i * 8, 0, 2.6, [7.5, 11, 12, 10.5][i], 0, 0, TAU); g.stroke(); } oval(g, -28, -6, 11, 2.6, 'rgba(255,255,255,.35)'); g.restore();
      const cx = x + cos(a) * 15, cy = y + sin(a) * 15 - 15 + sin(t * 2.4) * 1.5; g.fillStyle = '#ffd23c'; g.strokeStyle = '#7a4a08'; g.lineWidth = 1.8; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx - 10, cy + 6); g.lineTo(cx - 12, cy - 6); g.lineTo(cx - 5, cy); g.lineTo(cx, cy - 10); g.lineTo(cx + 5, cy); g.lineTo(cx + 12, cy - 6); g.lineTo(cx + 10, cy + 6); g.closePath(); g.fill(); g.stroke(); oval(g, cx, cy + 2, 2, 2, '#e23a26'); return;
    }
    const c = this.game.colonies[team], age = c.age, lv = type === 'spitter' ? c.chambers.acid : type === 'worker' ? 1 : c.chambers.den, g = this.g, s = BOX * 1.22 * (1 + age * 0.07); if (!flat) { g.save(); g.translate(x + 2.5, y + 4.5); g.rotate(a); oval(g, -1, 0, UNITS[type].r * 1.55, UNITS[type].r * 0.65, 'rgba(70,34,10,.36)'); g.restore(); }
    g.save(); g.translate(x, y); g.rotate(a); g.drawImage(antSprite(type, team, f, age, lv), -s / 2, -s / 2, s, s); g.restore();
  }
  // One of the player's ants flashes as it is bitten, and takes on the color of whatever else is hurting it.
  flash(a, x, y, t, color) {
    const since = t - a.hurtT, v = color ? 0.42 + 0.2 * sin(t * 9 + a.id) : since < 0.16 ? 0.75 * (1 - since / 0.16) : 0; if (v <= 0) return;
    const g = this.g, age = this.game.colonies[a.team].age, s = BOX * 1.22 * (1 + age * 0.07); g.save(); g.globalAlpha = v; g.translate(x, y); g.rotate(a.a); g.drawImage(tintSprite(a.type, a.team, age, color || '#ff4a33'), -s / 2, -s / 2, s, s); g.restore();
  }
  // Spiders rise as they climb over things, and leap in an arc with the shadow left on the ground.
  spider(a, x, y, t) {
    const g = this.g, G = this.game, L = a.leap, q = L ? clamp((t - L.at) / (L.land - L.at), 0, 1) : 0, air = q > 0 && q < 1, crouch = L && t < L.at ? min(1, 1 - (L.at - t) / 0.4) : 0, top = G.perch(x, y, a.r), arc = air ? sin(q * Math.PI) * 58 : 0, h = top + arc, climb = air ? 0 : min(1, top / 14), wild = a.type === 'spider', z = wild ? 1 : 0.74;
    const front = G.perch(x + cos(a.a) * a.r, y + sin(a.a) * a.r, a.r), back = G.perch(x - cos(a.a) * a.r, y - sin(a.a) * a.r, a.r), pitch = air ? cos(q * Math.PI) * 0.7 : clamp((front - back) / 26, -1, 1);
    (this.lift ||= new Map()).set(a.id, h); if (this.lift.size > 60) this.lift.clear();
    g.save(); g.translate(x + 5 + h * 0.22, y + 11 * z - top * 0.8 + arc * 0.12); g.rotate(a.a); g.globalAlpha *= 1 - arc / 130; oval(g, -6 * z, 0, 33 * z * (1 - arc / 190), 20 * z * (1 - arc / 190), 'rgba(60,30,10,.4)'); g.restore();
    // The body stands clear of its feet while climbing, sinks in a crouch, and tips with the slope.
    const up = 9 * climb + 1.2 * climb * sin(a.step * 1.5) - 3 * crouch, pose = { bx: -sin(a.a) * up, by: -cos(a.a) * up, climb, crouch, fly: air ? 1 : 0 }, k = 1 + h / 330 - 0.05 * crouch;
    g.save(); g.translate(x, y - h); if (crouch) g.translate(sin(t * 60) * 0.8, 0); g.rotate(a.a); g.scale(k * (1 - 0.2 * Math.abs(pitch)), k); if (G.hot) { g.save(); g.globalAlpha *= 0.3 + 0.08 * sin(t * 7 + a.id); oval(g, -8, 0, 40 * z, 32 * z, '#ff7a14'); g.restore(); } dressed(G.map, () => { if (wild) paintSpider(g, a, t, pose); else ALLY.weaver(g, a, t, SKIN[a.team], pose); }); g.restore();
    if (climb > 0.3 && a.moving && this.rich && Math.random() < 0.12) this.puff(x + (Math.random() - 0.5) * a.r * 2, y - top * 0.4, 1, ['#e6d2ae', '#a98f68'], 26, 0.45);
  }
  bar(x, y, w, v, team) { if (this.film) return; const g = this.g, h = w > 50 ? 8 : 4; g.fillStyle = 'rgba(30,14,6,.85)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); g.fillStyle = team === PLAYER ? (v > 0.35 ? '#9ddb3c' : '#ffd23c') : team === WILD ? '#d9a6e6' : '#ff5a3c'; g.fillRect(x - w / 2, y, w * max(0, v), h); }
  nest(c, t) {
    const g = this.g, lv = Object.values(c.chambers).reduce((a, b) => a + b, 0), age = c.age, R = 62 + age * 25 + min(lv, 14) * 1.4, r = rng(9 + c.id), skin = SKIN[c.id];
    const twig = (a, d, L, col) => { const x = c.x + cos(a) * d, y = c.y + sin(a) * d * 0.87; g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(70,34,10,.35)'; g.beginPath(); g.moveTo(x + 3, y + 5); g.lineTo(x + cos(a) * L + 3, y + sin(a) * L * 0.87 + 5); g.stroke(); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * L, y + sin(a) * L * 0.87); g.stroke(); };
    oval(g, c.x + 8 + age * 4, c.y + 13 + age * 5, R, R * 0.86, 'rgba(80,40,14,.4)');
    if (age) for (let i = 0; i < 22 + age * 12; i++) twig(r() * TAU, R * (0.78 + r() * 0.12), 16 + r() * 16, ['#7b4a26', '#a56c3e', '#5e3719'][floor(r() * 3)]);
    // One terrace per age
    oval(g, c.x, c.y, R, R * 0.88, '#a9672f');
    for (let k = 0; k <= age; k++) {
      const q = R * (0.88 - k * 0.17), up = 5 + k * 7; oval(g, c.x + 3, c.y - up + 8, q, q * 0.86, 'rgba(90,45,15,.4)');
      oval(g, c.x - 2, c.y - up, q, q * 0.84, ['#c98544', '#d4934f', '#dfa35f'][k]); oval(g, c.x - 6, c.y - up - 4, q * 0.86, q * 0.68, ['#d9985a', '#e2a865', '#edba78'][k]);
    }
    const top = c.y - 5 - age * 7;
    // Termites build clay chimneys instead of flat terraces
    if (c.kind === 'termite') for (let i = 0; i < 5 + age * 3; i++) {
      const a = Math.PI * (1.02 + 0.96 * i / (4 + age * 3)), d = R * 0.7, x = c.x + cos(a) * d, y = c.y + sin(a) * d * 0.7 + 8, h = 46 + age * 20 + (i * 37 % 34), w = 15 + (i * 13 % 7);
      const cone = (m, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.55, y - h * 0.6, x - 3, y - h); g.quadraticCurveTo(x + 2, y - h - 5, x + 5, y - h); g.quadraticCurveTo(x + w * 0.6 * m, y - h * 0.5, x + w * m, y); g.quadraticCurveTo(x, y + 8, x - w, y); g.fill(); };
      oval(g, x + 9, y + 5, w * 1.3, 7, 'rgba(80,40,14,.4)'); cone(1, '#9a5a3c'); cone(0.35, '#c98262'); g.fillStyle = '#4b2415'; g.beginPath(); g.ellipse(x + 1, y - h * 0.45, 2.6, 4, 0, 0, TAU); g.fill();
    }
    for (let i = 0; i < 90 + age * 40; i++) { const a = r() * TAU, d = R * (0.46 + r() * 0.56); oval(g, c.x + cos(a) * d, c.y + sin(a) * d * 0.87 - 3, 1.5 + r() * 3.4, 1.5 + r() * 2.4, ['#8a5122', '#f0bf7d', '#b87436', '#6e3d18'][floor(r() * 4)]); }
    if (age) for (const [a, d] of age > 1 ? [[2.5, 0.72], [0.75, 0.74], [3.7, 0.7]] : [[2.4, 0.72]]) { const x = c.x + cos(a) * R * d, y = c.y + sin(a) * R * d * 0.85; oval(g, x, y, 14, 11, '#5b3115'); oval(g, x, y + 2, 11, 8, '#1d0d05'); }
    if (c.chambers.gate) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; oval(g, c.x + cos(a) * 37, top + sin(a) * 31 + 2, 9, 8, '#6d6470'); oval(g, c.x + cos(a) * 37 - 1, top + sin(a) * 31, 7.5, 6, c.chambers.gate > 1 ? '#cfc6c9' : '#a59ba3'); }
    oval(g, c.x, top, 27, 22, '#5b3115'); oval(g, c.x, top + 3, 23, 17, '#1d0d05');
    if (c.hp <= 0) return;
    // A leaf flag for each age
    for (let k = 0; k <= age; k++) {
      const [fx, fy] = [[38, -18], [-40, -14], [4, -30]][k], x = c.x + fx, y = top + fy, w = sin(t * 2 + c.id + k * 1.7) * 2, h = 48 + (k === 2 ? 16 : 0);
      g.lineCap = 'round'; g.strokeStyle = '#5b3115'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke(); g.fillStyle = skin.dot; g.beginPath(); g.moveTo(x, y - h - 1); g.quadraticCurveTo(x + 18, y - h - 10 + w, x + 36, y - h + 10 + w); g.quadraticCurveTo(x + 16, y - h + 20 + w, x, y - h + 18); g.fill();
    }
  }
  trails(dt) {
    if ((this.trT -= dt) <= 0) { this.trT = 0.2; this.game.colonies.forEach((c, n) => { const h = this.trC[n].getContext('2d'), im = h.createImageData(WORLD.tw, WORLD.th), [R, G, B] = SKIN[n].trail; for (let i = 0; i < c.trail.length; i++) if (c.trail[i] > 0.02) { im.data[i * 4] = R; im.data[i * 4 + 1] = G; im.data[i * 4 + 2] = B; im.data[i * 4 + 3] = min(1, c.trail[i] * 1.5) * 105; } h.putImageData(im, 0, 0); }); }
    for (const c of this.trC) this.g.drawImage(c, 0, 0, WORLD.tw * 30, WORLD.th * 30);
  }
  fog(dt) {
    const c = this.game.colonies[PLAYER], h = this.fogC.getContext('2d'), im = h.createImageData(WORLD.fw, WORLD.fh), k = min(1, dt * 5);
    for (let i = 0; i < this.fogA.length; i++) { const to = c.visible[i] ? 0 : c.explored[i] ? 0.4 : 0.97; this.fogA[i] += (to - this.fogA[i]) * k; im.data[i * 4] = 36; im.data[i * 4 + 1] = 20; im.data[i * 4 + 2] = 12; im.data[i * 4 + 3] = this.fogA[i] * 255; }
    h.putImageData(im, 0, 0); this.g.imageSmoothingQuality = 'high'; this.g.drawImage(this.fogC, 0, 0, WORLD.w, WORLD.h);
  }
  minimap(cv, alarm) {
    const g = cv.getContext('2d'), G = this.game, s = cv.width / WORLD.w; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.ground, 0, 0, cv.width, cv.height); g.setTransform(s, 0, 0, s, 0, 0);
    for (const f of G.foods) if (G.knows(PLAYER, f.x, f.y)) oval(g, f.x, f.y, 30, 30, { leaf: '#2fbf5a', raft: '#2fbf5a', seeds: '#4c8a1c', berry: '#8a2f98', greens: '#86c653', biscuit: '#fff0c4', carcass: '#b9b2a6', feast: '#b9b2a6', mantis: '#b9b2a6', meat: '#b9b2a6', wasp: '#b9b2a6', dragon: '#b9b2a6', frog: '#b9b2a6', xeno: '#b9b2a6', alien: '#b9b2a6', cheese: '#ffe27a' }[f.kind] || FOODS[f.kind].dot);
    if (this.fogOn) g.drawImage(this.fogC, 0, 0, WORLD.w, WORLD.h);
    for (const p of G.posts) { g.save(); g.translate(p.x, p.y); g.rotate(Math.PI / 4); g.fillStyle = '#2b170c'; g.fillRect(-48, -48, 96, 96); g.fillStyle = p.owner === null ? '#c9ee7a' : p.owner ? SKIN[p.owner].dot : '#6aa0ff'; g.fillRect(-35, -35, 70, 70); g.restore(); }
    for (const b of G.builds) if ((!b.team || this.shown(b.x, b.y)) && G.spots(PLAYER, b)) { g.fillStyle = b.team ? SKIN[b.team].dot : '#ffe27a'; if (b.kind === 'nest') { oval(g, b.x, b.y, 54, 54, '#fff'); oval(g, b.x, b.y, 40, 40, SKIN[b.team].dot); continue; } const q = b.kind === 'wall' || BUILDS[b.kind]?.trap ? 15 : 26; g.fillRect(b.x - q, b.y - q, q * 2, q * 2); }
    for (const a of G.ants) if (!a.team || (this.shown(a.x, a.y) && !G.unseen(a, 0))) oval(g, a.x, a.y, a.lair || a.tail ? 42 : 19, a.lair || a.tail ? 42 : 19, a.type === 'wasp' ? '#ffc21a' : a.team === WILD ? '#4a3350' : a.team ? G.colonies.length > 2 ? SKIN[a.team].dot : '#ff3b22' : '#fff');
    for (const c of G.colonies) if (c.out) { const q = G.queen(c.id); if (q) { oval(g, q.x, q.y, 70, 70, '#ffd23c'); oval(g, q.x, q.y, 52, 52, SKIN[c.id].dot); g.fillStyle = '#ffd23c'; g.beginPath(); g.moveTo(q.x - 34, q.y + 22); g.lineTo(q.x - 38, q.y - 22); g.lineTo(q.x - 15, q.y); g.lineTo(q.x, q.y - 34); g.lineTo(q.x + 15, q.y); g.lineTo(q.x + 38, q.y - 22); g.lineTo(q.x + 34, q.y + 22); g.fill(); } }
    for (const c of G.colonies) if (!c.out && (!c.id || G.knows(PLAYER, c.x, c.y))) { oval(g, c.x, c.y, 74, 74, '#fff'); oval(g, c.x, c.y, 56, 56, SKIN[c.id].dot); }
    if (G.trouble) { const T = G.trouble; oval(g, T.x, T.y, 62, 62, '#fff'); oval(g, T.x, T.y, 46, 46, '#ff7a1c'); }
    if (alarm && alarm.t > 0) { g.strokeStyle = '#ff2b14'; g.lineWidth = 24; g.beginPath(); g.arc(alarm.x, alarm.y, 60 + (alarm.t % 0.7) * 260, 0, TAU); g.stroke(); }
    const w = this.w / this.cam.z, hh = this.h / this.cam.z; g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(this.cam.x - w / 2, this.cam.y - hh / 2, w, hh);
  }
}
