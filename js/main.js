// Ties the simulation, the drawing and the player's hands together.
import { Game, hand } from './sim.js';
import { RivalAI } from './ai.js';
import { Renderer, antSprite, allySprite, antPortrait, bugPortrait, mapPicture, mapPreview, teamDot, TEAMS, LOOKS } from './render.js';
import { GARDENS, TRAITS, REWARDS, RULES, TAMED, mastered, earned, wonAt, foeTraits, fresh, offer, starsFor } from './campaign.js';
import { challenge, setup, open, dayOf, dateOf, streak, better, asked, message, tryWord, TWISTS } from './daily.js';
import { postcard } from './postcard.js';
import { listen, started, playing, ended } from './count.js';
import { harmName } from './danger.js';
import { Coach } from './coach.js';
import { brass } from './logo.js';
import { SCENES, LASTS, stage, feed } from './title.js';
import { MAPS, MAP_NAMES, MAP_ABOUT, terrain } from './maps.js';
import { UNITS, FOODS, CHAMBERS, AGES, LEVELS, POWERS, KINDS, BUILDS, BUILD, RESEARCH, MOVES, STEP, PLAYER, WILD, WORLD, EXILE } from './config.js';
import { play, unlock, setMuted, context } from './audio.js';
import { Music } from './music.js';
import { Nature, soundOf, carries } from './nature.js';
import { EVERY, turning, graph } from './recap.js';

const $ = id => document.getElementById(id), app = $('app'), cv = $('world'), mini = $('mini');
const view = new Renderer(cv), ui = { selected: new Set(), box: null, hover: null };
let game, ais, mode = 'menu', match = { level: 'normal', foe: 'red' }, paused = false, speed = 1, muted = false, alarm = { t: 0 }, groups = {}, endT = 0, scene = 0;
const coach = new Coach($('coach'));
const keys = new Set(), HOT = { z: 'worker', x: 'soldier', c: 'spitter', v: 'major' }, CAST = { t: 'frenzy', y: 'alarm', u: 'brood', i: 'rain' };
// rivals: how many colonies to face in a single battle. foes: what kind each of them is. slot: the one being dressed.
let own = 'black', foes = ['red', 'fire', 'termite'], rivals = 1, slot = 0, field = 'meadow', size = 'large', zapAt = 0, dustAt = 0, singeAt = 0, gnomes = false;
// What to call a rival: by its kind when there is one, by its color when there are more.
const crowd = () => game.colonies.length > 2, tag = id => (crowd() ? TEAMS[wear()[id]].name.toLowerCase() : KINDS[game.colonies[id].kind].adj), SAVE = 'ants-match-4', DAILY = 'ants-daily-4';
let autoRich = true;
// A phone: a finger for a pointer, and a short side too small for the desktop layout. Tablets keep the full one.
const small = matchMedia('(pointer: coarse) and (max-width: 540px), (pointer: coarse) and (max-height: 540px)'); let phone = small.matches, sheet = '';
if (phone) size = 'small';
view.bars = false; try { view.bars = localStorage.getItem('ants-bars') === 'all'; } catch { /* storage may be blocked */ }
try { const g = localStorage.getItem('ants-graphics'); if (g) { autoRich = false; view.rich = g === 'high'; } } catch { /* storage may be blocked */ }

// ---------- matches ----------
// what: { level, foe } for a single battle, { garden } for a step of the campaign, or { daily } for the challenge with that number.
function begin(kind, what = { level: 'normal', foe: 'red' }, saved = null) {
  mode = kind; match = what; paused = false; endT = zapAt = dustAt = singeAt = 0; gnomes = false; groups = saved?.groups || {}; alarm = { t: 0 }; ui.selected.clear(); $('banner').hidden = true; ui.box = null; ui.hover = null; ui.aim = false; ui.plan = null;
  coach.stop(); hideTip(); toast('');
  const demo = kind === 'menu', G = GARDENS[what.garden], C = challenge(what.daily || 1), D = !!what.daily; if (G) { match.level = G.level; match.foe = G.foe; }
  if (D) { match = { daily: C.n, today: saved ? what.today : C.n === dayOf(), level: C.level, own: C.own, foe: C.foe, par: C.par }; if (!saved) { (log[C.n] ||= { tries: 0 }).tries++; store.set('ants-daily', log); } }
  const lv = LEVELS[match.level];
  game = demo ? stage(scene) : saved ? Game.load(saved.game) : D ? open(new Game(setup(C)), C) : new Game({ seed: (Math.random() * 1e9) | 0, gather: [1, lv.gather, lv.gather, lv.gather], kinds: [match.own || 'black', ...(match.foes || [match.foe])], map: G ? G.map : what.map || 'meadow', size: G ? 'small' : what.size || 'small', traits: G ? campaign.traits : {}, rules: match.rules || [], foeTraits: foeTraits(match.rules || []) });
  game.prizes = D ? [] : earned(campaign, 'bug'); // the daily challenge is the same for everyone
  ais = demo ? [] : game.colonies.slice(1).map(c => new RivalAI(game, c.id, match.level));
  if (saved) [saved.ai].flat().forEach((a, i) => Object.assign(ais[i], a));
  app.classList.toggle('square', WORLD.four); mini.width = WORLD.four ? 260 : 300; mini.height = WORLD.four ? 260 : 200; $('foebar').innerHTML = '<i></i>'.repeat(game.colonies.length - 1);
  app.classList.toggle('menu', demo); [view.head, view.foot] = phone && !demo ? [50, 130] : [0, 0]; view.fogOn = !demo; view.film = demo; view.colours = demo ? null : wear(); view.start(game); view.resize();
  const c = game.colonies[PLAYER]; if (demo) film(); else { Object.assign(view.cam, { x: c.x + 60, y: c.y - 40, z: phone ? 0.75 : innerWidth < 600 ? 0.8 : 1.15 }); view.clampCam(); }
  rate = { t: game.time, was: c.stats.gathered, leaf: c.stats.leaves, v: 0 }; put($('rate'), ''); put($('leafrate'), ''); if (!demo) keep(); showPause(); buildNest(); panel();
  if (!demo) started(match, game.time, saved);
  if (demo) home(); else { $('veil').hidden = true; cv.focus(); if (!saved) { if (G) banner(G.name, G.about); if (D) banner(`Daily challenge #${C.n}`, `${TWISTS[C.twist].name}: ${low(TWISTS[C.twist].does)}`); if (what.garden === 0) coach.start(); else if (!store.get('ants-leaves')) { store.set('ants-leaves', 1); setTimeout(() => { if (mode === 'play') toast('New here: leaves. Workers cut them from leafy plants to pay for building, research and bigger chambers'); }, 4500); } } }
}
const tick = () => { for (const a of ais) a.step(STEP); if (mode === 'menu') feed(game); game.step(STEP); };
// ---------- the battles behind the title ----------
const still = matchMedia('(prefers-reduced-motion:reduce)');
// Points the view so the fight fills the part of the window the menu leaves free, creeping closer as the scene goes on.
function film() {
  const s = game.stage, side = innerWidth > 760 || innerWidth > innerHeight * 1.3, c = view.cam; c.z = (side ? Math.max(1.05, Math.min(2.2, innerWidth / 1150)) : 0.8) * (still.matches ? 1.04 : 1 + 0.08 * Math.min(1, endT / LASTS));
  c.x = s.x - (side ? view.w * 0.2 / c.z : 0); c.y = s.y + (side ? 0 : view.h * 0.24 / c.z); view.clampCam();
}
// Dips to dark, changes the map and comes back. Waits while the player is busy on another menu page.
function reel(dt) {
  const title = $('card').classList.contains('title'); if (title || endT < LASTS - 1) endT += dt;
  app.classList.toggle('cut', title && endT > LASTS - 0.45);
  if (title && endT > LASTS) { scene = (scene + 1) % SCENES.length; endT = 0; game = stage(scene); view.start(game); caption(); bank = 0; then = performance.now(); }
  film();
}
function caption() { const b = $('where'); if (b) b.textContent = MAP_NAMES[SCENES[scene].map]; }
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ---------- what the browser remembers ----------
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage may be blocked or full */ } }, drop(k) { try { localStorage.removeItem(k); } catch { /* fine */ } } };
// Team colours: off for natural ants, or one colour for each side.
if (['small', 'large'].includes(store.get('ants-size'))) size = store.get('ants-size');
if ([1, 2, 3].includes(store.get('ants-rivals'))) rivals = store.get('ants-rivals');
const tint = { on: false, mine: 'blue', theirs: 'orange', ...store.get('ants-colours') };
if (!TEAMS[tint.mine] || !TEAMS[tint.theirs] || tint.mine === tint.theirs) Object.assign(tint, { mine: 'blue', theirs: 'orange' });
let campaign = { ...fresh(), ...store.get('ants-campaign') };
// What the campaign has unlocked: the look being worn, and the harder rules switched on for single battles.
const dress = () => (earned(campaign, 'look').includes(tint.look) ? tint.look : null), strict = new Set(store.get('ants-strict') || []);
const rules = () => earned(campaign, 'rule').filter(k => strict.has(k)), beaten = store.get('ants-beaten') || {}; // beaten: the hardest level won under each rule
// Daily results by number: { tries, best, day }. day: won on the day itself, which is what a streak counts.
const log = store.get('ants-daily') || {}, low = s => s[0].toLowerCase() + s.slice(1);
// The match is saved as you play, so a reload or an update never loses it.
function keep() { if (mode === 'play' && game.winner === null) store.set(match.daily ? DAILY : SAVE, { match, game: game.save(), ai: ais.map(a => a.save()), coach: coach.step, groups }); }
function kept(slot = SAVE) { const s = store.get(slot); return s && s.match && LEVELS[s.match.level] && s.game.ants.length && MAPS[s.game.map] && (!GARDENS[s.match.garden] || GARDENS[s.match.garden].map === s.game.map) ? s : null; }

