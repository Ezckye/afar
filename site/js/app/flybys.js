// Asteroids passing the Earth: all of these weeks together, or one by itself, seen from the side, from close to where it came down, or from
// the rock itself.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, clock, setTime, goLive, showSpeeds, DAY, HOUR, MIN } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { known } from './know.js';
import { findRock } from './rockfiles.js';
import { AU, EARTH_R, earth, lookFrom } from '../astro.js';
import { UPS, anglesOf } from '../camera.js';
import { LUNAR, beads, below, placeAt, spanOf, speedAt } from '../flybys.js';
import { local } from '../feeds.js';
import { DEG, add, angle, clamp, cross, dot, len, mul, sub, unit } from '../math.js';
import { toast } from './state.js';
import { distance } from '../words.js';

/** What there is: the file, and each of them by its number or first name, with the list that it is from. */
export const files = { data: null, trouble: false, byDes: new Map() };

const SPEEDS = {
    all: [
      [1, 'Real time'],
      [HOUR / 1000, '1 hour a second'],
      [(6 * HOUR) / 1000, '6 hours a second'],
      [DAY / 1000, '1 day a second'],
    ],
    one: [
      [1, 'Real time'],
      [MIN / 1000, '1 minute a second'],
      [(10 * MIN) / 1000, '10 minutes a second'],
      [HOUR / 1000, '1 hour a second'],
    ],
    moon: [
      [1, 'Real time'],
      [(6 * HOUR) / 1000, '6 hours a second'],
      [DAY / 1000, '1 day a second'],
      [(10 * DAY) / 1000, '10 days a second'],
    ],
  },
  /** How many seconds it takes to watch each. */
  TAKES = { pass: 24, hit: 24, moon: 48, ride: 36 },
  /** Those that come closer than this are worth a ride. */
  RIDES = LUNAR * 1.1,
  /** For the trails, in hours. A second moon takes months, and we want to see its loops. */
  LASTS = { pass: 30, moon: 24 * 24 };

const wide = (much = 1.65) => (narrow() ? much : 1),
  sunward = ms => unit(mul(earth(ms), -1)),
  /** Which way it moves, and how fast, in km a second. */
  moving = (pass, ms) => {
    const [from, to] = spanOf(pass),
      [a, b] = [Math.max(from, ms - 500), Math.min(to, ms + 500)];
    return mul(sub(placeAt(pass, b), placeAt(pass, a)), 1000 / (b - a));
  };

// --- The file ------------------------------------------------------------------------------------------------------------

/** The list is here, or a newer one. */
export function useFlybys(d) {
  files.data = d;
  files.trouble = false;
  files.byDes = new Map([['now', d.now], ['great', d.great], ['hit', d.hits], ['moon', d.moons]].flatMap(([kind, list]) => list.map(pass => [pass.des, { pass, kind }])));
  const { flybys } = state;
  if (!flybys) return;
  if (flybys.waiting) showFlybys(flybys.what);
  else if (flybys.what === 'all') scene.flybys.show(d.now);
}
/** The pass of an asteroid that is on the list, with what kind it is. Null for all others. */
export const passOf = ({ number, first }) => files.byDes.get(`${number}`) ?? files.byDes.get(first) ?? null;
let asking = null;
/** Fetch it now, if it isn’t here yet. */
export const flybysHere = () =>
  files.data
    ? Promise.resolve()
    : (asking ??= local.flybys().then(
        d => (useFlybys(d), changed()),
        e => {
          asking = null;
          files.trouble = true;
          changed();
          throw e;
        },
      ));

// --- Going there -----------------------------------------------------------------------------------------------------------

/** All of them: the path of the Moon in the middle, and ten times as far around it. */
const ALL = () => ({
  mode: 'world',
  focus: 'earth',
  up: 'sun',
  dist: 1.08e7 * wide(1.75),
  lon: anglesOf(UPS.sun, sunward(time.ms)).lon + 58,
  lat: narrow() ? 52 : 36,
  fov: 42,
  k: 1,
  aside: 1,
  roll: narrow() ? 0 : -8,
  turn: 0,
  tilt: 0,
});
/** One of them: look straight down on the plane that its path lies in, from the side that the Sun lights. */
function besideIt({ pass, kind }) {
  const [, end] = spanOf(pass),
    at = Math.min(pass.at, end),
    flat = dir => {
      const { lon, lat } = anglesOf(UPS.earth, dir);
      return { mode: 'world', focus: 'earth', up: 'earth', lon, lat: clamp(lat, -78, 78), fov: 42, k: 1, aside: 1, roll: 0, turn: 0, tilt: 0 };
    };
  if (kind === 'moon') {
    // The loops don’t lie in one plane, so look down on the one that they come closest to. The long ways in and out may leave the picture.
    const places = beads(pass, 400).map(ms => placeAt(pass, ms)),
      far = places.map(len).sort((a, b) => a - b)[Math.round(places.length * 0.72)],
      axis = unit(places.slice(1).reduce((sum, p, i) => add(sum, mul(cross(places[i], p), 1 / (len(p) * len(places[i])))), [0, 0, 0]));
    return { ...flat(unit(add(axis, mul(sunward(at), 0.45)))), dist: far * 3.6 * wide() };
  }
  const p = placeAt(pass, at),
    v = moving(pass, at),
    side = unit(cross(p, v)),
    lit = dot(side, sunward(at)) < 0 ? mul(side, -1) : side;
  // One that comes down falls toward the place below us, a little to the side, so that we see how steep its way is.
  if (kind === 'hit') return { ...flat(unit(add(unit(p), mul(lit, 0.9)))), dist: 3.6e5 * wide() };
  return { ...flat(lit), dist: clamp(pass.km * 5, 4.6e4, 1.1e7) * wide() };
}

