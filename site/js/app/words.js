// Writing on the Moon: the visitor's own words, dug into its ground. How they look from close by and from the visitor's city, the sunrise over them, the next
// nights on which to look up, and links for others. The sums are in ../carve.js, a worker digs, and scene/words.js draws it.
import { state, scene, changed, narrow, store, toast, $ } from './state.js';
import { time, setTime, HOUR } from './time.js';
import { choose, fly, setView } from './navigate.js';
import { learn, known } from './know.js';
import { updateQuietly } from './share.js';
import { PIXEL, PLACES, codeOf, dawnOf, fit, legible, lensFor, nights, overlook, sightOf, textOf, turnedFor, wholeFrom } from '../carve.js';
import { GRID, dug, unpacked } from '../digging.js';
import { standsAt } from '../swap.js';
import { MOON_R, bodyTurn, compass } from '../astro.js';
import { DEG, RAD, add, apply, clamp, mul } from '../math.js';

const FIRST = 'serenity',
  TILT = 0.25, // a little of the horizon belongs into the picture
  FILM = 22; // seconds for a sunrise over all of the words
/** How much of the night the strip shows before and after the best moment to look up. */
export const AROUND = 9 * HOUR;
/** Whether somebody can write there. */
export const isPlace = key => Object.hasOwn(PLACES, key);

// --- What is written ----------------------------------------------------------------------------------------------------------------------
/** What this visitor wrote last, or something to begin with. */
const own = () => store.get('words') ?? `Hello from ${state.place.name}`;
/** What a page is about: "crises/SGVsbG8" is where, and what is written there. Without words, they are the visitor's own. */
function readWords(what) {
  const [key, code = ''] = what.split('/'),
    text = textOf(code),
    was = state.words;
  return { key: isPlace(key) ? key : FIRST, text: text || own(), sent: !!text && text !== own() && (was?.text !== text || was.sent) };
}
/** The same the other way around, for an address. */
export const pathOf = ({ key, text } = state.words) => `${key}${text.trim() ? `/${codeOf(text.trimEnd())}` : ''}`;

// --- Digging ------------------------------------------------------------------------------------------------------------------------------
let worker = null,
  asked = 0;
const waiting = new Map(); // what the worker has been asked: { job, done, fail }, by number
/** The same on the page, for browsers that have no such worker. */
const here = async ({ words, ground }) => (words ? dug(words) : unpacked(ground));
function hire() {
  try {
    worker = new Worker(new URL('../digging.worker.js', import.meta.url), { type: 'module' });
  } catch {
    return (worker = false);
  }
  worker.onmessage = ({ data: { id, failed, ...answer } }) => {
    const { done, fail } = waiting.get(id) ?? {};
    waiting.delete(id);
    if (failed) fail?.(new Error(failed));
    else done?.(answer);
  };
  worker.onerror = e => {
    console.warn('afar: words:', e.message);
    worker = false;
    for (const { job, done, fail } of waiting.values()) here(job).then(done, fail);
    waiting.clear();
  };
  return worker;
}
const ask = job =>
  (worker ?? hire())
    ? new Promise((done, fail) => {
        waiting.set(++asked, { job, done, fail });
        worker.postMessage({ id: asked, ...job });
      })
    : here(job);

let sheet = null;
const fontOf = size => `600 ${size}px "Martian Grotesk", "Helvetica Neue", Arial, sans-serif`;
function pen(size) {
  sheet ??= document.createElement('canvas');
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  ctx.font = fontOf(size);
  return ctx;
}
/** How the words fit into their place. */
function fitted({ key, text }) {
  const ctx = pen(100);
  return fit(text.trim() || 'O', PLACES[key].whole, line => ctx.measureText(line).width / 100);
}
/** A picture of the words, and half of how much ground it covers each way, in radii of the Moon. */
function pictured({ fit: { lines, em, leading, wide, tall, high } }) {
  const margin = 0.55 * high,
    all = [wide + 2 * margin, tall + 2 * margin],
    dot = Math.max(...all) / (narrow() ? 1536 : 2048),
    [w, h] = all.map(km => Math.max(8, Math.round(km / dot)));
  pen(100);
  Object.assign(sheet, { width: w, height: h }); // which also clears it
  const ctx = pen(em / dot);
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, (margin + high + i * leading) / dot));
  return { words: { rgba: ctx.getImageData(0, 0, w, h).data, w, h, dot }, half: all.map(km => km / 2 / MOON_R) };
}

