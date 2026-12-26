// The page that switches off the Sun. Over the visitor's own city it waits at noon with the Sun shining until somebody presses the button. From outside one sees the last light get away from it, first
// past the planets and then past the stars, and in a third film the pull of the Sun goes with its light. A film goes by seconds of its own, and the clock follows it: that way no computer is too slow
// for the moment itself. The sums are in ../sunless.js, and scene/sunless.js draws it.
import { aspect, changed, inClip, narrow, onChange, scene, state, $ } from './state.js';
import { clock, setTime, showSpeeds, time } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { called } from './born.js';
import { landmarksOf } from '../born.js';
import { UPS, anglesOf, around } from '../camera.js';
import { AU, C, earth, lookToward, planet } from '../astro.js';
import { LY } from '../stars.js';
import { standsAt } from '../suns.js';
import { DAY, HOUR, MIN, PATHS, YEAR, filmOf, momentsFor, placeAfter, readSunless, stageAt, stagesGone, stagesHere, stagesOutside, sunlessWhat, turnedRound } from '../sunless.js';
import { DEG, RAD, clamp, cross, dot, len, lerp, mix, mul, slerp, smooth, spin, sub, unit } from '../math.js';

/** Seconds from one moment on the strip to another. */
const GLIDES = 1.6,
  /** How much of the sky the film shows while the disc goes dark, in degrees from the top of the picture to its foot. Otherwise the Sun is that small in it that nobody could tell. */
  CLOSE = 5.5,
  FOV = 42,
  /** From how high above the paths of the planets one watches them leave, in degrees. */
  ABOVE = 54,
  /** How far out the film from outside goes, in light-years. */
  WHOLE = 100;

// --- Where one stands ----------------------------------------------------------------------------------------------------------------------------
/** From one direction to another, in degrees, the short way around. */
export const apart = (to, from) => ((((to - from) % 360) + 540) % 360) - 180;
/** Where a planet stands over the city, so long after the light has ended: { az, el }, in degrees. */
export function planetAt({ place, off, dark }, key, s = 0) {
  const ms = off + (dark + s) * 1000;
  return lookToward(place, unit(sub(planet(key, ms), earth(ms))), ms);
}
/** How far the picture turns from the Sun toward Venus, or else Jupiter, so that both are on it: that one shines on when all else is dark. A phone is too narrow for that. */
function towardNext(w, az, fov) {
  const next = ['venus', 'jupiter'].map(key => planetAt(w, key)).find(at => at.el > 8 && Math.abs(apart(at.az, az)) < fov);
  return next ? clamp(apart(next.az, az) / 2, -0.3 * fov, 0.3 * fov) : 0;
}
/** Over the city: the Sun above the land, from up close around the moment itself, and in the end the side on which it would have come up. */
function overCity(w, u) {
  const { place, off, dark, morning, film } = w,
    small = narrow(),
    used = off + (dark + 45 * MIN) * 1000, // so long the picture goes with it
    { az, el } = standsAt(place, Math.min(off + film.at(u) * 1000, used)),
    wide = clamp(el / 0.54, 58, 90) * (small ? 1.1 : 1),
    alt = small ? clamp(0.2 * wide, el - 0.24 * wide, el - 0.16 * wide) : Math.max(0.26 * wide, el - 0.3 * wide), // on a phone it has to stand above the words
    beside = small ? 0 : 0.2 * smooth(20, 10, el) - towardNext(w, standsAt(place, off + dark * 1000).az, wide) / wide, // a low one stands to the right of the big sentence
    [right, up] = small ? [0, 0.19] : [0.12, 0.17], // and so it does from up close, and above it
    close = smooth(4.5, 8.6, u) * (1 - smooth(22, 28.5, u)),
    fov = wide * (CLOSE / wide) ** close,
    view = { mode: 'ground', place: null, az: az - lerp(beside, right / Math.cos(el * RAD), close) * fov, alt: el - lerp((el - alt) / wide, up, close) * fov, fov },
    on = smooth(film.long - 19, film.long - 6, u);
  if (!on || w.evening === null) return { ...view, az: (view.az + 360) % 360 };
  const field = small ? 72 : 64,
    to = standsAt(place, off + morning * 1000).az - (small ? 0 : 0.2 * field);
  return { ...view, az: (view.az + apart(to, view.az) * on + 360) % 360, alt: lerp(view.alt, (small ? 0.03 : 0.25) * field, on), fov: lerp(view.fov, field, on) }; // on a phone the words stand on the land
}
/** A way to look at the Sun from outside: { dir, up }, from where, and what is up on the picture. */
function lookOf(axis, lon, lat, roll) {
  const dir = around(axis, lon, lat),
    ahead = mul(dir, -1),
    right = spin(unit(cross(ahead, axis)), ahead, roll * RAD);
  return { dir, up: cross(right, ahead) };
}
/** And back to what the camera goes by. */
function angled({ dir, up }) {
  const ahead = mul(dir, -1),
    level = unit(cross(ahead, UPS.sun)),
    right = unit(cross(ahead, up));
  return { ...anglesOf(UPS.sun, dir), roll: Math.atan2(dot(cross(level, right), ahead), dot(level, right)) * DEG };
}
/**
 * Without its pull they fly off to all sides, and to which ones depends on the day. Gives the side to watch from, in degrees, and how far away one has to be at the end of the film, in km, so that all of
 * them are on the picture beside the words.
 */
