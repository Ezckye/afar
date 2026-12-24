// Comets: all of them around the Sun, the three that came from other stars, or one by itself, seen from above its path, from close by, or from
// your own place on the Earth, night after night.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, clock, setTime, goLive, setZone, showSpeeds, DAY, HOUR, MIN } from './time.js';
import { choose, fly, frameFor, openCard } from './navigate.js';
import { known } from './know.js';
import { AU, earth } from '../astro.js';
import { UPS, anglesOf } from '../camera.js';
import { awake, bestInNight, brightness, closestDay, daysWithin, pathFor, readComets, stateOf, turnOf } from '../comets.js';
import { local } from '../feeds.js';
import { fromRow } from '../place.js';
import { DEG, add, clamp, cross, dot, len, lerp, mul, sub, unit } from '../math.js';

/** What there is: the file, all comets in it, and each of them by its key. */
export const files = { data: null, all: [], byKey: new Map(), trouble: false };
/** Those that came from other stars, in the order of their visits. */
export const VISITORS = ['oumuamua', 'borisov', '3i-atlas'];

const YEAR = 365.25 * DAY,
  SPEEDS = {
    all: [
      [1, 'Real time'],
      [DAY / 1000, '1 day a second'],
      [(10 * DAY) / 1000, '10 days a second'],
      [(30 * DAY) / 1000, '1 month a second'],
    ],
    one: [
      [1, 'Real time'],
      [(6 * HOUR) / 1000, '6 hours a second'],
      [DAY / 1000, '1 day a second'],
      [(10 * DAY) / 1000, '10 days a second'],
    ],
    /** There, the clock goes from one night to the next. */
    home: [],
  },
  /** How many seconds it takes to watch one go by, and to follow one all the way around. */
  TAKES = 30,
  ROUND = 42,
  /** The years on the strip, and of the tour. */
  FIRST = Date.UTC(1996, 0, 1),
  LATER = 3 * YEAR,
  /** How many nights before and after its closest day we look for a comet in the sky, and how many of them pass in a second. */
  NIGHTS = 75,
  PACE = 4.5,
  /** What takes a large telescope to see is not worth standing outside for. */
  FAINTEST = 8;

const wide = (much = 1.7) => (narrow() ? much : 1),
  yearOf = ms => new Date(ms).getUTCFullYear(),
  /** The middle of a year. The first hundred of them would be taken for years since 1900. */
  middleOf = year => new Date(0).setUTCFullYear(year, 6, 1);

/** The day of an event out there, as it is in Greenwich, so that it is the one in the books. */
export const dayOf = ms => `${new Date(ms).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}${yearOf(ms) > 0 ? '' : ' BC'}`;
/** Whether it comes back soon enough to watch the whole of its way. */
export const returns = c => c.gone === Infinity && pathFor(c, Date.now()).round < 300 * YEAR;

// --- The file ------------------------------------------------------------------------------------------------------------

/** The list is here. */
export function useComets(data) {
  Object.assign(files, { data, all: readComets(data), trouble: false });
  files.byKey = new Map(files.all.map(c => [c.key, c]));
  const { comets: layer } = scene;
  layer.set(files.all);
  layer.nameOf = c => known.about?.comets?.called(c) ?? c.name;
  layer.named = (c, ms) => c.great && Math.abs(closestDay(c, ms) - ms) < 200 * DAY;
  if (state.comets?.waiting) showComets(state.comets.what);
}
let asking = null;
/** Fetch it, if it isn’t here yet. */
export const cometsHere = () =>
  files.data
    ? Promise.resolve()
    : (asking ??= local.comets().then(
        d => (useComets(d), changed()),
        e => {
          asking = null;
          files.trouble = true;
          changed();
          throw e;
        },
      ));

