// What goes through the visitor right now: all of it at once or one kind after the other, the way down to midnight together with the Sun, how it is to lie down under all
// that, and what cosmic rays would sound like. How much of each there is, and where it comes from, is in ../through.js, and scene/through.js draws it.
import { state, scene, changed, narrow, toast } from './state.js';
import { time, setTime, goLive, DAY, HOUR, MIN } from './time.js';
import { choose, fly } from './navigate.js';
import { KINDS, WIND } from '../through.js';
import { noonOf, standsAt as sunAt } from '../suns.js';
import { lookToward } from '../astro.js';
import { clamp, lerp, smooth } from '../math.js';
import * as radio from '../radio.js';
import { moment } from '../moment.js';

/** All pages, as they stand in the bar. */
export const PAGES = ['all', ...KINDS];
/** The only other address: "sun/midnight" goes there right away. */
export const isThrough = (key, way, more) => PAGES.includes(key) && (!way || (key === 'sun' && way === 'midnight')) && !more;
/** Seconds that each kind stays while they come one after the other. */
const STAYS = 8,
  /** Seconds between two looks at where the satellites are, on their own page and on the others, which only say how many there are. */
  LOOKS = [1, 20],
  /**
   * How to look at the Sun and at that person at once, by how high the Sun stands: how high the camera looks, how far above the middle of the picture that person is, how
   * much it sees from top to foot, and how far beside the Sun it looks, all in degrees.
   */
  TRACK = [
    [-90, -68, 12, 88, 0],
    [-82, -64, 12, 88, 0],
    [-60, -48, 10, 84, 18],
    [-38, -30, 8, 80, 27],
    [-15, -14, 7, 80, 24],
    [0, -2, 2, 80, 14],
    [10, 6, -4, 80, 6],
    [35, 17, -10, 80, 0],
    [60, 32, -18, 92, 0],
    [90, 38, -24, 100, 0],
  ],
  /** The same for everything else. */
  STANDS = { all: [-8, 3, 82], rays: [4, 0, 62], satellites: [20, -14, 74], earth: [-26, 6, 74], bang: [0, 0, 62], dark: [-6, 0, 74], you: [-6, 0, 62] },
  /** The systems that tell a phone where it is, by the names of their satellites. */
  SYSTEMS = { GPS: /^NAVSTAR/, Galileo: /^GSAT0/, BeiDou: /^BEIDOU/, GLONASS: /GLONASS/, QZSS: /^QZS/, NavIC: /^(IRNSS|NVS)/ };

/** Along TRACK, for a Sun that stands so high. */
function along(el) {
  const i = clamp(
      TRACK.findIndex(([at]) => at > el),
      1,
      TRACK.length - 1,
    ),
    [a, b] = [TRACK[i - 1], TRACK[i]],
    s = clamp((el - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, k) => lerp(v, b[k + 1], s));
}
/** How to hold the camera, and how far above the middle of the picture that person is: { az, alt, fov, lift }. */
function standFor({ key, place }) {
  const wide = narrow() ? 10 : 0,
    { view } = scene.camera,
    sun = sunAt(place, time.ms);
  if (key === 'sun') {
    const [alt, lift, fov, aside] = along(sun.el);
    return { az: (sun.az + aside) % 360, alt, fov: Math.min(100, fov + wide), lift };
  }
  const [alt, lift, fov] = STANDS[key],
    az = key === 'dark' ? lookToward(place, WIND, time.ms).az + 90 : key === 'all' ? sun.az + 38 : view.mode === 'ground' ? view.az : 150;
  return { az: az % 360, alt, fov: fov + wide, lift };
}
function look(w, seconds) {
  const { lift, ...stand } = standFor(w);
  w.lift = lift;
  w.at = null;
  if (seconds) fly({ mode: 'ground', place: null, ...stand }, seconds);
  else scene.camera.go({ mode: 'ground', place: null, ...stand }, { seconds: 0, ms: time.ms });
}

/** How much of the picture's foot the sentence covers, while there is something to be seen down there. */
export function roomBelow(small) {
  const { key, place } = state.through,
    low = key === 'earth' ? 0.6 : key === 'sun' || key === 'all' ? smooth(-8, -34, sunAt(place, time.ms).el) : 0;
  return small ? lerp(0.14, 0.28, low) : 0.17 * low;
}

