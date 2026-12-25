// The page about rings around the Earth: when there is most to see of them over the visitor's city, where to look, a day and a year under them as films, and the picture of
// that whole year in the card. The sums are in ../rings.js, and scene/rings.js draws them.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, clock, goLive, setTime, DAY, HOUR, MIN } from './time.js';
import { choose, fly } from './navigate.js';
import { STARLIGHT, darkestNoon, daylightAt, daysOver, decOf, heightOf, highOf, inSight, momentsOf, nightsUnder, noonsBehind, onYear, outerOf, readRings, sunAt, sunLeft, sunOver, tintOf, westOf, whatOf, yearUnder } from '../rings.js';
import { UPS, anglesOf } from '../camera.js';
import { EARTH_R, earth } from '../astro.js';
import { clamp, mul, unit } from '../math.js';

/** Whether we look at them from space: because somebody wants to, or because from this far north or south nothing of them can be seen. */
export function isOutside(what, place = state.place) {
  const { kind, view } = readRings(what);
  return view === 'space' || !inSight(kind, place.lat);
}

// --- The year over a place ----------------------------------------------------------------------------------------------------------------
const zones = new Map();
/** The moment at which the day begins, by the clock there, in which `ms` lies. */
function midnightOf(tz, ms) {
  if (!zones.has(tz)) zones.set(tz, new Intl.DateTimeFormat('en', { timeZone: tz || undefined, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }));
  const unitOf = { hour: HOUR, minute: MIN, second: 1000 },
    since = t => zones.get(tz).formatToParts(t).reduce((sum, { type, value }) => sum + (unitOf[type] ? unitOf[type] * value : 0), 0) + (((t % 1000) + 1000) % 1000),
    from = ms - since(ms),
    off = since(from); // on a day on which the clocks are changed, it is an hour off
  return off ? from + (off > DAY / 2 ? DAY - off : -off) : from;
}
/** The midnights of the 365 days that begin with this month. */
function daysFrom(tz, now) {
  const today = midnightOf(tz, now),
    gone = new Intl.DateTimeFormat('en', { timeZone: tz || undefined, day: 'numeric' }).format(today) - 1,
    out = [midnightOf(tz, today - gone * DAY + 12 * HOUR)];
  while (out.length < 365) out.push(midnightOf(tz, out.at(-1) + 36 * HOUR));
  return out;
}
const years = new Map();
/**
 * What the rings do to a place in the twelve months that begin with this one: see `yearUnder`. And the days worth going to: `bright` with the most light in the evening, `dark` on
 * which they leave least of the noon Sun, or null, and `low`, the shortest day. `best` and `least` are the brightest and the darkest midnight: { day, lux }.
 */
export function yearOf(kind, place) {
  const month = clock.month(Date.now()),
    id = [kind, place.lat, place.lon, place.tz, month].join();
  if (years.has(id)) return years.get(id);
  const days = daysOver(place, daysFrom(place.tz, Date.now())),
    lux = nightsUnder(kind, place.lat),
    most = f => days.reduce((best, day, i) => (f(day) > f(days[best]) ? i : best), 0),
    midnight = way => {
      const day = most(d => way * lux(d.dec, 180));
      return { day, lux: lux(days[day].dec, 180) };
    },
    year = {
      ...yearUnder(kind, place, days),
      kind,
      place,
      seen: inSight(kind, place.lat),
      bright: most(d => lux(d.dec, 135)),
      dark: darkestNoon(kind, place, days),
      low: most(d => -highOf(place.lat, sunAt(d.dec, 0))),
      behind: noonsBehind(kind, place, days),
      best: midnight(1),
      least: midnight(-1),
    };
  if (years.size > 6) years.clear();
  years.set(id, year);
  return year;
}
/** How the Sun and the rings stand over the place of the page, and what light there is, in lux: { high, dec, day, left, lux, all }. `left` is how much of the Sun the rings let through. */
export function lightAt({ kind, place, film }, ms = time.ms) {
  const now = sunOver(place, ms),
    sun = film?.kind === 'year' ? sunAt(decOf(now), westIn(film, place, ms)) : now,
    high = highOf(place.lat, sun),
    day = daylightAt(high),
    left = sunLeft(kind, place.lat, sun),
    lux = nightsUnder(kind, place.lat)(decOf(sun), westOf(sun));
  return { high, dec: decOf(sun), day, left, lux, all: day * left + lux + STARLIGHT };
}

