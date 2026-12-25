// The page about a flight that never stops speeding up: the window of such a ship, through which one looks straight ahead, with a year on board every few seconds. The sums are in ../boost.js, and
// scene/boost.js draws it. The camera stays in the sky over the Earth all the while. It only looks closer and closer, because what there is to see ahead gets smaller and smaller.
// The same flight can be seen from outside, which is in voyage.js next to this file.
import { state, scene, changed, inClip, named, onChange, $ } from './state.js';
import { setTime } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { keepDay, ownDay } from './born.js';
import { noonOf, YEAR } from '../born.js';
import { PASSED, PUSH, STAGES, WAYS, WIDE, aboard, boostWhat, enlarged, fieldOf, filmOn, lastOf, passedAt, readBoost, shareAt, stageAt, yearsAt } from '../boost.js';
import { fetchMaps, goOut, reachOfVoyage, showWay, viewOf } from './voyage.js';
import { standing } from '../camera.js';
import { inWords } from '../film.js';
import { num } from '../words.js';
import { clamp, dot, fromSky, lerp, slerp, smooth, toSky } from '../math.js';

/** Seconds that a year on board takes in the film, as seen through the window. */
const PACE = 3.8;

/** Which way the ship goes: up from the city as it stands at that moment, or to a goal in the sky. */
const headingOf = (to, place, ms) => (WAYS[to] ? fromSky(...WAYS[to]) : standing(place, ms).up);
/** How old the visitor is at that moment, in years, or null if we don't know. */
function ageAt(ms) {
  const own = ownDay(),
    born = own && noonOf(own.day);
  return own ? Math.max(0, (ms - born) / YEAR) : null;
}
/** How high the picture is: it follows what there is to see, or for whoever wants to see how small that is, it stays as wide as in the beginning. */
const fieldAt = (w, years) => (w.bare ? WIDE : fieldOf(PUSH * years));

// --- What is shown -------------------------------------------------------------------------------------------------------------------------------
export function showBoost(what) {
  const { place } = state,
    page = readBoost(what) ?? readBoost(''),
    was = state.boost;
  if (!known.about?.boost) learn().then(() => known.about?.boost && state.boost && changed());
  if (!page.out) scene.boost.load();
  if (was && was.to === page.to && was.place === place && was.out === page.out) {
    was.what = what;
    if (page.at !== null) glideTo(was, page.at);
    else if (!scene.calm) startOver(was);
    return;
  }
  // The same flight from its other side goes on where it was, or it is another one.
  const same = was?.to === page.to && was.place === place,
    ms = same ? was.ms : Date.now(),
    dir = same ? was.dir : headingOf(page.to, place, ms),
    years = page.at ?? 0;
  if (!same || !page.out) scene.voyage.leave();
  state.boost = { what, to: page.to, out: page.out, place, ms, dir, age: ageAt(ms), years, runs: page.at === null && !scene.calm, over: years >= lastOf(page), filmed: false, glide: null, bare: false, ready: false };
  const w = state.boost;
  if (w.out) fetchMaps().then(() => (w.ready = true));
  setTime(ms, 0, null, 'boost'); // the clock stands still at the moment of the start: from then on, there are two of them
  show(state.boost);
  fly(viewNow(state.boost), was ? 2.6 : 3.6);
  scene.touch();
}
function show(w) {
  scene.boost.show = w.out ? null : { dir: w.dir, years: w.years, names: named() };
  if (w.out) showWay(w);
}
const viewNow = w => (w.out ? viewOf(w) : { mode: 'sky', ...toSky(w.dir), fov: fieldAt(w, w.years), aside: 1, roll: 0 });
/** Be that many years on the way, and look as much closer as that takes. Whoever has turned to something else there keeps it in view. */
function goTo(w, years, bare = w.bare) {
  if (w.out) return goOut(w, years);
  const before = fieldAt(w, w.years),
    { view } = scene.camera;
  w.years = clamp(years, 0, lastOf(w));
  w.bare = bare;
  const by = fieldAt(w, w.years) / before,
    at = fromSky(view.ra, view.dec),
    // The whole sky ahead gets smaller, and with it how far something is from the middle.
    to = dot(at, w.dir) > 1 - 1e-15 ? w.dir : slerp(w.dir, at, Math.min(1, by));
  if (view.mode === 'sky' && by !== 1) {
    const { ra, dec } = toSky(to);
    scene.camera.look(ra, dec, clamp(view.fov * by, 0.02, WIDE));
  }
  show(w);
  scene.touch();
}
const GLIDES = 1.8; // seconds
/** Go on or back to another year, in a moment. From outside, that may be from one end of the universe to the other, and takes longer. */
function glideTo(w, years) {
  const to = clamp(years, 0, lastOf(w)),
    takes = w.out ? GLIDES + 5 * Math.abs(shareAt(to) - shareAt(w.years)) : GLIDES;
  Object.assign(w, { runs: false, over: to >= lastOf(w), filmed: false, glide: scene.calm ? null : { from: w.years, to, t: 0, takes } });
  if (!w.glide) goTo(w, to);
}
/** The moment between two others, as the strip goes. */
const between = (w, from, to, t) => (w.out ? (t < 1 ? yearsAt(lerp(shareAt(from), shareAt(to), t)) : to) : lerp(from, to, t));
function startOver(w) {
  goTo(w, 0);
  Object.assign(w, { runs: true, over: false, filmed: false, glide: null });
}

