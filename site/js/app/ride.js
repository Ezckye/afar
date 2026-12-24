// Riding along beside a rocket, from its last seconds on the ground until its engines stop: the clock, the camera, and what the visitor does.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, setTime, setRate, goLive, showSpeeds, DAY, MIN } from './time.js';
import { choose, fly, startOf } from './navigate.js';
import { updateAddress } from './share.js';
import { known } from './know.js';
import { askAgain, files, launchAt, liftoffsHere, wayFor } from './liftoffs.js';
import { flightOf, loadOf, momentsOf } from '../ascent.js';
import { awayFor, filmOf } from '../shots.js';
import { ODD, shapeOf } from '../rockets.js';
import { FAILED, HELD, ahead, waysInto } from '../liftoffs.js';
import { sunOver } from '../daylight.js';
import { rise } from '../scene/ascent.js';
import { clamp, lerp, smooth } from '../math.js';

const SPEEDS = [
    ['film', 'As a film'],
    [1, 'Real time'],
    [4, '4 times as fast'],
    [16, '16 times as fast'],
  ],
  /** How far away the film begins and ends, in km, and from how high above the horizon, in degrees. */
  OUT = { before: 5200, after: 4600, lat: [64, 47] },
  /** How long it takes to come back to the camera of the film, in seconds. */
  BACK = 1.6,
  /** For those that leave right now, which we don’t run through like a film: how long it takes to come down to them, in seconds. */
  DIVE = 6;

/** The lights that someone can ask for. Otherwise it is that of its own time, if we know it. */
const ASKED = ['day', 'dusk', 'night'];
/** Whether there is a rocket to ride along with: we have to know how it is built. */
export const canRide = l => !!l?.family && !l.family.stranger && !ODD.has(l.family.key);
/** The next one that leaves, or else the last one that did. */
const nextOne = () => ahead(files.list, Date.now()).find(canRide) ?? files.list.findLast(canRide);
/** Seconds after it leaves the ground. */
export const now = ({ at } = state.ride) => (time.ms - at) / 1000;
export const playing = () => !!state.ride && !state.ride.waiting && time.rate > 0;

// --- One flight ----------------------------------------------------------------------------------------------------------

/** Which way it goes: { azimuth, how }. If nobody has said, go by where others from there went, by its orbit, or east. `how` is a key of HONESTLY in about/ascent.js. */
function directionOf(l) {
  const own = wayFor(l);
  if (own?.azimuth) return { azimuth: own.azimuth, how: own.how === 'seen' ? null : own.how === 'east' ? 'east' : 'way' };
  if (/^(SSO|PO|Polar)$/.test(l.orbit ?? '')) {
    const north = l.pad.lat > 50 || l.port.key === 'vostochny';
    return { azimuth: waysInto(97.5, l.pad.lat)[north ? 0 : 1].azimuth, how: north ? 'north' : 'south' };
  }
  const others = files.list.filter(o => o !== l && o.port === l.port).flatMap(o => wayFor(o)?.azimuth ?? []).sort((a, b) => a - b);
  return others.length ? { azimuth: others[others.length >> 1], how: 'way' } : { azimuth: 90, how: 'east' };
}

