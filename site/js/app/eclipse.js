// Watching eclipses: riding along with the Moon's shadow, standing under it, or seeing the Moon turn red.
import { state, scene, changed, narrow } from './state.js';
import { time, setTime, goLive, setZone, MIN, DAY } from './time.js';
import { fly, setView, openCard } from './navigate.js';
import { updateAddress } from './share.js';
import { known } from './know.js';
import { standing, UPS, anglesOf } from '../camera.js';
import { eclipsesAfter, eclipseOn } from '../eclipses.js';
import { EARTH_R, compass, earth, moon, lookToward } from '../astro.js';
import { fromRow, nearest } from '../place.js';
import { RAD, DEG, angle, dot, mul, sub, unit, toSky, clamp, lerp, smooth } from '../math.js';

let coming = null;
/** The next eclipses worth watching, soonest first. One that is going on now still counts. */
export function nextEclipses() {
  const now = Date.now();
  if (!coming || coming[0].span()[1] < now) coming = eclipsesAfter(now - 0.2 * DAY, 8).filter(e => e.span()[1] > now);
  return coming;
}
let first = null;
/** Only the very next one, which is found much sooner than all of them. */
export function nextEclipse() {
  const now = Date.now(),
    goesOn = e => e?.span()[1] > now;
  if (goesOn(coming?.[0])) return coming[0];
  for (let n = 1; !goesOn(first); n++) first = eclipsesAfter(now - 0.2 * DAY, n).at(-1);
  return first;
}
let total = null;
/** The next one in which the Moon covers all of the Sun. That can be years away. */
export function nextTotal() {
  const now = Date.now();
  if (total?.span()[1] > now) return total;
  for (let from = now - 0.2 * DAY; ; from = total.peak + DAY) {
    [total] = eclipsesAfter(from, 1);
    if (total.kind === 'sun' && total.type === 'total' && total.span()[1] > now) return total;
  }
}
let famous = null;
/** Others worth seeing, long ago or far ahead. */
export const famousEclipses = () => (famous ??= known.about?.eclipses.FAMOUS.map(eclipseOn)) ?? [];

const cities = new Map();
/** The cities that the full shadow passes over, in the order it gets there: [{ row, seen, high }]. `row` is from places.json, and `high` is how high the Sun stands. */
export function citiesUnder(e) {
  if (cities.has(e.key)) return cities.get(e.key);
  const all = state.data.places,
    track = e.kind === 'sun' && e.track();
  if (!all || !track) return [];
  const line = track.line.filter((_, i) => i % 3 === 0).map(p => compass(p.lat, p.lon).up),
    near = Math.cos(520 / 6371),
    under = [];
  for (const row of all) {
    const { up } = compass(row[3], row[4]);
    if (!line.some(way => dot(way, up) > near)) continue;
    const place = { lat: row[3], lon: row[4] },
      seen = e.from(place);
    if (seen?.whole && seen.up) under.push({ row, seen, high: sunFrom(place, seen.best).el });
  }
  under.sort((a, b) => a.seen.best - b.seen.best);
  cities.set(e.key, under);
  return under;
}
/** How good a city is to stand in: a long eclipse, many people, and the Sun not so high that there is no land in the picture with it. */
const worth = ({ row, seen, high }) => seen.whole.seconds * (1 + Math.log10(row[6] || 1e4) / 12) * smooth(2, 12, high) * (1 - 0.35 * smooth(45, 65, high));
/** The `n` best cities, in the order the shadow gets there. */
export const goodCities = (e, n) => {
  const under = citiesUnder(e),
    best = new Set([...under].sort((a, b) => worth(b) - worth(a)).slice(0, n));
  return under.filter(c => best.has(c));
};
/** Where to stand first: the city picked by hand, or else the best one, if there is any. */
export const bestCity = e => citiesUnder(e).find(({ row }) => row[0] === known.about?.eclipses.STAND[e.key]) ?? goodCities(e, 1)[0];

/** Where the Sun stands: its compass bearing and its height, in degrees. */
export const sunFrom = (place, ms) => lookToward(place, unit(mul(standing(place, ms).site, -1)), ms);
/** How fast the Moon's shadow moves over the ground, in km an hour. */
export function shadowSpeed(e, ms) {
  const [a, b] = [e.track().at(ms - 5e3), e.track().at(ms + 5e3)];
  return angle(compass(a.lat, a.lon).up, compass(b.lat, b.lon).up) * EARTH_R * 360;
}

