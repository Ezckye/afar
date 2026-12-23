// The restless Earth: the plates of its crust, this week's earthquakes, and the waves of one of them on their way around the Earth and through it.
import { state, scene, changed, narrow } from './state.js';
import { time, setTime, MIN } from './time.js';
import { fly, openCard } from './navigate.js';
import { updateAddress } from './share.js';
import { known, learn } from './know.js';
import { anglesOf, UPS } from '../camera.js';
import { EARTH_R, bodyTurn, compass, planet } from '../astro.js';
import { live } from '../feeds.js';
import { SLOW, quakeFrom } from '../quakes.js';
import { RAD, apply, cross, dot, len, mul, slerp, smooth, spin, sub, transpose, unit } from '../math.js';

/** What can be open while the Earth itself is what we look at, instead of the satellites. */
const HERE = new Set(['now', 'quake', 'plate']);
const GAP = 62 * RAD; // from the middle of the gap to its sides, as in scene/restless.js

const upAt = place => compass(place.lat, place.lon).up;
const turned = way => apply(bodyTurn('earth', time.ms), way);
/** Straight along the ground from one place toward another, as a direction square to the way up at the first. */
const toward = (from, to) => {
  const flat = sub(to, mul(from, dot(from, to)));
  return len(flat) > 1e-3 ? unit(flat) : unit(cross(from, Math.abs(from[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
};

/** Come down over the ground, with a place in the middle. */
const over = (way, radii, s, tilt = 0) => fly({ mode: 'world', focus: 'earth', up: 'earth', dist: EARTH_R * radii * (narrow() ? 1.5 : 1), ...anglesOf(UPS.earth, way), fov: 42, k: 0.42, aside: 1, roll: 0, tilt }, s);
/** All of this week's, as seen from over the visitor's place. */
export function showNow() {
  const { lon, lat } = anglesOf(UPS.earth, turned(upAt(state.place)));
  fly({ mode: 'world', focus: 'earth', up: 'earth', dist: EARTH_R * (narrow() ? 5.6 : 3.3), lon, lat: lat * 0.5, fov: 42, k: 0.42, aside: 1, roll: 0 }, 3);
}
export const showQuake = q => over(turned(upAt(q)), 2.7, 3);
/** A plate, from high enough to see all of it, and straight down, where the camera would lean toward the horizon. */
export async function showPlate(code) {
  const { pick } = state;
  await learn();
  if (state.pick !== pick || !known.plates) return;
  const { area } = known.plates.byCode.get(code),
    [lat, lon] = known.about.plates.PLATES[code]?.at ?? [],
    { middle, reach } = known.plates.frame(code),
    // How far it is from its middle to its edge, around the Earth. The large ones are taken for circles.
    half = lat === undefined ? reach * 1.1 + 0.01 : Math.min(1.35, Math.acos(1 - Math.min(1, (area * 1e6) / (2 * Math.PI * EARTH_R ** 2))) * 1.5);
  over(turned(lat === undefined ? middle : upAt({ lat, lon })), Math.cos(half) + Math.sin(half) / Math.tan(15 * RAD), 3, -1);
}

/** Our own list of great ones, long ago. */
export const greatOnes = () => known.about?.quakes.GREAT ?? [];
/** An earthquake by its number, from anywhere: our lists first, and then the Survey's own. */
export async function findQuake(id) {
  const ours = greatOnes().find(q => q.id === id) ?? state.quakes?.find(q => q.id === id);
  return ours ?? (/^[a-z]{2}[a-z0-9]{4,24}$/.test(id) ? quakeFrom(await live.quake(id)) : null);
}

/** When the show ends, in seconds after the earthquake: once the slowest waves have met on the far side, or the fast ones have crossed the Earth. */
export const showLasts = cut => (cut ? 29 * 60 : 97 * 60);
/** How fast time passes: slowly while the fast waves are on their way, and faster once only the slow ones are left. */
const pace = cut => ms => (scene.camera.flying ? 1 : cut ? 52 : 70 + 130 * smooth(1300, 2100, (ms - state.shake.q.ms) / 1000));
/** Follow the waves of the earthquake that is open. `cut` opens the Earth, to see them cross it. */
export function watchWaves(cut = false) {
  const { quake: q } = state.pick,
    from = upAt(q),
    home = toward(from, upAt(state.place)),
    sun = apply(transpose(bodyTurn('earth', q.ms)), unit(mul(planet('earth', q.ms), -1))),
    // One side of the gap goes through the visitor's place, so that we see the waves on their way there. The gap opens on the sunny side.
    [side] = [1, -1].map(way => spin(home, from, way * GAP)).sort((a, b) => dot(b, sun) - dot(a, sun)),
    left = dot(cross(from, side), home) > 0 ? -1 : 1; // which side that is
  state.shake = { q, cut, home, followed: true };
  scene.restless.watch(q, side, cut, home);
  if (scene.calm) setTime(q.ms + (cut ? 10.5 : 13) * MIN, 0, null, 'quake');
  else setTime(q.ms - 4e3, 1, q.ms + showLasts(cut) * 1000, 'quake', pace(cut));
  if (narrow()) openCard(false); // clear the view
  if (cut) fly({ mode: 'world', focus: 'earth', up: 'quake', dist: EARTH_R * (narrow() ? 5.2 : 3.35), lon: 14 * left, lat: 24, fov: 42, k: 0.42, aside: 1, roll: 0 }, 3.4);
  else ride(3);
  changed(true);
  updateAddress();
}
/** Where to look while the waves run over the ground: along with the slowest, all the way around to where they meet. */
function ride(seconds) {
  const { q, home } = state.shake,
    since = Math.max(0, (time.ms - q.ms) / 1000),
    gone = 24 + smooth(0, 1500, since) * 14 + (Math.max(0, since - 900) * SLOW * 360) / (2 * Math.PI * 6371) * 0.82, // degrees around the Earth
    way = turned(slerp(upAt(q), home, Math.min(gone, 172) / 90)),
    view = { ...anglesOf(UPS.earth, way) };
  if (seconds) fly({ mode: 'world', focus: 'earth', up: 'earth', dist: EARTH_R * (narrow() ? 4.6 : 3), ...view, fov: 42, k: 0.42, aside: 1, roll: 0 }, seconds);
  else scene.camera.go(view, { seconds: 0, ms: time.ms });
}
/** Keep up with them, until someone drags the picture. Called once a frame, with how many fingers are down. */
export function followWaves(fingers) {
  const w = state.shake,
    { camera } = scene;
  if (!w || w.cut || !w.followed || camera.flying || scene.calm) return;
  const { lon, lat } = camera.view;
  if (fingers === 1) {
    if (w.last && Math.hypot(lon - w.last[0], lat - w.last[1]) > 1) w.followed = false;
    return;
  }
  if (w.at === time.ms) return;
  ride(0);
  Object.assign(w, { at: time.ms, last: [camera.view.lon, camera.view.lat] });
}
export function leaveWaves(kind) {
  state.shake = null;
  scene.restless.stop();
  scene.restless.on = HERE.has(kind);
}
