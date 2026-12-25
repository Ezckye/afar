// Gravitational waves that have gone through the visitor: which one, the film of it in slow motion, and its sound. The sums are in ../ripples.js and
// ../chirp.js, and scene/ripples.js draws it.
import { state, scene, changed, narrow, onChange, toast, $ } from './state.js';
import { time, clock, setTime, showSpeeds } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { learn, known } from './know.js';
import { keepDay, ownDay } from './born.js';
import { updateQuietly } from './share.js';
import { local } from '../feeds.js';
import * as radio from '../radio.js';
import { anySide, axesOf, listOf, nearBirthday, partsOf, planOf, sideOf, soundOf, tableOf, throughYou, waveOf } from '../ripples.js';
import { EARTH_R, bodyTurn, earth, ground } from '../astro.js';
import { RAD, apply, clamp, fromSky, mul, toSky, unit } from '../math.js';

/** The page opens with the first one that was ever caught. */
export const FIRST = 'GW150914';
const FOV = 28, // from far off, so that strings before and behind the Earth look alike
  /** How far from the middle of the Earth the outermost of them get, in its radii. */
  STRINGS = 2.3,
  /** Seconds between the first time that a wave goes by and the second one. */
  PAUSE = 1.2,
  /** How often one hears it, with how much silence in between, and how finely it is worked out. */
  TIMES = 3,
  BREATH = 0.4,
  RATE = 24000;

// --- The list --------------------------------------------------------------------------------------------------------------------------------
export const files = { list: null, trouble: false };
let asking = null;
/** Every wave that has been caught, the oldest first. Null if they can't be had. */
export const wavesHere = () =>
  files.list
    ? Promise.resolve(files.list)
    : (asking ??= local.waves().then(
        d => {
          files.trouble = false;
          return (files.list = listOf(d));
        },
        e => {
          console.warn('afar: waves:', e.message);
          files.trouble = true;
          return (asking = null);
        },
      ));
