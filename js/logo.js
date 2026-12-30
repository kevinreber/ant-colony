// The big brass logo on the title screen. Ants carry its letters in, then a few keep wandering over them.
// The letters are outlines of Alfa Slab One (SIL Open Font License), so nothing has to load. The first O of the name is drawn as a nest.
const LETTERS = [
  'M207.9 172.1H219.1V218H109.3V172.1H126.1L121.6 149.6H83.5L79 172.1H95.8V218H0V172.1H11.2L58.6 0H160.6ZM89.7 119.9H115.5L104 64.2H101.2Z',
  'M389 0H480.9V46H466.9V218H388.1L306 91.6V172.1H319.5V218H227.5V172.1H241.6V46H227.5V0H328.7L402.4 112.4V46H389Z',
  'M700 67.8H651.8V46H633.9V172.1H653.5V218H535.8V172.1H555.4V46H537.5V67.8H489.3V0H700Z',
  'M0 344.2Q0 257 84.8 257Q105.3 257 123 262Q140.6 266.9 149.3 273V327.1H97.3V311.5Q97.3 303.3 93.7 299.4Q90 295.5 82.6 295.5Q75.3 295.5 71.6 299.4Q67.9 303.3 67.9 311.5V376.8Q67.9 385 71.6 388.9Q75.3 392.8 82.6 392.8Q90 392.8 93.7 388.9Q97.3 385 97.3 376.8V359.3H149.3V415.3Q140.4 421.4 123 426.4Q105.6 431.3 85.2 431.3Q44.3 431.3 22.2 410.6Q0 389.8 0 344.2Z',
  'M325.8 428.3V392.8H336.6V295.5H325.8V260H417V295.5H397.1V392.8H416.6V372.9H459.7V428.3Z',
  'M465.3 344.2Q465.3 298.5 486.8 277.8Q508.3 257 547.9 257Q587.5 257 609 277.8Q630.5 298.5 630.5 344.2Q630.5 389.8 609 410.6Q587.5 431.3 547.9 431.3Q508.3 431.3 486.8 410.6Q465.3 389.8 465.3 344.2ZM562.6 376.8V311.5Q562.6 303.3 558.9 299.4Q555.3 295.5 547.9 295.5Q540.6 295.5 536.9 299.4Q533.2 303.3 533.2 311.5V376.8Q533.2 385.3 536.9 389Q540.6 392.8 547.9 392.8Q555.3 392.8 558.9 388.9Q562.6 385 562.6 376.8Z',
  'M760.8 260H831.7V295.5H820.9V428.3H760.1L696.7 330.7V392.8H707.1V428.3H636.2V392.8H647V295.5H636.2V260H714.3L771.1 346.8V295.5H760.8Z',
  'M933.6 260H1000V295.5H991.3L949.6 370.3V392.8H960.4V428.3H878.2V392.8H889V370.3L846 295.5H837.3V260H921V295.5H913.5L926.2 329H928.4L941.2 295.5H933.6Z',
];

const NEST = { x: 237, y: 344, r: 91 };
// Where each letter's carrier walks, under its feet, and how long it waits. The right-hand letters lead, so they arrive in single file.
const FEET = [[110, 214], [354, 214], [595, 214], [75, 436], [393, 436], [548, 436], [734, 436], [919, 436]];
const WAIT = [0.24, 0.13, 0.02, 0.44, 0.33, 0.24, 0.14, 0.04];
// Up and down these lines the wanderers pace: x, y, x, y, seconds for a lap, size.
const WALKS = [[595, 62, 595, 172, 9, 80], [276, 34, 436, 186, 13, 80], [368, 288, 368, 400, 10, 68], [668, 290, 798, 402, 12, 68]];

