// The campaign: eight gardens in order, and the traits a colony keeps between them.
import { rng } from './sim.js';

// par: minutes for the second star. at: where the garden sits on the campaign map, in percent.
export const GARDENS = [
  { name: 'The front step', map: 'step', foe: 'red', level: 'first', par: 14, at: [9, 68], about: 'A quiet corner to learn in. A small red colony has moved in next door, and there is a hill worth holding.' },
  { name: 'The vegetable patch', map: 'patch', foe: 'red', level: 'easy', par: 14, at: [21, 30], about: 'Rows of cabbages, and beetles that guard the best berries.' },
  { name: 'The pond', map: 'pond', foe: 'termite', level: 'easy', par: 15, at: [32.5, 68], about: 'Water splits the ground in two. Termites hold the far bank, and frogs and fish watch the banks.' },
  { name: 'The meadow', map: 'meadow', foe: 'fire', level: 'easy', par: 18, at: [44, 30], about: 'Fire ants swarm over the open sand, and an antlion waits under it.' },
  { name: 'The great lawn', map: 'lawn', foe: 'red', level: 'medium', par: 20, at: [56, 68], about: 'The red queen\'s own ground. A mantis guards the middle, and nobody stops the lawn mower.' },
  { name: 'The frozen pond', map: 'ice', foe: 'termite', level: 'tough', par: 22, at: [67.5, 30], about: 'Winter has come early here. Ants slide on the ice, and hungry fish wait under the holes.' },
  { name: 'The volcano', map: 'lava', foe: 'fire', level: 'tough', par: 24, at: [79, 68], about: 'The next nest stands beyond rivers of lava. Watch for gas, fire dragonflies and whatever swims in there.' },
  { name: 'The moon', map: 'moon', foe: 'red', level: 'normal', par: 24, at: [91, 30], about: 'The red queen fled in a rocket. Follow her past robots, sparking poles and aliens, and finish this.' },
];

export const TRAITS = {
  jaws: { name: 'Strong jaws', does: 'Fighters bite 12% harder' },
  shell: { name: 'Thick shells', does: 'Every ant has 12% more health' },
  feet: { name: 'Swift feet', does: 'Every ant walks 8% faster' },
  carry: { name: 'Big loads', does: 'Workers carry one more piece of food each trip' },
  stores: { name: 'Full stores', does: 'Start each match with 80 more food' },
  brood: { name: 'Large family', does: 'Start each match with 3 more workers' },
  dig: { name: 'Quick diggers', does: 'Dig and grow 20% faster' },
  royal: { name: 'Royal scent', does: 'The queen\'s powers recharge 20% faster' },
};

// What winning each garden earns for good, in the same order. A look dresses your own ants in any match, a rule makes single battles harder, and a bug joins the Bugs tab.
export const REWARDS = [
  { kind: 'look', key: 'honey' }, { kind: 'rule', key: 'head' }, { kind: 'look', key: 'pearl' }, { kind: 'rule', key: 'nights' },
  { kind: 'bug', key: 'scorpion' }, { kind: 'look', key: 'frost' }, { kind: 'rule', key: 'wild' }, { kind: 'look', key: 'stardust' },
];
// The creature each of these gardens gives up once it has all three stars, by the garden's place in the list. The stars need not come from one match.
export const TAMED = { 2: 'croaker', 6: 'drake', 7: 'blinker' };
export const mastered = stars => !!stars && stars.every(Boolean);
const garden = key => { const i = REWARDS.findIndex(r => r.key === key); return i < 0 ? +Object.keys(TAMED).find(k => TAMED[k] === key) : i; };
// foe: traits every rival gets. The rest are rules the world itself follows, in sim.js.
export const RULES = {
  head: { name: 'Head start', does: 'Every rival begins with 320 more food and 9 more workers', foe: { stores: 4, brood: 3 } },
  nights: { name: 'Long nights', does: 'Night falls twice as often, so it is dark more than half the time' },
  wild: { name: 'Angry skies', does: 'Trouble strikes the middle ground twice as often' },
};
// Worked out from the stars, so gardens won before there were rewards count too.
export const earned = (campaign, kind) => [...REWARDS.filter((r, i) => r.kind === kind && campaign.stars[i]).map(r => r.key), ...(kind === 'bug' ? Object.keys(TAMED).filter(i => mastered(campaign.stars[i])).map(i => TAMED[i]) : [])];
export const wonAt = key => GARDENS[garden(key)].name;
export const foeTraits = rules => Object.assign({}, ...rules.map(k => RULES[k].foe || {}));

export const fresh = () => ({ stars: [], traits: {}, pick: false });

// Three different traits to choose from after winning garden i.
export function offer(i) {
  const r = rng(i * 7919 + 3), pool = Object.keys(TRAITS);
  return [0, 1, 2].map(() => pool.splice(Math.floor(r() * pool.length), 1)[0]);
}

// One star for winning, one for speed, one for keeping the nest above half health.
export const starsFor = (garden, minutes, lowest) => [true, minutes <= garden.par, lowest >= 0.5];