/** Start a show: from when to when, and how fast at each moment. Without motion, stay at the best moment. */
function play(from, to, best, pace) {
  if (scene.calm) setTime(best, 0, null, 'eclipse');
  else setTime(from, 60, to, 'eclipse', ms => (scene.camera.flying ? 60 : pace(ms))); // wait for the camera to get there
}
/** Watch from space or, for an eclipse of the Moon, look up at it. */
export function watchEclipse(e) {
  const [first, last] = e.span(),
    track = e.kind === 'sun' && e.track(),
    [from, to] = track ? [track.start - 6 * MIN, track.end + 6 * MIN] : [first + 6 * MIN, last - 6 * MIN];
  setView(e.kind === 'sun' ? 'out' : 'sky');
  state.eclipse = { e, stand: null, followed: true };
  setZone(state.place.tz);
  play(from, to, e.peak, () => (to - from) / 27e3);
  if (e.kind === 'moon') return fly({ mode: 'sky', ...toSky(sub(moon(e.peak), earth(e.peak))), fov: narrow() ? 7.8 : 3.8 }, 4);
  const under = scene.eclipse.under(e, time.ms);
  fly({ mode: 'world', focus: 'earth', up: 'earth', dist: EARTH_R * (narrow() ? 4.2 : 2.7), ...anglesOf(UPS.earth, under), fov: 42, k: 0.42, aside: 1, roll: -9 }, 3.6, under);
}
/** Stand somewhere under the Moon's shadow and look at the Sun. `place` is like the visitor's own, with a name and a time zone. `spot` is what the address calls it. */
export function standUnder(e, place, spot = place.name) {
  const seen = e.from(place);
  if (!seen) return;
  const { start, end } = seen.whole ?? { start: seen.best - 4 * MIN, end: seen.best + 4 * MIN },
    steady = seen.whole ? clamp((end - start) / 11e3, 6, 40) : 60,
    /** Fast at first, and slower as the great moment comes near. Slowest of all when the Sun disappears, and when it comes back. */
    pace = ms => {
      const away = Math.max(start - 140e3 - ms, ms - end - 140e3),
        edge = Math.min(Math.abs(ms - start), Math.abs(ms - end));
      return Math.min(clamp(away / 1500, steady, 900), seen.whole ? clamp(edge / 1200, 6, 900) : 900);
    };
  if (narrow()) openCard(false); // clear the view
  setView('ground');
  state.eclipse = { e, stand: place, spot, seen, middle: { start, end }, followed: true };
  setZone(place.tz);
  play(seen.start - MIN, seen.end + MIN, seen.best, pace);
  fly({ mode: 'ground', place, ...facing(state.eclipse, time.ms) }, 3);
  changed(true);
  updateAddress();
}
export const standInCity = i => standUnder(state.pick.eclipse, fromRow(state.data.places[i]));
/** The address says "home" and not where that is, so whoever opens a shared link sees it from their own. */
export const standAtHome = e => standUnder(e, state.place, 'home');
/** Stand where it lasts longest, whatever is there. The nearest city tells what time it is. */
export function standDeepest(e) {
  const { lat, lon } = e.deepest;
  standUnder(e, { ...nearest(state.data.places, lat, lon), name: 'the middle of the path' }, 'middle');
}
/** Stand where an address says. */
export function standAt(e, spot) {
  if (spot === 'home') return standAtHome(e);
  if (spot === 'middle') return standDeepest(e);
  const city = state.data.places?.find(p => p[0] === spot);
  if (city) standUnder(e, fromRow(city));
}

/** A view with both the Sun and the land in it or, if the Sun is too high for that, only the sky. */
function wideView(high) {
  const alt = clamp(high * 0.47, 12, 30),
    fov = clamp(2 * Math.atan(Math.tan(Math.max(4, high - alt) * RAD) / 0.6) * DEG, narrow() ? 62 : 52, 84),
    up = smooth(48, 62, high);
  return { alt: lerp(alt, high - 12, up), fov: lerp(fov, 62, up) };
}
/** Where to look from the ground: at the land and the Sun to begin with, and close to the Sun at the great moment. */
function facing({ stand, middle: { start, end }, chosen }, ms) {
  const { az, el } = sunFrom(stand, ms),
    wide = wideView(el),
    // See the darkness fall first, then come closer. Stay for the first sunlight, and then step back.
    close = smooth(start - 25e3, start + Math.min(45e3, (end - start) * 0.35), ms) * (1 - smooth(end + 20e3, end + 130e3, ms)),
    fov = chosen ?? Math.exp(lerp(Math.log(wide.fov), Math.log(narrow() ? 6 : 3.4), close));
  return { az, alt: el - (el - wide.alt) * Math.min(1, fov / wide.fov) ** 1.9, fov };
}
/** Keep the shadow or the Sun in the picture, until someone drags it. Zooming is fine. Called once a frame, with how many fingers are down. */
export function followEclipse(fingers) {
  const w = state.eclipse,
    { camera } = scene;
  if (!w?.followed || camera.flying || w.e.kind === 'moon' || state.holding) return;
  const { lon, lat, az, alt, fov } = camera.view,
    now = w.stand ? [az, alt] : [lon, lat];
  if (fingers === 1) {
    if (w.last && Math.hypot(now[0] - w.last[0], now[1] - w.last[1]) > (w.stand ? fov * 0.015 : 1)) w.followed = false;
    return;
  }
  if (w.at === time.ms && w.fov === fov) return; // nothing has moved
  if (!w.stand) camera.go({}, { seconds: 0, ms: time.ms, onto: scene.eclipse.under(w.e, time.ms) });
  else {
    if (w.fov && Math.abs(fov / w.fov - 1) > 0.004) w.chosen = fov;
    camera.go(facing(w, time.ms), { seconds: 0, ms: time.ms });
  }
  const { view } = camera;
  Object.assign(w, { at: time.ms, fov: view.fov, last: w.stand ? [view.az, view.alt] : [view.lon, view.lat] });
}
export function playAgain() {
  const { e, stand, spot } = state.eclipse;
  if (stand) standUnder(e, stand, spot);
  else watchEclipse(e);
}
/** Back to today, and to the visitor's own place. */
export function leaveEclipse() {
  if (!state.eclipse) return;
  const { stand } = state.eclipse;
  state.eclipse = null;
  setZone(state.place.tz);
  goLive();
  if (stand && scene.camera.view.mode === 'ground') scene.camera.go({ place: null }, { seconds: 0, ms: time.ms });
}
