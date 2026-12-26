// The page on which somebody taps along with their heart, until out of all pulsars there is only the one left that turns once for each beat. The sums are in ../heart.js, scene/heart.js draws it.
import { changed, inClip, narrow, onChange, scene, state, $ } from './state.js';
import { setTime, showSpeeds } from './time.js';
import { choose, fly } from './navigate.js';
import { local } from '../feeds.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import * as radio from '../radio.js';
import { ENOUGH, FASTEST, LEAST, RESTING, SLOWEST, SOUND, aboutStar, beatOf, closest, howMany, knock, nameOf, pulsarsFrom, readHeart, standOf, thump } from '../heart.js';
import { UPS, anglesOf } from '../camera.js';
import { clamp, mul } from '../math.js';
import { num } from '../words.js';

/** Whoever stops tapping for so long has finished, or starts again. In ms. */
const PAUSE = 2600,
  /** How far away the camera is from what it looks at: the whole Galaxy, and the star. In kilometers. */
  ALL = 1.15e18,
  CLOSE = 82;
let stars = null,
  sounds = {},
  told = '',
  sounding = 0; // when the next knock is due, on the clock for sound

// --- The page --------------------------------------------------------------------------------------------------------------------------------------------------
export function showHeart(what) {
  const page = readHeart(what) ?? readHeart(''),
    was = state.heart,
    w = (state.heart = { what, ...page, waiting: !stars, taps: [], star: null, view: 'all', there: !!was, loud: was?.loud ?? false, mine: null });
  if (!was) {
    setTime(Date.now(), 0, null, 'heart');
    showSpeeds();
  }
  learn();
  if (stars) return begin(w);
  show(w);
  local.pulsars().then(
    data => {
      stars = pulsarsFrom(data);
      if (state.heart === w) begin(w);
    },
    () => {
      w.failed = true;
      if (state.heart === w) changed();
    },
  );
}
function begin(w) {
  w.waiting = false;
  if (w.rate || inClip()) find(w, 60 / (w.rate ?? RESTING));
  show(w);
  flyTo(w, 1.6);
  changed();
}
/** Look for the star that turns once in so many seconds. */
function find(w, seconds) {
  w.star = closest(stars, seconds);
  w.seconds = seconds;
  w.stand = standOf(w.star);
  w.listens = false;
  sounds.knock = knock(w.star.wide, w.star.turn);
  sounding = 0;
}
const beatNow = w => (w.star ? { beat: w.star.turn, off: w.star.turn * 2e-5 } : beatOf(w.taps));
/** Tell the picture. */
function show(w) {
  const b = !w.waiting && beatNow(w),
    { MARKS = {} } = known.about?.heart ?? {};
  scene.heart.show = {
    stars: w.waiting ? null : (stars.drawn ??= stars.filter(s => s.at && s.ly < 82e3)),
    star: w.star,
    stand: w.stand,
    beat: b ? b.beat : null,
    off: b ? b.off : 0,
    only: w.star ? 1 : 0,
    line: w.view === 'all',
    words: { us: MARKS.us ?? '', name: w.star ? nameOf(w.star) : '', apart: w.star ? `${num(Number(aboutStar(w.star).apart.toPrecision(2)))} km` : '' },
  };
  scene.touch();
}
function viewOf(w) {
  const wide = narrow() ? 1.7 : 1,
    same = { mode: 'world', up: 'galaxy', k: 1, fov: 42, roll: 0 };
  if (w.view === 'all' || !w.star) return { ...same, focus: 'heart:middle', dist: ALL * wide, lon: 180, lat: 52 };
  if (w.view === 'close') return { ...same, focus: 'heart:star', dist: CLOSE * wide, lon: sideOf(w) + 60, lat: 12 };
  return { ...same, focus: 'heart:star', dist: aboutStar(w.star).apart * 5.5 * wide, lon: sideOf(w) + 60, lat: 48 };
}
/** In which direction, as seen from the star, we are, along the disk of the Galaxy. */
const sideOf = ({ star }) => {
  return anglesOf(UPS.galaxy, mul(star.dir, -1)).lon;
};
function flyTo(w, seconds) {
  if (w.there) fly(viewOf(w), inClip() ? 0 : seconds);
}