// --- As the years go by --------------------------------------------------------------------------------------------------------------------------
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followBoost(dt) {
  const w = state.boost;
  if (!w) return false;
  const { camera } = scene,
    before = [w.stage, w.ready].join();
  if (!w.out && scene.boost.show.names !== named()) show(w);
  if (!camera.flying && (w.out || scene.boost.ready)) {
    if (w.glide) {
      const g = w.glide;
      g.t = Math.min(1, g.t + dt / g.takes);
      goTo(w, between(w, g.from, g.to, smooth(0, 1, g.t)));
      if (g.t === 1) {
        w.glide = null;
        changed();
        updateQuietly();
      }
    } else if (w.runs) {
      goTo(w, w.out ? filmOn(w.years, dt) : w.years + dt / PACE);
      if (w.years >= lastOf(w)) {
        Object.assign(w, { runs: false, over: true, filmed: true });
        changed();
        updateQuietly();
      }
    }
  }
  if (!w.out) w.ready = scene.boost.ready;
  w.stage = (w.out ? passedAt : stageAt)(w.years).key;
  if ([w.stage, w.ready].join() !== before) changed(); // the card marks where we are, and the strip shows how bright it is
  if (w.out) {
    scene.galaxies.film = w.runs || !!w.glide; // then only the most important ones get their names
    if (!w.runs && !w.glide) showWay(w); // the names of what it passes come later than the page
  }
  document.body.classList.toggle('glaring', w.out ? w.years > 8.4 && w.years < 12.6 : w.years > 2.2 && !isBare(w)); // so that one can read what is written over it
  const says = [w.stage, w.over, isBare(w), quickly(w), !!known.about?.boost, inClip()].join();
  return says !== told && ((told = says), true);
}
/** What changes from one moment to the next in the sentence, no finer than it is written. */
const quickly = w => [Math.round(Math.log(Math.max(aboard(w.years).far, 1e-12)) * 24), Math.floor((w.age ?? 0) + w.years)].join();
/** Whether everything is so small in the picture that it looks like a dot. */
export const isBare = w => !w.out && w.years > 3 && scene.camera.view.mode === 'sky' && scene.camera.view.fov > 5 * fieldOf(PUSH * w.years);
/** How many times larger everything looks than it would without a telescope. */
export const largerNow = () => enlarged(scene.camera.view.fov);
/** Which year it is at home by then, as a number: 2111.4. */
export const homeYear = (w, years = w.years) => 1970 + w.ms / YEAR + aboard(years).gone;
/** The same as one says it: "2111", "16,756", "2.57 million". */
export const yearIn = year => (year < 1e4 ? String(Math.floor(year)) : year < 1e6 ? num(Math.floor(year)) : inWords(Number(year.toPrecision(3))));

/** The strip goes by years on board, and the clock tells what year it is at home. */
export function boostClock() {
  const w = state.boost;
  if (!w) return null;
  return { at: w.out ? shareAt(w.years) : w.years, text: inClip() ? '' : `Year ${yearIn(homeYear(w))} at home` };
}
/** The strip has been dragged. */
export function turnBoost(at) {
  const w = state.boost,
    years = clamp(w.out ? yearsAt(clamp(at)) : at, 0, lastOf(w));
  Object.assign(w, { glide: null, over: years >= lastOf(w), filmed: false });
  if (w.over) w.runs = false;
  if (scene.camera.flying) fly(viewNow(w), 0); // no need to wait until we are there
  goTo(w, years);
  changed();
}
/** Play, or stop. */
export function pressBoost() {
  const w = state.boost;
  if (w.over || w.years >= lastOf(w)) startOver(w);
  else Object.assign(w, { runs: !w.runs, glide: null });
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.boost;
  if (!w || state.pick?.boost === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveBoost(kind) {
  if (!state.boost || kind === 'boost') return;
  if (state.boost.out) scene.galaxies.film = false;
  state.boost = scene.boost.show = null;
  scene.voyage.leave();
  told = '';
  document.body.classList.remove('glaring');
  scene.touch();
}
/** How far one may look closer, or farther away: until all of it is only a dot. */
export const reachOfBoost = () => (state.boost.out ? reachOfVoyage(state.boost) : { fov: [fieldOf(PUSH * state.boost.years) * 0.2, WIDE], haste: 1.3 });
/** The visitor has moved to another city: that is another start. */
export const moveBoost = () => choose({ boost: boostWhat({ to: state.boost.to, out: state.boost.out }) });
/** What goes into the address: where to, and which year if we have stopped there. After the film it stays the one of the film. */
export function boostHere(what = '') {
  const w = state.boost;
  if (!w) return what;
  const at = w.glide?.to ?? w.years;
  return boostWhat({ to: w.to, out: w.out, at: w.runs || w.filmed || at < (w.out ? 1e-5 : 0.05) ? null : at });
}
export const ON_BOOST = {
  /** Out of the window and see the whole way from outside, or back in. It goes on at the same moment, and if the film ran, it runs on. */
  side() {
    const { to, out, years, runs } = state.boost;
    choose({ boost: boostWhat({ to, out: !out, at: Math.min(years, lastOf({ out: !out })) }) });
    if (runs && !state.boost.over) state.boost.runs = true;
    changed();
  },
  /** Back off until everything is as small as it really is, or look closer again. */
  bare() {
    const w = state.boost,
      small = !w.bare && !isBare(w);
    if (scene.camera.flying) return;
    w.bare = small;
    fly({ ...toSky(w.dir), fov: fieldAt(w, w.years) }, 2.2);
    changed();
  },
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.boost,
      next = w.out ? (PASSED.find(s => s.from > w.years + 1e-9)?.from ?? lastOf(w)) : STAGES.find(s => s.best > w.years + 1e-6)?.best;
    glideTo(w, next && !w.over ? next : 0);
    changed();
    updateQuietly();
  },
  /** Somebody has said when they were born. */
  born(day) {
    if (!keepDay(day)) return;
    state.boost.age = ageAt(state.boost.ms);
    changed();
  },
};
