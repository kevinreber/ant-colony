// The sounds of the garden itself: animals, weather and hazards. All of them are made here, so there are no audio files to load.
import { rng } from './sim.js';

// Each sound is a list of layers.
// ['tone', wave, from Hz, to Hz, start, length, loudness, wobble Hz, wobble depth] is a note that slides.
// ['air', filter, from Hz, to Hz, start, length, loudness, sharpness] is filtered noise, for wind, splashes, fire and claws.
const flaps = (n, gap, at, loud) => Array.from({ length: n }, (_, i) => ['air', 'bandpass', 500, 180, at + i * gap, gap * 0.9, loud, 0.8]);
export const SOUNDS = {
  // the bird: a harsh cry as it circles, then a screech, wings and a peck
  cry: [['tone', 'sawtooth', 2300, 1500, 0, 0.5, 0.1, 34, 160], ['tone', 'triangle', 2350, 1480, 0, 0.55, 0.16, 34, 160], ['tone', 'triangle', 1900, 1350, 0.62, 0.34, 0.1, 30, 120]],
  dive: [['tone', 'sawtooth', 2900, 1300, 0, 0.36, 0.13, 40, 220], ['air', 'bandpass', 900, 2600, 0, 0.3, 0.2, 1], ...flaps(5, 0.11, 0.3, 0.42), ['tone', 'square', 420, 160, 0.34, 0.06, 0.12], ['tone', 'square', 420, 160, 0.5, 0.06, 0.12]],
  song: [['tone', 'sine', 2600, 3300, 0, 0.09, 0.07], ['tone', 'sine', 3200, 2500, 0.13, 0.1, 0.07], ['tone', 'sine', 2800, 3500, 0.3, 0.08, 0.06], ['tone', 'sine', 3400, 2900, 0.42, 0.18, 0.06, 28, 180]],
  tweet: [['tone', 'sine', 3700, 2900, 0, 0.12, 0.06], ['tone', 'sine', 3700, 2900, 0.2, 0.12, 0.05], ['tone', 'sine', 3700, 2800, 0.4, 0.14, 0.04]],
  owl: [['tone', 'sine', 390, 350, 0, 0.32, 0.16], ['tone', 'sine', 400, 340, 0.5, 0.18, 0.12], ['tone', 'sine', 395, 330, 0.74, 0.6, 0.16, 6, 8]],
  // the volcano
  bubble: [0, 0.16, 0.27, 0.45, 0.62, 0.8, 1.02, 1.2].map((t, i) => ['tone', 'sine', 90 + (i * 37) % 70, 260 + (i * 53) % 160, t, 0.12, 0.3]),
  blip: [['tone', 'sine', 80, 230, 0, 0.16, 0.24], ['air', 'lowpass', 500, 200, 0.12, 0.12, 0.1, 1]],
  surge: [['air', 'lowpass', 300, 1500, 0, 0.5, 0.6, 1], ['tone', 'sawtooth', 70, 150, 0, 0.7, 0.16, 26, 26], ['air', 'highpass', 3000, 5000, 0.25, 0.9, 0.08, 1]],
  erupt: [['tone', 'sine', 95, 34, 0, 0.8, 0.6], ['air', 'lowpass', 1600, 160, 0, 1.1, 0.7, 1], ['air', 'highpass', 2500, 4500, 0.2, 1.3, 0.09, 1]],
  rumble: [['air', 'lowpass', 110, 190, 0, 2.6, 1.6, 2], ['tone', 'sine', 42, 34, 0, 2.6, 0.4, 7, 5]],
  gas: [['air', 'highpass', 2600, 4200, 0, 3.8, 0.13, 1], ['air', 'bandpass', 700, 420, 3.6, 5, 0.3, 0.8]],
  fire: [['air', 'bandpass', 300, 1500, 0, 0.8, 0.16, 1.5], ['air', 'lowpass', 700, 1500, 0.8, 1.2, 0.8, 1], ['air', 'bandpass', 2200, 1100, 0.8, 1.2, 0.2, 0.7], ['tone', 'sawtooth', 75, 58, 0.8, 1.1, 0.1, 31, 18]],
  // the garden
  step: [['tone', 'sine', 88, 30, 0, 0.5, 0.8], ['air', 'lowpass', 420, 90, 0, 0.35, 0.8, 1], ['air', 'bandpass', 1500, 700, 0.05, 0.28, 0.12, 0.8]],
  burn: [['air', 'highpass', 4200, 5600, 0, 1.2, 0.13, 1], ['tone', 'sine', 2900, 3100, 0, 0.9, 0.03, 9, 90]],
  leap: [['air', 'bandpass', 500, 2100, 0, 0.32, 0.5, 0.8], ['tone', 'sine', 170, 520, 0, 0.16, 0.2], ['air', 'bandpass', 1500, 380, 0.42, 0.55, 0.42, 0.7]],
  croak: [0, 0.3].flatMap(t => [['tone', 'sawtooth', 150, 95, t, 0.22, 0.2, 38, 40], ['tone', 'square', 300, 190, t, 0.2, 0.06, 38, 60]]),
  lick: [['air', 'bandpass', 700, 2600, 0, 0.1, 0.5, 1], ['tone', 'sine', 420, 900, 0, 0.07, 0.16], ['tone', 'sine', 240, 90, 0.2, 0.12, 0.3]],
  ripple: [['tone', 'sine', 240, 520, 0, 0.1, 0.14], ['tone', 'sine', 280, 600, 0.3, 0.1, 0.12], ['tone', 'sine', 220, 560, 0.7, 0.12, 0.14]],
  hop: [['tone', 'sine', 130, 260, 0, 0.12, 0.2], ['air', 'lowpass', 700, 250, 0.5, 0.14, 0.4, 1]],
  clap: [['air', 'bandpass', 1900, 700, 0, 0.09, 0.8, 1], ['tone', 'square', 230, 90, 0, 0.09, 0.14], ['air', 'lowpass', 500, 250, 0.2, 0.3, 0.2, 2]],
  swarm: [['tone', 'sawtooth', 150, 215, 0, 1.5, 0.09, 23, 14], ['tone', 'sawtooth', 163, 232, 0.05, 1.5, 0.08, 29, 16]],
  skitter: Array.from({ length: 16 }, (_, i) => ['air', 'bandpass', 2300 + (i % 4) * 420, 1700, i * 0.055, 0.03, 0.42, 3]),
  drone: [['tone', 'sawtooth', 92, 78, 0, 1.4, 0.13, 17, 9], ['tone', 'sawtooth', 97, 84, 0, 1.4, 0.1, 19, 9]],
  pounce: [['air', 'bandpass', 600, 2300, 0, 0.18, 0.4, 1], ['tone', 'sine', 150, 60, 0.36, 0.14, 0.4]],
  twig: [['air', 'highpass', 1800, 1200, 0, 0.03, 0.6, 1], ['tone', 'triangle', 520, 130, 0, 0.16, 0.26, 38, 60], ['air', 'bandpass', 700, 1800, 0.02, 0.2, 0.28, 1]],
  puff: [['tone', 'sine', 210, 80, 0, 0.1, 0.4], ['air', 'lowpass', 1500, 380, 0, 0.8, 0.38, 1]],
  powder: [1900, 2300, 2850, 3400, 3000].map((f, i) => ['tone', 'sine', f, f * 1.01, i * 0.07, 0.45, 0.05]),
  web: [['air', 'highpass', 2200, 5200, 0, 0.24, 0.22, 1]],
  acid: [['air', 'highpass', 3000, 5200, 0, 0.8, 0.14, 1], ['tone', 'sine', 260, 90, 0, 0.09, 0.24]],
  dig: [0, 0.12, 0.24].map(t => ['air', 'bandpass', 900, 500, t, 0.09, 0.34, 1]),
  thud: [['tone', 'sine', 110, 36, 0, 0.35, 0.7], ['air', 'lowpass', 600, 120, 0, 0.25, 0.6, 1]],
  // bug spray and the mower
  hiss: [['air', 'highpass', 3200, 4600, 0, 1.5, 0.12, 1], ['tone', 'square', 700, 900, 0, 0.04, 0.05]],
  engine: [['tone', 'sawtooth', 38, 82, 0, 1.6, 0.16, 24, 14], ['air', 'lowpass', 300, 700, 0, 1.7, 0.4, 1], ['tone', 'sawtooth', 41, 88, 0.2, 1.4, 0.12, 27, 14]],
  // the moon
  crackle: [0, 0.14, 0.23, 0.5, 0.62, 0.9, 1.1, 1.25].map((t, i) => ['air', 'highpass', 2600 + (i * 700) % 1900, 2000, t, 0.03, 0.4, 1]),
  sparks: [['tone', 'sawtooth', 110, 96, 0, 1.6, 0.1, 60, 60], ['air', 'highpass', 3000, 2200, 0, 0.3, 0.3, 1], ['air', 'bandpass', 2400, 1600, 0.2, 1.4, 0.1, 3]],
  zap: [['tone', 'sawtooth', 900, 120, 0, 0.14, 0.16], ['air', 'highpass', 3500, 1500, 0, 0.12, 0.4, 1]],
  aim: [['tone', 'square', 880, 880, 0, 0.06, 0.05], ['tone', 'square', 880, 880, 0.32, 0.06, 0.05], ['tone', 'square', 1180, 1180, 0.64, 0.05, 0.06], ['tone', 'square', 1180, 1180, 0.82, 0.05, 0.06]],
  // the gnome and the fairy
  stir: [['air', 'bandpass', 700, 260, 0, 0.5, 0.5, 2], ['tone', 'sawtooth', 120, 170, 0.5, 0.22, 0.14, 22, 20], ['tone', 'sawtooth', 160, 95, 0.76, 0.3, 0.14, 22, 20]],
  heave: [['tone', 'sawtooth', 110, 185, 0, 0.35, 0.12, 20, 16]],
  shatter: [['air', 'highpass', 2600, 4200, 0, 0.35, 0.35, 1], ['tone', 'triangle', 1900, 1300, 0, 0.12, 0.12], ['tone', 'triangle', 2500, 1700, 0.08, 0.14, 0.1], ['tone', 'sine', 130, 50, 0, 0.3, 0.4]],
  giggle: [1500, 1800, 1650, 2000].map((f, i) => ['tone', 'sine', f, f * 1.18, i * 0.1, 0.07, 0.07]),
  dust: [2093, 2637, 3136, 2794, 3520].map((f, i) => ['tone', 'sine', f, f, i * 0.07, 0.3, 0.045]),
  poof: [['air', 'bandpass', 900, 2800, 0, 0.3, 0.25, 1], ['tone', 'sine', 3136, 1568, 0.05, 0.5, 0.08]],
  laser: [['tone', 'sawtooth', 1500, 260, 0, 0.62, 0.12, 40, 60], ['tone', 'sine', 750, 130, 0, 0.6, 0.2]],
  blink: [['tone', 'sine', 300, 1900, 0, 0.16, 0.14], ['tone', 'sine', 1700, 420, 0.14, 0.24, 0.12, 24, 90]],
  saucer: [['tone', 'sine', 420, 640, 0, 2.6, 0.12, 5, 90], ['tone', 'triangle', 212, 322, 0, 2.6, 0.1, 5, 45]],
  beamed: [['tone', 'sine', 400, 2200, 0, 0.7, 0.14, 14, 70], ['tone', 'sine', 600, 3000, 0.1, 0.6, 0.07, 14, 90]],
  meteor: [['tone', 'sine', 90, 30, 0, 0.7, 0.7], ['air', 'lowpass', 1400, 120, 0, 0.9, 0.8, 1]],
  whistle: [['tone', 'sine', 2100, 520, 0, 1.5, 0.08], ['air', 'bandpass', 2600, 700, 0, 1.6, 0.16, 2]],
  // the exploding ant
  swell: [['tone', 'sine', 180, 620, 0, 0.55, 0.16, 26, 40]],
  pop: [['tone', 'sine', 150, 38, 0, 0.45, 0.6], ['air', 'lowpass', 2400, 240, 0, 0.5, 0.75, 1], ['air', 'bandpass', 900, 380, 0.08, 0.5, 0.35, 3]],
  // weather
  thunder: [['air', 'lowpass', 900, 90, 0, 2.6, 1, 1], ['tone', 'sine', 62, 34, 0, 1.6, 0.3]],
  gust: [['air', 'bandpass', 320, 820, 0, 1.3, 0.5, 2], ['air', 'bandpass', 820, 260, 1.1, 1.6, 0.5, 2]],
  snow: [['air', 'lowpass', 900, 260, 0, 0.18, 0.8, 1], ['air', 'highpass', 3800, 3000, 0.03, 0.22, 0.1, 1]],
};
// Short, high or thin sounds need a push to be heard over the music.
const BOOST = { stir: 2, heave: 1.6, poof: 1.6, cry: 1.5, dive: 2.2, leap: 1.8, clap: 1.8, snow: 2.4, gust: 1.8, fire: 1.4, surge: 1.6, skitter: 1.6, web: 1.6, dig: 1.6, twig: 1.8, puff: 1.6, acid: 1.4, powder: 1.4 };
// What each event of a match sounds like. Events that aren't here have sounds of their own in audio.js, or none.
const EVENTS = {
  bird: 'dive', stomp: 'step', snowball: 'snow', burst: 'erupt', meteor: 'meteor', crackle: 'crackle', sparks: 'sparks', zap: 'zap', aim: 'aim', laser: 'laser', blink: 'blink', beamed: 'beamed', hiss: 'gas', inhale: 'fire', bubble: 'bubble', surge: 'surge', ripple: 'ripple', plunge: 'leap', croak: 'croak', lick: 'lick', hop: 'hop', powder: 'powder', web: 'web', pounce: 'pounce', twig: 'twig', spores: 'puff', acid: 'acid', burrow: 'dig', slam: 'thud', boom: 'pop', swell: 'swell', shovel: 'thud', stir: 'stir', heave: 'heave', shatter: 'shatter', giggle: 'giggle', dust: 'dust', poof: 'poof',
  snap: e => (e.what === 'hole' ? 'leap' : 'clap'), trouble: e => ({ bird: 'cry', glass: 'burn', steps: 'step', snow: 'gust', burst: 'rumble', spray: 'hiss', mower: 'engine', ufo: 'saucer', meteor: 'whistle' })[e.what], centipede: 'skitter', wasps: 'swarm', bombed: 'drone', rumble: 'rumble', night: 'owl', dawn: 'song',
};
// Heard wherever you are looking, because they concern the whole map or warn of something.
const FAR = new Set(['trouble', 'centipede', 'wasps', 'bombed', 'rumble', 'night', 'dawn']);
export const soundOf = e => { const s = EVENTS[e.kind]; return typeof s === 'function' ? s(e) : s; };
export const carries = e => FAR.has(e.kind);