/** What an address or a button asks for: "halley/1910/sky" is that comet, in that year, as it stood in the sky. */
export function partsOf(what) {
  const [key, ...more] = what.split('/'),
    year = more.find(part => /^\d+$/.test(part));
  return { key, year: year === undefined ? null : +year, sky: more.includes('sky') };
}
/**
 * Its closest day of a year. Without a year, the one to open with: for a great comet its great visit, for others that come back often the one
 * nearest to today, and for all the rest the one on which they were seen.
 */
export function visitOf(c, year = null) {
  const [first] = c.visits;
  if (year !== null) return c.visits.find(v => yearOf(v.tp) === year)?.tp ?? closestDay(c, middleOf(year));
  return first?.tp ?? (c.path.round < 100 * YEAR && c.gone === Infinity ? closestDay(c, Date.now()) : c.path.tp);
}
/** The other way around: what to ask for to get to one of its visits. */
export const pageOf = (c, visit, sky = false) => [c.key, visit !== visitOf(c) && yearOf(visit), sky && 'sky'].filter(Boolean).join('/');

// --- Going there -----------------------------------------------------------------------------------------------------------

/** All of them: everything out to a little beyond Jupiter. */
const ALL = (dist = 1.75e9) => ({
  mode: 'world',
  focus: 'sun',
  up: 'sun',
  dist: dist * wide(1.8),
  lon: anglesOf(UPS.sun, unit(earth(time.ms))).lon + 62,
  lat: narrow() ? 56 : 40,
  fov: 42,
  k: 1,
  aside: 1,
  roll: narrow() ? 0 : -8,
  turn: 0,
  tilt: 0,
});
/**
 * One of them: look down on the plane that its path lies in, from the north, but not so steeply that the planets’ paths turn into lines.
 * If it is `still`, because we look at where it is now, it is above the Sun in the picture.
 */
function aboveIt({ comet, visit, still }) {
  const { near, on } = pathFor(comet, visit),
    side = cross(near, on),
    north = dot(side, UPS.sun) < 0 ? mul(side, -1) : side,
    from = unit(add(mul(north, 0.9), mul(UPS.sun, 0.5)));
  // It goes up at the side of the picture, and leaves through the upper half. Further down are the words.
  return { mode: 'world', focus: 'sun', up: 'sun', ...anglesOf(UPS.sun, from), dist: farBack(comet, time.ms), fov: 42, k: 1, aside: 1, roll: leaning(from, still ? stateOf(comet, time.ms).slice(0, 3) : on), turn: 0, tilt: 0 };
}
/** How far to lean over, in degrees, for a direction to point straight up in the picture, seen from that side. */
function leaning(from, dir) {
  const right = unit(cross(UPS.sun, from)),
    up = cross(from, right);
  return Math.atan2(dot(dir, right), dot(dir, up)) * DEG;
}
/** How far from the Sun to be, to have both the Sun and the comet in the picture. Next to a small comet, a grazing one makes the Sun large. */
const farBack = (comet, ms) => clamp(len(stateOf(comet, ms).slice(0, 3)) * 3.3, 3.4e6, 2.6e11) * wide(2.05);
/** Next to it: its tails go up across the picture, a little to the left, and the Sun is down on the right. */
function besideIt({ comet, visit }, ms) {
  const { near, on } = pathFor(comet, visit),
    side = unit(cross(near, on)),
    toSun = unit(mul(stateOf(comet, ms).slice(0, 3), -1)),
    from = unit(add(mul(side, dot(side, UPS.sun) < 0 ? -0.8 : 0.8), mul(toSun, 0.45)));
  return { mode: 'world', focus: `comet:${comet.key}`, up: 'sun', ...anglesOf(UPS.sun, from), dist: 5.5e7 * wide(1.4), fov: 42, k: 1, aside: 1, roll: leaning(from, mul(toSun, -1)) + (narrow() ? 14 : 38), turn: 0, tilt: 0 };
}
/** From when to when it is worth watching: while it is near the Sun, and as near as that means for this one. */
function whenNear({ comet, visit }) {
  const path = pathFor(comet, visit),
    q = path.q / AU,
    long = daysWithin(path, (q < 0.1 ? 1.25 : q > 3 ? q * 1.15 : Math.max(q * 1.55, 2)) * AU);
  return [visit - long, visit + long];
}
/** The round that it is on now, or, if that takes too long, from its visit until now, and a while more. */
function whenRound({ comet, visit }, now = Date.now()) {
  if (returns(comet)) {
    const near = closestDay(comet, now),
      { round } = pathFor(comet, now),
      other = closestDay(comet, near + (near > now ? -round : round));
    return [Math.min(near, other), Math.max(near, other)];
  }
  const [from, to] = whenNear({ comet, visit });
  return [from, Math.max(to, now + (now - from) * 0.15)];
}
/** How fast the clock should go at each moment, so that the whole of it takes so many seconds: the closer it is to the Sun, the slower. */
function paceOf(comet, from, to, seconds) {
  const far = ms => (len(stateOf(comet, ms).slice(0, 3)) / AU) ** 1.5,
    step = 1.5 * DAY; // one au from the Sun. Closer in, steps are shorter, and farther out they are longer
  let whole = 0;
  for (let ms = from; ms < to; ms += step * far(ms + (step / 2) * far(ms))) whole += step / 1000;
  return ms => Math.max(1, (whole / seconds) * far(clamp(ms, from, to)));
}

