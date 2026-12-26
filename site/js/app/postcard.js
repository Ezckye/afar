// The page on which Voyager 1 sends a photo home, one of the visitor's own or an example. There are three ways to watch: a film of thirty-three hours that can be stopped and dragged, the real thing, which takes that long,
// and how long the photo is as a ray, if others send it. The sums are in ../postcard.js, scene/postcard.js draws it, and mail.js keeps what is really on its way. Nothing of a photo leaves the device.
import { aspect, barsBelow, changed, inClip, narrow, onChange, scene, state, toast, $ } from './state.js';
import { clock, goLive, setTime, showSpeeds, time } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { pixelsOf } from './mine.js';
import { forget, keepPostcard, remind, send, sent, unpacked, watchMail } from './mail.js';
import { picture, sheetOf } from '../gl/core.js';
import { FOV, REAL, SENDERS, SIDE, WHOLE, filmOf, flightOf, grayOf, heardAt, momentOf, packed, poseAt, poseOut, postcardWhat, reachAt, readPostcard, realOf, senderAt, stageAt, stagesOf, timeOf, withMarks, zoomOf } from '../postcard.js';
import { inWords } from '../film.js';
import { clamp, lerp, smooth } from '../math.js';

/** Seconds from one moment on the strip to another. */
const GLIDES = 1.6;

// --- The photo -----------------------------------------------------------------------------------------------------------------------------------
/** Whoever has none sees this one: the Bund in Shanghai at night. */
const EXAMPLE = 'art/postcard.webp';
/** The one to send: { gray, marked, own, bits, whole, at }. It stays here until the page is closed or somebody takes another one. `whole` is all of it, and `at` which part of that is sent. */
export let photo = null;
let example = null,
  mailed = null, // the one that is really on its way, and when it has left
  asked = 0;
/** The one on the page: whoever watches what is really on its way sees that. */
export const shown = w => (w.way === 'live' && sent() && mailed ? mailed : photo);
/** A square out of a picture, as large as it goes: `at` is where, from 0 at the left or at the top to 1. */
function cut(whole, at) {
  const { width: w, height: h } = whole,
    side = Math.min(w, h),
    sheet = sheetOf(SIDE, SIDE),
    ctx = sheet.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(whole, (w - side) * (w > h ? at : 0), (h - side) * (h > w ? at : 0), side, side, 0, 0, SIDE, SIDE);
  return ctx.getImageData(0, 0, SIDE, SIDE).data;
}
async function made(whole, own, at) {
  await learn().catch(() => {}); // the marks come with the texts
  return { ...dressed(grayOf(cut(whole, at))), own, whole, at };
}
const marks = () => known.about?.postcard?.MARKS ?? [];
const dressed = gray => ({ gray, marked: withMarks(gray, marks()), bits: packed(gray) });
/** Take a photo that somebody has chosen, dropped or pasted. */
export async function postPhoto(file) {
  const mine = ++asked;
  if (!state.postcard || (state.postcard.way === 'live' && sent())) choose({ postcard: '' }); // what has been sent, has been sent
  try {
    const { rgba, w, h } = await pixelsOf(file),
      whole = sheetOf(w, h);
    whole.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
    const next = await made(whole, true, h > w ? 0.4 : 0.5); // faces are mostly above the middle
    if (asked !== mine || !state.postcard) return;
    photo = next;
    startOver(state.postcard);
    changed();
    updateQuietly();
  } catch (e) {
    console.warn('afar: postcard:', e.message);
    if (asked === mine) toast('This file doesn’t open here. JPEG and PNG work everywhere, and photos in HEIC only in Safari.');
  }
}

