// Where in space a birthday was: the Earth has moved on since, and this is the way back there. The numbers are in ../wake.js, the picture in ../scene/wake.js.
import { state, scene, changed, narrow } from './state.js';
import { time, clock, goLive, showSpeeds } from './time.js';
import { fly } from './navigate.js';
import { updateAddress } from './share.js';
import { birthplace } from './born.js';
import { SHARED } from '../born.js';
import { AU, ECLIPTIC_UP, EARTH_R } from '../astro.js';
import { anglesOf, facing } from '../camera.js';
import { AGAINST, LAP, backAgain, backOf, birthdaysOf, farFrom, flightOf, moving, sinceWhen, stageOf } from '../wake.js';
import { angle, clamp, cross, dot, len, lerp, mix, mul, slerp, smooth, spin } from '../math.js';
import { moment } from '../moment.js';

/** When this page was opened. */
export const OPENED = Date.now() - performance.now();
/** How far away to look from: at the Earth and its last minutes, and at its years. In km. */
const close = () => (narrow() ? 9e4 : 6e4),
  wide = () => 6 * AU * (narrow() ? 1.35 : 1);
/** How much farther up to stand when we see the years, in degrees. A circle is best seen from above. */
const RISE = { glow: 9, galaxy: 0, sun: 27 };
const riseAt = (against, dist) => RISE[against] * smooth(Math.log(0.02 * AU), Math.log(4 * AU), Math.log(dist));

/** Look along the way, with its end to the left of the middle and above it. `ahead` is 1 to look back to that day, and -1 to look from there to today. */
function along(ahead) {
  const [right, above] = narrow() ? [-6.5, 14] : [-16, 9],
    out = mul(facing([ahead, 0, 0], right, above, [0, 0, 1]), -1);
  return anglesOf({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, out);
}
/** The difference between two bearings, from -180 to 180. */
const apart = (a, b) => ((((a - b + 180) % 360) + 360) % 360) - 180;
const byRatio = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));

/** The moment that the way goes back to. */
export const startsAt = (born = state.born) => sinceWhen(born.ms, time.ms, born.way.against);
/** Whether we have come to the end of the way back. */
export const arrived = ({ way } = state.born) => way.at !== null && way.at <= startsAt() + 6e4;
/** How old someone was at a moment. */
export const ageAt = (born, ms) => birthdaysOf(born.day, born.ms, ms).length;
/** How far away the Earth of a moment is by now, in km. */
export const farNow = (ms, against = state.born.way.against) => farFrom(ms, time.ms, AGAINST[against]);
/** How far we have come since a moment, along the way, in km. Short times only. */
export const flownSince = (ms, against = state.born.way.against) => (len(moving(time.ms, AGAINST[against])) * (time.ms - ms)) / 1000;
/** How long the Earth stayed there, in seconds: that is how long it takes to move on by its own width. */
export const stayed = (ms, against = state.born.way.against) => (2 * EARTH_R) / len(moving(ms, AGAINST[against]));

/** What happened that day, in a few words. */
export const namedDay = ({ day }) => SHARED[day]?.[0] ?? null;
function beadsOf(born, from) {
  const { way, day, ms, own } = born,
    now = time.ms,
    goal = own ? 'You were born here' : (namedDay(born) ?? 'That day');
  if (way.against !== 'sun') return [...birthdaysOf(day, ms, now).map(([age, at]) => [own ? `Age ${age}` : String(new Date(at).getUTCFullYear()), at, false]), [goal, from, true]];
  // Around the Sun there is only the last lap to go back through, so name its months.
  const months = [],
    first = new Date(from);
  for (let i = 1; i <= 12; i++) {
    const at = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1);
    if (at < now) months.push([new Intl.DateTimeFormat(undefined, { month: 'long', timeZone: 'UTC' }).format(at), at, false]);
  }
  return [...months, [goal, from, true]];
}
/** What to say about the place where the Earth was at the moment that we have come to. */
function nameHere(born) {
  const { way, own } = born;
  if (arrived(born)) return own ? 'You were born here' : (namedDay(born) ?? 'The Earth was here');
  if (way.against === 'sun') return clock.long(way.at);
  return own ? `You were ${ageAt(born, way.at)} here` : clock.month(way.at);
}
/** Tell the picture what to show. */
function lay() {
  const { born } = state,
    { way } = born,
    from = startsAt(),
    { path } = scene.wake,
    key = [born.day, way.against, from].join();
  way.there = arrived(born);
  scene.wake.path = {
    ...path,
    ms: from,
    at: way.at,
    way: way.moves,
    back: way.back,
    shown: way.shown,
    since: OPENED,
    place: birthplace(),
    name: way.at === null ? '' : nameHere(born),
    ...(path?.key !== key && { key, beads: beadsOf(born, from), goal: born.own ? 'You were born there' : (namedDay(born) ?? clock.long(from)), today: born.own ? 'You today' : 'The Earth today' }),
  };
}

export function showWay() {
  const { born } = state,
    against = born.way?.against ?? 'glow';
  if (!time.live) goLive();
  born.way = { against, moves: AGAINST[against], back: backOf(AGAINST[against], time.ms), at: null, shown: 1, film: null, change: null, rise: 0 };
  Object.assign(born, { page: 'way', playing: false });
  lay();
  showSpeeds();
  fly({ mode: 'world', focus: 'wake:', up: 'wake', dist: close(), ...along(1), fov: 42, k: 1, aside: 1, roll: 0 }, 4);
}
export function leaveWay() {
  const { way } = state.born;
  if (way) Object.assign(way, { film: null, change: null }); // or it is another day already
}