function sideOf(w) {
  const { off, film } = w,
    small = narrow(),
    clip = inClip(),
    shape = `${clip} ${aspect().toFixed(2)}`;
  if (w.side?.shape === shape) return w.side;
  const half = (clip ? 0.5 : small ? 0.45 : 0.36) * aspect() - 0.05,
    // How much room there is around the middle, as parts of the height of the picture. On a wide one, the words stand at the lower left.
    room = small ? { left: half, right: half, up: 0.2, down: clip ? 0.23 : 0.16, words: clip ? 0.23 : 0.16 } : { left: half, right: half, up: 0.3, down: 0.22, words: 0.06 },
    all = Object.keys(PATHS).map(key => placeAfter(key, off, film.at(film.long)));
  let best = { far: Infinity };
  for (let lon = 0; lon < 360; lon += 4) {
    const dir = around(UPS.sun, lon, ABOVE),
      right = unit(cross(UPS.sun, dir)),
      up = cross(dir, right),
      need = p => {
        const [x, y] = [dot(p, right), dot(p, up)];
        return dot(p, dir) + Math.max(x / room.right, -x / room.left, y / room.up, -y / (x < 0 ? room.words : room.down)) / (2 * Math.tan((FOV / 2) * RAD));
      },
      far = Math.max(...all.map(need));
    if (far < best.far) best = { lon, far, shape };
  }
  return (w.side = best);
}
/** How far away one watches the last light from, in km, once it has come so far. */
const farFrom = reach => (narrow() ? 6.4 : 4) * (reach + 1.15 * AU);
/** Which side to watch it from, in degrees: one from which no planet stands behind the big sentence when it goes dark. That is at the lower left, and on a phone below the picture. */
function openSide(w) {
  const { off } = w,
    lit = anglesOf(UPS.sun, unit(earth(off))).lon + 62; // from here, the day side of the Earth is in view
  if (narrow()) return lit;
  if (w.open !== undefined) return w.open;
  const there = Object.keys(PATHS).map(key => placeAfter(key, off, 0));
  let least = Infinity;
  for (let turn = -180; turn < 180; turn += 4) {
    const { dir, up } = lookOf(UPS.sun, lit + turn, 34, -13),
      right = cross(up, dir);
    let cost = Math.abs(turn) * 4e-4; // no farther around than it takes
    for (const p of there) {
      const [x, y] = [right, up].map(axis => dot(p, axis) / (farFrom(len(p)) - dot(p, dir)) / (2 * Math.tan((FOV / 2) * RAD))); // from the middle, as parts of the height of the picture
      if (x < 0.14) cost += Math.max(0, -0.03 - y); // with room for its name
    }
    if (cost < least) [least, w.open] = [cost, lit + turn];
  }
  return w.open;
}
/** From outside: as far away as it takes to see how far the last light has come, or how far the planets. Among the planets their paths lie level, and among the stars the Milky Way does. */
function fromOutside(w, u) {
  const { way, off, film } = w,
    small = narrow(),
    t = film.at(u),
    all = { mode: 'world', focus: 'sun', up: 'sun', fov: FOV, k: 1, aside: 1 };
  if (way === 'gone') {
    const { lon, far } = sideOf(w),
      size = s => 0.9 * AU + len(placeAfter('mercury', off, s)); // it is the fastest
    return { ...all, lon, lat: ABOVE, roll: 0, dist: size(t) * lerp(small ? 4.7 : 3.1, far / size(film.at(film.long)), smooth(6, 30, u)) };
  }
  const near = lookOf(UPS.sun, openSide(w), 34, small ? -8 : -13),
    far = lookOf(UPS.galaxy, 200, 21, small ? 0 : -8),
    on = smooth(21, 29, u); // there is nothing on the way from the planets to the stars
  return { ...all, ...angled({ dir: slerp(near.dir, far.dir, on), up: mix(near.up, far.up, on) }), dist: farFrom(C * t) };
}
const viewOf = (w, u = w.u) => (w.way === 'here' ? overCity(w, u) : fromOutside(w, u));

