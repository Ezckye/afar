// The page that puts somebody right in front of the famous photos of space. Both begin to look at the same moment, the eyes there and Hubble at home, and the film shows how far each of them gets. The
// sums are in ../eyes.js, and scene/eyes.js draws it.
import { barsBelow, changed, inClip, named, narrow, onChange, scene, state, $ } from './state.js';
import { showSpeeds, time } from './time.js';
import { choose, fly } from './navigate.js';
import { known, learn } from './know.js';
import { updateQuietly } from './share.js';
import { lineFor } from './pull.js';
import { photoPoint, photoRoll } from '../gl/tiles.js';
import { AFTER, KEEPS, NEARER, SIGHTS, eyesWhat, filmOf, lookedFor, nearerAt, placeOf, readEyes, stageAt, stagesOf, sweepAt } from '../eyes.js';
import { DEG, RAD, add, clamp, fromSky, lerp, mul, smooth, sub, toSky, unit } from '../math.js';

/** Seconds, from one moment on the strip to another. */
const GLIDES = 1.4,
  /** So many times as large as its room may a photo be that has another shape, so that its edges are cut off. Otherwise a wide one would be tiny on a phone. */
  CUT_OFF = 1.24,
  /** CSS pixels, between a photo and the words of a clip. */
  GAP = 16;

// --- Where one stands ----------------------------------------------------------------------------------------------------------------------------
/** The room for a photo, from the header down to the bars and as far as the card, in CSS pixels, and how much of the page is covered below, for the middle of the picture to be the middle of that. */
function room() {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    small = narrow(),
    top = small ? 96 : 64,
    high = Math.max(0.4 * h, (1 - barsBelow()) * h - top);
  return { wide: small ? w : $('#card').getBoundingClientRect().left, high, low: 1 - (2 * top + high) / h };
}
/** For besideWords in main.js. */
export const underEyes = () => room().low;
/** How large the photo is in that room, in CSS pixels for each of its dots, and how far to the right and below the middle of the picture. */
function layOn(it) {
  if (!inClip()) {
    const { wide, high } = room();
    return { dot: Math.min(((narrow() ? CUT_OFF : 1) * wide) / it.w, high / it.h), x: 0, y: 0 };
  }
  // A clip has its words at the foot, and looks at the middle of the rest. A photo that is wide enough for that stands on them. On any other they lie, or beside it if it leaves room for them.
  const { clientWidth: w, clientHeight: h } = $('#view'),
    { bottom } = scene.cover,
    gap = bottom ? GAP : 0,
    above = (1 - bottom) * h - gap,
    stands = (w / it.w) * it.h <= CUT_OFF * above,
    sides = [w / it.w, (stands ? above : h) / it.h],
    [all, full] = [Math.min(...sides), Math.max(...sides)]; // to see the whole photo, or to fill the room with it
  if (stands) return { dot: Math.min(full, CUT_OFF * all), x: 0, y: -gap / 2 };
  const dot = full > CUT_OFF * all ? all : full;
  return { dot, x: Math.max(0, w - it.w * dot) / 2, y: (bottom * h) / 2 };
}
/** How high the picture is, in degrees, when one stands so close that the photo fills its room, and how far the photo is off its middle, as shares of the photo. */
function standFor(it) {
  const { dot, x, y } = layOn(it),
    wide = it.w * dot,
    high = it.h * dot;
  return { field: 2 * Math.atan((Math.tan((it.sh * RAD) / 2) * $('#view').clientHeight) / high) * DEG, off: [x / wide, y / high] };
}
/** What the camera looks at: the middle of the photo, or while the film looks closer, one of its details. */
function aimOf(w) {
  const { look } = SIGHTS[w.key],
    much = (1 - 1 / w.near) / (1 - 1 / NEARER);
  return photoPoint(w.it, ...look.map((at, i) => lerp(0.5, at, much) - w.off[i] / w.near));
}
const viewOf = w => ({ mode: 'sky', ...toSky(aimOf(w)), fov: w.field / w.near, roll: photoRoll(w.it), aside: 1 });

