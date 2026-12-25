// A birthday: how far the light that left the Earth that day has come, which stars it has passed, and what the sky was like that night.
import { state, scene, changed, narrow, store, onChange, toast, $ } from './state.js';
import { time, setTime, goLive, setZone, MIN, HOUR } from './time.js';
import { choose, findInSky, fly, openCard, startOf } from './navigate.js';
import { goToYear } from './years.js';
import { wanderers } from './tonight.js';
import { starName } from './spots.js';
import { known } from './know.js';
import { followWay, leaveWay, ON_WAY, pressWay, showWay, turnWay, wayWord } from './wake.js';
import { comingOf, landmarksOf, noonOf, reachOf, starOf, YEAR } from '../born.js';
import * as places from '../place.js';
import { lookToward, earth } from '../astro.js';
import { yearOf } from '../launches.js';
import { LY } from '../stars.js';
import { clamp, mul, unit } from '../math.js';

let told = null; // for a private window, where the browser keeps nothing
/** The visitor's own day, as they told us: { day, place }. `place` is where that was, if it was somewhere else. It is kept in this browser only. */
export function ownDay() {
  const kept = told ?? store.get('born');
  return kept?.day && noonOf(kept.day) !== null ? kept : null;
}
function remember(own) {
  told = own;
  store.set('born', own);
}
/** Today by the visitor's own clock, like "2026-12-24". */
export const today = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
/** Where the night of that day is shown. */
export const birthplace = () => state.born?.place ?? state.place;

/** All there is to a day: when it was, whose it is, and how far its light has come. */
function begin(day, own, place = null) {
  const ms = noonOf(day, (place ?? state.place).lon);
  if (ms === null) return null;
  return { day, ms, own, place, page: 'light', whole: Math.max(reachOf(ms), 1 / 8766), reach: 0, playing: false };
}
/** Open a day that is not the visitor's own: one of those that everyone knows, or one from a link. */
export function openDay(day, page = wanted, against) {
  const born = begin(day, false);
  if (!born) return false;
  state.born = Object.assign(born, against && { way: { against } });
  choose({ born: page });
}
/** The page that is meant while we ask for the day. */
export let wanted = 'light';
/** Open the visitor's own, or ask for it. `against` is what to measure against, see wake.js. */
export function openOwn(page = 'light', against) {
  const own = ownDay();
  wanted = page;
  state.born = own && Object.assign(begin(own.day, true, own.place), against && { way: { against } });
  choose({ born: own ? page : 'ask' });
}
/** Keep the day that somebody types in. Returns whether it can be one. */
export function keepDay(day) {
  const can = noonOf(day) !== null;
  if (can) remember({ day, place: ownDay()?.place ?? null });
  else toast('Pick a day between 1800 and today.');
  return can;
}
/** What the button below the date does. */
export const tellDay = day => keepDay(day) && openOwn(wanted);

/** What a star is called here. This one goes by a name that hardly anyone knows. */
export const called = i => starName(i).replace('Rigil Kentaurus', 'Alpha Centauri');
/** Which stars the light has passed, which come next, and the birthday star. Null until we know how far they are. */
export function starsOf(born) {
  const { stars, names } = scene.sky;
  if (!known.moves || !names) return null;
  if (born.stars?.lat === state.place.lat) return born.stars;
  const { whole } = born,
    own = new Set(names.filter(([, name]) => !/\d/.test(name)).map(([i]) => i)), // and not "268 G. Cet"
    { lat } = state.place, // it should be one that they can go out and see
    has = i => own.has(i);
  return (born.stars = {
    lat,
    star: starOf(stars, whole, lat, has),
    count: stars.filter(s => s.mag <= 6.5 && s.ly && s.ly <= whole).length,
    passed: landmarksOf(stars, has, whole, narrow() ? 9 : 14, whole * 0.045),
    coming: comingOf(stars, has, whole, 3),
  });
}

