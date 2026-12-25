// The flight that never stops speeding up, seen from outside: the camera backs off as fast as the ship gets away, past the Moon, the planets, the stars, the Milky Way and the galaxies, until all is in
// the picture that anybody can ever get to. boost.js next to this file has the page, ../boost.js the sums, and scene/voyage.js draws the way.
import { scene, aspect, inClip, narrow, $ } from './state.js';
import { mapHere, nearHere, quasarsHere } from './galaxies.js';
import { anglesOf } from '../camera.js';
import { EARTH_R } from '../astro.js';
import { LY, ONLY_LISTED } from '../stars.js';
import { EDGE } from '../galaxies.js';
import { MLY } from '../scene/galaxies.js';
import { passing, sideOf } from '../scene/voyage.js';
import { LAST, aboard } from '../boost.js';
import { DEG, RAD, add, clamp, lerp, mul, smooth } from '../math.js';

const FOV = 42,
  NEAREST = 4.4 * EARTH_R, // how far away the camera is at the start, in km
  AHEAD = 16, // degrees: it looks at the way a little from ahead, so that home gets smaller and smaller behind the ship
  LAST_LOOK = 25.6; // from this year on, the camera backs off faster than the ship gets away, until all is in the picture that anybody can see from home, around all that anybody can get to
const HOUR = 1 / 8766,
  DAY = 24 * HOUR,
  /** Before the first birthday, these are the ticks on the way. */
  EARLY = [
    ...[1, 2, 3, 6, 12].map(n => [n * HOUR, n === 1 ? '1 hour' : `${n} hours`]),
    ...[1, 2, 3].map(n => [n * DAY, n === 1 ? '1 day' : `${n} days`]),
    [7 * DAY, '1 week'],
    [14 * DAY, '2 weeks'],
    ...[1, 2, 3, 6].map(n => [n / 12, n === 1 ? '1 month' : `${n} months`]),
  ];

const quietly = ask => ask().catch(e => console.warn('afar: galaxies:', e.message));
/** Fetch the maps that it goes through, and the pictures of the Milky Way. By the time the film needs them, they are here. Somebody who wants a clip waits for them. */
export const fetchMaps = () => Promise.all([quietly(nearHere), quietly(mapHere).then(() => quietly(quasarsHere)), scene.galaxies.wake()]);

/** Which birthday comes when: [years on board, how old one gets]. For whoever hasn't said when they were born, it is the years themselves. */
export const birthdays = ({ age }) => Array.from({ length: LAST + 1 }, (_, i) => (age === null ? [i + 1, i + 1] : [Math.floor(age) + 1 + i - age, Math.floor(age) + 1 + i])).filter(([years]) => years <= LAST);

/** Where the camera is, and how it is turned. */
export function poseOf(w, years) {
  const km = EARTH_R + aboard(years).far * LY, // from the middle of the Earth
    axes = scene.voyage.axes(scene.voyage.focus),
    { across, up, round } = layOut(),
    high = 2 * Math.tan((FOV / 2) * RAD), // of the picture, compared to how far away it is
    near = Math.hypot(NEAREST, km / high / Math.hypot(across, up)),
    all = (EDGE * MLY) / high / round;
  return {
    ...anglesOf(axes, add(mul(sideOf(w, km), Math.cos(AHEAD * RAD)), mul(w.dir, Math.sin(AHEAD * RAD)))),
    dist: near * Math.max(1, all / near) ** lastLook(years),
    roll: Math.atan2(up, across) * DEG - 90,
  };
}
/** How far the last look has come, which takes in everything, from 0 to 1. */
const lastLook = years => smooth(LAST_LOOK, LAST, years);
/**
 * How the way lies on the picture, between the tabs at the top and the words at the foot. { across, up, round, lift }: how far it goes to the right and up from home to the ship, how large the ball of
 * all that anybody can see may get in the end, from its middle to its rim, and which part at the foot the camera leaves to the words. All of it is compared to how high the picture is.
 */
