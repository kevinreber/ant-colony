// Ties the simulation, the drawing and the player's hands together.
import { Game } from './sim.js';
import { RivalAI } from './ai.js';
import { Renderer, antSprite } from './render.js';
import { UNITS, CHAMBERS, AGES, LEVELS, STEP, PLAYER, RIVAL, WORLD } from './config.js';
import { play, unlock, setMuted } from './audio.js';

const $ = id => document.getElementById(id), app = $('app'), cv = $('world'), mini = $('mini');
const view = new Renderer(cv), ui = { selected: new Set(), box: null, hover: null, rally: null };
let game, ais, mode = 'menu', level = 'normal', paused = false, speed = 1, muted = false, alarm = { t: 0 }, groups = {}, endT = 0;
const keys = new Set(), HOT = { z: 'worker', x: 'soldier', c: 'spitter', v: 'major' };
let autoRich = true;
try { const g = localStorage.getItem('ants-graphics'); if (g) { autoRich = false; view.rich = g === 'high'; } } catch { /* storage may be blocked */ }

// ---------- matches ----------
function begin(kind, lv = 'normal') {
  level = lv; mode = kind; paused = false; endT = 0; groups = {}; alarm = { t: 0 }; ui.selected.clear(); $('banner').hidden = true; ui.rally = null; ui.box = null; ui.hover = null;
  const demo = kind === 'menu';
  game = new Game({ seed: demo ? 3 : (Math.random() * 1e9) | 0, gather: [1, demo ? 1 : LEVELS[lv].gather] });
  ais = demo ? [new RivalAI(game, PLAYER, 'hard'), new RivalAI(game, RIVAL, 'hard')] : [new RivalAI(game, RIVAL, lv)];
  if (demo) for (let i = 0; i < 3900; i++) { tick(); game.events.length = 0; }
  app.classList.toggle('menu', demo); view.fogOn = !demo; view.start(game); view.resize();
  const c = game.colonies[PLAYER]; Object.assign(view.cam, { x: c.x + (demo ? 160 : 60), y: c.y - (demo ? 60 : 40), z: innerWidth < 600 ? 0.8 : 1.15 }); view.clampCam();
  rate = { t: 0, was: 0, v: 0 }; $('pause').textContent = 'Pause'; buildNest(); panel();
  if (demo) card(menuCard()); else { $('veil').hidden = true; cv.focus(); }
}
const tick = () => { for (const a of ais) a.step(STEP); game.step(STEP); };

