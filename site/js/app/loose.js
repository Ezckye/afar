// The page on which gravity lets go of the visitor, and of nobody else. One stands on a meadow in one's own city until somebody presses the button, and then rises, slowly at first, with the wind and the clouds
// of this hour. Two more films show it from outside, and a whole year of it. The sums are in ../loose.js, and scene/loose.js and scene/adrift.js draw it.
import { aspect, changed, inClip, named, narrow, onChange, scene, state, $ } from './state.js';
import { clock, setTime, showSpeeds, time } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { shortly } from './sunless.js';
import { live } from '../feeds.js';
import { layOut, sizeOf } from '../aloft.js';
import { EARTH_R } from '../astro.js';
import { standsAt } from '../suns.js';
import { standsAt as moonStands } from '../swap.js';
import { stepAt } from '../walk.js';
import { downAt } from '../scene/loose.js';
import { turnedAt, turnedWay } from '../scene/adrift.js';
import { CALM, DAY, TO_MOON, filmOf, heightAt, highIn, letGo, looseWhat, placeAt, readLoose, returnsFor, stageAt, stagesHere, stagesOutside, stagesYear, thingsFor, when, windAt, yearOf } from '../loose.js';
import { DEG, RAD, add, clamp, dot, lerp, mul, smooth } from '../math.js';
import { distance } from '../words.js';

/** Seconds from one moment on the strip to another. */
const GLIDES = 1.6,
  FOV = 42,
  /** How close the camera is to you while you still stand there, and later, in km. */
  CLOSE = 0.0046,
  AWAY = 0.0062,
  /** How far to the side of you it has the Sun behind it, in degrees, and how far around you it goes in the course of the film. */
  ASIDE = 38,
  ROUND = 48,
  SLOPE = 2 * Math.tan((FOV / 2) * RAD);

// --- The weather -----------------------------------------------------------------------------------------------------------------------------------
const airs = new Map();
/** The wind and the clouds over a place at this hour, see airFrom(), or null if nobody says. */
function airOver(place) {
  const id = [place.lat.toFixed(1), place.lon.toFixed(1), Math.floor(Date.now() / 36e5)].join();
  if (!airs.has(id)) {
    const asked = live.winds(place).catch(() => {
      airs.delete(id); // and ask again next time
      return null;
    });
    airs.set(id, asked);
  }
  return airs.get(id);
}
/** Which way the light comes from, as [north, east]: from the Sun, and at night from the Moon, if it is up. The longer that is, the lower it stands. */
function lightFrom(at, ms) {
  const sun = standsAt(at, ms),
    moon = moonStands(at, ms),
    day = smooth(-14, -2, sun.el),
    night = (1 - day) * smooth(0, 10, moon.el);
  return [Math.cos, Math.sin].map(f => day * Math.cos(sun.el * RAD) * f(sun.az * RAD) + night * Math.cos(moon.el * RAD) * f(moon.az * RAD));
}
/** Which way the camera looks, in degrees from north: with the light behind it and to one side. Where that comes from right above or below you, the camera keeps to where it was at the start. */
function faceAt({ off, place }, at, t) {
  const first = lightFrom(place, off),
    much = Math.hypot(...first),
    [n, e] = lightFrom(at, off + t * 1000).map((v, i) => v + 0.12 * (much > 0.02 ? first[i] / much : 1 - i));
  return (Math.atan2(e, n) * DEG + 180 - ASIDE + 360) % 360;
}
/** The clouds of this hour, laid out so that there is something to see: { low, top, cover, wide, start, wind }, in meters and seconds. */
function cloudsFor(w) {
  const { air, path, place, off } = w;
  if (!air?.cloud) return null;
  const { low, top, cover } = air.cloud,
    middle = (low + top) / 2,
    t = when(path, middle),
    cloud = { low: low * 1e3, top: top * 1e3, cover, wide: sizeOf(air.cloud) * 1e3 },
    wind = windAt(air.winds, middle).map(x => x * 1e3),
    { az, el } = standsAt(place, off),
    face = faceAt(w, place, 0);
  const start = layOut(cloud, {
    passes: placeAt(path, t).aside.map((x, i) => x * 1e3 - wind[i] * t),
    face,
    sunny: el > 3 ? [Math.sin, Math.cos].map(f => f(az * RAD) / Math.tan(el * RAD)) : null,
  });
  return { ...cloud, start, wind };
}