/** A moment close to its own, at which there is the light that was asked for. */
function momentFor(l, light) {
  if (light === 'real') return l.at;
  const all = Array.from({ length: 145 }, (_, i) => l.at + (i - 72) * 10 * MIN).map(ms => ({ ms, up: sunOver('earth', l.pad, ms) })),
    [least, most] = [Math.min, Math.max].map(f => f(...all.map(a => a.up))),
    want = { day: Math.min(38, most), dusk: clamp(-5, least, most), night: Math.max(-35, least) }[light],
    // In the evening, the Sun goes down.
    cost = ({ ms, up }, i) => Math.abs(up - want) + (light === 'dusk' && up > (all[i - 1] ?? all[0]).up ? 20 : 0) + Math.abs(ms - l.at) / DAY / 2;
  return all.reduce((best, a, i) => (cost(a, i) < best.cost ? { ms: a.ms, cost: cost(a, i) } : best), { ms: l.at, cost: Infinity }).ms;
}
/** Put it on its pad, in the light that was chosen. */
function dress(r) {
  const { launch: l, flight } = r,
    { ascent } = scene,
    flown = l.stages?.[0]?.flight ?? 1;
  r.at = momentFor(l, r.light);
  ascent.set({
    slug: r.slug,
    flight,
    pad: l.pad,
    azimuth: r.azimuth,
    at: r.at,
    afloat: !!l.port.afloat,
    soot: flown > 1 ? clamp(0.25 + (flown - 2) * 0.06, 0, 0.85) : 0, // nobody washes them
    name: r.name,
  });
  ascent.parts = r.parts;
  r.film = filmOf(flight, ascent.sunFrom(r.at));
}

/** Whether it is on its way right now, or about to leave. */
const rightNow = (l, end) => l.exact && ![FAILED, HELD].includes(l.status) && Date.now() > l.at - 90e3 && Date.now() < l.at + end * 1000;

/**
 * Open one, by the name of its launch in the address, or the "next" one. After a slash, it may say in which light: "next/night". Called by
 * choose, which has closed whatever was there.
 */
export async function showRide(what) {
  const { pick } = state,
    [slug, asked] = what.split('/'),
    late = !files.list || !known.about;
  if (late) {
    state.ride = { slug, waiting: true, speeds: SPEEDS };
    fly(startOf('overhead'), 2);
    askAgain();
    await liftoffsHere;
    if (state.pick !== pick) return;
  }
  const l = slug === 'next' ? nextOne() : launchAt(slug);
  if (!canRide(l)) return choose({ liftoff: l ? l.slug : 'all' });
  const { tellMoments, partsOf, firesOf } = known.about.ascent,
    { deckOf } = known.about.liftoffs,
    { many, ship } = loadOf(l.name, l.ship),
    { key } = l.family,
    shape = shapeOf(key, l.rocket, ship),
    flight = flightOf(shape, { record: l.rocket, plan: l.plan, many }),
    [stage] = l.stages ?? [],
    told = { key, flight, l, landing: stage?.lands ? deckOf(stage.on) : null },
    { azimuth, how } = directionOf(l),
    r = {
      slug: l.slug,
      launch: l,
      name: l.family.one ? l.family.name : l.rocket.name,
      flight,
      azimuth,
      how,
      moments: tellMoments(momentsOf(flight), told),
      parts: partsOf(flight, told),
      fires: firesOf(shape),
      light: ASKED.includes(asked) ? asked : l.timed ? 'real' : 'day',
      /** The moment that was last, by its place in the list. */
      k: -1,
      /** Whether the visitor holds the camera. */
      free: false,
      /** The part whose text is open. */
      part: null,
      /** Set while we watch it as it happens: for how many seconds we have been here. */
      live: rightNow(l, flight.end) ? 0 : null,
      speeds: SPEEDS,
    };
  state.ride = r;
  nameIt(r);
  fly(startOf('overhead'), 0); // away from whatever rocket we were at before
  dress(r);
  if (scene.calm) {
    setTime(r.at + 7000, 0, null, 'ride');
    hold(r, 7, 0);
  } else {
    if (r.live === null) play(r.film.from);
    else goLive();
    hold(r, now(r), 0);
    scene.exposure = 0; // it begins like a film, out of the dark
  }
  follow(r);
  showSpeeds();
  if (!late) return; // choose does the rest
  changed(true);
  updateAddress();
}
/** Now that we know which one it is, say so in the address, together with the light if someone asked for one. */
function nameIt(r) {
  const usual = r.launch.timed ? 'real' : 'day';
  state.pick = { ride: r.light === usual ? r.slug : `${r.slug}/${r.light}` };
}
/** Something else is being opened: `kind` says what. */
export function leaveRide(kind) {
  const r = state.ride;
  if (!r || kind === 'ride') return;
  state.ride = null;
  goLive();
  if (r.waiting) return;
  scene.ascent.leave();
  fly(startOf('overhead'), 2.6); // for those pages that leave the camera where it is
}