const HOW = touch => `<dl class="how">${(touch ? [
  ['Tap an ant', 'selects it and its neighbours of the same kind'], ['Tap the ground', 'marches your selection there. They fight what they meet'], ['Tap food', 'sends selected workers to it'], ['Tap an enemy', 'attacks it'], ['Drag and pinch', 'move and zoom the view'],
] : [
  ['Drag', 'selects a group. Double-click selects all of one kind in view'], ['Click', 'with ants selected, sends them there to march, attack or gather'], ['Z, X, C, V', 'hatch a worker, soldier, spitter or major. Hold Shift for five'], ['Two fingers', 'on a trackpad move the view, and a pinch zooms. With a mouse, use WASD and the wheel'], ['Space, Esc', 'return to your nest, or deselect'], ['Shift+1 to 9', 'saves a group. The number alone recalls it'],
]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p style="margin-top:12px">Workers forage on their own. With nothing selected, ${touch ? 'long-press' : 'right-click (two fingers on a trackpad)'} the ground to choose where new fighters gather.</p>`;
const isTouch = () => matchMedia('(pointer: coarse)').matches;
const LEVEL_NOTE = { easy: 'A slow, hungry rival', normal: 'An even match', hard: 'Gathers 25% more and attacks early' };
const levels = () => `<div class="levels">${Object.entries(LEVELS).map(([k, l]) => `<button data-play="${k}"><b>${l.name}</b>${LEVEL_NOTE[k]}</button>`).join('')}</div>`;
const menuCard = () => `<h1>Ant Colony</h1><p>Feed your nest, raise an army and bring down the red colony before it does the same to you.</p>${levels()}<h2>How to play</h2>${HOW(isTouch())}`;
function card(html) { $('card').innerHTML = html; $('veil').hidden = false; $('veil').scrollTop = 0; }
function showHelp() { if (mode !== 'play') return; paused = true; card(`<h1>How to play</h1>${HOW(isTouch())}<p>A spider guards the biggest meal, in the middle of the map. Beetles guard large berries: bites barely dent their shells, but acid does. Wasps raid both colonies from time to time and go for workers.</p><h2>Graphics</h2><div class="levels gfx"><button data-rich="1"><b>High</b>Sharper ground, drifting shade</button><button data-rich="0"><b>Fast</b>For slower computers</button></div><button class="go" data-do="resume">Resume</button><button class="go alt" data-do="menu">Quit to menu</button>`); $('pause').textContent = 'Resume'; showGfx(); }
const showGfx = () => { for (const b of document.querySelectorAll('[data-rich]')) b.setAttribute('aria-pressed', String((b.dataset.rich === '1') === view.rich)); };
function finish() {
  mode = 'over'; const won = game.winner === PLAYER, s = game.colonies[PLAYER].stats, m = Math.floor(game.time / 60), sec = String(Math.floor(game.time % 60)).padStart(2, '0');
  play(won ? 'win' : 'lose'); view.fogOn = false;
  card(`<h1>${won ? 'The hill is yours' : 'Your nest has fallen'}</h1><p>${won ? `You destroyed the red colony on ${LEVELS[level].name}.` : 'The red colony broke through. Try more soldiers before their first attack, or a stone gate.'}</p><div class="tally">${[[m + ':' + sec, 'match length'], [Math.round(s.gathered), 'food gathered'], [s.kills, 'enemies killed'], [s.lost, 'ants lost']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div><h2>Play again</h2>${levels()}`);
}
$('card').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; unlock();
  if (b.dataset.rich) { autoRich = false; view.setRich(b.dataset.rich === '1'); try { localStorage.setItem('ants-graphics', view.rich ? 'high' : 'fast'); } catch { /* fine */ } showGfx(); }
  if (b.dataset.play) begin('play', b.dataset.play); if (b.dataset.do === 'resume') setPause(false); if (b.dataset.do === 'menu') begin('menu');
});
function setPause(p) { if (mode !== 'play') return; paused = p; $('pause').textContent = p ? 'Resume' : 'Pause'; if (!p) $('veil').hidden = true; }