/** When it comes within so many km of the middle of the Earth, and when it leaves again, as far as we know its path. */
function within(pass, km) {
  const [from, to] = spanOf(pass),
    middle = Math.min(pass.at, to),
    far = ms => len(placeAt(pass, ms)),
    edge = (out, inside) => {
      if (far(out) <= km) return out;
      for (let i = 0; i < 44; i++) {
        const ms = (out + inside) / 2;
        if (far(ms) > km) out = ms;
        else inside = ms;
      }
      return inside;
    };
  return [edge(from, middle), edge(to, middle)];
}
/** How fast the clock should go at each moment, so that the whole of it takes so many seconds: the closer it is, the slower. */
function paceOf({ pass, kind }, from, to, seconds) {
  if (kind === 'moon') return () => (to - from) / 1000 / seconds;
  const far = ms => (kind === 'hit' ? Math.max(0, len(placeAt(pass, ms)) - EARTH_R) + 300 : len(placeAt(pass, ms))),
    times = [from, ...beads(pass, 500).filter(ms => ms > from && ms < to), to];
  let whole = 0;
  for (let i = 1; i < times.length; i++) whole += (speedAt(pass, (times[i] + times[i - 1]) / 2) * (times[i] - times[i - 1])) / 1000 / far((times[i] + times[i - 1]) / 2);
  return at => {
    const ms = clamp(at, from, to);
    return Math.max(1, ((whole / seconds) * far(ms)) / Math.max(0.2, speedAt(pass, ms)));
  };
}

/** Open all of them, or one by its number or first name. Called by choose, which has closed whatever was there. */
export function showFlybys(what) {
  const { flybys: layer } = scene,
    was = state.flybys,
    one = files.byDes.get(what);
  Object.assign(layer, { riding: false, fall: null, mark: '', lasts: LASTS.pass });
  if (!files.data) {
    state.flybys = { what, waiting: true, speeds: [] };
    flybysHere().catch(e => console.warn('afar: passing asteroids:', e.message));
    return showSpeeds();
  }
  if (what !== 'all' && !one) return choose({ flyby: 'all' }); // it has been a while, and it isn’t on the list any more
  layer.on = true;
  state.flybys = { what, pass: one?.pass ?? null, kind: one?.kind ?? null, playing: false, wait: 0, speeds: SPEEDS[!one ? 'all' : one.kind === 'moon' ? 'moon' : 'one'] };
  if (one) open(state.flybys);
  else {
    layer.show(files.data.now);
    fly(ALL(), was && !was.waiting ? 3 : 4.4);
    if (scene.calm || (was && !was.waiting)) goLive();
    else catchUp(time.live ? Date.now() - 6 * DAY : files.data.since, 4e4);
  }
  showSpeeds();
}
function open(f) {
  const { flybys: layer } = scene,
    { pass, kind } = f,
    [, end] = spanOf(pass),
    view = besideIt(f);
  layer.show(kind === 'now' ? files.data.now : [pass], pass);
  if (kind === 'moon') layer.lasts = LASTS.moon;
  if (kind === 'hit') layer.fall = { ...below(placeAt(pass, end), end), text: 'It burned up here' };
  else layer.mark = `Closest: ${pass.km < 1e5 ? `${distance(Math.round((pass.km - EARTH_R) / 100) * 100)} above the ground` : distance(pass.km)}`;
  [f.from, f.to] = kind === 'moon' ? spanOf(pass) : within(pass, kind === 'hit' ? 1.1e5 : (view.dist / wide()) * 0.8);
  f.pace = paceOf(f, f.from, f.to, TAKES[kind] ?? TAKES.pass);
  fly(view, 4);
  if (scene.calm) {
    setTime(Math.min(pass.at, end), 0, null, 'flyby');
    if (kind === 'hit') comeDown();
    return;
  }
  setTime(f.from, 0, null, 'flyby');
  f.wait = 2.6; // until we are nearly there
}
/** `kind` is what comes next. */
export function leaveFlybys(kind) {
  if (!state.flybys || kind === 'flyby') return;
  state.flybys = null;
  Object.assign(scene.flybys, { on: false, riding: false, fall: null, mark: '' });
  goLive();
}

