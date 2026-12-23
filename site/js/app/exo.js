// The planets of other stars: a map of all that are known, trips to them, and watching one pass in front of its sun.
import { state, scene, changed, narrow, onChange, toast, $ } from './state.js';
import { time, clock, setTime, goLive, showSpeeds, HOUR, DAY } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { deepen, setYears, travel } from './among.js';
import { known, learn } from './know.js';
import { updateAddress } from './share.js';
import { local } from '../feeds.js';
import { fold } from '../place.js';
import { AU } from '../astro.js';
import { EARTH_KM, PACES, WAYS, crossingTime, dimmed, inZone, nextCrossing, openList, paceFor, wayOf, whereIs } from '../exo.js';
import { LY } from '../stars.js';
import { anglesOf, facing } from '../camera.js';
import { focusOf } from '../scene/exo.js';
import { DEG, RAD, add, clamp, dot, lerp, mul, spin, unit } from '../math.js';

/** So far ahead or back we can go, in ms: to about the year 250,000. A browser's calendar ends soon after that. */
const EVER = 7.8e15,
  /** How long it takes to show how they were found, and how a planet passes its sun, in seconds. */
  FINDING = 34,
  PASSING = 17;

// --- The list ------------------------------------------------------------------------------------------------------------

let asking = null;
/** The list of all of them, which comes when something first needs it. Fails if it can't be had. */
export const worldsHere = () =>
  (asking ??= Promise.all([local.exoplanets(), learn()])
    .then(([raw]) => {
      if (!known.about) throw new Error('nothing is known about them');
      deepen();
      const list = openList(raw, Object.fromEntries((scene.sky.constellations ?? []).map(c => [c.id, c.of])), known.about.exo.NAMES),
        twinOf = twins();
      scene.exo.open(list, s => {
        const i = twinOf(s);
        if (i >= 0) s.ly = s.star.ly = scene.sky.stars[i].ly; // one star, one distance
        return i;
      });
      list.at = Date.parse(raw.at);
      known.worlds = list;
      changed();
      return list;
    })
    .catch(e => {
      asking = null;
      throw e;
    }));
/** The same for whoever can do without them. */
export const wantWorlds = () => void worldsHere().catch(e => console.warn('afar: planets of other stars:', e.message));

/** Finds which of the stars that we have is the one of a system: by its number in the Hipparcos catalog, or by its place. */
function twins() {
  const { stars } = scene.sky,
    byHip = new Map(),
    near = [];
  stars.forEach((s, i) => {
    const { hip } = known.star(i);
    if (hip && !byHip.has(hip)) byHip.set(hip, i);
    if (s.ly && s.ly < 130) near.push(i);
  });
  return ({ star: { hip, ly, mag }, dir }) => {
    if (byHip.has(hip)) return byHip.get(hip);
    if (!(ly < 120)) return -1;
    let best = -1,
      least = 1;
    for (const i of near) {
      const c = dot(stars[i].dir, dir);
      if (c < 0.99995) continue;
      const off = Math.acos(Math.min(1, c)),
        times = Math.abs(Math.log(stars[i].ly / ly)),
        score = off * 30 + times * 0.4 + (mag ? Math.abs(stars[i].mag - mag) * 0.1 : 0); // of two in a pair, the one that is as bright
      // A few distances in the archive are plainly wrong. What is at the very same place in the sky is still the same star.
      if (times < (off < 0.001 ? 0.92 : 0.1) && score < least) [best, least] = [i, score];
    }
    return best;
  };
}
/** The system of a star in our own list, or null. */
export const systemOf = i => known.worlds?.systems.find(s => s.twin === i) ?? null;

/** Names that some of them go by, but that no catalog knows. */
const NICKNAMES = {
  'kepler-16': 'Tatooine',
  'kepler-16/b': 'Tatooine',
  'psr-b1620-26/b': 'Methuselah',
  'ogle-2005-blg-390l/b': 'Hoth',
  'psr-j1719-1438/b': 'Diamond planet',
  'psr-b1257+12': 'Lich',
};
let ways = null;
/** For the search: everything that people may type for each of them, in one string: "|trappist-1 e|trappist-1e|". */
export function waysToSay() {
  if (!known.worlds) return [];
  return (ways ??= [...known.worlds.systems, ...known.worlds.planets].map(thing => {
    const s = thing.system ?? thing,
      tail = thing.planets ? '' : ` ${thing.letter ?? ''}`,
      names = [...new Set([s.name, s.typed, s.star.code])].map(name => name + tail);
    if (thing.given) names.push(thing.given);
    if (!thing.planets && !thing.letter) names.push(thing.name);
    if (NICKNAMES[thing.key]) names.push(NICKNAMES[thing.key]);
    const folded = names.map(fold);
    return { thing, text: `|${[...new Set([...folded, ...folded.map(n => n.replace(/ /g, ''))])].join('|')}|` };
  }));
}