// ---------- the nest panel ----------
const ICON = {
  larder: '<ellipse cx="13" cy="26" rx="9" ry="6" fill="#a4cf4f"/><ellipse cx="28" cy="27" rx="9" ry="6" fill="#ffd23c"/><ellipse cx="20" cy="15" rx="9" ry="6.5" fill="#c95fd3"/>',
  nursery: '<g fill="#fff6df"><ellipse cx="11" cy="22" rx="6.5" ry="9" transform="rotate(-14 11 22)"/><ellipse cx="29" cy="22" rx="6.5" ry="9" transform="rotate(14 29 22)"/><ellipse cx="20" cy="19" rx="7" ry="10.5"/></g>',
  den: '<ellipse cx="20" cy="21" rx="12" ry="11" fill="#1c1a22"/><path d="M12 12Q8 2 19 5M28 12Q32 2 21 5" fill="none" stroke="#f1d9a8" stroke-width="4" stroke-linecap="round"/><circle cx="14" cy="20" r="2.6" fill="#fff"/><circle cx="26" cy="20" r="2.6" fill="#fff"/>',
  acid: '<path d="M20 2Q34 19 32 25A12 11 0 0 1 8 25Q6 19 20 2Z" fill="#c9f531"/><ellipse cx="15" cy="23" rx="3" ry="5" fill="#f6ffcf"/>',
  gate: '<path d="M4 33V18a16 15 0 0 1 32 0v15H27V20a7 7 0 0 0-14 0v13Z" fill="#b9aeb4"/><path d="M4 25h9M27 25h9M9 11l6 6M31 11l-6 6M20 3v9" stroke="#6d6470" stroke-width="2"/>',
};
$('lip').innerHTML = (() => { let d = 'M0 26V14', s = 7; for (let x = 0; x < 1200; x += 8) { s = (s * 16807) % 2147483647; d += `L${x + 1} 15L${x + (s % 7)} ${s % 11}L${x + 7} 15`; } return `<path d="${d}L1200 15V26Z" fill="#77a63a"/><path d="M0 17H1200V26H0Z" fill="#4e7a28"/>`; })();
function buildNest() {
  $('hatchery').innerHTML = Object.entries(HOT).map(([k, t]) => `<button data-hatch="${t}"><canvas width="186" height="126"></canvas><b>${UNITS[t].name}</b><small></small></button>`).join('');
  for (const b of $('hatchery').children) { const g = b.firstChild.getContext('2d'); g.translate(93, 63); }
  lookKey = '';
  $('chambers').innerHTML = Object.entries(CHAMBERS).map(([k, c]) => `<button data-dig="${k}"><svg viewBox="0 0 40 36" aria-hidden="true">${ICON[k]}</svg><b>${c.name}</b><span class="pips">${c.cost.map(() => '<i></i>').join('')}</span><small></small></button>`).join('');
}
const put = (el, v) => { if (el.textContent !== v) el.textContent = v; };
let lookKey = '';
// Hatch buttons show ants as they will really look, upgrades included.
function portraits(c) {
  const key = [c.age, c.chambers.den, c.chambers.acid].join(); if (key === lookKey) return; lookKey = key;
  for (const b of $('hatchery').children) { const t = b.dataset.hatch, g = b.firstChild.getContext('2d'), s = t === 'major' ? 215 : 262; g.clearRect(-93, -63, 186, 126); g.drawImage(antSprite(t, PLAYER, 0, c.age, t === 'spitter' ? c.chambers.acid : t === 'worker' ? 1 : c.chambers.den), -s / 2, -s / 2, s, s); }
}
let rate = { t: 0, was: 0, v: 0 }, eggsKey = '';
function panel() {
  const c = game.colonies[PLAYER];
  put($('food'), String(Math.floor(c.food))); put($('pop'), `${game.pop(PLAYER)}/${game.cap(PLAYER)}`);
  if (game.time - rate.t >= 6) { rate.v = (c.stats.gathered - rate.was) / (game.time - rate.t) * 60; rate.t = game.time; rate.was = c.stats.gathered; put($('rate'), `+${Math.round(rate.v)}/min`); }
  for (const b of $('hatchery').children) {
    const u = UNITS[b.dataset.hatch], old = u.needsAge > c.age, locked = old || u.needs && !c.chambers[u.needs]; b.classList.toggle('off', !!locked || c.food < u.cost);
    put(b.lastChild, old ? `Needs ${AGES[u.needsAge].name.toLowerCase()}` : locked ? `Needs ${CHAMBERS[u.needs].name.toLowerCase()}` : `${u.cost} food`); b.title = `${u.name} (${Object.keys(HOT).find(k => HOT[k] === b.dataset.hatch).toUpperCase()}): ${{ worker: 'gathers food and scouts', soldier: 'tough close fighter', spitter: 'fragile, fights from range', major: 'huge, slow and very hard to kill' }[b.dataset.hatch]}`;
  }
  const q = c.queue, key = q.map(e => e.type).join(); put($('egglabel'), q.length ? 'Hatching' : 'No eggs. Hatch an ant above');
  if (key !== eggsKey) { eggsKey = key; $('egglist').innerHTML = q.map(e => `<button class="${e.type}" title="Cancel the last egg" aria-label="${UNITS[e.type].name} egg. Click to cancel the last egg"></button>`).join(''); }
  if (q[0] && $('egglist').firstChild) $('egglist').firstChild.style.setProperty('--p', Math.round(q[0].t * 100) + '%');
  portraits(c);
  const next = AGES[c.age + 1], growing = c.dig?.key === 'age', gb = $('grow');
  put(gb, growing ? `Growing into a ${next.name.toLowerCase()}` : next ? `Grow into a ${next.name.toLowerCase()}: ${next.cost} food` : 'Great hill'); gb.title = next ? next.gains : 'Your colony is fully grown';
  gb.disabled = !next; gb.classList.toggle('now', growing); gb.classList.toggle('can', !!next && !c.dig && !!c.chambers.den && c.food >= next.cost); if (growing) gb.style.setProperty('--p', c.dig.t / c.dig.total * 100 + '%');
  for (const b of $('chambers').children) {
    const k = b.dataset.dig, d = CHAMBERS[k], lv = c.chambers[k], now = c.dig?.key === k, full = lv >= d.cost.length, old = d.age[lv] > c.age;
    b.classList.toggle('dug', lv > 0); b.classList.toggle('now', now); b.classList.toggle('can', !c.dig && !full && !old && c.food >= d.cost[lv]);
    if (now) b.style.setProperty('--p', c.dig.t / c.dig.total * 100 + '%');
    [...b.querySelectorAll('i')].forEach((p, i) => p.classList.toggle('on', i < lv)); put(b.lastChild, now ? 'Digging' : full ? 'Complete' : old ? `Needs ${AGES[d.age[lv]].name.toLowerCase()}` : `${d.cost[lv]} food`); b.title = full ? `${d.name}: fully dug` : `${d.name}: ${d.does[lv]}`;
  }
  // selection
  for (const id of ui.selected) if (!game.byId.has(id)) ui.selected.delete(id);
  const n = {}; for (const id of ui.selected) { const t = game.byId.get(id).type; n[t] = (n[t] || 0) + 1; }
  put($('picked'), Object.entries(n).map(([t, k]) => `${k} ${UNITS[t].name.toLowerCase()}${k > 1 ? 's' : ''}`).join(', '));
  for (const s of ['retreat', 'clear']) $('squad').querySelector(`[data-sel=${s}]`).disabled = !ui.selected.size;
  put($('goal'), goal(c));
}
function goal(c) {
  if (mode !== 'play') return '';
  const f = game.count(PLAYER, 'soldier') + game.count(PLAYER, 'spitter'), w = game.count(PLAYER, 'worker');
  if (w < 10 && game.time < 150 && !c.chambers.den) return `Hatch workers to bring in food (${w} of 10)`;
  if (!c.chambers.den) return c.dig?.key === 'den' ? 'Your soldier den is being dug' : 'Dig a soldier den in the nest below';
  if (c.dig?.key === 'age') return `Growing into a ${AGES[c.age + 1].name.toLowerCase()}`;
  if (f < 6 && game.time < 420) return `Raise fighters before the red ants attack (${f} of 6)`;
  if (c.age < 1) return 'Grow your burrow into a mound to unlock stronger ants';
  if (!game.knows(PLAYER, game.colonies[RIVAL].x, game.colonies[RIVAL].y)) return 'Find the red nest, far across the map';
  return 'Destroy the red nest';
}
let toastT = 0;
function toast(msg, bad) { put($('toast'), msg); $('toast').classList.toggle('bad', !!bad); toastT = 3.2; }
function hatch(type, n = 1) { if (mode !== 'play') return; let no = ''; for (let i = 0; i < n; i++) { no = game.hatch(PLAYER, type); if (no) { if (!i) { toast(no); play('no'); } break; } } if (!no) play('order'); panel(); }
$('hatchery').addEventListener('click', e => { const b = e.target.closest('button'); if (b) hatch(b.dataset.hatch, e.shiftKey ? 5 : 1); });
$('grow').addEventListener('click', () => { if (mode !== 'play') return; const no = game.advance(PLAYER); if (no) { play('no'); toast(no); } else { play('order'); toast(AGES[game.colonies[PLAYER].age + 1].gains); } panel(); });
let bannerT = 0;
function banner(title, text) { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.firstChild.textContent = title; b.lastChild.textContent = text; b.hidden = false; bannerT = 4.2; }
$('egglist').addEventListener('click', () => { if (mode === 'play') { game.cancelHatch(PLAYER); panel(); } });
$('chambers').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || mode !== 'play') return; const k = b.dataset.dig, lv = game.colonies[PLAYER].chambers[k], no = game.dig(PLAYER, k); if (no) { play('no'); toast(no === 'Fully dug' ? no : `${no}. ${CHAMBERS[k].name}: ${CHAMBERS[k].does[lv].toLowerCase()}`); } else { play('order'); toast(`Digging. ${CHAMBERS[k].does[lv]}`); } panel(); });

