// Asks the weather archive of Open-Meteo how cloudy the nights of long ago were, one decade after the other, and keeps the answers in this browser.
import { store } from './state.js';
import { json } from '../feeds.js';
import { addressFor, decadesFrom, nightsOf, packed, unpacked } from '../nights.js';

/** No more than so many decades a minute: each of them counts as some 124 requests there, and one visitor may make 600 in a minute. */
const AT_ONCE = 4,
  MINUTE = 61e3,
  asked = []; // when we asked last
const rest = ms => new Promise(done => setTimeout(done, ms));
let queue = Promise.resolve();
async function ask(url) {
  const [old] = asked.slice(-AT_ONCE);
  if (asked.length >= AT_ONCE && Date.now() - old < MINUTE) await rest(MINUTE - (Date.now() - old));
  asked.push(Date.now());
  return json(url, 40e3);
}
/**
 * How much of the sky was behind clouds in the nights of all full Moons since `from`, as a map from the day of each to a number from 0 to 1. `tell` gets it whenever there is more of it, as a new map, and `goes` says whether anybody still wants
 * to know.
 */
export async function askNights(place, from, tell, goes) {
  const now = Date.now(),
    key = `nights:${place.lat.toFixed(1)},${place.lon.toFixed(1)}`,
    kept = store.get(key) ?? {};
  let all = new Map();
  const add = (nights, signs) => tell((all = new Map([...all, ...unpacked(nights, signs)])));
  for (const decade of decadesFrom(from, now)) {
    if (!goes()) return;
    const nights = nightsOf(place, decade, now),
      had = typeof kept[decade] === 'string' ? kept[decade] : '',
      missing = nights.slice(had.length);
    if (had) add(nights, had);
    if (!missing.length) continue;
    // One after the other, also if somebody has gone on to another city meanwhile.
    const answer = (queue = queue.catch(() => {}).then(() => (goes() ? ask(addressFor(place, missing)) : null)));
    const got = await answer;
    if (!got) return;
    kept[decade] = had + packed(missing, got);
    store.set(key, kept);
    add(nights, kept[decade]);
  }
}
