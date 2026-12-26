// The page on which a photo of the visitor lies in the grass of their own city, and the camera goes straight up from it until all that can be seen is in the picture. It is a film that can be stopped, dragged along its strip, and moved by
// hand: whoever zooms goes on up or down, and whoever pulls at the picture sees it from the side. The sums are in ../outward.js, and scene/outward.js draws the ground. Nothing of a photo leaves the device.
import { aspect, barsBelow, changed, inClip, narrow, onChange, scene, state, toast, $ } from './state.js';
import { clock, setTime, showSpeeds } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { pixelsOf } from './mine.js';
import { fetchMaps } from './voyage.js';
import { picture, sheetOf } from '../gl/core.js';
import { paperOf } from '../lawn.js';
import { nearest } from '../place.js';
import { FARTHEST, FOV, NEAREST, awayAt, factsAt, filmOf, firstLook, lightAt, noonAt, outwardWhat, poseAt, readOutward, stageAt } from '../outward.js';
import { UPS, anglesOf, around } from '../camera.js';
import { C, earth, ground } from '../astro.js';
import { DEG, angle, clamp, len, lerp, slerp, smooth, sub } from '../math.js';
import { inWords } from '../film.js';
import { LY } from '../stars.js';

/** Seconds from one moment on the strip to another. */
const GLIDES = 1.6;
/** So long after a hand has let go of the picture, or of the edge of the window, in seconds, the card and the address say where it is. */
const RESTED = 0.5;
/** The typeface on the paper, which is the one of the page. */
const FACE = "'Martian Grotesk', sans-serif";

// --- The photo -----------------------------------------------------------------------------------------------------------------------------------
/** Whoever has none sees this one: the Bund in Shanghai at night. */
const EXAMPLE = 'art/postcard.webp';
/** The one that lies there: { image, own }. It stays here until the page is closed or somebody takes another one. */
export let photo = null;
let example = null,
  asked = 0;
/** Take a photo that somebody has chosen, dropped or pasted. */
export async function outPhoto(file) {
  const mine = ++asked;
  if (!state.outward) choose({ outward: '' });
  try {
    const { rgba, w, h } = await pixelsOf(file),
      [bare, image] = [sheetOf(w, h), sheetOf(w, h)],
      ctx = image.getContext('2d');
    bare.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
    ctx.fillStyle = '#fff'; // paper is white where a picture lets something through
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bare, 0, 0);
    if (asked !== mine || !state.outward) return;
    photo = { image, own: true };
    startOver(state.outward);
    changed();
    updateQuietly();
  } catch (e) {
    console.warn('afar: outward:', e.message);
    if (asked === mine) toast('This file doesn’t open here. JPEG and PNG work everywhere, and photos in HEIC only in Safari.');
  }
}