// ---------- selecting and ordering ----------
const mine = f => game.ants.filter(a => a.team === PLAYER && f(a));
const select = (list, add) => { if (!add) ui.selected.clear(); for (const a of list) ui.selected.add(a.id); panel(); };
function squad(what) {
  if (mode !== 'play') return;
  if (what === 'fighters') { const l = mine(a => a.type !== 'worker'); select(l); toast(l.length ? `${isTouch() ? 'Tap' : 'Click'} where they should go` : 'No fighters yet'); }
  if (what === 'workers') select(mine(a => a.type === 'worker'));
  if (what === 'clear') select([]);
  if (what === 'retreat' && ui.selected.size) { game.command(PLAYER, [...ui.selected], { retreat: true }); play('order'); }
}
$('squad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) squad(b.dataset.sel); });
function at(p, pad = 6) {
  let best = null, bd = 1e9; pad /= view.cam.z;
  for (const a of game.ants) { if (a.team && !game.canSee(PLAYER, a.x, a.y)) continue; const d = Math.hypot(a.x - p.x, a.y - p.y) - a.r - pad; if (d < 0 && d < bd) { bd = d; best = a; } }
  if (best) return best;
  for (const c of game.colonies) if (Math.hypot(c.x - p.x, c.y - p.y) < 62 && (!c.id || game.knows(PLAYER, c.x, c.y))) return c;
  for (const f of game.foods) if (Math.hypot(f.x - p.x, f.y - p.y) < f.r + 10 && game.knows(PLAYER, f.x, f.y)) return f;
  return null;
}
function order(p) {
  if (mode !== 'play') return; const ids = [...ui.selected], t = at(p);
  if (!ids.length) { ui.rally = game.free(p.x, p.y, 10); game.colonies[PLAYER].rally = ui.rally; view.ping(p.x, p.y); toast('New fighters will gather here'); return; }
  play('order');
  if (t && t.isNest && t.id === RIVAL) { game.command(PLAYER, ids, { nest: RIVAL }); view.ping(t.x, t.y, true); }
  else if (t && !t.isNest && !t.isFood && t.team !== PLAYER) { game.command(PLAYER, ids, { targetId: t.id }); view.ping(t.x, t.y, true); }
  else { game.command(PLAYER, ids, { x: p.x, y: p.y, foodId: t?.isFood ? t.id : null }); view.ping(p.x, p.y); }
}

// ---------- mouse and touch ----------
const spot = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
const fingers = new Map(); let press = null, pinch = null, mouse = null, lastClick = { t: 0 };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  unlock(); const s = spot(e); try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } if (mode !== 'play') return; app.classList.toggle('touch', e.pointerType !== 'mouse');
  if (e.pointerType === 'mouse') {
    if (e.button === 2 || e.ctrlKey) order(view.toWorld(s.x, s.y)); else if (e.button === 1) { e.preventDefault(); press = { pan: true, x: s.x, y: s.y }; } else { press = { box: true, x: s.x, y: s.y }; ui.box = null; }
    return;
  }
  fingers.set(e.pointerId, s);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: view.cam.z }; press = null; }
  else if (fingers.size === 1) press = { touch: true, x: s.x, y: s.y, x0: s.x, y0: s.y, t: performance.now() };
});
cv.addEventListener('pointermove', e => {
  const s = spot(e); if (e.pointerType === 'mouse') { mouse = s; if (mode === 'play') ui.hover = at(view.toWorld(s.x, s.y)); cv.style.cursor = ui.hover && ui.selected.size && (ui.hover.isFood || ui.hover.team || ui.hover.id === RIVAL && ui.hover.isNest) ? 'pointer' : 'default'; }
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, s);
  if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; zoom((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); return; }
  if (!press) return;
  if (press.box) { if (ui.box || Math.hypot(s.x - press.x, s.y - press.y) > 5) ui.box = { x0: press.x, y0: press.y, x1: s.x, y1: s.y }; return; }
  if (press.touch && !press.moved && Math.hypot(s.x - press.x0, s.y - press.y0) < 9) return;
  press.moved = true; view.cam.x -= (s.x - press.x) / view.cam.z; view.cam.y -= (s.y - press.y) / view.cam.z; press.x = s.x; press.y = s.y; view.clampCam();
});
const lift = e => {
  fingers.delete(e.pointerId); if (pinch) { if (!fingers.size) pinch = null; press = null; return; }
  const p = press; press = null; if (!p || mode !== 'play' || e.type === 'pointercancel') { ui.box = null; return; }
  if (p.box) {
    if (ui.box) {
      const a = view.toWorld(Math.min(ui.box.x0, ui.box.x1), Math.min(ui.box.y0, ui.box.y1)), b = view.toWorld(Math.max(ui.box.x0, ui.box.x1), Math.max(ui.box.y0, ui.box.y1)); ui.box = null;
      const all = mine(u => u.x > a.x && u.x < b.x && u.y > a.y && u.y < b.y), fight = all.filter(u => u.type !== 'worker'); select(fight.length ? fight : all, e.shiftKey); return; // a mixed box means "my army", as in most strategy games
    }
    const w = view.toWorld(p.x, p.y), hit = at(w, 8), u = hit && hit.team === PLAYER && !hit.isNest && !hit.isFood ? hit : null, dbl = performance.now() - lastClick.t < 320 && Math.hypot(p.x - lastClick.x, p.y - lastClick.y) < 14; lastClick = { t: performance.now(), x: p.x, y: p.y };
    if (u && dbl) { const a = view.toWorld(0, 0), b = view.toWorld(view.w, view.h); select(mine(m => m.type === u.type && m.x > a.x && m.x < b.x && m.y > a.y && m.y < b.y)); } else if (!u && ui.selected.size && !e.shiftKey) order(w); // a plain click sends them, so a trackpad needs no right-click
    else select(u ? [u] : [], e.shiftKey);
    return;
  }
  if (p.touch && !p.moved) {
    const w = view.toWorld(p.x0, p.y0), hit = at(w, 14), u = hit && hit.team === PLAYER && !hit.isNest && !hit.isFood ? hit : null;
    if (performance.now() - p.t > 450) { const keep = [...ui.selected]; ui.selected.clear(); order(w); for (const i of keep) ui.selected.add(i); }
    else if (u) select(mine(m => m.type === u.type && Math.hypot(m.x - u.x, m.y - u.y) < 130)); else if (ui.selected.size) order(w);
  }
};
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('pointerleave', () => { mouse = null; });
function zoom(x, y, z) { const a = view.toWorld(x, y); view.cam.z = z; view.clampCam(); const b = view.toWorld(x, y); view.cam.x += a.x - b.x; view.cam.y += a.y - b.y; view.clampCam(); }
// Two fingers on a trackpad move the view and a pinch zooms. A mouse wheel zooms.
// Browsers don't say which device it is: trackpads scroll sideways or in small steps, and wheels in big vertical ones.
let padUntil = 0;
cv.addEventListener('wheel', e => {
  e.preventDefault(); if (mode !== 'play') return; const s = spot(e);
  if (e.ctrlKey) { zoom(s.x, s.y, view.cam.z * Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * 0.012)); return; }
  if (e.deltaMode === 0 && (e.deltaX || Math.abs(e.deltaY) < 50)) padUntil = e.timeStamp + 700;
  if (e.timeStamp < padUntil) { view.cam.x += e.deltaX / view.cam.z; view.cam.y += e.deltaY / view.cam.z; view.clampCam(); return; }
  zoom(s.x, s.y, view.cam.z * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016));
}, { passive: false });
const look = e => { const b = mini.getBoundingClientRect(); view.cam.x = (e.clientX - b.left) / b.width * WORLD.w; view.cam.y = (e.clientY - b.top) / b.height * WORLD.h; view.clampCam(); };
mini.addEventListener('contextmenu', e => e.preventDefault());
mini.addEventListener('pointerdown', e => { if (e.button === 2) { const b = mini.getBoundingClientRect(); order({ x: (e.clientX - b.left) / b.width * WORLD.w, y: (e.clientY - b.top) / b.height * WORLD.h }); return; } mini.setPointerCapture(e.pointerId); look(e); });
mini.addEventListener('pointermove', e => { if (e.buttons & 1) look(e); });

