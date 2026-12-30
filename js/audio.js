// A few short synthesised sounds, so there are no audio files to load.
let ac = null, muted = false; const last = {};
export const setMuted = m => { muted = m; };
export const context = () => ac;
export function unlock() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume().catch(() => {}); } catch { /* the game is fine without sound */ } }
const NOTES = {
  hatch: [[520, 0, 0.09], [780, 0.07, 0.12]], dug: [[180, 0, 0.16], [240, 0.12, 0.2]], bite: [[150, 0, 0.04]], splash: [[320, 0, 0.06]], die: [[300, 0, 0.09], [170, 0.06, 0.16]],
  power: [[330, 0, 0.12], [495, 0.08, 0.14], [660, 0.16, 0.25]],
  rain: [[240, 0, 0.3], [200, 0.2, 0.35], [170, 0.45, 0.5]],
  stomp: [[70, 0, 0.3], [48, 0.05, 0.4]], sizzle: [[900, 0, 0.12], [1250, 0.1, 0.16], [1000, 0.24, 0.2]],
  chirp: [[2100, 0, 0.07], [2600, 0.09, 0.07], [2300, 0.18, 0.12]], buzz: [[118, 0, 0.35], [140, 0.3, 0.35], [118, 0.6, 0.4]],
  order: [[410, 0, 0.05]], no: [[190, 0, 0.09], [150, 0.09, 0.12]], alarm: [[660, 0, 0.14], [500, 0.16, 0.14], [660, 0.32, 0.2]],
  win: [[523, 0, 0.18], [659, 0.16, 0.18], [784, 0.32, 0.18], [1046, 0.48, 0.5]], lose: [[392, 0, 0.25], [330, 0.24, 0.25], [262, 0.48, 0.6]],
};
export function play(name) {
  if (muted || !ac || ac.state !== 'running') return;
  const t = ac.currentTime; if (t - (last[name] ?? -9) < 0.09) return; last[name] = t;
  for (const [f, at, len] of NOTES[name]) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = name === 'bite' || name === 'alarm' || name === 'buzz' ? 'square' : 'triangle';
    o.frequency.setValueAtTime(f, t + at); if (name === 'bite' || name === 'splash' || name === 'die') o.frequency.exponentialRampToValueAtTime(f / 2, t + at + len);
    g.gain.setValueAtTime(name === 'bite' ? 0.02 : 0.07, t + at); g.gain.exponentialRampToValueAtTime(0.0005, t + at + len);
    o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + len + 0.02);
  }
}
