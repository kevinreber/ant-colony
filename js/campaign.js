// The campaign: eight gardens in order, and the traits a colony keeps between them.
import { rng } from './sim.js';

// par: minutes for the second star. at: where the garden sits on the campaign map, in percent.
export const GARDENS = [
  { name: 'The front step', map: 'step', foe: 'red', level: 'first', par: 14, at: [9, 68], about: 'A quiet corner to learn in. A small red colony has moved in next door, and there is a hill worth holding.' },
  { name: 'The vegetable patch', map: 'patch', foe: 'red', level: 'easy', par: 14, at: [21, 30], about: 'Rows of cabbages, and beetles that guard the best berries.' },
  { name: 'The pond', map: 'pond', foe: 'termite', level: 'easy', par: 15, at: [32.5, 68], about: 'Water splits the ground in two. Termites hold the far bank, and frogs and fish watch the banks.' },
  { name: 'The rose bed', map: 'roses', foe: 'fire', level: 'medium', par: 18, at: [44, 30], about: 'Fire ants swarm between the pots, and an antlion waits under the sand.' },
  { name: 'The old stump', map: 'stump', foe: 'termite', level: 'normal', par: 19, at: [56, 68], about: 'The termites\' home ground. They will not give it up easily.' },
  { name: 'The great lawn', map: 'lawn', foe: 'red', level: 'tough', par: 20, at: [67.5, 30], about: 'A stream cuts across the red queen\'s own ground. A mantis guards the middle. Take it and the way out of the garden is open.' },
  { name: 'The frozen pond', map: 'ice', foe: 'termite', level: 'tough', par: 22, at: [79, 68], about: 'Winter has come early here. Ants slide on the ice, and hungry fish wait under the holes.' },
  { name: 'The volcano', map: 'lava', foe: 'fire', level: 'tough', par: 24, at: [91, 30], about: 'The last nest stands beyond rivers of lava. Watch for gas, fire dragonflies and whatever swims in there.' },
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

export const fresh = () => ({ stars: [], traits: {}, pick: false });

// Three different traits to choose from after winning garden i.
export function offer(i) {
  const r = rng(i * 7919 + 3), pool = Object.keys(TRAITS);
  return [0, 1, 2].map(() => pool.splice(Math.floor(r() * pool.length), 1)[0]);
}

// One star for winning, one for speed, one for keeping the nest above half health.
export const starsFor = (garden, minutes, lowest) => [true, minutes <= garden.par, lowest >= 0.5];