// --- What is shown -------------------------------------------------------------------------------------------------------------------------------
/** All that a film goes by. */
function begin(way, place, off) {
  const moments = way === 'here' ? momentsFor(place, Date.now()) : { off },
    round = way === 'gone' ? turnedRound(moments.off) : 0;
  return { ...moments, round, film: filmOf(way, { ...moments, round }) };
}
const stagesOf = w => (w.way === 'here' ? stagesHere(w) : w.way === 'gone' ? stagesGone(w.off) : stagesOutside(w.off, voyagerAt(w.off)));
/** When the last light gets to Voyager 1, in seconds, once it is known where that is. */
function voyagerAt(off) {
  const at = scene.signals.fleet && scene.where('voyager1', off + DAY * 1000, 1);
  return at ? len(at) / C : undefined;
}
export function showSunless(what) {
  const { way, at } = readSunless(what) ?? readSunless(''),
    { place } = state,
    was = state.sunless;
  if (!known.about?.sunless) learn().then(() => known.about?.sunless && state.sunless && changed());
  if (was?.stays && was.what === what) return void ((was.stays = false), show(was), scene.touch()); // back from something up there: all is as it was
  if (was && was.way === way && was.place === place) {
    Object.assign(was, { what, stays: false });
    if (at !== null) glideTo(was, at);
    else if (way === 'here') switchOn(was);
    else if (!scene.calm) startOver(was);
    return;
  }
  const w = (state.sunless = { what, way, place, ...begin(way, place, was?.off ?? Date.now()), u: 0, t: 0, runs: at === null && way !== 'here' && !scene.calm, over: false, filmed: false, glide: null, followed: true, last: null, ready: false, stays: false, stage: null });
  w.stages = stagesOf(w);
  if (at !== null) w.u = w.film.when(at);
  w.over = w.u >= w.film.long - 0.01;
  setTime(w.off, 0, null, 'sunless');
  show(w);
  flyTo(w, was ? 2.6 : 3.2);
  scene.touch();
}
/** Tell the picture and the clock how late it is. */
function show(w) {
  const { way, off, dark } = w;
  w.t = w.film.at(w.u);
  w.stage = stageAt(w.stages, w.t);
  time.ms = off + w.t * 1000;
  scene.sunless.show = { way, off, dark };
  if (way === 'outside') scene.among.light = { reach: w.t / YEAR, whole: WHOLE, rings: RINGS, marks: (w.marks ??= marksOf()) ?? [] };
}
const RINGS = [1, 2, 5, 10, 20, 40, 60, 80, 100].map(n => [n, n === 1 ? 'After 1 year' : `After ${n} years`]);
/** The stars that the last light comes to, or null as long as nobody knows here how far they are. */
function marksOf() {
  const { stars, names } = scene.sky;
  if (!known.moves || !names) return null;
  const own = new Set(names.filter(([, name]) => !/\d/.test(name)).map(([i]) => i)); // and not "268 G. Cet"
  return landmarksOf(stars, i => own.has(i), WHOLE, narrow() ? 9 : 14, WHOLE * 0.045).map(i => ({ i, ly: stars[i].ly, text: `${called(i)}, after ${Math.round(stars[i].ly)} years` }));
}
function flyTo(w, seconds) {
  fly(viewOf(w), seconds);
  Object.assign(w, { followed: true, last: scene.camera.view });
}
/** Be at that second of the film. The picture goes with it. Whoever has turned it goes on looking where they look, and only how close that is goes on with the film. */
function goTo(w, u) {
  const { camera } = scene,
    before = viewOf(w);
  w.u = clamp(u, 0, w.film.long);
  show(w);
  scene.touch();
  const { view } = camera,
    now = viewOf(w);
  if (inClip()) return fly(now, 0); // a clip has its own shape
  if (camera.flying || view.mode !== now.mode) return;
  if (w.way !== 'here') {
    const { lon, lat, roll, dist } = Object.fromEntries(['lon', 'lat', 'roll', 'dist'].map(key => [key, key === 'dist' ? now[key] / before[key] : apart(now[key], before[key])]));
    if (Math.abs(roll) < 1e-6) return camera.circle(lon, view.dist * dist, lat);
    return camera.go({ lon: view.lon + lon, lat: clamp(view.lat + lat, -88, 88), roll: view.roll + roll, dist: view.dist * dist }, { seconds: 0, ms: time.ms });
  }
  const { last } = w;
  if (last && Math.hypot(apart(view.az, last.az), view.alt - last.alt, view.fov - last.fov) > 0.015 * view.fov) w.followed = false;
  if (w.followed) {
    fly(now, 0);
    w.last = camera.view;
  } else if (now.fov !== before.fov) camera.go({ fov: clamp((view.fov * now.fov) / before.fov, 2, 100) }, { seconds: 0, ms: time.ms });
}

