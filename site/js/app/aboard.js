// The page on which the visitor stands on the asteroid Apophis on April 13, 2029, while the Earth passes: a film of seventeen hours, that can be stopped and dragged. The sums are in ../aboard.js, and
// scene/aboard.js draws it.
import { aspect, changed, inClip, narrow, onChange, scene, state, $ } from './state.js';
import { clock, setTime, showSpeeds, time } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { files, flybysHere } from './flybys.js';
import { smallHere } from './small.js';
import { FIRST, HOUR, aboardWhat, filmOf, readAboard, stageAt, stagesFor, tumbling, viewAt } from '../aboard.js';
import { clamp, lerp, smooth } from '../math.js';

/** Seconds from one moment on the strip to another. */
const GLIDES = 1.6,
  /** How near one can come, in km, and how far one can go out: until all of Apophis is in the picture, and then some. */
  NEAR = 0.0034,
  FAR = 3.2;
/** Apophis, and how it passes the Earth, or undefined until that list is here. */
const passes = () => files.byDes.get('99942')?.pass;
let ride = null; // how it turns meanwhile. That is the same for everybody, so it is worked out once

export function showAboard(what) {
  const { at } = readAboard(what) ?? readAboard(''),
    { place } = state,
    was = state.aboard,
    pass = passes();
  if (!known.about?.aboard) learn().then(() => known.about?.aboard && state.aboard && changed());
  if (!pass) {
    state.aboard = { what, waiting: true };
    flybysHere().then(
      () => state.aboard?.waiting && showAboard(state.aboard.what),
      () => {},
    );
    return;
  }
  if (was && !was.waiting && was.place === place) {
    was.what = what;
    if (at !== null) glideTo(was, at);
    else if (!scene.calm) startOver(was);
    return;
  }
  smallHere() // its real shape, for whoever goes farther away
    .then(() => scene.small.fetch('apophis'))
    .catch(e => console.warn('afar: Apophis:', e.message));
  if (ride?.pass !== pass) ride = tumbling(pass);
  const stages = stagesFor(ride, place),
    w = (state.aboard = { what, place, ride, stages, film: filmOf(stages), room: roomHere(), u: 0, t: FIRST, runs: at === null && !scene.calm, over: false, filmed: false, glide: null, stage: null });
  if (at !== null || scene.calm) w.u = w.film.when(at ?? stages[1][2]);
  w.over = w.u >= w.film.long - 0.01;
  setTime(pass.at + w.film.at(w.u) * HOUR, 0, null, 'aboard');
  show(w);
  fly(viewOf(w), was ? 2.4 : 3.2);
  scene.touch();
}
/** Tell the picture and the clock how late it is. */
function show(w) {
  w.t = w.film.at(w.u);
  w.stage = stageAt(w.stages, w.t);
  time.ms = w.ride.pass.at + w.t * HOUR;
  const { face, over, beside } = viewAt(w.ride, w.t, w.room);
  scene.aboard.show = { ride: w.ride, place: w.place, named: w.stage === 'yours', face, over, beside };
}

