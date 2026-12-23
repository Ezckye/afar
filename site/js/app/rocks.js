// The asteroids: all that are known at once, one kind of them, one by itself, and how they were found, from 1801 until now.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, clock, setTime, goLive, showSpeeds, DAY } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { updateAddress } from './share.js';
import { calledAt, calledBy, files, fill, findRock, nameSome, pathOf, rocksHere, roomHere, stopFilling, whoIs } from './rockfiles.js';
import { known } from './know.js';
import { AU, planet } from '../astro.js';
import { UPS, anglesOf } from '../camera.js';
import { FIRST, GROUPS, tally } from '../rocks.js';
import { kindOf } from '../scene/rocks.js';
import { clamp, lerp, unit } from '../math.js';

/** The kinds that have a page of their own. Both camps of Trojans share one. */
export const KINDS = GROUPS.filter(kind => kind !== 'behind');
export const isKind = what => KINDS.includes(what);

const SPEEDS = [
    [1, 'Real time'],
    [DAY / 1000, '1 day a second'],
    [(10 * DAY) / 1000, '10 days a second'],
    [(100 * DAY) / 1000, '100 days a second'],
  ],
  PACE = SPEEDS[2][0],
  /** Nobody knows where they will be after so long. */
  EVER = 100 * 365.25 * DAY;

// --- Going there ---------------------------------------------------------------------------------------------------------

/** Where Jupiter is, as an angle around the Sun, in degrees. */
const jupiterAt = ms => anglesOf(UPS.sun, unit(planet('jupiter', ms))).lon;
/** How far to stand back for each kind, in km. */
const BACK = { all: 2.15e9, belt: 1.5e9, near: 8e8, hilda: 2.1e9, ahead: 2.3e9, between: 1.1e10, beyond: 2.5e10 };
/** With Jupiter behind the Sun, a little to the left, so that both camps of Trojans are in the picture. */
const VIEW = (dist = BACK.all) => ({
  mode: 'world',
  focus: 'sun',
  up: 'sun',
  dist: dist * (narrow() ? 1.75 : 1),
  lon: jupiterAt(time.ms) + 166,
  lat: narrow() ? 58 : 46,
  fov: 42,
  k: 1,
  aside: 1,
  roll: narrow() ? 0 : -8,
});

/** Open all of them, one kind, or one of them by its place in the file. Called by choose, which has closed whatever was there. */
export function showRocks(what) {
  const was = state.rocks,
    { rocks } = scene,
    one = typeof what === 'number';
  state.rocks = { by: null, playing: false, wait: 0, turn: false, speeds: SPEEDS, ...was, what, who: null, path: null, group: one ? (was?.group ?? 'all') : what };
  Object.assign(rocks, { on: true, only: isKind(what) ? what : null, chosen: null });
  // The crowd is more fun to see in motion. Whoever opens the page of one of them wants to know where it is now.
  if (!one && (!was || (was.path && time.live))) run();
  else showSpeeds();
  if (one) meet(what, !was);
  else {
    if (was?.playing) stopFinding();
    const { view } = scene.camera,
      dist = BACK[what];
    if (was) fly({ dist: VIEW(dist).dist, lat: view.lat, focus: 'sun', k: 1 }, 3);
    else fly(VIEW(dist), 4.4);
  }
  nameSome();
  fill();
}
/** `kind` is what comes next. */
export function leaveRocks(kind) {
  if (!state.rocks || kind === 'rock') return;
  state.rocks = null;
  Object.assign(scene.rocks, { on: false, round: false, only: null, chosen: null, until: Infinity, share: 1, flash: 0 });
  stopFilling();
  goLive();
}
/** Show the path of one of them, and find out who it is. */
async function meet(n, fresh) {
  const { rocks: here } = state;
  here.lost = false;
  try {
    await roomHere();
    const path = await pathOf(n);
    if (state.rocks !== here) return;
    here.path = path;
    scene.rocks.chosen = { n, path, name: calledAt(n) ?? '' };
    scene.touch();
    // Stand back far enough to see all of its path, but don't move for one that is in the picture already.
    const far = path.a * (1 + path.e) * AU,
      good = clamp(far * 3, 5.5e8, 9e10),
      { dist } = scene.camera.view,
      now = dist / (narrow() ? 1.75 : 1);
    if (fresh) fly(VIEW(good), 4.4);
    else if (now < good * 0.75 || now > good * 3.4) fly({ dist: good * (narrow() ? 1.75 : 1), focus: 'sun', k: 1 }, 3);
    changed();
    const who = await whoIs(n);
    if (state.rocks !== here) return;
    here.who = who;
    scene.rocks.chosen.name = calledBy(who);
  } catch (e) {
    console.warn('afar: asteroid:', e.message);
    if (state.rocks !== here) return;
    here.lost = true;
  }
  scene.touch();
  changed();
  updateAddress();
}
/** What we know of the one that is open. */
export const rockHere = () => state.rocks?.who ?? null;

