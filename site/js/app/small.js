// Small worlds in their real shapes: all of them side by side, one by itself as it turns in the light of the Sun, low over its ground, or
// standing on the city of whoever is looking.
import { state, scene, changed, narrow } from './state.js';
import { time, setTime, goLive, showSpeeds, HOUR, MIN } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { plain } from './rockfiles.js';
import { local } from '../feeds.js';
import { fold } from '../place.js';
import { BODIES, earth, planet } from '../astro.js';
import { goodLight } from '../daylight.js';
import { brightWay } from '../hills.js';
import { MOONS } from '../moons.js';
import { ROW, guest, small as named } from '../scene/small.js';
import { dayOf, longest, placeOf, readSmall, turnOf } from '../small.js';
import { DEG, RAD, add, apply, clamp, cross, dot, len, lerp, mul, sub, transpose, unit } from '../math.js';
import { sizeIn } from '../words.js';

/** What there is: all of them by name, from small to large, once the list is here. */
export const files = { all: null, trouble: false };

/** How many seconds it takes for one to turn once, for a moon to go around its planet, to fly around one low over the ground, and to ride along the row. */
const TURN = 50,
  ROUND = 75,
  LOW = 110,
  RIDE = 60;
/** What is shorter than this would be lost on a city, in km: the sharpest maps of the ground have a dot for every 500 m. */
const STANDS = 4;

const wide = (much = 1.75) => (narrow() ? much : 1),
  apart = (a, b) => ((((a - b + 180) % 360) + 360) % 360) - 180,
  /** Does it always show the same side to what it goes around? */
  isHeld = w => !!w.turn.held || !!MOONS[w.key],
  /** What that is: how large it is, and where. */
  centerOf = (w, ms) => (w.of ? { r: BODIES[w.of].r, at: planet(w.of, ms) } : { r: files.all.get(w.beside).r, at: placeOf(files.all, files.all.get(w.beside), ms) });
export const canStand = w => longest(w) >= STANDS;
/** What to ask for to get to one of the places on a world, by its number in the list: "ceres/occator". */
export const pageOf = (w, i) => `${w.key}/${plain(fold(w.names[i][0]))}`;

// --- The list ------------------------------------------------------------------------------------------------------------

export function useSmall(data) {
  Object.assign(files, { all: readSmall(data), trouble: false });
  scene.small.use(files.all);
  scene.small.titleOf = w => `${w.name}, ${sizeIn(w.long)}`;
  if (state.small?.waiting) showSmall(state.small.what);
}
let asking = null;
/** Fetch it, if it isn’t here yet. */
export const smallHere = () =>
  files.all
    ? Promise.resolve()
    : (asking ??= local.small().then(
        d => (useSmall(d), changed()),
        e => {
          asking = null;
          files.trouble = true;
          changed();
          throw e;
        },
      ));

// --- Going there -----------------------------------------------------------------------------------------------------------

/** Open the row, a world, one of the places on it, or a world as it would stand on the visitor's city: "all", "eros", "eros/psyche" or "eros/here". Called by choose. */
export function showSmall(what) {
  const { small: layer } = scene,
    was = state.small;
  if (!files.all) {
    state.small = { what, waiting: true, speeds: [] };
    smallHere().catch(e => console.warn('afar: small worlds:', e.message));
    return showSpeeds();
  }
  const [key, more] = what.split('/'),
    world = files.all.get(key) ?? null;
  if (!world && key !== 'all') return choose({ small: 'all' });
  if (was?.view === 'here') scene.showDays(null);
  Object.assign(layer, { loose: null, chosen: null, site: null });
  const c = (state.small = { what, key, world, view: null, place: null, riding: false, free: false, speeds: [], light: was?.key === key ? was.light : null });
  if (!world) showRow(c, was);
  else {
    const place = more ? (world.names ?? []).findIndex((_, i) => pageOf(world, i) === what) : -1;
    layer.fetch(key).then(model => (changed(), model.whole)).then(changed, changed); // if that fails, the card says why
    if (more === 'here' && canStand(world)) standIt(c);
    else if (place >= 0) visit(c, place);
    else lookAt(c, was);
  }
  showSpeeds();
}
/** `kind` is what comes next. */
export function leaveSmall(kind) {
  const c = state.small;
  if (!c || kind === 'small') return;
  state.small = null;
  if (c.view === 'here') scene.showDays(null);
  Object.assign(scene.small, { loose: null, chosen: null, site: null });
  goLive();
}

