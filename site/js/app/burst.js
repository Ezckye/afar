// The page about stars that explode: one of those that will do it one day, over the visitor's city, or one of those that people really saw, from where they stood. The film of the first kind
// goes through the years after the explosion while the stars stand still. That of the second goes from one report to the next, each in its own night. The sums are in ../burst.js, and
// scene/burst.js draws it.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, clock, setTime, setZone, DAY } from './time.js';
import { moment } from '../moment.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { starFacts, starName } from './spots.js';
import { BY_DAY, SEEN, STARS, ageFor, behindBy, burstOf, burstWhat, dayFor, dayOf, elsewhereFor, endFor, fateOf, hourFor, kindFor, lonFor, magAt, momentFor, readBurst, rednessAt, shareOf, sunThen, topOver } from '../burst.js';
import { nightFrom } from '../lights.js';
import { compass, bodyTurn, lookToward } from '../astro.js';
import { num } from '../words.js';
import { apply, clamp, dot, lerp, smooth } from '../math.js';

// --- Which star that is ----------------------------------------------------------------------------------------------------------------------
/** The number of the star at a place in the sky, or -1. */
function starAt(dir) {
  let best = -1,
    near = Math.cos(1.5e-4 * Math.PI);
  (scene.sky.stars ?? []).forEach((s, i) => {
    const by = dot(s.dir, dir);
    if (by > near) [best, near] = [i, by];
  });
  return best;
}
/** All that ../burst.js asks about a star in order to tell what is ahead of it. Null as long as the catalog is on its way. */
export function fateHere(i) {
  if (!known.about?.stars || !scene.sky.stars?.[i]) return null;
  const facts = starFacts(i),
    m = known.about.stars.measure(facts);
  return { ...facts, ...m, fate: fateOf({ ...m, hip: facts.hip }), blast: kindFor(m) };
}
/** What to write into the address for a star, if it will explode or may do so: its name for those that the page knows, or else its number in the catalog. */
export function burstFor(i) {
  const it = fateHere(i),
    key = it?.hip && Object.keys(STARS).find(k => STARS[k].hip === it.hip);
  return key ?? (it?.hip && it.ly && (it.fate === 'yes' || it.fate === 'perhaps') ? `hip-${it.hip}` : null);
}
let numbers = null;
/** Any other star, by its number in the catalog. */
function otherStar(key) {
  const hip = +key.slice(4);
  numbers ??= new Map(scene.sky.stars.map((_, i) => [known.star(i).hip, i]));
  const i = numbers.get(hip),
    it = i !== undefined && burstFor(i) && fateHere(i),
    s = scene.sky.stars[i];
  return it && { name: starName(i), hip, kind: it.blast, ra: s.ra, dec: s.dec, ly: it.ly, before: s.mag, fate: it.fate, letter: it.letter, size: it.size, i };
}

// --- How to stand ----------------------------------------------------------------------------------------------------------------------------
/** With the star in the upper half of the picture, and the land at its foot, if the star isn't too high up for that. A low one stands to the right of the big sentence. */
function standFor({ b, place, base }) {
  const { az, el } = lookToward(place, b.dir, base),
    small = narrow(),
    fov = clamp(el / 0.54, 54, 90) * (small ? 1.1 : 1);
  return { az: az - (small ? 0 : 0.2 * fov * smooth(20, 10, el)), alt: small ? clamp(0.2 * fov, el - 0.24 * fov, el) : Math.max(0.26 * fov, el - 0.3 * fov), fov, see: el };
}
const placeAt = (w, ms) => ({ ...w.place, lon: lonFor(w.place, w.base, ms), hills: w.place });