// --- As time goes by -----------------------------------------------------------------------------------------------------------------------------
function glideTo(w, t) {
  const to = w.film.when(t);
  Object.assign(w, { runs: false, over: to >= w.film.long - 0.01, filmed: false, glide: scene.calm ? null : { from: w.u, to, x: 0 } });
  if (!w.glide) goTo(w, to);
}
function startOver(w) {
  goTo(w, 0);
  Object.assign(w, { runs: true, over: false, filmed: false, glide: null });
}
/** Back to noon, with the Sun shining. */
function switchOn(w) {
  Object.assign(w, { u: 0, runs: false, over: false, filmed: false, glide: null });
  show(w);
  flyTo(w, 1.6);
  scene.touch();
}
/** The button. The film begins at the Sun, wherever somebody has looked in the meantime. */
function switchOff(w) {
  const { view } = scene.camera,
    { az, alt, fov } = viewOf(w, 0);
  if (scene.calm) return glideTo(w, w.stages[1][2]);
  Object.assign(w, { u: 0, runs: true, over: false, filmed: false, glide: null });
  show(w);
  if (Math.hypot(apart(view.az, az), view.alt - alt, view.fov - fov) > 1) flyTo(w, 1.2);
}
/** Whether it is noon and nobody has pressed the button yet. */
export const waits = w => w.way === 'here' && w.u === 0 && !w.runs;