// --- Playing ---------------------------------------------------------------------------------------------------------------

/** Run through the days until now, at so many seconds a second. It stops by itself when it gets there. */
function catchUp(from, rate) {
  state.flybys.playing = true;
  setTime(from, rate, null, 'flyby');
}
/** Play the pass that is open, from where the clock is, or from its beginning. */
function play(from = time.ms) {
  const f = state.flybys;
  Object.assign(f, { playing: true, wait: 0, landing: false, free: false });
  setTime(from >= f.from && from < f.to - 1000 ? from : f.from, 1, f.to, 'flyby', f.pace);
}
function stop() {
  const f = state.flybys;
  Object.assign(f, { playing: false, wait: 0 });
  setTime(time.ms, 0, null, 'flyby');
}
/** The button on the strip, the one on the card, and the space bar. */
export function pressFlybys() {
  const f = state.flybys;
  if (!f || f.waiting) return;
  if (f.playing || f.wait > 0) stop();
  else if (!f.pass) catchUp(time.ms > files.data.since && time.ms < Date.now() - DAY ? time.ms : files.data.since, DAY / 1000);
  else {
    if (time.ms >= f.to - 1000 && !f.riding) fly(besideIt(f), 2.4); // again, from the start
    play();
  }
  changed();
}
/** Back to the present: all of them as they are now, or the one that is open, if it is still around. */
export function flybysNow() {
  const f = state.flybys;
  if (f.waiting) return;
  const now = Date.now();
  if (f.pass && !placeAt(f.pass, now)) return choose({ flyby: 'all' });
  if (f.riding) getOff();
  Object.assign(f, { playing: false, wait: 0 });
  goLive();
  changed();
}
/** A hand on the strip. */
export function turnFlybys(at) {
  const f = state.flybys;
  if (f.waiting) return;
  Object.assign(f, { playing: false, wait: 0 });
  setTime(at, 0, null, 'flyby');
  changed();
}
/** As far as playing goes. */
export const flybysEnd = () => (!state.flybys || state.flybys.waiting ? null : state.flybys.pass ? spanOf(state.flybys.pass)[1] : files.data.until);
/** On a phone there is not much room, but here the time matters as much as the day. */
export const flybysClock = () => (!state.flybys?.pass || !narrow() || state.flybys.kind === 'moon' ? null : { at: time.ms, text: `${clock.short(time.ms)}, ${clock.time(time.ms)}` });
onChange(() => {
  const { flybys } = state;
  if (!flybys) return;
  const play = $('.play');
  play.hidden = !!flybys.waiting;
  play.textContent = flybys.playing || flybys.wait > 0 ? 'Stop' : 'Play';
});

// --- Riding along ------------------------------------------------------------------------------------------------------------

export const canRide = ({ pass, kind }) => kind !== 'moon' && pass.km < RIDES;
/** Where to be and how to look, to sit on it: down at the Earth, with the way it goes at the top of the picture. */
function seat(pass, ms) {
  const p = placeAt(pass, ms),
    v = moving(pass, ms),
    out = unit(p),
    up = UPS.earth,
    north = unit(sub(up, mul(out, dot(up, out)))),
    east = cross(north, out),
    ahead = sub(v, mul(out, dot(v, out)));
  return { mode: 'world', focus: 'earth', up: 'earth', dist: len(p), ...anglesOf(up, out), turn: Math.atan2(dot(ahead, east), dot(ahead, north)) * DEG, tilt: 0, roll: 0, fov: 58, k: 1, aside: 0.4 };
}
/** Get on, and go. */
export function ride() {
  const f = state.flybys;
  if (!f?.pass || !canRide(f)) return;
  if (f.riding) return getOff();
  const hits = f.kind === 'hit',
    [from, to] = within(f.pass, hits ? 1.6e5 : clamp(f.pass.km * 5, 2.2e5, 1.6e6)),
    // The last bit of the way is better seen from outside.
    last = hits ? within(f.pass, EARTH_R + 260)[0] : to;
  f.riding = { from, to: last, pace: paceOf(f, from, last, TAKES.ride) };
  Object.assign(f, { playing: false, wait: scene.calm ? 0.1 : 2.8 });
  setTime(from, 0, null, 'flyby');
  fly(seat(f.pass, from), 2.6);
  scene.flybys.riding = true;
  changed();
}
function getOff() {
  const f = state.flybys,
    ended = time.ms >= f.riding.to - 1000;
  f.riding = null;
  scene.flybys.riding = false;
  if (f.kind === 'hit' && ended) {
    f.landing = true;
    comeDown(2.2);
    f.playing = true;
    setTime(time.ms, 1, f.to, 'flyby', ms => Math.min(24, f.pace(ms)));
  } else fly(besideIt(f), 2.6);
  changed();
}
/** Down to where one is about to hit. */
const comeDown = (seconds = 5) => {
  const { pass } = state.flybys;
  fly({ dist: EARTH_R + 1900 * wide(1.5), turn: 0, tilt: 0, fov: 42, aside: 1 }, seconds, unit(placeAt(pass, spanOf(pass)[1])));
};