// --- Going there ---------------------------------------------------------------------------------------------------------

export const isSystem = thing => !!thing?.planets;
/** The system that is open, or whose planet is. Null on the map. */
export const systemHere = () => (state.exo?.what === 'all' ? null : (state.exo?.what.system ?? state.exo?.what)) ?? null;

/** Open the map, a system or a planet. Called by choose, which has closed whatever was there. */
export function showWorlds(what) {
  const was = state.exo;
  if (state.years) setYears(0);
  state.exo = { what, from: was, played: was?.played ?? false };
  scene.exo.map = true;
  scene.exo.year = 3000;
  if (what === 'all') return showMap(was);
  const s = systemHere(),
    same = was && (was.what.system ?? was.what) === s,
    rate = paceFor(s),
    n = PACES.findIndex(([seconds]) => seconds === rate);
  state.exo.speeds = [[1, 'Real time'], ...PACES.slice(Math.max(0, n - 1), n + 2).map(([seconds, text]) => [seconds, `${text} a second`])];
  // The whole system is shown at a pace at which something happens. A planet is not, or its sun would race around it.
  setTime(same ? time.ms : Date.now(), isSystem(what) && !scene.calm ? rate : 1, null, 'exo');
  turnPage(true);
  if (isSystem(what)) flyToSystem(what);
  else flyToPlanet(what);
}
/** Leave whatever we were doing among them. `kind` and `value` are what comes next. */
export function leaveWorlds(kind) {
  if (!state.exo) return;
  Object.assign(scene.exo, { crossing: null, guest: null, compare: false, flash: 0 });
  if (kind === 'exo') return;
  const { what } = state.exo;
  scene.exo.map = false;
  state.exo = null;
  if (what !== 'all') goLive(); // they have a clock of their own
}

/** So far away, a whole system fits into the picture. */
const backFrom = s => scene.exo.spanOf(s) * (narrow() ? 5.4 : 2.7);
/** Show the distances as they are, or pulled together. */
export function setApart(on) {
  scene.exo.trueDistances = on;
  const s = systemHere();
  if (isSystem(state.exo?.what)) fly({ dist: backFrom(s) }, 2.4);
}
/** Where to see a whole system from. */
function flyToSystem(s) {
  const small = narrow();
  travel(focusOf(s), {
    mode: 'world',
    focus: focusOf(s),
    up: focusOf(s),
    dist: backFrom(s),
    lon: 62,
    lat: 27,
    fov: 42,
    aside: 1,
    roll: small ? 0 : -7,
  });
}
/** Next to a planet, with its sun behind us on one side. */
export function flyToPlanet(p) {
  const { axes } = p.system,
    small = narrow(),
    toSun = unit(mul(whereIs(p, time.ms), -1)),
    from = unit(add(spin(toSun, axes.z, 50 * RAD), mul(axes.z, 0.16)));
  Object.assign(scene.exo, { guest: null, compare: false });
  travel(focusOf(p), { mode: 'world', focus: focusOf(p), up: focusOf(p.system), dist: p.wide * EARTH_KM * (small ? 6.6 : 4.2), ...anglesOf(axes, from), fov: 42, aside: 1, roll: small ? 0 : -12 });
}
/** The other way: past the planet to its sun, as large as it looks from there. */
export function seeItsSun() {
  const { what: p } = state.exo,
    { axes } = p.system,
    small = narrow(),
    toSun = unit(mul(whereIs(p, time.ms), -1)),
    fwd = facing(toSun, small ? -5 : -21, small ? 19 : 8, axes.z);
  scene.exo.guest = null;
  scene.exo.compare = true;
  fly({ mode: 'world', focus: focusOf(p), up: focusOf(p.system), dist: p.wide * EARTH_KM * (small ? 4.6 : 3.9), ...anglesOf(axes, mul(fwd, -1)), fov: small ? 62 : 46, aside: 1, roll: 0 }, 4);
}
/** Put one of our own next to it, or take it away again. */
export function putBeside(name) {
  const { what: p } = state.exo,
    { exo } = scene;
  exo.guest = exo.guest === name ? null : name;
  const own = p.wide * EARTH_KM,
    guest = exo.guest ? (name === 'earth' ? 1 : 11.2) * EARTH_KM : 0,
    whole = guest ? own + guest + Math.max(own, guest) * 0.4 : own;
  fly({ dist: Math.max(whole * (narrow() ? 6.2 : 4.2), own * 2.7), roll: guest ? 0 : narrow() ? 0 : -12 }, 2.4);
  changed();
}

