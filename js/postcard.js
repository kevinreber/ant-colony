// The picture of a daily result that players send to their friends.
import { mapPicture, antAt } from './render.js';
import { MAP_NAMES } from './maps.js';
import { TWISTS, SITE, tryWord } from './daily.js';

export const CARD = 1080;
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const star = new Path2D('M12 1.5l3.2 6.9 7.3.9-5.4 5.1 1.4 7.4L12 18.1l-6.5 3.7 1.4-7.4L1.5 9.3l7.3-.9Z');

// C: the challenge. r: { won, time, stars, kills, lost, try }.
export async function postcard(c, C, r) {
  try { await Promise.all([document.fonts.load('800 60px Alegreya'), document.fonts.load('700 30px Figtree'), document.fonts.load('800 30px Figtree')]); } catch { /* it still draws in Georgia */ }
  c.width = c.height = CARD; const g = c.getContext('2d'), mid = CARD / 2, title = s => `800 ${s}px Alegreya,Georgia,serif`, plain = (s, w = 700) => `${w} ${s}px Figtree,system-ui,sans-serif`;
  // Text in the middle, made smaller if it would run off the sides.
  const say = (text, y, font, size, fill, x = mid, room = CARD - 140) => { g.font = font(size); const w = g.measureText(text).width; if (w > room) g.font = font(Math.floor(size * room / w)); g.fillStyle = fill; g.fillText(text, x, y); };
  mapPicture(c, C.map);
  const shade = g.createLinearGradient(0, 0, 0, CARD); for (const [at, a] of [[0, 0.9], [0.22, 0.62], [0.36, 0.3], [0.5, 0.66], [0.62, 0.9], [1, 0.96]]) shade.addColorStop(at, `rgba(20,13,8,${a})`);
  g.fillStyle = shade; g.fillRect(0, 0, CARD, CARD);
  g.strokeStyle = '#e8bb57'; g.lineWidth = 6; g.strokeRect(27, 27, CARD - 54, CARD - 54);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const gold = g.createLinearGradient(0, 60, 0, 150); gold.addColorStop(0, '#ffe9a8'); gold.addColorStop(1, '#e58a2c');
  say('Ant Colony', 142, title, 104, gold); say(`Daily challenge #${C.n}`, 200, plain, 38, '#f3e6cc');
  // The two sides face each other over the map, on patches of sand so that dark ants show.
  for (const [kind, x, flip] of [[C.own, 330, false], [C.foe, 750, true]]) { const s = g.createRadialGradient(x, 340, 20, x, 340, 135); s.addColorStop(0, 'rgba(236,200,146,1)'); s.addColorStop(0.7, 'rgba(214,166,106,.9)'); s.addColorStop(1, 'rgba(200,150,90,0)'); g.fillStyle = s; g.fillRect(x - 135, 205, 270, 270); antAt(g, kind, x, 340, 8, flip); }
  say('vs', 356, title, 60, '#f3e6cc');
  say(r.won ? `Won in ${clock(r.time)}` : `Held out for ${clock(r.time)}`, 584, s => plain(s, 800), 96, '#fff4dc');
  if (r.won) r.stars.forEach((on, i) => { g.save(); g.translate(mid + (i - 1) * 108 - 46, 622); g.scale(3.84, 3.84); g.fillStyle = on ? '#ffd23c' : '#5a4430'; g.fill(star); g.restore(); });
  else say('Then the queen fell', 680, plain, 40, '#ffb38a');
  say(`${MAP_NAMES[C.map]}, ${TWISTS[C.twist].name.toLowerCase()}`, 790, title, 52, '#e8bb57');
  for (const [i, [a, b]] of [[r.kills, r.kills === 1 ? 'enemy killed' : 'enemies killed'], [r.lost, r.lost === 1 ? 'ant lost' : 'ants lost'], [r.try, r.try === 1 ? 'try' : 'tries']].entries()) { const x = mid + (i - 1) * 300; say(String(a), 876, s => plain(s, 800), 54, '#fff4dc', x, 260); say(b, 914, plain, 28, '#cdb994', x, 260); }
  say(`${r.won ? 'Can you beat it?' : 'Can you do better?'} ${SITE.replace('https://', '')}`, 1000, plain, 36, '#f3e6cc');
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Daily challenge ${C.n}: ${r.won ? `won in ${clock(r.time)} ${tryWord(r.try)}` : `held out for ${clock(r.time)}`}`);
}