// --- The picture of that year ---------------------------------------------------------------------------------------------------------------
/** All year as one picture, a column for each day and a row for each ten minutes of it, as the address of an image. */
export function paintYear(year) {
  if (year.image) return year.image;
  const { days, rows, lux, sunny } = year,
    canvas = Object.assign(document.createElement('canvas'), { width: days.length, height: rows }),
    c = canvas.getContext('2d'),
    dots = c.createImageData(days.length, rows);
  for (let i = 0; i < days.length; i++) for (let j = 0; j < rows; j++) dots.data.set([...tintOf(lux[i * rows + j], clamp(sunny[i * rows + j] / lux[i * rows + j])), 255], (j * days.length + i) * 4);
  c.putImageData(dots, 0, 0);
  return (year.image = canvas.toDataURL('image/png'));
}
// --- How to stand -------------------------------------------------------------------------------------------------------------------------
/**
 * The rings never move, so there is one good way to stand under them: toward the equator, with all of the arch in the picture. Close to the equator they go straight up, and one
 * looks along them. When a year goes by at noon, the Sun should stay in the picture as well, and in summer it climbs far above them.
 */
function standFor({ kind, place, film, year }) {
  const lat = Math.abs(place.lat),
    top = heightOf(lat, outerOf(kind)),
    small = narrow(),
    most = small ? 100 : 92,
    noon = film?.kind === 'year' && Math.abs(westIn(film, place, film.from)) < 25,
    sun = noon ? Math.max(...year.days.map(d => highOf(place.lat, sunAt(d.dec, 0)))) : 0,
    fov = lat < 7 ? most : clamp(Math.max(top * 1.25 + 38, sun + 12), 60, most);
  if (lat < 7) return { az: 90, alt: 34, fov };
  return { az: place.lat > 0 ? 180 : 0, alt: Math.min(70, Math.max((small ? 0.18 : 0.25) * fov, top - (small ? 0.24 : 0.2) * fov, sun - 0.4 * fov)), fov };
}
const turned = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
/** Whether the rings are in the picture already, more or less, so that nobody has to be turned around. */
const looksThere = (view, stand) => view.mode === 'ground' && Math.abs(turned(view.az, stand.az)) < 0.4 * stand.fov && Math.abs(view.alt - stand.alt) < 0.3 * stand.fov && Math.abs(Math.log(view.fov / stand.fov)) < 0.5;
const sunFrom = ms => anglesOf(UPS.earth, unit(mul(earth(ms), -1)));
/** How far up we stand over their lit side, next to how high the Sun does: from its own height one would never see their shadow, because the rings hide it. */
const LEAN = 0.52;
/** From space: beside the Sun, so that one sees the day side, how far the shadow of the rings reaches there, and that of the Earth on the rings behind it. */
function outsideFor({ kind }, ms) {
  const { lon, lat } = sunFrom(ms);
  return { mode: 'world', focus: 'earth', up: 'earth', lon: lon + 52, lat: Math.sign(lat || 1) * Math.max(6, Math.abs(lat) * LEAN), dist: EARTH_R * outerOf(kind) * (narrow() ? 6.4 : 3.7), fov: 42, k: 1, aside: 1, roll: 0 };
}