let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followSunless(dt) {
  const w = state.sunless;
  if (!w || w.stays) return false;
  if (w.way === 'outside' && !w.marks) show(w); // the stars get their places a moment later than the page
  if (!scene.camera.flying) {
    w.ready = true;
    const { stage } = w;
    if (w.glide) {
      const g = w.glide;
      g.x = Math.min(1, g.x + dt / GLIDES);
      goTo(w, lerp(g.from, g.to, smooth(0, 1, g.x)));
      if (g.x === 1) {
        w.glide = null;
        changed();
        updateQuietly();
      }
    } else if (w.runs) {
      goTo(w, w.u + dt);
      if (w.u >= w.film.long) {
        Object.assign(w, { runs: false, over: true, filmed: true });
        changed();
        updateQuietly();
      }
    }
    if (w.stage !== stage) changed(); // the card marks where we are
  }
  const says = [w.way, w.stage, w.over, waits(w), Math.round(w.t / (w.t < HOUR ? 10 : w.t < DAY ? MIN : HOUR)), !!known.about?.sunless, inClip()].join();
  return says !== told && ((told = says), true);
}
/** "8 min", "4.1 h", "3 days", "25 years" */
export function shortly(s) {
  if (s < 100) return `${Math.floor(s)} s`;
  if (s < 100 * MIN) return `${Math.round(s / MIN)} min`;
  if (s < DAY) return `${s < 10 * HOUR ? Number((s / HOUR).toFixed(1)) : Math.round(s / HOUR)} h`;
  if (s < 1.95 * YEAR) return `${Math.round(s / DAY)} ${Math.round(s / DAY) === 1 ? 'day' : 'days'}`;
  return `${s < 9.95 * YEAR ? Number((s / YEAR).toFixed(1)) : Math.round(s / YEAR)} years`;
}
/** The strip goes by the seconds of the film, and the clock tells how long there is still light, or how long it has been dark. */
export function sunlessClock() {
  const w = state.sunless;
  if (!w || w.stays) return null;
  const { way, u, t, dark } = w,
    left = Math.max(0, Math.ceil(dark - t)),
    at = clock.time(time.ms),
    text = way !== 'here' ? `After ${shortly(t)}` : waits(w) || t === 0 ? at : t < dark ? `Dark in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : t < dark + 1 ? 'Dark now' : t - dark < 2 * HOUR ? `Dark for ${shortly(t - dark)}` : at;
  return { at: u, text };
}
/** The strip has been dragged. */
export function turnSunless(u) {
  const w = state.sunless;
  Object.assign(w, { glide: null, over: u >= w.film.long, filmed: false });
  if (w.over) w.runs = false;
  if (scene.camera.flying) fly(viewOf(w), 0); // no need to wait until we are there
  goTo(w, u);
  changed();
}
/** Play, or stop. */
export function pressSunless() {
  const w = state.sunless;
  if (w.over || w.u >= w.film.long) startOver(w);
  else if (waits(w)) switchOff(w);
  else Object.assign(w, { runs: !w.runs, glide: null });
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.sunless;
  if (!w || state.pick?.sunless === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveSunless(kind) {
  const w = state.sunless;
  if (!w || kind === 'sunless') return;
  if (kind === 'spot' && state.view === 'ground') {
    Object.assign(w, { runs: false, glide: null, stays: true }); // to read about something up there
    return;
  }
  state.sunless = scene.sunless.show = scene.among.light = null;
  told = '';
  showSpeeds();
  scene.touch();
}
/** From a star that was up there. */
export function backToSunless() {
  state.sunless.stays = true;
  choose({ sunless: state.sunless.what });
}
/** The visitor has moved to another city. */
export const moveSunless = () => choose({ sunless: sunlessWhat({ way: state.sunless.way }) });
/** How near one may come from outside, and how far away. */
export function reachOfSunless() {
  const w = state.sunless;
  if (w.way === 'here') return { fov: [3, narrow() ? 100 : 92] };
  const { dist } = viewOf(w);
  return { fov: [FOV, FOV], dist: [dist / 40, Math.min(dist * 30, 3000 * LY)], haste: 1.3 };
}
/** What goes into the address: which way to watch, and when the film has been stopped, how long after. After the film it stays the one of the film. */
export function sunlessHere(what = '') {
  const w = state.sunless;
  if (!w) return what;
  const t = w.glide ? w.film.at(w.glide.to) : w.t;
  return sunlessWhat({ way: w.way, at: w.runs || w.filmed || w.u === 0 ? null : t });
}
export const ON_SUNLESS = {
  off: () => (switchOff(state.sunless), changed(), updateQuietly()),
  on: () => (switchOn(state.sunless), changed(), updateQuietly()),
  again: () => (startOver(state.sunless), changed(), updateQuietly()),
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.sunless,
      next = w.stages.find(([, from]) => from > w.t + 1e-6);
    if (next && !w.over) glideTo(w, next[2]);
    else goTo(w, 0);
    w.over = !next;
    changed();
    updateQuietly();
  },
};