// --- The page --------------------------------------------------------------------------------------------------------------------------------------
/** The texts, a photo, and the typeface for what is written below it. */
async function ready() {
  await Promise.all([learn(), document.fonts.load(`520 16px ${FACE}`).catch(() => {})]);
  example ??= { image: await picture(EXAMPLE), own: false };
  photo ??= example;
}
export function showOutward(what) {
  const page = readOutward(what) ?? readOutward(''),
    was = state.outward;
  if (was && !was.waiting) {
    was.what = what;
    if (page.at !== null) glideTo(was, page.at);
    else if (!scene.calm) startOver(was);
    return;
  }
  const w = (state.outward = { what, waiting: true, runs: false });
  showSpeeds();
  ready().then(
    () => state.outward === w && begin(w, page.at),
    e => {
      console.warn('afar: outward:', e.message);
      if (state.outward !== w) return;
      w.trouble = true;
      changed();
    },
  );
}
/** `at` is how far away, as a logarithm, or null for the film from its beginning. */
function begin(w, at) {
  const { place } = state,
    ms = noonAt(place, Date.now());
  Object.assign(w, { waiting: false, place, ms, facts: factsAt(place, ms), town: +(!isSnow(place) && nearest(state.data.places, place.lat, place.lon).far < 12), over: false, filmed: false, glide: null, own: null, seen: null, shape: null, stage: null });
  scene.outward.open(place);
  setTime(ms, 0, null, 'outward');
  measure(w);
  w.log = Math.max(at ?? -Infinity, w.film.at(0));
  w.u = w.film.when(w.log);
  w.runs = at === null && !scene.calm;
  fly(viewOf(w), 3);
  show(w);
  fetchFar(w);
  changed();
  scene.touch();
}
/** How the photo fills the picture, and with that the film, for the shape that the picture has now. Gives whether that has changed. */
function measure(w) {
  const { image } = photo,
    shape = aspect(),
    { start, by } = firstLook(paperOf(image.width / image.height), freeHere(shape));
  if (w.film && Math.abs(Math.log(start / w.start)) < 0.002 && Math.abs(shape - w.shape) < 0.002 && Math.hypot(by[0] - w.by[0], by[1] - w.by[1]) < 1e-4) return false;
  Object.assign(w, { start, by, shape, film: filmOf(start, shape) });
  return true;
}
/** What can be seen of the picture, counted from where the camera looks: see firstLook() in ../outward.js. The card and the bars hide the rest of it, but not in a clip and not from the window seat. */
function freeHere(shape) {
  const { right, bottom } = scene.cover,
    { clientHeight: h } = $('#view'),
    whole = inClip() || document.body.classList.contains('seated'),
    card = $('#card'),
    open = narrow() && card.classList.contains('open'),
    below = whole ? 0 : open ? Math.max(barsBelow(), 1 - card.getBoundingClientRect().top / h) : barsBelow(),
    top = whole ? 0 : (2 * (narrow() ? 96 : 64)) / h,
    gap = whole || narrow() ? 0 : 20 / h; // makeRoom() in ../main.js leaves some pixels next to the card
  return { left: (1 - right) * shape, right: (whole ? 1 + right : 1 - right) * shape + gap, up: 1 - bottom, down: Math.max(top, 1 + bottom - 2 * below), top };
}
/** Tell the picture what there is to see. */
function show(w) {
  w.stage = stageAt(w.film, w.u);
  scene.outward.runs = w.runs || !!w.glide;
  scene.galaxies.film = w.runs;
  scene.outward.show = { place: w.place, ground: !scene.camera.flying || w.log < 1.6, light: (w.light ??= lightAt(w.place, w.ms)), town: w.town, snow: isSnow(w.place), photo: photo.image, by: w.by, text: `${w.place.name}, ${clock.long(w.ms)}`, face: FACE, ahead: w.log < 3.7 };
  for (const c of ['lifting', 'glaring']) document.body.classList.toggle(c, w.log < 3.4 && w.light.el > -4); // a bright day lies behind the words
}
/** What there is beyond the stars takes a while to get here, so it is asked for at the beginning. `whole` says whether all of it is here, see make() in film.js. */
function fetchFar(w) {
  if (w.whole !== undefined) return;
  w.whole = false;
  fetchMaps().then(() => (w.whole = true));
}