// ---------- keyboard ----------
const MOVE = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0], arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0] };
addEventListener('keydown', e => {
  if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k === ' ' && document.activeElement?.tagName === 'BUTTON' && document.activeElement.matches(':focus-visible')) return;
  if (MOVE[k]) { keys.add(k); e.preventDefault(); return; }
  if (e.repeat) return;
  if (HOT[k]) hatch(HOT[k], e.shiftKey ? 5 : 1);
  else if (k === '=' || k === '+') zoom(view.w / 2, view.h / 2, view.cam.z * 1.2); else if (k === '-') zoom(view.w / 2, view.h / 2, view.cam.z / 1.2);
  else if (k === 'f') squad('fighters'); else if (k === 'g') squad('workers'); else if (k === 'r') squad('retreat');
  else if (k === 'escape') { if (!$('veil').hidden) setPause(false); else squad('clear'); } else if (k === 'p') setPause(!paused); else if (k === 'm') $('mute').click(); else if (k === 'h') showHelp();
  else if (k === ' ') { e.preventDefault(); const c = game.colonies[PLAYER]; view.cam.x = c.x; view.cam.y = c.y; view.clampCam(); }
  else if (/^Digit[1-9]$/.test(e.code)) { const n = e.code[5]; if (e.shiftKey) { groups[n] = [...ui.selected]; toast(`Saved group ${n}`); } else if (groups[n]) select(groups[n].map(i => game.byId.get(i)).filter(Boolean)); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
$('pause').addEventListener('click', () => setPause(!paused)); $('help').addEventListener('click', showHelp);
$('speed').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; $('speed').textContent = speed + 'x'; });
$('mute').addEventListener('click', () => { muted = !muted; setMuted(muted); $('mute').textContent = muted ? 'Sound off' : 'Sound on'; });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setPause(true); });
new ResizeObserver(() => view.resize()).observe($('stage'));

