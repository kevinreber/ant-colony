// The music, played note by note, so there are no audio files to load. It is written in two layers over the same chords:
// a gentle one that always plays, and drums and low strings that fade in when your ants are fighting.
import { rng } from './sim.js';

// root: a MIDI note. chords: scale steps above it, one chord a bar. scale: the notes the melody may use. tempo: beats a minute.
export const TUNES = {
  menu:   { root: 50, tempo: 76, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], seed: 11, busy: 0.62 },
  garden: { root: 48, tempo: 84, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12], [0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 14]], seed: 4, busy: 0.5 },
  ice:    { root: 52, tempo: 66, scale: [0, 2, 3, 7, 10], chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], seed: 23, busy: 0.4, bell: true },
  moon:   { root: 47, tempo: 62, scale: [0, 2, 4, 6, 9, 11], chords: [[0, 4, 7], [2, 6, 9], [0, 7, 11], [9, 14, 18]], seed: 47, busy: 0.42, bell: true },
  lava:   { root: 45, tempo: 78, scale: [0, 3, 5, 7, 10], chords: [[0, 3, 7], [0, 3, 7], [8, 12, 15], [7, 10, 14]], seed: 31, busy: 0.36, drums: true },
};
const hz = m => 440 * 2 ** ((m - 69) / 12), BAR = 8; // eighth notes in a bar

// A two-bar phrase, its echo, a new phrase and the first again, so the ear has something to hold on to.
export function melody(tune) {
  const r = rng(tune.seed), S = tune.scale, note = i => S[((i % S.length) + S.length) % S.length] + 12 * Math.floor(i / S.length);
  const phrase = () => { let at = 5 + Math.floor(r() * 3); return Array.from({ length: BAR * 2 }, (_, i) => { if (i && r() > (i % 2 ? tune.busy * 0.7 : tune.busy * 1.2)) return null; at = Math.max(3, Math.min(11, at + Math.floor(r() * 5) - 2)); return note(at); }); };
  const a = phrase(), b = phrase(), echo = a.map((n, i) => (i > 11 ? (i === 12 ? note(5) : null) : n));
  return [...a, ...echo, ...b, ...echo];
}