// ---------- menus ----------
const isTouch = () => matchMedia('(pointer: coarse)').matches;
const STAR = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l3.2 6.9 7.3.9-5.4 5.1 1.4 7.4L12 18.1l-6.5 3.7 1.4-7.4L1.5 9.3l7.3-.9Z" fill="${on ? '#ffd23c' : '#7a5a3c'}"/></svg>`;
const HOW = touch => `<dl class="how">${(touch ? [
  ...(phone ? [['Fighters, Workers', 'select everyone at once. Tap the button again to jump to them'], ['Ant buttons', 'on the left pick only your soldiers, spitters, majors or bugs'], ['Nest', 'opens hatching, chambers, research and bugs'], ['Powers', 'opens the queen\'s powers']] : []), ['Tap an ant', 'selects it and its neighbours of the same kind. Tap twice for all of that kind in view'], ['Hold, then drag', 'draws a box around the ants you want'], ['Tap the ground', 'marches your selection there. They fight what they meet'], ['Tap food', 'sends selected workers to it'], ['Tap an enemy', 'attacks it'], ['Action buttons', 'appear when ants are selected. Workers build, repair and can fight. Fighters patrol, hold ground and use their own special move'], ['Drag and pinch', 'move and zoom the view'], ['Hold and let go', 'on the ground to choose where new fighters gather, or on food for new workers'], ['Hold a button', 'to read what it does'],
] : [
  ['F, then click', 'sends your whole army somewhere, or at an enemy'], ['Drag', 'selects a group. Double-click selects all of one kind in view'], ['Click away', 'from a fight and your fighters break off and go. Click among enemies and they fight their way in'], ['Window edges', 'move the view when you push the pointer against them. Change the speed in the pause menu'], ['Two fingers', 'on a trackpad also move the view, and a pinch zooms. With a mouse, use W, A, S, D and the wheel'], ['F or G twice', 'jumps to your army or your workers'], ['Z, X, C, V', 'hatch a worker, soldier, spitter or major. Hold Shift for five'], ['T, Y, U, I', 'use the queen\'s powers'], ['Action buttons', 'appear when ants are selected. Workers build, repair and can fight. Fighters patrol, hold ground and use their own special move'], ['R, Space, Esc', 'retreat, go back to your nest, or deselect'], ['Shift+1 to 9', 'saves the selected ants as a group. Press the number to select them again, and twice to jump to them'], ['Right-click', 'the ground, with nothing selected, to choose where new fighters gather, or food for new workers. The rally buttons do the same'],
]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><h2>Worth knowing</h2><p>Workers find food by themselves. They also cut leaves, which pay for building, research and bigger chambers. ${phone ? 'The leaf button in your nest' : 'The button beside All workers'} asks for more of one or the other. Leafy plants grow back, and the richest stand in the middle. Spiders and beetles guard the best of it. Bites barely dent a beetle, but acid does. Each chamber stands beside your nest, and losing one costs you a level of it. The Bugs tab opens once you are a mound. Hold the ground by an aphid farm for steady food. At night everyone sees less, except near a firefly. When a home nest falls, its queen breaks out, once. Kill her to win, before she digs a new nest. Dig in to hide ants under the ground or set an ambush. Workers can also set booby traps: thorns, sticky sap, a twig that flings enemies away, a basket that catches fish, and a puffball that poisons them. Nobody sees the other side's traps until they are very close, but a firefly spots them early. Spiders climb over anything and leap at their prey, so keep moving. Antlions hide under sand pits and drag in fighters who cross. A centipede crosses the bigger maps every few minutes, and it is a feast if you can kill it. Every few minutes something strikes the middle of the map: a magnifying glass, footsteps, snowballs or lava bursts, depending on where you play. Now and then a treat lands in the middle, worth more than plain food, so send workers before your rival does. Food and leaves float down the streams and catch on the stony crossings. Flytraps, and fish under holes in the ice, snatch ants that march too close. Workers go around them, and each rests after a meal. Fighters can destroy a flytrap for good. When a bird circles, spread out, dig in, or hide beside a rock or pot. Neither home nest is ever hit by falling trouble, and ants that are dug in are safe. Wasps hit both colonies at once and go for workers. Ants on a hill see further and hit 20% harder than anyone below. Streams slow ants down and carry them along, except at the stony crossings, and rain makes both worse.</p>`;
const LEVEL_NOTE = { easy: 'A slow, hungry rival', normal: 'An even match', hard: 'Gathers 25% more and attacks early' };
const levels = () => `<div class="levels">${Object.entries(LEVELS).filter(([, l]) => l.menu).map(([k, l]) => `<button data-play="${k}"><b>${l.name}</b>${LEVEL_NOTE[k]}</button>`).join('')}</div>`;
const KIND_NAMES = { black: 'Black ants', red: 'Red ants', fire: 'Fire ants', termite: 'Termites' };
const kinds = (key, now) => `<div class="foes">${Object.entries(KIND_NAMES).map(([k, name]) => `<button data-${key}="${k}" aria-pressed="${k === now}"><canvas width="156" height="120"></canvas><span><b>${name}</b>${KINDS[k].note}</span></button>`).join('')}</div>`;
const sides = () => `<div class="sides"><div><h2>You</h2>${kinds('own', own)}</div><div><h2>${rivals > 1 ? 'Your rivals' : 'Your rival'}</h2>${rivals > 1 ? `<div class="slots" role="group" aria-label="Which rival">${foes.slice(0, rivals).map((k, i) => `<button data-slot="${i}" aria-pressed="${i === slot}" style="--c:${TEAMS[wear()[i + 1]].dot}">${KIND_NAMES[k]}</button>`).join('')}</div>` : ''}${kinds('foe', foes[slot])}</div></div>`;
// Two colonies of the same kind always wear team colours, or nobody could tell them apart. So does everyone when there are more than two.
const camps = () => (mode === 'play' ? game.colonies.map(c => c.kind) : [own, ...foes.slice(0, rivals)]);
// A look counts as its own colour, so it only clashes with the one kind that resembles it.
const alike = k => k.length > 2 || (dress() ? LOOKS[dress()].like.kind === k[1] : k[0] === k[1]), twins = () => alike(camps()), teamed = () => tint.on || twins();
// One colour for each side, or null for natural ants. Your look replaces your colour, and rivals keep off the team colour that is close to it.
const wear = (k = camps()) => {
  const L = dress(), near = L && LOOKS[L].like.team; if (!tint.on && !alike(k)) return L ? [L, null] : null;
  const me = L || tint.mine, them = tint.theirs === near ? tint.mine : tint.theirs; return [me, them, ...['pink', 'green', 'red', 'purple', 'orange', 'blue'].filter(q => q !== me && q !== them && q !== near)].slice(0, k.length);
};
const fields = () => `<div class="fields">${Object.entries(MAP_NAMES).map(([k, name]) => `<button data-field="${k}" aria-pressed="${k === field}"><canvas width="288" height="288"></canvas>${name}</button>`).join('')}<button data-lucky><svg aria-hidden="true" viewBox="0 0 44 44"><rect x="8" y="8" width="28" height="28" rx="6" fill="#d9a441"/><g fill="#2b170c"><circle cx="15" cy="15" r="3"/><circle cx="29" cy="15" r="3"/><circle cx="22" cy="22" r="3"/><circle cx="15" cy="29" r="3"/><circle cx="29" cy="29" r="3"/></g></svg>Surprise me</button></div>`;
const counts = () => `<div class="levels gfx counts" role="group" aria-label="How many rivals">${[['1 rival', 'One on one'], ['2 rivals', 'All against all'], ['3 rivals', 'A nest in every corner']].map(([name, note], i) => `<button data-rivals="${i + 1}" aria-pressed="${i + 1 === rivals}"><b>${name}</b>${note}</button>`).join('')}</div>`;
const sizes = () => rivals > 1 ? '<p class="onesize">With more than one rival the map is a large square.</p>' : `<div class="levels gfx sizes" role="group" aria-label="Map size">${[['small', 'Small', 'Shorter marches, quicker fights'], ['large', 'Large', 'Twice the ground, with more on it']].map(([k, name, note]) => `<button data-size="${k}" aria-pressed="${k === size}"><b>${name}</b>${note}</button>`).join('')}</div>`;
// The chosen map in full, with what to expect there.
const RISKS = { glass: 'Magnifying glass', steps: 'Footsteps', snow: 'Snowballs', burst: 'Lava bursts', bird: 'Birds', spray: 'Bug spray', mower: 'Lawn mower', ufo: 'Flying saucer', meteor: 'Meteors' };
function risks(k) { const M = MAPS[k], hot = M.weather === 'lava'; return [M.gas && 'Poison gas', M.dragon && 'Fire dragonflies', M.leapers && 'Lava centipedes', ...(M.trouble || []).map(k => RISKS[k]), M.robot && 'Robots', M.gnome && (hot ? 'Lava gnomes' : M.ice ? 'Ice gnomes' : 'Garden gnomes'), M.fairy && (hot ? 'Lava fairies' : M.ice ? 'Ice fairies' : 'Fairies'), M.fence && 'Sparking poles', (M.fish || (M.snap && M.ice)) && 'Fish', M.frog && 'Frogs', M.snap && !M.ice && 'Flytraps', M.pit && 'Antlions', M.centipede && 'Centipede', M.moon ? 'Aliens' : M.mantis ? 'Mantis' : M.spider && (hot ? 'Fire spider' : 'Spider'), M.wasps && 'Wasps', M.showers && { snow: 'Snow', lava: 'Eruptions' }[M.weather || ''] || (M.showers && 'Rain')].filter(Boolean); }
const mapWords = () => { const L = risks(field); return `<h3>${MAP_NAMES[field]}</h3><p>${MAP_ABOUT[field]}</p><p class="risks">${L.length ? `<b>Watch for</b>${L.map(r => `<span>${r}</span>`).join('')}` : '<span>No dangers</span>'}</p>${MAPS[field].calm ? '' : '<p>Creatures and hazards settle somewhere new each match, never beside a home nest.</p>'}${rivals === 2 ? '<p>One corner is empty. Its food goes to whoever gets there first.</p>' : ''}`; };
const previews = {};
function showMap() {
  const c = $('mapview'); if (!c) return; $('mapabout').innerHTML = mapWords();
  const p = previews[size + field + rivals] ||= new Game({ map: field, size, seed: 7, kinds: ['black', 'red', 'fire', 'termite'].slice(0, rivals + 1) }), dye = wear(); p.fit(); c.height = WORLD.four ? 600 : 400; c.style.aspectRatio = WORLD.four ? 1 : '';
  mapPreview(c, p, camps().map((k, i) => teamDot(k, dye?.[i]))); game?.fit(); // the match behind the menu may be another size
}
const swatches = (who, label) => `<div class="swatches" role="group" aria-label="${label}"><span>${label}</span>${Object.entries(TEAMS).map(([k, t]) => `<button data-${who}="${k}" aria-label="${t.name}" aria-pressed="${who === 'mine' ? !dress() && tint.mine === k : (wear()?.[1] || tint.theirs) === k}"${who === 'theirs' && dress() && LOOKS[dress()].like.team === k ? ' disabled title="Too close to your look"' : ''} style="--c:${t.dot}"></button>`).join('')}</div>`;
const colours = () => `<div class="colours"><h2>Ant colors</h2><div class="levels gfx"><button data-tint="0" aria-pressed="${!teamed()}"${twins() ? ' disabled' : ''}><b>Natural</b>${twins() ? camps().length > 2 ? 'Only with a single rival' : 'Both sides would look alike' : 'Each kind keeps its own look'}</button><button data-tint="1" aria-pressed="${teamed()}"><b>Team colors</b>One bold color for each side</button></div>${teamed() ? swatches('mine', 'You') + swatches('theirs', camps().length > 2 ? 'Rival 1' : 'Rival') : ''}${wardrobe()}</div>`;
// Everything the campaign can earn. Locked ones say which campaign garden wins them.
const LOCK = '<svg class="lock" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="3.5" y="8.5" width="13" height="9.5" rx="2" fill="currentColor"/></svg>';
const wardrobe = () => `<h2>Looks won in the campaign</h2><div class="looks" role="group" aria-label="Your look"><button data-look="" aria-pressed="${!dress()}"><canvas width="156" height="120"></canvas><b>Plain</b></button>${REWARDS.filter(r => r.kind === 'look').map(({ key }) => { const has = earned(campaign, 'look').includes(key); return `<button data-look="${key}" aria-pressed="${dress() === key}"${has ? '' : ' disabled'}><canvas width="156" height="120"></canvas><b>${LOOKS[key].name}</b>${has ? '' : `<small>${LOCK}Garden ${REWARDS.findIndex(r => r.key === key) + 1}</small>`}</button>`; }).join('')}</div>`;
const harder = () => `<div class="harder"><h2>Harder rules won in the campaign</h2><div class="levels gfx">${Object.entries(RULES).map(([k, r]) => { const has = earned(campaign, 'rule').includes(k); return `<button data-rule="${k}" aria-pressed="${has && strict.has(k)}"${has ? '' : ' disabled'}><b>${r.name}</b>${r.does}${has ? beaten[k] ? `<small>Beaten on ${LEVELS[beaten[k]].name}</small>` : '' : `<small>${LOCK}Win ${low(wonAt(k))}</small>`}</button>`; }).join('')}</div></div>`;
const REWARD_KIND = { look: 'New look', rule: 'Harder rule', bug: 'New bug' }, REWARD_ICON = {
  head: '<path d="M10 38V8" stroke="#f6ecd6" stroke-width="4" stroke-linecap="round"/><path d="M12 8h30l-7 9 7 9H12z" fill="#ff6a4a"/>', nights: '<path d="M33 6a19 19 0 1 0 11 27A16 16 0 0 1 33 6Z" fill="#cfd8ff"/><circle cx="40" cy="14" r="2.4" fill="#ffe27a"/><circle cx="33" cy="22" r="1.8" fill="#ffe27a"/>', wild: '<path d="M14 26a9 9 0 0 1 2-17 11 11 0 0 1 20 3 8 8 0 0 1-1 14Z" fill="#a9b4c6"/><path d="M27 22l-9 12h7l-3 10 11-14h-7l4-8Z" fill="#ffd23c"/>',
};
const rewardName = ({ kind, key }) => (kind === 'look' ? `${LOOKS[key].name} look` : kind === 'rule' ? RULES[key].name : UNITS[key].name);
const rewardPic = ({ kind, key }) => (kind === 'rule' ? `<svg viewBox="0 0 50 48" aria-hidden="true">${REWARD_ICON[key]}</svg>` : `<canvas data-pic="${key}" width="156" height="120"></canvas>`);
const rewardUse = ({ kind, key }) => (kind === 'look' ? 'Dress your own ants in it, in any match' : kind === 'rule' ? `${RULES[key].does}. Switch it on under Customize in a single battle` : `Hatch it from the Bugs tab once your nest is a ${AGES[UNITS[key].needsAge].name.toLowerCase()}`);
const prizes = on => `<div class="prizes" role="list" aria-label="What each garden earns">${REWARDS.map((r, i) => `<div role="listitem"${campaign.stars[i] ? ' class="has"' : ''}${i === on ? ' aria-current="true"' : ''}>${rewardPic(r)}<b>${rewardName(r)}</b><small>${campaign.stars[i] ? 'Yours' : `${LOCK}Garden ${i + 1}`}</small></div>`).join('')}</div>`;
const wearIt = key => (dress() === key ? '<button class="go alt" disabled>Wearing it</button>' : `<button class="go alt" data-puton="${key}">Wear it now</button>`);
const tamed = Object.values(TAMED), howTo = key => tamed.includes(key) ? `Win all three stars for ${low(wonAt(key))}` : `Win ${low(wonAt(key))}`;
const herd = on => `<div class="prizes tame" role="list" aria-label="Creatures to tame">${Object.entries(TAMED).map(([i, key]) => { const r = { kind: 'bug', key }, has = mastered(campaign.stars[i]); return `<div role="listitem"${has ? ' class="has"' : ''}${+i === on ? ' aria-current="true"' : ''}>${rewardPic(r)}<div><b>${rewardName(r)}</b><small>${has ? 'Yours' : `${LOCK}Three stars: ${low(GARDENS[i].name)}`}</small></div></div>`; }).join('')}</div>`;
const newPrize = r => `<div class="won">${rewardPic(r)}<div><small>${REWARD_KIND[r.kind]}</small><b>${rewardName(r)}</b><p>${r.kind === 'bug' ? `${UNITS[r.key].does}. ` : ''}${rewardUse(r)}.</p></div>${r.kind === 'look' ? wearIt(r.key) : ''}</div>`;
function setLook(k) { tint.look = k || null; store.set('ants-colours', tint); if (mode === 'play') view.dress(wear()); lookKey = ''; eggsKey = ''; if (mode === 'play') { bugPictures(); panel(); } showMap(); }
const redress = () => { const box = $('card').querySelector('.sides'); if (!box) return; box.outerHTML = sides(); portraitsOn(); };
const portraitsOn = () => { for (const b of $('card').querySelectorAll('[data-foe], [data-own]')) antPortrait(b.firstChild, b.dataset.foe || b.dataset.own); for (const b of $('card').querySelectorAll('[data-look]')) antPortrait(b.firstChild, camps()[0], b.dataset.look); for (const c of $('card').querySelectorAll('[data-pic]')) if (UNITS[c.dataset.pic]) bugPortrait(c, c.dataset.pic); else antPortrait(c, 'black', c.dataset.pic); };
const redye = () => { const box = $('card').querySelector('.colours'); if (box) { box.outerHTML = colours(); portraitsOn(); } if ($('outfit')) $('outfit').textContent = outfit(); };
function setTint(d) {
  if (d.tint) tint.on = d.tint === '1';
  if (d.mine) tint.look = null; // a plain team colour takes the place of a look
  // Taking the other side's colour trades with it, so the two are never the same.
  for (const [a, b] of [['mine', 'theirs'], ['theirs', 'mine']]) if (d[a]) { if (tint[b] === d[a]) tint[b] = tint[a]; tint[a] = d[a]; }
  store.set('ants-colours', tint); if (mode === 'play') view.dress(wear()); lookKey = ''; eggsKey = ''; bugPictures(); panel(); showMap();
  const sel = d.tint ? `[data-tint="${d.tint}"]` : d.mine ? `[data-mine=${d.mine}]` : `[data-theirs=${d.theirs}]`; redress(); redye(); $('card').querySelector(sel).focus({ preventScroll: true });
}
const nextGarden = () => Math.min(campaign.stars.length, GARDENS.length - 1);
const button = (go, title, note, main) => `<button data-go="${go}"${main ? ' class="main"' : ''}><b>${title}</b>${note}</button>`;
function card(html, wide, title) {
  $('card').innerHTML = html; $('card').classList.toggle('wide', !!wide); $('card').classList.toggle('title', !!title); $('veil').hidden = false; $('veil').scrollTop = 0;
  portraitsOn();
  for (const b of $('card').querySelectorAll('[data-field]')) mapPicture(b.firstChild, b.dataset.field);
  showMap();
}
let shownLogo = false; // the letters are carried in only once, when the page opens
function home() {
  const s = kept(), won = campaign.stars.length, g = GARDENS[nextGarden()], all = won === GARDENS.length, old = s || won;
  const lead = s ? ['continue', 'Continue', `${GARDENS[s.match.garden]?.name || `${MAP_NAMES[s.game.map]}, ${LEVELS[s.match.level].name}`}, ${clock(s.game.time)} played`] : all ? ['campaign', 'Continue', 'Every garden is yours. Go back for more stars'] : won ? ['next', 'Continue', campaign.pick ? 'Choose a trait for your colony' : `${g.name}, garden ${won + 1} of ${GARDENS.length}`] : ['next', 'Play', 'Learn as you go in the first garden'];
  card(`<h1>${brass(!shownLogo, still.matches)}</h1><p class="hook"><span>Start with one nest.</span> <span>Take over the garden.</span> <em>Then the moon.</em></p><div class="choices">${button(...lead, true)}</div><div class="more">${todayRow()}${old && !(all && !s) ? '<button data-go="campaign">Campaign</button>' : ''}<button data-go="battle">Single battle</button><button data-go="how">How to play</button></div><p class="plain">Free in your browser. No sign-up, no ads, nothing to download.</p><button class="back tuneon" data-tune="next"></button><p id="where" aria-hidden="true"></p>`, false, true); showTune(); caption(); shownLogo = true;
}
// What the Customize row says while it is closed.
const outfit = () => `${KIND_NAMES[own]} against ${listed(foes.slice(0, rivals).map(k => KIND_NAMES[k].toLowerCase()))}, ${teamed() ? 'team' : 'natural'} colors${dress() ? `, ${LOOKS[dress()].name.toLowerCase()} look` : ''}${rules().length ? `, ${many(rules().length, 'harder rule')}` : ''}`;
let dressing = false;
const battle = () => card(`<button class="back" data-go="home">Back</button><h1>Single battle</h1><div class="setup"><div><h2>Map</h2>${fields()}<div id="sizebox">${sizes()}</div>${counts()}</div><div class="mapinfo"><canvas id="mapview" width="600" height="400" role="img" aria-label="The whole map from above"></canvas><div id="mapabout" aria-live="polite"></div></div></div><details class="custom"${dressing ? ' open' : ''}><summary><b>Customize</b><span id="outfit">${outfit()}</span></summary><div class="dress"><div>${sides()}${harder()}</div>${colours()}</div></details><h2>Choose a difficulty to start</h2>${levels()}`, true);
const how = () => card(`<button class="back" data-go="${mode === 'play' ? 'menu' : 'home'}">Back</button><h1>How to play</h1>${HOW(isTouch())}<h2>What gets counted</h2><p>We count how many matches are started, won and lost, to find the spots that need work. The counts are anonymous, with no cookies and no names, only the country and the kind of device and browser.</p>`);
// ---------- the daily challenge ----------
let day = 0, friend = asked(location.search, dayOf()); // day: the challenge on show. friend: what the link that opened the page asks for
const toNext = () => { const d = new Date(), m = Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4)); return m < 60 ? many(m, 'minute') : many(Math.round(m / 60), 'hour'); };
function todayRow() {
  const n = dayOf(), C = challenge(n), b = log[n]?.best, s = keptDay(n);
  return `<button data-go="today" class="daily"><b>Daily challenge</b><span>${s ? `Continue, ${clock(s.game.time)} played` : b?.won ? `Won in ${clock(b.time)}. Next in ${toNext()}` : `${MAP_NAMES[C.map]}, ${low(TWISTS[C.twist].name)}`}</span></button>`;
}
const keptDay = n => { const s = kept(DAILY); return s?.match.daily === n ? s : null; };
const GOALS = par => ['Win the match', `Win within ${par} minutes`, 'Keep your nest above half health'];
function daily(n = dayOf()) {
  day = n; const C = challenge(n), T = TWISTS[C.twist], today = dayOf(), old = n < today, best = log[n]?.best, s = keptDay(n), run = streak(log, today), t = friend?.n === n ? friend.t : 0;
  card(`<button class="back" data-go="home">Back</button><h1>${old ? 'Past challenge' : 'Daily challenge'}</h1><p class="when">#${n}, ${dateOf(n)}${run > 1 && !old ? `<span>${run} days won in a row</span>` : ''}</p>
  ${t ? `<p class="dare">Your friend won in ${clock(t)}. ${best?.won ? best.time < t ? 'You beat it!' : 'Can you beat it?' : 'Can you beat it?'}</p>` : ''}
  <div class="day"><canvas id="dayview" width="720" height="480" role="img" aria-label="The whole map from above"></canvas><div><dl><dt>Today's rule</dt><dd><b>${T.name}</b>${T.does}. It counts for both sides.</dd><dt>Map</dt><dd>${MAP_NAMES[C.map]}</dd><dt>You</dt><dd>${KIND_NAMES[C.own]}</dd><dt>Rival</dt><dd>${KIND_NAMES[C.foe]}, ${low(LEVELS[C.level].name)}</dd></dl></div></div>
  <ul class="goals">${GOALS(C.par).map((g, i) => `<li>${STAR(best?.won && best.stars[i])}${g}</li>`).join('')}</ul>
  ${best ? `<p class="best">Your best: ${best.won ? `won in ${clock(best.time)} ${tryWord(best.try)}` : `held out for ${clock(best.time)}`}</p>` : ''}
  <div class="row">${s ? `<button class="go" data-go="dayon">Continue, ${clock(s.game.time)} played</button><button class="go alt" data-go="dayplay">Start over</button>` : `<button class="go" data-go="dayplay">${best ? 'Play again' : 'Play'}</button>`}${best ? '<button class="go alt" data-go="daycard">Share your result</button>' : ''}${old ? '<button class="go alt" data-go="today">Today\'s challenge</button>' : ''}</div>
  <p class="plain">${campaign.stars.length || best ? old ? 'Past challenges do not count toward your days in a row.' : `Everyone plays this same battle today. The next one comes in ${toNext()}.` : 'New to the game? <button class="link" data-start="0">Learn in the first garden</button>'}</p>`, true);
  if (old) $('card').querySelector('.day dt').textContent = 'The rule';
  const p = open(new Game(setup(C)), C); mapPreview($('dayview'), p, [C.own, C.foe].map((k, i) => teamDot(k, wear([C.own, C.foe])?.[i]))); game?.fit();
}
// The picture to send, with its buttons. r: the result it shows.
let sending = null;
const shareBox = n => `<div class="share"><canvas id="postcard" width="1080" height="1080"></canvas><div><h2>Challenge a friend</h2><p>They get the same map and the same rule${n < dayOf() ? '' : ' today'}.</p><button class="go" data-share="send">${isTouch() && navigator.share ? 'Share' : 'Copy result and link'}</button><button class="go alt" data-share="save">Save picture</button><p class="sent" role="status"></p></div></div>`;
async function drawShare(n, r) {
  const C = challenge(n), c = $('postcard'), S = sending = { n, text: message(C, r), file: null };
  // The file is made ahead of time, because browsers only allow sharing right after a press.
  await postcard(c, C, r); c.toBlob(b => { if (b) S.file = new File([b], `ant-colony-daily-${n}.png`, { type: 'image/png' }); });
}
async function share(how) {
  const S = sending, say = t => { const p = $('card').querySelector('.sent'); if (p) p.textContent = t; }; if (!S) return;
  if (how === 'save') { if (!S.file) { say('The picture is not ready yet. Try again in a moment'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(S.file); a.download = S.file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
  if (isTouch() && navigator.share) {
    const all = S.file && navigator.canShare?.({ files: [S.file] }) ? { files: [S.file], text: S.text } : { text: S.text };
    try { await navigator.share(all); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(S.text); say('Copied. Paste it in a message to a friend'); }
  catch { // some pages may not touch the clipboard, so show the words instead
    say('Copy this and send it to a friend:'); const box = document.createElement('textarea'); box.readOnly = true; box.rows = 5; box.value = S.text; box.setAttribute('aria-label', 'Your result'); $('card').querySelector('.sent').append(box); box.select();
  }
}
function dayCard(n = day) { const r = log[n]?.best; if (!r) { daily(n); return; } card(`<button class="back" data-go="dayback">Back</button><h1>Your result</h1>${shareBox(n)}`, true); drawShare(n, r); }
function finishDay(won, tally, hint, story) {
  const n = day = match.daily, c = game.colonies[PLAYER], L = log[n] ||= { tries: 1 }, r = { won, time: game.time, stars: won ? starsFor(match, game.time / 60, c.low) : [false, false, false], kills: c.stats.kills, lost: c.stats.lost, try: L.tries }, top = better(r, L.best), was = L.best;
  if (top) L.best = r; if (won && match.today) L.day = true; store.set('ants-daily', log);
  const run = streak(log, dayOf()), t = friend?.n === n ? friend.t : 0;
  const note = won ? [t && (r.time < t ? `You beat your friend's ${clock(t)}!` : `Your friend's ${clock(t)} still stands.`), was?.won && (top ? `A new best. It was ${clock(was.time)}.` : `Your best is still ${clock(was.time)}.`), match.today && (run > 1 ? `${run} days won in a row.` : 'Win tomorrow\'s too for two days in a row.')].filter(Boolean).join(' ') : hint;
  card(`<h1>${won ? 'Challenge won' : 'Your queen has fallen'}</h1><p>${note}</p>${won ? `<ul class="goals">${GOALS(match.par).map((g, i) => `<li>${STAR(r.stars[i])}${g}</li>`).join('')}</ul>` : ''}${won ? '' : '<button class="go" data-go="restart">Try again</button>'}${shareBox(n)}${tally}${story()}${won ? '<button class="go alt" data-go="restart">Play again</button>' : ''}<button class="go alt" data-go="menu-home">Start screen</button>`, true); drawShare(n, r);
}
let spotOn = 0;
function garden(i = campaign.pick ? campaign.stars.length - 1 : nextGarden()) {
  if (campaign.pick) { choose(); return; }
  spotOn = i; const g = GARDENS[i], won = campaign.stars.length, mins = `Win within ${g.par} minutes`, got = campaign.stars[i] || [];
  card(`<button class="back" data-go="home">Back</button><h1>Campaign</h1><div class="garden"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="100" fill="#7a9c3e"/><path d="M0 84Q25 62 48 84T100 78V100H0Z" fill="#6a8b33"/><path d="M0 14Q30 34 60 12T100 20V0H0Z" fill="#8aae48"/><path d="M${GARDENS.map(q => q.at.join(' ')).join('L')}" fill="none" stroke="#e8c98a" stroke-width="9" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" style="stroke-width:16px"/></svg>${GARDENS.map((q, n) => `<button data-garden="${n}" style="--x:${q.at[0]}%;--y:${q.at[1]}%" aria-label="${q.name}" aria-pressed="${n === i}"${n > won ? ' disabled' : ''}${n === won && n !== i ? ' class="next"' : ''}><canvas width="184" height="184"></canvas>${campaign.stars[n] ? `<span class="stars">${campaign.stars[n].map(STAR).join('')}</span>` : ''}</button>`).join('')}</div>
  <div class="brief"><h2>${i + 1}. ${g.name}</h2><p>${g.about}</p><div class="stars">${['Win the match', mins, 'Keep your nest above half health'].map((t, n) => `<span style="white-space:nowrap;margin-right:14px">${STAR(got[n])} ${t}</span>`).join('')}</div><button class="go" data-start="${i}">${got.length ? 'Play again' : 'Play'}</button></div>
  <h2>What each garden earns</h2>${prizes(i)}<p class="prize"><b>${rewardName(REWARDS[i])}</b> ${rewardUse(REWARDS[i])}.</p>
  <h2>Three stars tame a creature</h2>${herd(i)}${TAMED[i] ? `<p class="prize"><b>${UNITS[TAMED[i]].name}</b> ${UNITS[TAMED[i]].does}. ${rewardUse({ kind: 'bug', key: TAMED[i] })}.</p>` : ''}
  ${Object.keys(campaign.traits).length ? `<div class="kept">Your colony keeps: ${Object.entries(campaign.traits).map(([k, n]) => `<span>${TRAITS[k].name}${n > 1 ? ` x${n}` : ''}</span>`).join('')}</div>` : ''}`, true);
  $('card').querySelectorAll('[data-garden] canvas').forEach((c, n) => mapPicture(c, GARDENS[n].map));
}
const picks = () => `<div class="picks">${offer(campaign.stars.length - 1).map(k => `<button data-trait="${k}"><b>${TRAITS[k].name}</b>${TRAITS[k].does}</button>`).join('')}</div>`;
const choose = () => card(`<h1>Your colony adapts</h1><p>Choose one trait to keep for the rest of the campaign.</p>${picks()}`);
function setBars(on) { view.bars = on; try { localStorage.setItem('ants-bars', on ? 'all' : 'hurt'); } catch { /* fine */ } showGfx(); }
const graphics = () => `${isTouch() ? '' : `<h2>Move the view at the edge of the window</h2><div class="levels gfx four">${Object.keys(PACE).map(k => `<button data-pace="${k}"><b>${k[0].toUpperCase()}${k.slice(1)}</b></button>`).join('')}</div>`}<h2>Health bars</h2><div class="levels gfx"><button data-bars="0"><b>When hurt</b>Only on whatever is taking damage</button><button data-bars="1"><b>Always</b>Above every ant, bug, nest and building</button></div><h2>Graphics</h2><div class="levels gfx"><button data-rich="1"><b>High</b>Shadows, swaying grass, golden light</button><button data-rich="0"><b>Fast</b>For slower computers</button></div>`;
function menu() {
  if (mode !== 'play' || game.winner !== null) return; paused = true; showPause(); hideTip();
  card(`<h1>Paused</h1>${phone ? `<p>${clock(game.time)} played${GARDENS[match.garden] || match.par ? `. Win before ${GARDENS[match.garden]?.par || match.par}:00 for the speed star` : ''}</p>` : ''}<div class="choices">${button('resume', 'Resume', 'Your match is saved as you play', true)}${button('how', 'How to play', 'Controls and tips')}${button('mute', muted ? 'Turn sound on' : 'Turn sound off', muted ? 'Sound is off' : 'Sound is on')}${button('restart', 'Restart', 'Begin this match again from the start')}${button('quit', 'Quit to the start screen', 'You can continue this match later')}</div>${colours()}<h2>Music</h2><div class="levels gfx three">${Object.keys(LOUD).map(k => `<button data-tune="${k}"><b>${k[0].toUpperCase()}${k.slice(1)}</b></button>`).join('')}</div>${graphics()}`); showGfx(); showTune();
}
const showGfx = () => { for (const b of document.querySelectorAll('[data-pace]')) b.setAttribute('aria-pressed', String(b.dataset.pace === pace)); for (const b of document.querySelectorAll('[data-bars]')) b.setAttribute('aria-pressed', String((b.dataset.bars === '1') === view.bars)); $('bars').setAttribute('aria-pressed', String(view.bars)); for (const b of document.querySelectorAll('[data-rich]')) b.setAttribute('aria-pressed', String((b.dataset.rich === '1') === view.rich)); };
// ---------- the end of a match ----------
function recap(won, dye, names) {
  const c = game.colonies[PLAYER], s = c.stats, lines = game.colonies.map(q => q.stats.line); if (s.line.length < 3) return '';
  const others = lines.filter((_, i) => i !== game.winner), at = turning(lines[game.winner], others[0].map((_, i) => Math.max(...others.map(l => l[i] || 0)))), who = won ? 'You' : `The ${names[game.winner]} colony`, kind = Object.keys(s.by).sort((a, b) => s.by[b] - s.by[a])[0], facts = [];
  facts.push(['Turning point', at ? `${who} pulled ahead for good at ${clock(at)}` : at === 0 ? `${who} had the stronger army all the way` : `${who} won with the smaller army`]);
  if (kind) facts.push(['Deadliest unit', `Your ${plural(kind)}, with ${many(s.by[kind], 'kill')}`]); if (s.best) facts.push(['Best fighter', `One ${UNITS[s.best.type].name.toLowerCase()} with ${many(s.best.kills, 'kill')}`]);
  return `${graph(lines, game.time, at, game.colonies.map((q, i) => (!i ? 'You' : crowd() ? names[i][0].toUpperCase() + names[i].slice(1) : KIND_NAMES[q.kind])), game.colonies.map((q, i) => teamDot(q.kind, dye?.[i])))}<dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
}
function finish() {
  const dye = wear(), names = game.colonies.map(q => tag(q.id)), story = () => recap(won, dye, names); mode = 'over'; store.drop(match.daily ? DAILY : SAVE); toast(''); coach.stop(); hideTip(); view.fogOn = false;
  const won = game.winner === PLAYER, c = game.colonies[PLAYER], s = c.stats, i = match.garden, G = GARDENS[i]; play(won ? 'win' : 'lose');
  const tally = `<div class="tally">${[[clock(game.time), 'match length'], [Math.round(s.gathered), 'food gathered'], [s.kills, 'enemies killed'], [s.lost, 'ants lost']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div>`;
  const hint = c.chambers.den ? c.age ? 'Keep some fighters home when an attack is due, and answer it with rally scent.' : 'Try growing into a mound sooner. Every ant gets tougher.' : 'Dig a soldier den early, before their first attack.';
  if (match.daily) { finishDay(won, tally, hint, story); return; }
  if (!G && won) { for (const k of match.rules || []) if (!(RANK.indexOf(beaten[k]) >= RANK.indexOf(match.level))) beaten[k] = match.level; store.set('ants-beaten', beaten); }
  if (!G) { const under = match.rules?.length ? `, under the ${listed(match.rules.map(k => RULES[k].name))} rule${match.rules.length > 1 ? 's' : ''}` : ''; card(`<h1>${won ? 'The hill is yours' : 'Your queen has fallen'}</h1><p>${won ? crowd() ? `Yours is the last of ${['three', 'four'][game.colonies.length - 3]} colonies, on ${LEVELS[match.level].name}${under}.` : `You destroyed the ${names[1]} colony on ${LEVELS[match.level].name}${under}.` : hint}</p>${tally}${story()}<button class="go" data-go="restart">Rematch</button>${won && UP[match.level] ? `<button class="go alt" data-up="${UP[match.level]}">Try it on ${LEVELS[UP[match.level]].name}</button>` : ''}<button class="go alt" data-go="battle">Change the setup</button><button class="go alt" data-go="menu-home">Start screen</button>`); return; }
  if (!won) { card(`<h1>Your queen has fallen</h1><p>${hint}</p>${tally}${story()}<button class="go" data-start="${i}">Try again</button><button class="go alt" data-go="campaign">Campaign map</button>`); return; }
  const got = starsFor(G, game.time / 60, c.low), first = !campaign.stars[i], was = mastered(campaign.stars[i]), last = i === GARDENS.length - 1;
  campaign.stars[i] = got.map((g, n) => g || !!campaign.stars[i]?.[n]); if (first && !last) campaign.pick = true; store.set('ants-campaign', campaign);
  card(`<h1>${last ? 'Every garden is yours' : `${G.name} is yours`}</h1><div class="stars big">${got.map(STAR).join('')}</div><ul class="goals">${['You won the match', `Within ${G.par} minutes`, 'Nest kept above half health'].map((t, n) => `<li>${STAR(got[n])}${t}</li>`).join('')}</ul>${first ? newPrize(REWARDS[i]) : ''}${TAMED[i] && !was ? mastered(campaign.stars[i]) ? newPrize({ kind: 'bug', key: TAMED[i] }) : `<p class="prize">Get all three stars here to tame the <b>${UNITS[TAMED[i]].name.toLowerCase()}</b>. They need not come from one match.</p>` : ''}${campaign.pick ? `<h2>Choose a trait to keep</h2>${picks()}` : `<button class="go" data-go="campaign">Campaign map</button><button class="go alt" data-start="${i}">Rematch</button>`}${tally}${story()}`);
}
const RANK = ['easy', 'normal', 'hard'], UP = { easy: 'normal', normal: 'hard' };
const GO = {
  home, battle, today: () => daily(), dayback: () => daily(day), daycard: () => dayCard(), dayplay: () => begin('play', { daily: day }), dayon: () => { const s = keptDay(day); if (s) begin('play', s.match, s); }, how: () => how(), campaign: () => garden(), next: () => (campaign.pick ? garden() : begin('play', { garden: nextGarden() })), resume: () => setPause(false), quit: () => { keep(); begin('menu'); }, 'menu-home': () => begin('menu'), restart: () => begin('play', match),
  menu: () => menu(), mute: () => { flipSound(); menu(); }, continue: () => { const s = kept(); if (s) { begin('play', s.match, s); if (s.coach >= 0) coach.start(s.coach); } },
};
$('card').addEventListener('toggle', e => { if (e.target.matches('.custom')) dressing = e.target.open; }, true);
$('card').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; unlock(); const d = b.dataset;
  if (d.go) GO[d.go]();
  else if (d.share) share(d.share);
  else if (d.bars) setBars(d.bars === '1');
  else if (d.pace) setPace(d.pace);
  else if (d.tune) setTune(d.tune);
  else if (d.rich) { autoRich = false; view.setRich(d.rich === '1'); try { localStorage.setItem('ants-graphics', view.rich ? 'high' : 'fast'); } catch { /* fine */ } showGfx(); }
  else if (d.tint || d.mine || d.theirs) setTint(d);
  else if (d.look !== undefined) { setLook(d.look); redress(); redye(); $('card').querySelector(`[data-look="${d.look}"]`).focus({ preventScroll: true }); }
  else if (d.puton) { setLook(d.puton); b.outerHTML = wearIt(d.puton); play('hatch'); }
  else if (d.rule) { if (!strict.delete(d.rule)) strict.add(d.rule); store.set('ants-strict', [...strict]); b.setAttribute('aria-pressed', String(strict.has(d.rule))); $('outfit').textContent = outfit(); }
  else if (d.foe || d.own) { if (d.foe) foes[slot] = d.foe; else own = d.own; redress(); redye(); showMap(); $('card').querySelector(d.foe ? `[data-foe=${d.foe}]` : `[data-own=${d.own}]`).focus({ preventScroll: true }); }
  else if (d.slot) { slot = +d.slot; redress(); $('card').querySelector(`[data-slot="${slot}"]`).focus({ preventScroll: true }); }
  else if (d.rivals) { rivals = +d.rivals; slot = 0; store.set('ants-rivals', rivals); for (const o of document.querySelectorAll('[data-rivals]')) o.setAttribute('aria-pressed', String(o === b)); $('sizebox').innerHTML = sizes(); redress(); redye(); showMap(); }
  else if (d.up) begin('play', { ...match, level: d.up });
  else if (d.play) begin('play', { level: d.play, own, foes: foes.slice(0, rivals), map: field, size, rules: rules() });
  else if (d.size) { size = d.size; store.set('ants-size', size); for (const o of document.querySelectorAll('[data-size]')) o.setAttribute('aria-pressed', String(o === b)); showMap(); }
  else if (d.lucky !== undefined) { const L = Object.keys(MAP_NAMES).filter(k => k !== field && k !== 'step'); document.querySelector(`[data-field=${L[Math.floor(Math.random() * L.length)]}]`).click(); }
  else if (d.field) { field = d.field; for (const o of document.querySelectorAll('[data-field]')) o.setAttribute('aria-pressed', String(o === b)); showMap(); }
  else if (d.garden) garden(+d.garden);
  else if (d.start) begin('play', { garden: +d.start });
  else if (d.trait && campaign.pick) { campaign.traits[d.trait] = (campaign.traits[d.trait] || 0) + 1; campaign.pick = false; store.set('ants-campaign', campaign); play('hatch'); garden(); }
});
function setPause(p) { if (mode !== 'play') return; if (p) { menu(); return; } paused = false; showPause(); $('veil').hidden = true; cv.focus(); }
function showPause() { $('pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause'); $('pause').querySelector('path').setAttribute('d', paused ? 'M5 2l12 8-12 8z' : 'M4 3h4v14H4zM12 3h4v14h-4z'); }
// ---------- music ----------
const LOUD = { off: 0, soft: 0.09, full: 0.2 }; // quieter than the sounds of the match
let loud = 'full', liked = 'full', music = null, nature = null; { const k = store.get('ants-music'); if (k in LOUD) loud = k; if (LOUD[loud]) liked = loud; }
function setTune(k) { loud = k === 'next' ? (loud === 'off' ? liked : 'off') : k; if (LOUD[loud]) liked = loud; store.set('ants-music', loud); hum(); showTune(); }
function showTune() { $('tunes').setAttribute('aria-pressed', String(loud !== 'off')); $('tunes').title = loud === 'off' ? 'Turn music on' : 'Turn music off'; for (const b of document.querySelectorAll('[data-tune]')) if (b.dataset.tune === 'next') b.textContent = loud === 'off' ? 'Turn music on' : 'Turn music off'; else b.setAttribute('aria-pressed', String(b.dataset.tune === loud)); }
// Keeps the tune, its loudness and its mood in step with the match. Browsers allow sound only after a first click.
function hum() {
  const ac = context(); if (!ac || ac.state !== 'running') return; music ||= new Music(ac); const still = mode === 'menu', map = game.map;
  music.tune(still ? 'menu' : map === 'ice' ? 'ice' : map === 'lava' || map === 'moon' ? map : 'garden');
  music.setVolume(muted || document.hidden ? 0 : LOUD[loud] * (paused || mode === 'over' ? 0.4 : 1));
  const busy = still || paused || mode === 'over' ? 0 : game.ants.reduce((n, a) => n + (a.team === PLAYER && (game.time - a.hurtT < 2.5 || game.time - a.biteT < 2.5) ? 1 : 0), 0) + (game.time - game.seat(PLAYER).hurtT < 3 ? 4 : 0);
  music.setHeat(busy < 2 ? 0 : Math.min(1, busy / 9 + 0.25)); if (music.volume) music.run();
  surround(ac);
}
$('tunes').addEventListener('click', () => { unlock(); if (muted) { flipSound(); if (loud === 'off') setTune('next'); } else setTune('next'); toast(loud === 'off' ? 'Music off' : 'Music on'); });
// How loud something at a place on the map is from here, and on which side. Things off screen fade away.
function ear(x, y) { const c = view.cam, w = view.w / 2 / c.z, h = view.h / 2 / c.z, dx = x - c.x, dy = y - c.y, far = Math.hypot(Math.max(0, Math.abs(dx) - w * 0.5), Math.max(0, Math.abs(dy) - h * 0.5)); return [Math.max(0, 1 - far / 520) * (0.55 + 0.45 * Math.min(1, c.z)), Math.max(-0.8, Math.min(0.8, dx / w * 0.8))]; }
const loudest = l => l.reduce((b, p) => { const e = ear(p[0], p[1]); return e[0] > b[0] ? e : b; }, [0, 0]);
let callAt = 0, singAt = 0, popAt = 0;
// The sounds of wherever you are looking: water, lava, weather, wings and night.
function surround(ac) {
  nature ||= new Nature(ac); const quiet = muted || document.hidden || paused || mode !== 'play'; nature.hush(quiet); if (quiet) return;
  const map = game.map, hot = game.hot, ice = map === 'ice', moon = map === 'moon', T = game.trouble, dark = game.night(), wet = game.raining(), now = ac.currentTime, flow = loudest(terrain(map).streams.flat().filter((_, i) => i % 3 === 0));
  nature.loop('stream', hot ? 0 : flow[0] * (wet ? 1.5 : 1), flow[1]); nature.loop('lava', hot ? Math.min(1.3, 0.25 + flow[0] * (game.erupting() ? 1.2 : 0.75)) : 0, flow[1]);
  nature.loop('rain', wet && !ice ? 1 : 0); nature.loop('wind', ice ? (wet ? 1 : 0.4) : 0); nature.loop('crickets', hot || ice || moon || wet ? 0 : dark * 0.8);
  const near = game.ants.filter(a => ['wasp', 'bomber', 'dragon', 'drake'].includes(a.type) && view.shown(a.x, a.y)).map(a => [a.x, a.y]), big = loudest(near);
  // Your own flies and bees are only heard in passing, now and then, so their hum never wears on you.
  const small = now % 26 < 2.5 ? loudest(game.ants.filter(a => (a.type === 'bee' || a.type === 'fly') && view.shown(a.x, a.y)).map(a => [a.x, a.y])) : [0, 0], fly = big[0] ? big : [small[0] * 0.3, small[1]]; nature.loop('wings', fly[0], fly[1]);
  for (const k of ['mower', 'spray', 'ufo']) { const v = T?.kind === k && !T.off && game.time > T.next - (k === 'mower' ? 2 : 0) ? ear(T.x, T.y) : [0, 0]; nature.loop(k === 'ufo' ? 'saucer' : k, v[0], v[1]); }
  const sun = T?.kind === 'glass' && game.time > T.next ? ear(T.x, T.y) : [0, 0]; nature.loop('burning', sun[0], sun[1]);
  if (T?.kind === 'bird' && now > callAt) { if (callAt) nature.play('cry', 0.5, Math.random() - 0.5); callAt = now + 2.6 + Math.random() * 1.6; }
  if (hot && now > popAt) { popAt = now + 0.5 + Math.random() * 1.6; nature.play('blip', flow[0] * 0.8, flow[1]); }
  if (!hot && !ice && !moon && !wet && dark < 0.2 && T?.kind !== 'bird' && now > singAt) { if (singAt) nature.play(Math.random() < 0.5 ? 'song' : 'tweet', 0.4, Math.random() * 1.4 - 0.7); singAt = now + 9 + Math.random() * 14; }
}
setInterval(hum, 90);
function flipSound() { muted = !muted; setMuted(muted); hum(); if (mode === 'play') toast(muted ? 'Sound off' : 'Sound on'); }

// ---------- tips ----------
// A card that explains the button under the pointer: what it does, its key, and what it still needs.
const tips = new WeakMap(); let tipOn = null;
const tip = (el, name, key, text, need = '', ok = false) => { tips.set(el, [name, key, text, need, ok]); el.setAttribute('aria-description', `${text}. ${need}`); if (el === tipOn) drawTip(); };
function drawTip() {
  const [name, key, text, need, ok] = tips.get(tipOn), t = $('tip'), [b, k, p, em] = t.children;
  put(b, name); put(k, key); put(p, text); put(em, need); em.classList.toggle('ok', ok); t.hidden = false;
  const r = tipOn.getBoundingClientRect(), x = Math.max(8, Math.min(innerWidth - 258, r.left + r.width / 2 - 125)); t.style.left = `${x}px`; t.style.top = `${r.top > t.offsetHeight + 20 ? r.top - t.offsetHeight - 10 : r.bottom + 10}px`;
}
function hideTip() { tipOn = null; $('tip').hidden = true; }
const tipFor = e => { let el = e.target; while (el && el !== app) { if (tips.has(el)) return el; el = el.parentElement; } return null; };
app.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const el = mode === 'play' && !paused ? tipFor(e) : null; if (el === coach.lit && el) { hideTip(); return; } if (el !== tipOn) { if (el) { tipOn = el; drawTip(); } else hideTip(); } });
// On a touch screen, holding a button shows its card, and letting go does not press it.
let holdT = 0, held = false;
app.addEventListener('pointerdown', e => { held = false; clearTimeout(holdT); const el = e.pointerType !== 'mouse' && mode === 'play' && !paused ? tipFor(e) : null; if (el) holdT = setTimeout(() => { held = true; tipOn = el; drawTip(); }, 480); });
for (const k of ['pointerup', 'pointercancel']) app.addEventListener(k, e => { clearTimeout(holdT); if (e.pointerType !== 'mouse' && held) { hideTip(); if (k === 'pointercancel') held = false; } });
app.addEventListener('click', e => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true);
app.addEventListener('contextmenu', e => { if (isTouch() && mode === 'play') e.preventDefault(); });
app.addEventListener('focusin', e => { const el = e.target.matches(':focus-visible') && mode === 'play' ? tipFor(e) : null; if (el) { tipOn = el; drawTip(); } else hideTip(); });

// ---------- the nest panel ----------
const ICON = {
  larder: '<ellipse cx="13" cy="26" rx="9" ry="6" fill="#a4cf4f"/><ellipse cx="28" cy="27" rx="9" ry="6" fill="#ffd23c"/><ellipse cx="20" cy="15" rx="9" ry="6.5" fill="#c95fd3"/>',
  nursery: '<g fill="#fff6df"><ellipse cx="11" cy="22" rx="6.5" ry="9" transform="rotate(-14 11 22)"/><ellipse cx="29" cy="22" rx="6.5" ry="9" transform="rotate(14 29 22)"/><ellipse cx="20" cy="19" rx="7" ry="10.5"/></g>',
  den: '<ellipse cx="20" cy="21" rx="12" ry="11" fill="#7d4f30"/><path d="M12 12Q8 2 19 5M28 12Q32 2 21 5" fill="none" stroke="#f1d9a8" stroke-width="4" stroke-linecap="round"/><circle cx="14" cy="20" r="2.6" fill="#fff"/><circle cx="26" cy="20" r="2.6" fill="#fff"/>',
  acid: '<path d="M20 2Q34 19 32 25A12 11 0 0 1 8 25Q6 19 20 2Z" fill="#c9f531"/><ellipse cx="15" cy="23" rx="3" ry="5" fill="#f6ffcf"/>',
  gate: '<path d="M4 33V18a16 15 0 0 1 32 0v15H27V20a7 7 0 0 0-14 0v13Z" fill="#b9aeb4"/><path d="M4 25h9M27 25h9M9 11l6 6M31 11l-6 6M20 3v9" stroke="#6d6470" stroke-width="2"/>',
};
const POWER_ICON = {
  frenzy: '<path d="M4 20l11-11 11 11M4 27l11-11 11 11" fill="none" stroke="#ffb400" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>',
  alarm: '<path d="M15 3a9 9 0 0 1 9 9v6l3 5H3l3-5v-6a9 9 0 0 1 9-9Z" fill="#ff8a5c"/><circle cx="15" cy="26" r="3" fill="#ffe27a"/>',
  brood: '<ellipse cx="10" cy="18" rx="6.5" ry="9" fill="#fff6df"/><path d="M4 17l4-3 3 4 5-4" fill="none" stroke="#7a4a26" stroke-width="2"/><path d="M23 4l-5 10h5l-3 11 8-14h-5l4-7Z" fill="#ffd23c"/>',
  rain: '<path d="M8 3q6 8 5 12a5 5 0 0 1-10 0Q2 11 8 3ZM22 9q6 8 5 12a5 5 0 0 1-10 0q-1-4 5-12Z" fill="#c9f531"/>',
};
function cast(key, at) {
  if (mode !== 'play') return;
  const c = game.colonies[PLAYER];
  if (key === 'rain' && !at && c.age >= POWERS.rain.age && c.ready.rain <= game.time) { aimAt(ui.aim === 'rain' ? false : 'rain'); if (ui.aim) toast(`${isTouch() ? 'Tap' : 'Click'} where the acid should fall`); panel(); return; }
  const no = game.power(PLAYER, key, at); if (no) { play('no'); toast(`${POWERS[key].name}: ${no[0].toLowerCase()}${no.slice(1)}`); } else { aimAt(false); if (key !== 'rain') toast(POWERS[key].does); showSheet(''); } panel();
}
$('powers').addEventListener('click', e => { const b = e.target.closest('button'); if (b) cast(b.dataset.power); });
const LOOSE = ['rain', 'hole']; // aims that need nobody selected
// ---------- what the selected ants can do ----------
// by: who can do it. key: its shortcut. Workers build, and each kind of fighter has a move of its own.
const TRAPS = Object.keys(BUILDS).filter(k => BUILDS[k].trap);
const ACTS = {
  wall:    { by: 'worker', key: 'b', name: 'Wall', icon: '<path d="M2 25q0-9 7-9t7 9zM14 25q0-9 7-9t7 9z" fill="#d99a5a"/><path d="M8 16q0-8 7-8t7 8z" fill="#f0bf7d"/>' },
  tower:   { by: 'worker', key: 'n', name: 'Tower', icon: '<path d="M8 27l3-17h8l3 17z" fill="#d99a5a"/><ellipse cx="15" cy="10" rx="6" ry="3" fill="#a5e01f"/><path d="M19 9V1l7 3-7 3" fill="#6aa0ff"/>' },
  traps:   { by: 'worker', key: '', name: 'Traps', icon: '<g class="set"><path d="M2 25Q8 6 15 14T28 5" fill="none" stroke="#c98544" stroke-width="4" stroke-linecap="round"/><path d="M5 18l-5-4 7 0zM11 10l0-8 4 7zM17 15l2 8 3-8zM23 11l6 4-3-8z" fill="#f3dfb4"/></g><path class="back" d="M25 15H6m8-9l-9 9 9 9" fill="none" stroke="#ffd23c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', does: 'Set booby traps. The enemy cannot see them until it is almost too late' },
  thorns:   { by: 'worker', key: '', name: 'Thorns', icon: '<path d="M3 24Q6 5 15 14T27 6M3 8q10 0 12 8t12 8" fill="none" stroke="#7a4a26" stroke-width="3.400" stroke-linecap="round"/><path d="M6 14l-6-2 7-3zM12 10l1-8 4 8zM19 16l6 1-5 4zM10 13l-3 8 7-5zM23 10l5 4 0-7z" fill="#f3dfb4"/>' },
  sap:      { by: 'worker', key: '', name: 'Sap', icon: '<path d="M2 18q0-9 9-8 3-7 10-4 8 2 6 10 3 9-8 9Q3 28 2 18z" fill="#e8920f"/><path d="M7 17q1-5 7-4" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>' },
  twig:     { by: 'worker', key: '', name: 'Snapper', icon: '<path d="M5 26Q4 2 24 14" fill="none" stroke="#8c5a2e" stroke-width="4" stroke-linecap="round"/><path d="M24 14v11M19 25h10" stroke="#f3dfb4" stroke-width="2.400" stroke-linecap="round"/><path d="M22 13q3-9 7-6-1 7-7 6z" fill="#7cc04a"/>' },
  puffball: { by: 'worker', key: '', name: 'Puffball', icon: '<circle cx="15" cy="17" r="10" fill="#ece0c4"/><circle cx="11" cy="15" r="1.800" fill="#a98f68"/><circle cx="19" cy="20" r="2" fill="#a98f68"/><circle cx="15" cy="10" r="2.400" fill="#2f3812"/><g fill="#b9c24a"><circle cx="15" cy="3" r="2.200"/><circle cx="21" cy="4" r="1.700"/><circle cx="9" cy="4" r="1.700"/></g>' },
  net:      { by: 'worker', key: '', name: 'Fish trap', icon: '<path d="M4 13h22l-4 13H8z" fill="#c98544"/><path d="M6 17h18M7 21h16M11 13l1 13M19 13l-1 13" stroke="#7a4a26" stroke-width="1.800"/><path d="M6 13Q15-6 24 13" fill="none" stroke="#7a4a26" stroke-width="2.600"/><path d="M9 10q6-6 11 0-5 6-11 0zM20 10l5-4v8z" fill="#f4a95a"/>' },
  nest:    { by: 'worker', key: '0', name: 'New nest', icon: '<path d="M1 26Q4 14 12 14t11 12z" fill="#c98544"/><ellipse cx="12" cy="18" rx="4" ry="2.500" fill="#2b140a"/><path d="M23 4v12M17 10h12" stroke="#b8f04a" stroke-width="4" stroke-linecap="round"/>' },
  repair:  { by: 'worker', key: '', name: 'Repair', icon: '<path d="M4 26l12-12" stroke="#d99a5a" stroke-width="5" stroke-linecap="round"/><path d="M13 7l10 10 5-5L18 2z" fill="#cfc6c9"/>', does: 'Mend whatever is damaged, nearest first, then go back to work. Workers can mend the nest too' },
  fight:   { by: 'worker', key: '', name: 'Fight', icon: '<path d="M12 27Q2 20 4 6q8 6 10 14M18 27q10-7 8-21-8 6-10 14" fill="#f1d9a8"/>', does: 'Send workers to fight at a spot you pick. They are weak, but many can turn a fight. They go back to work once it is quiet' },
  work:    { by: 'worker', key: 'j', name: 'Back to work', icon: '<circle cx="10" cy="18" r="6" fill="#a4cf4f"/><circle cx="19" cy="20" r="5" fill="#ffd23c"/><circle cx="17" cy="11" r="5" fill="#b24fc0"/>', does: 'Stop what they are doing and go back to bringing in food' },
  patrol:  { by: 'fighter', key: 'q', name: 'Patrol', icon: '<path d="M5 11h17l-5-5M25 19H8l5 5" fill="none" stroke="#ffd23c" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>', does: 'March back and forth between here and a spot you pick, fighting anything they meet' },
  hold:    { by: 'fighter', key: 'e', name: 'Hold', icon: '<path d="M15 3l10 4v7q0 9-10 13Q5 23 5 14V7z" fill="#8fb8ff"/>', does: 'Stand here. They fight only what comes within reach and never chase' },
  fly:     { by: 'soldier', key: 'k', move: 'fly', icon: '<ellipse cx="9" cy="12" rx="8" ry="4.5" transform="rotate(35 9 12)" fill="#fdf9ec"/><ellipse cx="21" cy="12" rx="8" ry="4.5" transform="rotate(-35 21 12)" fill="#fdf9ec"/><ellipse cx="15" cy="19" rx="3" ry="7" fill="#1c1a22"/>' },
  burst:   { by: 'spitter', key: 'l', move: 'burst', icon: '<circle cx="15" cy="15" r="6" fill="#a5e01f"/><g fill="#d8ff3e"><circle cx="15" cy="4" r="2.6"/><circle cx="25" cy="11" r="2.6"/><circle cx="22" cy="24" r="2.6"/><circle cx="8" cy="24" r="2.6"/><circle cx="5" cy="11" r="2.6"/></g>' },
  web:     { by: 'weaver', key: '', move: 'web', icon: '<g fill="none" stroke="#fff" stroke-width="1.800"><path d="M15 2v26M2 15h26M6 6l18 18M24 6L6 24"/><path d="M15 6l6 3 3 6-3 6-6 3-6-3-3-6 3-6zM15 11l3 1 1 3-1 3-3 1-3-1-1-3 1-3z"/></g>' },
  powder:  { by: 'flutter', key: '', move: 'powder', icon: '<path d="M14 13Q4-1 2 8t11 8Q2 18 6 25t9-8q5 15 9 8t-7-9q13-1 11-8t-12 5z" fill="#c9a2ff"/><path d="M15 9v14" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>' },
  boom:    { by: 'popper', key: '', move: 'boom', icon: '<path d="M15 1l3 8 8-5-4 8 8 3-8 3 4 8-8-5-3 8-3-8-8 5 4-8-8-3 8-3-4-8 8 5z" fill="#ffb51f"/><circle cx="15" cy="15" r="5" fill="#fff3b0"/>' },
  slam:    { by: 'major', key: 'o', move: 'slam', icon: '<path d="M15 2l3.500 8 8-3-3.500 8 5 6-8 .5L15 28l-5-6.500-8-.5 5-6L3.500 7l8 3z" fill="#ff9a4a"/>' },
  found:   { by: 'queen', key: '', name: 'Found nest', icon: '<path d="M1 27Q5 13 15 13t14 14z" fill="#c98544"/><ellipse cx="15" cy="20" rx="5" ry="3" fill="#2b140a"/><path d="M9 10L8 2l4 3 3-4 3 4 4-3-1 8z" fill="#ffd23c"/>', does: `Dig a new nest where the queen stands. It costs ${EXILE.cost} food, or takes longer if you have less` },
  dig:     { by: 'any', key: '', name: 'Dig in', icon: '<path d="M1 27Q5 15 15 15t14 12z" fill="#c98544"/><path d="M11 15Q10 7 5 5M19 15Q20 7 25 5" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/><circle cx="11.500" cy="19" r="2" fill="#fff"/><circle cx="18.500" cy="19" r="2" fill="#fff"/>', does: 'Hide under the ground. Fighters burst out when an enemy comes close, and the first bite hits twice as hard' },
  hide:    { by: 'any', key: '', move: 'hide', icon: '<path d="M2 15q13-13 26 0-13 13-26 0z" fill="#d9c7f2"/><circle cx="15" cy="15" r="5" fill="#4a3350"/><path d="M4 26L26 4" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' },
  rallyF:  { by: 'nobody', key: '', name: 'Set fighter rally', icon: '<path d="M8 28V3" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M9 3l17 7-17 7z" fill="#3f7bff"/>', does: 'Pick where new fighters gather when they hatch' },
  rallyW:  { by: 'nobody', key: '', name: 'Set worker rally', icon: '<path d="M8 28V3" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M9 3l17 7-17 7z" fill="#ffd23c"/>', does: 'Pick where new workers go when they hatch. Pick food and they start on it' },
  retreat: { by: 'any', key: 'r', name: 'Retreat', icon: '<path d="M3 26Q6 13 15 13t12 13z" fill="#c98544"/><path d="M15 1v8m-4-4l4 4 4-4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>', does: 'Run home without stopping to fight' },
};
$('acts').lastChild.innerHTML = Object.entries(ACTS).map(([k, a]) => `<button data-act="${k}" aria-label="${a.name || MOVES[a.move].name}"><svg viewBox="0 0 30 30" aria-hidden="true">${a.icon}</svg><b>${a.name || MOVES[a.move].name}</b><kbd>${a.key.toUpperCase()}</kbd><i></i></button>`).join('');
const chosen = f => [...ui.selected].map(i => game.byId.get(i)).filter(a => a && (!f || f(a)));
function acts(n) {
  const c = game.colonies[PLAYER], all = chosen(), none = !all.length; $('acts').hidden = none && (phone || !c.chambers.den); if (ui.aim && !LOOSE.includes(ui.aim) && none !== /^rally/.test(ui.aim)) aimAt(false); if ($('acts').hidden) return;
  const fight = all.some(a => !hand(a.type)), only = !none && all.every(a => a.type === 'worker'); if (!none && ui.aim && !LOOSE.includes(ui.aim) && (ui.aim === 'powder' ? !n.flutter : ui.aim === 'patrol' ? only : fight)) aimAt(false);
  if (!only) ui.traps = false;
  const torn = only && !none && game.broken(PLAYER, all[0]), fish = ui.traps && game.beasts().some(q => q.kind !== 'flytrap');
  $('acts').style.bottom = phone ? '' : `${$('squad').offsetHeight + 30}px`;
  for (const b of $('acts').lastChild.children) {
    const k = b.dataset.act, a = ACTS[k], m = MOVES[a.move], d = BUILDS[k];
    b.hidden = ui.traps ? k !== 'traps' && (!TRAPS.includes(k) || (k === 'net' && !fish)) : TRAPS.includes(k) || none ? none ? a.by !== 'nobody' : true : (k === 'repair' && !torn) || (k === 'hide' && c.age < 2) || (k === 'dig' && all.every(q => UNITS[q.type].flies || q.type === 'queen')) || !(a.by === 'any' || (a.by === 'fighter' ? fight : a.by === 'worker' ? only : n[a.by])); if (b.hidden) continue;
    let need = '', off = false, p = 0; const up = k === 'dig' && all.filter(q => !UNITS[q.type].flies).every(q => q.order.kind === 'dug'); if (k === 'dig') put(b.children[1], up ? 'Come up' : 'Dig in'); if (k === 'traps') { put(b.children[1], ui.traps ? 'Back' : 'Traps'); b.classList.toggle('open', !!ui.traps); }
    if (d) { const pr = game.price(d), no = game.lack(PLAYER, pr); off = d.age > c.age || !!no; need = d.age > c.age ? `Grow into a ${AGES[d.age].name.toLowerCase()} first` : no || `${words(pr)}${k === 'wall' ? ' for each piece' : ''}`; }
    if (m) {
      const own = all.filter(q => m.by === 'any' || q.type === m.by), left = Math.max(0, Math.min(...own.map(q => (k === 'hide' ? q.shy : q.ready) || 0)) - game.time), locked = m.research && !c.research[m.research];
      off = locked || left > 0; p = locked ? 0 : left / m.cool * 100; need = locked ? `Research ${RESEARCH[m.research].name.toLowerCase()} first` : left ? `Ready in ${Math.ceil(left)} seconds` : 'Ready';
    }
    b.classList.toggle('off', !!off); b.lastChild.style.setProperty('--p', `${p}%`); b.setAttribute('aria-pressed', String(ui.aim === k));
    tip(b, up ? 'Come up' : a.name || m.name, a.key.toUpperCase(), up ? 'Climb back out of the ground' : a.does || (m || d).does, need, !off);
  }
}
const verb = () => (isTouch() ? 'Tap' : 'Click');
function setRally(who, p) {
  const c = game.colonies[PLAYER], t = at(p), food = who === 'rallyW' && t?.isFood, key = who === 'rallyW' ? 'workRally' : 'rally', them = who === 'rallyW' ? 'workers' : 'fighters'; play('order');
  if (t?.isNest && !t.id) { c[key] = null; toast(`New ${them} will ${who === 'rallyW' ? 'find their own work' : 'wait by the nest'}`); return; }
  c[key] = food ? { x: t.x, y: t.y, foodId: t.id } : game.free(p.x, p.y, 10); view.ping(p.x, p.y); toast(food ? `New workers will start on this ${t.kind === 'leaf' ? 'plant' : t.kind === 'raft' ? 'leaf' : 'food'}` : `New ${them} will gather here`);
}
function aimAt(what) { ui.aim = what; ui.plan = null; if (what) showSheet(''); }
function act(k) {
  if (mode !== 'play') return; const a = ACTS[k], ids = [...ui.selected]; let no = '';
  if (a.by === 'nobody') { if (ui.aim === k) aimAt(false); else { aimAt(k); toast(`${verb()} ${k === 'rallyW' ? 'food or ground for new workers' : 'where new fighters should gather'}. ${verb()} your nest to clear it`); } panel(); return; }
  const able = chosen(q => a.by === 'any' || (a.by === 'fighter' ? !hand(q.type) : q.type === a.by)); if (!able.length) { toast(`Select ${a.by === 'any' ? 'some ants' : a.by === 'weaver' ? 'a web spider' : a.by === 'popper' ? 'an exploding ant' : a.by === 'flutter' ? 'a butterfly' : `${a.by}s`} first`); return; }
  if (k === 'traps') { ui.traps = !ui.traps; if (ui.aim) aimAt(false); }
  else if (BUILDS[k]) {
    if (ui.aim === k) aimAt(false);
    else { const d = BUILDS[k], c = game.colonies[PLAYER]; no = d.age > c.age ? `Grow into a ${AGES[d.age].name.toLowerCase()} first` : game.lack(PLAYER, game.price(d)); if (!no) { aimAt(k); toast(k === 'wall' ? 'Drag across the ground to draw a wall'  : `${verb()} where the ${k === 'nest' ? 'new nest should go. Near food is best' : k === 'net' ? 'fish is. Workers set the trap at the edge of the water' : TRAPS.includes(k) ? 'trap should go. A path the enemy marches along is best' : 'tower should stand'}`); } }
  } else if (k === 'fight') { if (ui.aim === k) aimAt(false); else { aimAt(k); toast(`${verb()} where the workers should fight`); } }
  else if (k === 'found') { no = game.canSettle(PLAYER, able[0]); if (!no) { game.command(PLAYER, [able[0].id], { settle: true }); play('order'); toast('Your queen is digging. Keep her safe until the nest is ready'); } }
  else if (k === 'dig') { const L = able.filter(q => !UNITS[q.type].flies), up = L.every(q => q.order.kind === 'dug'); if (!up && !L.some(q => game.canDig(q))) no = 'The ground is too hard or wet to dig here'; else { game.command(PLAYER, L.map(q => q.id), { dig: up ? 'up' : 'in' }); play('order'); toast(up ? 'Up they come' : L.some(q => !hand(q.type)) ? 'Digging in. They burst out when an enemy comes close' : 'Digging in. They stay hidden until you call them up'); } }
  else if (k === 'repair') { game.command(PLAYER, ids, { repair: true }); play('order'); toast('Workers are off to repair'); }
  else if (k === 'patrol') { if (ui.aim === k) aimAt(false); else { aimAt(k); toast(`${verb()} the far end of the patrol`); } }
  else if (k === 'powder') { if (ui.aim === k) aimAt(false); else if (able.every(q => q.ready > game.time)) no = `Ready in ${Math.ceil(Math.min(...able.map(q => q.ready)) - game.time)} seconds`; else { aimAt(k); toast(`${verb()} where the powder should fall`); } }
  else if (a.move) { no = game.move(PLAYER, a.move, ids); if (!no) { play('power'); toast(MOVES[a.move].does); } }
  else { game.command(PLAYER, ids, { work: { gather: true }, hold: { hold: true }, retreat: { retreat: true } }[k]); play('order'); toast({ work: 'Back to gathering', hold: 'Holding this ground', retreat: 'Heading home' }[k]); }
  if (no) { play('no'); toast(no); } panel();
}
$('acts').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
// The spots a wall drawn from a to b would fill, or the one spot for a tower.
function plan(kind, a, b = a) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = kind === 'wall' ? Math.round(d / BUILD.gap) : 0; const c = game.colonies[PLAYER], pr = game.price(BUILDS[kind]); let food = c.food, leaves = c.leaves;
  const spots = Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (n ? (b.x - a.x) / d : 0) * BUILD.gap * i, y: a.y + (n ? (b.y - a.y) / d : 0) * BUILD.gap * i }));
  // A tower that just misses slides to the nearest free spot, so nobody has to hunt for it.
  if (kind === 'net') spots[0] = game.netSpot(PLAYER, b) || spots[0];
  else if (kind !== 'wall') for (let i = 0; i < 40 && (kind !== 'tower' ? /way/ : /way|nest/).test(game.canBuild(PLAYER, kind, spots[0].x, spots[0].y)); i++) spots[0] = { x: b.x + Math.cos(i * 2.4) * (8 + i * 1.6), y: b.y + Math.sin(i * 2.4) * (8 + i * 1.6) };
  for (const p of spots) { p.ok = food >= pr.food && leaves >= pr.leaves && !game.canBuild(PLAYER, kind, p.x, p.y); if (p.ok) { food -= pr.food; leaves -= pr.leaves; } }
  ui.plan = { kind, spots };
}
// Finishes whatever is being aimed. a and b are the ends of the drag.
function strike(a, b = a) {
  const k = ui.aim; if (k === 'rain') { cast('rain', b); return; }
  if (k === 'hole') { plan(k, b); const no = game.tunnel(PLAYER, ui.plan.spots[0]); if (no) { play('no'); toast(no); ui.plan = null; } else { play('order'); aimAt(false); toast('An earthworm is digging your tunnel'); } panel(); return; }
  if (/^rally/.test(k)) { setRally(k, b); aimAt(false); panel(); return; }
  if (k === 'fight') { game.command(PLAYER, [...ui.selected], { fight: true, x: b.x, y: b.y }); view.ping(b.x, b.y, true); play('order'); aimAt(false); toast('Workers are marching to fight'); panel(); return; }
  if (k === 'powder') { const no = game.powder(PLAYER, [...ui.selected], b); if (no) { play('no'); toast(no); } else { view.ping(b.x, b.y, true); play('order'); toast('Your butterfly is on its way'); } aimAt(false); panel(); return; }
  if (k === 'patrol') { game.command(PLAYER, [...ui.selected], { patrol: true, x: b.x, y: b.y }); view.ping(b.x, b.y); play('order'); aimAt(false); toast('On patrol'); panel(); return; }
  plan(k, k === 'wall' ? a : b, b); const no = game.build(PLAYER, k, ui.plan.spots, chosen(q => q.type === 'worker').map(q => q.id));
  if (no) { play('no'); toast(no); ui.plan = null; } else { play('order'); aimAt(false); toast(k === 'wall' ? 'Workers are on their way to build' : k === 'nest' ? 'Workers are building a new nest' : k === 'net' ? 'Workers are off to set the fish trap' : TRAPS.includes(k) ? 'Workers are off to set the trap' : 'Workers are building a tower'); } panel();
}

// ---------- chambers and research ----------
const STUDY_ICON = {
  blast: '<circle cx="20" cy="18" r="15.5" fill="none" stroke="#f39a12" stroke-width="2.4" stroke-dasharray="5 4"/><path d="M20 4l3 8 8-4-4 8 8 2-8 3 4 8-8-4-3 8-3-8-8 4 4-8-8-3 8-2-4-8 8 4z" fill="#ffc928"/><circle cx="20" cy="18" r="4.500" fill="#fff3b0"/>',
  attack: '<path d="M17 33Q4 26 5 9q9 6 13 16M23 33q13-7 12-24-9 6-13 16" fill="#f1d9a8"/>',
  armor: '<path d="M20 3l14 5v10q0 11-14 16Q6 29 6 18V8z" fill="#8fb8ff"/><path d="M20 3v31Q6 29 6 18V8z" fill="#5f8de0"/>',
  forage: '<circle cx="13" cy="23" r="8" fill="#a4cf4f"/><circle cx="26" cy="25" r="7" fill="#ffd23c"/><circle cx="21" cy="12" r="7" fill="#b24fc0"/>',
  legs: '<path d="M6 31q2-14 12-14M16 33q0-12 9-16M26 33q0-10 9-15" fill="none" stroke="#f0bf7d" stroke-width="4" stroke-linecap="round"/><path d="M4 8h13M2 14h9" stroke="#ffd23c" stroke-width="3" stroke-linecap="round"/>',
  cloak: '<path d="M3 18q17-17 34 0-17 17-34 0z" fill="#d9c7f2"/><circle cx="20" cy="18" r="6" fill="#4a3350"/><path d="M7 32L33 4" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>',
  venom: '<path d="M20 3q13 17 13 22a13 10 0 0 1-26 0Q7 20 20 3z" fill="#8fd61f"/><path d="M14 19l5 5m0-5l-5 5M22 19l5 5m0-5l-5 5" stroke="#24400a" stroke-width="2.400" stroke-linecap="round"/>',
  thorns: '<path d="M20 1l4 8 9-4-3 9 9 4-9 4 3 9-9-4-4 8-4-8-9 4 3-9-9-4 9-4-3-9 9 4z" fill="#e0a35c"/><circle cx="20" cy="18" r="7" fill="#8d5a30"/>',
  wings: '<ellipse cx="11" cy="13" rx="11" ry="6" transform="rotate(35 11 13)" fill="#fdf9ec"/><ellipse cx="29" cy="13" rx="11" ry="6" transform="rotate(-35 29 13)" fill="#fdf9ec"/><ellipse cx="20" cy="22" rx="4" ry="10" fill="#c98544"/>',
};
let tab = 'chambers';
function showTab(t) { tab = app.dataset.room = t; for (const b of $('tabs').children) b.setAttribute('aria-selected', String(b.dataset.tab === t)); for (const k of ['chambers', 'research', 'allies']) $(k).hidden = t !== k; }
// ---------- phones ----------
// The nest and the powers stay folded away, and open one at a time above the bar of thumb buttons.
function showSheet(k) {
  sheet = phone ? k : ''; app.dataset.sheet = sheet; for (const b of $('squad').querySelectorAll('[data-sheet]')) b.setAttribute('aria-expanded', String(b.dataset.sheet === sheet)); dock();
}
// How high whatever is open reaches, so the buttons and lessons above it move out of its way.
function dock() { if (!phone) return; const el = sheet ? $(sheet) : $('acts').hidden ? null : $('acts'), h = el ? el.offsetHeight : 0; app.style.setProperty('--dock', `${h}px`); }
// The button to press now to get at something: itself, or whatever opens the panel it is folded into.
function reach(q) {
  const el = q && document.querySelector(q); if (!phone || !el) return el; const opener = k => $('squad').querySelector(`[data-sheet=${k}]`);
  if ($('powers').contains(el)) return sheet === 'powers' ? el : opener('powers');
  if ($('nest').contains(el)) { if (sheet !== 'nest') return opener('nest'); const home = $('queen').contains(el) ? 'hatch' : el.closest('.rooms')?.id; return !home || home === tab ? el : $('tabs').querySelector(`[data-tab=${home}]`); }
  return el.offsetParent ? el : null;
}
function fit() {
  phone = small.matches; app.classList.toggle('phone', phone); $(phone ? 'eggs' : 'squad').insertBefore($('lean'), phone ? $('grow') : $('squad').querySelector('[data-sel=clear]'));
  if (phone !== (tab === 'hatch')) showTab(phone ? 'hatch' : 'chambers'); if (!phone) app.style.removeProperty('--dock'); [view.head, view.foot] = phone && mode !== 'menu' ? [50, 130] : [0, 0]; showSheet(''); pickKey = bandKey = '';
}
small.addEventListener('change', fit);
$('squad').addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b && mode === 'play') { if (ui.aim) aimAt(false); showSheet(sheet === b.dataset.sheet ? '' : b.dataset.sheet); panel(); } });
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { showTab(b.dataset.tab); panel(); } });
$('research').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || mode !== 'play') return; const k = b.dataset.learn, lv = game.colonies[PLAYER].research[k], no = game.learn(PLAYER, k); if (no) { play('no'); toast(no); } else { play('order'); toast(`Researching. ${RESEARCH[k].does[lv]}`); } panel(); });
// ---------- allies ----------
const PALS = Object.keys(UNITS).filter(k => UNITS[k].ally), WORM = '<svg viewBox="0 0 40 36" aria-hidden="true"><ellipse cx="20" cy="27" rx="17" ry="8" fill="#c98544"/><ellipse cx="20" cy="27" rx="11" ry="5" fill="#1d0d05"/><path d="M20 27Q22 14 15 10T22 3" fill="none" stroke="#e58f92" stroke-width="8" stroke-linecap="round"/></svg>';
function allies(c) {
  for (const b of $('allies').children) {
    const k = b.dataset.ally, worm = k === 'hole', u = worm ? BUILDS.hole : UNITS[k], need = worm ? u.age : u.needsAge, most = worm ? u.max / 2 : u.max, cost = worm ? u.cost : game.cost(PLAYER, k);
    const have = worm ? game.builds.filter(q => !q.team && q.kind === 'hole').length / 2 : game.count(PLAYER, k), eggs = worm ? 0 : c.queue.filter(q => q.type === k).length, old = need > c.age, full = have + eggs >= most, dry = u.needs && !c.chambers[u.needs], shut = u.prize && !game.prizes.includes(k), can = !shut && !old && !dry && !full && c.food >= cost;
    b.classList.toggle('dug', have > 0); b.classList.toggle('can', can); b.classList.toggle('aim', worm && ui.aim === 'hole'); [...b.querySelectorAll('i')].forEach((p, i) => p.classList.toggle('on', i < have));
    put(b.lastChild, shut ? match.daily ? 'Not in dailies' : `Win garden ${REWARDS.findIndex(r => r.key === k) + 1}` : old ? `Needs ${AGES[need].name.toLowerCase()}` : dry ? 'Needs acid pit' : eggs ? 'On its way' : full ? 'Full' : `${cost} food`);
    tip(b, u.name, '', u.does, shut ? match.daily ? 'Not in the daily challenge, which is the same for everyone' : `${howTo(k)} in the campaign to unlock it` : old ? `Grow into a ${AGES[need].name.toLowerCase()} first` : dry ? 'Dig an acid pit first' : full ? `You have all ${most > 1 ? most : 'you can keep'}` : can ? 'Ready' : `Needs ${Math.ceil(cost - c.food)} more food`, can);
  }
  tip($('tabs').children[2], 'Bugs', '', 'Bigger bugs to hatch for your colony and army', c.age ? 'Ready to hatch' : 'Grow into a mound first', !!c.age);
}
$('allies').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || mode !== 'play') return; const k = b.dataset.ally, c = game.colonies[PLAYER];
  if (k !== 'hole') { const shut = UNITS[k].prize && !game.prizes.includes(k), no = shut ? match.daily ? 'The daily challenge is the same for everyone, so this one stays home' : `${howTo(k)} in the campaign to unlock it` : game.hatch(PLAYER, k); play(no ? 'no' : 'order'); toast(no || `${UNITS[k].name} on its way. ${UNITS[k].does}`); panel(); return; }
  const d = BUILDS.hole, no = d.age > c.age ? `Grow into a ${AGES[d.age].name.toLowerCase()} first` : game.builds.filter(q => !q.team && q.kind === 'hole').length >= d.max ? 'You can have 2 tunnels at once' : c.food < d.cost ? `Need ${d.cost} food` : '';
  if (no) { play('no'); toast(no); } else { aimAt(ui.aim === 'hole' ? false : 'hole'); if (ui.aim) toast(`${verb()} where the tunnel should come out. Drag the map to look further away`); } panel();
});
function studies(c) {
  for (const b of $('research').children) {
    const k = b.dataset.learn, d = RESEARCH[k], lv = c.research[k], now = c.study?.key === k, full = lv >= d.cost.length, old = d.age[lv] > c.age, den = !c.chambers.den, lost = d.rules && c.research[d.rules], pr = full ? null : game.price(d, lv), short = full ? '' : game.lack(PLAYER, pr), can = !c.study && !full && !old && !lost && !den && !short;
    b.classList.toggle('dug', lv > 0); b.classList.toggle('now', now); b.classList.toggle('can', can); if (now) b.style.setProperty('--p', c.study.t / c.study.total * 100 + '%');
    [...b.querySelectorAll('i')].forEach((p, i) => p.classList.toggle('on', i < lv));
    cost(b.lastChild, now ? 'Researching' : full ? 'Done' : lost ? 'Not chosen' : den ? 'Needs soldier den' : old ? `Needs ${AGES[d.age[lv]].name.toLowerCase()}` : pr);
    tip(b, full ? d.name : `${d.name}, level ${lv + 1}`, '', d.does[Math.min(lv, d.does.length - 1)], full ? 'Fully researched' : lost ? `You chose ${RESEARCH[d.rules].name.toLowerCase()} instead` : now ? 'Researching now' : den ? 'Dig a soldier den first' : old ? `Grow into a ${AGES[d.age[lv]].name.toLowerCase()} first` : c.study ? 'Already researching something' : can ? 'Ready to research' : short, can || full);
  }
  allies(c);
  $('tabs').children[0].classList.toggle('busy', !!c.dig); $('tabs').children[1].classList.toggle('busy', !!c.study);
  tip($('tabs').children[0], 'Chambers', '', 'Rooms you dig in the nest', c.dig ? 'Digging now' : 'Your diggers are free', true); tip($('tabs').children[1], 'Research', '', 'Lasting improvements for every ant, alive now or hatched later', c.study ? 'Researching now' : 'Nothing being researched', true);
}
function bugPictures() { for (const b of $('allies').children) if (b.dataset.ally !== 'hole') { const k = b.dataset.ally, s = { champion: 150, weaver: 205, rhino: 200, bomber: 235, popper: 260, scorpion: 220, croaker: 200, drake: 190, blinker: 230 }[k] || 330, g = b.firstChild.getContext('2d'); g.clearRect(0, 0, 150, 110); g.drawImage(allySprite(k, PLAYER), 75 - s / 2, 55 - s / 2, s, s); } }
function buildNest() {
  $('research').innerHTML = Object.entries(RESEARCH).map(([k, d]) => `<button data-learn="${k}"><svg viewBox="0 0 40 36" aria-hidden="true">${STUDY_ICON[k]}</svg><b>${d.name}</b><span class="pips">${d.cost.map(() => '<i></i>').join('')}</span><small></small></button>`).join(''); showTab(phone ? 'hatch' : 'chambers'); showSheet('');
  $('hatchery').innerHTML = Object.entries(HOT).map(([k, t]) => `<button data-hatch="${t}"><canvas width="186" height="126"></canvas><b>${UNITS[t].name}</b><em></em><small></small></button>`).join('');
  for (const b of $('hatchery').children) { const g = b.firstChild.getContext('2d'); g.translate(93, 63); }
  // Tamed creatures only take up room once you have them.
  const pals = PALS.filter(k => !tamed.includes(k) || game.prizes.includes(k)); $('allies').classList.toggle('many', pals.length > 11);
  $('allies').innerHTML = [...pals, 'hole'].map(k => `<button data-ally="${k}">${k === 'hole' ? WORM : '<canvas width="150" height="110"></canvas>'}<b>${k === 'hole' ? 'Earthworm' : UNITS[k].name}</b><span class="pips">${'<i></i>'.repeat(k === 'hole' ? 2 : UNITS[k].max)}</span><small></small></button>`).join('');
  bugPictures();
  lookKey = ''; eggsKey = '';
  $('powers').innerHTML = Object.entries(CAST).map(([k, p]) => `<button data-power="${p}" aria-label="${POWERS[p].name}"><svg viewBox="0 0 30 30" aria-hidden="true">${POWER_ICON[p]}</svg><b>${{ frenzy: 'Rally', alarm: 'Alarm', brood: 'Hatch', rain: 'Rain' }[p]}</b><i></i><span></span></button>`).join('');
  $('chambers').innerHTML = Object.entries(CHAMBERS).map(([k, c]) => `<button data-dig="${k}"><svg viewBox="0 0 40 36" aria-hidden="true">${ICON[k]}</svg><b>${c.name}</b><span class="pips">${c.cost.map(() => '<i></i>').join('')}</span><small></small></button>`).join('');
}
const put = (el, v) => { if (el.textContent !== v || el.costs) { el.textContent = v; el.costs = ''; } };
// A price in words, and the same drawn small: plain words for one resource, two little pictures for both.
const words = p => [p.food && `${p.food} food`, p.leaves && `${p.leaves} leaves`].filter(Boolean).join(' and ');
const cost = (el, p) => {
  if (typeof p === 'string') { put(el, p); return; } if (!p.food || !p.leaves) { put(el, words(p)); return; }
  const c = game.colonies[PLAYER], k = [p.food, p.leaves, c.food < p.food, c.leaves < p.leaves].join(); if (el.costs === k) return; el.costs = k;
  el.innerHTML = `<span class="price" role="img" aria-label="${words(p)}"><i class="food${c.food < p.food ? ' no' : ''}">${p.food}</i><i class="leaf${c.leaves < p.leaves ? ' no' : ''}">${p.leaves}</i></span>`;
};
let lookKey = '';
// Hatch buttons show ants as they will really look, upgrades included.
function portraits(c) {
  const key = [c.age, c.chambers.den, c.chambers.acid].join(); if (key === lookKey) return; lookKey = key;
  for (const b of $('hatchery').children) { const t = b.dataset.hatch, g = b.firstChild.getContext('2d'), s = t === 'major' ? 215 : 262; g.clearRect(-93, -63, 186, 126); g.drawImage(antSprite(t, PLAYER, 0, c.age, t === 'spitter' ? c.chambers.acid : t === 'worker' ? 1 : c.chambers.den), -s / 2, -s / 2, s, s); }
}
let rate = { t: 0, was: 0, v: 0 }, eggsKey = '';
function panel() {
  const c = game.colonies[PLAYER];
  put($('food'), String(Math.floor(c.food))); put($('leaves'), String(Math.floor(c.leaves))); const green = game.foods.some(f => f.kind === 'leaf'); $('leafstat').hidden = $('lean').hidden = !green; $('leafstat').classList.toggle('low', green && c.leaves < 40 && c.food > 120);
  put($('lean').children[1], LEAN[c.lean][0]); $('lean').dataset.lean = c.lean; tip($('lean'), LEAN[c.lean][1], '', `${LEAN[c.lean][2]}. ${verb()} to change`);
  if (game.time - rate.t >= 6) { rate.v = (c.stats.gathered - rate.was) / (game.time - rate.t) * 60; rate.t = game.time; rate.was = c.stats.gathered; put($('rate'), `+${Math.round(rate.v)}/min`); put($('leafrate'), `+${Math.round((c.stats.leaves - (rate.leaf || 0)) / 6 * 60)}/min`); rate.leaf = c.stats.leaves; }
  for (const b of $('hatchery').children) {
    const u = UNITS[b.dataset.hatch], old = u.needsAge > c.age, locked = old || u.needs && !c.chambers[u.needs]; b.classList.toggle('off', !!locked || c.food < u.cost);
    put(b.lastChild, old ? `Needs ${AGES[u.needsAge].name.toLowerCase()}` : locked ? `Needs ${CHAMBERS[u.needs].name.toLowerCase()}` : `${game.cost(PLAYER, b.dataset.hatch)} food`); 
    const have = game.count(PLAYER, b.dataset.hatch); put(b.children[2], have ? String(have) : '');
    const cost = game.cost(PLAYER, b.dataset.hatch), full = game.pop(PLAYER) >= game.cap(PLAYER);
    tip(b, u.name, Object.keys(HOT).find(k => HOT[k] === b.dataset.hatch).toUpperCase(), { worker: 'Finds food and carries it home by itself', soldier: 'A tough close fighter. The core of any army', spitter: 'Shoots acid from range. Fragile, but best against beetles and wasps', major: 'Huge, slow and very hard to kill' }[b.dataset.hatch],
      old ? `Grow into a ${AGES[u.needsAge].name.toLowerCase()} first` : locked ? `Dig ${u.needs === 'den' ? 'a soldier den' : 'an acid pit'} first` : full ? 'The nest is full. Dig a larder' : c.food < cost ? `Needs ${Math.ceil(cost - c.food)} more food` : 'Ready. Hold Shift for five', !locked && !full && c.food >= cost);
  }
  const q = c.queue, key = q.map(e => e.type).join(); put($('egglabel'), q.length ? 'Hatching' : 'No eggs yet');
  if (key !== eggsKey) { eggsKey = key; $('egglist').innerHTML = q.map(e => `<button class="${e.type}" title="Cancel the last egg" aria-label="${UNITS[e.type].name} egg. Click to cancel the last egg"></button>`).join(''); }
  game.bases(PLAYER).forEach((_, i) => { if (q[i] && $('egglist').children[i]) $('egglist').children[i].style.setProperty('--p', Math.round(q[i].t * 100) + '%'); });
  for (const b of $('powers').children) {
    const k = b.dataset.power, p = POWERS[k], left = Math.max(0, c.ready[k] - game.time), old = p.age > c.age, hot = Object.keys(CAST).find(h => CAST[h] === k).toUpperCase();
    b.classList.toggle('can', !old && !left); b.classList.toggle('aim', k === 'rain' && ui.aim === 'rain'); b.children[2].style.setProperty('--p', left / p.cool * 100 + '%');
    put(b.lastChild, left ? String(Math.ceil(left)) : ''); tip(b, p.name, hot, p.does, old ? `Grow into a ${AGES[p.age].name.toLowerCase()} first` : left ? `Ready in ${Math.ceil(left)} seconds` : 'Ready', !old && !left);
  }
  portraits(c);
  const next = AGES[c.age + 1], growing = c.dig?.key === 'age', gb = $('grow');
  put(gb, growing ? `Growing into a ${next.name.toLowerCase()}` : next ? `Grow into a ${next.name.toLowerCase()}: ${next.cost} food` : 'Great hill'); tip(gb, next ? `Grow into a ${next.name.toLowerCase()}` : 'Great hill', '', next ? next.gains : 'Your colony is fully grown', !next ? '' : growing ? 'On its way' : !c.chambers.den ? 'Dig a soldier den first' : c.dig ? 'Your diggers are busy' : c.food < next.cost ? `Needs ${Math.ceil(next.cost - c.food)} more food` : 'Ready', !!next && !c.dig && !!c.chambers.den && c.food >= next.cost);
  gb.disabled = !next; gb.classList.toggle('now', growing); gb.classList.toggle('can', !!next && !c.dig && !!c.chambers.den && c.food >= next.cost); if (growing) gb.style.setProperty('--p', c.dig.t / c.dig.total * 100 + '%');
  for (const b of $('chambers').children) {
    const k = b.dataset.dig, d = CHAMBERS[k], lv = c.chambers[k], now = c.dig?.key === k, full = lv >= d.cost.length, old = d.age[lv] > c.age, pr = full ? null : game.price(d, lv), short = full ? '' : game.lack(PLAYER, pr);
    b.classList.toggle('dug', lv > 0); b.classList.toggle('now', now); b.classList.toggle('can', !c.dig && !full && !old && !short);
    if (now) b.style.setProperty('--p', c.dig.t / c.dig.total * 100 + '%');
    [...b.querySelectorAll('i')].forEach((p, i) => p.classList.toggle('on', i < lv)); cost(b.lastChild, now ? 'Digging' : full ? 'Done' : old ? `Needs ${AGES[d.age[lv]].name.toLowerCase()}` : pr); tip(b, full ? d.name : `${d.name}, level ${lv + 1}`, '', full ? 'Fully dug' : d.does[lv], full ? '' : now ? 'Digging now' : old ? `Grow into a ${AGES[d.age[lv]].name.toLowerCase()} first` : c.dig ? 'Your diggers are busy' : short || 'Ready to dig', !full && !old && !c.dig && !short);
  }
  studies(c);
  // selection
  for (const id of ui.selected) if (!game.byId.has(id)) ui.selected.delete(id);
  const n = {}; for (const id of ui.selected) { const t = game.byId.get(id).type; n[t] = (n[t] || 0) + 1; }
  picked(n); bands();
  const sq = k => $('squad').querySelector(`[data-sel=${k}]`), army = game.ants.filter(a => a.team === PLAYER && !hand(a.type) && a.type !== 'queen').length, hands = game.count(PLAYER, 'worker');
  sq('clear').hidden = !ui.selected.size && !(phone && ui.aim); put(sq('clear').firstChild, phone && ui.aim ? 'Cancel' : 'Deselect'); acts(n); dock();
  const par = GARDENS[match.garden]?.par || match.par; put($('clock').children[1], clock(game.time)); put($('clock').children[2], par ? `of ${par}:00` : ''); $('clock').classList.toggle('late', !!par && game.time > par * 60); tip($('clock'), 'Match clock', '', par ? `Win before ${par}:00 to earn the speed star` : 'How long this match has lasted. It stops while the game is paused');
  headcount(army, hands);
  put(sq('fighters').children[1], String(army)); put(sq('workers').children[1], String(hands));
  sq('fighters').setAttribute('aria-pressed', String(army > 0 && ui.selected.size === army && !n.worker)); sq('workers').setAttribute('aria-pressed', String(hands > 0 && ui.selected.size === hands && n.worker === hands));
  tip(sq('fighters'), 'All fighters', 'F', `Selects your whole army. Then ${isTouch() ? 'tap' : 'click'} where they should go`); tip(sq('workers'), 'All workers', 'G', 'Selects every worker. You rarely need to: they find food by themselves');
  tip($('foodstat'), 'Food', '', 'Pays for eggs, bugs and digging. The green number is what your workers bring in each minute'); tip($('leafstat'), 'Leaves', '', 'Pay for walls, towers, new nests, research and bigger chambers. Workers cut them from leafy plants, which grow back. The richest plants are in the middle of the map');
  const seat = game.seat(PLAYER), hp = seat.hp / seat.maxHp; put($('health'), `${Math.ceil(hp * 100)}%`); $('home').classList.toggle('low', hp < 0.5); app.classList.toggle('hurt', hp <= 0.995); $('home').classList.toggle('full', hp > 0.995); if (c.out) tip($('home'), 'Queen\'s health', '', 'If your queen dies, you lose. Get her somewhere safe and found a new nest'); else tip($('home'), 'Nest health', '', c.fled ? 'If this reaches zero, you lose. Your queen cannot escape twice' : 'If this reaches zero, your queen has to flee. It heals slowly when nobody is attacking, and workers can repair it');
  // A bar for each rival still standing whose nest you have found.
  let seen = 0; const dye = crowd() && wear(); game.colonies.slice(1).forEach((f, i) => { const b = $('foebar').children[i], on = mode === 'play' && !f.dead && (f.out || game.knows(PLAYER, f.x, f.y)), s = game.seat(f.id); if (on) seen++; b.hidden = !on; b.style.setProperty('--p', `${s.hp / s.maxHp * 100}%`); if (dye) b.style.setProperty('--c', TEAMS[dye[i + 1]].dot); }); $('foebar').hidden = !seen;
  const [say, at] = goal(c); put($('goal').firstChild, say); $('goal').hidden = !say || coach.on;
  coach.update(game, isTouch(), phone, reach); if (!coach.on) coach.light(at && match.level !== 'hard' ? reach(at) : null);
  if (tipOn && !tipOn.isConnected) hideTip();
}
// Who the colony is made of, and what the workers are busy with.
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, listed = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '');
function headcount(army, hands) {
  const c = game.colonies[PLAYER], own = mine(a => a.type !== 'queen'), by = {}, job = { food: 0, leaves: 0, building: 0, other: 0 }, eggs = c.queue.length, help = own.filter(a => a.type === 'bee' || a.type === 'fly').length;
  for (const a of own) {
    by[a.type] = (by[a.type] || 0) + 1; if (a.type !== 'worker') continue; const o = a.order, f = o.foodId && game.byId.get(o.foodId);
    job[o.kind === 'build' ? 'building' : o.kind !== 'gather' ? 'other' : (a.carry ? a.carryKind : f?.kind) === 'leaf' ? 'leaves' : 'food']++;
  }
  put($('workers'), String(hands)); put($('army'), String(army)); put($('pop'), `${game.pop(PLAYER)}/${game.cap(PLAYER)}`); $('popstat').classList.toggle('low', game.pop(PLAYER) >= game.cap(PLAYER));
  tip($('workstat'), 'Workers', '', hands ? `${listed([job.food && `${job.food} on food`, job.leaves && `${job.leaves} on leaves`, job.building && `${job.building} building`, job.other && `${job.other} following your orders`].filter(Boolean))}.${help ? ` ${many(help, 'bee or fly helps', 'bees and flies help')} too` : ''}` : 'None left. Hatch some, or no food will come in');
  tip($('armystat'), 'Army', '', army ? listed(Object.keys(by).filter(k => !hand(k)).sort((a, b) => by[b] - by[a]).map(k => many(by[k], UNITS[k].name.toLowerCase(), k === 'firefly' ? 'fireflies' : k === 'flutter' ? 'butterflies' : k === 'champion' ? 'mantises' : k === 'drake' ? 'dragonflies' : undefined))) : 'No fighters yet');
  tip($('popstat'), 'Room in the nest', '', `${many(hands, 'worker')}, ${army} in the army${help ? `, ${many(help, 'bee or fly', 'bees and flies')}` : ''}${eggs ? ` and ${many(eggs, 'egg')}` : ''}. Larders and new nests make more room`);
}
const plural = t => ({ firefly: 'fireflies', flutter: 'butterflies', champion: 'mantises', fly: 'flies', drake: 'dragonflies' })[t] || `${UNITS[t].name.toLowerCase()}s`;
// What is selected, one button for each kind, and a button that saves it all under a number.
let pickKey = '', bandKey = '';
const spare = () => [1, 2, 3, 4, 5, 6, 7, 8, 9].find(k => !band(k).length) || 9;
const band = k => (groups[k] || []).map(i => game.byId.get(i)).filter(a => a && a.team === PLAYER);
function picked(n) {
  const kinds = Object.entries(n), high = chosen().filter(a => game.high(a)).length * 2 > ui.selected.size, saved = Object.keys(groups).some(k => { const l = band(k); return l.length === ui.selected.size && l.every(a => ui.selected.has(a.id)); }), save = kinds.length && !saved ? spare() : 0;
  const said = ([t, k]) => ` ${k > 1 ? plural(t) : UNITS[t].name.toLowerCase()}`, count = () => kinds.forEach((q, i) => { const b = $('picked').children[i]; put(b.firstChild, String(q[1])); put(b.lastChild, said(q)); });
  const key = JSON.stringify([kinds.map(q => q[0]), high, save, phone]); if (key === pickKey) { count(); return; } pickKey = key; const many = kinds.length > 1; // counts change in place, so a tap is never lost to a redraw
  $('picked').innerHTML = kinds.map(([t, k]) => `<button data-only="${t}"${many ? '' : ' disabled'}><b>${k}</b><span>${said([t, k])}</span></button>`).join('') + (save ? `<button data-save="${save}">Save as group ${save}<kbd>Shift ${save}</kbd></button>` : '') + (high ? '<span>On high ground</span>' : '');
  for (const b of $('picked').querySelectorAll('[data-only]')) if (many) tip(b, `Only the ${plural(b.dataset.only)}`, '', 'Keeps these selected and lets the others go'); const s = $('picked').querySelector('[data-save]'); if (s) tip(s, `Save as group ${save}`, '', `Then press ${phone ? 'its button on the left' : `${save}, or its button below`}, to select them again. You can save up to nine groups`);
}
// On a phone the fighters you have also get a button for each kind, once there are two kinds or more.
const ARMS = { ...Object.fromEntries(['soldier', 'spitter', 'major'].map(t => [t, () => mine(a => a.type === t)])), bugs: () => mine(a => UNITS[a.type].ally && !hand(a.type)) };
function bands() {
  const kinds = phone ? Object.keys(ARMS).map(k => [k, ARMS[k]()]).filter(([, a]) => a.length) : [], saved = Object.keys(groups).map(k => [k, band(k)]).filter(([, a]) => a.length), l = [...(kinds.length > 1 ? kinds : []), ...saved], c = game.colonies[PLAYER];
  const now = a => a.length === ui.selected.size && a.every(u => ui.selected.has(u.id)), key = l.map(([k, a]) => (ARMS[k] ? `${k} ${k === 'bugs' ? a[0].type : ''}` : k)).join() + c.age;
  if (key !== bandKey) {
    bandKey = key; $('bands').innerHTML = l.map(([k]) => (ARMS[k] ? `<button data-kind="${k}"><canvas width="96" height="72"></canvas><em></em></button>` : `<button data-band="${k}"><kbd>${k}</kbd><em></em></button>`)).join('');
    for (const b of $('bands').querySelectorAll('[data-kind]')) { const t = b.dataset.kind, bug = t === 'bugs', s = bug ? 170 : t === 'major' ? 125 : 150, g = b.firstChild.getContext('2d'); g.drawImage(bug ? allySprite(ARMS.bugs()[0].type, PLAYER) : antSprite(t, PLAYER, 0, c.age, t === 'spitter' ? c.chambers.acid : c.chambers.den), 48 - s / 2, 36 - s / 2, s, s); }
  }
  l.forEach(([k, a], i) => {
    const b = $('bands').children[i], name = k === 'bugs' ? 'Bugs' : ARMS[k] ? `All ${plural(k)}` : `Group ${k}`; put(b.lastChild, String(a.length)); b.setAttribute('aria-pressed', String(now(a))); b.setAttribute('aria-label', `${name}, ${a.length}`);
    tip(b, name, ARMS[k] ? '' : k, `${listed(Object.entries(a.reduce((s, q) => ({ ...s, [q.type]: (s[q.type] || 0) + 1 }), {})).map(([t, n]) => `${n} ${n > 1 ? plural(t) : UNITS[t].name.toLowerCase()}`))}. Press twice to jump to them`);
  });
}
// The action buttons sit on top of the squad buttons, however many rows those take.
new ResizeObserver(() => $('acts').style.setProperty('--bands', `${Math.min(0, 42 - $('squad').offsetHeight)}px`)).observe($('squad'));
function saveBand(k) { if (mode !== 'play') return; const l = [...ui.selected]; if (l.length) groups[k] = l; else delete groups[k]; play('order'); toast(l.length ? `Saved as group ${k}. ${phone ? `Tap ${k} on the left` : `Press ${k}`} to select them again` : `Group ${k} cleared`); panel(); }
function callBand(k) { const l = band(k); if (!l.length) { toast(`No group ${k} yet. Select some ants and press Shift ${k}`); return; } select(l); if (again.k === k && performance.now() - again.t < 450) visit(l); again = { k, t: performance.now() }; }
$('picked').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || mode !== 'play') return; if (b.dataset.save) saveBand(b.dataset.save); else select(chosen(a => a.type === b.dataset.only)); });
$('bands').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || mode !== 'play') return; if (!b.dataset.kind) { callBand(b.dataset.band); return; } const l = ARMS[b.dataset.kind](), was = b.getAttribute('aria-pressed') === 'true'; select(l); if (was) visit(l); });
const n0 = () => chosen().length > 0 && chosen().every(a => a.type === 'worker');
// What to do next, and the button that does it.
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function goal(c) {
  if (mode !== 'play') return [''];
  const f = game.ants.filter(a => a.team === PLAYER && !hand(a.type)).length, w = game.count(PLAYER, 'worker'), left = game.foes(PLAYER), foe = left.find(q => q.out) || left.filter(q => game.knows(PLAYER, q.x, q.y)).sort((a, b) => far(a, c) - far(b, c))[0] || left[0] || c, full = game.pop(PLAYER) >= game.cap(PLAYER), Q = c.out && game.queen(PLAYER);
  if (Q) return Q.order.kind === 'settle' ? ['Protect your queen while she digs a new nest'] : game.canSettle(PLAYER, Q) ? ['Lead your queen to open ground, away from the enemy'] : ['Found a new nest here, or lead your queen somewhere safer', ui.selected.has(Q.id) ? '[data-act=found]' : null];
  if (foe.out) return [`Hunt down the ${tag(foe.id)} queen. The crown on the map shows where she is`];
  if (w < 10 && game.time < 150 && !c.chambers.den) return [`Hatch workers to bring in food (${w} of 10)`, c.food >= 10 ? '[data-hatch=worker]' : null];
  if (!c.chambers.den) return c.dig?.key === 'den' ? ['Your soldier den is being dug'] : ['Dig a soldier den', c.food >= 60 ? '[data-dig=den]' : null];
  if (game.time > 240 && w < 8 && !full) return [w ? `Only ${many(w, 'worker')} left. Hatch more` : 'No workers left. Hatch some', c.food >= 10 ? '[data-hatch=worker]' : null];
  if (game.time > 200 && c.leaves < 40 && c.food > 150 && c.lean !== 'leaves' && !$('lean').hidden) return ['Running low on leaves. Ask your workers for more', '#lean'];
  if (c.dig?.key === 'age') return [`Growing into a ${AGES[c.age + 1].name.toLowerCase()}`];
  if (full && c.chambers.larder < 4 && c.dig?.key !== 'larder') return ['Your nest is full. Dig a larder for more room', '[data-dig=larder]'];
  if (f < 6 && game.time < 420) return [`Raise fighters before ${crowd() ? 'your rivals' : `the ${KINDS[foe.kind].name}`} attack (${f} of 6)`, c.food >= 30 ? '[data-hatch=soldier]' : null];
  if (c.age < 1) return ['Grow into a mound to unlock stronger ants', c.food >= AGES[1].cost && !c.dig ? '#grow' : null];
  if (!c.study && !Object.values(c.research).some(Boolean)) return ['Open Research and make your fighters stronger', !game.lack(PLAYER, game.price(RESEARCH.attack)) ? (tab === 'research' ? '[data-learn=attack]' : '[data-tab=research]') : null];
  if (!game.ants.some(a => !a.team && UNITS[a.type].ally) && !c.queue.some(q => UNITS[q.type].ally)) return ['Open Bugs and hatch one for your colony', c.food >= 90 ? (tab === 'allies' ? '[data-ally=bee]' : '[data-tab=allies]') : null];
  if (f >= 8 && game.posts.length && !game.posts.some(p => p.owner === PLAYER)) return ['Send some fighters to hold an aphid farm, a green diamond on the map'];
  if (!game.lack(PLAYER, game.price(BUILDS.nest)) && game.bases(PLAYER).length < 2 && !game.builds.some(b => !b.team && b.kind === 'nest')) return ['Enough leaves for a new nest. Select workers and build a new nest beside far-off food', n0() ? '[data-act=nest]' : '[data-sel=workers]'];
  if (!game.knows(PLAYER, foe.x, foe.y)) return [crowd() ? 'Find a rival nest, in one of the other corners' : `Find the ${tag(foe.id)} nest, in the far corner`];
  return [`Destroy the ${tag(foe.id)} nest${left.length > 1 ? `. ${many(left.length, 'rival')} left` : ''}`];
}
let toastT = 0;
let toastAt = null;
// at: a place on the map the player can jump to from the message.
function toast(msg, bad, at = null) { const t = $('toast'); put(t.firstChild, msg); t.hidden = !msg; t.classList.toggle('bad', !!bad); t.lastChild.hidden = !at; toastAt = at; toastT = at ? 5.5 : 3.2; }
$('toast').lastChild.addEventListener('click', () => { if (toastAt) { view.cam.x = toastAt.x; view.cam.y = toastAt.y; view.clampCam(); } });
function hatch(type, n = 1) { if (mode !== 'play') return; let no = ''; for (let i = 0; i < n; i++) { no = game.hatch(PLAYER, type); if (no) { if (!i) { toast(no); play('no'); } break; } } if (!no) play('order'); panel(); }
$('hatchery').addEventListener('click', e => { const b = e.target.closest('button'); if (b) hatch(b.dataset.hatch, e.shiftKey ? 5 : 1); });
$('grow').addEventListener('click', () => { if (mode !== 'play') return; const no = game.advance(PLAYER); if (no) { play('no'); toast(no); } else { play('order'); toast(AGES[game.colonies[PLAYER].age + 1].gains); } panel(); });
let bannerT = 0;
function banner(title, text) { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.firstChild.textContent = title; b.lastChild.textContent = text; b.hidden = false; bannerT = 4.2; }
$('egglist').addEventListener('click', () => { if (mode === 'play') { game.cancelHatch(PLAYER); panel(); } });
$('chambers').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || mode !== 'play') return; const k = b.dataset.dig, lv = game.colonies[PLAYER].chambers[k], no = game.dig(PLAYER, k); if (no) { play('no'); toast(no === 'Fully dug' ? no : `${no}. ${CHAMBERS[k].name}: ${CHAMBERS[k].does[lv].toLowerCase()}`); } else { play('order'); toast(`Digging. ${CHAMBERS[k].does[lv]}`); } panel(); });

// ---------- selecting and ordering ----------
const mine = f => game.ants.filter(a => a.team === PLAYER && f(a));
const select = (list, add) => { if (!add) ui.selected.clear(); for (const a of list) ui.selected.add(a.id); if (list.length) showSheet(''); panel(); };
function squad(what) {
  if (mode !== 'play') return; if (phone && what === 'clear' && ui.aim) { aimAt(false); panel(); return; }
  if (phone && what !== 'clear' && !ui.aim && !sheet && $('squad').querySelector(`[data-sel=${what}]`).getAttribute('aria-pressed') === 'true') { visit(chosen()); return; } // a second tap jumps to them
  if (what === 'fighters') { const l = mine(a => !hand(a.type) && a.type !== 'queen'); select(l); if (l.length) coach.seen && (coach.seen.army = true); toast(l.length ? `${isTouch() ? 'Tap' : 'Click'} where they should go` : 'No fighters yet'); }
  if (what === 'workers') select(mine(a => a.type === 'worker'));
  if (what === 'clear') select([]);
}
const TROUBLES = { bird: 'A bird is circling! Spread out, dig in or hide beside a rock. Your nest is safe', glass: 'Someone has a magnifying glass! Keep moving, away from the hot spot. Your nest is out of its reach', steps: 'Someone is walking through! Keep out of the shadows on the ground. Your nest is safe', snow: 'A snowman is throwing snowballs! Your nest is out of range. Send fighters and you can destroy him', burst: 'The ground is cracking! Lava bursts out where it glows. Your nest is safe', spray: 'Bug spray! Clear the marked lane and stay out of the clouds. Your nest is safe', mower: 'Lawn mower! Get off the marked strip before it comes through. Your nest is safe', ufo: 'A flying saucer! Whoever stays in its light too long is taken. Your nest is safe', meteor: 'Meteors! Keep away from the shadows on the ground. Your nest is safe' };
// What workers should bring home more of.
const LEAN = { even: ['Food and leaves', 'Workers fetch both', 'Workers split themselves between food and leaves'], food: ['More food', 'More food', 'Nearly every worker fetches food'], leaves: ['More leaves', 'More leaves', 'Most workers cut leaves'] };
$('lean').addEventListener('click', () => { if (mode !== 'play') return; const c = game.colonies[PLAYER]; c.lean = { even: 'leaves', leaves: 'food', food: 'even' }[c.lean]; play('order'); toast(LEAN[c.lean][2]); panel(); });
$('squad').addEventListener('click', e => { const b = e.target.closest('[data-sel]'); if (b) squad(b.dataset.sel); });
function at(p, pad = 6, only = null) {
  let best = null, bd = 1e9; pad /= view.cam.z;
  for (const a of game.ants) { if (only && !only(a)) continue; if (a.team && (!game.canSee(PLAYER, a.x, a.y) || game.unseen(a, PLAYER))) continue; const d = Math.hypot(a.x - p.x, a.y - p.y) - a.r - pad; if (d < 0 && d < bd) { bd = d; best = a; } }
  if (best) return best;
  for (const b of game.builds) if (Math.hypot(b.x - p.x, b.y - p.y - (b.kind === 'tower' ? 18 : 0)) < b.r + 8 + pad || (b.kind === 'tower' && Math.abs(b.x - p.x) < b.r && p.y < b.y && p.y > b.y - 62)) { if (!b.team || (game.canSee(PLAYER, b.x, b.y) && game.spots(PLAYER, b))) return b; }
  for (const c of game.colonies) if (!c.out && Math.hypot(c.x - p.x, c.y - p.y) < 62 && (!c.id || game.knows(PLAYER, c.x, c.y))) return c;
  const T = game.trouble; if (T?.isMan && Math.hypot(T.x - p.x, T.y - 35 - p.y) < 72) return T;
  for (const k of game.beasts()) { const q = game.fishAt(k); if (Math.hypot(q.x - p.x, q.y - p.y) < (k.kind === 'water' ? 48 : k.r + 14) && game.knows(PLAYER, q.x, q.y)) return k; }
  for (const f of game.foods) if (Math.hypot(f.x - p.x, f.y - p.y) < f.r + 10 && game.knows(PLAYER, f.x, f.y)) return f;
  return null;
}
// Clicking one of your own buildings says what it does and lights up the button that improves it.
function about(b) {
  if (!b?.isBuild || b.team) return;
  if (b.done >= 1 && b.hp < b.maxHp) { toast(`Your ${(CHAMBERS[b.kind] || BUILDS[b.kind]).name.toLowerCase()} is damaged. Select workers and press Repair`); return; }
  if (!b.house) { toast(BUILDS[b.kind].does); return; }
  const lv = game.colonies[PLAYER].chambers[b.kind], d = CHAMBERS[b.kind]; showTab('chambers'); showSheet('nest'); toast(b.done < 1 ? `Your ${d.name.toLowerCase()} is being dug` : `${d.name}, level ${lv}. ${d.does[lv - 1]}`);
  const q = $('chambers').querySelector(`[data-dig=${b.kind}]`); q.classList.remove('lit'); void q.offsetWidth; q.classList.add('lit');
}
function order(p, t = at(p)) {
  if (mode !== 'play') return; const ids = [...ui.selected];
  if (!ids.length) { setRally(t?.isFood ? 'rallyW' : 'rallyF', p); return; }
  play('order'); if (coach.on) coach.seen.orders++;
  if (t && t.isNest && t.id !== PLAYER) { game.command(PLAYER, ids, { nest: t.id }); view.ping(t.x, t.y, true); }
  else if (t && t.isNest && !t.id && t.hp < t.maxHp && chosen(a => a.type === 'worker').length) { game.command(PLAYER, ids, { buildId: 'home' }); view.ping(t.x, t.y); toast('Repairing the nest'); }
  else if (t && t.isBuild && !t.team && chosen(a => a.type === 'worker').length) { game.command(PLAYER, ids, { buildId: t.id }); view.ping(t.x, t.y); toast(t.done < 1 ? 'Building' : t.hp < t.maxHp ? 'Repairing' : 'Nothing to repair'); }
  else if (t && !t.isNest && !t.isFood && t.team !== PLAYER) { game.command(PLAYER, ids, { targetId: t.id }); view.ping(t.x, t.y, true); }
  else { game.command(PLAYER, ids, { x: p.x, y: p.y, foodId: t?.isFood ? t.id : null, heed: true }); view.ping(p.x, p.y); }
}

// ---------- mouse and touch ----------
const spot = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
const fingers = new Map(); let press = null, pinch = null, mouse = null, lastClick = { t: 0 };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  unlock(); const s = spot(e); if (ui.aim && mode === 'play' && e.pointerType === 'mouse') { if (e.button !== 0) { aimAt(false); return; } if (ui.aim !== 'wall') { strike(view.toWorld(s.x, s.y)); return; } } try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } if (mode !== 'play') return; app.classList.toggle('touch', e.pointerType !== 'mouse');
  if (e.pointerType === 'mouse') {
    if (e.button === 2 || e.ctrlKey) order(view.toWorld(s.x, s.y)); else if (e.button === 1) { e.preventDefault(); press = { pan: true, x: s.x, y: s.y }; } else if (ui.aim === 'wall') press = { wall: view.toWorld(s.x, s.y) }; else { press = { box: true, x: s.x, y: s.y }; ui.box = null; }
    return;
  }
  fingers.set(e.pointerId, s);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), z: view.cam.z, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; press = null; ui.box = null; ui.plan = null; }
  else if (fingers.size === 1) press = { touch: true, wall: ui.aim === 'wall' ? view.toWorld(s.x, s.y) : null, x: s.x, y: s.y, x0: s.x, y0: s.y, t: performance.now() };
  // Holding still turns the finger into a selection box.
  const p = press; if (p?.touch && !ui.aim) setTimeout(() => { if (press !== p || p.moved) return; p.held = true; navigator.vibrate?.(12); ui.box = { x0: p.x0 - 24, y0: p.y0 - 24, x1: p.x0 + 24, y1: p.y0 + 24 }; }, 380);
});
cv.addEventListener('pointermove', e => {
  const s = spot(e); if (e.pointerType === 'mouse') { mouse = s; ui.mouse = view.toWorld(s.x, s.y); if (mode === 'play') ui.hover = at(view.toWorld(s.x, s.y)); cv.style.cursor = ui.hover && ui.selected.size && (ui.hover.isFood || ui.hover.team || ui.hover.isNest && ui.hover.id !== PLAYER) ? 'pointer' : 'default'; }
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, s);
  if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; view.cam.x -= (x - pinch.x) / view.cam.z; view.cam.y -= (y - pinch.y) / view.cam.z; pinch.x = x; pinch.y = y; zoom(x, y, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); return; }
  if (ui.aim in BUILDS && (press?.wall || e.pointerType === 'mouse')) { const w = view.toWorld(s.x, s.y); plan(ui.aim, press?.wall || w, w); if (press?.wall) { press.end = w; return; } }
  if (!press) return;
  if (press.box) { if (ui.box || Math.hypot(s.x - press.x, s.y - press.y) > 5) ui.box = { x0: press.x, y0: press.y, x1: s.x, y1: s.y }; return; }
  if (press.touch && !press.moved && Math.hypot(s.x - press.x0, s.y - press.y0) < 9) return;
  if (press.held) { press.moved = true; ui.box = { x0: press.x0, y0: press.y0, x1: s.x, y1: s.y }; return; }
  press.moved = true; view.cam.x -= (s.x - press.x) / view.cam.z; view.cam.y -= (s.y - press.y) / view.cam.z; press.x = s.x; press.y = s.y; view.clampCam();
});
// Selects whoever is inside the box. A mixed box means "my army", as in most strategy games.
function boxed(add) {
  const q = ui.box, a = view.toWorld(Math.min(q.x0, q.x1), Math.min(q.y0, q.y1)), b = view.toWorld(Math.max(q.x0, q.x1), Math.max(q.y0, q.y1)); ui.box = null;
  const all = mine(u => u.x > a.x && u.x < b.x && u.y > a.y && u.y < b.y), fight = all.filter(u => !hand(u.type)); select(fight.length ? fight : all, add);
}
const lift = e => {
  fingers.delete(e.pointerId); if (pinch) { const [f] = fingers.values(); if (fingers.size < 2) pinch = null; press = f && fingers.size === 1 ? { touch: true, moved: true, x: f.x, y: f.y } : null; return; } // the finger that stays goes on moving the view
  const p = press; press = null; if (!p || mode !== 'play' || e.type === 'pointercancel') { ui.box = null; ui.plan = null; return; }
  if (p.wall) { if (ui.aim === 'wall') strike(p.wall, p.end || p.wall); return; }
  if (p.box) {
    if (ui.box) { boxed(e.shiftKey); return; }
    const w = view.toWorld(p.x, p.y), hit = at(w, 8), u = hit && hit.team === PLAYER && !hit.isNest && !hit.isFood && !hit.isBuild ? hit : null, dbl = performance.now() - lastClick.t < 320 && Math.hypot(p.x - lastClick.x, p.y - lastClick.y) < 14; lastClick = { t: performance.now(), x: p.x, y: p.y };
    if (u && dbl) { const a = view.toWorld(0, 0), b = view.toWorld(view.w, view.h); select(mine(m => m.type === u.type && m.x > a.x && m.x < b.x && m.y > a.y && m.y < b.y)); } else if (!u && ui.selected.size && !e.shiftKey) order(w); // a plain click sends them, so a trackpad needs no right-click
    else { select(u ? [u] : [], e.shiftKey); if (!u) about(hit); }
    return;
  }
  if (p.held && p.moved) { boxed(); return; }
  if (p.touch && !p.moved) {
    ui.box = null;
    if (ui.aim) { strike(view.toWorld(p.x0, p.y0)); return; }
    // With ants selected, a tap is an order first: near an enemy it means that enemy, and only a tap right on another of your ants picks that one.
    const w = view.toWorld(p.x0, p.y0), some = ui.selected.size > 0, near = some ? at(w, 20, a => a.team !== PLAYER) : null, foe = near && !near.isFood && !near.isNest && near.team !== PLAYER;
    const hit = at(w, some ? 4 : 16), u = !foe && hit && hit.team === PLAYER && !hit.isNest && !hit.isFood && !hit.isBuild ? hit : null, last = lastClick; lastClick = { t: performance.now(), x: p.x0, y: p.y0, type: u && !(some && ui.selected.has(u.id)) ? u.type : null };
    if (p.t - last.t < 320 && last.type && Math.hypot(p.x0 - last.x, p.y0 - last.y) < 30) { const a = view.toWorld(0, 0), b = view.toWorld(view.w, view.h); select(mine(m => m.type === last.type && m.x > a.x && m.x < b.x && m.y > a.y && m.y < b.y)); }
    else if (p.held) { const keep = [...ui.selected]; ui.selected.clear(); order(w); for (const i of keep) ui.selected.add(i); }
    else if (u && !(some && ui.selected.has(u.id))) select(mine(m => m.type === u.type && Math.hypot(m.x - u.x, m.y - u.y) < 130)); else if (some) order(w, near); else if (phone && hit?.isNest && !hit.id) showSheet('nest'); else { if (!hit) showSheet(''); about(hit); }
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
// Pressing a selection key twice looks at where most of them are.
let again = { k: '', t: 0 };
function visit(list) {
  let best = null, bn = 0; for (const a of list) { const n = list.filter(b => Math.hypot(a.x - b.x, a.y - b.y) < 260).length; if (n > bn) { bn = n; best = a; } }
  if (best) { view.cam.x = best.x; view.cam.y = best.y; view.clampCam(); }
}
const ACT_KEYS = Object.fromEntries(Object.entries(ACTS).map(([k, a]) => [a.key, k]));
addEventListener('keydown', e => {
  if (mode === 'play' && e.ctrlKey && !e.metaKey && /^Digit[1-9]$/.test(e.code)) { e.preventDefault(); saveBand(e.code[5]); return; }
  if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (k === ' ' && document.activeElement?.tagName === 'BUTTON' && document.activeElement.matches(':focus-visible')) return;
  if (MOVE[k]) { keys.add(k); e.preventDefault(); return; }
  if (e.repeat) return;
  if (CAST[k]) cast(CAST[k]);
  else if (HOT[k]) hatch(HOT[k], e.shiftKey ? 5 : 1);
  else if (k === '=' || k === '+') zoom(view.w / 2, view.h / 2, view.cam.z * 1.2); else if (k === '-') zoom(view.w / 2, view.h / 2, view.cam.z / 1.2);
  else if (k === 'f' || k === 'g') { squad(k === 'f' ? 'fighters' : 'workers'); if (again.k === k && performance.now() - again.t < 450) visit(chosen()); again = { k, t: performance.now() }; } else if (ACT_KEYS[k]) { if (ui.selected.size) act(ACT_KEYS[k]); else toast('Select some ants first'); }
  else if (k === 'escape') { if (!$('veil').hidden) setPause(false); else if (ui.aim) aimAt(false); else squad('clear'); } else if (k === 'p') setPause(!paused); else if (k === 'm') flipSound(); else if (k === 'h') menu();
  else if (k === ' ') { e.preventDefault(); const c = game.colonies[PLAYER]; view.cam.x = c.x; view.cam.y = c.y; view.clampCam(); }
  else if (/^Digit[1-9]$/.test(e.code)) { if (e.shiftKey) saveBand(e.code[5]); else callBand(e.code[5]); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
$('pause').addEventListener('click', () => setPause(!paused)); $('help').addEventListener('click', menu);
$('bars').addEventListener('click', () => { setBars(!view.bars); toast(view.bars ? 'Health bars on everything' : 'Health bars only on what is hurt'); }); showGfx();
$('speed').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; $('speed').textContent = speed + 'x'; });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') { keep(); if (game.winner === null) setPause(true); } });
addEventListener('pagehide', keep); setInterval(() => { if (!paused) keep(); }, 4000);
new ResizeObserver(() => view.resize()).observe($('stage'));

// ---------- what happened this tick ----------
function hear() {
  for (const e of game.events) {
    view.event(e); if (mode !== 'play') continue;
    const noise = soundOf(e); if (noise && nature && !muted && (carries(e) || view.shown(e.x, e.y)) && !(e.kind === 'wasps' && e.team)) { const [v, p] = ear(e.x, e.y); nature.play(noise, carries(e) ? Math.max(0.6, v) : v, p); }
    if (e.kind === 'alarm' && e.team === PLAYER && (e.nest || game.foes(PLAYER).every(f => far(e, f) > 420))) { alarm = { x: e.x, y: e.y, t: 4 }; toast(e.nest ? 'Your nest is under attack' : e.built ? `Your ${(CHAMBERS[e.built] || BUILDS[e.built]).name.toLowerCase()} is under attack` : e.by ? `${/^[aeiou]/i.test(harmName(e.by)) ? 'An' : 'A'} ${low(harmName(e.by))} is attacking your ants` : 'Your ants are under attack', true, e); play('alarm'); }
    else if (e.kind === 'power') { if (!e.team || view.shown(e.x, e.y)) { play('power'); view.ring(e.x, e.y, 150); view.say(e.x, e.y, POWERS[e.key].name); } }
    else if (e.kind === 'wasps' && !e.team) { alarm = { x: e.x, y: e.y, t: 5 }; toast('Wasps are coming for your workers. Spitters hit them hardest', true, e); }
    else if (e.kind === 'trouble') { alarm = { x: e.x, y: e.y, t: 6 }; toast(TROUBLES[e.what], true, e); }
    else if (e.kind === 'snap') { if (!e.team) toast(e.what === 'hole' ? 'A fish snatched one of your ants! Send fighters to kill it, or have workers set a fish trap' : 'A flytrap caught one of your bugs! March around it, or send fighters to destroy it'); }
    else if (e.kind === 'treat') { const d = FOODS[e.what]; toast(`${d.name}! Each load is worth ${d.rich} times the food${d.melt ? ', but it melts' : ''}`, false, e); play('hatch'); view.ping(e.x, e.y); }
    else if (e.kind === 'centipede') { alarm = { x: e.x, y: e.y, t: 5 }; toast('A centipede is crossing the garden. Keep clear, or bring an army', true, e); }
    else if (e.kind === 'post') { if (e.team === PLAYER) { play('win'); view.say(e.x, e.y + 40, 'Aphid farm taken'); toast('The aphid farm is yours. It brings in food while you hold it'); } else if (e.was === PLAYER) { play('alarm'); toast('You lost an aphid farm', true, e); } }
    else if (e.kind === 'exile') {
      if (e.team === PLAYER) { play('alarm'); view.cam.x = e.x; view.cam.y = e.y; view.clampCam(); aimAt(false); select([game.byId.get(e.id)]); toast('Your nest has fallen, but your queen is out! Lead her to safety and found a new nest', true, e); }
      else { play('win'); toast(`The ${tag(e.team)} nest has fallen! Kill the queen before she digs a new one`, false, e); }
    }
    else if (e.kind === 'fall' && game.winner === null) { play('win'); toast(`${e.by === PLAYER ? `You wiped out the ${tag(e.team)} colony` : `The ${tag(e.team)} colony has fallen`}! ${many(e.left - 1, 'rival')} left. Its stores are free to take`, false, e); }
    else if (e.kind === 'settled') { if (e.team === PLAYER) { play('win'); toast('A new home! Your queen cannot escape a second time, so guard it well'); } else { play('alarm'); toast(`The ${tag(e.team)} queen has dug a new nest. Destroy it to finish her`, true, e); } }
    else if (e.kind === 'night') toast('Night falls. Everyone sees less, except near a firefly');
    else if (e.kind === 'dawn') toast('The sun is up again');
    else if (e.kind === 'shower') { const w = game.hot ? 2 : game.map === 'ice' ? 1 : 0; toast(['Rain! Scent trails wash away, streams swell and winged soldiers land', 'Snow! Scent trails vanish, everyone slows and winged soldiers land', 'Eruption! Lava covers every crossing but the middle one'][w], w === 2); if (w === 2) play('alarm'); nature?.play(['thunder', 'gust', 'rumble'][w], muted ? 0 : 0.7); }
    else if (e.kind === 'rumble') { play('alarm'); toast('The ground shakes. Get off the outer crossings before the lava rises', true); }
    else if (e.kind === 'hatch' && !e.team) play('hatch');
    else if (e.kind === 'die' && e.team < WILD) { if (view.shown(e.x, e.y)) play('die'); }
    else if (e.kind === 'built' && !e.team) { play('dug'); if (e.what === 'net') toast('The fish trap is set. Now wait for a bite'); if (e.what === 'tower') toast('Your tower is ready'); if (e.what === 'hole') { play('win'); toast('Your tunnel is open. Ants use it whenever it is quicker'); } if (e.what === 'nest') { play('win'); view.say(e.x, e.y, 'New nest'); toast('Your new nest is open. Workers drop food there, and eggs hatch there too'); } }
    else if (e.kind === 'broke') { if (view.shown(e.x, e.y)) play('dug'); if (!e.team && e.what !== 'wall') toast(e.left ? `Your ${CHAMBERS[e.what].name.toLowerCase()} was damaged and fell to level ${e.left}` : `You lost your ${(CHAMBERS[e.what] || BUILDS[e.what]).name.toLowerCase()}`, true, e); if (e.team && e.what === 'nest') toast(crowd() ? `The new ${tag(e.team)} nest was destroyed` : `You destroyed the new ${tag(e.team)} nest`); }
    else if (e.kind === 'boom' && e.team !== PLAYER && !ui.boomed && view.shown(e.x, e.y)) { ui.boomed = true; toast('That was an exploding ant! Spread out, or let spitters burst them early', true, e); }
    else if (e.kind === 'bombed' && e.team === PLAYER) { play('alarm'); toast('Acid bombers overhead! Only spitters, towers and your nest can hit them', true, e); }
    else if (e.kind === 'dusted' && e.team === PLAYER && game.time > dustAt) { dustAt = game.time + 150; toast(`${game.hot ? 'A lava fairy showered your ants with embers! They slow you down and burn' : MAPS[game.map].ice ? 'An ice fairy froze your ants! They thaw in a moment, but stay slow for a while' : 'A fairy slowed your ants with her dust! It wears off soon'}. Spitters and towers can chase her away`, true, e); }
    else if (e.kind === 'stir' && view.shown(e.x, e.y) && !gnomes) { gnomes = true; toast('That gnome is alive! Step away from the red circle before the shovel lands', true, e); }
    else if (e.kind === 'singed' && e.team === PLAYER && game.time > singeAt) { singeAt = game.time + 120; toast('That web is on fire! Get your ants off it, or they keep burning', true, e); }
    else if (e.kind === 'zap' && e.team === PLAYER && game.time > zapAt) { zapAt = game.time + 60; toast('Zapped! Wait for the poles to go quiet before you cross, or go around', true, e); }
    else if (e.kind === 'beamed' && e.team === PLAYER) toast('The saucer took one of your ants! Keep them out of the light', true, e);
    else if (e.kind === 'choke' && e.team === PLAYER) { play('alarm'); toast('Your ants are choking on poison gas. Move them out', true, e); }
    else if (e.kind === 'scald' && e.team === PLAYER) toast('A lava centipede leapt at your ants. Stay back from the banks when the lava bubbles', true, e);
    else if (e.kind === 'gulp') { if (e.team === PLAYER) toast(e.by === 'frog' ? 'A frog swallowed one of your bugs! It rests while it eats, so attack it then or go around' : 'A fish leapt out and grabbed one of your ants! Stay back from the bank when the water ripples', true, e); }
    else if (e.kind === 'trapped') { const name = BUILDS[e.what].name.toLowerCase(); if (e.team === PLAYER) toast(`The enemy walked into your ${name}`, false, e); else { play('alarm'); toast({ thorns: 'Your ants walked into thorns. Keep moving, or destroy the patch', sap: 'Your ants are stuck in sticky sap', twig: 'A hidden twig flung your ants away', puffball: 'A puffball burst and poisoned your ants' }[e.what], true, e); } }
    else if (e.kind === 'worn' && e.team === PLAYER && e.what !== 'puffball' && e.what !== 'net') toast(`Your ${BUILDS[e.what].name.toLowerCase()} is worn out`);
    else if (e.kind === 'learned' && !e.team) { play('win'); const lv = game.colonies[PLAYER].research[e.key], what = RESEARCH[e.key].does[lv - 1]; toast(`${RESEARCH[e.key].name}: ${what}`); view.say(e.x, e.y, what); }
    else if (e.kind === 'dug' && !e.team) { 
      play('dug'); const lv = game.colonies[PLAYER].chambers[e.key], what = CHAMBERS[e.key].does[lv - 1]; toast(`${CHAMBERS[e.key].name} level ${lv}. ${what}`); view.say(e.x, e.y, what);
      const b = $('chambers').querySelector(`[data-dig=${e.key}]`); b.classList.remove('lit'); void b.offsetWidth; b.classList.add('lit');
    } else if (e.kind === 'age' && !e.team) { play('win'); toast(''); banner(`Your colony is now a ${AGES[e.age].name.toLowerCase()}`, AGES[e.age].gains); }
    else if (e.kind === 'age') { play('alarm'); toast(`The ${tag(e.team)} colony has grown into a ${AGES[e.age].name.toLowerCase()}`, true); }
    else if (e.kind === 'wildDead' && e.by === PLAYER) toast({ fish: e.netted ? 'Your trap caught the fish! That water is safe now, and dinner is served' : 'You killed the fish! That water is safe now, and it is a lot of food', snowman: 'The snowman fell to pieces! He will not be back, and his carrot is yours', gnome: 'The gnome broke to pieces! His lunch is yours', fairy: 'The fairy flew home and dropped her cake. Help yourself', robot: 'The robot is scrap! Its power cell is good to eat', xeno: 'The alien bug is dead. Its berry is yours', alien: 'You beat the alien! The moon cheese is yours', frog: 'You beat the frog! The bank is safer now, and that is a lot of food', dragon: 'You brought down a fire dragonfly! That is a feast', flytrap: 'The flytrap is gone. That path is safe now, and its leaves are food', spider: game.hot ? 'The fire spider is dead. Its biscuit is yours' : 'The spider is dead. Its biscuit is yours', beetle: 'The beetle is dead. Its berry and meat are yours', antlion: 'The antlion is dead. The pit is safe now', mantis: 'You brought down the mantis! That is a feast', centipede: 'You brought down the centipede! That is a feast' }[e.type]);
    else if ((e.kind === 'bite' || e.kind === 'splash') && view.shown(e.x, e.y)) play(e.kind);
  }
  game.events.length = 0;
}

// ---------- the loop ----------
// Pushing the pointer against an edge of the window moves the view. The zone is thin over buttons, so they stay easy to press.
const EDGE = { zone: 30, thin: 7, wait: 90, ramp: 350, linger: 1500 }, PACE = { off: 0, slow: 480, normal: 820, fast: 1300 };
let pace = 'normal', tip0 = null, edgeT = 0; try { const p = localStorage.getItem('ants-edge'); if (p in PACE) pace = p; } catch { /* storage may be blocked */ }
addEventListener('pointermove', e => { tip0 = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY, thin: !!e.target.closest?.('button,#mini,#coach'), out: 0 } : null; });
document.documentElement.addEventListener('mouseleave', () => { if (tip0) tip0.out = performance.now(); }); addEventListener('blur', () => { tip0 = null; });
function pull(now, dt) {
  const p = phone ? null : tip0, W = innerWidth, H = innerHeight; let x = 0, y = 0;
  // Slipping just past the window still counts for a moment, since nothing stops the pointer at its edge.
  if (p && PACE[pace] && mode === 'play' && !paused && !press?.pan && !(p.out && now - p.out > EDGE.linger)) {
    const z = p.thin ? EDGE.thin : EDGE.zone, push = d => (p.out && d < 30 ? 1 : d < z ? 0.45 + 0.55 * (1 - Math.max(0, d) / z) : 0); x = push(W - 1 - p.x) - push(p.x); y = push(H - 1 - p.y) - push(p.y);
  }
  const way = (y < 0 ? 'n' : y > 0 ? 's' : '') + (x < 0 ? 'w' : x > 0 ? 'e' : ''); if ((app.dataset.edge || '') !== way) app.dataset.edge = way;
  if (!way) { edgeT = 0; return [0, 0]; }
  edgeT += dt * 1000; const v = PACE[pace] * dt * Math.max(0, Math.min(1, (edgeT - EDGE.wait) / EDGE.ramp)); return [x * v, y * v];
}
// Moves the view by some pixels, and keeps a selection box pinned to the ground it started on.
function nudge(dx, dy) {
  const c = view.cam, x = c.x, y = c.y; c.x += dx / c.z; c.y += dy / c.z; view.clampCam();
  if (press?.box) { press.x -= (c.x - x) * c.z; press.y -= (c.y - y) * c.z; if (ui.box) { ui.box.x0 = press.x; ui.box.y0 = press.y; } }
  if (mouse) ui.mouse = view.toWorld(mouse.x, mouse.y);
}
function setPace(k) { pace = k; try { localStorage.setItem('ants-edge', k); } catch { /* fine */ } showGfx(); }
const full = $('full'); full.hidden = !document.fullscreenEnabled;
full.addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['Escape']); toast('Full screen. Hold Esc to leave'); } } catch { toast('Full screen is not available here'); }
});
let then = performance.now(), bank = 0, slow = 0, lag = 0; const was = { x: 0, y: 0 };
// Falls back to Fast by itself on a machine that can't keep up, unless the player chose.
function watchSpeed(dt) {
  if (!autoRich || !view.rich || mode !== 'play' || paused) return;
  lag = Math.max(0, lag + (dt > 0.034 ? dt : -dt * 2)); if (lag > 4) { autoRich = false; view.setRich(false); toast('Switched to Fast graphics to keep the game smooth. You can change it in the menu'); }
}
function frame(now) {
  const dt = Math.min(0.1, (now - then) / 1000); then = now;
  if (!paused) { bank += dt * (mode === 'play' ? speed : 1); let n = 0; while (bank >= STEP && n++ < 8) { tick(); hear(); bank -= STEP; } if (n >= 8) bank = 0; }
  let mx = 0, my = 0; for (const k of keys) { mx += MOVE[k][0]; my += MOVE[k][1]; }
  const [ex, ey] = pull(now, dt); if (ex || ey) nudge(ex, ey);
  if (mx || my) { view.cam.x += mx * 720 * dt / view.cam.z; view.cam.y += my * 720 * dt / view.cam.z; view.clampCam(); }
  if (mode === 'menu') reel(dt);
  if (mode === 'play') playing(match, game.time);
  if (mode === 'play' && game.winner !== null) { if (!endT) { ended(match, game.winner === PLAYER); const c = game.colonies[game.fell]; view.cam.x = c.x; view.cam.y = c.y; view.clampCam(); } if ((endT += dt) > 2.4) finish(); }
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').hidden = true;
  if (coach.on && !paused) { coach.seen.moved += Math.hypot(view.cam.x - was.x, view.cam.y - was.y); } was.x = view.cam.x; was.y = view.cam.y;
  watchSpeed(dt);
  alarm.t -= dt; if (toastT > 0 && (toastT -= dt) <= 0) toast('');
  ui.glow = !!mouse && mode === 'play'; if (ui.glow) { ui.mouse = view.toWorld(mouse.x, mouse.y); if (!press) ui.hover = at(ui.mouse); }
  view.draw(paused ? 1 : Math.min(1, bank / STEP), dt, ui);
  if (mode !== 'menu' && (slow -= dt) <= 0) { slow = 0.1; panel(); view.minimap(mini, alarm); }
  requestAnimationFrame(frame);
}
listen(); fit(); begin('menu'); if (friend) daily(friend.n); requestAnimationFrame(frame);
// Lets tests and the browser console look inside.
globalThis.ants = { get game() { return game; }, view, ui };
