// Counts this visit. The numbers are only shown on the page about Afar, and only asked for once somebody opens it.
import { openPage, $ } from './state.js';
import { ACCOUNT, countIn, countUrl, sayVisits, totalUrls } from '../visits.js';
import { within } from '../arrivals.js';
import { num } from '../words.js';

const HOME = 'afar.ezcky.dev', // a copy of the page on somebody's computer doesn't count
  STAY = 4000, // whoever leaves sooner has not been here
  counted = !!ACCOUNT && location.hostname === HOME,
  quietly = { credentials: 'omit', referrerPolicy: 'no-referrer' };

/** Once the page has been in sight for a moment. A tab in the background waits until someone turns to it. */
const beenHere = () =>
  new Promise(done => {
    let wait;
    const look = () => {
      clearTimeout(wait);
      if (document.hidden) return;
      wait = setTimeout(() => {
        document.removeEventListener('visibilitychange', look);
        done();
      }, STAY);
    };
    document.addEventListener('visibilitychange', look);
    look();
  });
/** If a visitor's browser blocks the counter, that is their choice, and nothing else changes. */
export async function countVisit() {
  if (!counted) return;
  const from = document.referrer.startsWith(location.origin) ? '' : document.referrer;
  await beenHere();
  await fetch(countUrl({ from, robot: navigator.webdriver }), { ...quietly, cache: 'no-store' }).catch(() => {});
}

/** The page about Afar: what is real here, the keys, who made it, and how many have been here. */
export function openAbout() {
  openPage($('#real'));
  showVisits();
}
let asked = 0;
/** The numbers only change every few hours. */
async function showVisits() {
  if (!counted || Date.now() - asked < 36e5) return;
  asked = Date.now();
  const numbers = await Promise.all(
    totalUrls().map(url =>
      fetch(url, { ...quietly, signal: within(15e3) })
        .then(r => (r.ok ? r.json() : null))
        .then(countIn, () => null),
    ),
  );
  const text = sayVisits(numbers, num);
  $('#visits p').textContent = text;
  $('#visits').hidden = !text;
}