/** In front of the row, with one of them in the middle, and the smaller ones lined up behind it. On the ride along it, we are closer to them. */
const inRow = (key, close) => ({ mode: 'world', focus: ROW, up: ROW, dist: scene.small.before(key), lon: close ? 27 : 38, lat: close ? 5 : 7, fov: close ? 46 : 64, k: 1, aside: 1, roll: 0, turn: 0, tilt: 0 });
function showRow(c, was) {
  c.view = 'row';
  scene.small.fetchRow().then(model => (changed(), model.whole)).then(changed, changed);
  if (time.borrowed) goLive();
  fly(inRow(was?.world?.key ?? 'eros'), was?.world ? 3.4 : 5);
}
/** From the smallest to the largest. */
function ride() {
  const c = state.small;
  if (c?.view !== 'row') return;
  c.riding = !c.riding;
  if (c.riding) {
    c.gone = 0;
    if (scene.calm) {
      c.riding = false;
      fly(inRow([...files.all.keys()].at(-1), true));
    } else fly(inRow([...files.all.keys()][0], true), 3.4);
  }
  changed();
}

/** Look at one as it turns. */
function lookAt(c, was) {
  const w = c.world,
    { small: layer } = scene,
    near = w.row.radius * 3.1 * wide(),
    here = was?.key === c.key && was.view !== 'here',
    rate = +(dayOf(w) / 1000 / (isHeld(w) ? ROUND : TURN)).toPrecision(3);
  Object.assign(c, { view: 'near', free: false });
  layer.loose = null;
  c.speeds = [
    [1, 'Real time'],
    [rate, isHeld(w) ? `One round in ${ROUND} seconds` : `One turn in ${TURN} seconds`],
  ];
  const { ms, ...from } = isHeld(w) ? farSide(w) : sunnySide(w);
  if (!scene.calm) setTime(ms, rate, null, 'small');
  else if (ms > Date.now() + MIN) setTime(ms, 1, null, 'small');
  else goLive();
  fly({ mode: 'world', focus: named(w.key), up: named(w.key), dist: near, ...from, fov: 42, k: 1, aside: 1, roll: 0, turn: 0, tilt: 0 }, here ? 2.6 : 5);
}
/** For those that turn by themselves: the Sun shines from the left. It may lean any way, so go by where the Sun is, and not by its equator. */
function sunnySide(w) {
  let ms = Date.now();
  for (let i = 0; i < 200 && scene.small.lightAt(w.key, ms) < 0.99; i++) ms += HOUR; // some moons are in the shadow of their planet now
  scene.small.settle(w.key);
  const sun = scene.small.sunFrom(w.key, ms),
    side = cross([0, 0, 1], sun),
    across = len(side) > 0.05 ? unit(side) : [0, 1, 0],
    [x, y, z] = unit(add(add(mul(sun, Math.cos(50 * RAD)), mul(across, Math.sin(50 * RAD))), [0, 0, 0.12]));
  return { ms, lon: Math.atan2(y, x) * DEG, lat: Math.asin(z) * DEG };
}
/**
 * For moons that always show the same side to what they go around: look at the other one, with the planet, or the larger asteroid, behind it. Go to the next moment when the
 * Sun comes from the right, and stay as it moves over to the left.
 */
function farSide(w) {
  const { small: layer } = scene,
    now = Date.now(),
    { r, at } = centerOf(w, now),
    half = Math.asin(r / len(sub(placeOf(files.all, w, now), at))) * DEG, // how large it is in the sky there
    lon = 180 - (narrow() ? 6 : clamp(half + 4, 15, 24)),
    step = dayOf(w) / 240,
    off = ms => {
      const [x, y] = layer.sunFrom(w.key, ms);
      return apart(Math.atan2(y, x) * DEG, lon + (scene.calm ? 48 : 62));
    };
  let ms = now;
  for (let i = 0, before = off(now); i < 242; i++) {
    const next = off((ms += step));
    if (before > 0 && next <= 0 && before < 90) break;
    before = next;
  }
  return { ms, lon, lat: narrow() ? clamp(half + 4, 12, 24) : 11 };
}