// --- The page --------------------------------------------------------------------------------------------------------------------------------------
const voyager = ms => {
  const c = scene.signals.fleet?.byKey.get('voyager1');
  return c ? scene.signals.at(c, ms) : null;
};
/** What has to be here before it can begin: where Voyager 1 is, its model for all that begins next to it, the texts and a photo. */
async function ready(way) {
  while (!voyager(Date.now())) await new Promise(done => setTimeout(done, 80));
  if (way !== 'long') {
    const model = scene.beside.fetch('voyager1').catch(() => {}); // without it, it is a dot of light
    await Promise.race([model, new Promise(done => setTimeout(done, 6000))]);
  }
  example ??= made(await picture(EXAMPLE), false, 0.5);
  photo ??= await example;
  if (way !== 'live' || !sent() || mailed?.sentAt === sent().at) return;
  const { at, own } = sent(),
    gray = voyager(at) && (await unpacked().catch(() => null)); // the tables don't go back to that day forever
  if (gray) mailed = { ...dressed(gray), own, sentAt: at };
  else {
    forget();
    toast('The photo that you had sent can’t be read any more.');
  }
}
export function showPostcard(what) {
  const page = readPostcard(what) ?? readPostcard(''),
    was = state.postcard;
  if (!known.about?.postcard) learn().then(() => known.about?.postcard && state.postcard && changed());
  if (was && !was.waiting && was.way === page.way) {
    was.what = what;
    if (was.way === 'live') goLive();
    else if (page.at !== null) glideTo(was, whenIs(was, page.at));
    else if (!scene.calm) startOver(was);
    return;
  }
  if (was) scene.postcard.leave(); // from one way to watch to the next, one flies
  const w = (state.postcard = { what, way: page.way, waiting: true, runs: false });
  showSpeeds();
  ready(page.way).then(
    () => state.postcard === w && begin(w, page.at),
    e => {
      console.warn('afar: postcard:', e.message);
      if (state.postcard !== w) return;
      w.trouble = true;
      changed();
    },
  );
}
/** What there is to watch, and how late that is: for the film and for the real thing `film.at` gives seconds since the first dot has left, and for `long` how far we have got among SENDERS. */
function planOf(way, ms) {
  if (way === 'long') return { flight: { ms, craftAt: voyager, trip: 0, last: WHOLE }, film: zoomOf(), stages: [] };
  const flight = flightOf(ms, voyager);
  return { flight, film: way === 'live' ? realOf(flight) : filmOf(flight), stages: stagesOf(flight), station: heardAt(flight, flight.trip) };
}
/** What a moment in the address stands for on the way that is shown. */
const whenIs = (w, at) => (w.way === 'long' ? SENDERS.findIndex(s => s.key === at) : timeOf(w.flight, at));
function begin(w, moment) {
  const live = w.way === 'live',
    ms = (live && sent()?.at) || Date.now();
  Object.assign(w, planOf(w.way, ms), { waiting: false, room: roomHere(), u: 0, t: 0, over: false, filmed: false, glide: null, stage: null });
  if (moment !== null) w.u = w.film.when(whenIs(w, moment));
  if (live) {
    goLive();
    if (!sent()) w.flight.ms = time.ms; // Voyager 1 flies 17 meters in a millisecond
    w.u = realTime(w);
  } else setTime(ms, 0, null, 'postcard');
  w.runs = !live && moment === null && !scene.calm;
  w.over = !live && w.u >= w.film.long - 0.01;
  show(w);
  fly((w.aim = viewOf(w)), 3);
  changed();
  scene.touch();
}
/** The first sentence about how long it is stands there for so many seconds. */
const STARTS = 3.8;
/** Tell the picture and the clock how late it is. */
function show(w) {
  const { flight, film, way } = w,
    words = known.about?.postcard?.LONG ?? {};
  w.pose = poseFor(w);
  if (way === 'long') {
    w.x = film.at(w.u);
    w.stage = w.runs && w.u < STARTS ? 'start' : senderAt(w.x).key;
  } else {
    w.t = film.at(w.u);
    w.stage = stageAt(w.stages, w.t, w.runs || way === 'live');
  }
  if (way !== 'live') time.ms = flight.ms + w.t * 1000;
  scene.postcard.runs = way === 'live' ? time.live && !!sent() && moves(w) : w.runs || !!w.glide;
  for (const c of ['lifting', 'glaring']) document.body.classList.toggle(c, way === 'long' || (w.t > 600 && flight.trip - w.t > 30)); // there the photo lies behind the words, and it may be a white one
  scene.postcard.show = {
    flight,
    t: w.t,
    pose: w.pose,
    gray: shown(w).marked,
    ...(way === 'long' ? { out: w.x, words: Object.fromEntries(Object.entries(words).map(([key, { short }]) => [key, short])) } : { print: printOf(w), named: namesOf(w), words: { first: 'First dot', last: 'Last dot' } }),
  };
}