/** Open all of them, the visitors, or one. Called by choose, which has closed whatever was there. */
export function showComets(what) {
  const { comets: layer } = scene,
    was = state.comets;
  if (!files.data) {
    state.comets = { what, waiting: true, speeds: [] };
    cometsHere().catch(e => console.warn('afar: comets:', e.message));
    return showSpeeds();
  }
  const { key, year, sky } = partsOf(what),
    comet = files.byKey.get(key) ?? null,
    group = key === 'visitors' || VISITORS.includes(key) ? 'visitors' : 'all';
  if (!comet && key !== group) return choose({ comet: 'all' });
  setZone(state.place.tz); // after a visit to another place
  Object.assign(layer, { on: true, star: null, paths: [], chosen: null, above: false, others: true, mark: '' });
  const c = (state.comets = { what, group, comet, visit: comet && visitOf(comet, year), view: sky ? 'home' : 'sun', playing: false, wait: 0, speeds: SPEEDS[sky ? 'home' : comet ? 'one' : 'all'] });
  if (sky) lookUpAt(c);
  else if (comet) open(c, was);
  else if (group === 'visitors') showVisitors(c);
  else {
    fly(ALL(), was && !was.waiting ? 3 : 4.4);
    if (scene.calm || (was && !was.waiting)) goLive();
    else run(Date.now() - 160 * DAY, 2e4 * 60);
  }
  showSpeeds();
}
/** `kind` is what comes next. Whoever wants a closer look at a star in the sky over the ground gets to keep the comet. */
export function leaveComets(kind) {
  const { comets } = state;
  if (!comets || kind === 'comet') return;
  if (kind === 'spot' && comets.view === 'home' && state.view === 'ground') return stop();
  state.comets = null;
  Object.assign(scene.comets, { on: false, star: null, paths: [], chosen: null, above: false, others: true, mark: '' });
  setZone(state.place.tz);
  if (comets.stand && scene.camera.view.mode === 'ground') scene.camera.go({ place: null }, { seconds: 0, ms: time.ms });
  goLive();
}

