// Another star in place of the Sun, over the visitor's own city: when to look, how to stand so that it fits, the films, and one star after the
// other. The numbers and colors are in ../suns.js, and scene/suns.js draws it.
import { state, scene, changed, narrow } from './state.js';
import { time, setTime, goLive, MIN, HOUR, DAY } from './time.js';
import { choose, fly } from './navigate.js';
import { KEYS, companionAt, farOf, halfOf, lampHeight, noonOf, riseOf, seenFrom, standsAt, swallows, wayTo } from '../suns.js';
import { AU, earth, lookToward, moon } from '../astro.js';
import { DEG, RAD, angle, clamp, lerp, mul, smooth, sub, unit } from '../math.js';
import { moment } from '../moment.js';

/** The ways to watch them: what comes after the name in the address. "warm" comes before that, for the place where it would be as warm as here. */
const WAYS = ['rise', 'noon', 'whole', 'night'];
const FIRST = 'arcturus';
/** How many seconds each gets when they come one after the other: long enough for the eyes to get used to it. */
const stays = () => (scene.calm ? 5 : 11);
/** Whether there are two places for it: where the Sun is, and where it would be as warm as here. */
export const moves = key => key !== 'hole' && key !== 'sun' && !swallows(key);
/** What a page is about: "proxima/warm/rise" is the star, whether we stand where it is warm, and the way it is watched. "all" is one after the other. */
export function readSuns(what) {
  const [key, ...more] = what.split('/');
  return key === 'all' ? { key: KEYS[0], warm: false, how: 'all' } : { key, warm: more[0] === 'warm' && moves(key), how: more.find(m => m !== 'warm' && (key !== 'hole' || m === 'noon')) ?? 'day' };
}
export const isSuns = (key, ...more) => (key === 'all' ? !more[0] : KEYS.includes(key) && more.filter(Boolean).every((m, i) => (i === 0 && m === 'warm') || (WAYS.includes(m) && i === more.filter(Boolean).length - 1)));
/** The address of the same star at another moment, or of another one at the same. */
export const wayOf = (key, warm, how = 'day') => [key, warm && moves(key) && 'warm', WAYS.includes(how) && (key !== 'hole' || how === 'noon') && how].filter(Boolean).join('/');

// --- When there is something to see -------------------------------------------------------------------------------------------------------
const found = new Map();
/** The next night in which something stands high up that passes the light on, or the second sun of Alpha Centauri: { ms, dir } or null. */
function nextNight(key, warm, place, from) {
  const half = halfOf(key, warm) * DEG;
  for (let t = from; t < from + 35 * DAY; t += 20 * MIN) {
    if (standsAt(place, t).el + half > -12) continue;
    const dir = lampOf(key, warm, t);
    if (lookToward(place, dir, t).el > 24 && (key === 'alpha' || angle(dir, wayTo(t)) > 125 * RAD)) return t;
  }
  return null;
}
/** What lights up its nights: the way to the Moon, or to the other sun of Alpha Centauri. */
export function lampOf(key, warm, ms) {
  if (key !== 'alpha') return unit(sub(moon(ms), earth(ms)));
  const { to, far } = companionAt(ms);
  return unit(sub(mul(to, far * AU), mul(earth(ms), farOf(key, warm))));
}
/** When to watch it from the visitor's place: { day, rise, noon, night }. */
export function momentsOf(key, warm) {
  const { place } = state,
    from = Math.floor(Date.now() / (HOUR / 2)) * (HOUR / 2),
    id = [key, warm, place.lat, place.lon, from].join();
  if (found.has(id)) return found.get(id);
  const now = Date.now(),
    m = { day: seenFrom(place, now), rise: key === 'hole' ? null : riseOf(key, warm, place, now), noon: noonOf(place, now), night: nextNight(key, warm, place, now) };
  found.set(id, m);
  return m;
}