// --- For real --------------------------------------------------------------------------------------------------------------------------------------
/** How many seconds ago the first dot has left, by the clock on the picture. Before it is sent, nothing goes on. */
const realTime = w => (time.live && !sent() ? 0 : Math.max(0, (time.ms - w.flight.ms) / 1000));
/** Whether one can see it move: right after it has left, around the moment when it gets here, and while it comes in. For the hours between, a few pictures a second are enough. */
const moves = ({ t, flight: { trip, last } }) => t < 90 || (t > trip - 30 && t < last + 2);
let planned = 0;
/** Go along with the clock, also on the way there. */
function waitWith(w) {
  if (!sent() && time.live) {
    // Until it is sent, it would be sent now
    if (time.ms - planned > 2e4) {
      planned = time.ms;
      Object.assign(w, planOf('live', time.ms));
    }
    w.flight.ms = time.ms;
  }
  const u = realTime(w),
    { flying } = scene.camera;
  if (sent() && !w.aim && Math.abs(u - w.u) < (scene.calm && time.live && u > 20 ? 5 : 1e-4)) return;
  const before = (!flying && w.aim) || viewOf(w);
  if (!flying) w.aim = null;
  w.u = u;
  goWith(w, before);
}
/** Send it, from this moment on. */
function sendIt(w) {
  goLive();
  Object.assign(w, planOf('live', Date.now()), { u: 0 });
  mailed = { ...photo, sentAt: w.flight.ms };
  send(w.flight, photo);
  show(w);
  scene.touch();
  changed();
}
/** The photo upright before us: as it leaves, and as it comes in. */
function printOf({ t, way, flight: { trip }, room: { first, last, small } }) {
  const leaves = t < REAL + 2;
  if (way === 'live' && small && t < 1) return { ...small, leaves: 1, fade: smooth(0.9, 0.2, t) };
  return { ...(leaves ? first : last), leaves: +leaves, fade: leaves ? smooth(REAL + 1.6, REAL, t) * (first.late ? smooth(2.8, 3.8, t) : 1) : smooth(trip + 0.8, trip + 25, t) };
}
/** Which antennas have their names on the Earth. */
function namesOf({ t, flight, station }) {
  if (t < flight.trip - 2) return [];
  const now = t < flight.trip ? station : heardAt(flight, t);
  return [{ key: now.key }];
}

// --- Where to watch from ---------------------------------------------------------------------------------------------------------------------------
/**
 * What the card, the words and the header leave of the picture. What poseAt() in ../postcard.js needs comes in shares of half the picture's height. `first` and `last` are where the photo stands while it leaves and while it
 * comes in: { x, y, size }, in shares of the whole height. `small` is where it waits if there is no room for both.
 */