// --- What is shown -------------------------------------------------------------------------------------------------------------------------------
/** All that a film goes by. */
function plan(w) {
  const { way, place, off, air } = w;
  if (way === 'year') {
    const { path } = w;
    Object.assign(path, { turned: (path.turned ??= turnedWay(path)), year: (path.year ??= yearOf(path)) });
    w.off = path.ms;
    w.stages = stagesYear(path);
    w.film = filmOf(w.stages, { real: false, most: path.seconds });
    w.boxes = null;
    return;
  }
  w.path = letGo({ place, ms: off, winds: air?.winds ?? CALM, days: 32 });
  w.cloud = way === 'here' ? cloudsFor(w) : null;
  w.stages = way === 'here' ? stagesHere(w.path, air?.cloud) : stagesOutside(w.path);
  w.film = filmOf(w.stages, { real: way === 'here', most: w.path.seconds });
  w.things = thingsFor(w.path, air?.cloud);
}
export function showLoose(what) {
  const { way, now, at } = readLoose(what) ?? readLoose(''),
    { place } = state,
    was = state.loose;
  if (!known.about?.loose) learn().then(() => known.about?.loose && state.loose && changed());
  if (was && was.way === way && was.place === place && was.now === now) {
    was.what = what;
    if (at !== null) glideTo(was, at);
    else if (way === 'here') stand(was);
    else if (!scene.calm && !was.looking) startOver(was);
    return;
  }
  const w = (state.loose = { what, way, now, place, off: Date.now(), air: was?.place === place ? was.air : undefined, u: 0, t: 0, runs: at === null && way !== 'here' && !scene.calm, over: false, filmed: false, glide: null, ready: false, stage: null, wish: at });
  if (was?.way !== way) leaveScenes();
  if (way !== 'here') document.body.classList.remove('lifting', 'glaring');
  if (way === 'year') {
    const kept = was?.place === place ? was.returns : null;
    w.returns = kept ?? { list: [], search: returnsFor({ place, from: w.off }) };
    w.looking = !now && !w.returns.list.length && !!w.returns.search;
    w.path = (now ? null : w.returns.list[0]) ?? letGo({ place, ms: w.off, days: 420 });
  } else if (w.air === undefined)
    airOver(place).then(air => {
      if (state.loose !== w) return;
      w.air = air;
      // Whoever is on the way up already stays in still air. That is better than clouds out of nowhere.
      if (w.runs && w.t > 5 && way === 'here') w.late = true;
      else {
        const { t } = w;
        plan(w);
        w.u = w.film.when(t);
        show(w);
      }
      changed();
    });
  plan(w);
  if (at !== null) w.u = w.film.when(at);
  w.over = w.u >= w.film.long - 0.01;
  setTime(w.off, 0, null, 'loose');
  show(w);
  fly(viewOf(w), was ? 2.4 : 3.2);
  scene.touch();
}
/** Tell the picture and the clock how late it is. */
function show(w) {
  const { way, path, off } = w;
  w.t = w.film.at(w.u);
  w.stage = stageAt(w.stages, w.t);
  time.ms = off + w.t * 1000;
  if (way === 'here') {
    const at = placeAt(path, w.t),
      { cloud } = w;
    w.high = at.high;
    const { el } = standsAt(at, time.ms);
    document.body.classList.toggle('lifting', at.high < 60 && el < -4); // there are the lamps of a city behind the words
    document.body.classList.toggle('glaring', !!cloud && el > 0 && at.high < 24 && at.high * 1e3 > cloud.low * 0.8); // or white clouds
    scene.loose.show = {
      at,
      face: faceAt(w, at, w.t),
      gone: scene.calm && w.t > 3 ? 9 : w.u,
      cloud: cloud && { ...cloud, moved: cloud.start.map((x, i) => x - cloud.wind[i] * w.t) },
      ladder: scene.loose.show?.ladder ?? null,
      things: w.things,
      goTo: h => ({ loose: looseWhat({ at: when(path, h) }) }),
    };
    return;
  }
  w.high = heightAt(path, w.t);
  const at = way === 'year' ? turnedAt(path, w.t) : null;
  scene.adrift.show = {
    way: path,
    t: w.t,
    at,
    mid: way === 'year' ? yearAt(w).mid : outAt(w, w.t).mid,
    year: way === 'year' ? path.turned : null,
    city: w.place.name,
    you: w.high < (way === 'year' ? 2000 : 0.5) ? 'You' : way === 'year' ? `You\n${distance(w.high)}` : `You\n${highIn(w.high)} up`,
    marks: way === 'year' ? MONTHS : null,
  };
}
const MONTHS = Array.from({ length: 13 }, (_, i) => [((i + 1) * 365.25 * DAY) / 12, i === 0 ? '1 month' : `${i + 1} months`]);
/** Whoever goes on to another picture flies there from where the last one was. */
function leaveScenes() {
  scene.loose.leave(time.ms);
  scene.adrift.leave(time.ms);
}