// --- How to stand ------------------------------------------------------------------------------------------------------------------------
/** How much of the sky to show, in degrees from the top of the picture to its foot. The sky matters as much as the star, so there is always a lot of it. */
const lensFor = half => clamp(half * 4.1, 56, narrow() ? 100 : 80);
/** All of it in the picture, with some land below it as long as there is room for both. */
function standFor({ key, warm, how, chosen, day }, ms) {
  const { place } = state,
    half = halfOf(key, warm) * DEG,
    night = how === 'night',
    look = night ? lookToward(place, lampOf(key, warm, ms), ms) : standsAt(place, ms),
    size = night ? 0 : half,
    el = Math.max(look.el, -size / 2), // while it is down, look to where it will come up, or has gone
    fov = chosen ?? lensFor(size),
    both = (el + size) / 0.7, // to see the land and all of it at once
    apart = smooth(fov, fov * 1.15, both), // 1 once it is so high up that the land has no place in the picture
    top = el + size - 0.37 * fov, // or else its upper edge is out of the picture
    above = narrow() && size > 25 ? top : el - 0.13 * fov, // a little over the middle, because of what is written below
    alt = lerp(Math.max(top, Math.min(above, 0.33 * fov)), above, apart);
  // In a film of a whole day it goes all the way around in a minute. So look to where it stands highest, and from there only turn as far as it takes.
  const az = day ? day.az + day.swing * Math.sin(((ms - day.noon) / DAY) * 2 * Math.PI) : look.az;
  return { az: (az + 360) % 360, alt: clamp(alt, -3, 86), fov };
}
/** What such a film turns around: { noon, az, swing }, in degrees from the middle to where it comes up, with the sign that this takes. */
function dayFrom(place, noon) {
  const { az } = standsAt(place, noon),
    up = riseOf('sun', false, place, noon - 0.75 * DAY),
    off = up ? ((((standsAt(place, up.edge).az - az) % 360) + 540) % 360) - 180 : -90;
  return { noon, az, swing: -Math.sign(off || -1) * clamp(Math.abs(off) * 0.86, 20, 120) };
}

// --- What is shown -----------------------------------------------------------------------------------------------------------------------
/** What to write next to those that are easy to miss, and next to the second one of a pair. */
const NAMES = {
  hole: ['Black hole'],
  dwarf: ['Sirius B'],
  trappist: ['TRAPPIST-1'],
  proxima: ['Proxima Centauri'],
  eridani: ['Epsilon Eridani'],
  alpha: ['Rigil Kentaurus', 'Toliman'],
};
/** Put a star in the Sun's place. The one that is there gives way to it, `after` so many seconds. */
function put({ key, warm }, after = 0) {
  const { stars } = scene,
    [name, second] = NAMES[key] ?? [],
    was = stars.star ?? { key: 'sun', warm: false, used: 1 };
  if (stars.star && was.key === key && was.warm === warm) return;
  const same = was.key === key && was.warm === warm;
  stars.star = { key, warm, name, second, was: scene.calm || same ? null : { key: was.key, warm: was.warm, used: was.used }, since: moment() / 1000 + after, used: key === 'sun' ? 1 : 0, fresh: state.suns.fresh };
  scene.touch();
}
/** The films: from when to when, and how fast each goes. */
const FILMS = {
  rise({ rise: { edge, all } }) {
    const [from, to] = [edge - 6 * MIN, all + 35 * MIN];
    return { from, to, calm: all - edge > 3 * HOUR ? (edge + all) / 2 : all, pace: clamp((to - from) / 26e3, 40, 900) };
  },
  /** From the middle of one night to the middle of the next. */
  whole: ({ noon }) => ({ from: noon - DAY / 2, to: noon + DAY / 2, calm: noon, pace: DAY / 48e3 }),
};
/** Set the clock to what there is to watch. Without a film, that is just a moment from which it goes on. */
function setClock(w) {
  const m = momentsOf(w.key, w.warm),
    { how } = w;
  w.film = null;
  w.base = Date.now();
  if (how === 'whole') w.day = dayFrom(w.place, m.noon);
  if (FILMS[how] && (how !== 'rise' || m.rise)) {
    const film = FILMS[how](m);
    if (scene.calm) return setTime((w.base = film.calm), 1, null, 'suns');
    w.film = film;
    return setTime(film.from, 20, film.to, 'suns', () => (scene.camera.flying ? 20 : film.pace));
  }
  if (how === 'rise' || (how === 'night' && !m.night)) w.how = 'day'; // it can't be seen from here
  const at = w.how === 'night' ? m.night : w.how === 'noon' ? m.noon : m.day;
  if (at > Date.now() + MIN) setTime((w.base = at), 1, null, 'suns');
  else goLive();
}
/** Open one of them. Whoever goes from one to the next stays at the same moment, so that only the star changes. */
export function showSuns(what) {
  const { key, warm, how } = readSuns(what),
    { place } = state,
    was = state.suns,
    there = was && scene.camera.view.mode === 'ground',
    same = there && was.how === how && was.place === place && !FILMS[how] && how !== 'night', // from another city it may be below the horizon now
    w = (state.suns = { what, key, warm: warm || swallows(key), how, place, base: was?.base ?? Date.now(), fresh: was?.fresh ?? false, followed: true, chosen: null, film: null, day: null, play: how === 'all' ? { left: stays() + (there ? 0 : 3), over: false } : null });
  if (!same && !(there && how === 'day' && was.how === 'all' && was.place === place)) setClock(w);
  put(w, there || w.film || w.how === 'night' ? 0 : 3.9); // the Sun is there for a moment first
  fly({ mode: 'ground', place: null, ...standFor(w, w.film?.from ?? time.ms) }, there && !w.film ? 1.6 : 3);
}
/** Back to the Sun, and to today. A star or a planet in the same sky can be opened while the other one stays there. */
export function leaveSuns(kind) {
  if (!state.suns || kind === 'suns') return;
  if (kind === 'spot' && state.view === 'ground') return;
  state.suns = scene.stars.star = null;
  document.body.classList.remove('glaring');
  scene.touch();
}

