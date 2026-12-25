// The page about an aurora over the visitor's city: when it is dark there, where to look, a whole night of it as a film, the nights on which people really saw one, and the same
// light from space. The sums are in ../lights.js and ../magnet.js, and scene/lights.js draws it.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, goLive, setTime, setZone, HOUR, MIN } from './time.js';
import { choose, fly } from './navigate.js';
import { whereabouts } from './toss.js';
import { readShores } from './shore.js';
import { STORMS, YEARS, courseOf, lightOver, lightsWhat, nightFrom, readLights, upTo } from '../lights.js';
import { follow } from '../magnet.js';
import { local } from '../feeds.js';
import { UPS, anglesOf } from '../camera.js';
import { sunHeight } from '../place.js';
import { EARTH_R, bodyTurn, earth, ground } from '../astro.js';
import { apply, clamp, lerp, smooth, unit } from '../math.js';

const fields = new Map();
/** How the field of today lies over a place: see magnet.js. */
function fieldOver(place) {
  const id = `${place.lat} ${place.lon}`;
  if (!fields.has(id)) fields.set(id, follow(place));
  return fields.get(id);
}
/** What there would be to see over a place in one of the storms, or in one that is just strong enough. */
export const lightFor = (place, key) => lightOver(fieldOver(place).lat, key);
/** Where the line over the city comes down again, with the next town to it: { lat, lon, name, country, far, water }. Null if it goes out too far. */
export function twinOf({ field }) {
  const { twin } = field;
  return twin && (field.near ??= { ...whereabouts(twin), lat: twin.lat, lon: twin.lon });
}
let lines = null;
/** From space, one needs to know how all of the lines run. */
const readLines = w =>
  (lines ??= local.shells().then(rows => scene.lights.setLines(rows)))
    .catch(e => {
      console.warn('afar: field lines:', e.message); // it does without the light there
      lines = null;
    })
    .then(() => {
      w.ready = true;
      scene.touch();
    });

// --- How to stand -------------------------------------------------------------------------------------------------------------------------
const turned = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
/** Toward the pole, from the hills to as high up as the light goes. A single arc that stands overhead is looked at by itself. */
function standFor({ field, light, there }) {
  const small = narrow(),
    back = light.back !== field.lat < 0, // to the south: from inside the ring in the north, or from outside of it in the south
    fov = clamp(clamp(upTo(light), 10, 75) * 1.15 + 22, 50, small ? 100 : 94);
  return { mode: 'ground', place: there, az: (field.turned + (back ? 180 : 0) + 360) % 360, alt: light.wide < 4 ? 82 : (small ? 0.21 : 0.28) * fov, fov };
}
/**
 * From space: beside the line over the city, on the side where the night is, so that one sees how high it rises and both of its ends. In the film we stand over the middle of the
 * night, and the city goes by below.
 */
function outsideFor({ field, film }, ms) {
  const { place, twin, top } = field,
    lonOf = dir => anglesOf(UPS.earth, unit(dir)).lon,
    turn = bodyTurn('earth', ms),
    [city, end] = [place, twin ?? place].map(p => lonOf(apply(turn, ground(p.lat, p.lon)))),
    night = lonOf(earth(film ? (film.from + film.to) / 2 : ms)),
    middle = city + turned(end, city) / 2,
    small = narrow(),
    out = twin ? top / EARTH_R : 0, // how far the line goes out, next to the size of the Earth
    side = Math.sign(turned(night, middle)) || 1; // on which side of it we are: the line then stands on the other side of the picture
  return {
    mode: 'world',
    focus: 'earth',
    up: 'earth',
    lon: film ? night : middle + side * (small ? lerp(52, 24, smooth(0.5, 4, out)) : 52),
    lat: twin ? clamp((place.lat + twin.lat) / 2, -10, 10) + 8 : clamp(place.lat, -50, 50),
    dist: EARTH_R * Math.max(1 + Math.min(out, 1.7), 1.15) * (small ? 6.4 : 4.3),
    fov: 42,
    k: 1,
    aside: film || small ? 1 : 1 - side * (0.2 + 0.15 * Math.min(out, 5.7)), // so that both the Earth and the line fit in
    roll: 0,
  };
}
const look = (w, seconds) => fly(w.view === 'space' ? outsideFor(w, time.ms) : standFor(w), seconds);

// --- What is shown ------------------------------------------------------------------------------------------------------------------------
/** Below this, one sees no more of the day. */
const DARK = -9;
export function showLights(what) {
  const { key, view, camera, film } = readLights(what) ?? readLights(),
    was = state.lights,
    there = view === 'there' ? STORMS[key].there : null,
    place = there ?? state.place,
    field = there ? { place, ...there.field, twin: null, path: [] } : fieldOver(place),
    light = lightOver(field.lat, key, there),
    w = (state.lights = { what, key, view, camera, there, place, field, light, night: null, film: null, base: time.ms, ready: view !== 'space' });
  if (view === 'space') readLines(w);
  if (!there)
    readShores().then(() => {
      if (state.lights !== w) return;
      field.near = null; // from now on it is known whether the other end lies in the sea
      name(w);
      changed();
    });
  scene.lights.show = { field, light, camera, come: 1, bright: 1, twin: null, marks: view === 'sky' && light.el < 75 ? marksFor(w) : [] };
  name(w);
  setZone(place.tz);
  const same = was?.place === place; // only another storm, or another way to look at it
  if (same) Object.assign(w, { night: was.night, base: was.base, film: was.film });
  if (was?.stays) return scene.touch(); // back from something up there: all is as it was
  if (!same) w.night = nightFrom(place, there?.ms ?? Date.now());
  if (!w.film && (!same || sunHeight(place, time.ms) > DARK)) {
    const best = there?.ms ?? w.night?.best ?? Date.now();
    if (Math.abs(best - Date.now()) < MIN) goLive();
    else setTime(best, 1, null, 'lights');
    w.base = best;
  }
  if (film && w.night && !w.film && !scene.calm) begin(w);
  if (!same || was.view !== view || was.light.back !== light.back || Math.abs(was.light.el - light.el) > 25) look(w, was ? 1.8 : 3);
  scene.touch();
}
/** Write at the other end of the line what is there. */
function name(w) {
  const near = twinOf(w);
  scene.lights.show.twin = near && `The other end,\n${near.far < 40 ? 'near' : 'off'} ${near.name}`;
}
/** How high the light of each storm would have stood, for the marks in the sky. */
const marksFor = ({ field }) => YEARS.map(key => ({ key, el: lightOver(field.lat, key).el })).filter(m => m.el > 4 && m.el < 88).sort((a, b) => b.el - a.el); // prettier-ignore