export function layOut() {
  const { clientHeight: h } = $('#view');
  if (inClip()) return narrow() ? { across: -0.3, up: 0.36, round: 0.4 * aspect(), lift: 0 } : { across: 0.76 * aspect(), up: 0.26 * aspect(), round: 0.3, lift: 0 };
  if (narrow()) {
    const up = Math.max(100, h - 536);
    return { across: -Math.max(190, 0.62 * up) / h, up: up / h, round: Math.min(0.4 * aspect() * h, Math.max(85, h / 2 - 251)) / h, lift: 294 / h };
  }
  const across = 0.79 * ($('#card').getBoundingClientRect().left || aspect() * h),
    up = clamp(h - 489, 0.06 * across, 0.33 * across),
    middle = Math.min(h - 380 - 0.46 * up, 0.375 * h);
  return { across: across / h, up: up / h, round: Math.min(0.5 * across, middle - 84) / h, lift: 1 - (2 * middle) / h };
}

/** Tell the picture where the ship is. */
export function showWay(w) {
  const { far } = aboard(w.years);
  scene.voyage.show = {
    ms: w.ms,
    dir: w.dir,
    far,
    middle: lerp(0.5, 0.06, lastLook(w.years)),
    you: w.age === null || w.years < 1 / 366 ? 'You' : `You, ${Math.floor(w.age + w.years)}`,
    marks: (w.marks ??= [...EARLY, ...birthdays(w).map(([years, n]) => [years, w.age === null ? (n === 1 ? '1 year' : `${n} years`) : `At ${n}`])].sort((a, b) => a[0] - b[0]).map(([years, text]) => [aboard(years).far, text])),
    past: pastOf(w).filter(p => p.along < 1.12 * far),
  };
}
export const viewOf = w => ({ mode: 'world', focus: scene.voyage.focus, up: scene.voyage.focus, fov: FOV, k: 1, aside: 1, ...poseOf(w, w.years) });

/** Be that many years on the way. Whoever has turned the picture, or looks closer, goes on doing so. */
export function goOut(w, years) {
  const { camera, voyage } = scene,
    was = poseOf(w, w.years);
  w.years = clamp(years, 0, LAST);
  showWay(w);
  const now = poseOf(w, w.years);
  if (inClip()) camera.go(viewOf(w), { seconds: 0, ms: w.ms }); // its picture has another shape
  else if (camera.view.mode === 'world' && camera.view.focus === voyage.focus) camera.circle(((now.lon - was.lon + 540) % 360) - 180, (camera.view.dist * now.dist) / was.dist, now.lat - was.lat);
  scene.touch();
}
/** How near one may come, and how far away. */
export function reachOfVoyage(w) {
  const { dist } = poseOf(w, w.years);
  return { fov: [FOV, FOV], dist: [Math.max(1.6 * EARTH_R, dist / 30), Math.max(1.4 * dist, Math.min(dist * 30, 3.3 * EDGE * MLY))], haste: 1.3 };
}

/** What the ship comes close to, of all stars and galaxies with a name that are here by now. See passing in scene/voyage.js. */
export function pastOf(w) {
  const { sky, among, galaxies } = scene,
    here = `${among.names.length}/${galaxies.near?.n}/${galaxies.names.length}`;
  if (w.past?.here === here) return w.past.list;
  const things = [];
  if (sky.stars) for (const [i, text] of among.names) if (sky.stars[i]?.ly && !ONLY_LISTED.test(text)) things.push({ at: sky.at(i), text, act: { star: i } });
  if (galaxies.near) for (const [i, text] of galaxies.names) things.push({ at: mul(galaxies.placeOf(`g${i}`), 1e6), text, act: { galaxy: `g${i}` } });
  w.past = { here, list: passing(w.dir, things) };
  return w.past.list;
}
