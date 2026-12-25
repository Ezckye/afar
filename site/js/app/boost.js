// The page about a flight that never stops speeding up: the window of such a ship, through which one looks straight ahead, with a year on board every few seconds. The sums are in ../boost.js, and
// scene/boost.js draws it. The camera stays in the sky over the Earth all the while. It only looks closer and closer, because what there is to see ahead gets smaller and smaller.
import { state, scene, changed, inClip, named, onChange, $ } from './state.js';
import { setTime } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { keepDay, ownDay } from './born.js';
import { noonOf, YEAR } from '../born.js';
import { END, PUSH, STAGES, WAYS, WIDE, aboard, boostWhat, enlarged, fieldOf, readBoost, stageAt } from '../boost.js';
import { standing } from '../camera.js';
import { num } from '../words.js';
import { clamp, dot, fromSky, lerp, slerp, smooth, toSky } from '../math.js';

/** Seconds that a year on board takes in the film. */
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
  scene.boost.load();
  if (was && was.to === page.to && was.place === place) {
    was.what = what;
    if (page.at !== null) glideTo(was, page.at);
    else if (!scene.calm) startOver(was);
    return;
  }
  const ms = Date.now(),
    dir = headingOf(page.to, place, ms),
    years = page.at ?? 0;
  state.boost = { what, to: page.to, place, ms, dir, age: ageAt(ms), years, runs: page.at === null && !scene.calm, over: years >= END, filmed: false, glide: null, bare: false, ready: false };
  setTime(ms, 0, null, 'boost'); // the clock stands still at the moment of the start: from then on, there are two of them
  show(state.boost);
  fly({ mode: 'sky', ...toSky(dir), fov: fieldAt(state.boost, years), aside: 1, roll: 0 }, was ? 2.4 : 3.6);
  scene.touch();
}
const show = w => (scene.boost.show = { dir: w.dir, years: w.years, names: named() });
/** Be that many years on the way, and look as much closer as that takes. Whoever has turned to something else there keeps it in view. */
function goTo(w, years, bare = w.bare) {
  const before = fieldAt(w, w.years),
    { view } = scene.camera;
  w.years = clamp(years, 0, END);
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
/** Go on or back to another year, in a moment. */
function glideTo(w, years) {
  const to = clamp(years, 0, END);
  Object.assign(w, { runs: false, over: to >= END, filmed: false, glide: scene.calm ? null : { from: w.years, to, t: 0 } });
  if (!w.glide) goTo(w, to);
}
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
  if (scene.boost.show.names !== named()) show(w);
  if (!camera.flying && scene.boost.ready) {
    if (w.glide) {
      const g = w.glide;
      g.t = Math.min(1, g.t + dt / GLIDES);
      goTo(w, lerp(g.from, g.to, smooth(0, 1, g.t)));
      if (g.t === 1) {
        w.glide = null;
        changed();
        updateQuietly();
      }
    } else if (w.runs) {
      goTo(w, w.years + dt / PACE);
      if (w.years >= END) {
        Object.assign(w, { runs: false, over: true, filmed: true });
        changed();
        updateQuietly();
      }
    }
  }
  w.ready = scene.boost.ready;
  w.stage = stageAt(w.years).key;
  if ([w.stage, w.ready].join() !== before) changed(); // the card marks where we are, and the strip shows how bright it is
  document.body.classList.toggle('glaring', w.years > 2.2 && !isBare(w)); // so that one can read what is written over it
  const says = [w.stage, w.over, isBare(w), quickly(w), !!known.about?.boost, inClip()].join();
  return says !== told && ((told = says), true);
}
/** What changes from one moment to the next in the sentence, no finer than it is written. */
const quickly = w => [Math.round(Math.log(Math.max(aboard(w.years).far, 1e-9)) * 24), Math.floor((w.age ?? 0) + w.years)].join();
/** Whether everything is so small in the picture that it looks like a dot. */
export const isBare = w => w.years > 3 && scene.camera.view.mode === 'sky' && scene.camera.view.fov > 5 * fieldOf(PUSH * w.years);
/** How many times larger everything looks than it would without a telescope. */
export const largerNow = () => enlarged(scene.camera.view.fov);
/** Which year it is at home by then, as a number: 2111.4. */
export const homeYear = (w, years = w.years) => 1970 + w.ms / YEAR + aboard(years).gone;

/** The strip goes by years on board, and the clock tells what year it is at home. */
export function boostClock() {
  const w = state.boost;
  if (!w) return null;
  const year = Math.floor(homeYear(w));
  return { at: w.years, text: inClip() ? '' : `Year ${year < 1e4 ? year : num(year)} at home` };
}
/** The strip has been dragged. */
export function turnBoost(at) {
  const w = state.boost,
    years = clamp(at, 0, END);
  Object.assign(w, { glide: null, over: years >= END, filmed: false });
  if (w.over) w.runs = false;
  if (scene.camera.flying) fly({ mode: 'sky', ...toSky(w.dir), fov: fieldAt(w, w.years), aside: 1, roll: 0 }, 0); // no need to wait until we are there
  goTo(w, years);
  changed();
}
/** Play, or stop. */
export function pressBoost() {
  const w = state.boost;
  if (w.over || w.years >= END) startOver(w);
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
  state.boost = scene.boost.show = null;
  told = '';
  document.body.classList.remove('glaring');
  scene.touch();
}
/** How far one may look closer, or farther away: until all of it is only a dot. */
export const reachOfBoost = () => ({ fov: [fieldOf(PUSH * state.boost.years) * 0.2, WIDE], haste: 1.3 });
/** The visitor has moved to another city: that is another start. */
export const moveBoost = () => choose({ boost: boostWhat({ to: state.boost.to }) });
/** What goes into the address: where to, and which year if we have stopped there. After the film it stays the one of the film. */
export function boostHere(what = '') {
  const w = state.boost;
  if (!w) return what;
  const at = w.glide?.to ?? w.years;
  return boostWhat({ to: w.to, at: w.runs || w.filmed || at < 0.05 ? null : at });
}
export const ON_BOOST = {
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
      next = STAGES.find(s => s.best > w.years + 1e-6);
    glideTo(w, next && !w.over ? next.best : 0);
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