export function leaveLights(kind) {
  const w = state.lights;
  if (!w || kind === 'lights') return;
  if ((kind === 'spot' || kind === 'sat') && state.view === 'ground') {
    if (w.film) end(w); // to read about something up there
    return;
  }
  state.lights = scene.lights.show = null;
  setZone(state.place.tz);
  if (w.there && scene.camera.view.mode === 'ground') scene.camera.go({ place: null }, { seconds: 0, ms: time.ms });
  scene.touch();
}
/** From a star or a planet that was up there with it. */
export function backToLights() {
  state.lights.stays = true;
  choose({ lights: state.lights.what });
}
/** The visitor has moved to another city. */
export function moveLights() {
  const { key, view, camera } = state.lights;
  choose({ lights: lightsWhat({ key, view: view === 'there' ? 'sky' : view, camera }) });
}

// --- The film -----------------------------------------------------------------------------------------------------------------------------
/** How many seconds a night takes. */
const LASTS = 40;
function begin(w) {
  w.film = { runs: true, over: false, before: time.ms, from: w.night.start, to: w.night.end };
  run(w, w.night.start);
}
/** Let it run from a moment on, as soon as the camera is there. */
function run(w, from) {
  const { film } = w,
    speed = (film.to - film.from) / (LASTS * 1000);
  w.film = { ...film, runs: true, over: false };
  setTime(from, 1, film.to, 'lights', () => (scene.camera.flying ? 1 : speed));
}
function end(w) {
  const { before } = w.film;
  w.film = null;
  setTime(before, 1, null, 'lights');
  w.base = before;
}
/** Whether the light is on its way back to the pole. */
export const goesBack = ({ film }, ms) => !!film && courseOf((ms + 1e4 - film.from) / (film.to - film.from)).come < courseOf((ms - film.from) / (film.to - film.from)).come;
/** How far the light has come at a moment, and how bright it is. Without the film it is always at its best. */
export const stageOf = ({ film }, ms) => (film ? courseOf(clamp((ms - film.from) / (film.to - film.from))) : { come: 1, bright: 1 });
let told = '';
/** Once a frame. Gives whether the sentence on the picture has something new to say. */
export function followLights() {
  const w = state.lights;
  if (!w) return false;
  const { film } = w;
  if (film && time.borrowed !== 'lights') {
    w.film = null; // somebody has taken the clock
    w.base = time.ms;
    changed();
  } else if (film?.runs && !time.rate && !time.until) {
    w.film = { ...film, runs: false, over: true };
    changed();
  }
  Object.assign(scene.lights.show, stageOf(w, time.ms));
  const { seen } = scene.lights,
    says = [w.what, w.film?.runs, w.film && seen && Math.round(seen.el), w.film && seen && seen.lux.toPrecision(1), Math.round(sunHeight(w.place, time.ms))].join();
  return says !== told && ((told = says), true);
}
/** Take the film to another moment, by hand. */
export function turnLights(ms) {
  const w = state.lights;
  if (w.film.runs) return run(w, ms);
  w.film = { ...w.film, over: false };
  setTime(ms, 0, null, 'lights');
  changed();
}
/** Play on, or stop. */
export function pressLights() {
  const w = state.lights;
  if (w.film.runs) {
    w.film = { ...w.film, runs: false };
    setTime(time.ms, 0, null, 'lights');
  } else run(w, w.film.over || time.ms >= w.film.to ? w.film.from : time.ms);
  changed();
}
onChange(() => {
  const w = state.lights;
  if (!w || state.pick?.lights === undefined) return;
  const button = $('.play');
  button.hidden = !w.film;
  if (w.film) button.textContent = w.film.runs ? 'Stop' : w.film.over ? 'Again' : 'Play';
});

// --- What the buttons do ------------------------------------------------------------------------------------------------------------------
export const ON_LIGHTS = {
  now() {
    const w = state.lights;
    w.film = null;
    goLive();
    w.base = time.ms;
    changed();
  },
  /** Start the night at dusk, or stop it and go back to where it was. */
  film() {
    const w = state.lights;
    if (w.film) end(w);
    else if (w.night) begin(w);
    if (w.view === 'space') look(w, 1.8);
    changed();
  },
  /** For whoever wants less motion: an hour later, without anything on the way there. */
  later() {
    const w = state.lights;
    setTime(time.ms + HOUR, 1, null, 'lights');
    w.base = time.ms;
    scene.touch();
    changed();
  },
  /** What a camera sees, or what an eye does. */
  camera() {
    const { key, view, camera } = state.lights;
    choose({ lights: lightsWhat({ key, view, camera: !camera }) });
  },
};