// --- What is shown ------------------------------------------------------------------------------------------------------------------------
export function showRings(what) {
  const { kind, view, film } = readRings(what) ?? readRings(),
    { place } = state,
    { camera, rings } = scene,
    was = state.rings,
    year = yearOf(kind, place),
    outside = isOutside(what, place),
    w = (state.rings = { what, kind, view, outside, place, year, film: null, base: time.ms });
  if (was?.stays) {
    // Back from something up there: all is as it was.
    Object.assign(w, { view: was.view, base: was.base });
    if (!looksThere(camera.view, standFor(w)) && !outside) fly({ mode: 'ground', place: null, ...standFor(w) }, 1.8);
    return scene.touch();
  }
  if (!rings.show || rings.show.kind !== kind) rings.show = { kind, since: null, after: rings.show ? 0 : 0.9 };
  Object.assign(rings.show, { hurry: false, daily: null });
  const moments = momentsOf(year),
    before = time.ms;
  if (view === 'now') goLive();
  else if (view === 'space' && was && !was.film) setTime(before, 1, null, 'rings');
  else setTime(view === 'space' ? year.days[year.bright].noon : moments[view], 1, null, 'rings');
  if (film && !scene.calm) begin(w, film);
  w.base = time.ms;
  const stand = outside ? outsideFor(w, time.ms) : { mode: 'ground', place: null, ...standFor(w) };
  if (outside || !looksThere(camera.view, stand) || was?.film) fly(stand, was && was.outside === outside ? 1.6 : 3);
  scene.touch();
}
export function leaveRings(kind) {
  const w = state.rings;
  if (!w || kind === 'rings') return;
  if ((kind === 'spot' || kind === 'sat') && state.view === 'ground') {
    if (w.film) end(w); // to read about something up there
    return;
  }
  if (w.film) letGo(w);
  state.rings = scene.rings.show = null;
  scene.touch();
}
/** From a star or a planet that was up there with them. */
export function backToRings() {
  state.rings.stays = true;
  choose({ rings: state.rings.what });
}

// --- The films ----------------------------------------------------------------------------------------------------------------------------
/** How many seconds they take. */
const LASTS = { day: 40, year: 48 };
/** A day from noon to noon, or from midnight to midnight if it is light now. Or the year, always at this time of day by the clock. */
function begin(w, kind) {
  const { year } = w,
    now = time.ms,
    { noon } = year.days[onYear(year, now)?.day ?? year.bright],
    first = lightAt(w, now).high > 0 ? noon - DAY / 2 : now > noon ? noon : noon - DAY,
    begins = year.days[0].from,
    from = kind === 'day' ? first : begins + ((((now - begins) % DAY) + DAY) % DAY);
  w.sun = null;
  w.film = { kind, runs: true, over: false, before: now, from, to: from + (kind === 'day' ? 1 : 364) * DAY };
  Object.assign(scene.rings.show, { hurry: kind === 'year', daily: kind === 'year' && w.outside ? w.film.from : null });
  run(w, w.film.from);
}
/** Let it run from a moment on, as soon as the camera is there and the rings go all the way around. */
function run(w, from) {
  const { film } = w,
    speed = (film.to - film.from) / (LASTS[film.kind] * 1000);
  w.film = { ...film, runs: true, over: false };
  setTime(from, 1, film.to, 'rings', () => (scene.camera.flying || !scene.rings.whole ? 1 : speed));
}
/** Look to where there is something to see, unless that is in the picture already. */
function turnTo(w) {
  if (w.outside) fly(outsideFor(w, time.ms), 1.8);
  else if (!looksThere(scene.camera.view, standFor(w))) fly({ mode: 'ground', place: null, ...standFor(w) }, 1.8);
}
function halt(w) {
  w.film = { ...w.film, runs: false };
  setTime(time.ms, 0, null, 'rings');
}
/** The place stands still again, and so does the Earth. */
function letGo(w) {
  w.film = null;
  if (scene.rings.show) Object.assign(scene.rings.show, { hurry: false, daily: null });
  if (scene.camera.view.mode === 'ground' && scene.camera.view.place) scene.camera.go({ place: null }, { seconds: 0, ms: time.ms });
}
/** Back to the moment at which it was started. */
function end(w) {
  const { before } = w.film;
  letGo(w);
  setTime(before, 1, null, 'rings');
  w.base = before;
}
/**
 * How far west of the meridian the Sun stands in the film of a year, from day to day at the same time by the clock. As the Sun is up to a quarter of an hour early or late, it draws a
 * narrow figure eight in that year.
 */
function westIn({ from }, place, ms) {
  const n = Math.floor((ms - from) / DAY),
    [a, b] = [n, n + 1].map(i => westOf(sunOver(place, from + i * DAY)));
  return a + turned(b, a) * ((ms - from) / DAY - n);
}
/**
 * Over the ground it is easiest to keep the time of day when the place moves around the Earth together with the Sun, as nothing over it depends on that. From
 * space the picture skips from day to day, see `onPicture` in scene/rings.js, and we go around with the Sun and up and down with it, so the rings open and close as those of Saturn do.
 */