// --- The map -------------------------------------------------------------------------------------------------------------

/** What year it is, with its fraction. */
export const thisYear = () => 1970 + Date.now() / (365.25 * DAY);
const MAP = () => ({ mode: 'world', focus: 'sun', up: 'galaxy', dist: 5200 * LY * (narrow() ? 1.5 : 1), lon: 54, lat: 21, fov: 42, k: state.trueDistances ? 1 : 0.42, aside: 1, roll: 0 });
function showMap(was) {
  if (was && was.what !== 'all') goLive(); // the other system had a clock of its own
  Object.assign(state.exo, { year: thisYear(), playing: false, speeds: null });
  showSpeeds();
  fly(MAP(), was ? 5.5 : 5);
  worldsHere().then(nameMap, () => {});
}
/** What the map can be narrowed down to: which planets count. */
const ONLY = {
  all: null,
  seas: p => p.kind === 'rocky' && inZone(p) && !p.doubted,
  suns: p => p.system.two,
  full: p => p.system.planets.length > 4,
  photo: p => p.how === WAYS.photo.called,
};
let only = 'all';
/** Which of these the map shows. */
export const onlyNow = () => only;
/** Every planet that one of these lets through. */
export const planetsIn = (what = only) => (ONLY[what] ? known.worlds.planets.filter(ONLY[what]) : known.worlds.planets);
export function showOnly(what) {
  only = what;
  stands = years = null;
  scene.exo.narrow(ONLY[only] && (s => s.planets.some(ONLY[only])));
  nameMap();
  fly({ dist: standIn(thisYear()) }, 2.6);
  changed();
}
/** The names on the map: systems that people may have heard of, and if there are only a few on it, all of the others too. */
function nameMap() {
  const { systems, byKey } = known.worlds,
    first = known.about.exo.ON_MAP.map(key => byKey.get(key)).filter(Boolean),
    shown = systems.filter(s => s.ly && scene.exo.shows(s));
  scene.exo.names = [...first, ...(shown.length < 100 ? shown.filter(s => !first.includes(s)) : [])].map(s => [s, s.name]);
  scene.touch();
}
/** When to begin to show how they were found: just before the first of those that are on the map. */
const firstYear = () => Math.max(1991.6, Math.min(...known.worlds.systems.filter(scene.exo.shows).map(s => s.since)) - 0.7);
/** How far to stand back in each year, so that most of what is known by then is in the picture. */
let stands = null;
function standIn(year) {
  stands ??= (() => {
    const systems = known.worlds.systems.filter(scene.exo.shows),
      out = [];
    for (let y = 1991; y <= Math.ceil(thisYear()); y += 0.5) {
      const far = systems.filter(s => s.ly && s.since <= y).map(s => s.ly).sort((a, b) => a - b);
      out.push([y, clamp((far[Math.floor(far.length * (only === 'all' ? 0.86 : 0.78))] ?? 60) * 1.75, 170, 5200)]);
    }
    // Never closer again, and no jumps.
    for (let i = 1; i < out.length; i++) out[i][1] = Math.max(out[i][1], out[i - 1][1]);
    return out.map(([y], i) => [y, Math.exp([-3, -2, -1, 0, 1, 2, 3].reduce((sum, k) => sum + Math.log(out[clamp(i + k, 0, out.length - 1)][1]), 0) / 7)]);
  })();
  const n = clamp((year - 1991) * 2, 0, stands.length - 1.001),
    i = Math.floor(n);
  return Math.exp(lerp(Math.log(stands[i][1]), Math.log(stands[i + 1][1]), n - i)) * LY * (narrow() ? 1.5 : 1);
}
/** Play how they were found, stop, or start again. */
export function pressFinding() {
  const { exo } = state;
  if (!known.worlds) return wantWorlds();
  exo.playing = !exo.playing;
  exo.pace = Math.sqrt((thisYear() - firstYear()) * (thisYear() - 1991.6)) / FINDING; // fewer years take less time, though not by as much
  if (exo.playing && (exo.year >= thisYear() - 0.01 || !exo.played)) {
    exo.year = firstYear();
    exo.wait = scene.calm ? 0 : 1.6;
    exo.follow = true;
    scene.exo.year = exo.year;
    fly({ ...MAP(), dist: standIn(exo.year), lon: scene.camera.view.lon, lat: scene.camera.view.lat }, 1.6);
  }
  exo.played = true;
  scene.exo.flash = exo.playing ? 0.5 : 0;
  scene.touch();
  changed(true);
}
/** Go to a year on the map. */
function setYear(year, playing = false) {
  const { exo } = state,
    now = thisYear();
  exo.playing = playing;
  exo.year = clamp(year, 1991, now);
  scene.exo.year = exo.year >= now - 0.02 ? 3000 : exo.year;
  scene.exo.flash = playing ? 0.5 : exo.year < now - 0.02 ? 0.35 : 0;
  scene.touch();
}