function open(c, was) {
  const { comets: layer } = scene,
    { comet, visit } = c;
  Object.assign(layer, { star: comet, chosen: comet, paths: [comet], others: false, mark: `Closest to the Sun: ${dayOf(visit)}` });
  setSpan(c, false);
  setTime(scene.calm ? visit : c.from, 0, null, 'comet');
  fly(aboveIt(c), was ? 3 : 4.4);
  if (!scene.calm) c.wait = 2.6; // until we are nearly there
}
/** What there is to play: its visit, or its whole way around. */
function setSpan(c, round) {
  [c.from, c.to] = round ? whenRound(c) : whenNear(c);
  c.round = round;
  c.pace = paceOf(c.comet, c.from, c.to, round ? ROUND : TAKES);
}
function showVisitors(c) {
  const three = VISITORS.map(key => files.byKey.get(key)).filter(Boolean);
  Object.assign(scene.comets, { paths: three, others: false });
  Object.assign(c, { tour: three, from: Date.UTC(2017, 1, 1), to: Date.UTC(2026, 3, 1), pace: tourPace(three, 260, 15) });
  fly({ ...ALL(1.65e9), lat: narrow() ? 64 : 50 }, 4);
  setTime(c.from, 0, null, 'comet');
  if (scene.calm) return void setTime(Date.now(), 0, null, 'comet');
  c.wait = 2.6;
}

// --- Playing ---------------------------------------------------------------------------------------------------------------

/** All of them, from a moment on, at so many seconds a second. It stops by itself when it gets to the present. */
function run(from, rate) {
  state.comets.playing = true;
  setTime(from, rate, null, 'comet');
}
/** How near the closest of their great days is, from 0 to 1, counted in months. */
const tourNear = (list, ms) => list.reduce((most, c) => Math.max(most, Math.exp(-(((ms - visitOf(c)) / (34 * DAY)) ** 2))), 0);
/** So many days a second, and slower around each of the great ones. */
const tourPace = (list, fast, slow) => ms => (Math.exp(lerp(Math.log(fast), Math.log(slow), tourNear(list, ms))) * DAY) / 1000;
/** Thirty years of comets, with a stop at each of the great ones. */
function startTour() {
  const c = state.comets;
  if (c.what !== 'all') choose({ comet: 'all' });
  const now = Date.now(),
    list = files.all.filter(x => x.great && visitOf(x) > FIRST && visitOf(x) < now && x.path.q < 2.5 * AU && magAt(x, visitOf(x)) < 5.5);
  Object.assign(state.comets, { tour: list, playing: true, wait: 0, from: FIRST, to: now, pace: tourPace(list, 330, 13), speeds: [] });
  setTime(FIRST, 1, now, 'comet', state.comets.pace);
  showSpeeds();
}
/** On a tour: the one whose great day is near gets its tails, and we come closer. */
function guide(c) {
  const { ms } = time,
    { comets: layer, camera } = scene,
    visitors = c.what === 'visitors',
    [star] = c.tour.map(x => [x, Math.abs(ms - visitOf(x))]).filter(([, off]) => off < (visitors ? 420 : 62) * DAY).sort((a, b) => a[1] - b[1])[0] ?? [null],
    next = star !== layer.star,
    near = tourNear(c.tour, ms);
  layer.star = star;
  if (!visitors) layer.paths = star ? [star] : [];
  c.near = lerp(c.near ?? 0, near, 0.06);
  if (!camera.flying) {
    // Whoever zooms in or out keeps that, on top of what we do.
    const dist = Math.exp(lerp(Math.log(visitors ? 1.65e9 : 1.75e9), Math.log(visitors ? 1.05e9 : 7e8), c.near)) * wide(1.8);
    if (c.set) c.zoom = clamp(((c.zoom ?? 1) * camera.view.dist) / c.set, 0.05, 20);
    c.set = dist * (c.zoom ?? 1);
    camera.circle(0, c.set);
  }
  if (next) changed();
}
function stop() {
  const c = state.comets;
  Object.assign(c, { playing: false, wait: 0 });
  if (time.rate) setTime(time.ms, 0, null, 'comet');
}
/** The button on the strip, the one on the card, and the space bar. */
export function pressComets() {
  const c = state.comets;
  if (!c || c.waiting) return;
  if (c.playing || c.wait > 0) stop();
  else if (c.view === 'home') playNights(c);
  else if (c.pace) {
    const again = time.ms >= c.to - 1000 || time.ms < c.from;
    if (c.view === 'sun' && c.comet && (again || c.still)) {
      const back = { dist: farBack(c.comet, again ? c.from : time.ms) };
      fly(c.still ? { ...aboveIt({ ...c, still: false }), ...back } : back, 1.6);
    }
    c.still = false;
    c.playing = true;
    setTime(again ? c.from : time.ms, 1, c.to, 'comet', c.pace);
  } else run(time.ms < Date.now() - DAY && time.ms > FIRST ? time.ms : Date.now() - 160 * DAY, 2e4 * 60);
  showSpeeds();
  changed();
}
/** Back to the present: where all of them are now, or the one that is open. */
export function cometsNow() {
  const c = state.comets;
  if (c.waiting) return;
  if (c.view === 'home') {
    choose({ comet: pageOf(c.comet, c.visit) });
    return cometsNow();
  }
  Object.assign(c, { playing: false, wait: 0 });
  if (!c.comet) Object.assign(c, { tour: c.what === 'visitors' ? c.tour : null, pace: c.what === 'visitors' ? c.pace : null, speeds: SPEEDS.all, set: null });
  goLive();
  if (!c.comet) Object.assign(scene.comets, { star: null, paths: c.tour ?? [] });
  else {
    setSpan(c, !(time.ms > c.from && time.ms < c.to) || c.round);
    Object.assign(c, { view: 'sun', set: null, still: true });
    fly(aboveIt(c), 3);
  }
  showSpeeds();
  changed();
}
/** A hand on the strip. */
export function turnComets(at) {
  const c = state.comets;
  if (c.waiting) return;
  Object.assign(c, { playing: false, wait: 0 });
  if (c.view === 'home') showNight(c, c.nights.reduce((best, n, i) => (n.noon <= at ? i : best), 0));
  else {
    setTime(at, 0, null, 'comet');
    if (c.tour) guide(c);
  }
  changed();
}
/** As far as playing goes. Null for the end of the strip. */
export const cometsEnd = () => (state.comets && !state.comets.waiting && !state.comets.comet ? Date.now() + 100 * YEAR : null);
/** What the clock says while they are open. A date is enough where days rush by. */
export function cometsClock() {
  const c = state.comets;
  if (!c || c.waiting || time.live) return null;
  const { ms } = time;
  if (c.view === 'home') return narrow() ? { at: ms, text: `${clock.date(ms)}, ${clock.time(ms)}` } : null;
  return { at: ms, text: time.rate > (6 * DAY) / 1000 ? clock.month(ms) : clock.date(ms) };
}
onChange(() => {
  const { comets: c } = state;
  if (!c) return;
  const play = $('.play');
  play.hidden = !!c.waiting;
  play.textContent = c.playing || c.wait > 0 ? 'Stop' : 'Play';
});