// --- What is shown -------------------------------------------------------------------------------------------------------------------------------
export function showEyes(what) {
  const page = readEyes(what) ?? readEyes(''),
    was = state.eyes;
  if (!known.about?.eyes) learn().then(() => known.about?.eyes && state.eyes && changed());
  scene.eyes.load(page.key);
  if (was?.key === page.key && was.light === page.light && was.film) {
    was.what = what;
    if (page.at !== null) glideTo(was, page.at);
    else if (!scene.calm) startOver(was);
    return;
  }
  const it = placeOf(page.key),
    same = was?.key === page.key;
  state.eyes = { what, ...page, it, ...standFor(it), s: 0, given: page.at, near: 1, cut: SIGHTS[page.key].cut, held: false, runs: false, over: false, filmed: false, glide: null, back: true, stage: 'way', ready: false };
  if (same) Object.assign(state.eyes, { near: was.near, cut: was.cut }); // the other way to look at the same thing: one stays where one is
  else fly(viewOf(state.eyes), 5);
  begin(state.eyes);
  showSpeeds();
  scene.touch();
}
/** As soon as it is known how bright the thing is, the race can begin. */
function begin(w) {
  const about = scene.eyes.about(w.key);
  if (!about || w.film) return;
  Object.assign(w, { film: filmOf(w.key, w.light, about.patch), stages: stagesOf(w.key, w.light, about.patch) });
  // For whoever wants less motion, it is over from the start: that is the picture to compare.
  const at = w.given ?? (scene.calm ? SIGHTS[w.key].took : null);
  Object.assign(w, { runs: at === null, over: w.given === null && scene.calm });
  goTo(w, at === null ? 0 : w.film.of(at));
  changed();
}
/** Tell the picture. A phone has room for the bare numbers only. */
function show(w) {
  const long = lookedFor(w.at),
    small = narrow(),
    names = {
      hubble: [long, small ? '' : ' of light'],
      eyes: [w.light ? long : lookedFor(Math.min(w.at, KEEPS)), small ? '' : w.light ? ' in the dark' : ' of light'],
      top: small ? 96 : inClip() ? 12 : 64, // the header, or what an app puts over the head of an upright clip
    };
  scene.eyes.show = { key: w.key, seconds: w.at, light: w.light, cut: w.cut, field: w.field, names: named() ? names : null, once: inClip() };
}
/** Be that far in the film, and look that many times closer. Whoever has moved the picture keeps what they see. */
function goTo(w, s, near = w.near) {
  const { camera } = scene,
    { view } = camera,
    before = aimOf(w),
    by = w.near / near;
  w.s = clamp(s, 0, w.film.long + AFTER);
  w.at = w.film.at(w.s);
  w.near = near;
  if (inClip()) {
    Object.assign(w, standFor(w.it)); // a clip has its own shape
    camera.go(viewOf(w), { seconds: 0, ms: time.ms });
  } else if (by !== 1 && view.mode === 'sky' && !camera.flying) {
    const { ra, dec } = toSky(unit(add(aimOf(w), mul(sub(fromSky(view.ra, view.dec), before), by))));
    camera.look(ra, dec, view.fov * by);
  }
  show(w);
  scene.touch();
}
/** Go on or back to when both have looked for so many seconds. */
function glideTo(w, at) {
  const to = clamp(at, 1e-3, SIGHTS[w.key].took);
  Object.assign(w, { runs: false, over: false, filmed: false, back: true, glide: scene.calm ? null : { from: w.at, to, t: 0 } });
  if (!w.glide) goTo(w, w.film.of(to), 1);
}
function startOver(w) {
  goTo(w, 0);
  Object.assign(w, { runs: true, over: false, filmed: false, glide: null, back: true, held: false });
}

// --- As they look --------------------------------------------------------------------------------------------------------------------------------
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followEyes(dt) {
  const w = state.eyes;
  if (!w) return false;
  const { camera, eyes } = scene;
  if (!w.ready) {
    eyes.load(w.key);
    begin(w);
  }
  if (w.film) {
    const there = !camera.flying && eyes.ready(w.key);
    if (there && !w.ready) {
      w.ready = true;
      changed();
    }
    if (w.ready) step(w, dt);
    if (!!eyes.show.names !== named() || eyes.show.once !== inClip()) {
      show(w); // a clip has begun, or is over
      scene.touch();
    }
    fit(w);
  }
  const says = [w.key, w.light, w.stage, w.over, !!known.about?.eyes, inClip()].join();
  return says !== told && ((told = says), true);
}
function step(w, dt) {
  const { film, glide } = w,
    wanted = w.runs ? nearerAt(film, w.s) : w.back ? 1 : w.near,
    near = Math.abs(w.near / wanted - 1) < 0.004 ? wanted : w.near * (wanted / w.near) ** Math.min(1, dt * 6);
  if (glide) {
    glide.t = Math.min(1, glide.t + dt / GLIDES);
    goTo(w, film.of(glide.from * (glide.to / glide.from) ** smooth(0, 1, glide.t)), near);
    if (glide.t === 1) {
      Object.assign(w, { glide: null, at: glide.to });
      updateQuietly();
    }
  } else if (w.runs) {
    if (!w.held && w.s <= film.long) w.from = w.cut;
    if (!w.held) w.cut = sweepAt(film, w.s, w.from ?? w.cut);
    goTo(w, w.s + dt, near);
    if (w.s >= film.long + AFTER) {
      Object.assign(w, { runs: false, over: true, filmed: true });
      updateQuietly();
    }
  } else if (near !== w.near) goTo(w, w.s, near);
  const stage = stageAt(w.stages, w.at);
  if (stage !== w.stage || w.over !== w.wasOver) {
    Object.assign(w, { stage, wasOver: w.over });
    changed();
  }
}
/** The window has another size, or the bars have: the photo should fill the room again. An open card on a phone only lies over it for a while. */
function fit(w) {
  const { camera } = scene,
    { view } = camera;
  if (inClip() || camera.flying || view.mode !== 'sky' || (narrow() && $('#card').classList.contains('open'))) return;
  const { field } = standFor(w.it);
  if (Math.abs(field / w.field - 1) < 0.005) return;
  camera.look(view.ra, view.dec, (view.fov * field) / w.field);
  w.field = field;
  show(w);
  scene.touch();
}