// --- The flight ----------------------------------------------------------------------------------------------------------

/** Fly back to that day, or home again. Without films, be there at once. */
function flyTo(there) {
  const { born } = state,
    { way } = born,
    { camera } = scene,
    from = way.at ?? time.ms,
    to = there ? startsAt() : null;
  way.change = null;
  if (scene.calm) {
    Object.assign(way, { at: to, back: backOf(AGAINST[way.against], to ?? time.ms), rise: 0 });
    lay();
    fly({ dist: close(), ...along(there ? -1 : 1) });
    return;
  }
  const facingBack = Math.abs(apart(camera.view.lon, along(1).lon)) < 90;
  way.film = {
    s: 0,
    there,
    from,
    start: camera.view.dist,
    set: camera.view.dist,
    turn: facingBack === there ? 0 : 180, // whoever looks the other way turns around first
    turned: 0,
    back: way.back,
    flight: flightOf(Math.abs((to ?? time.ms) - from) / LAP),
  };
}
/** Turn the way back by so much of the way to where it points at the other end. Around the Sun that can be half a circle. */
function turnBack(from, to, t) {
  if (angle(from, to) < 1e-3) return to;
  const flat = Math.max(Math.abs(dot(from, ECLIPTIC_UP)), Math.abs(dot(to, ECLIPTIC_UP))) < 0.01;
  if (!flat) return slerp(from, to, t);
  return spin(from, ECLIPTIC_UP, Math.atan2(dot(cross(from, to), ECLIPTIC_UP), dot(from, to)) * t);
}
function playFilm(way, dt) {
  const { film } = way,
    { camera } = scene,
    end = film.there ? startsAt() : time.ms;
  film.s += dt;
  const { up, along, down, over } = stageOf(film.flight, film.s),
    at = lerp(film.from, end, along),
    dist = down > 0 ? byRatio(wide(), close(), down) : byRatio(film.start, wide(), up),
    turned = film.turn * up + 180 * down,
    zoomed = camera.view.dist / film.set; // whoever has come closer or gone farther out stays so
  way.at = along < 1e-6 && film.there && film.from >= time.ms - 6e4 ? null : at;
  way.back = turnBack(film.back, backOf(AGAINST[way.against], end), down);
  camera.circle(turned - film.turned, dist * zoomed);
  Object.assign(film, { set: dist, turned });
  if (!over) return;
  way.film = null;
  if (!film.there) way.at = null;
  changed();
}

/** What the button next to the strip does. */
export function pressWay() {
  const { way } = state.born;
  if (way.film) way.film = null;
  else flyTo(!arrived());
  showSpeeds();
  scene.touch();
  changed();
}
export const wayWord = ({ way } = state.born) => (way.film ? 'Stop' : arrived() ? 'Fly home' : way.at === null ? 'Fly back there' : 'Fly on');
/** Go to a moment on the strip of time, and see the years. */
export function turnWay(ms) {
  const { way } = state.born,
    { camera } = scene,
    from = startsAt();
  way.film = null;
  way.at = ms > time.ms - 6e7 ? null : Math.max(ms, from);
  if (!camera.flying && camera.view.dist < wide() * 0.2) {
    const rise = riseAt(way.against, wide());
    fly({ dist: wide(), lon: camera.view.lon, lat: camera.view.lat + rise - way.rise }, 1.6);
    way.rise = rise;
  }
  lay();
  scene.touch();
  showSpeeds();
  changed();
}
/** Back to now. */
export function wayNow() {
  if (state.born.way.at === null) return;
  flyTo(false);
  showSpeeds();
  changed();
}

/** Say what stands still, and see the same years once more. */
export function measure(against) {
  const { way } = state.born;
  if (!Object.hasOwn(AGAINST, against) || way.against === against) return;
  const there = arrived();
  Object.assign(way, { film: null, was: way.against, against });
  if (way.at !== null) way.at = there ? startsAt() : Math.max(startsAt(), against === 'sun' ? backAgain(way.at, time.ms).last : way.at);
  way.change = { s: 0, moves: way.moves, back: way.back, was: way.was };
  if (scene.calm) way.change.s = Infinity;
  scene.touch();
  changed(true);
  updateAddress();
}
function changeOver(way, dt) {
  const { change, against } = way;
  change.s += dt / 1.9;
  const t = ease(change.s);
  way.moves = mix(change.moves, AGAINST[against], t);
  way.back = turnBack(change.back, backOf(AGAINST[against], way.at ?? time.ms), t);
  way.shown = 1 - Math.sin(Math.PI * clamp(change.s)) ** 0.6; // the rings stand elsewhere afterward
  if (change.s < 1) return t;
  Object.assign(way, { change: null, shown: 1 });
  return 1;
}

let spoken = 0;
/** Once a frame. Says whether there is something new to say. */
export function followWay(dt) {
  const { way } = state.born,
    { camera } = scene;
  if (!way || !scene.wake.path) return false;
  if (!camera.flying) {
    const t = way.change ? changeOver(way, dt) : 1,
      was = way.change?.was ?? way.against;
    if (way.film) playFilm(way, dt);
    // The farther out, the more from above.
    const rise = lerp(riseAt(was, camera.view.dist), riseAt(way.against, camera.view.dist), t);
    if (rise !== way.rise) camera.circle(0, camera.view.dist, rise - way.rise);
    way.rise = rise;
    if (way.film || way.change) scene.touch();
  }
  lay();
  const now = moment();
  if (!way.film && now - spoken < 90) return false;
  spoken = now;
  return true;
}

/** What the buttons on this page do. */
export const ON_WAY = { fly: pressWay, now: wayNow, against: measure };