/** The next one, when they come one after the other. At the last it is over. */
function goOn(w) {
  const next = KEYS[KEYS.indexOf(w.key) + 1];
  if (!next) {
    w.play.over = true;
    return changed();
  }
  Object.assign(w, { key: next, warm: swallows(next), at: null, fov: null, chosen: null }); // each has a lens of its own
  w.play.left = stays();
  put(w);
  fly(standFor(w, time.ms), 1.5);
  changed();
}
/** Once a frame: keep it in the picture until someone drags that. `fingers` is how many are on it. */
export function followSuns(dt, fingers) {
  const w = state.suns,
    { camera, stars } = scene;
  if (!w) return;
  if (w.glaring !== stars.glaring) document.body.classList.toggle('glaring', (w.glaring = stars.glaring));
  if (state.pick && !state.pick.suns) return;
  // What the page says goes with one star giving way to the next, and with the eyes getting used to it.
  const stage = `${stars.star?.was ? 'going' : ''}${(stars.star?.used ?? 1) > 0.35}`;
  if (w.stage !== stage) {
    if (w.stage) changed();
    w.stage = stage;
  }
  if (w.film && !time.rate && !time.until && time.borrowed === 'suns') {
    // The film is over, so the clock goes on at its own pace.
    w.film = null;
    w.base = time.ms;
    setTime(time.ms, 1, null, 'suns');
    changed();
  }
  if (w.play && !w.play.over && !w.play.paused && !fingers && !stars.star?.was && (w.play.left -= dt) < 0) goOn(w);
  if (!w.followed || camera.flying || state.holding || state.street?.pose || camera.view.mode !== 'ground') return;
  const { az, alt, fov } = camera.view;
  if (fingers === 1) {
    if (w.last && Math.hypot(((az - w.last[0] + 540) % 360) - 180, alt - w.last[1]) > fov * 0.015) w.followed = false;
    return;
  }
  if (w.fov && Math.abs(fov / w.fov - 1) > 0.004) w.chosen = fov; // zooming in is fine
  if (w.at && Math.abs(time.ms - w.at) < 15e3 && w.fov === fov) return; // it has hardly moved
  camera.go(standFor(w, time.ms), { seconds: 0, ms: time.ms });
  const { view } = camera;
  Object.assign(w, { at: time.ms, fov: view.fov, last: [view.az, view.alt] });
}
/** How high what is up of it stands, in degrees, and whether it is up at all. */
export function heightNow({ key, warm, place } = state.suns) {
  const { el } = standsAt(place, time.ms),
    half = halfOf(key, warm);
  return { el, up: el > -half * DEG, lamp: lampHeight(el * RAD, half) * DEG };
}
/** What the buttons do, by the second part of their name. */
export const ON_SUNS = {
  open: (key = FIRST) => choose({ suns: key }),
  /** Whether the eyes stay as they are at first glance, or get used to the light. */
  eyes(how) {
    const fresh = how === 'first';
    state.suns.fresh = fresh;
    if (scene.stars.star) scene.stars.star.fresh = fresh;
    scene.touch();
    changed();
  },
  pause() {
    const { play } = state.suns;
    play.paused = !play.paused;
    changed();
  },
  /** By the real clock. */
  now() {
    const w = state.suns;
    goLive();
    Object.assign(w, { base: Date.now(), how: 'day', film: null, followed: true, chosen: null });
    fly({ mode: 'ground', place: null, ...standFor(w, time.ms) }, 1.6);
    changed();
  },
};