/** Low over the ground. The world turns below us, so its hills come toward us, and the Sun stays where it is. */
function flyLow() {
  const c = state.small,
    w = c?.world;
  if (!w || c.view === 'here' || !scene.small.progressOf(w.key).ground) return; // not without knowing where the hills are
  if (c.view === 'low' || c.place !== null) return choose({ small: w.key });
  Object.assign(c, { view: 'low', free: false });
  scene.small.loose = w.key;
  const { ground } = scene.small.progressOf(w.key),
    { lat, lon } = brightWay(ground, scene.small.sunFrom(w.key, time.ms)),
    rate = +(dayOf(w) / 1000 / LOW).toPrecision(3),
    east = (isHeld(w) ? w.path.pace : w.turn.pace) > 0; // which way its ground moves. We face where it comes from
  c.speeds = [...c.speeds.slice(0, 1), [rate, `Around it in ${LOW} seconds`]];
  setTime(time.ms, scene.calm ? 1 : rate, null, 'small');
  fly({ mode: 'world', focus: named(w.key), up: named(w.key), dist: w.row.radius * 1.12, lat, lon, fov: 50, k: 1, aside: 1, roll: 0, turn: east ? -90 : 90, tilt: 0, skim: true }, 4.4);
  showSpeeds();
  changed();
}

/** Go down to one of the places on it that have a name, by its number in the list, at a time when the Sun shines on it. */
function visit(c, i) {
  const w = c.world,
    { small: layer } = scene,
    [, lon, lat, size] = w.names[i],
    height = ms => dot(layer.toward(w.key, lon, lat, ms), unit(mul(placeOf(files.all, w, ms), -1))),
    now = Date.now(),
    times = Array.from({ length: 97 }, (_, n) => now + (n / 96) * dayOf(w)),
    good = ms => (layer.lightAt(w.key, ms) > 0.99 ? -Math.abs(height(ms) - 0.5) : -9),
    best = times.reduce((a, b) => (good(b) > good(a) ? b : a));
  Object.assign(c, { view: 'near', place: i });
  layer.chosen = i;
  setTime(best, 1, null, 'small');
  const room = clamp(size * 3, w.r * 0.3, w.r * 2) * wide();
  fly({ mode: 'world', focus: named(w.key), up: named(w.key), dist: w.r + room, fov: 42, k: 1, aside: 1, roll: 0, turn: lat < -72 ? 180 : 0, tilt: -0.3 }, 3.6, layer.toward(w.key, lon, lat, best));
}

/** On the ground of the visitor's city, on a clear afternoon. */
function standIt(c) {
  const w = c.world,
    { ms, lon } = goodLight(state.place);
  Object.assign(c, { view: 'here', free: false });
  scene.small.site = state.place;
  scene.showDays({ now: scene.clearSky, next: null, share: 0 });
  setTime(ms, 1, null, 'small');
  fly({ mode: 'world', focus: guest(w.key), up: guest(w.key), dist: Math.max(w.row.radius * 4.7 * wide(2), 45), lon, lat: 19, fov: 42, k: 1, aside: 1, roll: 0, turn: 0, tilt: 0 }, 6);
}
// --- The heartbeat -----------------------------------------------------------------------------------------------------------