// --- What is shown ------------------------------------------------------------------------------------------------------------------------
let goingOn = false; // from one kind to the next, all by itself
/** The noon with which the day begins that is on the ribbon, so that the night lies in the middle of it. */
const noonBefore = (place, ms) => noonOf(place, ms - DAY);
/** One of the pages: "all", "sun", "sun/midnight" and so on. */
export function showThrough(what) {
  const [key, way] = (isThrough(...what.split('/')) ? what : 'all').split('/'),
    { place } = state,
    was = state.through,
    stays = was?.place === place && scene.camera.view.mode === 'ground',
    w = (state.through = {
      pose: 'stands',
      since: { at: Date.now(), rays: scene.through.counted },
      listens: false,
      ...(stays && was),
      key,
      what: key,
      place,
      film: null, // from when to when the clock runs fast
      followed: true, // the camera goes with the Sun
      begins: way === 'midnight', // as soon as we are there
      next: goingOn && stays ? was.next : null, // which kind comes next, and in how many seconds, while they come one after the other
      noon: noonBefore(place, time.ms),
      looked: 0,
    });
  scene.camera.lowest = -89;
  if (!stays) goLive();
  else if (was.film) setTime(time.ms, 1, null, 'through');
  if (key !== 'rays') hush(w);
  look(w, stays ? 1.7 : 3);
  const { show } = scene.through;
  scene.through.show = { key, place, pose: w.pose, lift: stays && show ? show.lift : w.lift, signals: show?.signals ?? [] };
  spot(w);
  scene.touch();
}
export function leaveThrough(kind) {
  const w = state.through,
    { camera } = scene;
  if (!w || kind === 'through') return;
  if ((kind === 'spot' || kind === 'sat') && state.view === 'ground') return; // to read about something up there
  hush(w);
  state.through = scene.through.show = null;
  camera.lowest = -12;
  if (camera.view.mode === 'ground' && camera.view.alt < -12) fly({ alt: 20, fov: 62 }, 1.8); // the ground closes, so look up
  scene.touch();
}
/** Where the satellites are that tell phones where they are, seen from here. Those below the horizon are left out: their waves don't get through the Earth. */
function spot(w) {
  const { list } = scene.satellites,
    { show } = scene.through;
  w.looked = 0.3;
  if (!list || !show) return;
  w.sky ??= list.name.flatMap((name, i) => {
    const system = list.sorted[i].kind === 3 && Object.keys(SYSTEMS).find(s => SYSTEMS[s].test(name));
    return system ? [{ i, system }] : [];
  });
  show.signals = w.sky.flatMap(({ i, system }) => {
    const p = scene.satellites.about(i, time.ms, w.place);
    return p?.el > 0 ? [{ i, system, az: p.az, el: p.el }] : [];
  });
  const many = show.signals.length;
  if (!many) return; // nobody has worked out yet where they are
  w.looked = LOOKS[+(w.key !== 'all' && w.key !== 'satellites')];
  if (many !== w.above) {
    w.above = many;
    changed();
  }
}

