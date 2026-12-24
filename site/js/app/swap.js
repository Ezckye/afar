// Another world in place of the Moon, over the visitor's own city: when to look up, how to stand so that it fits, the ways to watch it, and one
// world after the other. The numbers are in ../swap.js, and scene/worlds.js draws it.
import { state, scene, changed, narrow, toast, $ } from './state.js';
import { time, clock, setTime, goLive, MIN, HOUR, DAY } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { togglePhone } from './phone.js';
import { RINGS, STANDINS, fullOver, hidesSun, newMoons, riseOf, seenFrom, sizeOf, standsAt, wideAt } from '../swap.js';
import { UPS, anglesOf } from '../camera.js';
import { earth, lookToward, moon } from '../astro.js';
import { DEG, RAD, add, clamp, cross, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';

/** Which worlds there are, from the narrowest to the widest, and the ways to watch them: what comes after the name in the address. */
export const KEYS = Object.keys(STANDINS);
const WAYS = ['rise', 'full', 'sun', 'outside'];
const FIRST = 'jupiter';
/** How many seconds each gets when they come one after the other, once it is there. Without any motion between them it takes longer to see what is new. */
const stays = () => (scene.calm ? 4.5 : 2);
/** What a page is about: "jupiter/rise" is the world, and the way it is watched. "all" is one after the other. */
export function readSwap(what) {
  const [key, how = 'night'] = what.split('/');
  return key === 'all' ? { key: KEYS[0], how: 'all' } : { key, how };
}
export const isSwap = (key, how) => (key === 'all' && !how) || (KEYS.includes(key) && (!how || WAYS.includes(how)));

// --- When there is something to see -------------------------------------------------------------------------------------------------------
const found = new Map(),
  /** The new Moons of the coming year. */
  ahead = { from: 0, list: [] };
/** One more new Moon to look at. Returns whether that settles it. */
function lookOn(key, place, m) {
  const dark = m.left.shift();
  m.sun = dark === undefined ? false : hidesSun(key, place, dark, m.from);
  return m.sun !== null;
}
/**
 * When to watch it from the visitor's place: { night, rise, full, sun }. `sun` is when it covers the Sun there. That takes a while to find, so it is null
 * until it is known, and false if there is nothing to see within a year.
 */
export function momentsOf(key) {
  const { place } = state,
    from = Math.floor(Date.now() / (HOUR / 2)) * (HOUR / 2),
    id = [key, place.lat, place.lon, from].join();
  if (found.has(id)) return found.get(id);
  if (ahead.from < from - DAY) Object.assign(ahead, { from, list: newMoons(from) });
  const m = { from, night: seenFrom(place, Date.now()), rise: riseOf(key, place, Date.now()), full: fullOver(place, from), sun: null, left: [...ahead.list] };
  found.set(id, m);
  if (key === 'hole') m.sun = false;
  const next = () => {
    if (m.sun === null) lookOn(key, place, m) ? changed() : setTimeout(next, 30);
  };
  setTimeout(next, 400);
  return m;
}
/** The same when nobody can wait for it. */
function sunOf(key) {
  const m = momentsOf(key);
  while (m.sun === null) lookOn(key, state.place, m);
  return m.sun;
}
/** Whether it is up there right now, by the real clock. */
export const upNow = () => standsAt(state.place, Date.now()).el > 0;

// --- How to stand ------------------------------------------------------------------------------------------------------------------------
/** From its middle to its edge as wide as it looks, with rings, in degrees. */
const halfOf = key => {
  const half = wideAt(sizeOf(key)) / 2;
  return key === 'saturn' ? Math.asin(Math.sin(half * RAD) * RINGS) * DEG * 0.92 : half;
};
/**
 * How much of the sky to show, in degrees from the top of the picture to its foot. The wider a world is, the more room it takes up, but not in
 * proportion: next to Jupiter, Pluto would only be a dot.
 */
function lensFor(half) {
  const share = lerp(0.055, 0.42, clamp(Math.log(half / 0.18) / Math.log(10.7 / 0.18), 0, 1.3)),
    across = narrow() ? 2 * Math.atan(Math.tan((half * RAD) / 0.8) * ($('#view').clientHeight / $('#view').clientWidth)) * DEG : 0; // a phone has less room at the sides
  return clamp(Math.max((2 * half) / share, across), 6, narrow() ? 88 : 74);
}
/** All of it in the picture, with some land below it as long as there is room for both. */
function standFor({ key, chosen }, ms, how) {
  const look = standsAt(state.place, ms),
    half = halfOf(key),
    el = Math.max(look.el, -half / 2), // while it is down, look to where it will come up, or has gone
    least = Math.max(lensFor(half), key === 'hole' ? 20 : how === 'rise' ? 15 : 0), // the hills, and the sky by itself, are too plain to go closer
    both = (el + half) / 0.7, // to see the land and all of it at once
    most = chosen ?? Math.min(1.8 * least, 84),
    apart = smooth(most, most * 1.15, both), // 1 once it is so high up that the land has no place in the picture
    fov = chosen ?? lerp(Math.max(both, least), least, apart),
    above = el - 0.13 * fov, // a little over the middle, because of what is written below
    alt = lerp(Math.max(el + half - 0.37 * fov, Math.min(above, 0.33 * fov)), above, apart);
  let { az } = look;
  if (how === 'sun') {
    // Halfway between its middle and the Sun, which stands at its edge.
    const sun = lookToward(state.place, unit(mul(earth(ms), -1)), ms);
    az += (((sun.az - az + 540) % 360) - 180) * 0.4;
  }
  return { az: (az + 360) % 360, alt: clamp(alt, -3, 86), fov };
}
/** From the side of the Sun, far enough away that the Earth and what goes around it fit in the picture. */
function standOutside({ key }) {
  const { ms } = time,
    way = sub(moon(ms), earth(ms)),
    along = unit(way),
    sun = unit(mul(earth(ms), -1)),
    side = sub(sun, mul(along, dot(sun, along))),
    from = unit(add(len(side) > 0.08 ? unit(side) : unit(cross(along, UPS.sun)), mul(UPS.sun, 0.28))),
    { clientHeight: h } = $('#view'),
    small = narrow(),
    reach = len(way) / 2 + sizeOf(key) * (key === 'saturn' ? RINGS : 1), // from the middle to the farther edge
    room = small ? 0.63 : $('#card').getBoundingClientRect().left / h, // how much wider than high it is where nothing covers it
    onRight = dot(along, cross(UPS.sun, from)) > 0; // the one that is not the Earth stands higher
  return { mode: 'world', focus: 'half:moon', up: 'sun', fov: 42, dist: (reach * 1.14) / (Math.tan(21 * RAD) * Math.max(0.55, room)), ...anglesOf(UPS.sun, from), k: 0.42, aside: 1, roll: (onRight ? 1 : -1) * (small ? 58 : 14) };
}

// --- What is shown -----------------------------------------------------------------------------------------------------------------------
/** Put a world in the Moon's place. The one that is there gives way to it, `after` so many seconds. */
function put(key, after = 0) {
  const { worlds } = scene,
    was = worlds.instead,
    before = was?.key ?? 'moon';
  if (was && before === key) return;
  worlds.instead = { key, was: scene.calm || before === key ? null : before, from: was?.now, since: performance.now() / 1000 + after, beside: state.swap.beside };
  scene.touch();
}
/** A film of what happens around a moment: from when to when, and how fast it goes at each. */
const FILMS = {
  rise: ({ rise: { edge, all } }) => ({ from: edge - 4 * MIN, to: all + 35 * MIN, calm: all + 20 * MIN, pace: () => clamp((all - edge + 39 * MIN) / 24e3, 40, 400) }),
  /** Fast at first, and slowly while the last or the first of the Sun is there. */
  sun: ({ sun: { ms, ends } }) => ({ from: ms - (ends ? 14 : 78) * MIN, to: ms + (ends ? 78 : 14) * MIN, calm: ms + (ends ? 25 : -25) * MIN, pace: t => clamp(Math.abs(ms - t) / 4000, 40, 420) }),
};
/** Set the clock to what there is to watch. Without a film, that is just a moment from which it goes on. */
function setClock(w) {
  const { key, how } = w,
    make = FILMS[how],
    m = make && (how === 'sun' ? { sun: sunOf(key) } : momentsOf(key));
  w.film = null;
  w.base = Date.now();
  if (m?.[how]) {
    const film = make(m);
    if (scene.calm) return setTime((w.base = film.calm), 1, null, 'swap');
    w.film = film;
    return setTime(film.from, 20, film.to, 'swap', ms => (scene.camera.flying ? 20 : film.pace(ms)));
  }
  if (make) w.how = 'night'; // it can't be seen from here
  const at = how === 'full' ? momentsOf(key).full : (momentsOf(key).night ?? Date.now());
  if (at > Date.now() + MIN) setTime((w.base = at), 1, null, 'swap');
  else goLive();
}
/** Open one of them. Whoever goes from one to the next stays at the same moment, so that only the world changes and not the sky. */
export function showSwap(what) {
  const { key, how } = readSwap(what),
    { place } = state,
    was = state.swap,
    there = was && scene.camera.view.mode === (how === 'outside' ? 'world' : 'ground'),
    same = there && was.how === how && was.place === place && !FILMS[how], // from another city it may be below the horizon now
    w = (state.swap = { what, key, how, place, beside: was?.beside ?? true, base: was?.base ?? Date.now(), followed: true, chosen: null, film: null, play: how === 'all' ? { left: stays() + (there ? 0 : 3), over: false } : null });
  if (how === 'outside') {
    if (!was) goLive();
    else if (was.film) setTime(time.ms, 1, null, 'swap');
    put(key);
    return fly(standOutside(w), there ? 1.6 : 4);
  }
  if (!same && !(there && how === 'night' && was.how === 'all' && was.place === place)) setClock(w);
  put(key, there || w.film ? 0 : 3.9); // the Moon is there for a moment first, as it really looks
  fly({ mode: 'ground', place: null, ...standFor(w, w.film?.from ?? time.ms, w.how) }, there && !w.film ? 1.6 : 3);
}
/** Back to the Moon, and to today. A star or a planet in the same sky can be opened while the other world stays there. */
export function leaveSwap(kind, value) {
  const { swap } = state;
  if (!swap || kind === 'swap') return;
  if (kind === 'spot' && state.view === 'ground' && !['moon', swap.key].includes(value.key)) return;
  state.swap = scene.worlds.instead = null;
  scene.touch();
}

/** The next one, when they come one after the other. At the last it is over. */
function goOn(w) {
  const next = KEYS[KEYS.indexOf(w.key) + 1];
  if (!next || next === 'hole') {
    w.play.over = true;
    return changed();
  }
  Object.assign(w, { key: next, at: null, fov: null, chosen: null }); // each has a lens of its own
  w.play.left = stays();
  put(next);
  const then = KEYS[KEYS.indexOf(next) + 1];
  if (then) scene.worlds.dressed(then); // asks for its map, so that it is here by then
  fly(standFor(w, time.ms), 1.5);
  changed();
}
/** Once a frame: keep it in the picture until someone drags that. `fingers` is how many are on it. */
export function followSwap(dt, fingers) {
  const w = state.swap,
    { camera } = scene;
  if (!w || (state.pick && !state.pick.swap)) return;
  const busy = !!scene.worlds.instead?.was; // one is giving way to the next, and what the page says goes with it
  if (w.busy && !busy) changed();
  w.busy = busy;
  if (w.film && !time.rate && !time.until && time.borrowed === 'swap') {
    // The film is over, so the clock goes on at its own pace.
    w.film = null;
    w.base = time.ms;
    setTime(time.ms, 1, null, 'swap');
    changed();
  }
  if (w.play && !w.play.over && !w.play.paused && !fingers && !busy && (w.play.left -= dt) < 0) goOn(w);
  if (!w.followed || w.how === 'outside' || camera.flying || state.holding || camera.view.mode !== 'ground') return;
  const { az, alt, fov } = camera.view;
  if (fingers === 1) {
    if (w.last && Math.hypot(((az - w.last[0] + 540) % 360) - 180, alt - w.last[1]) > fov * 0.015) w.followed = false;
    return;
  }
  if (w.fov && Math.abs(fov / w.fov - 1) > 0.004) w.chosen = fov; // zooming in is fine
  if (w.at && Math.abs(time.ms - w.at) < 15e3 && w.fov === fov) return; // it has hardly moved
  camera.go(standFor(w, time.ms, w.how), { seconds: 0, ms: time.ms });
  const { view } = camera;
  Object.assign(w, { at: time.ms, fov: view.fov, last: [view.az, view.alt] });
}
/** What the buttons do, by the second part of their name. */
export const ON_SWAP = {
  open: (key = FIRST, how) => choose({ swap: how ? `${key}/${how}` : key }),
  /** The Moon itself, as a small one next to it. */
  beside() {
    const { swap } = state;
    swap.beside = !swap.beside;
    if (scene.worlds.instead) scene.worlds.instead.beside = swap.beside;
    scene.touch();
    changed();
  },
  pause() {
    const { play } = state.swap;
    play.paused = !play.paused;
    changed();
  },
  /** By the real clock, if it is up. */
  now() {
    const w = state.swap;
    if (!upNow()) {
      const { rise } = momentsOf(w.key);
      return toast(rise ? `It is below the horizon now. It comes up ${clock.soon(rise.edge)}.` : 'It is below the horizon now.');
    }
    goLive();
    Object.assign(w, { base: Date.now(), how: w.how === 'outside' ? 'outside' : 'night', film: null, followed: true, chosen: null });
    if (w.how === 'night') fly({ mode: 'ground', place: null, ...standFor(w, time.ms) }, 1.6);
    changed();
  },
  /** With the phone held up to where the Moon really is. */
  hold() {
    if (!state.holding) {
      ON_SWAP.now();
      if (narrow()) openCard(false); // the sky needs the room
    }
    if (state.holding || upNow()) togglePhone();
  },
};
