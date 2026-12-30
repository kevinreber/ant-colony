// The daily challenge: one battle a day, worked out from the date alone, so everyone gets the same one without a server.
import { rng } from './sim.js';
import { LEVELS } from './config.js';
import { MAP_NAMES } from './maps.js';

export const SITE = 'https://ant-colony.vercel.app';
const FIRST = Date.UTC(2026, 11, 30), DAY = 864e5; // challenge 1

// Which challenge a date has, by the player's own calendar, so a new one starts at their midnight.
export const dayOf = (d = new Date()) => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / DAY) + 1);
export const dateOf = n => new Date(FIRST + (n - 1) * DAY).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

// The rule of the day. It always holds for both colonies. traits: as in campaign.js. start: changes how both begin.
export const TWISTS = {
  feet: { name: 'Quick feet', does: 'Every ant walks 24% faster', traits: { feet: 3 } },
  shell: { name: 'Thick shells', does: 'Every ant has 36% more health', traits: { shell: 3 } },
  jaws: { name: 'Sharp jaws', does: 'Fighters bite 36% harder', traits: { jaws: 3 } },
  carry: { name: 'Strong backs', does: 'Workers carry two more pieces of food each trip', traits: { carry: 2 } },
  stores: { name: 'Full pantries', does: 'Both nests start with 320 more food', traits: { stores: 4 } },
  brood: { name: 'Big families', does: 'Both nests start with 9 more workers', traits: { brood: 3 } },
  dig: { name: 'Busy diggers', does: 'Digging and growing take a third less time', traits: { dig: 2 } },
  royal: { name: 'Restless queens', does: 'The queens\' powers recharge twice as fast', traits: { royal: 3 } },
  leaves: { name: 'Falling leaves', does: 'Both nests start with 250 more leaves', start: c => { c.leaves += 250; } },
};
const MAPS = Object.keys(MAP_NAMES).filter(k => k !== 'step'); // the lesson map is too quiet
const KINDS = ['black', 'red', 'fire', 'termite'];
// How hard each weekday is, from Sunday. The week starts gently and builds up to Saturday, like a crossword.
const WEEK = ['medium', 'easy', 'easy', 'easy', 'medium', 'medium', 'tough'], SOFTER = { easy: 'easy', medium: 'easy', tough: 'medium' };
const PAR = { easy: 14, medium: 17, tough: 20 };

// Entry n of a list that is reshuffled each time it runs out, and never gives the same thing twice in a row.
function turn(list, n, salt) {
  const deal = k => { const r = rng(k * 7919 + salt), l = [...list]; for (let i = l.length - 1; i; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const k = Math.floor(n / list.length), now = deal(k); if (now[0] === deal(k - 1).at(-1)) [now[0], now[1]] = [now[1], now[0]];
  return now[n % list.length];
}
// Everything about challenge n.
export function challenge(n) {
  const r = rng(n * 104729 + 17), own = KINDS[Math.floor(r() * 4)], foe = KINDS.filter(k => k !== own)[Math.floor(r() * 3)], map = turn(MAPS, n, 11), day = WEEK[new Date(FIRST + (n - 1) * DAY).getUTCDay()], level = map === 'ice' ? SOFTER[day] : day; // the ice field is hard enough by itself
  return { n, map, twist: turn(Object.keys(TWISTS), n, 23), own, foe, level, par: PAR[level], seed: Math.floor(r() * 1e9) };
}
// The match for a challenge, as options for new Game. Always the small map, so phones and computers play the same one.
export const setup = C => ({ seed: C.seed, gather: [1, LEVELS[C.level].gather], kinds: [C.own, C.foe], map: C.map, size: 'small', traits: TWISTS[C.twist].traits || {}, foeTraits: TWISTS[C.twist].traits || {} });
export function open(game, C) { const T = TWISTS[C.twist]; if (T.start) for (const c of game.colonies) T.start(c); return game; }

// Days won in a row up to today. Today only counts once it is won, and does not break the run before that.
export function streak(log, today) { let n = log[today]?.day ? today : today - 1, k = 0; while (log[n]?.day) { k++; n--; } return k; }
// A win beats a loss, then the quicker win, or the longer stand.
export const better = (a, b) => !b || (a.won !== b.won ? a.won : a.won ? a.time < b.time : a.time > b.time);

const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const tryWord = k => (k > 1 ? `on try ${k}` : 'on the first try');
// The link carries the challenge, and the time to beat if there is one.
export const link = (n, r) => `${SITE}/?daily=${n}${r?.won ? `&t=${Math.floor(r.time)}` : ''}`;
// What a link asks for: { n, t }, or null. One day ahead is allowed, because a friend further east may be there already.
export function asked(query, today) {
  const q = new URLSearchParams(query); if (!q.has('daily')) return null; const n = +q.get('daily'), t = +q.get('t'), ok = Number.isInteger(n) && n > 0 && n <= today + 1;
  return { n: ok ? n : today, t: ok && Number.isInteger(t) && t > 0 && t < 36000 ? t : 0 };
}
export function message(C, r) {
  const what = r.won ? `${r.stars.map(s => (s ? '⭐' : '☆')).join('')} Won in ${clock(r.time)} ${tryWord(r.try)}` : `My queen fell after ${clock(r.time)}`;
  return `🐜 Ant Colony daily challenge #${C.n}\n${MAP_NAMES[C.map]}, ${TWISTS[C.twist].name.toLowerCase()}\n${what}\n${r.won ? 'Can you beat it?' : 'Can you do better?'} ${link(C.n, r)}`;
}