// --- The film -----------------------------------------------------------------------------------------------------------------------------
/** When the Sun is at its lowest next. */
function midnightAfter(place, ms) {
  const noon = noonOf(place, ms);
  return noon - 12 * HOUR > ms + 5 * MIN ? noon - 12 * HOUR : noon + 12 * HOUR;
}
/** Did we go there, and are we still there, or nearly? */
export const isMidnight = w => !time.live && Math.abs(time.ms - (w.noon + 12 * HOUR)) < 20 * MIN;
function toMidnight(w) {
  const from = time.ms,
    to = midnightAfter(w.place, from);
  Object.assign(w, { followed: true, begins: false });
  if (scene.calm) {
    setTime(to, 1, null, 'through');
    look(w, 0);
    return changed();
  }
  w.film = { from, to };
  setTime(from, (to - from) / ((5 + ((to - from) / HOUR) * 0.45) * 1000), to, 'through');
  changed();
}
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followThrough(dt, fingers) {
  const w = state.through,
    { camera } = scene,
    { show } = scene.through;
  if (!w || !show) return false;
  if (w.begins && !camera.flying) toMidnight(w);
  if (w.film && !time.rate && !time.until && time.borrowed === 'through') {
    w.film = null; // it is midnight, and the clock goes on at its own pace
    setTime(time.ms, 1, null, 'through');
    changed();
  }
  if (w.film && time.borrowed !== 'through') {
    w.film = null; // somebody has taken the clock
    changed();
  }
  if (time.ms < w.noon || time.ms > w.noon + DAY) {
    w.noon = noonBefore(w.place, time.ms);
    changed();
  }
  if (Math.abs(show.lift - w.lift) > 0.01) {
    show.lift = scene.calm ? w.lift : show.lift + (w.lift - show.lift) * Math.min(1, dt * (w.film ? 12 : 2.6));
    scene.touch();
  }
  if ((w.looked -= dt) < 0) spot(w);
  if (w.next && !fingers && !camera.flying && state.pick?.through && (w.next.left -= dt) < 0) goOn(w);
  follow(w, fingers);
  const says = [w.key, w.pose, w.film && Math.round(sunAt(w.place, time.ms).el * 3), w.above, w.key === 'rays' && Math.floor(moment() / 500)].join();
  return says !== told && ((told = says), true);
}
/** The camera goes with the Sun, until somebody takes hold of it. */
function follow(w, fingers) {
  const { camera } = scene;
  if (w.key !== 'sun' || !w.followed || camera.flying || state.holding || state.street?.pose || camera.view.mode !== 'ground' || (state.pick && !state.pick.through)) return;
  const { az, alt, fov } = camera.view;
  if (fingers === 1) {
    if (w.last && Math.hypot(((az - w.last[0] + 540) % 360) - 180, alt - w.last[1]) > fov * 0.015) w.followed = false;
    return;
  }
  if (w.at && Math.abs(time.ms - w.at) < 15e3) return; // it has hardly moved
  const wide = w.fov && Math.abs(fov / w.fov - 1) > 0.004 ? fov : null; // zooming in is fine
  look(w, 0);
  if (wide) camera.go({ fov: wide }, { seconds: 0, ms: time.ms });
  const { view } = camera;
  Object.assign(w, { at: time.ms, fov: wide ? w.fov : view.fov, last: [view.az, view.alt] });
}

// --- One after the other ------------------------------------------------------------------------------------------------------------------
function goOn(w) {
  const key = KINDS[w.next.i];
  w.next = key ? { i: w.next.i + 1, left: STAYS } : null;
  goingOn = true;
  choose({ through: key ?? 'all' });
  goingOn = false;
}

// --- What cosmic rays would sound like ----------------------------------------------------------------------------------------------------
const RATE = 24000;
let clicks = null;
/** A few short clicks, each a little different, as from a counter for radiation. */
const clicksOf = () =>
  Array.from({ length: 6 }, (_, k) => Float32Array.from({ length: 150 }, (_, i) => (Math.sin((2 * Math.PI * (1500 + 260 * k) * i) / RATE) * 0.6 + (Math.random() * 2 - 1) * 0.4) * Math.exp(-i / 22)));
function hush(w) {
  w.listens = false;
  scene.through.onRays = null;
}
async function listen() {
  const w = state.through;
  if (!w) return;
  if (w.listens) {
    hush(w);
    return changed();
  }
  radio.speaker();
  await Promise.race([radio.wake(), new Promise(done => setTimeout(done, 800))]).catch(() => {});
  if (state.through !== w) return;
  if (!radio.awake()) return toast('Your browser doesn’t let Afar play sound.');
  clicks ??= clicksOf();
  w.listens = true;
  scene.through.onRays = delays => {
    if (!document.hidden && radio.awake()) for (const s of delays) radio.play(clicks[Math.floor(Math.random() * clicks.length)], RATE, radio.now() + 0.03 + s, 0.22);
  };
  changed();
}

/** What the buttons do, by the second part of their name. */
export const ON_THROUGH = {
  midnight() {
    const w = state.through;
    if (w.key !== 'sun') return choose({ through: 'sun/midnight' });
    toMidnight(w);
  },
  now() {
    const w = state.through;
    goLive();
    Object.assign(w, { film: null, followed: true, noon: noonBefore(w.place, time.ms) });
    look(w, 2.2);
    changed();
  },
  /** Lie down, or stand up again. */
  pose() {
    const w = state.through;
    w.pose = scene.through.show.pose = w.pose === 'stands' ? 'lies' : 'stands';
    scene.touch();
    changed();
  },
  /** All kinds, one after the other. */
  each() {
    const w = state.through;
    w.next = w.next ? null : { i: 0, left: 0 };
    changed();
  },
  listen,
};