// --- The light -----------------------------------------------------------------------------------------------------------

/** How many seconds it takes on the picture. */
const lasts = whole => clamp(8 + whole * 0.28, 9, 24);
/** How far to stand back to see all of it. As long as it is small we are closer, or there would be nothing to see. */
const distance = ({ reach, whole }) => Math.max(3.9 * (reach + 0.28 * whole), 0.16) * 0.8 * (narrow() ? 1.62 : 1) * LY;
/** Circles to measure it by, up to the first that it has not got to yet: [light-years, how old that is]. */
function ringsOf({ whole, own }) {
  const early = [[1 / 365.25, '1 day'], [7 / 365.25, '1 week'], [1 / 12, '1 month'], [0.25, '3 months'], [0.5, '6 months'], [1, '1 year'], [2, '2 years'], [3, '3 years']],
    step = [1, 2, 5, 10, 20, 50, 100].find(s => whole / s <= 4.6),
    all = whole < 2.5 ? early.filter(([r]) => r > whole / 12) : Array.from({ length: Math.ceil(whole / step) }, (_, n) => [(n + 1) * step, `${(n + 1) * step} years`]),
    beyond = all.findIndex(([r]) => r > whole);
  return all.slice(0, beyond < 0 ? all.length : beyond + 1).map(([r, text]) => [r, own ? `Age ${text.replace(/ years?$/, '')}` : `After ${text}`]);
}
/** The names on the picture: "Sirius, age 8", or the year for a day that belongs to nobody in particular. */
function marksOf(born) {
  const found = starsOf(born);
  if (!found) return [];
  const { stars } = scene.sky,
    { star, passed, coming } = found,
    mine = star && !star.next ? star.i : -1,
    when = ly => (born.own ? `age ${Math.floor(ly)}` : new Date(born.ms + ly * YEAR).getUTCFullYear()),
    mark = i => ({ i, ly: Math.min(stars[i].ly, i === mine ? born.whole : Infinity), text: i === mine ? `${called(i)}, ${born.own ? 'your birthday star' : 'the star of that day'}` : `${called(i)}, ${when(stars[i].ly)}` });
  const list = passed.filter(i => i !== mine && (mine < 0 || Math.abs(stars[i].ly - stars[mine].ly) > 0.05)).map(mark);
  if (mine >= 0) list.push(mark(mine));
  const [next] = coming;
  return next === undefined ? list : [...list, { i: next, ly: stars[next].ly, text: `${called(next)}, next`, next: true }];
}
function showLight() {
  const { born } = state,
    again = born.shown;
  Object.assign(born, { page: 'light', shown: true, seen: null, wait: 0.5, playing: !again && !scene.calm });
  born.reach = born.playing ? 0 : born.whole;
  scene.among.light = { reach: born.reach, whole: born.whole, rings: ringsOf(born), marks: marksOf(born) };
  born.dist = distance(born);
  fly({ ...startOf('stars'), dist: born.dist, lat: 21, roll: narrow() ? 0 : -8 }, 5);
}
/** Move the light to where it was after so many light-years, and stand as far back as that takes, unless someone has chosen a place of their own. */
function moveLight(reach, turn = 0) {
  const { born } = state,
    { camera } = scene,
    ours = Math.abs(camera.view.dist / born.dist - 1) < 1e-6;
  born.reach = scene.among.light.reach = clamp(reach, 0, born.whole);
  born.dist = distance(born);
  camera.circle(turn, ours ? born.dist : camera.view.dist);
  scene.touch();
}
/** Play on, stop, or start again from the first day. */
export function pressBorn() {
  const { born } = state;
  if (state.pick.born === 'way') return pressWay();
  if (state.pick.born === 'night') return choose({ born: 'night' });
  if (born.reach >= born.whole) {
    moveLight(0);
    if (!scene.calm) fly({ dist: born.dist }, 1.6);
  }
  born.playing = !born.playing;
  scene.touch();
  changed();
}
/** Go to a moment on the strip of time. */
export function goToAge(ms) {
  if (state.pick.born === 'way') return turnWay(ms);
  state.born.playing = false;
  moveLight((ms - state.born.ms) / YEAR);
  changed();
}