// --- How they were found ---------------------------------------------------------------------------------------------------

/**
 * Until 1990 only the years race by, and everything stands where it was on the first day of that year. From then on the planets and the
 * asteroids move as well, and new ones light up where the telescopes were looking.
 */
const MOVING = Date.UTC(1990, 0, 1),
  /** How long each part takes, in seconds. */
  EARLY = 21,
  LATELY = 74;
let counting = null;
/** How many were known at a moment. */
export function knownBy(ms) {
  counting ??= files.about && tally(files.about.months);
  return counting?.(ms) ?? 0;
}
/** The moment when so many were known. */
const reached = new Map();
export function whenThere(n) {
  if (!reached.has(n)) {
    let [from, to] = [FIRST, Date.now()];
    while (to - from > DAY) {
      const middle = (from + to) / 2;
      if (knownBy(middle) < n) from = middle;
      else to = middle;
    }
    reached.set(n, to);
  }
  return reached.get(n);
}
/** Play how they were found, stop, or start again. */
export async function pressFinding() {
  const { rocks } = state;
  if (!files.about) return void rocksHere().catch(() => {});
  if (rocks.playing) {
    stopFinding();
    return changed();
  }
  if (rocks.what !== 'all') return choose({ rock: 'all' }), pressFinding();
  rocks.playing = true;
  rocks.speeds = [];
  if (rocks.by === null) {
    rocks.by = FIRST + 30 * DAY;
    rocks.wait = scene.calm ? 0.5 : 3.2;
    setTime(MOVING, 0, null, 'rock');
    fly(VIEW(1.75e9), 3);
  } else if (rocks.by >= MOVING) setTime(rocks.by, paceLately(), null, 'rock');
  scene.rocks.round = false;
  apply();
  showSpeeds();
  changed(true);
}
const paceLately = () => (Date.now() - MOVING) / 1000 / LATELY;
function stopFinding() {
  const { rocks } = state;
  rocks.playing = false;
  if (time.rate) setTime(time.ms, 0, null, 'rock');
  apply();
}
/** Go on from the present, with all that are known. If one of them is open, stay there: people want to know where it is right now. */
export function rocksNow() {
  const { rocks } = state;
  Object.assign(rocks, { by: null, playing: false, wait: 0, speeds: SPEEDS });
  if (typeof rocks.what === 'number') goLive();
  else run();
  apply();
  changed();
}
const run = () => (scene.calm ? goLive() : setTime(Date.now(), PACE, null, 'rock'));
/** Show those that were known by then. */
function apply() {
  const { by, playing } = state.rocks,
    { rocks } = scene;
  rocks.until = by === null ? Infinity : (by - FIRST) / DAY;
  rocks.share = by === null || !files.about ? 1 : Math.max(1, knownBy(by)) / files.about.known;
  rocks.flash = !playing ? 0 : by < MOVING ? 900 : (paceLately() / 86400) * 0.42;
  const lit = playing ? knownBy(by) - knownBy(by - rocks.flash * DAY) : 1;
  rocks.spark = 1.6 * clamp((2500 / Math.max(1, lit)) ** 0.22, 0.5, 1);
  scene.touch();
}

// --- The clock and the strip of time --------------------------------------------------------------------------------------

/** The years up to 1990, when there were few, take up three tenths of the strip. */
const BEND = 0.3;
export const bent = ms => (ms < MOVING ? (BEND * (ms - FIRST)) / (MOVING - FIRST) : BEND + ((1 - BEND) * (ms - MOVING)) / (Date.now() - MOVING));
export const unbent = at => (at < BEND ? FIRST + (at / BEND) * (MOVING - FIRST) : MOVING + ((at - BEND) / (1 - BEND)) * (Date.now() - MOVING));
/** What both show while the asteroids are open: { at, text }. */
export function rocksClock() {
  const { rocks } = state;
  if (!rocks) return null;
  if (rocks.by === null) return { at: 1, text: time.live || time.rate <= 60 ? clock.full(time.ms) : clock.date(time.ms) };
  return { at: bent(rocks.by), text: rocks.by < MOVING ? String(new Date(rocks.by).getUTCFullYear()) : clock.month(rocks.by) };
}
export const rocksEnd = () => (state.rocks ? Date.now() + EVER : null);
/** A hand on the strip. */
export function turnRocks(at) {
  const { rocks } = state;
  if (!files.about) return;
  if (at > 0.996) return rocksNow();
  Object.assign(rocks, { by: Math.max(unbent(at), FIRST + 30 * DAY), playing: false, wait: 0, speeds: [] });
  setTime(Math.max(rocks.by, MOVING), 0, null, 'rock');
  apply();
  changed();
}
onChange(() => {
  const { rocks } = state;
  if (!rocks) return;
  const play = $('.play');
  play.hidden = !files.about;
  play.textContent = rocks.playing ? 'Stop' : 'Play';
});

