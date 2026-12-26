// The page with every full Moon of a life. A film: the first one stands alone, turns into the next and the next, and then all of them come up around it on one round picture, those that have been and those that are still to come. Any of them can be
// opened, and seen from below, over the city. The sums are in ../fulls.js, scene/fulls.js draws it, and app/nights.js asks what the weather was like.
import { aspect, barsBelow, changed, inClip, narrow, onChange, scene, state, $ } from './state.js';
import { clock, setTime, showSpeeds } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { keepDay, ownDay } from './born.js';
import { askNights } from './nights.js';
import { noonOf } from '../born.js';
import { DAY, earth, lookToward, moon } from '../astro.js';
import { THOUSAND, YEAR, between, closeTo, darkOnes, everyFull, extremes, filmOf, fullsWhat, keyOf, pictureAt, readFulls, seenIn, stageAt, sunkIn, viewAt, whenOf } from '../fulls.js';
import { clamp, smooth, sub, unit } from '../math.js';
import { num } from '../words.js';

/** The first people on the Moon. The picture begins with that for whoever hasn't told us a birthday. */
const LANDING = Date.parse('1969-07-20T20:17Z'),
  /** So far the others stand back behind the one that is open. */
  BACK = 0.62,
  /** So many seconds it takes until they do. */
  STEPS_BACK = 0.8,
  WIDE = [62, 74];

