// Among the stars: out of the solar system, over to other suns, and through the ages.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, showSpeeds } from './time.js';
import { choose, fly, setView } from './navigate.js';
import { known } from './know.js';
import { starFacts, starName, byLetter } from './spots.js';
import { endReplay } from './replay.js';
import { updateAddress } from './share.js';
import { UPS, anglesOf, facing } from '../camera.js';
import { LY } from '../stars.js';
import { lookOf } from '../scene/among.js';
import { DEG, add, clamp, cross, dot, len, mul, smooth, unit } from '../math.js';
import { num } from '../words.js';
import { moment } from '../moment.js';

const SUN_R = 695700, // km
  OUT = 4e11, // how far from the Sun, in km, we leave the solar system
  IN = 2.4e11, // and how near we come back to it. In between, nothing changes back and forth
  /** How far the strip of time reaches, in years. The movements of the stars are not known well enough to go much further. */
  AGES = 1e5,
  PACE = 9000, // years a second
  REST = 5; // seconds without a hand on the picture, until it starts to turn by itself
let next = null, // the second part of a flight
  rested = 0;

let deep = false;
/** Now that we know how far each star is, and how it moves, give the sky its depth. */
export function deepen() {
  if (!known.moves) return;
  if (!deep) scene.sky.setDepth(i => known.star(i).ly, known.neighbors, known.moves);
  deep = true;
  own = byName = null;
  scene.among.names = scene.sky.stars.flatMap((_, i) => {
    const text = known.star(i).name ?? (byLetter(i) || named(i) ? starName(i) : null);
    return text ? [[i, text]] : [];
  });
  changed();
}
let own = null, // stars with a name of their own
  byName = null;
const named = i => (own ??= new Set((scene.sky.names ?? []).map(([i]) => i))).has(i);
/** Which star has this name. Undefined if we have none, or don't know yet. */
export const starCalled = name => (byName ??= scene.among.names.length ? new Map(scene.among.names.map(([i, text]) => [text, i])) : null)?.get(name);

// --- Flights ------------------------------------------------------------------------------------------------------------

/** What a star looks like from close by, worked out from what is known of it. */
export function look(i) {
  const m = known.about.stars.measure(starFacts(i)),
    letter = m.letter ?? 'G',
    pulses = m.size === 6,
    wide = m.wide ?? (pulses ? 300 : m.size && m.size < 3 ? 100 : m.size === 3 ? 20 : letter === 'W' ? 3 : 1),
    kelvin = m.kelvin ?? { W: 60000, D: 11000, C: 2800, S: 3100 }[letter] ?? 5800;
  return lookOf({ letter, kelvin, flat: m.flat, radius: wide * SUN_R, giant: 'GKMCS'.includes(letter) ? smooth(Math.log(4), Math.log(150), Math.log(wide)) : 0 });
}
/** A view of something among the stars, from so many km, looking along `fwd`. */
const from = (focus, fwd, dist, more) => ({ mode: 'world', focus, up: 'galaxy', dist, ...anglesOf(UPS[more?.up ?? 'galaxy'], mul(fwd, -1)), fov: 42, k: state.trueDistances ? 1 : 0.42, aside: 1, roll: 0, ...more });
/** The same thing as seen from the Sun, which is how we know it from the sky. */
const fromHome = (focus, at, more) => from(focus, unit(at), len(at), { up: 'earth', ...more });

/** Go to something among the stars. */
export function travel(focus, end) {
  next = null;
  if (scene.camera.view.mode === 'world') return fly(end, 6);
  // From the sky: face it, and then go straight there.
  fly(fromHome(focus, scene.where(focus)), 1.3);
  next = () => fly(end, 7);
}
/** Fly to a star, and look back from there: beside it is the Sun. */
export function flyToStar(i) {
  const at = scene.where(`star:${i}`);
  if (!at || !known.about) return;
  scene.among.looks.set(i, look(i));
  const small = narrow(),
    toSun = unit(mul(at, -1)),
    r = scene.sizeOf(`star:${i}`),
    // Not with the Sun almost straight up or down. The Galaxy's poles are far from those of the Earth.
    up = Math.abs(dot(toSun, UPS.galaxy)) < 0.8 ? 'galaxy' : 'earth',
    end = from(`star:${i}`, facing(toSun, small ? 3 : -21, small ? 14 : 8, UPS[up]), r * (small ? 7.4 : 4.1), { up });
  travel(`star:${i}`, end);
}
/** A constellation the way we know it: from the Sun. */
const asKnown = i => fromHome(`shape:${i}`, scene.where(`shape:${i}`), { fov: narrow() ? 62 : 46 });
/** See a constellation the way we know it, and then from the side: us at one end, and its stars at their own distances. */
export function flyToShape(i) {
  const at = scene.where(`shape:${i}`);
  if (!at || !known.moves) return;
  const { reach } = scene.among.shapeOf(i),
    small = narrow(),
    toward = unit(at),
    fwd = unit(add(unit(cross(UPS.earth, toward)), mul(toward, 0.18))),
    x = unit(cross(fwd, UPS.earth)),
    slant = Math.atan2(dot(toward, cross(x, fwd)), dot(toward, x)) * DEG, // how steeply the way there would climb across the picture
    end = from(`shape:${i}`, fwd, reach * LY * (small ? 2.9 : 1.5), { up: 'earth', roll: (small ? 76 : 9) - slant });
  let wait = scene.calm ? 0 : 1.1;
  state.fromEarth = false;
  fly(asKnown(i), scene.camera.view.mode === 'world' ? 5 : 1.6);
  next = dt => {
    wait -= dt;
    if (wait > 0) return true;
    fly(end, 6.5);
  };
}
/** Back to how we see it from Earth, and then through the ages. */
export function watchShape(i) {
  state.fromEarth = true;
  setYears(-AGES);
  fly(asKnown(i), 5);
  let wait = 1.5;
  next = dt => {
    wait -= dt;
    if (wait > 0) return true;
    playing = true;
    changed();
  };
}

