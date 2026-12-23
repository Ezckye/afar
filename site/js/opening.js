// The opening. This runs before the rest of the code has arrived. It starts the downloads and shows how far along they are: the name
// fills with light, the sky brightens like a long exposure, and a line says how far light has gone in the meantime.
import { SIZES, fetchEarly } from './arrivals.js';

/** Phones get pictures half the size. */
export const roomy =
  Math.max(screen.width, screen.height) * (devicePixelRatio || 1) > 2000 && !matchMedia('(pointer: coarse)').matches;
const wrongSize = roomy ? /(earth|night|sea|relief)-2k/ : /galaxy|(earth|night|sea|relief)\.webp/,
  share = fetchEarly(Object.keys(SIZES).filter(url => !wrongSize.test(url)));

const body = document.body,
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
  number = new Intl.NumberFormat('en'),
  far = document.querySelector('.arriving .far'),
  here = document.querySelector('.arriving .here');
/** What light has gone past, by the kilometres it has covered. The Moon and Webb are at their usual distances. */
const PASSED = [
  [1.5e6, 'Past the Webb telescope.'],
  [384400, 'Past the Moon.'],
];
let done = false, // everything is here
  stuck = false,
  shown = 0,
  last = 0,
  spoken = 0;

function tick(now) {
  if (!body.classList.contains('opening')) return;
  requestAnimationFrame(tick);
  const real = done ? 1 : share();
  shown = calm ? real : shown + (real - shown) * (1 - Math.exp((last - now) / 180));
  last = now;
  if (shown > 0.995) shown = 1;
  body.style.setProperty('--arrived', `${(shown * 100).toFixed(1)}%`);
  if (now - spoken < (calm ? 1000 : 90)) return;
  spoken = now;
  const km = (299792.458 * now) / 1000,
    past = PASSED.find(p => km > p[0])?.[1] ?? '';
  far.firstElementChild.textContent = `${number.format(Math.round(km / 1e4) * 1e4)} km`;
  if (far.lastElementChild.textContent !== past) far.lastElementChild.textContent = past;
  if (now > 2e4 && !here.children.length)
    offerRetry('Nothing has arrived. The connection may be very slow, or something is blocking it.');
}
function offerRetry(why) {
  here.innerHTML = `${why} <button>Try again</button>`;
  here.lastElementChild.onclick = () => location.reload();
}

export const opening = {
  /** Something has arrived. Add it to the list. */
  add(text) {
    if (stuck) return;
    if (here.querySelector('button')) here.textContent = ''; // it was only slow
    here.insertAdjacentHTML('beforeend', `<span>${text.length < 40 ? text.replaceAll(' ', '\u00a0') : text}</span> `);
  },
  /** How bright the sky should be: 0 at the start, 1 once everything is here. */
  get exposure() {
    return shown;
  },
  finish() {
    done = true;
  },
  /** It can't go on. Say why, and offer the one thing that may help. */
  stuck(why) {
    stuck = true;
    offerRetry(why);
  },
};
requestAnimationFrame(tick);

/**
 * Is there a newer page than this one? A browser may show its own copy for ten minutes, so ask, and start over with the new one if the page
 * has not opened yet. Each release has a name, which is in the address of its code. See tools/stamp.mjs.
 */
export const newer = (async () => {
  const release = text => text.match(/\/?js-(\w+)\//)?.[1],
    mine = release(import.meta.url);
  if (!mine) return false; // not published, but on the computer of someone who works on it
  try {
    const r = await fetch(location.pathname, { cache: 'no-cache' }),
      theirs = r.ok && release(await r.text());
    if (!theirs || theirs === mine || sessionStorage.getItem('release') === theirs) return false; // one try for each
    sessionStorage.setItem('release', theirs);
    return true;
  } catch {
    return false;
  }
})();
newer.then(yes => yes && body.classList.contains('opening') && location.reload());