// --- Playing ---------------------------------------------------------------------------------------------------------------

/** Run the film from a moment on. */
function play(t) {
  const r = state.ride,
    { film, at } = r;
  r.live = null;
  mark(r, null);
  setTime(at + t * 1000, film.rate(t), at + film.to * 1000, 'ride', ms => film.rate((ms - at) / 1000));
}
function stop() {
  state.ride.live = null;
  setTime(time.ms, 0, null, 'ride');
}
/** Jump to a moment. The picture comes up out of the dark, as after a cut. */
function cut(t) {
  const r = state.ride;
  if (scene.calm) setTime(r.at + (t + 1) * 1000, 0, null, 'ride');
  else {
    play(t);
    scene.exposure = 0;
  }
  mark(r, null);
  Object.assign(r, { free: false, from: null, view: null });
}
/** The button on the strip, the one on the card, and the space bar. */
export function pressRide() {
  const r = state.ride;
  if (!r || r.waiting) return;
  if (playing()) stop();
  else if (now(r) >= r.film.to - 1) cut(r.film.from);
  else play(Math.max(now(r), r.film.from));
  changed();
}
/** A hand on the strip, which counts the seconds of the film. */
export function turnRide(at) {
  const r = state.ride;
  if (r.waiting) return;
  r.live = null;
  mark(r, null);
  setTime(r.at + r.film.when(at / 1000) * 1000, 0, null, 'ride');
  changed();
}
export const rideEnd = () => (state.ride && !state.ride.waiting ? state.ride.at + state.ride.film.to * 1000 : null);
/** What the clock says: how long before or after it leaves. */
export function rideClock() {
  const r = state.ride;
  if (!r || r.waiting) return null;
  const t = now(r),
    s = Math.floor(Math.abs(t) + (t < 0 ? 0.999 : 0));
  return { at: r.film.seen(t) * 1000, text: `Liftoff ${t < 0 ? '−' : '+'} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
}
onChange(() => {
  const r = state.ride;
  if (!r) return;
  const button = $('.play');
  r.runs = playing();
  button.hidden = !!r.waiting;
  button.textContent = r.runs ? 'Stop' : 'Play';
});

// --- What the visitor does ---------------------------------------------------------------------------------------------------

/** Pick out one of its parts, or none. */
function mark(r, part) {
  r.part = part;
  scene.chosen = { ...scene.chosen, stagepart: part };
}
export const ON_RIDE = {
  /** At the pace of the film, or a steady one. At its end, start over. */
  speed(rate) {
    const r = state.ride,
      over = now(r) >= r.film.to - 1;
    if (over) cut(r.film.from);
    if (rate === 'film') over || play(Math.max(now(r), r.film.from));
    else {
      mark(r, null);
      setRate(+rate);
    }
    changed();
  },
  /** Go to a moment, a little before it. */
  to(key) {
    const r = state.ride,
      m = r.moments.find(m => m.key === key);
    if (!m) return;
    cut(scene.calm ? m.t : Math.max(r.film.from, r.film.when(r.film.seen(m.t) - 1.4)));
    changed();
  },
  /** Let the film hold the camera again. */
  follow() {
    const { camera, ascent } = scene,
      { lon, lat, dist } = camera.view;
    Object.assign(state.ride, { free: false, view: null, from: { lon, lat, dist, aim: ascent.aim, gone: 0 } });
    changed();
  },
  /** By day, at dusk or by night. */
  light(which) {
    const r = state.ride,
      t = now(r),
      { rate, pace } = time;
    r.light = which;
    nameIt(r);
    dress(r);
    if (rate && pace) play(t);
    else setTime(r.at + t * 1000, rate, null, 'ride');
    r.live = null;
    follow(r);
    changed();
    updateAddress();
  },
};
/** One of its parts was pressed. The film stops there, so that there is time to read. */
export function openPart(key) {
  const r = state.ride;
  if (!r?.parts?.[key]) return;
  if (playing()) stop();
  mark(r, r.part === key ? null : key);
  changed(!!r.part);
}
/** Close the text about a part. False if there was none. */
export function closePart() {
  const r = state.ride;
  if (!r?.part) return false;
  mark(r, null);
  changed(true);
  return true;
}

// --- The camera ----------------------------------------------------------------------------------------------------------------

/** How wide and how high the part of the picture is that the card leaves open, counted in heights of the picture. */
function roomLeft() {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    { right, bottom } = scene.cover,
    header = narrow() ? 192 / h : 0; // twice, because we look at the middle between it and the card
  return { wide: (w * (1 - right)) / h, high: 1 - bottom - header * Math.min(1, bottom * 5) };
}
/** Where the film has its camera at a moment. */
function shotAt(r, t) {
  const { film, flight } = r,
    { ascent } = scene,
    shot = film.shot(t),
    before = t < flight.end / 2,
    far = r.live !== null && before ? 1 - smooth(0, DIVE, r.live) : shot.far,
    wide = narrow() ? 1.7 : 1,
    near = awayFor(flight, t, shot, roomLeft()),
    dist = Math.exp(lerp(Math.log(near), Math.log((before ? OUT.before : OUT.after) * wide), far));
  ascent.aim = shot.aim * (1 - far);
  return { dist, lon: shot.lon, lat: Math.max(ascent.lowest(time.ms, dist) + 0.7, lerp(shot.lat, OUT.lat[before ? 0 : 1], smooth(0.25, 1, far))), aim: ascent.aim };
}
/** Put the camera where the film wants it, or on the way back to there. */
function hold(r, t, dt) {
  const { camera, ascent } = scene,
    { from } = r;
  let shot = shotAt(r, t);
  if (from) {
    from.gone += dt / BACK;
    const u = smooth(0, 1, from.gone);
    ascent.aim = lerp(from.aim, shot.aim, u);
    shot = { lon: from.lon + ((((shot.lon - from.lon + 540) % 360) + 360) % 360 - 180) * u, lat: lerp(from.lat, shot.lat, u), dist: Math.exp(lerp(Math.log(from.dist), Math.log(shot.dist), u)) };
    if (u >= 1) r.from = null;
  }
  const { lon, lat, dist } = shot,
    focus = rise(r.slug);
  camera.go({ mode: 'world', focus, up: focus, dist, lon, lat, fov: 42, k: 1, aside: 1, roll: 0, turn: 0, tilt: 0 }, { seconds: 0, ms: time.ms });
  r.view = camera.view;
}
/** What has changed since the last picture: which moment is the last one, whether the film has come to its end, and whether names should stand next to its parts. */
function follow(r) {
  const k = r.moments.findLastIndex(m => m.t <= now(r)),
    news = k !== r.k || playing() !== r.runs;
  r.k = k;
  scene.ascent.naming = !playing();
  return news;
}
let spoken = 0;
/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followRide(dt) {
  const r = state.ride;
  if (!r || r.waiting) return false;
  const { camera, ascent } = scene,
    t = now(r);
  if (r.live !== null) {
    r.live += dt;
    if (t > r.film.to) turnRide(r.film.takes * 1000); // it is up there, and will be for a while
  }
  if (follow(r)) changed();
  if (camera.flying) return false;
  if (!r.free && r.view && camera.view !== r.view) {
    // Someone has taken hold of it.
    Object.assign(r, { free: true, from: null });
    changed();
  }
  if (!r.free) hold(r, t, dt);
  else {
    // Stay above the ground, also when time runs backward.
    const low = ascent.lowest(time.ms, camera.view.dist) + 0.5;
    if (camera.view.lat < low) camera.go({ lat: low, turn: camera.view.turn, tilt: camera.view.tilt }, { seconds: 0, ms: time.ms });
  }
  spoken += dt;
  if (spoken < 0.2) return false;
  spoken = 0;
  return true;
}