// Sounds that go on and on: noise or a hum through a filter, louder and softer as they come and go. Wobble makes them breathe.
export const LOOPS = {
  stream: { type: 'bandpass', cut: 750, q: 0.6, loud: 0.11, wobble: [0.7, 260] }, rain: { type: 'highpass', cut: 1500, q: 0.4, loud: 0.05, wobble: [0.2, 200] },
  wind: { type: 'bandpass', cut: 420, q: 2.4, loud: 0.17, wobble: [0.13, 210] }, lava: { type: 'lowpass', cut: 170, q: 3, loud: 0.42, wobble: [0.4, 60] },
  burning: { type: 'highpass', cut: 4600, q: 0.6, loud: 0.05, wobble: [7, 700] }, wings: { hum: [118, 123], type: 'lowpass', cut: 420, q: 0.7, loud: 0.02, wobble: [0.5, 90] },
  mower: { hum: [62, 65.5, 124], type: 'lowpass', cut: 520, q: 1, loud: 0.085, wobble: [13, 160] }, spray: { type: 'highpass', cut: 3400, q: 0.5, loud: 0.05, wobble: [0.8, 300] },
  saucer: { hum: [220, 277, 331], type: 'bandpass', cut: 520, q: 1.5, loud: 0.05, wobble: [3.2, 260] },
  crickets: { type: 'bandpass', cut: 4300, q: 22, loud: 0.5, wobble: [0, 0], chirp: true },
};