/** Once a frame. */
export function followSmall(dt, fingers) {
  const c = state.small;
  if (!c || c.waiting) return;
  const { camera, small: layer } = scene;
  if (fingers) {
    if (c.riding) changed();
    Object.assign(c, { free: true, riding: false });
  }
  if (c.light && (time.ms < c.light.from || time.ms > c.light.to)) changed(); // the strip goes on to the next few turns
  if (camera.flying) return;
  if (c.riding) {
    c.gone = Math.min(1, c.gone + dt / RIDE);
    camera.circle(0, layer.along(c.gone));
    if (c.gone === 1) {
      c.riding = false;
      changed();
    }
  } else if (c.view === 'low' && layer.floor) {
    // Over a hill we rise, and come down again behind it. Whoever zooms in or out keeps that.
    const { dist } = camera.view;
    if (c.set) c.above = clamp(((c.above ?? 1.13) * dist) / c.set, 1.06, 3);
    c.set = lerp(dist, layer.floor * (c.above ?? 1.13), 1 - Math.exp(-dt * 2.4));
    camera.circle(0, c.set);
  } else if (c.view === 'here' && !c.free && !scene.calm) camera.circle(dt * 0.6);
}
/** The space key: stop the clock, or let it go on. In front of the row, that is the ride. */
export function pressSmall() {
  const c = state.small;
  if (!c || c.waiting) return;
  if (c.view === 'row') return ride();
  if (time.rate) c.pace = time.rate;
  setTime(time.ms, time.rate ? 0 : (c.pace ?? 1), null, 'small');
  showSpeeds();
}
/** Back to the present. */
export function smallNow() {
  const c = state.small;
  if (c.view === 'here' || c.place !== null) return choose({ small: c.key });
  goLive();
  changed();
}
/** A hand on the strip. */
export const turnSmall = at => setTime(at, 0, null, 'small');
/** As far as playing goes: these turn for as long as anybody watches. */
export const smallEnd = () => (state.small && !state.small.waiting ? Infinity : null);

// --- For the cards and the strip --------------------------------------------------------------------------------------------------

/** How bright it looks from the Earth at a moment, compared to other moments. Nothing, if it is dark there, or behind its planet. */
function glowOf(w, ground, ms) {
  const p = placeOf(files.all, w, ms),
    home = earth(ms),
    back = transpose(turnOf(w, ms)),
    to = sub(p, home),
    lit = scene.small.lightAt(w.key, ms);
  if (w.of) {
    const c = sub(planet(w.of, ms), home),
      way = unit(to);
    if (len(to) > dot(c, way) && len(sub(c, mul(way, dot(c, way)))) < BODIES[w.of].r) return 0;
  }
  return lit && lit * ground.glow(apply(back, unit(mul(p, -1))), apply(back, unit(mul(to, -1))));
}
/**
 * How its light goes up and down as it turns, seen from the Earth: { from, to, at, least }. `at` gives 0 to 1 for a moment, and `least` is the lowest that it gets while it
 * can be seen. For three turns, or six if it tumbles. When the clock leaves that, it moves on. Null until its shape is here.
 */
export function lightNow() {
  const c = state.small,
    w = c?.world,
    ground = w && scene.small.progressOf(w.key).ground;
  if (!ground || c.view === 'here') return null;
  const { light } = c;
  if (light && time.ms >= light.from && time.ms <= light.to) return light;
  const long = dayOf(w) * (w.turn.wobble ? 6 : 3),
    many = 180,
    from = time.ms - long * (light && time.ms < light.from ? 0.9 : 0.04),
    all = Array.from({ length: many + 1 }, (_, i) => glowOf(w, ground, from + (long * i) / many)),
    most = Math.max(...all) || 1;
  c.light = {
    from,
    to: from + long,
    least: Math.min(...all.filter(v => v > 0)) / most,
    at(ms) {
      const x = clamp((ms - from) / long) * many,
        i = Math.min(many - 1, Math.floor(x));
      return lerp(all[i], all[i + 1], x - i) / most;
    },
  };
  return c.light;
}

/** For what there is to see: on a phone, the card would cover it. */
const look =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
/** What the buttons do, by the second part of their name. */
export const ON_SMALL = {
  open: what => choose({ small: what }),
  ride: look(ride),
  low: look(flyLow),
  /** One that nobody asked for. */
  lucky() {
    const keys = [...files.all.keys()];
    choose({ small: keys[Math.floor(Math.random() * keys.length)] });
  },
  /** All of its places in the list, or only the largest. */
  every() {
    state.small.every = !state.small.every;
    changed();
  },
  again() {
    files.trouble = false;
    const c = state.small;
    if (files.all) showSmall(c.what);
    else smallHere().catch(() => {});
    changed();
  },
};
