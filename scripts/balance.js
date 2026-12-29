// Plays computer-against-computer matches and prints how they went. Usage: npm run balance [matches] [side side [red|termite]]
// "novice" stands in for a first-time player: slow to react, few workers, first attack after six minutes.
import { Game } from '../js/sim.js'; import { RivalAI } from '../js/ai.js'; import { LEVELS, STEP } from '../js/config.js';
LEVELS.novice = { gather: 1, firstWave: 360, wave: 14, grow: 4, think: 6, workers: 14, powers: ['frenzy'] };
const n = +process.argv[2] || 6;
const only = process.argv.slice(3, 5), kind = process.argv[5] || 'red'; // optionally one pairing, such as: npm run balance 8 novice normal
for (const [p, r] of only.length === 2 ? [only] : [['normal', 'normal'], ['novice', 'easy'], ['novice', 'normal'], ['normal', 'easy'], ['normal', 'hard']]) {
  let won = 0; const mins = [];
  for (let s = 1; s <= n; s++) {
    const g = new Game({ seed: s, gather: [LEVELS[p].gather, LEVELS[r].gather], kinds: ['black', kind] }), A = [new RivalAI(g, 0, p), new RivalAI(g, 1, r)];
    while (g.winner === null && g.time < 1800) { for (const a of A) a.step(STEP); g.step(STEP); g.events.length = 0; }
    won += g.winner === 0; mins.push((g.time / 60).toFixed(1) + (g.winner === null ? '?' : ''));
  }
  console.log(`${p} vs ${r} ${kind}: first side won ${won}/${n}, minutes ${mins.join(' ')}`);
}