function roomHere() {
  const wide = aspect(),
    clip = inClip(),
    small = narrow(),
    seat = !clip && document.body.classList.contains('seated'), // nothing lies on the picture
    { clientHeight: h } = $('#view'),
    card = $('#card'),
    box = card.getBoundingClientRect(),
    open = small && card.classList.contains('open'),
    right = clip ? scene.cover.right : small || seat ? 0 : clamp(1 - (box.left - 10) / innerWidth, 0, 0.5),
    bottom = clip ? scene.cover.bottom : seat ? 0 : open ? clamp(1 - (box.top + 96) / innerHeight, 0, 0.6) : underPostcard(small), // as in makeRoom() in ../main.js
    top = clip ? (wide < 0.8 ? 0.1 : 0.06) : seat ? 0.08 : (small ? 116 : 80) / h, // names stay out of the top of a clip
    words = clip ? 1 - bottom - 0.05 : seat ? 0.92 : open ? (box.top - 10) / h : 1 - (small ? 392 : 285) / h,
    low = !clip && !small && !seat && words - top < 0.3, // a phone on its side: there is no room above the words, but next to them
    foot = low ? 1 - barsBelow() - 8 / h : words,
    middle = (1 - bottom) / 2,
    free = (1 - right) * wide, // how wide it is
    high = Math.max(0.12, foot - top),
    from = x => free - 2 * x, // from a place to how far that is to the left of the middle
    buttons = small && !clip && !seat ? 58 / h : 0, // at the right
    room = { shape: wide, right, bottom, up: 2 * Math.max(0.05, middle - top), down: 2 * Math.max(0.05, foot - middle), side: 0.95 * free, flat: low ? { left: from(0.74 * free), side: 0.34 * free } : { left: buttons, side: 0.8 * (free - buttons) } };
  if (free > 1.2 * high) {
    const size = Math.min(0.98 * high, (low ? 0.32 : 0.46) * free),
      photo = { x: free - size - (low ? 58 / h : 0.05), y: top + (high - size) / 2, size },
      left = from(0.24 * free);
    return { ...room, craft: left, thread: left, home: { left, sink: 0, wide: 0.755 }, first: photo, last: photo };
  }
  // Where there is more room up and down, the photo waits until Voyager 1 is out of the way, and in the end the Earth looks out over its upper left corner.
  const edge = free - (small && !clip && !seat ? 70 / h : 0.05), // there are buttons at the right
    one = Math.min(0.94 * high, edge - 0.17 * free),
    half = Math.min(0.42 * high, 0.42 * edge),
    two = Math.min(0.64 * high, edge - 0.05),
    globe = 0.4 * high;
  return {
    ...room,
    craft: 0,
    thread: from(0.08 * free),
    home: { left: from(0.25 * free), sink: 2 * (top + 0.52 * globe - middle), wide: 2 * globe },
    first: { x: edge - one, y: top + (high - one) / 2, size: one, late: 1 },
    small: { x: edge - half, y: foot - half - 0.01, size: half }, // next to Voyager 1, for as long as nothing has been sent
    last: { x: edge - two, y: foot - two - 0.01, size: two },
  };
}
/** Where the camera is then, see poseAt() and poseOut() in ../postcard.js. */
const poseFor = w => (w.way === 'long' ? poseOut : poseAt)(w.flight, w.film.at(w.u), w.room);
const viewOf = w => {
  const { focus } = scene.postcard,
    { dist, lon, lat } = poseFor(w);
  return { mode: 'world', focus, up: focus, dist, lon, lat, fov: FOV, k: 1, aside: 1, roll: 0, turn: 0, tilt: 0, inside: false };
};
/** The picture has changed, and the camera goes with it. Whoever has turned it goes on looking from where they look. */
function goWith(w, before) {
  const { camera } = scene,
    { view } = camera,
    now = viewOf(w);
  show(w);
  if (w.way !== 'live' || !time.live || scene.postcard.runs) scene.touch();
  if (inClip()) return fly(now, 0); // a clip has its own shape
  if (camera.flying || view.focus !== now.focus) return;
  camera.circle(now.lon - before.lon, (view.dist * now.dist) / before.dist, now.lat - before.lat);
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
  const aim = roomHere(),
    step = scene.calm ? 1 : Math.min(1, dt * 5),
    near = (a, b) => (typeof a === 'object' ? Object.keys(b).every(k => near(a[k] ?? 0, b[k])) : Math.abs(a - b) < 0.002),
    to = (a, b) => (typeof a === 'object' ? Object.fromEntries(Object.keys(b).map(k => [k, to(a[k] ?? 0, b[k])])) : lerp(a, b, step));
  if (near(aim, w.room)) return;
  const before = viewOf(w);
  w.room = { ...to(w.room, aim), shape: aim.shape };
  goWith(w, before);
}