/** Fly up to it, and go with it. Or back to where we see its whole path. */
function flyNear() {
  const c = state.comets;
  if (!c.comet) return;
  c.view = c.view === 'near' ? 'sun' : 'near';
  Object.assign(c, { set: null, zoom: 1, free: false });
  // Out where it sleeps there is nothing to see up close.
  if (c.view === 'near' && (time.ms > c.comet.gone || len(stateOf(c.comet, time.ms).slice(0, 3)) > 2.5 * AU)) {
    setSpan(c, false);
    setTime(Math.min(c.visit + 6 * DAY, c.comet.gone), 0, null, 'comet');
    c.playing = false;
  }
  fly(c.view === 'near' ? besideIt(c, time.ms) : aboveIt(c), 3.4);
  changed();
}
/** All the way around the Sun, or away from it, with the place where it is now on the way. */
function wholeRound() {
  const c = state.comets;
  if (!c.comet) return;
  setSpan(c, !c.round);
  const still = scene.calm && c.round;
  Object.assign(c, { view: 'sun', set: null, zoom: 1, wait: scene.calm ? 0 : 2.4, playing: false, still });
  setTime(still ? Date.now() : scene.calm ? c.visit : c.from, 0, null, 'comet');
  fly(aboveIt(c), 3);
  showSpeeds();
  changed();
}