// --- What is shown ---------------------------------------------------------------------------------------------------------------------------
export function showBurst(what) {
  const { key, day, film } = readBurst(what) ?? readBurst(''),
    was = state.burst;
  if (key === 'all') return showAll(what, was);
  const custom = key.startsWith('hip-');
  if (custom && !(known.about?.stars && scene.sky.stars)) {
    // The catalog is still on its way.
    state.burst = { what, key, waiting: true };
    learn().then(() => state.burst?.what === what && state.burst.waiting && (showBurst(known.about?.stars && scene.sky.stars ? what : ''), changed()));
    return;
  }
  const star = custom ? otherStar(key) : undefined;
  if (custom && !star) return showBurst('');
  const b = burstOf(key, star),
    seen = SEEN[key],
    never = !seen && topOver(state.place, b.dir) < 5,
    place = seen ? seen.there : never ? elsewhereFor(b.dir) : state.place;
  if (was?.stays && was.what === what) return void ((was.stays = false), scene.touch()); // back from something up there: all is as it was
  const when = seen ? { ms: seen.ms } : momentFor(place, b.dir, Date.now(), b.rest),
    w = (state.burst = { what, key, b, place, never, seen: !!seen, base: when.ms, when, star: star?.i, film: null, arrived: moment() });
  setZone(place.tz);
  // The names of planets stand below them. In 1604 there were three right next to it, so its own stands above.
  scene.burst.show = { dir: b.dir, name: seen ? 'The new star' : b.name, over: !!seen, skip: seen ? -1 : starAt(b.dir), mag: 9, red: 0, hurry: false, act: null };
  if (seen) {
    goTo(w, day === null ? seen.ms : hourOn(w, day), 3);
    if (film && !scene.calm) w.film = { kind: 'notes', runs: true, over: false };
    if (!known.about?.burst)
      learn().then(() => {
        if (state.burst !== w) return;
        if (day !== null && !w.film) goTo(w, hourOn(w, day), 0); // now it is known at what hour people saw it
        changed();
      });
    return;
  }
  b.last = endFor(b, place, w.base);
  w.day = dayFor(b, place, w.base);
  const start = day ?? (scene.calm || film ? b.rest : b.first);
  if (day !== null || scene.calm) setTime(msOf(w, clamp(start, 0, b.last)), 0, null, 'burst');
  else if (film) begin(w, 'years', b.last, b.first);
  else begin(w, 'flare', b.rest, b.first);
  update(w);
  fly({ mode: 'ground', place: placeAt(w, time.ms), ...standFor(w) }, was && !was.waiting && was.place === place ? 2 : 3);
  scene.touch();
}
/** All stars that are going to explode, over the visitor's city tonight. */
function showAll(what, was) {
  const { place } = state,
    night = nightFrom(place, Date.now()),
    base = was?.key === 'all' ? was.base : (night?.best ?? Date.now()),
    w = (state.burst = { what, key: 'all', all: true, place, base, night, marks: [], film: null });
  setZone(place.tz);
  scene.burst.show = { marks: [] };
  if (!(was?.key === 'all')) setTime(base, 1, null, 'burst');
  const mark = () => {
    if (state.burst !== w) return;
    w.marks = marksFor(w);
    scene.burst.show = { marks: w.marks };
    if (!was?.stays) fly({ mode: 'ground', place: null, ...bestSide(w) }, was ? 2 : 3);
    scene.touch();
    changed();
  };
  if (known.about?.stars && scene.sky.stars) mark();
  else learn().then(mark);
}
/** The faintest that get a ring. */
const RINGED = 4.6;
function marksFor() {
  const out = [];
  for (const [i, s] of scene.sky.stars.entries()) {
    if (s.mag > 6) break; // the brightest come first
    const it = fateHere(i);
    if (it?.fate !== 'yes') continue;
    const key = burstFor(i),
      named = !!it.name;
    out.push({ i, key, dir: s.dir, mag: s.mag, name: s.mag < RINGED && (named || s.mag < 3.4) ? starName(i) : null, act: key && { burst: key }, rank: 16 - s.mag + (named ? 1 : 0), large: s.mag < 2.5 });
  }
  return out;
}
/** How many of them are up now, and how many stars there are to be seen in all: { up, all }. */
export function countAll(w, ms = time.ms) {
  const { up } = compass(w.place.lat, w.place.lon),
    turn = bodyTurn('earth', ms),
    zenith = apply(turn, up),
    over = dir => dot(dir, zenith) > 0.05;
  return { up: w.marks.filter(m => over(m.dir)).length, all: (scene.sky.stars ?? []).filter(s => s.mag < 6 && over(s.dir)).length };
}
/** Where most of the bright ones stand, and most of them in the middle. */
function bestSide(w) {
  const at = w.marks.map(m => ({ ...lookToward(w.place, m.dir, time.ms), light: 10 ** (-0.25 * m.mag) })).filter(m => m.el > 5 && m.el < 72),
    small = narrow(),
    fov = small ? 92 : 84,
    near = (m, az) => m.light * Math.max(0, 1 - Math.abs(((((m.az - az) % 360) + 540) % 360) - 180) / (fov * 0.6));
  let best = { az: 180, sum: 0, el: 34 };
  for (let az = 0; az < 360; az += 10) {
    const sum = at.reduce((sum, m) => sum + near(m, az), 0);
    if (sum > best.sum) best = { az, sum, el: at.reduce((up, m) => up + m.el * near(m, az), 0) / sum };
  }
  return { az: best.az - (small ? 0 : 9), alt: clamp(best.el - (small ? 0.2 : 0.13) * fov, (small ? 0.2 : 0.26) * fov, 62), fov }; // above the big sentence, and to the right of it
}
export function leaveBurst(kind) {
  const w = state.burst;
  if (!w || kind === 'burst') return;
  if ((kind === 'spot' || kind === 'sat') && state.view === 'ground' && !w.waiting) {
    if (w.film?.runs) halt(w); // to read about something up there
    return;
  }
  state.burst = scene.burst.show = null;
  setZone(state.place.tz);
  if (scene.camera.view.mode === 'ground' && scene.camera.view.place) scene.camera.go({ place: null }, { seconds: 0, ms: time.ms });
  scene.touch();
}
/** From a star or a planet that was up there with it. */
export function backToBurst() {
  state.burst.stays = true;
  choose({ burst: state.burst.what });
}
/** The visitor has moved to another city. */
export function moveBurst() {
  const { key } = state.burst;
  choose({ burst: SEEN[key] ? '' : burstWhat({ key }) });
}