// --- Crossing its sun ----------------------------------------------------------------------------------------------------

/** See a planet pass in front of its sun, the way it was found: from the Earth, with everything at its true size. */
export function watchCrossing(p) {
  if (nextCrossing(p, Date.now()) === null) return;
  const { system: s } = p,
    lasts = crossingTime(p),
    middle = nextCrossing(p, Date.now() + lasts / 2),
    from = middle - lasts * 0.85,
    to = middle + lasts * 0.85,
    far = p.au * AU * 30,
    { axes, star } = s;
  state.exo = { what: p, from: state.exo?.from ?? null, speeds: [], crossing: { p, from, to, middle, lasts, most: dimmed(p, middle), done: false } };
  scene.exo.crossing = p;
  scene.exo.guest = null;
  setTime(from, 0, null, 'exo');
  const height = narrow() ? 0.42 : 0.62; // how much of the picture the sun takes up
  fly({ mode: 'world', focus: focusOf(s), up: focusOf(s), dist: far, ...anglesOf(axes, axes.us), fov: 2 * Math.atan((star.radius * 695700) / (far * height)) * DEG, aside: 1, roll: 0 }, 5);
  state.exo.wait = scene.calm ? 0 : 5.2;
  changed(true);
  updateAddress();
}
/** From the start again. */
export function crossAgain() {
  const { crossing } = state.exo;
  crossing.done = false;
  setTime(crossing.from, 0, null, 'exo');
  state.exo.wait = 0.4;
  changed();
}

// --- The clock and the strip of time --------------------------------------------------------------------------------------

/** How far the strip reaches: a minute at the pace that this system is shown at. It turns its page when we get to the end. */
function turnPage(fresh = false) {
  const { exo } = state,
    s = systemHere();
  if (!s || exo.crossing) return;
  const wide = paceFor(s) * 1000 * 48;
  if (fresh || !exo.page) exo.page = [time.ms - wide * 0.02, time.ms + wide * 0.98];
  while (time.ms > exo.page[1]) exo.page = exo.page.map(t => t + Math.max(wide, time.ms - exo.page[1] - wide));
  while (time.ms < exo.page[0]) exo.page = exo.page.map(t => t - Math.max(wide, exo.page[0] - time.ms - wide));
}
/** What the strip of time and the clock show while one of these is open: { at, text }. Null if they go on as always. */
export function worldsClock() {
  const { exo } = state;
  if (!exo) return null;
  if (exo.what === 'all') return { at: exo.year, text: exo.year >= thisYear() - 0.02 ? 'Now' : String(Math.floor(exo.year)) };
  const quick = time.rate > 40 * HOUR / 1000 || Math.abs(time.ms - Date.now()) > 300 * DAY;
  return { at: time.ms, text: time.live ? clock.full(time.ms) : quick ? clock.date(time.ms) : clock.full(time.ms) };
}
/** Nothing out there ends when the strip does. */
export const worldsEnd = () => (state.exo && state.exo.what !== 'all' ? (state.exo.crossing?.to ?? EVER) : null);
/** A hand on the strip. */
export function turnWorlds(at) {
  if (state.exo.what === 'all') {
    setYear(at);
    changed();
  } else {
    state.exo.wait = 0;
    setTime(at, 0, null, 'exo');
  }
}
/** The button next to the clock. */
export function pressWorlds() {
  const { exo } = state;
  if (exo.what === 'all') return pressFinding();
  if (exo.crossing) {
    if (time.rate || exo.wait > 0) {
      time.rate = exo.wait = 0;
    } else if (time.ms >= exo.crossing.to - 1000) return crossAgain();
    else time.rate = rateOf(exo.crossing);
  } else {
    if (time.rate) {
      exo.was = time.rate;
      setTime(time.ms, 0, null, 'exo');
    } else setTime(time.ms, exo.was ?? paceFor(systemHere()), null, 'exo');
  }
  showSpeeds();
  changed();
}
const rateOf = ({ from, to }) => (to - from) / 1000 / PASSING;
onChange(() => {
  const { exo } = state;
  if (!exo) return;
  const play = $('.play'),
    on = exo.what === 'all' ? exo.playing : time.rate > 0 || exo.wait > 0;
  play.hidden = !known.worlds;
  play.textContent = on ? 'Stop' : 'Play';
});