// --- In the sky over your place ----------------------------------------------------------------------------------------------

/**
 * The nights around one of its visits, each with the best moment to see it from a place. Every so many of them will do for a first look. This
 * and what follows stop after each night, so that whoever has time can go on a little later.
 */
function* nightsFor(place, comet, visit, every = 1, step = 20 * 6e4) {
  const noon = Math.floor(visit / DAY) * DAY + (12 - place.lon / 15) * HOUR,
    until = comet.gone + (comet.look?.dust ? comet.look.span * 0.7 * DAY : 0), // the tail of one that fell apart is there for a while
    out = [];
  for (let n = -NIGHTS; n <= NIGHTS; n += every) {
    const day = noon + n * DAY,
      best = day < until && bestInNight(place, comet, day, step);
    if (best) out.push({ ...best, noon: day });
    yield;
  }
  return out;
}
const bestOf = nights => nights.reduce((best, n) => (!best || n.worth < best.worth ? n : best), null);
/** Large cities from the far south to the far north, each as nearly as possible straight north or south of a place. */
function citiesAlong(place) {
  const large = state.data.places.filter(p => p[6] > 6e5),
    off = (p, lat) => (p[3] - lat) ** 2 + (((p[4] - place.lon + 540) % 360) - 180) ** 2 / 4;
  return [...new Set([-42, -32, -16, 4, 24, 40, 56].map(lat => large.reduce((best, p) => (off(p, lat) < off(best, lat) ? p : best))))].map(p => fromRow(p));
}
/**
 * How one of its visits looks from the visitor's place: { nights, best, stand }. If it never got well above the horizon there, `stand` is a
 * place that saw it better, straight north or south of it. `best` is null if nobody could see it.
 */
function* lookOut(comet, visit) {
  const { place } = state;
  let nights = yield* nightsFor(place, comet, visit),
    best = bestOf(nights),
    stand = null;
  if (!best || best.worth > 0.5) {
    let least = best ? best.worth - 2.4 : FAINTEST;
    for (const city of citiesAlong(place)) {
      const there = bestOf(yield* nightsFor(city, comet, visit, 4, 40 * 6e4));
      if (there && there.worth < least) [stand, least] = [city, there.worth];
    }
    if (stand) {
      nights = yield* nightsFor(stand, comet, visit);
      best = bestOf(nights);
    }
  }
  // Whether it takes no large telescope.
  return { nights, best, stand, plain: comet.known && !!best && best.worth < FAINTEST };
}
let looked = null; // the last one that we looked out for: { key, work, found }
/** Go on looking until it is found, or until there is no more time. */
function lookOn(look, until = Infinity) {
  while (!look.found && performance.now() < until) {
    const { done, value } = look.work.next();
    if (done) look.found = value;
  }
  return look.found;
}
/** What is known about it, and if that is nothing yet, null. Then the words are written again once it is. */
export function fromHere(comet, visit, wait = false) {
  const { place } = state,
    key = [comet.key, visit, place.lat, place.lon].join();
  if (looked?.key !== key) {
    const mine = (looked = { key, work: lookOut(comet, visit), found: null });
    const some = () => {
      if (looked !== mine || mine.found) return;
      if (lookOn(mine, performance.now() + 7)) changed();
      else setTimeout(some, 25);
    };
    if (!wait) setTimeout(some, 25);
  }
  return wait ? lookOn(looked) : looked.found;
}