// --- The night -----------------------------------------------------------------------------------------------------------

/** From when to when it is dark there, and when the Sun comes up. If it never gets dark, or never light, the hours around midnight. */
function nightOf(place, noon) {
  const dark = places.night(place, noon);
  if (!dark || dark.always) {
    const around = dark ? 6 : 2.5;
    return { start: noon + (12 - around) * HOUR, end: noon + (12 + around) * HOUR, bright: !dark, always: !!dark };
  }
  let rise = dark.end;
  while (places.sunHeight(place, rise) < -0.4 && rise < dark.end + 6 * HOUR) rise += 2 * MIN;
  return { ...dark, rise: rise < dark.end + 6 * HOUR ? rise : null };
}
const wide = () => (narrow() ? 84 : 76);
function showNight() {
  const { born } = state,
    place = birthplace(),
    dark = (born.dark = nightOf(place, born.ms)),
    from = dark.start - 10 * MIN,
    to = dark.rise ? dark.rise + 6 * MIN : dark.end,
    pace = (to - from) / 50e3, // it takes some fifty seconds
    { seen } = born,
    look = { az: place.lat < 0 ? 0 : 180, alt: 28, fov: wide() };
  Object.assign(born, { page: 'night', there: true, seen: null, look });
  setZone(place.tz);
  if (seen) setTime(seen, 1, null, 'born');
  else if (scene.calm) setTime((dark.start + dark.end) / 2, 0, null, 'born');
  // Slower at both ends, when there is most to see.
  else setTime(from, 60, to, 'born', ms => (scene.camera.flying && ms < dark.start + HOUR ? Math.min(60, pace) : dark.rise && ms > dark.end ? pace * 0.55 : pace * 1.12));
  fly({ mode: 'ground', place: born.place, ...look }, 3);
}
/** Turn to where the Sun will come up, unless someone is looking at something else. */
function faceSunrise(born) {
  const { view } = scene.camera,
    { rise } = born.dark,
    { look } = born;
  if (!look || !rise || scene.calm || time.ms < born.dark.end - 40 * MIN || time.rate < 2) return;
  born.look = null;
  if (view.az !== look.az || view.alt !== look.alt) return;
  const { az } = lookToward(birthplace(), unit(mul(earth(rise), -1)), rise);
  fly({ az, alt: 13, fov: wide() - 14 }, 7);
}

// --- Coming and going ----------------------------------------------------------------------------------------------------