// --- Which ones ----------------------------------------------------------------------------------------------------------------------------------------------
/** The day of a moment by the clock of a city, like "2004-07-02". */
const dayIn = (ms, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
/** From when on: the visitor's own first day, or the first landing on the Moon, or earlier than both if an address asks for a day before that. */
function startOf({ day }, place) {
  const own = ownDay(),
    asked = day ? Date.parse(`${day}T00:00Z`) : Infinity,
    born = own && noonOf(own.day, place.lon) - DAY / 2;
  if (own && asked > born - 16 * DAY) return { from: born, own: own.day };
  return { from: Math.min(LANDING, asked - 16 * DAY), own: null };
}
/** What is special about some of them: their numbers, by what the button of each is called. */
function specials({ list, now, own, place }) {
  const past = list.slice(0, now),
    { whole, part } = darkOnes(past),
    [widest, narrowest] = past.length ? extremes(past) : [],
    dates = own ? list.filter(m => m.full > Date.parse(own) + 300 * DAY && dayIn(m.full, place.tz).slice(5) === own.slice(5)) : [];
  return {
    first: now ? 1 : null,
    widest: past.length > 13 ? widest.n : null,
    narrowest: past.length > 13 ? narrowest.n : null,
    dark: (whole.at(-1) ?? part.at(-1))?.n ?? null,
    birthday: (dates.findLast(m => m.n <= now) ?? dates[0])?.n ?? null,
    next: now + 1,
    thousandth: THOUSAND,
    whole: whole.map(m => m.n),
    part: part.map(m => m.n),
    dates: dates.map(m => m.n),
    blue: new Set(list.filter((m, i) => i && dayIn(m.full, place.tz).slice(0, 7) === dayIn(list[i - 1].full, place.tz).slice(0, 7)).map(m => m.n)),
  };
}
/** The one that is closest to a day. */
const closestTo = ({ list }, day) => {
  const ms = Date.parse(`${day}T12:00Z`);
  return list.reduce((best, m) => (Math.abs(m.full - ms) < Math.abs(best.full - ms) ? m : best)).n;
};

// --- The page ----------------------------------------------------------------------------------------------------------------------------------------------------
export function showFulls(what) {
  const page = readFulls(what) ?? readFulls(''),
    was = state.fulls,
    start = startOf(page, state.place),
    goesTo = page.day ? Date.parse(`${page.day}T00:00Z`) - 16 * DAY : 0;
  if (was && !was.waiting && was.place === state.place && was.from === start.from && goesTo < was.list.at(-1).full) {
    was.what = what;
    return open(was, page);
  }
  const w = (state.fulls = { what, waiting: true, runs: false, place: state.place, ...start });
  scene.fulls.show = { there: false };
  setTime(Date.now(), 0, null, 'fulls');
  showSpeeds();
  learn();
  begin(w, page);
}
/** Work out all of them, a few at a time, so that nothing jerks meanwhile. */
async function begin(w, page) {
  const { place, from } = w,
    today = Date.now(),
    until = page.day ? Date.parse(`${page.day}T00:00Z`) : 0,
    all = await everyFull({ place, from, now: today, least: Math.max(THOUSAND, Math.ceil((until - from) / (29.53 * DAY)) + 2), pause: () => new Promise(done => setTimeout(done)) });
  if (state.fulls !== w) return;
  Object.assign(w, all, { waiting: false, film: filmOf(all), hidden: null, u: 0, runs: false, over: false, filmed: false, followed: true, last: null, stage: null, one: null, under: false, there: false, aged: 0, drawn: null });
  w.special = specials(w);
  w.pair = w.film.pair && { at: w.film.pair[0], moon: w.film.pair[1] };
  if (w.goesOn) jump(w, w.goesOn.u, w.goesOn.runs);
  else open(w, page);
  changed();
  askNights(
    place,
    from,
    hidden => {
      if (state.fulls !== w) return;
      w.hidden = hidden;
      show(w);
      changed();
      scene.touch();
    },
    () => state.fulls === w,
  ).catch(e => {
    w.silent = true;
    console.warn('afar: nights:', e.message);
    if (state.fulls === w) changed();
  });
}
/** Show what an address asks for: the film, all so far, the next one, or the one of some day, in the picture or over the city. */
function open(w, { page, day, sky }) {
  const n = day ? closestTo(w, day) : page === 'next' ? w.now + 1 : null;
  if (n) return sky ? standUnder(w, n) : pick(w, n);
  jump(w, page === 'all' ? restOf(w) : 0, page !== 'all');
}
/** The second of the film in which all of them so far are there and nothing else is told, or for the youngest the one with all that will be. */
const restOf = ({ film: { stages } }) => stages.find(([name]) => name === 'sofar' || name === 'room')[2];
/** Go to some second of the film, and on from there if it `runs`. With less motion it doesn't, and there it begins with what is to be seen first. */
function jump(w, u, runs) {
  leaveSky(w);
  Object.assign(w, { u: clamp(u || (scene.calm ? w.film.stages[0][2] : 0), 0, w.film.long), runs: runs && !scene.calm, over: false, filmed: false, one: null });
  show(w);
  flyTo(w, 1.6);
  scene.touch();
}
/** Open one of them. */
function pick(w, n) {
  leaveSky(w);
  Object.assign(w, { one: n, u: whenOf(w.film, w, n), runs: false, over: false, filmed: false, aged: 0 });
  show(w);
  flyTo(w, 1.6);
  scene.touch();
}

// --- What is shown ------------------------------------------------------------------------------------------------------------------------------------------------
/** What the picture shows: a second of the film, or the one that is open, with the others behind it. */
function pictureOf(w) {
  if (!w.one) return { ...pictureAt(w.film, w.u, w), ...(inClip() && { bright: 1 }) }; // the first picture of a clip is what people see before they start it
  const { list, now, one } = w,
    ahead = one > now + 1,
    rest = w.film.stages.find(([name]) => name === (ahead ? 'room' : now ? 'sofar' : 'room'))[2],
    m = list[one - 1],
    back = scene.calm ? 1 : smooth(0, STEPS_BACK, w.aged);
  return { ...pictureAt(w.film, rest, w), ahead: one > now ? list.length : now, dim: BACK * back, only: one, last: 0, thousandth: 0, ages: 0, lit: 1, full: m.full, view: closeTo(m) };
}
/** Tell the picture. */
function show(w) {
  const { film, list, now } = w,
    picture = (w.picture = pictureOf(w)),
    { live } = picture,
    at = list[film.stays - 1],
    about = known.about?.fulls ?? {},
    { MARKS = {} } = about;
  w.stage = w.one ? 'one' : stageAt(film, w.u);
  if (w.under) return void (scene.fulls.show = null);
  scene.fulls.show = {
    there: w.there,
    list,
    now,
    hidden: w.hidden,
    stays: film.stays,
    picture,
    single: live ? { x: at.x, y: at.y, ...between(list, live) } : null,
    other: w.pair && { at: w.pair.at, moon: w.pair.moon },
    picked: w.one,
    tells: w.runs || inClip() ? (picture.lit ? now + 1 : film.stays) : 0,
    dateOf: m => clock.date(m.full),
    words: {
      ages: ({ tens }) => (w.own ? `${tens * 10}` : dayIn(w.from + tens * 10 * YEAR, 'UTC').slice(0, 4)),
      ring: { r: film.usual, text: MARKS.ring ?? '' },
      sea: MARKS.sea ?? '',
      last: MARKS.last ?? '',
      thousandth: { n: THOUSAND, text: MARKS.thousandth ?? '' },
      pair: m => `${clock.date(m.full)}\n${num(m.far)} km`,
    },
  };
}
/**
 * The largest circle that is free of words, buttons and the card: { r, x, y }, half its width, and how far it is from the middle of what one can see to the right and up, all as parts of the height of the page. On a wide page the big sentence stands
 * at the lower left, and the circle to the right of it.
 */
function freeHere() {
  const { right, bottom } = scene.cover,
    { clientHeight: h } = $('#view'),
    clip = inClip(),
    seat = !clip && document.body.classList.contains('seated'),
    small = narrow(),
    card = $('#card'),
    open = small && !clip && !seat && card.classList.contains('open'),
    [wide, middle] = [(1 - right) * aspect(), (1 - bottom) / 2],
    lying = clip && aspect() > 1.4, // there is room for it next to the words
    top = clip ? (lying ? 0.08 : aspect() < 0.8 ? 0.13 : 0.06) : seat ? 0.05 : (small ? 104 : 76) / h,
    foot = clip ? (lying ? 0.92 : 0.98 - bottom) : seat ? 0.95 : open ? card.getBoundingClientRect().top / h - 0.01 : 1 - barsBelow() - (small ? 0.2 : 56 / h), // the row of small buttons stays clear
    edge = clip || seat ? 0.03 : small ? 14 / h : 0.02,
    buttons = small && !clip && !seat ? 46 / h : 0, // there they stand in a column at the right
    r = Math.max(0.08, Math.min((foot - top) / 2, (wide - buttons) / 2 - edge)),
    beside = lying ? 0.4 : clip || seat || small ? 0 : Math.max(0, Math.min(wide / 2 - edge, 0.46 * wide) - r);
  return { r, x: beside - buttons / 2, y: middle - (top + foot) / 2 };
}
const viewOf = w => (w.under ? fromBelow(w) : viewAt(w.picture.view, freeHere()));
function flyTo(w, seconds) {
  if (!w.there && !w.under) return; // first the picture that was there before has to go dark
  fly(viewOf(w), seconds);
  Object.assign(w, { followed: true, last: scene.camera.view });
}
/** Go with the film, as long as nobody has moved the picture. With its next part the camera is back. */
function follow(w, was) {
  const { camera } = scene;
  if (was !== w.stage) w.followed = true;
  else if (camera.flying) return;
  else if (!inClip() && w.last && camera.view !== w.last) w.followed = false;
  if (!w.followed) return;
  fly(viewOf(w), 0);
  w.last = camera.view;
}

// --- Under it ---------------------------------------------------------------------------------------------------------------------------------------------------------
/** From when on one of them is shown over the city: when it stood highest, or when it was darkest. */
const momentOf = m => m.gone?.ms ?? m.ms;
function fromBelow(w) {
  const m = w.list[w.one - 1],
    ms = momentOf(m),
    { az, el } = lookToward(w.place, unit(sub(moon(ms), earth(ms))), ms),
    fov = narrow() ? WIDE[1] : WIDE[0];
  return { mode: 'ground', place: null, az, alt: clamp(el - 0.12 * fov, 0.3 * fov, 82), fov, roll: 0 };
}
/** Stand below one of them, over the city, in the night when it was full. */
function standUnder(w, n) {
  const m = w.list[n - 1];
  if (m.el < 1) return pick(w, n);
  const ms = momentOf(m);
  Object.assign(w, { one: n, u: whenOf(w.film, w, n), runs: false, over: false, filmed: false, under: true, there: false });
  show(w);
  setTime(ms, scene.calm ? 0 : 1, null, 'fulls'); // from here on the clock can be made to go faster, and the night goes by
  fly(fromBelow(w), 3);
  scene.touch();
}
const goUnder = (w, n, sky = true) => choose({ fulls: fullsWhat({ day: keyOf(w.list[n - 1].full), sky }) });
function leaveSky(w) {
  if (!w.under) return;
  Object.assign(w, { under: false, there: false });
  setTime(Date.now(), 0, null, 'fulls');
  showSpeeds();
}

// --- As time goes by -------------------------------------------------------------------------------------------------------------------------------------------------
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followFulls(dt) {
  const w = state.fulls;
  if (!w) return false;
  if (!w.waiting && !w.under) {
    const { camera } = scene,
      { stage } = w;
    if (inClip() && !w.there) scene.fulls.settle();
    if (!w.there && scene.fulls.alone(scene.last ?? {})) {
      w.there = true;
      show(w);
      flyTo(w, 0);
    } else if (w.there && w.runs && !camera.flying) {
      w.u = Math.min(w.film.long, w.u + dt);
      if (w.film.parts.clouds !== undefined && stageAt(w.film, w.u) === 'clouds' && !w.hidden?.size) w.u = w.film.parts.room; // nobody has told us yet what the weather was like
      show(w);
      follow(w, stage);
      scene.touch();
      if (w.u >= w.film.long) {
        Object.assign(w, { runs: false, over: true, filmed: true });
        changed();
        updateQuietly();
      }
    } else if (w.there && w.one && w.aged < STEPS_BACK) {
      w.aged += dt;
      show(w);
      scene.touch();
    } else if (w.there && !camera.flying) {
      if (inClip()) follow(w, stage);
      else if (w.followed && camera.view === w.last) keepUp(w);
      else stay(w);
    }
    if (w.stage !== stage) changed(); // the card marks where we are
  }
  const says = [w.waiting, w.stage, w.one, w.under, w.over, w.hidden?.size, w.silent, !!known.about?.fulls, inClip()].join();
  return says !== told && ((told = says), true);
}
/** The page has got another shape, or its card has come or gone. */
function keepUp(w) {
  const { view } = w.picture,
    { x, y, reach } = seenIn(w.last, freeHere());
  if (Math.abs(reach / view.reach - 1) < 0.002 && Math.hypot(x - view.x, y - view.y) < 0.002 * reach) return;
  fly(viewOf(w), 0);
  w.last = scene.camera.view;
  scene.touch();
}
/** Whoever drags the picture out of sight gets it back. */
function stay(w) {
  const { camera } = scene,
    { view } = camera;
  if (view.mode !== 'sky' || camera.moving) return;
  const free = freeHere(),
    { x, y, reach } = seenIn(view, free),
    off = Math.hypot(x, y),
    edge = w.list[Math.max(w.now, Math.floor(w.picture.ahead)) - 1].out;
  if (off > edge + 1) fly(viewAt({ x: (x * edge) / off, y: (y * edge) / off, reach }, free), 0.7);
}
/** The strip goes by the seconds of the film, and the clock shows the date of the Moon that is there. */
export function fullsClock() {
  const w = state.fulls;
  if (!w || w.waiting || w.under) return null;
  return { at: w.u, text: clock.date(w.picture.full) };
}
/** The strip has been dragged. */
export function turnFulls(u) {
  const w = state.fulls;
  if (w.waiting) return;
  const was = w.stage;
  leaveSky(w);
  Object.assign(w, { u: clamp(u, 0, w.film.long), one: null, over: u >= w.film.long, filmed: false });
  if (w.over) w.runs = false;
  show(w);
  if (was !== w.stage || scene.camera.flying) w.followed = true;
  if (w.followed && w.there) {
    fly(viewOf(w), 0);
    w.last = scene.camera.view;
  }
  scene.touch();
  changed();
}
/** Play, or stop. */
export function pressFulls() {
  const w = state.fulls;
  if (w.waiting) return;
  if (w.over || w.u >= w.film.long) jump(w, 0, true);
  else if (w.one) {
    const at = w.u;
    jump(w, at, true);
  } else {
    w.runs = !w.runs;
    if (w.runs && !w.followed) flyTo(w, 1);
  }
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.fulls;
  if (!w || state.pick?.fulls === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm || !!w.waiting || !!w.under;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveFulls(kind) {
  if (!state.fulls || kind === 'fulls') return;
  state.fulls = scene.fulls.show = null;
  told = '';
  showSpeeds();
  scene.touch();
}
/** The visitor has moved to another city. The film goes on from where it was. */
export function moveFulls() {
  const { waiting, one, u, runs } = state.fulls;
  choose({ fulls: fullsHere() });
  if (!waiting && !one) state.fulls.goesOn = { u, runs };
}
/** How near one may come to the picture, and how far away. */
export function reachOfFulls() {
  const w = state.fulls,
    free = freeHere(),
    last = w.list[Math.max(w.now, Math.floor(w.picture.ahead), 1) - 1];
  return { fov: [viewAt({ x: 0, y: 0, reach: 0.75 }, free).fov, viewAt({ x: 0, y: 0, reach: 1.3 * (last.out + 2) }, free).fov] };
}
/** How much of the foot of the picture the words need. */
export const underFulls = small => (state.fulls.under ? 0 : small ? 0.2 : 0.1);
/** What goes into the address: the one that is open, or all of them if the film has been stopped. */
export function fullsHere(what = '') {
  const w = state.fulls;
  if (!w || w.waiting) return w?.what ?? what;
  if (w.one) return w.one === w.now + 1 && !w.under ? 'next' : fullsWhat({ day: keyOf(w.list[w.one - 1].full), sky: w.under });
  return !w.runs && !w.filmed && w.stage === stageAt(w.film, restOf(w)) ? 'all' : '';
}
export const ON_FULLS = {
  /** To one of those that have a button of their own, or to all of them. */
  go(key) {
    const w = state.fulls;
    if (w.waiting) return;
    if (key === 'all') jump(w, restOf(w), false);
    else pick(w, w.special[key]);
    changed();
    updateQuietly();
  },
  /** The one before the one that is open, or the one after it. */
  step(by) {
    const w = state.fulls,
      n = clamp((w.one ?? w.now) + Number(by), 1, w.list.length);
    if (w.under) return goUnder(w, n);
    pick(w, n);
    changed();
    updateQuietly();
  },
  /** Stand below it, or go back up to the picture. */
  under() {
    const w = state.fulls;
    if (!w.waiting && w.one) goUnder(w, w.one, !w.under);
  },
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.fulls,
      { stages } = w.film,
      next = w.one ? null : stages.find(([name, from]) => from > w.u + 1e-6 && !(name === 'clouds' && !w.hidden?.size));
    jump(w, next ? next[2] : stages[0][2], false);
    changed();
    updateQuietly();
  },
  /** Ask for another birthday. */
  ask() {
    state.fulls.asks = !state.fulls.asks;
    changed();
  },
  /** Somebody has typed one in. */
  born(day) {
    if (keepDay(day)) choose({ fulls: '' });
  },
};
/** What one of them is called when the mouse rests on it. */
export const fullName = key => {
  const m = state.fulls?.list?.find(m => m.key === key);
  return m ? clock.long(m.full) : '';
};
/** How deep one of them went into the shadow, in percent of its width. */
export const deepOf = m => Math.round(100 * sunkIn(m.gone));