function lookUpAt(c) {
  const { nights, best, stand } = fromHere(c.comet, c.visit, true);
  if (!best) return choose({ comet: pageOf(c.comet, c.visit) });
  Object.assign(scene.comets, { on: false, star: c.comet, above: true });
  // The nights on which there is something to see, and one more on either side.
  const seen = nights.filter(n => n.worth < Math.max(6.5, best.worth + 3) && Math.abs(n.ms - best.ms) < 65 * DAY);
  Object.assign(c, { nights: seen, stand, n: seen.indexOf(best), at: seen.indexOf(best), from: seen[0].noon, to: seen.at(-1).noon + DAY });
  setZone((stand ?? state.place).tz);
  setTime(best.ms, 0, null, 'comet');
  fly({ mode: 'ground', place: stand, ...facing(best) }, 3.4);
}
/** Look a little higher than the comet: its tail points up, away from the Sun. */
function facing({ az, el }) {
  const { alt, fov } = frameFor(el + 15);
  return { az, alt: Math.max(alt, el + 8 - fov * 0.36), fov: Math.min(narrow() ? 82 : 74, fov * (narrow() ? 1.16 : 1.04)) };
}
function showNight(c, n) {
  c.n = c.at = n;
  setTime(c.nights[n].ms, 0, null, 'comet');
  scene.touch();
}
function playNights(c) {
  if (c.n >= c.nights.length - 1) showNight(c, 0);
  Object.assign(c, { playing: true, free: false });
}
/** Night after night, the camera turning along. */
function followNights(c, dt, fingers) {
  const { camera } = scene;
  if (fingers) c.free = true;
  if (!c.playing || camera.flying) return false;
  c.at = Math.min(c.nights.length - 1, c.at + dt * PACE);
  const n = Math.floor(c.at),
    next = n !== c.n;
  if (next) {
    c.n = n;
    setTime(c.nights[n].ms, 0, null, 'comet');
  }
  if (!c.free) {
    const { view } = camera,
      to = facing(c.nights[n]),
      part = 1 - Math.exp(-dt * 3.2),
      turn = ((to.az - view.az + 540) % 360) - 180;
    camera.go({ az: (view.az + turn * part + 360) % 360, alt: lerp(view.alt, to.alt, part), fov: lerp(view.fov, to.fov, part) }, { seconds: 0, ms: time.ms });
  }
  if (n >= c.nights.length - 1) {
    c.playing = false;
    changed();
  }
  return next;
}

// --- The heartbeat -----------------------------------------------------------------------------------------------------------

let before = 0;
/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followComets(dt, fingers) {
  const c = state.comets;
  if (!c || c.waiting) return false;
  const { camera } = scene;
  if (c.view === 'home') return followNights(c, dt, fingers);
  const moved = Math.abs(time.ms - before) > MIN; // the clock runs fast, or a hand is on the strip
  before = time.ms;
  if (c.wait > 0) {
    c.wait -= dt;
    if (c.wait <= 0) {
      c.wait = 0;
      c.playing = true;
      setTime(c.from, 1, c.to, 'comet', c.pace);
      changed();
    }
    return false;
  }
  if (c.comet && !camera.flying) {
    if (c.view === 'near') {
      if (fingers) c.free = true; // whoever takes hold of the picture may keep it
      else if (!c.free && moved) {
        const { lon, lat, roll } = besideIt(c, time.ms);
        camera.go({ lon, lat, roll }, { seconds: 0, ms: time.ms });
      }
    } else if (moved) {
      // Whoever zooms in or out keeps that, on top of what we do.
      if (c.set) c.zoom = clamp(((c.zoom ?? 1) * camera.view.dist) / c.set, 0.02, 40);
      c.set = farBack(c.comet, time.ms) * (c.zoom ?? 1);
      camera.circle(0, c.set);
    }
  }
  if (!c.playing) return false;
  if (c.tour) guide(c);
  if (!c.comet && !fingers && !camera.flying) camera.circle(dt * 0.9);
  if (!time.rate || time.live) {
    c.playing = false;
    if (c.tour && c.what === 'all') cometsNow();
    changed();
  }
  return true;
}