/** Go back to one of these pages, to where someone was reading. */
export function readOn(page) {
  choose({ born: page });
  openCard();
  $('#card .inside').scrollTop = state.born.read?.[page] ?? 0;
}
export function showBorn(page, moved) {
  if (page === 'light') showLight();
  else if (page === 'night') showNight();
  else if (page === 'way') showWay();
  else if (moved) fly(startOf('stars'), 3);
}
/** What can be opened from these pages. From all of those, "Back" leads here again. */
const LEADS_BACK = new Set(['born', 'star', 'spot', 'eclipse', 'world', 'years', 'shower']);
/** Leave what was open, for something of this kind. */
export function leaveBorn(kind) {
  const { born } = state,
    page = state.pick?.born;
  scene.among.light = null;
  if (!born) return;
  born.playing = false;
  if (page === 'way') leaveWay();
  if (page) born.read = { ...born.read, [page]: $('#card .inside').scrollTop };
  if (born.there) {
    if (page) born.seen = kind === 'born' ? null : time.ms; // that night goes on from there, once we are back from something in its sky
    if (kind === 'spot' && state.view === 'ground') setTime(time.ms, 1); // a closer look at something in the sky of that night
    else {
      born.there = false;
      setZone(state.place.tz);
      goLive();
      if (born.place && scene.camera.view.mode === 'ground') scene.camera.go({ place: null }, { seconds: 0, ms: time.ms });
    }
  }
  if (!LEADS_BACK.has(kind)) state.born = null;
}
/** Once a frame. Says whether the light has moved on. `fingers` is how many are on the picture. */
export function followBorn(dt, fingers) {
  const { born, pick } = state,
    page = pick?.born;
  if (!born || !page || page === 'ask') return false;
  if (page === 'way') return followWay(dt);
  if (page === 'night') {
    if (!time.rate && !time.until && time.borrowed && !scene.calm) setTime(time.ms, 1, null, 'born');
    if (!fingers && !scene.camera.flying) faceSunrise(born);
    return false;
  }
  const { light } = scene.among;
  if (light && !light.marks.length) light.marks = marksOf(born); // the stars may only just have got their places
  if (!born.playing || scene.camera.flying) return false;
  born.wait -= dt;
  if (born.wait > 0) return false;
  const { whole, reach } = born,
    left = 1 - reach / whole;
  moveLight(reach + ((dt * whole) / lasts(whole)) * clamp(left * 6, 0.2, 1), fingers || scene.calm ? 0 : dt * 1.7);
  if (born.reach >= whole) {
    born.playing = false;
    changed();
  }
  return true;
}
onChange(() => {
  const page = state.pick?.born;
  if (page !== 'light' && page !== 'way') return;
  const play = $('.play');
  play.hidden = false;
  play.textContent = page === 'way' ? wayWord() : playWord();
});
/** The moment that the strip of time and the clock should show: where the light of that day is, or which day we have flown back to. Null if that is now. */
export function bornClock() {
  const { born, pick } = state;
  return pick?.born === 'light' ? born.ms + born.reach * YEAR : pick?.born === 'way' ? (born.way?.at ?? null) : null;
}
export const playWord = ({ playing, reach, whole } = state.born) => (playing ? 'Stop' : reach >= whole ? 'Play it again' : 'Play');

/** What the buttons on these pages do. */
export const ON_BORN = {
  open: openOwn,
  ask() {
    wanted = state.pick?.born === 'way' ? 'way' : 'light';
    choose({ born: 'ask' });
  },
  way: (what, ...more) => (what ? ON_WAY[what](...more) : choose({ born: 'way' })),
  light: () => choose({ born: 'light' }),
  night: () => choose({ born: 'night' }),
  day: day => openDay(day),
  again: pressBorn,
  /** A planet or the Moon, when it was highest that night. */
  see(key) {
    const found = wanderers(state.born.dark, birthplace()).find(w => w.key === key);
    if (!found) return;
    setTime(found.best.ms, 1, null, 'born');
    findInSky(key);
  },
  place() {
    state.editingBirthplace = !state.editingBirthplace;
    changed();
    $('#birthplace')?.focus();
  },
  city(i) {
    const { born } = state,
      place = i === undefined ? null : places.fromRow(state.data.places[i]);
    state.editingBirthplace = false;
    if (born.own) remember({ day: born.day, place });
    state.born = { ...begin(born.day, born.own, place), shown: true };
    choose({ born: 'night' });
  },
  /** The satellites that were up by then. */
  years() {
    const { ms } = state.born;
    choose({ years: true });
    goToYear(yearOf(ms));
  },
  forget() {
    remember(null);
    state.born = null;
    choose({ born: 'ask' });
    toast('Forgotten.');
  },
  async link() {
    const { day } = state.born,
      page = state.pick.born,
      address = `${location.origin}${location.pathname}#born/${day}${page === 'light' ? '' : `/${page}`}`;
    try {
      await navigator.clipboard.writeText(address);
      toast('Link copied. The day is part of it, so whoever gets it can read it.');
    } catch {
      history.replaceState(history.state, '', address);
      toast('Copy the address from the address bar.');
    }
  },
};