/** What goes into the address: the star, and the day if the clock has been stopped at another one than that which the page opens with. */
export function burstHere(what = '') {
  const w = state.burst;
  if (!w?.b) return what;
  const age = ageOf(w),
    { runs, kind } = w.film ?? {},
    usual = Math.abs(age - (w.when.ms - w.b.zero) / DAY) < 0.6 || (!w.seen && Math.abs(age - w.b.rest) < 1);
  return burstWhat({ key: w.key, film: runs && (kind === 'years' || kind === 'notes'), day: runs || usual ? null : Math.round(age) });
}

// --- Those that people saw -------------------------------------------------------------------------------------------------------------------
/** What people wrote about it, in order: { line, small, ms, noon }. Empty as long as the texts are on their way. */
export function notesOf(w) {
  const told = w.seen && known.about?.burst?.TOLD[w.key].notes;
  if (!told) return [];
  const { place, b, when } = w;
  return (w.notes ??= told.map(({ on, at, ...note }) => ({ ...note, ms: at ? dayOf(...at) : on ? hourFor(place, b.dir, dayOf(...on, 12 - place.lon / 15), note.noon).ms : when.ms })));
}
/** Which of them the clock stands at, or -1. */
export const noteAt = w => notesOf(w).findIndex(note => Math.abs(note.ms - w.base) < 6e4);
/** The best hour of the day on which it was so old, or that of a report from about then. */
function hourOn(w, age) {
  const { b, place } = w,
    ms = b.zero + age * DAY,
    note = notesOf(w).find(note => Math.abs(note.ms - ms) < 0.6 * DAY);
  return note?.ms ?? hourFor(place, b.dir, ms).ms;
}
/** Stand there at that moment and look at it. */
function goTo(w, ms, seconds = 2.2) {
  Object.assign(w, { base: ms, arrived: moment() });
  w.b.rest = (ms - w.b.zero) / DAY;
  setTime(ms, 0, null, 'burst');
  update(w);
  fly({ mode: 'ground', place: w.place, ...standFor(w) }, seconds);
  scene.touch();
}
/** How long to stay with one of them, in seconds: until the camera is there, and then as long as it takes to read. */
const staysFor = ({ line, small }) => 2.4 + 0.045 * (line.length + small.length);
/** On to the next one, or the end. */
function turnPage(w) {
  const notes = notesOf(w),
    i = noteAt(w);
  if (i >= 0 && moment() - w.arrived < 1000 * staysFor(notes[i])) return;
  const next = notes.find(note => note.ms > w.base + 6e4);
  if (next) goTo(w, next.ms);
  else w.film = { ...w.film, runs: false, over: true };
  changed();
}