// An ant centred on 0, 0, facing right.
const ant = (size, body, band) => `<g transform="rotate(90) scale(${size / 64}) translate(-32 -34)"><g fill="none" stroke="${body}" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="3.600" d="M27 31L15 24L11 13M27 34.500L12 35L6 42M27.500 38L16 46L13 56M37 31L49 24L53 13M37 34.500L52 35L58 42M36.500 38L48 46L51 56"/><path stroke-width="4" d="M27.500 14Q21.500 8 28.500 4M36.500 14Q42.500 8 35.500 4"/></g><g fill="${body}"><path d="M32 11.500c6 0 9 3.600 8.300 8.200C39.600 24.300 36 27 32 27s-7.600-2.700-8.300-7.300C23 15.100 26 11.500 32 11.500z"/><ellipse cx="32" cy="33.500" rx="5.600" ry="7"/><path d="M32 40c6.500 0 9.500 5 9 10.500C40.400 56.500 36.500 61 32 61s-8.400-4.500-9-10.500C22.500 45 25.500 40 32 40z"/></g><path d="M24.500 49.500q7.500 3.500 15 0" fill="none" stroke="${band}" stroke-width="3" stroke-linecap="round"/><g fill="#fff"><circle cx="28" cy="17" r="1.700"/><circle cx="36" cy="17" r="1.700"/></g></g>`;
const gold = size => ant(size, '#ffbe45', '#5a2c10'), dark = size => ant(size, '#1c120a', '#e8bb57');
function mouth() {
  const { x, y, r } = NEST, crumbs = Array.from({ length: 34 }, (_, i) => { const a = i / 34 * Math.PI * 2, j = i * 7 % 5 / 5; return `<circle cx="${(x + Math.cos(a) * r * (0.86 + j * 0.1)).toFixed(1)}" cy="${(y + Math.sin(a) * r * (0.86 + j * 0.1)).toFixed(1)}" r="${(r * (0.09 + (i * 3 % 7) / 100)).toFixed(1)}" fill="${i % 3 ? '#b8691f' : '#7a3d12'}"/>`; }).join('');
  return `<g class="mouth"><circle cx="${x}" cy="${y + 12}" r="${r + 15}" fill="#1a0d05"/><circle cx="${x}" cy="${y}" r="${r * 0.93}" fill="#b8691f"/>${crumbs}<circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="#7a3d12"/><circle cx="${x}" cy="${y + 2}" r="${r * 0.55}" fill="#120a05"/></g>`;
}
// A narrow lap: along the line, round, and back.
function lap([x1, y1, x2, y2, secs, size], still) {
  const d = Math.hypot(x2 - x1, y2 - y1), nx = (y1 - y2) / d * 9, ny = (x2 - x1) / d * 9, p = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  if (still) return `<g transform="translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${(Math.atan2(y1 - y2, x1 - x2) * 180 / Math.PI).toFixed(0)})">${dark(size)}</g>`;
  return `<g>${dark(size)}<animateMotion dur="${secs}s" begin="-${secs / 3}s" repeatCount="indefinite" rotate="auto" path="M${p(x1 - nx, y1 - ny)}L${p(x2 - nx, y2 - ny)}A9 9 0 0 1 ${p(x2 + nx, y2 + ny)}L${p(x1 + nx, y1 + ny)}A9 9 0 0 1 ${p(x1 - nx, y1 - ny)}Z"/></g>`;
}
// Three layers, so that the walking ants never make the browser repaint the letters or their glow.
// enter: play the entrance. still: nothing moves, for players who ask for less motion.
export function brass(enter, still) {
  const all = (attrs, extra = '') => `<g ${attrs}>${LETTERS.map((d, i) => `<path class="lt" style="--w:${WAIT[i]}s" d="${d}"${extra}/>`).join('')}</g>`, box = 'viewBox="-30 -30 1060 500" aria-hidden="true"';
  return `<span class="brass${enter && !still ? ' enter' : ''}${still ? ' still' : ''}" role="img" aria-label="Ant Colony"><svg class="glow" ${box}><filter id="lgb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26"/></filter><g fill="#ff8a1e" opacity=".5" filter="url(#lgb)">${LETTERS.map(d => `<path d="${d}"/>`).join('')}<circle cx="${NEST.x}" cy="${NEST.y}" r="${NEST.r}"/></g></svg>
<svg ${box}><linearGradient id="lgf" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="428"><stop offset="0" stop-color="#fff0b8"/><stop offset=".3" stop-color="#ffc94a"/><stop offset=".62" stop-color="#f09a24"/><stop offset="1" stop-color="#c9560f"/></linearGradient>${all('fill="#1a0d05" stroke="#1a0d05" stroke-width="34" stroke-linejoin="round" transform="translate(0 12)"')}${all('fill="#7a3208" stroke="#7a3208" stroke-width="6" stroke-linejoin="round" transform="translate(0 12)"')}${all('fill="url(#lgf)" stroke="#ffeab0" stroke-width="3" stroke-linejoin="round"')}${mouth()}</svg>
<svg ${box}>${enter && !still ? FEET.map(([x, y], i) => `<g class="carry" style="--w:${WAIT[i]}s"><g transform="translate(${x - 34} ${y})">${gold(74)}</g><g transform="translate(${x + 40} ${y})">${gold(74)}</g></g>`).join('') : ''}<g class="late">${WALKS.map(w => lap(w, still)).join('')}<g transform="translate(${NEST.x + 10} ${NEST.y - 16}) rotate(-52)"><g class="peek">${gold(98)}</g></g></g><g class="boss"><g transform="translate(852 112) rotate(-52)"><g class="sway">${gold(200)}</g></g></g></svg></span>`;
}