// --- The heartbeat -------------------------------------------------------------------------------------------------------

/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followRocks(dt, fingers) {
  const { rocks } = state;
  if (!rocks) return false;
  const { camera } = scene,
    jupiter = jupiterAt(time.ms),
    moved = ((((jupiter - (rocks.jupiter ?? jupiter)) % 360) + 540) % 360) - 180;
  if (rocks.turn && Math.abs(moved) < 40) camera.circle(moved);
  rocks.jupiter = jupiter;
  if (!rocks.playing) return false;
  if (rocks.wait > 0) return (rocks.wait -= dt), false;
  if (rocks.by < MOVING) {
    rocks.by += ((MOVING - FIRST) / EARLY) * dt;
    if (rocks.by >= MOVING) setTime(MOVING, paceLately(), null, 'rock');
  } else rocks.by = time.ms;
  if (rocks.by >= Date.now()) {
    rocksNow();
    rocks.done = true;
  } else apply();
  if (!fingers && !camera.flying && rocks.by > MOVING) camera.circle(dt * 0.5);
  return true;
}

// --- For the cards and the strip -----------------------------------------------------------------------------------------

/** How many were found in each year: [{ year, n }]. */
let years = null;
export function byYear() {
  if (!files.about) return [];
  return (years ??= (() => {
    const out = [];
    files.about.months.forEach((n, i) => {
      const year = 1801 + Math.floor(i / 12);
      if (out.at(-1)?.year !== year) out.push({ year, n: 0 });
      out.at(-1).n += n;
    });
    return out;
  })());
}
/** How many there are of a kind. */
export const howMany = kind => GROUPS.reduce((sum, _, i) => sum + (kindOf(i) === kind ? files.about.groups[i] : 0), 0);

/** For what there is to see: on a phone, the card would cover it. */
const look =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
/** What the buttons do, by the second part of their name. */
export const ON_ROCKS = {
  /** 'all', a kind, or one by its place in the file. */
  open: what => choose({ rock: /^\d+$/.test(what) ? +what : what }),
  find: look(() => void pressFinding()),
  /** One by its number, or by its first name. */
  go: who =>
    findRock(who).then(
      n => n !== null && choose({ rock: n }),
      e => console.warn('afar: asteroid:', e.message),
    ),
  /** Any one of them, or of the kind that is open: every other time one that has a name. */
  lucky() {
    const { named, rare } = files.about,
      { count } = scene.rocks,
      { group } = state.rocks,
      end = isKind(group) && group !== 'belt' ? Math.min(rare, count) : count;
    let n;
    for (let tries = 0; tries < 5000; tries++) {
      n = Math.floor(Math.random() < 0.5 ? Math.random() * named : lerp(named, end, Math.random()));
      const path = n !== state.rocks.what && scene.rocks.path(n);
      if (path && (!isKind(group) || kindOf(path.group) === group)) return choose({ rock: n });
    }
  },
  /** Ask again who the one is that is open. */
  meet: () => meet(state.rocks.what),
  /** Get those that we left out on a small device, or try again. */
  all() {
    files.all = true;
    fill();
    changed();
  },
  again: () => (fill(), changed()),
};
/** The two boxes on the card about all of them. */
export function setRound(on) {
  scene.rocks.round = on;
  scene.rocks.gaps = known.about?.rocks.GAPS ?? [];
  if (on) fly({ lat: 74, dist: VIEW().dist * (narrow() ? 1.13 : 1) }, 3); // the words beside the gaps need some room
  show(on);
}
const show = on => (narrow() && on ? openCard(false) : changed());
export function setTurn(on) {
  state.rocks.turn = on;
  show(on);
  // A day a second would be too slow to see that anything stands still.
  if (on && state.rocks.by === null && time.rate < SPEEDS[3][0] && !scene.calm) setTime(time.ms, SPEEDS[3][0], null, 'rock');
}
