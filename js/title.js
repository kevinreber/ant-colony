// The battles behind the title screen: staged fights on the most striking maps, one after another.
import { Game, LAIR } from './sim.js';
import { STEP, PLAYER, RIVAL } from './config.js';

// at: the middle of the fight, measured from the middle of the map. from: how far off each side starts. strike: what hits the fight.
export const SCENES = [
  { map: 'lava', kinds: ['black', 'fire'], at: [0, 0], strike: 'burst', stars: [['rhino', 'bomber'], ['champion', 'weaver']] },
  { map: 'ice', kinds: ['black', 'red'], at: [0, 0], strike: 'snow', stars: [['champion', 'flutter'], ['rhino', 'weaver']] },
  { map: 'moon', kinds: ['black', 'red'], at: [0, 0], strike: 'ufo', stars: [['rhino', 'weaver'], ['champion', 'bomber']] },
  { map: 'lawn', kinds: ['black', 'termite'], at: [0, 0], strike: 'bird', stars: [['champion', 'bomber'], ['rhino', 'weaver']] },
];
export const LASTS = 15; // seconds on each one
const RANKS = { soldier: 26, spitter: 8, major: 3 }, FRESH = 1.1;

function send(g, team, type, x, y) {
  const s = g.stage, p = g.free(x, y, 24), a = g.spawn(type, team, p.x, p.y), side = team ? 1 : -1;
  a.a = team ? Math.PI : 0; g.command(team, [a.id], { x: s.x + side * -30 + (g.rand() - 0.5) * 160, y: Math.max(s.y - 230, Math.min(s.y + 230, y + (g.rand() - 0.5) * 80)) });
}
// A match on scene n that opens with two armies about to meet.
export function stage(n) {
  const S = SCENES[n], g = new Game({ seed: 5 + n, map: S.map, kinds: S.kinds, size: 'small' });
  g.stage = { x: LAIR.x + S.at[0], y: LAIR.y + S.at[1], next: 0 };
  // Clears the stage: nothing guards the middle, and no farms ask to be held.
  const near = p => Math.hypot(p.x - g.stage.x, p.y - g.stage.y) < 520;
  g.ants = g.ants.filter(a => !(a.lair && near(a)) || !g.byId.delete(a.id)); g.foods = g.foods.filter(f => !(f.prize && near(f)) || !g.byId.delete(f.id)); g.posts = [];
  for (const c of g.colonies) c.age = 2;
  for (const team of [PLAYER, RIVAL]) {
    const side = team ? 1 : -1, row = [...S.stars[team], ...Object.entries(RANKS).flatMap(([k, many]) => Array(many).fill(k))];
    row.forEach((type, i) => { const back = type === 'spitter' ? 110 : 0; send(g, team, type, g.stage.x + side * (190 + back + Math.floor(i / 8) * 34), g.stage.y + (i % 8 - 3.5) * 62); });
  }
  g.startTrouble(S.strike); if (S.strike === 'ufo') { g.trouble.x = g.stage.x + 60; g.trouble.y = g.stage.y - 60; }
  for (let i = 0; i < 3 / STEP; i++) { g.step(STEP); g.events.length = 0; }
  return g;
}
// Keeps both armies topped up from out of sight, so the fight never runs dry.
export function feed(g) {
  const s = g.stage; if (g.time < s.next) return; s.next = g.time + FRESH;
  for (const team of [PLAYER, RIVAL]) {
    const n = g.ants.filter(a => a.team === team && a.type !== 'worker').length;
    for (let i = n; i < Math.min(n + 5, 42); i++) send(g, team, i % 4 ? 'soldier' : 'spitter', s.x + (team ? 470 : -560), s.y + (g.rand() - 0.5) * 420);
  }
}