/** Out of the solar system or back into it, without stopping: the same view, but now it belongs to another page. */
function crossOver(to) {
  const { eye } = scene.camera.pose(time.ms),
    { focus } = scene.camera.view;
  endReplay();
  choose(null, { quiet: true });
  setView(to);
  if (focus !== 'sun') fly({ mode: 'world', focus: 'sun', up: 'sun', dist: len(eye), ...anglesOf(UPS.sun, unit(eye)) }, 0.8);
  changed(true);
  updateAddress();
}

// --- The ages -----------------------------------------------------------------------------------------------------------

let playing = false,
  told = 0;
/** "In 23,400 years", "80,500 years ago", "Now". */
export const age = (years = state.years) => {
  const n = num(Math.round(Math.abs(years) / 100) * 100);
  return n === '0' ? 'Now' : years > 0 ? `In ${n} years` : `${n} years ago`;
};
/** Go to so many years from now, as far as the stars are concerned. */
export function setYears(years, keep = false) {
  if (!keep) playing = false;
  state.years = Math.abs(years) < 250 && !keep ? 0 : clamp(years, -AGES, AGES);
  scene.sky.years = state.years;
  scene.touch();
  if (playing && moment() - told < 300) return; // nobody can read faster than that
  told = moment();
  showSpeeds();
  changed();
}
/** Play on, stop, or start again from a hundred thousand years ago. */
export function pressAges() {
  if (!playing && state.years >= AGES) setYears(-AGES);
  playing = !playing;
  scene.touch();
  changed();
}
/** The star that is nearest to the Sun at some time, of those that we know: { i, ly }. Null until we know them. */
export function nearestAt(years) {
  const [found] = scene.sky.near([0, 0, 0], 12, years);
  return found ? { i: found[0], ly: found[1] } : null;
}
let bars = null;
/** For the strip of time: how near the nearest star is, every thousand years. The taller, the nearer. */
export function nearness() {
  if (!known.moves) return [];
  return (bars ??= Array.from({ length: 200 }, (_, n) => {
    const from = -AGES + n * 1000,
      { ly } = nearestAt(from + 500) ?? { ly: 12 };
    return { from, to: from + 1000, v: clamp((6.2 - ly) / 6.2, 0.05, 1) };
  }));
}
onChange(() => {
  if (state.days || state.view !== 'stars' || state.pick?.born === 'light' || state.pick?.life !== undefined || state.exo) return;
  const play = $('.play');
  play.hidden = !known.moves;
  play.textContent = playing ? 'Stop' : 'Play';
});

// --- The heartbeat ------------------------------------------------------------------------------------------------------

/** Leave whatever we were doing among the stars. */
export function leaveStars() {
  next = null;
  if (state.fromEarth) setYears(0);
  state.fromEarth = false;
}
/** Once a frame. `fingers` says how many are on the picture. */
export function followStars(dt, fingers) {
  const { camera } = scene,
    { view } = camera;
  if (next && fingers) next = null; // someone else has taken the wheel
  if (next && !camera.flying) {
    const go = next;
    next = null;
    if (go(dt) === true) next ??= go;
  }
  if (camera.flying || view.mode !== 'world') return (rested = 0);
  const far = len(camera.pose(time.ms).eye), // the last frame may still have been drawn from somewhere else
    soon = [state.comets, state.flybys, state.small].some(page => page?.waiting); // a page that has yet to arrive, and to take us there
  if (state.view === 'out' && far > OUT && !soon && !state.sunless && !state.postcard && !state.outward && !state.spotted && !state.heart) return crossOver('stars');
  if (state.view === 'stars' && view.focus === 'sun' && far < IN) return crossOver('out');
  if (state.view !== 'stars') return;
  if (playing) {
    const years = state.years + dt * PACE;
    if (years >= AGES) playing = false;
    setYears(years, true);
  }
  rested = fingers || camera.moving || camera.rushing() || state.born?.playing ? 0 : rested + dt;
  // Turning is what shows which stars are near and which are far.
  if (rested > REST && !scene.calm && !next && !/^(exo|life):/.test(view.focus)) camera.circle(dt * 0.6 * smooth(REST, REST + 3, rested));
}