// --- Where to watch from -------------------------------------------------------------------------------------------------------------------------
/** From which side one sees the Earth turn, in degrees: from so far east of where you let go, and from so high above the equator, on your side of it. */
const EAST = 38,
  HIGH = 56;
/** How much of the foot of the picture the words and the bar need, as a share of its height. Beside you it is more, because your feet are below the middle. */
export const underLoose = small => (state.loose.way === 'here' ? 0.34 : small ? 0.3 : state.loose.way === 'year' ? 0.26 : 0.2);
/**
 * How much room there is around the middle of the open part of the picture, as shares of its height: { x, wide, high }. `x` is how far to the right the best place for something is, because the sentence stands at
 * the left, and `wide` and `high` are half of the space.
 */
function roomHere() {
  const wide = aspect(),
    small = narrow();
  if (inClip()) return wide > 1.2 ? { x: 0.16, wide: 0.27 * wide, high: 0.3 } : { x: 0, wide: 0.4 * wide, high: 0.26 };
  const high = (1 - underLoose(small)) / 2 - (small ? 110 : 84) / $('#view').clientHeight; // up to the menu
  return small ? { x: -0.03, wide: 0.41 * wide, high } : { x: 0.045 * wide, wide: 0.2 * wide, high };
}
/** The larger one, but without a kink where they change places. */
const larger = (a, b) => (a + b + Math.hypot(a - b, 0.4 * EARTH_R)) / 2;
/**
 * Where the camera has to look, and from how far away, so that there is room for all of the Earth and for you: { mid, dist }, in km from the middle of the Earth. `p` is where you are, `lon` and `lat` the side from
 * which it looks, both in the axes of the picture.
 */