// ---------- what happened this tick ----------
function hear() {
  for (const e of game.events) {
    view.event(e); if (mode !== 'play') continue;
    if (e.kind === 'alarm' && e.team === PLAYER) { alarm = { x: e.x, y: e.y, t: 4 }; toast(e.nest ? 'Your nest is under attack' : 'Your ants are under attack', true); play('alarm'); }
    else if (e.kind === 'wasps' && !e.team) { alarm = { x: e.x, y: e.y, t: 5 }; toast('Wasps are coming for your workers. Spitters hit them hardest', true); play('buzz'); }
    else if (e.kind === 'hatch' && !e.team) play('hatch');
    else if (e.kind === 'dug' && !e.team) { 
      play('dug'); const lv = game.colonies[PLAYER].chambers[e.key], what = CHAMBERS[e.key].does[lv - 1]; toast(`${CHAMBERS[e.key].name} level ${lv}. ${what}`); view.say(e.x, e.y, what);
      const b = $('chambers').querySelector(`[data-dig=${e.key}]`); b.classList.remove('lit'); void b.offsetWidth; b.classList.add('lit');
    } else if (e.kind === 'age' && !e.team) { play('win'); $('toast').textContent = ''; banner(`Your colony is now a ${AGES[e.age].name.toLowerCase()}`, AGES[e.age].gains); }
    else if (e.kind === 'age') { play('alarm'); toast(`The red colony has grown into a ${AGES[e.age].name.toLowerCase()}`, true); }
    else if (e.kind === 'wildDead' && e.by === PLAYER) toast(e.type === 'spider' ? 'The spider is dead. Its biscuit is yours' : 'The beetle is dead. Its berry and meat are yours');
    else if ((e.kind === 'bite' || e.kind === 'splash') && view.shown(e.x, e.y)) play(e.kind);
  }
  game.events.length = 0;
}

