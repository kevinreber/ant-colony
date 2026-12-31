// Anonymous counts of matches started and finished, so we can see where players stop. They go to Vercel Web Analytics as page
// views with made-up addresses such as /garden-3/won. No names, cookies or
// saved matches are sent. Vercel adds the country, browser and kind of device. Nothing is counted outside the live site.
import { SITE } from './daily.js';

// Minutes on the match clock that get a count of their own, to show how far people got before they left.
export const MARKS = [1, 3, 5, 10, 20];
export const place = m => (m.daily ? 'daily' : m.garden >= 0 ? `garden-${m.garden + 1}` : `battle-${m.level}`);
export const marksAt = time => MARKS.filter(m => time >= m * 60).length;

let on = false, passed = 0;
const send = path => { if (on) window.va('pageview', { route: path, path }); };

// Call once when the page opens. Opening the site with ?count=off stops counting in that browser for good, and ?count=on starts it again.
export function listen() {
  let off = false; const ask = new URLSearchParams(location.search).get('count');
  try { if (ask === 'off') localStorage.setItem('ants-uncounted', '1'); if (ask === 'on') localStorage.removeItem('ants-uncounted'); off = !!localStorage.getItem('ants-uncounted'); } catch { off = ask === 'off'; /* storage may be blocked */ }
  on = location.origin === SITE && !off; if (!on) return;
  window.va ||= function () { (window.vaq ||= []).push(arguments); };
  const s = document.createElement('script'); s.src = '/_vercel/insights/script.js'; s.defer = true; s.dataset.disableAutoTrack = '1'; document.head.append(s);
  send('/');
}
// A match begins, or goes on from where it was saved. Going on is not a second start.
export function started(match, time, saved) { passed = marksAt(time); if (!saved) send(`/${place(match)}/started`); }
export function playing(match, time) { while (passed < MARKS.length && time >= MARKS[passed] * 60) send(`/${place(match)}/${MARKS[passed++]}-min`); }
export function ended(match, won) { send(`/${place(match)}/${won ? 'won' : 'lost'}`); }
