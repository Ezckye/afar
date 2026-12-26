// A storm, shown again day by day, in the photographs that satellites took of it.
import { state, scene, changed, onChange, narrow, $ } from './state.js';
import { time, clock, setTime, setZone } from './time.js';
import { fly, openCard } from './navigate.js';
import { over, turned, upAt } from './restless.js';
import { anglesOf, UPS } from '../camera.js';
import { bodyTurn, compass } from '../astro.js';
import { daysOf, whereAt } from '../cyclones.js';
import { photosOf, wholeEarth } from '../days.js';
import { live } from '../feeds.js';
import { DEG, angle, apply, clamp, lerp, smooth, transpose } from '../math.js';
import { roomy } from '../settings.js';

const READ = 2.2, // seconds more for a day that we have something to say about
  PATIENCE = 6, // how long to wait until all of the next photograph is here
  FAR = 1500; // km from one day to another, past which we fly there
/** Pixels around the Earth. Finer pieces come on top of it. */
const wide = () => (roomy() ? 2048 : 1024);
let going = null; // the clouds that were there before, while they make way for others: { photo, share }

/** The days of a storm that there are photographs of by now. */
export const daysHere = c => daysOf(c.path).filter(d => d.date <= live.cloudDate(1));
/** What we have to say about a day, if anything. */
export const lineOf = (s, i = s.i) => s.c.days?.[s.days[i]?.date];
/** Seconds for each day: about three, or fewer if the storm lasted for weeks. */
const beat = s => clamp(60 / s.days.length, 1.7, 3.3);
const isOver = s => s.at === s.days.length - 1 && s.to === null && s.goal === null;

/** Show a storm again from its first day, or from another one, such as "2017-09-04". For those who asked for less motion, that is its strongest. */
export function watchDays(c, from = null) {
  const days = daysHere(c),
    first = scene.calm ? days.reduce((best, d, i) => (d.knots > days[best].knots ? i : best), 0) : Math.max(0, days.findIndex(d => d.date === from));
  state.days = {
    c,
    days,
    photos: [], // one for each day: undefined until it is asked for, and then null until it is here
    at: -1, // the day whose photograph is on the globe, or -1 for none
    to: null, // the one that is coming in
    share: 0, // how far it has, from 0 to 1
    goal: first, // the one that was asked for, until we are there
    i: first, // the day that the clock is on, and that the card speaks of
    playing: !scene.calm,
    rested: 0, // seconds
    waited: 0,
    seen: days[first], // where the storm was in the last picture
    offered: null, // the photograph that the last picture got ready for
  };
  going ??= scene.today() && { photo: scene.today(), share: 0 };
  clockTo(first);
  scene.restless.story = { path: c.path, name: c.name, ms: days[first].ms };
  scene.restless.dates = days.map(d => ({ id: d.date, up: upAt(d), text: clock.short(d.ms) }));
  over(turned(upAt(days[first])), 1.5, 3);
  if (narrow()) openCard(false); // clear the view
}
/** Go to a day. The clock shows the time where the storm was, by the Sun. */
function clockTo(i) {
  const s = state.days,
    { ms, lon } = s.days[i],
    hours = Math.round(lon / 15),
    was = s.ms;
  Object.assign(s, { i, ms });
  setZone(`Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`); // these are named the wrong way around
  setTime(ms, 0, null, 'cyclone');
  if (was !== undefined && !scene.camera.flying) hover(0, 0, was);
}
/** Stay above the same spot of the ground, or go so many degrees from there, while the clock goes from `was` to now. */
function hover(lat, lon, was = time.ms) {
  const { view } = scene.camera,
    [x, y, z] = apply(transpose(bodyTurn('earth', was)), compass(view.lat, view.lon).up),
    below = upAt({ lat: Math.asin(z) * DEG + lat, lon: Math.atan2(y, x) * DEG + lon });
  scene.camera.go({ ...anglesOf(UPS.earth, turned(below)), turn: view.turn, tilt: view.tilt }, { seconds: 0, ms: time.ms });
}

/** What the button for it says. */
export const playWord = s => (s.playing ? 'Stop' : isOver(s) ? 'Play it again' : 'Play');
/** Play on, stop, or start again from the first day. */
export function pressDays() {
  const s = state.days;
  if (isOver(s)) {
    s.goal = 0;
    clockTo(0);
  }
  s.playing = !s.playing;
  s.rested = Infinity; // don't wait
  scene.touch();
  changed();
}
/** The day after the one we are on, or the one before with -1. */
export const stepDays = by => goToDay(clamp(state.days.i + by, 0, state.days.days.length - 1));
function goToDay(i) {
  Object.assign(state.days, { goal: i, playing: false });
  clockTo(i);
  scene.touch();
  changed();
}
onChange(() => {
  if (state.view === 'stars') return; // there it has another use
  const play = $('.play');
  play.hidden = !state.days;
  if (state.days) play.textContent = playWord(state.days);
}, true); // other pages have a use for it as well, and bring it back