// --- Where to watch from ---------------------------------------------------------------------------------------------------------------------------
/** So many degrees somebody can pull the camera to the side, from so far away. Close to the ground it must not come down, and from far away it can go all the way around. */
const aside = log => lerp(38, 180, smooth(2.9, 4.9, log));
/** Where the camera is, with what somebody has turned it by. */
function viewOf(w) {
  const pose = poseAt(w.log, w.place, w.ms);
  let { lon, lat } = pose;
  if (w.own) {
    const plain = around(UPS.galaxy, lon, lat),
      dir = around(UPS.galaxy, lon + w.own.lon, clamp(lat + w.own.lat, -88, 88)),
      off = angle(plain, dir) * DEG;
    ({ lon, lat } = anglesOf(UPS.galaxy, slerp(plain, dir, w.keeps * Math.min(1, aside(w.log) / Math.max(off, 1e-6)))));
  }
  return { mode: 'world', focus: scene.outward.focus, up: 'galaxy', fov: FOV, aside: 1, ...pose, lon, lat, turn: 0, tilt: 0, inside: false };
}
/** Put the camera there. */
function look(w) {
  fly(viewOf(w), 0);
  const { dist, lon, lat } = scene.camera.view;
  w.seen = { dist, lon, lat };
  show(w);
  scene.touch();
}
/** Be at that second of the film. */
function goTo(w, u) {
  w.u = clamp(u, 0, w.film.long);
  w.log = w.film.at(w.u);
  look(w);
}
const apart = (a, b) => ((((a - b + 180) % 360) + 360) % 360) - 180;
/** Has somebody zoomed or pulled at the picture? Then the film stops, and it goes on from there. */
function byHand(w) {
  const { view } = scene.camera,
    { seen } = w;
  if (!seen || view.focus !== scene.outward.focus) return void (seen || look(w));
  const zoomed = Math.abs(Math.log(view.dist / seen.dist)) > 1e-7,
    turned = view.lon !== seen.lon || view.lat !== seen.lat;
  if (!zoomed && !turned) return;
  if (w.runs || w.glide) {
    Object.assign(w, { runs: false, glide: null });
    changed();
  }
  if (turned) {
    const pose = poseAt(w.log, w.place, w.ms);
    Object.assign(w, { own: { lon: apart(view.lon, pose.lon), lat: view.lat - pose.lat }, keeps: 1 });
  }
  if (zoomed) {
    w.log = Math.log10(view.dist);
    w.u = w.film.when(w.log);
    w.over = false;
  }
  w.stirred = RESTED;
  // A finger that only turns the picture may let it glide on, as long as it doesn't come too far.
  const to = viewOf(w);
  if (zoomed || Math.abs(apart(to.lon, view.lon)) + Math.abs(to.lat - view.lat) > 1e-6) look(w);
  else {
    w.seen = { dist: view.dist, lon: view.lon, lat: view.lat };
    show(w);
  }
}