// --- For the cards, the strip and the sentence -----------------------------------------------------------------------------------

/** How bright one should look from the Earth at a moment. */
export function magAt(comet, ms) {
  const at = stateOf(comet, ms).slice(0, 3),
    home = earth(ms);
  return brightness(comet, len(at) / AU, len(sub(at, home)) / AU, turnOf(at, home));
}
/** Go through a list a little at a time, so that the picture keeps moving. */
function bitByBit(list, each, done, still) {
  const left = [...list],
    some = () => {
      if (!still()) return;
      const enough = performance.now() + 7;
      while (left.length && performance.now() < enough) each(left.pop());
      if (left.length) setTimeout(some, 25);
      else done();
    };
  setTimeout(some, 25);
}
let years = null;
/** The closest days since 1996 and in the next years, of all that are bright enough: [{ ms, mag, great }]. Empty until that has been worked out. */
export function byDay() {
  if (!files.data) return [];
  if (years?.of === files.data) return years.list;
  const work = (years = { of: files.data, list: [] }),
    found = [],
    until = Date.now() + LATER;
  bitByBit(
    files.all.filter(c => c.known && awake(c, c.path.q) < 13),
    c => {
      for (let ms = closestDay(c, FIRST); ms < until; ms += c.path.round) {
        if (ms >= FIRST && ms < c.gone + DAY) found.push({ ms, great: c.great, mag: Math.min(...[-40, -20, 0, 20, 40].map(n => magAt(c, ms + n * DAY))) });
        if (c.path.round > 40 * YEAR) break;
      }
    },
    () => {
      work.list = found.filter(({ mag }) => mag < 12).sort((a, b) => b.mag - a.mag);
      changed();
    },
    () => years === work,
  );
  return work.list;
}
export const yearsShown = () => [FIRST, Date.now() + LATER];

let ahead = null;
/**
 * Comets to look for in the next twelve months from the visitor's place, the brightest first: [{ comet, best }]. Working that out takes a
 * moment, so until then this is null.
 */
export function yearAhead() {
  const { place } = state,
    now = Date.now(),
    of = [place.lat, place.lon, files.data.at, Math.floor(now / DAY)].join();
  if (ahead?.of === of) return ahead.list;
  const work = (ahead = { of, list: null }),
    noon = Math.floor(now / DAY) * DAY + (12 - place.lon / 15) * HOUR,
    found = [];
  bitByBit(
    files.all.filter(c => c.known && c.gone > now && awake(c, c.path.q) < 11.5 && Math.abs(closestDay(c, now + 180 * DAY) - now - 180 * DAY) < 330 * DAY),
    comet => {
      let best = null;
      for (let n = 0; n < 365; n += 5) {
        const night = bestInNight(place, comet, noon + n * DAY, 40 * 6e4);
        if (night && night.el > 8 && (!best || night.worth < best.worth)) best = night;
      }
      if (best?.worth < 12.5) found.push({ comet, best });
    },
    () => {
      work.list = found.sort((a, b) => a.best.mag - b.best.mag).slice(0, 7);
      changed();
    },
    () => ahead === work,
  );
  return work.list;
}

/** For what there is to see: on a phone, the card would cover it. */
const look =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
/** What the buttons do, by the second part of their name. */
export const ON_COMETS = {
  open: what => choose({ comet: what }),
  play: look(pressComets),
  near: look(flyNear),
  round: look(wholeRound),
  now: look(cometsNow),
  tour: look(startTour),
  /** Any one of them that is known well enough to have a tail. */
  lucky() {
    const list = files.all.filter(c => c.known && c.key !== state.comets.comet?.key && awake(c, c.path.q) < 12);
    choose({ comet: list[Math.floor(Math.random() * list.length)].key });
  },
  again() {
    files.trouble = false;
    changed();
    cometsHere().catch(() => {});
  },
};