export class Nature {
  constructor(ac, out = ac.destination) {
    this.ac = ac; this.master = ac.createGain(); this.master.gain.value = 1; const limit = ac.createDynamicsCompressor(); this.master.connect(limit).connect(out);
    this.noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = this.noise.getChannelData(0), r = rng(5); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    this.loops = {}; this.last = {};
  }
  // loud: 0 to 1, from how far away it is. pan: -1 left to 1 right.
  play(name, loud = 1, pan = 0) {
    const { ac } = this, t = ac.currentTime + 0.005; if (!SOUNDS[name] || loud < 0.03 || t - (this.last[name] ?? -9) < 0.12) return; this.last[name] = t;
    const bus = ac.createGain(), side = ac.createStereoPanner(), v = 0.94 + Math.random() * 0.12; bus.gain.value = loud * 0.55 * (BOOST[name] || 1); side.pan.value = pan; bus.connect(side).connect(this.master);
    for (const [kind, type, f0, f1, at, len, gain, a = 0, b = 0] of SOUNDS[name]) {
      const g = ac.createGain(), s = t + at, tone = kind === 'tone', src = tone ? ac.createOscillator() : ac.createBufferSource(), f = tone ? src : ac.createBiquadFilter();
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(gain, s + Math.min(0.02 + len * 0.12, len / 3)); g.gain.exponentialRampToValueAtTime(0.0004, s + len);
      f.type = type; f.frequency.setValueAtTime(f0 * v, s); f.frequency.exponentialRampToValueAtTime(f1 * v, s + len);
      if (tone) { src.connect(g); if (a) { const w = ac.createOscillator(), d = ac.createGain(); w.frequency.value = a; d.gain.value = b; w.connect(d).connect(src.frequency); w.start(s); w.stop(s + len); } src.start(s); }
      else { f.Q.value = a || 1; src.buffer = this.noise; src.loop = true; src.connect(f).connect(g); src.start(s, Math.random() * 2); }
      g.connect(bus); src.stop(s + len + 0.02);
    }
  }
  loop(name, loud, pan = 0) {
    let L = this.loops[name]; const { ac } = this, d = LOOPS[name]; if (!L) { if (loud < 0.02) return; L = this.loops[name] = this.start(d); }
    if (Math.abs(L.loud - loud) > 0.015 || (!loud && L.loud)) { L.loud = loud; L.g.gain.setTargetAtTime(loud * d.loud, ac.currentTime, 0.25); } if (Math.abs(L.pan - pan) > 0.04) { L.pan = pan; L.side.pan.setTargetAtTime(pan, ac.currentTime, 0.2); }
  }
  start(d) {
    const { ac } = this, g = ac.createGain(), side = ac.createStereoPanner(), f = ac.createBiquadFilter(), w = ac.createOscillator(), depth = ac.createGain(); g.gain.value = 0; f.type = d.type; f.frequency.value = d.cut; f.Q.value = d.q; w.frequency.value = d.wobble[0]; depth.gain.value = d.wobble[1]; w.connect(depth).connect(f.frequency); w.start();
    if (d.hum) for (const h of d.hum) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(); }
    else {
      const s = ac.createBufferSource(); let tape = this.noise; s.loop = true;
      // Crickets are the same noise cut into quick chirps, four at a time.
      if (d.chirp) { const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), q = b.getChannelData(0), src = this.noise.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / ac.sampleRate, u = t % 0.66, on = u < 0.24 || (t > 1 && u < 0.36) ? Math.max(0, Math.sin(u * Math.PI * 2 / 0.06)) : 0; q[i] = src[i] * on; } tape = b; }
      s.buffer = tape; s.connect(f); s.start();
    }
    f.connect(g).connect(side).connect(this.master); return { g, side, loud: 0, pan: 0 };
  }
  hush(on) { if (on === this.off) return; this.off = on; this.master.gain.setTargetAtTime(on ? 0 : 1, this.ac.currentTime, 0.08); }
}