/** Once a frame: let the next photograph in, and go along with the storm. `fingers` says how many are on the picture. */
export function followDays(dt, fingers) {
  if (going) makeWay(dt);
  const s = state.days;
  if (!s) return;
  if (time.ms !== s.ms) goToDay(nearest(s.days, time.ms)); // someone moved the strip of time
  fetchAround(s);
  if (s.to === null) {
    s.rested += dt;
    if (s.goal === s.at) s.goal = null;
    const next = s.goal ?? (s.playing && !isOver(s) && s.rested >= beat(s) * 0.58 + (lineOf(s, s.at) ? READ : 0) ? s.at + 1 : null);
    if (next !== null && !(s.at < 0 && (going || scene.camera.flying))) setOut(s, next);
  }
  const coming = s.to ?? s.goal ?? (s.playing && !isOver(s) ? s.at + 1 : null),
    next = (coming !== null && s.photos[coming]) || null;
  if (s.to !== null && next) bringIn(s, next, dt);
  const from = s.days[s.at < 0 ? (s.to ?? s.i) : s.at],
    share = smooth(0, 1, s.share),
    ms = s.to === null ? from.ms : lerp(from.ms, s.days[s.to].ms, share),
    here = whereAt(s.c.path, ms);
  if (!going) scene.showDays({ now: s.photos[s.at] ?? scene.clearSky, next: coming === s.at ? null : next, share });
  s.offered = next;
  scene.restless.story.ms = ms;
  // Go with the storm, but stay where someone has moved the globe to beside it.
  if (!fingers && !scene.camera.moving && (here.lat !== s.seen.lat || here.lon !== s.seen.lon)) hover(here.lat - s.seen.lat, here.lon - s.seen.lon);
  s.seen = here;
}
/** Let another day come in. */
function setOut(s, i) {
  const { turn, tilt } = scene.camera.view;
  if (s.at >= 0 && angle(upAt(s.days[s.at]), upAt(s.days[i])) * 6371 > FAR) fly({ turn, tilt }, 2.6, turned(upAt(s.days[i])));
  Object.assign(s, { to: i, share: 0, waited: 0 });
}
function bringIn(s, next, dt) {
  const asked = s.goal !== null; // someone is waiting for a day
  s.waited += dt;
  if (s.share || s.waited > (asked ? 0.6 : PATIENCE) || (s.offered === next && scene.wholeDay(next)))
    s.share = scene.calm ? 1 : Math.min(1, s.share + dt / (beat(s) * 0.42 * (!asked ? 1 : s.goal !== s.to ? 0.2 : s.at < 0 ? 1 : 0.5)));
  if (!asked && s.i !== s.to && s.share >= 0.5) {
    clockTo(s.to);
    changed();
  }
  if (s.share < 1) return;
  Object.assign(s, { at: s.to, to: null, share: 0, rested: 0 });
  if (s.goal === s.at) s.goal = null;
  if (isOver(s)) s.playing = false;
  changed();
}
const nearest = (days, ms) => days.reduce((best, d, i) => (Math.abs(d.ms - ms) < Math.abs(days[best].ms - ms) ? i : best), 0);

/** Have the photographs of the days around this one ready, and let go of the rest. */
function fetchAround(s) {
  const first = s.goal ?? s.to ?? s.at,
    near = [first, first + 1, first + 2, first - 1].filter(i => s.days[i]);
  s.photos.forEach((photo, i) => {
    if (!photo || i === s.at || i === s.to || near.includes(i)) return;
    scene.dropDay(photo);
    delete s.photos[i];
  });
  let busy = s.photos.filter(photo => photo === null).length;
  for (const i of near) if (s.photos[i] === undefined && busy++ < 2) fetchDay(s, i);
}
/** The best photograph of a day: the first that has the storm in it, and not a gap between two strips. */
async function fetchDay(s, i) {
  const day = s.days[i];
  let best = null;
  s.photos[i] = null;
  for (const photo of photosOf(day.date)) {
    const made = await scene.dayOf(photo, wholeEarth(photo, wide()), day).catch(e => console.warn('afar: clouds:', e.message));
    if (!made) continue;
    const worse = best && best.gaps <= made.gaps ? made : best;
    if (worse) scene.dropDay(worse);
    if (worse !== made) best = made;
    if (best.gaps < 0.2) break;
  }
  if (state.days === s && s.photos[i] === null) s.photos[i] = best ?? scene.clearSky;
  else if (best) scene.dropDay(best);
  scene.touch();
  changed();
}

/** Something else is open now, so the clouds of today come back. */
export function leaveDays() {
  const s = state.days;
  if (!s) return;
  const last = s.photos[s.share > 0.5 ? s.to : s.at] ?? scene.clearSky;
  for (const photo of s.photos) if (photo && photo !== last) scene.dropDay(photo);
  going ??= { photo: last, share: 0 };
  state.days = null;
  scene.restless.story = null;
  setZone(state.place.tz);
}
/** Today's clouds go when we leave for another time, and come back when we do. */
function makeWay(dt) {
  const next = state.days ? scene.clearSky : scene.today();
  going.share = scene.calm || !next ? 1 : going.share + dt / 1.2;
  if (going.share < 1) return scene.showDays({ now: going.photo, next, share: smooth(0, 1, going.share) });
  scene.dropDay(going.photo);
  going = null;
  if (!state.days) scene.showDays(null);
}