function bothIn(p, lon, lat) {
  const [c, s, cb, sb] = [Math.cos(lon * RAD), Math.sin(lon * RAD), Math.cos(lat * RAD), Math.sin(lat * RAD)],
    [right, up, toward] = [[-s, c, 0], [-sb * c, -sb * s, cb], [cb * c, cb * s, sb]], // prettier-ignore
    [a, b, near] = [right, up, toward].map(v => dot(p, v)),
    room = roomHere();
  let [mx, my, dist] = [0, 0, EARTH_R / room.high / SLOPE];
  for (let i = 0; i < 5; i++) {
    // What is closer to the camera is farther out on the picture.
    const k = 1 / (1 - Math.min(0.7, near / dist)),
      [px, py] = [mx + (a - mx) * k, my + (b - my) * k],
      [left, top] = [-larger(EARTH_R, -px), larger(EARTH_R, py)],
      [end, low] = [larger(EARTH_R, px), -larger(EARTH_R, -py)];
    dist = Math.max((end - left) / 2 / room.wide, (top - low) / 2 / room.high) / SLOPE;
    [mx, my] = [(left + end) / 2 - room.x * dist * SLOPE, (top + low) / 2];
  }
  return { mid: add(mul(right, mx), mul(up, my)), dist };
}
/** The view from outside: { lon, lat, mid, dist }. */
function outAt({ path, place }, t) {
  const [x, y] = path.steps[0].p,
    lon = Math.atan2(y, x) * DEG + EAST,
    lat = place.lat < 0 ? -HIGH : HIGH;
  return { lon, lat, ...bothIn(stepAt(path, t).p, lon, lat) };
}
/** How much of a picture of the year is taken up so far, in km: { mid, dist }, the middle of it, and how far away one has to be to see all of it beside the words. */
function boxAt(w, t = w.t) {
  const { path, film } = w,
    small = narrow(),
    clip = inClip(),
    shape = `${clip} ${aspect().toFixed(2)}`;
  if (w.boxes?.shape !== shape) {
    // From the start to each step, with the way of the Moon around the Earth
    let [low, high] = [[-1, -1], [1, 1]].map(v => v.map(x => x * 1.1 * TO_MOON)),
      list = [];
    const last = film.at(film.long);
    for (const { t: s, p } of path.turned) {
      if (s > last + DAY) break;
      low = low.map((v, i) => Math.min(v, p[i]));
      high = high.map((v, i) => Math.max(v, p[i]));
      list.push({ t: s, low, high });
    }
    w.boxes = { shape, list };
  }
  const { list } = w.boxes,
    ahead = 1.12 * t + 6 * DAY, // so that you are never at the very edge
    i = clamp(list.findIndex(b => b.t >= ahead), -1, list.length - 1), // prettier-ignore
    b = i < 0 ? list.at(-1) : list[i],
    a = i > 0 ? list[i - 1] : b,
    x = b === a ? 1 : clamp((ahead - a.t) / (b.t - a.t)),
    [low, high] = ['low', 'high'].map(key => a[key].map((v, k) => lerp(v, b[key][k], x))),
    room = { x: clip || small ? 0 : 0.045 * aspect(), wide: (clip ? 0.4 : small ? 0.38 : 0.255) * aspect(), high: clip ? 0.26 : small ? 0.18 : 0.21 },
    [sunward, along] = [0, 1].map(k => (high[k] - low[k]) / 2),
    [wide, tall] = small ? [sunward, along] : [along, sunward], // see sideOf()
    dist = Math.max(wide / room.wide, (tall / room.high) * Math.sin(OVER * RAD)) / SLOPE;
  return { mid: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2 - room.x * dist * SLOPE * (sideOf(w) ? -1 : 1), 0], dist };
}
/** From how high above the way of the Earth one looks down on a year. */
const OVER = 64;
/** The same, but when the Earth comes back one is right there: { mid, dist }. */
function yearAt(w, t = w.t) {
  const all = boxAt(w, t),
    back = w.path.meets?.t,
    close = back ? smooth(back - 26 * DAY, back - 2 * DAY, t) : 0;
  if (!close) return all;
  const near = bothIn(turnedAt(w.path, t), sideOf(w), OVER),
    dist = Math.max(near.dist, Math.exp(lerp(Math.log(all.dist), Math.log(near.dist), close))),
    still = (dist - near.dist) / (all.dist - near.dist); // so that one point of the picture stays where it is all the while, and nothing slides out of it
  return { mid: near.mid.map((v, i) => lerp(v, all.mid[i], still)), dist };
}
/** From which side one looks at it. On a wide picture your way leads to the right, and on a phone down or up. */
const sideOf = w => (narrow() || !w.boxes ? 90 : w.boxes.list.at(-1).high[1] + w.boxes.list.at(-1).low[1] > 0 ? 0 : 180);
function viewOf(w, u = w.u) {
  const { way, path, film } = w,
    t = film.at(u),
    all = { mode: 'world', fov: FOV, k: 1, aside: 1, roll: 0, turn: 0, tilt: 0, inside: false };
  if (way === 'here') {
    const { you } = scene.loose; // on a wide picture you stand a little to the right, or your feet would be behind the words
    return { ...all, aside: narrow() ? 1 : 0.6, focus: you, up: you, lon: -8 + ROUND * smooth(0, film.long, u), lat: downAt(heightAt(path, t)), dist: lerp(CLOSE, AWAY, smooth(2, 13, u)) * (narrow() ? 1.3 : 1) };
  }
  const { focus } = scene.adrift;
  if (way === 'year') {
    const { dist } = yearAt(w, t);
    return { ...all, focus, up: focus, lon: sideOf(w), lat: OVER, dist };
  }
  const { lon, lat, dist } = outAt(w, t);
  return { ...all, focus, up: focus, lon, lat, dist };
}
/** From one direction to another, in degrees, the short way around. */
const apart = (to, from) => ((((to - from) % 360) + 540) % 360) - 180;
/** Be at that second of the film. The picture goes with it. Whoever has turned it goes on looking from where they look. */
function goTo(w, u) {
  const { camera } = scene,
    before = viewOf(w);
  w.u = clamp(u, 0, w.film.long);
  show(w);
  scene.touch();
  const { view } = camera,
    now = viewOf(w);
  if (inClip()) return fly(now, 0); // a clip has its own shape
  if (camera.flying || view.focus !== now.focus) return;
  camera.circle(apart(now.lon, before.lon), (view.dist * now.dist) / before.dist, now.lat - before.lat);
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
/** Back on the ground. By then there may be other weather. */
function stand(w) {
  Object.assign(w, { u: 0, runs: false, over: false, filmed: false, glide: null });
  if (w.late) {
    w.late = false;
    plan(w);
  }
  show(w);
  fly(viewOf(w), 1.6);
  scene.touch();
}
/** The button. */
function begin(w) {
  if (scene.calm) return glideTo(w, w.stages[1][2]);
  Object.assign(w, { u: 0, runs: true, over: false, filmed: false, glide: null });
  show(w);
}
/** Whether you still stand there, because nobody has pressed the button. */
export const stands = w => w.way === 'here' && w.u === 0 && !w.runs;
/** Look for the moment that brings the Earth back, a little with every frame. */
function look(w) {
  const { returns } = w;
  if (!returns?.search) return;
  const until = performance.now() + 24;
  do {
    const { value, done } = returns.search.next();
    if (value) returns.list.push(value);
    if (done) returns.search = null;
    if (value || done) {
      if (w.looking && (value || done)) {
        Object.assign(w, { looking: false, none: !value });
        if (value) w.path = value;
        plan(w);
        w.u = w.wish === null ? 0 : w.film.when(w.wish);
        w.over = w.u >= w.film.long - 0.01;
        show(w);
        fly(viewOf(w), 1);
      }
      changed();
    }
  } while (returns.search && performance.now() < until);
}

let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followLoose(dt) {
  const w = state.loose;
  if (!w) return false;
  look(w);
  if (scene.loose.show) scene.loose.show.ladder = named() ? ladder() : null;
  if (!scene.camera.flying && !w.looking) {
    w.ready = w.air !== undefined || w.way === 'year';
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
    // Whoever has gone farther away may have come too low by that.
    const { view } = scene.camera,
      low = w.way === 'here' && view.focus === scene.loose.you ? scene.loose.lowest(view.dist) : -88;
    if (view.lat < low - 0.01) scene.camera.circle(0, view.dist, low - view.lat);
  }
  const says = [w.way, w.now, w.stage, w.over, w.looking, w.none, stands(w), highIn(w.high ?? 0), shortly(w.t), !!w.air, !!known.about?.loose, inClip()].join();
  return says !== told && ((told = says), true);
}
/** Where the scale of heights stands: on a phone at the left, because its buttons are on the right. */
const ladder = () => (narrow() ? { left: true, gap: inClip() ? 42 : 24, top: inClip() ? 112 : 104, tenfold: 112, half: 200 } : { left: false, gap: 218, most: 0.33, top: 74, tenfold: 150, half: 260 });
/** Then you stand a little to the right, or its names would run over you. How much of the right side is covered, as it were: see scene.cover. */
export const besideLadder = () => (state.loose?.way === 'here' && narrow() ? -0.2 : 0);
/** The strip goes by the seconds of the film, and the clock tells how long ago it was. */
export function looseClock() {
  const w = state.loose;
  if (!w) return null;
  const { u, t } = w;
  return { at: u, text: stands(w) || t === 0 ? clock.time(time.ms) : `After ${t < 9.95 ? `${t.toFixed(1)} s` : shortly(t)}` };
}
/** The strip has been dragged. */
export function turnLoose(u) {
  const w = state.loose;
  Object.assign(w, { glide: null, over: u >= w.film.long, filmed: false });
  if (w.over) w.runs = false;
  if (scene.camera.flying) fly(viewOf(w), 0); // no need to wait until we are there
  goTo(w, u);
  if (w.looking) w.wish = w.t;
  changed();
}
/** Play, or stop. */
export function pressLoose() {
  const w = state.loose;
  if (w.looking) return;
  if (w.over || w.u >= w.film.long) startOver(w);
  else if (stands(w)) begin(w);
  else Object.assign(w, { runs: !w.runs, glide: null });
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.loose;
  if (!w || state.pick?.loose === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveLoose(kind) {
  if (!state.loose || kind === 'loose') return;
  leaveScenes();
  document.body.classList.remove('lifting', 'glaring');
  state.loose = null;
  told = '';
  showSpeeds();
  scene.touch();
}
/** The visitor has moved to another city. */
export const moveLoose = () => choose({ loose: looseWhat({ way: state.loose.way, now: state.loose.now }) });
/** How near one may come, and how far away: close to the ground not so far that the camera would end up in it. */
export function reachOfLoose() {
  const w = state.loose,
    { dist } = viewOf(w);
  return w.way === 'here' ? { fov: [FOV, FOV], dist: [0.0026, lerp(0.011, 0.04, smooth(0.002, 0.05, w.high))] } : { fov: [FOV, FOV], dist: [dist / 12, dist * 5], haste: 1.2 };
}
/** What goes into the address: which way to watch, and when the film has been stopped, how long after. After the film it stays the one of the film. */
export function looseHere(what = '') {
  const w = state.loose;
  if (!w) return what;
  const t = w.glide ? w.film.at(w.glide.to) : w.t;
  return looseWhat({ way: w.way, now: w.now, at: w.looking ? w.wish : w.runs || w.filmed || w.u === 0 ? null : t });
}
export const ON_LOOSE = {
  go: () => (begin(state.loose), changed(), updateQuietly()),
  down: () => (stand(state.loose), changed(), updateQuietly()),
  /** Let go at another one of the moments that bring the Earth back. */
  when(i) {
    const w = state.loose;
    Object.assign(w, { path: w.returns.list[i], now: false });
    plan(w);
    startOver(w);
    if (scene.calm) w.runs = false;
    fly(viewOf(w), 1);
    changed();
    updateQuietly();
  },
  again: () => (startOver(state.loose), changed(), updateQuietly()),
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.loose,
      later = () => w.stages.find(([, from]) => from > w.t + 1e-6),
      next = later();
    if (next) glideTo(w, next[2]);
    else goTo(w, 0);
    w.over = !later();
    changed();
    updateQuietly();
  },
};