// --- As time goes by -------------------------------------------------------------------------------------------------------------------------------
function glideTo(w, t) {
  const to = w.film.when(t);
  Object.assign(w, { runs: false, over: to >= w.film.long - 0.01, filmed: false, glide: scene.calm ? null : { from: w.u, to, x: 0 } });
  if (!w.glide) goTo(w, to);
}
function startOver(w) {
  if (w.waiting) return;
  goTo(w, 0);
  Object.assign(w, { runs: !scene.calm, over: false, filmed: false, glide: null });
}
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followPostcard(dt) {
  const w = state.postcard;
  watchMail();
  if (!w || w.waiting) return false;
  if (w.way === 'live') {
    const { stage } = w;
    if (!scene.camera.flying) settle(w, dt);
    waitWith(w);
    if (w.stage !== stage) changed();
  } else if (!scene.camera.flying) {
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
  }
  const says = [w.stage, w.over, Math.floor(w.u * 12), !!known.about?.postcard, inClip(), time.live, !!sent()].join();
  return says !== told && ((told = says), true);
}
/** So long after the first dot has left, in short: "40 s", "12 min", "23 h 56 min". */
export function sinceIt(s) {
  if (s < 100) return `${Math.floor(s + 1e-3)} s`;
  const min = Math.round(s / 60);
  return min < 100 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
}
/** The strip goes by the seconds of the film, and the clock tells how long ago the first dot has left. For the real thing it is the time of day, and for `long` how long the photo is. */
export function postcardClock() {
  const w = state.postcard;
  if (!w || w.waiting) return null;
  return { at: w.u, text: w.way === 'long' ? `${inWords(reachAt(w.x, 'long'))} km` : w.way === 'live' ? (narrow() ? clock.soon : clock.full)(time.ms) : sinceIt(w.t) };
}
/** The strip has been dragged. */
export function turnPostcard(u) {
  const w = state.postcard;
  if (w.waiting) return;
  if (w.way === 'live') {
    setTime(w.flight.ms + u * 1000, 0, null, 'postcard');
    w.u = u;
    show(w);
    fly(viewOf(w), 0);
    return void changed();
  }
  Object.assign(w, { glide: null, over: u >= w.film.long, filmed: false });
  if (w.over) w.runs = false;
  if (scene.camera.flying) fly(viewOf(w), 0); // no need to wait until we are there
  goTo(w, u);
  changed();
}
/** Play, or stop. */
export function pressPostcard() {
  const w = state.postcard;
  if (w.waiting || w.way === 'live') return;
  if (w.over || w.u >= w.film.long) startOver(w);
  else Object.assign(w, { runs: !w.runs, glide: null });
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.postcard;
  if (!w || state.pick?.postcard === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm || !!w.waiting || w.way === 'live';
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ------------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leavePostcard(kind) {
  if (!state.postcard || kind === 'postcard') return;
  scene.postcard.leave();
  state.postcard = null;
  document.body.classList.remove('lifting', 'glaring');
  told = '';
  asked++;
  showSpeeds();
  scene.touch();
}
/** How near one may come, and how far away. */
export function reachOfPostcard() {
  const { waiting, pose } = state.postcard,
    { dist } = waiting ? { dist: 1 } : pose;
  return { fov: [FOV, FOV], dist: [Math.max(0.006, dist / 12), dist * 4], haste: 1.2 };
}
/** How much of the foot of the picture the words need. */
export const underPostcard = small => (small ? 0.25 : 0.225);
/** What goes into the address: how long after the first dot has left, if the film has been stopped. After the film it stays the one of the film. */
export function postcardHere(what = '') {
  const w = state.postcard;
  if (!w || w.waiting) return w?.what ?? what;
  const still = w.runs || w.filmed || w.u === 0 || w.way === 'live',
    at = w.film.at(w.glide ? w.glide.to : w.u);
  return postcardWhat({ way: w.way, at: still ? null : w.way === 'long' ? senderAt(at).key : momentOf(w.flight, at) });
}
const input = $('#frame');
input.addEventListener('change', () => {
  const [file] = input.files;
  input.value = '';
  if (file) postPhoto(file);
});
export const ON_POSTCARD = {
  again: () => (startOver(state.postcard), changed(), updateQuietly()),
  choose: () => input.click(),
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.postcard,
      stops = w.way === 'long' ? SENDERS.map((_, i) => i) : w.stages.map(([, from]) => from + 1e-3),
      later = () => stops.find(at => at > (w.way === 'long' ? w.x : w.t) + 1e-3),
      next = later();
    if (next === undefined) goTo(w, 0);
    else glideTo(w, next);
    w.over = later() === undefined;
    changed();
    updateQuietly();
  },
  send: () => sendIt(state.postcard),
  remind,
  /** Throw it away, so that there is room for another one. */
  forget() {
    const w = state.postcard;
    forget();
    mailed = null;
    goLive();
    Object.assign(w, planOf('live', Date.now()));
    changed();
  },
  /** Save it as a postcard: the one that has come in, or how it would be if it left right now. */
  keep() {
    const w = state.postcard,
      { gray } = shown(w);
    return keepPostcard({ gray, marks: marks(), flight: w.flight, real: w.way === 'live' });
  },
};