// --- The heartbeat -------------------------------------------------------------------------------------------------------

/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followWorlds(dt, fingers) {
  const { exo } = state;
  if (!exo) return false;
  const { camera } = scene;
  if (exo.what !== 'all') {
    if (exo.crossing) {
      if (exo.wait > 0) {
        exo.wait -= dt;
        if (exo.wait <= 0) {
          time.rate = rateOf(exo.crossing);
          changed();
        }
      } else if (time.ms >= exo.crossing.to && !exo.crossing.done) {
        exo.crossing.done = true;
        time.ms = exo.crossing.to;
        time.rate = 0;
        changed();
      }
      return true;
    }
    if (Math.abs(time.ms) > EVER) setTime(Math.sign(time.ms) * EVER, 0, null, 'exo');
    const { page } = exo;
    turnPage();
    if (exo.page !== page) changed();
    return false;
  }
  if (!exo.playing) return false;
  if (fingers) exo.follow = false; // they have found a place of their own to stand
  if (exo.wait > 0) return (exo.wait -= dt), false;
  const now = thisYear(),
    year = exo.year + dt * exo.pace;
  setYear(year, year < now);
  if (exo.follow && !camera.flying) {
    camera.go({ dist: standIn(exo.year) }, { seconds: 0, ms: time.ms });
    camera.circle(dt * 1.6);
  }
  if (!exo.playing) changed();
  return true;
}

// --- For the cards and the strip -----------------------------------------------------------------------------------------

/** How many of those on the map were known by a year. */
export function countBy(year) {
  const stars = new Set();
  let planets = 0;
  for (const p of planetsIn())
    if (p.year < Math.floor(year) || (p.year === Math.floor(year) && p.system.since <= year)) {
      planets++;
      stars.add(p.system);
    }
  return { planets, stars: stars.size };
}
/** For the strip: how many were found each year, by the way they were found: [{ year, ways: { transit: n, … } }]. */
let years = null;
export function byYear() {
  if (!known.worlds) return [];
  return (years ??= (() => {
    const all = new Map();
    for (const p of planetsIn()) {
      const row = all.get(p.year) ?? all.set(p.year, {}).get(p.year),
        way = wayOf(p);
      row[way] = (row[way] ?? 0) + 1;
    }
    return [...all].sort((a, b) => a[0] - b[0]).map(([year, ways]) => ({ year, ways }));
  })());
}

/** For what there is to see: on a phone, the card would cover it. */
const look =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
/** What the buttons do, by the second part of their name. */
export const ON_WORLDS = {
  /** 'all', or a system or a planet by its key. The list may still be on its way. */
  open(what) {
    if (what === 'all') return choose({ exo: 'all' });
    worldsHere().then(
      list => list.byKey.has(what) && choose({ exo: list.byKey.get(what) }),
      () => toast('The list of planets didn’t arrive. Try again in a moment.'),
    );
  },
  find: look(pressFinding),
  sun: look(seeItsSun),
  cross: look(() => watchCrossing(state.exo.what)),
  again: look(crossAgain),
  beside: look(putBeside),
  back: look(() => flyToPlanet(state.exo.what)),
};
/** Back to the present, without leaving. */
export function worldsNow() {
  if (state.exo.what === 'all') return setYear(thisYear()), changed();
  if (state.exo.crossing) return choose({ exo: state.exo.what });
  setTime(Date.now(), time.rate, null, 'exo');
  turnPage(true);
  changed();
}
/** A system or a planet by its key. Undefined if there is none, or if the list is not here yet. */
export const listed = key => known.worlds?.byKey.get(key);