let digging = false,
  again = false;
/** Dig what is written now. While that goes on, the latest waits its turn, and what was typed in between is never dug. */
async function carve() {
  if (digging) return void (again = true);
  const w = state.words;
  if (!w) return;
  if (!w.text.trim()) {
    w.dug = null;
    scene.words.write(null);
    return changed();
  }
  digging = true;
  const { words, half } = pictured(w);
  try {
    const { levels, top, low, deepest, km3 } = await ask({ words });
    if (state.words !== w) again = true; // somebody has gone on to another place, or away
    else if (w.text.trim()) {
      scene.words.write({ levels, box: [0, 0, ...half], top, low });
      w.dug = { deepest, km3 };
      changed();
    }
  } catch (e) {
    console.warn('afar: words:', e.message);
  }
  digging = false;
  if (!again) return;
  again = false;
  carve();
}
/** The real ground there. Without it, the words lie on the smooth ball that the rest of the Moon is. */
async function unroll({ key }) {
  const place = PLACES[key],
    { words } = scene;
  words.lay(place, null);
  if (place.whole) return;
  try {
    const r = await fetch(`art/ground/${key}.bin`);
    if (!r.ok) throw new Error(`no ground, ${r.status}`);
    const { levels, top, low } = await ask({ ground: await r.arrayBuffer() });
    if (state.words?.key === key) words.lay(place, { levels, half: [GRID.w, GRID.h].map(n => (n * GRID.step) / 2 / MOON_R), top, low });
  } catch (e) {
    console.warn('afar: words:', e.message);
  }
}

// --- When ---------------------------------------------------------------------------------------------------------------------------------
const found = new Map(); // both take a while to find, and are asked for with every letter
/** The next nights on which the visitor could see it, by the hour: [{ ms, dawn }…]. None if it is on the far side. */
export function nightsOf({ key } = state.words) {
  const { place } = state,
    from = Math.floor(Date.now() / HOUR) * HOUR,
    id = [key, place.lat, place.lon, from].join();
  if (!found.has(id)) found.set(id, nights(PLACES[key], place, from, 3, 300));
  return found.get(id);
}
/** The next sunrise there: when the light comes to the first and to the last of the words. */
export function nextDawn({ key, fit: f } = state.words) {
  const from = Math.floor(Date.now() / HOUR) * HOUR,
    id = [key, Math.round(f.wide / 20), from].join();
  if (!found.has(id)) found.set(id, dawnOf(PLACES[key], f.wide / 2, from));
  return found.get(id);
}
/** A good moment to look at it from close by. */
const goodMoment = w => nightsOf(w)[0]?.ms ?? nextDawn(w).last + 6 * HOUR;
/** Set the clock to it, or let a film of the sunrise begin. */
function setClock(w, film) {
  w.film = null;
  if (!film) return setTime((w.base = goodMoment(w)), 1, null, 'words');
  const { first, last } = nextDawn(w),
    long = last - first,
    [from, to] = [first - 0.08 * long - HOUR, last + 0.16 * long + 5 * HOUR];
  w.base = to;
  if (scene.calm) return setTime(to, 1, null, 'words');
  w.film = { from, to, first, last };
  setTime(from, 1, to, 'words', () => (scene.camera.flying ? 1 : (to - from) / 1000 / FILM));
}