// --- Its age, and the film -------------------------------------------------------------------------------------------------------------------
/** The clock and the age go together. On the day that the page opens with, the hour is the best one for this star, and from then on the stars stand still. */
export const msOf = ({ b, base }, age) => base + (age - b.rest) * DAY;
export const ageOf = ({ b, base }, ms = time.ms) => b.rest + (ms - base) / DAY;
/** How many seconds it takes until the star is at its best, or until it is gone. */
const FLARES = 6.5,
  TURNS = 4;
const lasts = ({ b }) => clamp(16 + b.last / 50, 16, 56);
/** Once the star is gone from the blue sky, there is nothing to see by day. From 0 to 1. */
const empty = (w, age, ms) => smooth(BY_DAY, BY_DAY + 0.8, magAt(w.b, age)) * smooth(-3, 9, sunThen(w.place, w.base, ms));
/** Let days go by until the star is so old: `flare` when it comes up, `years` for all that comes after that, and `to` for a certain day. */
function begin(w, kind, to, from = ageOf(w)) {
  const { b } = w,
    bent = Math.max(0.25, Math.abs(to - from) / 24), // the first days go by slowly, because so much happens in them
    pace = {
      flare: age => ((Math.max(age - from, 0) + bent) * Math.log1p((to - from) / bent)) / FLARES,
      years: (age, ms) => (b.last / lasts(w)) * lerp(0.25, 1.06, smooth(b.rest, b.rest + 0.07 * b.last, age)) * (1 + 1.8 * empty(w, age, ms)),
      to: () => Math.max(1, (to - from) / TURNS),
    }[kind];
  w.film = { kind, runs: true, over: false, to };
  setTime(msOf(w, from), 1, msOf(w, to), 'burst', ms => (scene.camera.flying ? 1 : (pace(ageOf(w, ms), ms) * DAY) / 1000));
}
function halt(w) {
  w.film = { ...w.film, runs: false };
  setTime(time.ms, 0, null, 'burst');
}
/** Give the picture what belongs to this moment. */
function update(w) {
  const { b, film } = w,
    age = ageOf(w);
  Object.assign(scene.burst.show, { mag: magAt(b, age), red: rednessAt(b, age), hurry: !w.seen && (!!film?.runs || Math.abs(age - b.rest) > 0.6) });
  if (age <= 0 && !w.seen) scene.burst.show.mag = b.before;
}
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followBurst() {
  const w = state.burst;
  if (!w || w.waiting) return false;
  if (w.all) {
    const says = `all${w.marks.length}${Math.floor(time.ms / 6e5)}`;
    return says !== told && ((told = says), true);
  }
  const { film, b } = w,
    { camera } = scene;
  if (film?.runs && film.kind === 'notes') {
    if (notesOf(w).length) turnPage(w);
  } else if (film?.runs && !time.rate && !time.until) {
    w.film = { ...film, runs: false, over: film.kind === 'years' };
    changed();
  }
  update(w);
  if (camera.view.mode === 'ground' && !camera.flying) camera.go({ place: placeAt(w, time.ms) }, { seconds: 0, ms: time.ms });
  const age = ageOf(w),
    says = [w.what, w.film?.runs, Math.floor(age), Math.round(magAt(b, age) * 5)].join();
  return says !== told && ((told = says), true);
}
/** "Day 400", or for the old ones the date that people wrote then. */
export const dateOf = (w, ms = time.ms) => clock.long(ms - (w.seen ? behindBy(ms) * DAY : 0));
export function burstClock() {
  const w = state.burst;
  if (!w || w.waiting || w.all) return null;
  const age = ageOf(w);
  return { at: shareOf(w.b, age), text: w.seen ? dateOf(w) : age <= 0 ? 'Before the explosion' : `Day ${num(Math.max(1, Math.round(age)))}` };
}
/** Take the film to another moment, by hand. `share` is one of the length of the strip. */
export function turnBurst(share) {
  const w = state.burst,
    age = Math.max(ageFor(w.b, share), w.b.first);
  if (w.seen) {
    const close = notesOf(w).find(note => Math.abs(shareOf(w.b, (note.ms - w.b.zero) / DAY) - share) < 0.012) ?? (share < 0.004 && notesOf(w)[0]);
    w.film = null;
    goTo(w, close ? close.ms : hourOn(w, age), 0);
    return void changed();
  }
  if (w.film?.runs && w.film.kind === 'years') return begin(w, 'years', w.b.last, age);
  w.film = null;
  setTime(msOf(w, age), 0, null, 'burst');
  changed();
}
/** Play on, or stop. */
export function pressBurst() {
  const w = state.burst;
  if (w.film?.runs) halt(w);
  else if (w.seen) {
    if (w.base >= (notesOf(w).at(-1)?.ms ?? Infinity) - 6e4) goTo(w, notesOf(w)[0].ms);
    w.film = { kind: 'notes', runs: true, over: false };
  } else begin(w, 'years', w.b.last, ageOf(w) >= w.b.last - 1 ? w.b.first : ageOf(w));
  changed();
}
onChange(() => {
  const w = state.burst;
  if (!w || w.waiting || state.pick?.burst === undefined) return;
  const button = $('.play');
  button.hidden = !!w.all || scene.calm;
  if (!button.hidden) button.textContent = w.film?.runs ? 'Stop' : w.film?.over ? 'Again' : 'Play';
});