// --- Where to watch from -------------------------------------------------------------------------------------------------------------------------
/** How much of the picture the card, the words and the header take, and its shape. */
function roomHere() {
  if (inClip()) return { shape: aspect(), right: scene.cover.right, bottom: scene.cover.bottom, top: 0.03 };
  const small = narrow(),
    card = $('#card'),
    box = card.getBoundingClientRect();
  return {
    shape: aspect(),
    right: small ? 0 : clamp(1 - (box.left - 10) / innerWidth, 0, 0.5),
    bottom: !small ? 0 : card.classList.contains('open') ? clamp(1 - (box.top + 96) / innerHeight, 0, 0.6) : underAboard(small), // as in makeRoom() in ../main.js
    top: (small ? 96 : 64) / innerHeight,
  };
}
function viewOf(w, u = w.u) {
  const { you } = scene.aboard,
    { dist, lon, lat, fov, aside } = viewAt(w.ride, w.film.at(u), w.room);
  return { mode: 'world', focus: you, up: you, dist: dist / 1e3, lon, lat, fov, k: 1, aside, roll: 0, turn: 0, tilt: 0, inside: false };
}
/** The picture has changed, and the camera goes with it. Whoever has turned it goes on looking from where they look. */
function goWith(w, before) {
  const { camera } = scene,
    { view } = camera,
    now = viewOf(w);
  show(w);
  scene.touch();
  if (inClip()) return fly(now, 0); // a clip has its own shape
  if (camera.flying || view.focus !== now.focus) return;
  if (now.aside !== view.aside) return fly(now, scene.calm ? 0 : 0.8); // somebody has turned their phone
  camera.circle(now.lon - before.lon, (view.dist * now.dist) / before.dist, now.lat - before.lat, clamp((view.fov * now.fov) / before.fov, ...reachOfAboard().fov));
}
/** Be at that second of the film. */
function goTo(w, u) {
  const before = viewOf(w);
  w.u = clamp(u, 0, w.film.long);
  if (inClip()) w.room = roomHere();
  goWith(w, before);
}
/** When the card opens or closes on a phone, or the window gets another shape, the view makes the best of what is left. */
function settle(w, dt) {
  const { room } = w,
    aim = roomHere(),
    step = scene.calm ? 1 : Math.min(1, dt * 5);
  if (Object.keys(aim).every(k => Math.abs(aim[k] - room[k]) < 0.002)) return;
  const before = viewOf(w);
  w.room = { ...aim, right: lerp(room.right, aim.right, step), bottom: lerp(room.bottom, aim.bottom, step) };
  goWith(w, before);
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
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followAboard(dt) {
  const w = state.aboard;
  if (!w || w.waiting) return false;
  if (!scene.camera.flying) {
    const { stage } = w;
    settle(w, dt);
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
      low = view.focus === scene.aboard.you ? scene.aboard.lowest(view) : -88;
    if (view.lat < low - 0.01) scene.camera.circle(0, view.dist, low - view.lat);
  }
  const says = [w.stage, w.over, clock.time(time.ms), !!known.about?.aboard, inClip()].join();
  return says !== told && ((told = says), true);
}
/** The strip goes by the seconds of the film, and the clock tells what time it will be. */
export function aboardClock() {
  const w = state.aboard;
  return !w || w.waiting ? null : { at: w.u, text: clock.time(time.ms) };
}
/** The strip has been dragged. */
export function turnAboard(u) {
  const w = state.aboard;
  Object.assign(w, { glide: null, over: u >= w.film.long, filmed: false });
  if (w.over) w.runs = false;
  if (scene.camera.flying) fly(viewOf(w), 0); // no need to wait until we are there
  goTo(w, u);
  changed();
}
/** Play, or stop. */
export function pressAboard() {
  const w = state.aboard;
  if (w.waiting) return;
  if (w.over || w.u >= w.film.long) startOver(w);
  else Object.assign(w, { runs: !w.runs, glide: null });
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.aboard;
  if (!w || state.pick?.aboard === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm || !!w.waiting;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveAboard(kind) {
  if (!state.aboard || kind === 'aboard') return;
  scene.aboard.leave(time.ms);
  state.aboard = null;
  told = '';
  showSpeeds();
  scene.touch();
}
/** The visitor has moved to another city. */
export const moveAboard = () => choose({ aboard: aboardHere() });
/** How near one may come, and how far away. */
export const reachOfAboard = () => ({ fov: [12, 64], dist: [NEAR, FAR], haste: 1.3 });
/** How much of the foot of the picture the words need. It is less than elsewhere, because there is only ground behind them. */
export const underAboard = small => (small ? 0.12 : 0);
/** What goes into the address: how long before or after, if the film has been stopped. After the film it stays the one of the film. */
export function aboardHere(what = '') {
  const w = state.aboard;
  if (!w || w.waiting) return w?.what ?? what;
  return aboardWhat({ at: w.runs || w.filmed || w.u === 0 ? null : w.glide ? w.film.at(w.glide.to) : w.t });
}
export const ON_ABOARD = {
  again: () => (startOver(state.aboard), changed(), updateQuietly()),
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.aboard,
      later = () => w.stages.find(([, from]) => from > w.t + 1e-6),
      next = later();
    if (next) glideTo(w, next[2]);
    else goTo(w, 0);
    w.over = !later();
    changed();
    updateQuietly();
  },
};