// --- How to look at it --------------------------------------------------------------------------------------------------------------------
/** The free part of the picture, in CSS pixels: how wide and how high, between the header and the sentence, and how much is covered below for besideWords in main.js. */
function room() {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    small = narrow(),
    [top, below] = small ? [clamp(0.6 * h - 336, 104, 216), 336] : [76, w < 1000 ? 300 : 282],
    high = Math.max(0.4 * h, h - top - below);
  return { wide: 0.94 * (small ? w : $('#card').getBoundingClientRect().left), high, low: 1 - (2 * top + high) / h };
}
export const lowFor = () => room().low;
/** From above, facing north, so low that the words fill the picture. */
function standNear({ key, fit: f }, ms) {
  const { clientHeight: h } = $('#view'),
    fov = 42,
    place = PLACES[key],
    { up, north } = compass(place.lat, place.lon),
    tilt = place.whole ? 0 : TILT,
    { high, onto } = place.whole ? { high: wholeFrom(room(), h, fov), onto: 0 } : overlook(f, room(), h, fov, tilt);
  return [
    { mode: 'world', focus: 'moon', up: 'moon', dist: MOON_R * (1 + high), fov, k: 0.42, aside: 1, roll: 0, turn: 0, tilt, along: true },
    apply(bodyTurn('moon', ms), add(mul(up, Math.cos(onto)), mul(north, Math.sin(onto)))),
  ];
}
/** From the visitor's city, as large as in the glasses that it takes to read it, with the screen at arm's length. */
function standFar(w, ms) {
  const { clientHeight: h } = $('#view'),
    lens = lensFor(w.fit.high, PLACES[w.key]),
    // As long as all of the Moon has room there, it is in the middle. Closer up it is the words.
    { az, el } = lens > (narrow() ? 10 : 20) ? sightOf(PLACES[w.key], state.place, ms) : standsAt(state.place, ms),
    [x, y] = w.off;
  return { mode: 'ground', place: null, az: (az + x + 360) % 360, alt: clamp(el + y, -12, 89), fov: w.fov ?? 2 * Math.atan(((h / 2) * Math.tan(PIXEL * RAD)) / lens) * DEG };
}
function look(w, seconds) {
  Object.assign(w, { off: [0, 0], fov: null, last: null });
  if (w.how === 'far') fly(standFar(w, time.ms), seconds);
  else {
    const [view, onto] = standNear(w, time.ms);
    w.high = view.dist;
    fly(view, seconds, onto);
  }
}
/** How the words stand for whoever looks up at them, in degrees clockwise. */
export const turnedNow = ({ key } = state.words, ms = time.ms) => turnedFor(PLACES[key], state.place, ms);
/** Whether the Moon is up over the visitor's city at the time on the clock. */
export const isUp = () => standsAt(state.place, time.ms).el > 0;

// --- The page ----------------------------------------------------------------------------------------------------------------------------
/** From where to look first. Letters across all of the Moon are made for the view from the Earth, and whoever comes with a link sees the light arrive up close. */
function howFirst({ key, sent }, was) {
  const { behind, whole } = PLACES[key];
  if (behind || (sent && !was)) return 'near';
  return whole && was?.key !== key ? 'far' : (was?.how ?? 'near');
}
export function showWords(what) {
  const wants = readWords(what),
    was = state.words,
    place = PLACES[wants.key];
  if (!known.about) learn().then(() => state.words && changed());
  const w = (state.words = { ...wants, how: howFirst(wants, was), dug: was?.dug ?? null, film: null, base: 0, stage: '', off: [0, 0], fov: null, last: null });
  w.fit = fitted(w);
  scene.words.on = true;
  document.body.classList.add('carving');
  if (was?.key !== w.key) unroll(w);
  if (was?.text !== w.text || PLACES[was.key].whole !== place.whole) carve();
  // Where the font is still on its way, begin again with it.
  document.fonts.load(fontOf(100), w.text).then(fonts => {
    if (state.words !== w || !fonts.length) return;
    const now = fitted(w);
    if (Math.abs(now.wide - w.fit.wide) < 0.5) return;
    w.fit = now;
    carve();
  });
  const view = w.how === 'far' ? 'ground' : 'overhead';
  if (state.view !== view) setView(view); // which may set the clock back to now
  setClock(w, w.sent && !was); // whoever comes with a link sees the light arrive
  look(w, was ? 2.6 : 4.5);
}
/** The visitor has moved. What nobody has typed greets from the new place, and so does the link. */
export function moveWords() {
  const w = state.words;
  showWords(w.sent || store.get('words') ? pathOf(w) : w.key);
  updateQuietly();
}
export function leaveWords(kind) {
  if (!state.words || kind === 'words') return;
  state.words = null;
  scene.words.on = false;
  scene.words.write(null);
  scene.words.lay(PLACES[FIRST], null);
  document.body.classList.remove('carving');
  scene.touch();
}