// --- As time goes by -------------------------------------------------------------------------------------------------------------------------------
/** Somebody has pulled the picture to the side. When the film goes on, that goes away as gently as it can. */
function settle(w, dt) {
  if (!w.own) return;
  w.keeps *= Math.exp(-3 * dt);
  if (w.keeps < 0.01) w.own = null;
}
function glideTo(w, log) {
  const to = w.film.when(log);
  Object.assign(w, { runs: false, over: false, filmed: false, ...(scene.calm && { own: null }), glide: scene.calm ? null : { from: w.log, to: log, x: 0 } });
  if (!w.glide) goTo(w, to);
}
function startOver(w) {
  if (w.waiting) return;
  measure(w);
  Object.assign(w, { runs: !scene.calm, over: false, filmed: false, glide: null, own: null });
  goTo(w, 0);
}
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followOutward(dt) {
  const w = state.outward;
  if (!w || w.waiting) return false;
  const { stage } = w;
  if (!scene.camera.flying) {
    const still = w.log <= w.film.at(0) + 1e-6;
    if (measure(w)) {
      if (still) goTo(w, w.u);
      w.stirred = RESTED;
    }
    if (!inClip()) byHand(w);
    if (w.stirred && (w.stirred = Math.max(0, w.stirred - dt)) === 0) {
      changed();
      updateQuietly(); // the address says how far away it is now
    }
    if (w.glide || w.runs) settle(w, dt);
    if (w.glide) {
      const g = w.glide;
      g.x = Math.min(1, g.x + dt / GLIDES);
      w.log = lerp(g.from, g.to, smooth(0, 1, g.x));
      w.u = w.film.when(w.log);
      look(w);
      if (g.x === 1) {
        w.glide = null;
        changed();
        updateQuietly();
      }
    } else if (w.runs) {
      goTo(w, w.u + dt);
      if (w.u >= w.film.long) {
        Object.assign(w, { runs: false, over: true, filmed: true });
        show(w);
        changed();
        updateQuietly();
      }
    }
  } else measure(w);
  if (w.stage !== stage) changed(); // the card marks where we are
  const says = [w.stage, w.over, !!known.about?.outward, !!stationFar(w), !!voyagerFar(w), !!state.data.satellites].join();
  return says !== told && ((told = says), true);
}
/** No grass grows in Antarctica. */
export const isSnow = place => place.lat < -60;
/** How far away from the place the Space Station is at that moment, in km. Null as long as nobody knows. */
export function stationFar(w) {
  const i = state.data.satellites?.id.indexOf(25544) ?? -1,
    s = i >= 0 && scene.satellites.about(i, w.ms, w.place);
  return s ? len(sub(ground(s.lat, s.lon, s.height), ground(w.place.lat, w.place.lon))) : null;
}
/** How long radio from Voyager 1 takes to get here, in seconds. */
export function voyagerFar(w) {
  const { signals } = scene,
    craft = signals.fleet?.byKey.get('voyager1'),
    at = craft && signals.at(craft, w.ms);
  return at ? len(sub(at, earth(w.ms))) / C : null;
}
/** How far away the camera is, in a few words: "18 cm", "350 m", "10.5 km", "1.2 million km", "4.2 light-years". */
export function farAway(km) {
  if (km < 0.001) return `${Math.round(km * 1e5)} cm`;
  if (km < 1) return `${Number((km * 1e3).toPrecision(2))} m`;
  if (km < 100) return `${Number(km.toPrecision(2))} km`;
  if (km < 0.1 * LY) return `${inWords(Number(km.toPrecision(2)))} km`;
  const ly = km / LY;
  return `${ly < 10 ? Number(ly.toPrecision(2)) : inWords(Number(ly.toPrecision(2)))} light-years`;
}
/** The strip goes by the seconds of the film, and the clock tells how far away the camera is. */
export function outwardClock() {
  const w = state.outward;
  if (!w || w.waiting) return null;
  return { at: w.u, text: farAway(awayAt(w.log)) };
}
/** The strip has been dragged. */
export function turnOutward(u) {
  const w = state.outward;
  if (w.waiting) return;
  Object.assign(w, { glide: null, over: u >= w.film.long, filmed: false });
  if (w.over) w.runs = false;
  goTo(w, u);
  changed();
}
/** Play, or stop. */
export function pressOutward() {
  const w = state.outward;
  if (w.waiting) return;
  if (w.over || w.u >= w.film.long) startOver(w);
  else Object.assign(w, { runs: !w.runs, glide: null });
  show(w);
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.outward;
  if (!w || state.pick?.outward === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm || !!w.waiting;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ------------------------------------------------------------------------------------------------------------------------------
/** From the grass one would have to fly through a made-up town that is not there any more. So go on from where the real map begins. */
const CLEAR = 3;
/** `kind` is what comes next. */
export function leaveOutward(kind) {
  const w = state.outward;
  if (!w || kind === 'outward') return;
  if (!w.waiting && scene.camera.view.focus === scene.outward.focus && scene.camera.view.dist < CLEAR) {
    Object.assign(w, { log: Math.log10(CLEAR), own: null });
    fly(viewOf(w), 0);
  }
  scene.outward.leave();
  scene.galaxies.film = false;
  state.outward = null;
  document.body.classList.remove('lifting', 'glaring');
  told = '';
  asked++;
  showSpeeds();
  scene.touch();
}
/** The visitor has moved to another city. */
export function moveOutward() {
  const w = state.outward;
  if (w.waiting) return;
  w.light = null;
  begin(w, w.runs || w.u === 0 ? null : w.log);
}
/** How near one may come, and how far away. Where there is nothing for a long way, that goes faster. */
export const reachOfOutward = () => ({ fov: [FOV, FOV], dist: [state.outward.start ?? NEAREST, FARTHEST], haste: 1.6 });
/** How much of the foot of the picture the words need. */
export const underOutward = small => (small ? 0.2 : 0.1);
/** What goes into the address: how far away we are, if the film has been stopped. */
export function outwardHere(what = '') {
  const w = state.outward;
  if (!w || w.waiting) return w?.what ?? what;
  return outwardWhat({ at: w.runs || w.filmed || w.u === 0 ? null : (w.glide?.to ?? w.log) });
}
const input = $('#print');
input.addEventListener('change', () => {
  const [file] = input.files;
  input.value = '';
  if (file) outPhoto(file);
});
export const ON_OUTWARD = {
  again: () => (startOver(state.outward), changed(), updateQuietly()),
  choose: () => input.click(),
  /** For whoever wants less motion: on to the next thing that there is to see, and from the edge back to the start. */
  next() {
    const w = state.outward,
      next = w.film.stages.find(s => s.log > w.log + 0.01);
    goTo(w, next ? next.at : 0);
    w.over = false;
    changed();
    updateQuietly();
  },
};