// ---------- the loop ----------
let then = performance.now(), bank = 0, slow = 0, lag = 0;
// Falls back to Fast by itself on a machine that can't keep up, unless the player chose.
function watchSpeed(dt) {
  if (!autoRich || !view.rich || mode !== 'play' || paused) return;
  lag = Math.max(0, lag + (dt > 0.034 ? dt : -dt * 2)); if (lag > 4) { autoRich = false; view.setRich(false); toast('Switched to Fast graphics to keep the game smooth. You can change it in Help'); }
}
function frame(now) {
  const dt = Math.min(0.1, (now - then) / 1000); then = now;
  if (!paused) { bank += dt * (mode === 'play' ? speed : 1); let n = 0; while (bank >= STEP && n++ < 8) { tick(); hear(); bank -= STEP; } if (n >= 8) bank = 0; }
  let mx = 0, my = 0; for (const k of keys) { mx += MOVE[k][0]; my += MOVE[k][1]; }
  if (mouse && mode === 'play' && !press && document.fullscreenElement) { if (mouse.x < 8) mx--; if (mouse.x > view.w - 8) mx++; if (mouse.y < 8) my--; if (mouse.y > view.h - 8) my++; }
  if (mx || my) { view.cam.x += mx * 720 * dt / view.cam.z; view.cam.y += my * 720 * dt / view.cam.z; view.clampCam(); }
  if (mode === 'menu') {
    // Behind the menu, drift along with whichever army is out.
    const a = game.byId.get(ais[0].wave[0]) || game.byId.get(ais[1].wave[0]) || game.colonies[PLAYER], k = Math.min(1, dt * 0.8);
    view.cam.x += (a.x + (view.w > 900 ? view.w * 0.36 / view.cam.z : 0) - view.cam.x) * k; view.cam.y += (a.y - view.cam.y) * k; view.clampCam();
    if (game.winner !== null && (endT += dt) > 5) begin('menu');
  }
  if (mode === 'play' && game.winner !== null) { if (!endT) { const c = game.colonies[1 - game.winner]; view.cam.x = c.x; view.cam.y = c.y; view.clampCam(); } if ((endT += dt) > 2.4) finish(); }
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').hidden = true;
  watchSpeed(dt);
  alarm.t -= dt; if (toastT > 0 && (toastT -= dt) <= 0) put($('toast'), '');
  view.draw(paused ? 1 : Math.min(1, bank / STEP), dt, ui);
  if (mode !== 'menu' && (slow -= dt) <= 0) { slow = 0.1; panel(); view.minimap(mini, alarm); }
  requestAnimationFrame(frame);
}
begin('menu'); requestAnimationFrame(frame);
// Lets tests and the browser console look inside.
globalThis.ants = { get game() { return game; }, view, ui };