/** What can stand in the address: all of them, the one next to one's own birthday, the latest, or a name like GW150914 or S270115ab. */
export const isRipple = what => /^(all|birthday|latest|(GW|S)\d{6}(_\d{6}|[a-z]+)?)$/.test(what);
/** The day it was at some moment in the visitor's city, like "2015-09-14". */
const dayOf = ms => new Intl.DateTimeFormat('en-CA', { timeZone: state.place.tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
/** Which wave came closest to one of the visitor's birthdays, or null if we don't know when that is. */
export function birthdayWave() {
  const own = ownDay();
  return own && files.list && nearBirthday(files.list, own.day, dayOf);
}
/** How old the visitor was at some moment, or null if we don't know. Less than 0 is before they were born. */
export function ageThen(ms) {
  const own = ownDay();
  if (!own) return null;
  const [a, b] = [own.day, dayOf(ms)].map(d => d.split('-').map(Number));
  return b[0] - a[0] - +(b[1] < a[1] || (b[1] === a[1] && b[2] < a[2]));
}
/** The later ones have the time in their names. Without it, "GW200105" is the first one of that day. */
const called = what => files.list.find(({ name }) => name === what) ?? files.list.find(({ name }) => name.startsWith(`${what}_`));
const whichOne = what => (what === 'birthday' ? birthdayWave()?.e : what === 'latest' ? files.list.at(-1) : called(what === 'all' ? FIRST : what));

// --- The page --------------------------------------------------------------------------------------------------------------------------------
export function showRipples(what) {
  const was = state.ripples;
  if (!known.about) learn().then(() => known.about && state.ripples && changed());
  radio.rest();
  if (!files.list) {
    const r = (state.ripples = { what, waiting: true });
    fly({ mode: 'world', focus: 'earth', up: 'earth', dist: 15e4 * (narrow() ? 2 : 1), fov: FOV, k: 0.42, aside: 1, roll: 0, turn: 0 }, 3.4);
    wavesHere().then(() => {
      if (state.ripples !== r) return;
      if (files.list) showRipples(what);
      changed(true);
    });
    return;
  }
  const asks = what === 'birthday' && !ownDay(), // then we have to ask for it, over the picture of the first one
    e = whichOne(asks ? 'all' : what);
  if (!e) {
    choose({ ripples: 'all' });
    updateQuietly();
    return toast('No wave of that name is known.');
  }
  open(e, { what, asks }, was && !was.waiting ? 2.8 : 4.6);
}
function open(e, more, seconds) {
  const { place } = state,
    tall = narrow(),
    wave = waveOf(e),
    plan = planOf(wave),
    city = unit(apply(bodyTurn('earth', e.ms), ground(place.lat, place.lon))),
    dir = e.from ? fromSky(e.from.ra, e.from.dec) : anySide(city, tall),
    through = throughYou(toSky(dir), place, e.ms),
    speeds = [1 / plan.slow, 0.2 / plan.slow, 1].map(v => [v, v === 1 ? 'Real time' : `${roundly(1 / v)} times slower`]),
    // `felt` is how the wave goes up and down in the visitor's city, from one end of the strip to the other
    r = (state.ripples = { ...more, waiting: false, e, wave, plan, through, guess: !e.from, from: e.ms + plan.from * 1000, to: e.ms + plan.to * 1000, round: 1, rests: 0, ready: false, over: false, fast: 1 / plan.slow, speeds, heard: null, stage: '' }),
    many = 5000;
  r.felt = Float32Array.from({ length: many + 1 }, (_, i) => partsOf(wave, (r.from + ((r.to - r.from) * i) / many - through.ms) / 1000)[0]);
  scene.ripples.on = 0; // it comes in softly, also after another one
  scene.ripples.show = { wave, plan, table: tableOf(wave, plan), axes: axesOf(dir), ms: e.ms, place, name: place.name, much: plan.much };
  r.over = scene.calm; // then it only stands there
  setTime(r.over ? through.ms : r.from, 0, r.over ? null : r.to, 'ripples'); // the film begins when we are there
  fly(poseOf(plan), seconds, sideOf(dir, city, tall, unit(mul(earth(e.ms), -1))));
  showSpeeds();
}
/** So far away that there is room for the wave before and after the Earth. On a phone, where it runs up or down, the strings have to fit in between the edges. */
function poseOf({ wide }) {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    half = narrow() ? Math.max(0.9 * wide, (STRINGS * EARTH_R * h) / w) : wide / Math.min(1, (w / h) * 0.72);
  return { mode: 'world', focus: 'earth', up: 'earth', dist: half / Math.tan((FOV / 2) * RAD), fov: FOV, k: 0.42, aside: 1, roll: 0, turn: 0 };
}
/** 40, 150, 200: no more digits than one can picture. */
const roundly = n => (n < 100 ? Math.round(n) : Math.round(n / 10) * 10);
/** The visitor has moved, and the wave got there at another moment. */
export function moveRipples() {
  const { what, waiting } = state.ripples;
  if (!waiting) showRipples(what);
}
/** `kind` is what comes next. */
export function leaveRipples(kind) {
  if (!state.ripples || kind === 'ripples') return;
  state.ripples = null;
  scene.ripples.show = null;
  scene.ripples.runs = false;
  radio.rest();
  scene.touch();
}

// --- The film --------------------------------------------------------------------------------------------------------------------------------
/** Let the clock run from some moment to another. */
const run = (r, from, until) => setTime(from, r.fast, until, 'ripples');
function again(r) {
  Object.assign(r, { round: 1, rests: 0, over: false });
  run(r, r.from, r.to);
  changed();
}
/** The button next to the strip, and the space bar. */
export function pressRipples() {
  const r = state.ripples;
  if (!r || r.waiting || !r.ready) return;
  if (r.over) return again(r);
  if (!time.until) r.over = true; // between the two times that it comes by
  else if (time.rate) setTime(time.ms, 0, time.until, 'ripples');
  else run(r, time.ms, time.until);
  changed();
}
/** A hand on the strip. */
export function turnRipples(at) {
  const r = state.ripples;
  if (r.waiting) return;
  Object.assign(r, { ready: true, over: false, round: 2, rests: 0 });
  setTime(clamp(at, r.from, r.to - 0.01), 0, r.to, 'ripples');
  changed();
}
/** What there is to say goes with these. Counted in seconds of the film, before and after the wave is strongest in the visitor's city. */
export function stageOf(r) {
  if (r.waiting) return files.trouble ? 'trouble' : 'waiting';
  if (r.asks) return 'asks';
  if (r.heard) return 'heard';
  if (r.over) return 'rest';
  if (r.round === 2) return 'again';
  const s = ((time.ms - r.through.ms) / 1000) * r.plan.slow;
  return s < -2.8 ? 'comes' : s < 1 ? 'here' : 'gone';
}
/** Once a frame. Returns whether there is something else to say. */
export function followRipples(dt) {
  const r = state.ripples;
  if (!r || state.pick?.ripples === undefined) return false;
  if (!r.waiting) {
    scene.ripples.runs = time.rate > 0;
    if (r.heard && performance.now() > r.heard.until) {
      r.heard = null;
      changed();
    }
    if (!r.ready) {
      if (!scene.camera.flying && scene.ripples.on === 1) {
        r.ready = true;
        if (!r.over) run(r, time.ms, r.to);
        changed();
      }
    } else if (!r.over && !time.rate && !time.until) {
      // It has gone by. After a while it comes once more, and stops where it is strongest for whoever watches.
      r.rests += dt;
      if (r.round === 2) {
        r.over = true;
        changed();
      } else if (r.rests > PAUSE) {
        r.round = 2;
        run(r, r.from, r.through.ms);
      }
    }
  }
  const stage = stageOf(r),
    other = stage !== r.stage;
  r.stage = stage;
  return other;
}
/** The clock shows thousandths here, to see how slowly it goes. When exactly a wave came is only known to a tenth of a second. */
export const rippleClock = () => (state.ripples && !state.ripples.waiting ? { at: time.ms, text: clock.finest(time.ms) } : null);
onChange(() => {
  const r = state.ripples;
  document.body.classList.toggle('rippling', !!r);
  if (!r) return;
  const button = $('.play');
  button.hidden = r.waiting || !r.ready;
  button.textContent = r.over ? 'Again' : time.rate || !time.until ? 'Stop' : 'Play';
});

// --- Its sound -------------------------------------------------------------------------------------------------------------------------------
async function hear() {
  const r = state.ripples;
  if (!r || r.waiting) return;
  if (r.heard) {
    radio.rest();
    r.heard = null;
    return changed();
  }
  radio.speaker();
  await Promise.race([radio.wake(), new Promise(done => setTimeout(done, 800))]).catch(() => {});
  if (state.ripples !== r) return;
  if (!radio.awake()) return toast('Your browser doesn’t let Afar play sound.');
  const { samples, octaves } = soundOf(r.wave, RATE);
  let at = radio.now() + 0.12;
  for (let i = 0; i < TIMES; i++) at = radio.play(samples, RATE, at, 0.8) + BREATH;
  r.heard = { octaves, until: performance.now() + (at - BREATH - radio.now()) * 1000 };
  changed();
}

/** The one before or after it on the list. */
export function besideThis(by) {
  const { e } = state.ripples;
  return files.list[files.list.indexOf(e) + by] ?? null;
}
/** What the buttons do, by the second part of their name. */
export const ON_RIPPLES = {
  open: (what = 'all') => choose({ ripples: what }),
  hear,
  again: () => state.ripples?.ready && again(state.ripples),
  step(by) {
    const e = besideThis(+by);
    if (e) choose({ ripples: e.name });
  },
  retry: () => choose({ ripples: state.ripples?.what ?? 'all' }),
  /** How fast it goes: real time is over before one can blink. */
  speed(rate) {
    const r = state.ripples;
    if (r.waiting) return;
    r.fast = rate;
    if (r.over && r.ready) return again(r);
    if (time.rate) run(r, time.ms, time.until);
    showSpeeds();
  },
  /** The visitor has said when they were born. */
  born(day) {
    if (!keepDay(day)) return;
    openCard(!narrow());
    choose({ ripples: 'birthday' });
  },
};