function keepUp(w) {
  const { camera, rings } = scene,
    { film, place } = w,
    ms = rings.onPicture(time.ms);
  if (camera.view.mode === 'ground') {
    const lon = place.lon + westIn(film, place, ms) - westOf(sunOver(place, ms));
    if (!camera.flying) camera.go({ place: { ...place, lon: turned(lon, 0), hills: place } }, { seconds: 0, ms });
  } else if (!camera.flying) {
    const sun = sunFrom(ms),
      last = w.sun ?? sunFrom(film.from);
    camera.circle(turned(sun.lon, last.lon), undefined, (sun.lat - last.lat) * LEAN || 1e-9);
    w.sun = sun;
  }
}
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followRings() {
  const w = state.rings;
  if (!w) return false;
  const { film } = w;
  if (film && time.borrowed !== 'rings') {
    letGo(w); // somebody has taken the clock
    w.base = time.ms;
    changed();
  } else if (film?.runs && !time.rate && !time.until) {
    w.film = { ...film, runs: false, over: true };
    changed();
  }
  if (w.film?.kind === 'year') keepUp(w);
  const light = lightAt(w),
    says = [w.what, w.view, w.film?.runs, Math.round(Math.log10(light.all) * 25), Math.round(light.left * 100), Math.round(light.high * 2), Math.round(light.dec * 4)].join();
  return says !== told && ((told = says), true);
}
/** The moment that is on the picture. In the film of a year that is always the same time of day. */
export const shownAt = ({ film }) => (film?.kind === 'year' ? film.from + Math.round((time.ms - film.from) / DAY) * DAY : time.ms);
/** Only its date counts there. */
export const ringsClock = () => (state.rings?.film?.kind === 'year' ? { at: time.ms, text: clock.long(time.ms) } : null);
/** Take the film to another moment, by hand. */
export function turnRings(ms) {
  const w = state.rings;
  if (w.film.runs) return run(w, ms);
  w.film = { ...w.film, over: false };
  setTime(ms, 0, null, 'rings');
  changed();
}
/** Play on, or stop. */
export function pressRings() {
  const w = state.rings;
  if (w.film.runs) halt(w);
  else run(w, w.film.over || time.ms >= w.film.to ? w.film.from : time.ms);
  changed();
}
onChange(() => {
  const w = state.rings;
  if (!w || state.pick?.rings === undefined) return;
  const button = $('.play');
  button.hidden = !w.film;
  if (w.film) button.textContent = w.film.runs ? 'Stop' : w.film.over ? 'Again' : 'Play';
});

// --- What the buttons do ------------------------------------------------------------------------------------------------------------------
/** The moment that a mouse points at on the picture of the year, or nothing. */
export const pointAt = ms => (state.rings.points = ms || null);
/** Go to a moment that somebody has picked there. */
export function pickMoment(ms) {
  const w = state.rings;
  if (w.film) letGo(w);
  setTime(ms, 1, null, 'rings');
  Object.assign(w, { view: 'when', base: time.ms });
  scene.touch();
  changed();
}
export const ON_RINGS = {
  now: () => choose({ rings: whatOf({ kind: state.rings.kind, view: 'now' }) }),
  /** Start a film from the moment that is shown, or stop it and go back there. */
  film(kind) {
    const w = state.rings;
    if (w.film?.kind === kind) end(w);
    else {
      if (w.film) end(w);
      begin(w, kind);
    }
    turnTo(w);
    changed();
  },
  /** For whoever wants less motion: an hour or a month later, without anything on the way there. */
  later(kind) {
    const w = state.rings,
      { days } = w.year,
      on = onYear(w.year, time.ms),
      to = on && days[(on.day + 30) % days.length].from + time.ms - days[on.day].from;
    setTime(kind === 'hour' ? time.ms + HOUR : (to ?? time.ms + 30 * DAY), 1, null, 'rings');
    Object.assign(w, { view: 'when', base: time.ms });
    scene.touch();
    changed();
  },
  /** The other kind of rings, at the same moment. */
  kind(kind) {
    const { view } = state.rings;
    choose({ rings: whatOf({ kind, view }) });
  },
};
