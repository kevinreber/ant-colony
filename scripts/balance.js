// Plays computer-against-computer matches and prints how they went. Usage: npm run balance [matches] [side side [red|fire|termite [map]]]
// "novice" stands in for a first-time player: slow to react, few workers, first attack after six minutes.
import { Game } from '../js/sim.js'; import { RivalAI } from '../js/ai.js'; import { LEVELS, STEP } from '../js/config.js';
LEVELS.novice = { gather: 1, firstWave: 360, wave: 14, grow: 4, think: 6, workers: 14, powers: ['frenzy'], towers: 1, study: 3, nests: 1, allies: { bee: 1, rhino: 1 } };
const n = +process.argv[2] || 6, from = +process.env.SEED || 1; // SEED=4 plays other matches than the first ones, and SIZE=large plays on the large map
if (process.argv[3] === 'garden') {
  // One campaign garden, played by the novice with the traits it would have by then: npm run balance 8 garden 3
  const { GARDENS, offer } = await import('../js/campaign.js'), i = +process.argv[4], G = GARDENS[i], traits = {}; let won = 0; const mins = [], low = [];
  for (let k = 0; k < i; k++) { const t = offer(k)[0]; traits[t] = (traits[t] || 0) + 1; }
  for (let s = from; s < from + n; s++) {
    const g = new Game({ seed: s, gather: [1, LEVELS[G.level].gather], kinds: ['black', G.foe], map: G.map, traits }), A = [new RivalAI(g, 0, 'novice'), new RivalAI(g, 1, G.level)];
    while (g.winner === null && g.time < 1800) { for (const a of A) a.step(STEP); g.step(STEP); g.events.length = 0; }
    won += g.winner === 0; mins.push((g.time / 60).toFixed(1) + (g.winner === null ? '?' : '')); low.push(Math.round(g.colonies[0].low * 100));
  }
  console.log(`${i + 1}. ${G.name}: won ${won}/${n}, minutes ${mins.join(' ')}, lowest nest health ${low.join(' ')}`); process.exit();
}
if (process.argv[3] === 'daily') {
  // Daily challenges played by the novice, one after another: npm run balance 7 daily 1 starts at number 1. SEEDS=3 plays each three times.
  const { challenge, setup, open } = await import('../js/daily.js'), first = +process.argv[4] || 1, tries = +process.env.SEEDS || 1;
  for (let d = first; d < first + n; d++) {
    const C = challenge(d); let won = 0; const mins = [];
    for (let k = 0; k < tries; k++) {
      const g = open(new Game(setup(C)), C); for (let i = 0; i < k; i++) g.rand(); const A = [new RivalAI(g, 0, 'novice'), new RivalAI(g, 1, C.level)];
      while (g.winner === null && g.time < 1800) { for (const a of A) a.step(STEP); g.step(STEP); g.events.length = 0; }
      won += g.winner === 0; mins.push((g.time / 60).toFixed(1) + (g.winner === null ? '?' : g.winner ? 'L' : ''));
    }
    console.log(`#${d} ${C.map}, ${C.twist}, ${C.own} against ${C.foe}, ${C.level}: won ${won}/${tries}, minutes ${mins.join(' ')}`);
  }
  process.exit();
}
const only = process.argv.slice(3, 5), kind = process.argv[5] || 'red', map = process.argv[6] || 'meadow'; // optionally one pairing, such as: npm run balance 8 novice normal
for (const [p, r] of only.length === 2 ? [only] : [['normal', 'normal'], ['novice', 'easy'], ['novice', 'normal'], ['normal', 'easy'], ['normal', 'hard']]) {
  let won = 0; const mins = [];
  for (let s = from; s < from + n; s++) {
    const g = new Game({ seed: s, gather: [LEVELS[p].gather, LEVELS[r].gather], kinds: [process.argv[7] || 'black', kind], map, size: process.env.SIZE || 'small' }), A = [new RivalAI(g, 0, p), new RivalAI(g, 1, r)];
    while (g.winner === null && g.time < 1800) { for (const a of A) a.step(STEP); g.step(STEP); g.events.length = 0; }
    won += g.winner === 0; mins.push((g.time / 60).toFixed(1) + (g.winner === null ? '?' : ''));
  }
  console.log(`${p} vs ${r} ${kind} on ${map}: first side won ${won}/${n}, minutes ${mins.join(' ')}`);
}