// --- What the buttons do ---------------------------------------------------------------------------------------------------------------------
export const ON_BURST = {
  /** All that comes after the explosion. */
  film() {
    pressBurst();
  },
  /** To the day on which it stands in the blue sky, or back to the night. */
  day() {
    const w = state.burst,
      noon = notesOf(w).find(note => note.noon);
    if (w.seen) {
      w.film = null;
      goTo(w, w.base === noon?.ms ? w.when.ms : noon.ms);
      return void changed();
    }
    const to = Math.abs(ageOf(w) - w.day) < 1 ? w.b.rest : w.day;
    if (scene.calm || to < ageOf(w)) {
      w.film = null;
      setTime(msOf(w, to), 0, null, 'burst');
      scene.touch();
    } else begin(w, 'to', to);
    changed();
  },
  /** For whoever wants less motion: some time later, without anything on the way there. */
  later() {
    const w = state.burst,
      notes = notesOf(w);
    if (w.seen) {
      if (notes.length) goTo(w, (notes.find(note => note.ms > w.base + 6e4) ?? notes[0]).ms);
      return void changed();
    }
    const age = ageOf(w),
      next = ageFor(w.b, Math.min(1, shareOf(w.b, age) + 0.07));
    setTime(msOf(w, age >= w.b.last - 1 ? w.b.rest : next), 0, null, 'burst');
    scene.touch();
    changed();
  },
};