let pause = 0;
/** Something was typed. Dig it as soon as there is a short pause, and stand back or come closer if it needs more room or less. */
export function typeWords(value) {
  const w = state.words;
  if (!w) return;
  w.text = legible(value);
  w.sent = false;
  clearTimeout(pause);
  pause = setTimeout(() => settle(w), 320);
}
function settle(w) {
  clearTimeout(pause);
  pause = 0;
  if (state.words !== w) return;
  if (w.text.trim()) store.set('words', w.text.trimEnd());
  w.fit = fitted(w);
  carve();
  updateQuietly();
  changed();
  if (w.how === 'near' && !w.film && !scene.camera.flying) {
    const [view] = standNear(w, time.ms);
    if (Math.abs(Math.log(view.dist - MOON_R) - Math.log(w.high - MOON_R)) > 0.09) look(w, 1.6);
  }
}
/** Somebody has pressed enter: no need to wait, and on a phone the keyboard can go. */
export function doneTyping() {
  document.activeElement?.blur();
  if (state.words && pause) settle(state.words);
}

/** Keep the Moon where it is in the picture while the Earth turns. Whoever drags it aside finds it there. */
function holdMoon(w, fingers) {
  const { camera } = scene,
    { view } = camera;
  if (camera.flying || state.holding || view.mode !== 'ground') return void (w.last = null);
  if (fingers || camera.moving) return;
  if (w.last) {
    const [az, alt, fov] = w.last;
    w.off = [w.off[0] + ((view.az - az + 540) % 360) - 180, w.off[1] + view.alt - alt];
    if (Math.abs(view.fov / fov - 1) > 0.002) w.fov = view.fov;
  }
  camera.go(standFar(w, time.ms), { seconds: 0, ms: time.ms });
  w.last = [camera.view.az, camera.view.alt, camera.view.fov];
}
/** What there is to say goes with these. */
function stageOf(w) {
  if (w.film) return `film ${time.ms > w.film.last}`;
  return w.how === 'far' ? `far ${isUp()} ${Math.abs(turnedNow(w)) > 120}` : 'near';
}
/** Somebody moves the clock on the strip below. A film waits there, and goes on when it is told to. */
export function turnWords(at) {
  const { film } = state.words;
  if (film) setTime(clamp(at, film.from, film.to - 1), 0, film.to, 'words', time.pace);
  else setTime(at, 0);
}
/** Once a frame. Returns whether there is something else to say. */
export function followWords(dt, fingers) {
  const w = state.words;
  if (!w || state.pick?.words === undefined) return false;
  const taken = time.borrowed !== 'words'; // somebody has set the clock
  if (w.film && (taken || (!time.rate && !time.until))) {
    w.film = null;
    if (!taken) setTime(time.ms, 1, null, 'words');
    changed();
  }
  if (w.how === 'far') {
    if (Math.abs(time.ms - w.base) > AROUND * 1.02) w.base = time.ms;
    holdMoon(w, fingers);
  }
  const stage = stageOf(w),
    other = stage !== w.stage;
  w.stage = stage;
  return other;
}

/** What the buttons do, by the second part of their name. */
export const ON_WORDS = {
  /** Somewhere else, with the same words. */
  place: key => choose({ words: pathOf({ key, text: state.words?.text ?? own() }) }),
  near() {
    const w = state.words;
    if (w.how === 'far') {
      w.how = 'near';
      setView('overhead');
    }
    setClock(w);
    look(w, 3);
    changed();
  },
  film() {
    const w = state.words,
      near = w.how === 'near';
    w.how = 'near';
    if (!near) setView('overhead');
    setClock(w, true);
    look(w, near ? 1.6 : 3);
    changed();
  },
  /** From the visitor's city, on one of the next good nights. */
  far(n = 0) {
    const w = state.words,
      night = nightsOf(w)[n];
    if (!night) return;
    w.how = 'far';
    if (state.view !== 'ground') setView('ground');
    w.film = null;
    setTime((w.base = night.ms), 1, null, 'words');
    look(w, 3);
    changed();
  },
  /** A link to exactly this, for somebody else. */
  async send() {
    if (pause) settle(state.words);
    const { href: url } = location,
      { text } = state.words;
    if (!text.trim()) return $('#carved')?.focus();
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({ title: 'Written on the Moon', url });
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied. Whoever opens it sees the Sun come up over your words.');
    } catch {
      toast('Copy the address from the address bar.');
    }
  },
  /** Words of one's own instead of those that came with a link. */
  own() {
    const box = $('#carved');
    box?.focus();
    box?.select();
  },
};