lineFor({
  name: 'Where Hubble’s photo ends and the view of your eyes begins',
  where() {
    const { eyes, last } = scene,
      box = state.eyes && last.eyes > 0.3 && eyes.box(last);
    return box ? { ...box, x: box.line, fade: last.eyes } : null;
  },
  pull(x) {
    const w = state.eyes,
      { left, right } = scene.eyes.box(scene.last);
    Object.assign(w, { cut: clamp((x - left) / (right - left)), held: true });
    show(w);
  },
  says: part => `${100 - part}% of the picture is Hubble’s photo`,
});

/** The strip goes by the logarithm of the seconds both have looked, and the clock tells them. */
export function eyesClock() {
  const w = state.eyes;
  if (!w?.film) return null;
  return { at: Math.log10(w.at), text: inClip() ? '' : `${lookedFor(w.at)} of light` };
}
/** The strip has been dragged. */
export function turnEyes(at) {
  const w = state.eyes;
  if (!w.film) return;
  const { took } = SIGHTS[w.key],
    to = clamp(10 ** at, 1e-3, took);
  Object.assign(w, { glide: null, back: true, over: false, filmed: false });
  if (to >= took * 0.999) Object.assign(w, { runs: false, over: true });
  if (scene.camera.flying) fly(viewOf(w), 0); // no need to wait until we are there
  goTo(w, w.film.of(to));
  changed();
}
/** Play, or stop. */
export function pressEyes() {
  const w = state.eyes;
  if (!w.film) return;
  if (w.over || w.s >= w.film.long + AFTER) startOver(w);
  else Object.assign(w, { runs: !w.runs, glide: null, back: false });
  changed();
  updateQuietly();
}
onChange(() => {
  const w = state.eyes;
  document.body.classList.toggle('beholding', !!w); // the words get out of the way of the photo
  if (!w || state.pick?.eyes === undefined) return;
  const button = $('.play');
  button.hidden = scene.calm || !w.film;
  if (!button.hidden) button.textContent = w.runs ? 'Stop' : w.over ? 'Again' : 'Play';
});

// --- Coming and going ----------------------------------------------------------------------------------------------------------------------------
/** `kind` is what comes next. */
export function leaveEyes(kind) {
  if (!state.eyes || kind === 'eyes') return;
  state.eyes = scene.eyes.show = null;
  told = '';
  showSpeeds();
  scene.touch();
}
/** How close one may come, and how far one may step back. */
export function reachOfEyes() {
  const { field } = state.eyes;
  return { fov: [field / 7, field * 1.4] };
}
/** What goes into the address: which photo, whether one comes from the light, and when we have stopped, after how long. After the film it stays the one of the film. */
export function eyesHere(what = '') {
  const w = state.eyes;
  if (!w) return what;
  const at = w.glide?.to ?? w.at;
  return eyesWhat({ key: w.key, light: w.light, at: !w.film ? w.given : w.runs || w.filmed || (scene.calm && w.over) ? null : at });
}
export const ON_EYES = {
  /** Come straight from the light, or with eyes that are used to the dark. */
  light: () => choose({ eyes: eyesWhat({ key: state.eyes.key, light: !state.eyes.light }) }),
  /** For whoever wants less motion: on to the next thing that there is to see, and from the end back to the start. */
  next() {
    const w = state.eyes;
    if (!w.film) return;
    const next = w.stages.find(([, from]) => from > w.at * 1.0001);
    glideTo(w, next && !w.over ? next[1] : w.stages[0][1]);
    if (w.at >= SIGHTS[w.key].took) w.over = true;
    changed();
    updateQuietly();
  },
};
