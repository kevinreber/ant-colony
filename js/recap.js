// Tells the story of a finished match from the two lines of army strength the game writes down.
export const EVERY = 10; // seconds between two points on a line

// When the winner took the lead for good, in seconds. 0 if they always had it, null if they won from behind.
export function turning(winner, loser) {
  const smooth = l => l.map((_, i) => { const s = l.slice(Math.max(0, i - 1), i + 2); return s.reduce((a, b) => a + b, 0) / s.length; });
  const w = smooth(winner), l = smooth(loser), n = Math.min(w.length, l.length); if (n < 3) return null;
  let i = n - 1; if (w[i] <= l[i]) return null;
  while (i >= 0 && w[i] > l[i]) i--;
  if (i < 0 || !l.slice(0, i + 1).some((v, k) => v > w[k])) return 0;
  return (i + 1) * EVERY;
}

// Every colony's line as a small drawing. at: a time to mark. names and colors: yours first.
export function graph(lines, total, at, names, colors) {
  const W = 600, H = 170, top = 16, base = 146, most = Math.max(60, ...lines.flat()), x = t => 4 + t / Math.max(EVERY, total) * (W - 8), y = v => base - v / most * (base - top);
  const path = l => l.map((v, i) => `${i ? 'L' : 'M'}${x(i * EVERY).toFixed(1)} ${y(v).toFixed(1)}`).join('') || 'M0 0';
  const step = [60, 120, 300, 600, 1200].find(s => total / s <= 6) || 1800, marks = []; for (let t = step; t < total - step * 0.3; t += step) marks.push(t);
  return `<figure class="graph"><figcaption><b>Army strength</b>${names.map((n, i) => `<span style="--c:${colors[i]}">${n}</span>`).join('')}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="How strong each army was over the match"><path d="M4 ${base}H${W - 4}" stroke="#6b5334"/>${marks.map(t => `<path d="M${x(t).toFixed(1)} ${top}V${base}" stroke="#4a3823"/><text x="${x(t).toFixed(1)}" y="${H - 6}" text-anchor="middle">${t / 60} min</text>`).join('')}${at ? `<path d="M${x(at).toFixed(1)} ${top - 8}V${base}" stroke="#f0cd7c" stroke-width="2" stroke-dasharray="5 5"/>` : ''}${lines.map((_, i) => lines.length - 1 - i).map(i => `<path d="${path(lines[i])}" fill="none" stroke="#15100b" stroke-width="6" stroke-linejoin="round"/><path d="${path(lines[i])}" fill="none" stroke="${colors[i]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</svg></figure>`;
}