export class Music {
  constructor(ac, out = ac.destination) {
    this.ac = ac; this.master = ac.createGain(); this.master.gain.value = 0;
    const limit = ac.createDynamicsCompressor(); this.master.connect(limit).connect(out);
    // A room to play in: two seconds of fading noise.
    const len = ac.sampleRate * 2, room = ac.createBuffer(2, len, ac.sampleRate), r = rng(9); for (const c of [0, 1]) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * (1 - i / len) ** 3; }
    this.room = ac.createConvolver(); this.room.buffer = room; const wet = ac.createGain(); wet.gain.value = 0.35; this.room.connect(wet).connect(this.master);
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    this.calm = ac.createGain(); this.war = ac.createGain(); this.war.gain.value = 0; for (const g of [this.calm, this.war]) { g.connect(this.master); g.connect(this.room); }
    this.heat = 0; this.volume = 0; this.name = '';
  }
  // Starts a tune from its first bar, unless it is the one already playing.
  tune(name) { if (name === this.name) return; this.name = name; this.T = TUNES[name]; this.line = melody(this.T); this.step = 0; this.next = this.ac.currentTime + 0.15; }
  setVolume(v, fade = 0.6) { if (v === this.volume) return; this.volume = v; this.master.gain.setTargetAtTime(v, this.ac.currentTime, fade / 3); }
  // heat: 0 when all is quiet, 1 in the thick of a battle.
  setHeat(h) { if (Math.abs(h - this.heat) < 0.02) return; this.heat = h; const t = this.ac.currentTime; this.war.gain.setTargetAtTime(h, t, h > 0.3 ? 0.5 : 1.6); this.calm.gain.setTargetAtTime(1 - h * 0.35, t, 1); }
  // Writes the notes for the next moment. Call it several times a second.
  run(ahead = 0.35) {
    if (!this.T) return; const now = this.ac.currentTime; if (this.next < now - 0.5) this.next = now + 0.1; // the tab was asleep
    while (this.next < now + ahead) { this.play(this.step++, this.next); this.next += 30 / this.T.tempo; }
  }
  tone(bus, type, f, t, len, gain, attack = 0.005, cut = 0) {
    const { ac } = this, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setTargetAtTime(0, t + Math.max(attack, len * 0.4), len * 0.22);
    if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l).connect(g); } else o.connect(g);
    g.connect(bus); o.start(t); o.stop(t + len * 1.6 + 0.05); return o;
  }
  tap(bus, t, len, gain, cut, kind = 'highpass') { const { ac } = this, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; f.type = kind; f.frequency.value = cut; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0002, t + len); s.connect(f).connect(g).connect(bus); s.start(t, (t * 7) % 0.8); s.stop(t + len); }
  drum(bus, t, f, gain) { const o = this.tone(bus, 'sine', f, t, 0.32, gain, 0.003); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09); this.tap(bus, t, 0.05, gain * 0.3, 900, 'lowpass'); }
  play(n, t) {
    const { T, calm, war } = this, i = n % BAR, bar = Math.floor(n / BAR), chord = T.chords[bar % T.chords.length], beat = 60 / T.tempo, R = T.root, verse = Math.floor(n / this.line.length);
    // Soft chords and a slow bass.
    if (!i) { chord.forEach((c, k) => { const f = hz(R + c + (k ? 0 : 12)); this.tone(calm, 'triangle', f * 0.998, t, beat * 4, 0.05, beat, 900); this.tone(calm, 'triangle', f * 1.003, t, beat * 4, 0.04, beat * 1.3, 700); }); }
    const low = R + (chord[0] % 12) - 12; if (i === 0 || i === 5) this.tone(calm, 'sine', hz(low), t, beat * (i ? 1 : 2), 0.16, 0.02);
    // The melody rests every third time round, and the chord is picked out instead.
    const rest = verse % 3 === 2, m = this.line[n % this.line.length];
    if (!rest && m !== null) this.pluck(calm, R + 12 + m, t, i % 4 ? 0.1 : 0.14);
    if (rest ? i % 2 === 0 : i === 3 || i === 6) this.pluck(calm, R + 12 + chord[(i >> 1) % 3], t, 0.055);
    if (!T.bell && bar > 1 && i % 2) this.tap(calm, t, 0.05, 0.022, 6500);
    if (T.drums && (i === 0 || i === 3)) this.drum(calm, t, 58, i ? 0.12 : 0.2);
    if (this.heat < 0.02) return;
    // Battle: war drums and short low strings on the same chords.
    if ([0, 3, 6].includes(i)) this.drum(war, t, i ? 82 : 62, i ? 0.26 : 0.42); if (i === 4) this.drum(war, t, 110, 0.18); if (bar % 4 === 3 && i > 4) this.drum(war, t, 130 - i * 8, 0.2);
    this.tap(war, t, 0.04, i % 2 ? 0.03 : 0.05, 5000);
    this.tone(war, 'sawtooth', hz(low + 12 + (i % 4 === 3 ? chord[2] - chord[0] : 0)), t, beat * 0.4, 0.085, 0.008, 620);
    if (i === 0 && bar % 2 === 0) for (const c of chord.slice(0, 2)) this.tone(war, 'sawtooth', hz(R + 12 + c), t, beat * 1.6, 0.045, 0.06, 1200);
  }
  // A thumb piano, or a small bell on the ice.
  pluck(bus, m, t, gain) { const f = hz(m), b = this.T.bell; this.tone(bus, 'sine', f, t, b ? 1.5 : 0.7, gain, 0.004); this.tone(bus, 'sine', f * (b ? 2.76 : 3), t, b ? 0.6 : 0.12, gain * 0.28, 0.002); }
}