// --- The heartbeat -----------------------------------------------------------------------------------------------------------

/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followFlybys(dt, fingers) {
  const f = state.flybys;
  if (!f || f.waiting) return false;
  const { camera } = scene;
  if (f.wait > 0) {
    f.wait -= dt;
    if (f.wait <= 0) {
      if (f.riding) {
        f.playing = true;
        setTime(f.riding.from, 1, f.riding.to, 'flyby', f.riding.pace);
      } else play(f.from);
      changed();
    }
    return false;
  }
  if (fingers && f.riding) getOff();
  if (fingers) f.free = true; // whoever takes hold of the picture may keep it
  if (f.riding) camera.go(seat(f.pass, clamp(time.ms, ...spanOf(f.pass))), { seconds: 0, ms: time.ms });
  if (!f.playing) return !!f.riding;
  if (!f.pass) {
    if (!fingers && !camera.flying) camera.circle(dt * 0.9);
    if (time.live || !time.rate) {
      f.playing = false;
      changed();
    }
    return true;
  }
  if (!time.rate) {
    // It has arrived. After a ride, step back and look at it from outside.
    f.playing = false;
    if (f.riding) getOff();
    changed();
  } else if (f.kind === 'moon' && !f.free && !camera.flying) camera.circle(dt * 1.6); // loops look flat from one side
  else if (f.kind === 'hit' && !f.riding && !f.free && !f.landing) {
    const far = len(placeAt(f.pass, clamp(time.ms, ...spanOf(f.pass))));
    if (far < EARTH_R + 4200) {
      f.landing = true;
      comeDown();
    } else if (!camera.flying) camera.go({ dist: Math.max(far * 3.3, EARTH_R * 3.3) * wide() }, { seconds: 0, ms: time.ms });
  }
  return true;
}

// --- For the cards, the strip and the sentence -----------------------------------------------------------------------------------

/** Where it is at the moment that the clock shows. Null when nobody has worked that out. */
export const whereNow = pass => placeAt(pass, time.ms);
/** How many are closer than so many times the Moon’s distance at the moment that the clock shows. */
export const howNear = times => scene.flybys.within(times * LUNAR, time.ms);
/** The one that passes closer than the Moon within half a day of the moment that the clock shows. The closest of them, if there are more. */
export const passingNow = () => files.data.now.filter(p => p.km < LUNAR && Math.abs(p.at - time.ms) < DAY / 2).sort((a, b) => a.km - b.km)[0] ?? null;

/** How a pass looks from the visitor’s place: the moment when it is brightest while it is up and the sky is dark, or null. */
let looked = null;
export function fromHere(pass, H) {
  const { place } = state,
    texts = known.about?.rocks,
    key = [pass.des, place.lat, place.lon].join();
  if (H === null || !texts) return null;
  if (looked?.key === key) return looked.best;
  const [from, to] = spanOf(pass);
  let best = null;
  for (let ms = Math.max(from, pass.at - 2 * DAY); ms <= Math.min(to, pass.at + 2 * DAY); ms += 10 * MIN) {
    const home = earth(ms);
    if (lookFrom(place, [0, 0, 0], ms).el > -8) continue;
    const p = add(home, placeAt(pass, ms)),
      look = lookFrom(place, p, ms);
    if (look.el < 12) continue;
    const mag = texts.brightnessOf(H, len(p) / AU, look.km / AU, angle(p, sub(p, home)));
    if (!best || mag < best.mag) best = { ms, mag, ...look };
  }
  looked = { key, best };
  return best;
}

/** For what there is to see: on a phone, the card would cover it. */
const look =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
/** What the buttons do, by the second part of their name. */
export const ON_FLYBYS = {
  open: what => choose({ flyby: what }),
  play: look(pressFlybys),
  ride: look(ride),
  again() {
    files.trouble = false;
    changed();
    flybysHere().catch(() => {});
  },
  /** Its path around the Sun, among all the others. */
  path: who =>
    findRock(who).then(
      n => (n === null ? toast('It is so new that the list of all asteroids doesn’t have it yet.') : choose({ rock: n })),
      e => console.warn('afar: asteroid:', e.message),
    ),
};