// --- Tapping --------------------------------------------------------------------------------------------------------------------------------------------------------
/** One beat, at a time of the browser's clock in ms. */
export function tapHeart(at = performance.now()) {
  const w = state.heart;
  if (!w || w.waiting || w.star) return;
  radio.wake().catch(() => {});
  w.loud = true;
  if (at - (w.taps.at(-1) ?? at) > PAUSE) w.taps = [];
  w.taps.push(at);
  sounds.thump ??= thump();
  if (radio.awake()) radio.play(sounds.thump, SOUND, radio.now(), 0.9);
  const b = beatOf(w.taps);
  if (b && b.n >= ENOUGH) finish(w, b);
  else show(w);
  changed();
}
function finish(w, b) {
  const rate = 60 / b.beat;
  if (rate < SLOWEST || rate > FASTEST) return void (w.taps = []);
  Object.assign(w, { mine: b, rate: Math.round(rate * 10) / 10, key: String(Math.round(rate * 10) / 10) });
  find(w, b.beat);
  show(w);
  updateQuietly();
}
export const listening = () => !!state.heart && !state.heart.waiting && !state.heart.star;
/** How many of them could still be the one. */
export function leftOver(w) {
  const b = beatOf(w.taps);
  return b ? Math.max(1, howMany(stars, b.beat, b.off * 1.2)) : stars.filter(s => s.at).length;
}
/** The stars whose beat comes next, faster and slower ones. */
export function neighborsOf(w) {
  const near = stars.filter(s => s.heard),
    i = near.indexOf(w.star);
  return [i - 2, i - 1, i + 1, i + 2].flatMap(n => near[n] ?? []);
}
export const starFor = rate => closest(stars, 60 / rate);

// --- As time goes by -------------------------------------------------------------------------------------------------------------------------------------------------
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followHeart() {
  const w = state.heart;
  if (!w) return false;
  if (inClip() && !w.there) scene.heart.settle();
  if (!w.there && scene.heart.alone(scene.last ?? {})) {
    w.there = true;
    flyTo(w, 0);
  }
  if (!w.waiting && !w.star && w.taps.length && performance.now() - w.taps.at(-1) > PAUSE) {
    const b = beatOf(w.taps);
    if (b && b.n >= LEAST) finish(w, b);
    else [w.taps, w.few] = [[], true];
    show(w);
    changed();
  }
  if (w.star && w.loud && !inClip() && radio.awake() && !document.hidden) keepTime(w);
  const says = [w.waiting, w.failed, w.star?.i, w.view, w.taps.length, !!known.about?.heart, inClip()].join();
  return says !== told && ((told = says), true);
}
/** One knock for each turn, when the picture flashes. */
function keepTime({ star }) {
  const now = radio.now();
  if (sounding < now) sounding = now + (scene.calm || star.turn < 0.4 ? 0.05 : (1 - (((scene.last?.seconds ?? 0) / star.turn) % 1)) * star.turn);
  while (sounding < now + 0.25) {
    radio.play(sounds.knock, SOUND, sounding, 0.9);
    sounding += star.turn;
  }
}
onChange(() => {
  if (!state.heart || state.pick?.heart === undefined) return;
  $('.play').hidden = true;
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveHeart(kind) {
  if (!state.heart || kind === 'heart') return;
  if (state.heart.loud) radio.rest();
  state.heart = scene.heart.show = null;
  told = '';
  showSpeeds();
  scene.touch();
}
/** How near one may come, and how far away. */
export const reachOfHeart = () => ({ dist: scene.camera.view.focus === 'heart:star' ? [32, 3e17] : [2e17, 3e18] });
export const underHeart = small => (small ? 0.2 : 0.08);
export const heartHere = (what = '') => state.heart?.key ?? what;
export const ON_HEART = {
  tap() {}, // the press itself has counted already, see controls.js
  view(view) {
    const w = state.heart;
    if (!w.star) return;
    w.view = view;
    show(w);
    flyTo(w, view === 'all' ? 5 : 6);
    changed();
  },
  again: () => choose({ heart: '' }),
  /** Sound on, or off. */
  sound() {
    const w = state.heart;
    w.loud = !w.loud;
    sounding = 0;
    if (w.loud) radio.wake().catch(() => {});
    else radio.hush();
    changed();
  },
  /** Somebody has typed their pulse in. */
  rate(value) {
    const rate = clamp(Math.round(Number(value) * 10) / 10 || 0, 0, FASTEST);
    if (rate >= SLOWEST) choose({ heart: String(rate) });
  },
};
