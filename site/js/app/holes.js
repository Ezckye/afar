// Black holes: going to one of them, around it and closer, and falling in.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, goLive, showSpeeds } from './time.js';
import { choose, fly, openCard, startOf } from './navigate.js';
import { known, learn } from './know.js';
import { SIZE, homeOf } from '../scene/holes.js';
import { FROM, LIGHT, PER_SUN, TAKES, edgeOf, fallTime, falling, filmAt, filmTo } from '../holes.js';
import { spotAt } from './spots.js';
import { DEG, clamp, fromSky, lerp, smooth } from '../math.js';
import { brief } from '../words.js';

/** How far away we stop at first, in radii of the horizon: with a disk around it, or without anything. */
const WITH = 24,
  WITHOUT = 15,
  /** How far above the disk we are then, in degrees, and how fast we go around, in degrees a second. */
  LOW = 7,
  HIGH = 58,
  ROUND = 1.1;
/** Whoever falls in lets go so many degrees above the disk. And after the film, the last picture stays for so many seconds. */
const ABOVE = 24,
  STAYS = 5;

const wide = (much = 1.6) => (narrow() ? much : 1);
/** A radius of its horizon, in km, and how long light takes for that, in seconds. */
export const radiusOf = hole => PER_SUN * hole.suns;
export const beatOf = hole => radiusOf(hole) / LIGHT;
/** How far from the middle we are, in radii of the horizon. */
export const farNow = () => (state.hole.view === 'fall' ? state.hole.r : scene.camera.view.dist / SIZE);
/** Whether we are so close that the sky is no more than a round window overhead. */
export const isClose = () => state.hole.view !== 'fall' && farNow() < 1.3;

// --- Going there -----------------------------------------------------------------------------------------------------------------

/** How close and how far the strip reaches, in radii. */
export const NEARBY = [1.06, 300];
/** Where to look at it from: from the side, from above, as the Earth does, or from right above the horizon. */
const SIDES = {
  side: hole => ({ up: `hole:${hole.key}`, lon: hole.mate ? hole.mate.at + 180 - (hole.mate.wide > 5 ? hole.mate.wide + 27 : 8) : 24, lat: LOW }),
  above: hole => ({ up: `hole:${hole.key}`, lon: 24, lat: HIGH }),
  home: hole => ({ up: 'earth', ...homeOf(hole) }),
  /** From as close as one could stay with the strongest engine, and a little closer. */
  close: hole => ({ ...SIDES.side(hole), dist: NEARBY[0] * SIZE }),
};
const poseOf = (hole, side) => ({
  mode: 'world',
  focus: `hole:${hole.key}`,
  dist: (hole.gas ? (hole.gas.radio ? 17 : WITH) : WITHOUT) * SIZE * wide(),
  fov: 42,
  k: 1,
  aside: 1,
  roll: 0,
  ...SIDES[side](hole),
});
/** Seen from the Earth, what is behind it is right. That is how to look at those that have nothing else to show, and at those that there is a picture of. */
const usual = hole => (hole.gas && !hole.gas.radio ? 'side' : 'home');

/** Open the list of them, one, or the way in: "all", "m87" or "m87/fall". Called by choose. */
export function showHoles(what) {
  const was = state.hole,
    [key, more] = what.split('/');
  if (!known.about) {
    state.hole = { what, waiting: true, speeds: [] };
    learn().then(() => state.hole?.waiting && state.hole.what === what && known.about && choose({ hole: what }));
    return showSpeeds();
  }
  const layer = scene.holes,
    { HOLES } = known.about.holes;
  if (!layer.all.size) for (const hole of HOLES) layer.all.set(hole.key, hole);
  const hole = layer.all.get(key === 'all' ? (was?.hole?.key ?? HOLES[0].key) : key);
  if (!hole) return choose({ hole: 'all' });
  const falls = more === 'fall',
    c = (state.hole = { what, key, hole, view: 'near', side: was?.hole === hole ? was.side : usual(hole), part: null, free: false, speeds: [] });
  Object.assign(layer, { faller: null, gas: true, line: false });
  if (was?.view === 'fall') cut(); // from inside to outside there is no way that the camera could take
  if (time.borrowed) goLive();
  if (falls) prepareFall(c);
  else {
    const near = was?.hole === hole && was.view !== 'fall';
    if (!near || was.key !== key) fly(poseOf(hole, c.side), was?.view === 'fall' ? 0 : near ? 2.6 : 5.5);
  }
  showSpeeds();
}
/** `kind` is what comes next. */
export function leaveHoles(kind) {
  const c = state.hole;
  if (!c || kind === 'hole') return;
  state.hole = null;
  Object.assign(scene.holes, { faller: null, gas: true, line: false });
  if (c.view === 'fall' && !c.waiting) {
    cut();
    fly(startOf('sky'), 0); // for those pages that leave the camera where it is
  }
}
/** The next picture comes up out of the dark. */
function cut() {
  scene.holes.dark = 0;
  if (!scene.calm) scene.exposure = 0;
}

/** Go to where one lets go, above the disk. */
function prepareFall(c) {
  const { hole } = c,
    here = scene.camera.view,
    lon = here.focus === `hole:${hole.key}` && here.up === here.focus ? here.lon : SIDES.side(hole).lon;
  Object.assign(c, { view: 'fall', side: 'side', r: FROM, t: 0, runs: false, ready: false, from: { lon, lat: ABOVE } });
  fly({ ...poseOf(hole, 'side'), ...c.from, dist: FROM * SIZE }, here.focus?.startsWith('hole:') && !here.focus.endsWith('/in') ? 3 : 5.5);
}
/** Let go. */
function begin(c) {
  const { hole, from } = c;
  Object.assign(c, { ready: true, runs: !scene.calm, free: false });
  scene.holes.release(hole, from.lon, from.lat, FROM);
  if (scene.calm) c.t = filmTo(3);
  look(c);
  scene.camera.go({ mode: 'world', focus: `hole:${hole.key}/in`, up: `hole:${hole.key}`, dist: SIZE, k: 1, aside: 1, roll: 0, ...ahead(c) }, { seconds: 0, ms: time.ms });
  changed();
}
/** Which way to look on the way down: at the hole at first, and later at the edge between the dark and what is left of the sky. */
function ahead({ from, r }) {
  const edge = edgeOf(falling(r, FROM)) * DEG,
    up = edge * lerp(0.86, 0, smooth(0.05, 3.5, r) ** 0.45);
  return { inside: true, lon: from.lon, lat: from.lat - up, fov: lerp(86, 42, smooth(0.6, 14, r) ** 0.8) };
}
const look = c => {
  c.r = filmAt(c.t);
  scene.holes.faller.r = c.r;
};

// --- The heartbeat ---------------------------------------------------------------------------------------------------------------

let told = 0; // the distance that the numbers on the card are for
/** Once a frame. Returns true when the sentence on the picture and the numbers on the card should be read again. */
export function followHoles(dt, fingers) {
  const c = state.hole;
  if (!c || c.waiting) return false;
  const { camera, holes: layer } = scene;
  if (fingers && !c.free) {
    c.free = true;
    if (c.view === 'fall') changed();
  }
  if (c.view !== 'fall') {
    if (!c.free && !camera.flying && !scene.calm && c.side !== 'home') camera.circle(dt * ROUND);
    const far = farNow();
    if (Math.abs(far / told - 1) < 0.002) return false;
    told = far;
    return true;
  }
  if (!c.ready) {
    if (camera.flying) return false;
    begin(c);
    return true;
  }
  if (!c.runs) return false;
  c.t += dt;
  look(c);
  if (!c.free) camera.go(ahead(c), { seconds: 0, ms: time.ms });
  layer.dark = smooth(TAKES + STAYS * 0.35, TAKES + STAYS * 0.8, c.t);
  if (c.t > TAKES + STAYS) {
    Object.assign(c, { runs: false, over: true });
    changed();
  }
  told = 0;
  return true;
}
/** The button next to the strip, and the space bar. */
export function pressHoles() {
  const c = state.hole;
  if (!c || c.waiting) return;
  if (c.view !== 'fall') return ON_HOLES.fall();
  if (!c.ready) return;
  if (c.over) return again(c);
  c.runs = !c.runs;
  changed();
}
function again(c) {
  Object.assign(c, { t: 0, over: false, free: false, runs: true });
  cut();
  look(c);
  scene.camera.go(ahead(c), { seconds: 0, ms: time.ms });
  changed();
}
/** A hand on the strip: the way in, or how far away we are. */
export function turnHoles(at) {
  const c = state.hole;
  if (c.waiting) return;
  if (c.view !== 'fall') {
    c.free = true;
    if (scene.camera.view.focus === `hole:${c.hole.key}`) scene.camera.circle(0, clamp(Math.exp(-at), ...NEARBY) * SIZE);
    return;
  }
  if (!c.ready) return;
  Object.assign(c, { t: clamp(at / 1000, 0, TAKES), runs: false, over: false });
  scene.holes.dark = 0;
  look(c);
  if (!c.free) scene.camera.go(ahead(c), { seconds: 0, ms: time.ms });
  changed();
}
/** What the clock says: how far away we are, or how long it will be until the horizon, and then until the middle. */
export function holeClock() {
  const c = state.hole;
  if (!c || c.waiting) return null;
  const r = farNow();
  if (c.view !== 'fall') return { at: -Math.log(clamp(r, ...NEARBY)), text: `${roughly(r)} radii away` };
  return { at: Math.min(c.t, TAKES) * 1000, text: r > 1 ? `${brief(untilHorizon(c.hole, r))} to the horizon` : `${brief(untilMiddle(c.hole, r))} to the middle` };
}
export const roughly = r => (r < 9.95 ? r.toFixed(r < 1.995 ? 2 : 1) : String(Math.round(r)));
/** On the watch of somebody who fell from where the film begins. */
export const untilHorizon = (hole, r) => beatOf(hole) * (fallTime(FROM, 1) - fallTime(FROM, r));
export const untilMiddle = (hole, r) => beatOf(hole) * (fallTime(FROM) - fallTime(FROM, r));
onChange(() => {
  const c = state.hole;
  if (!c) return;
  const button = $('.play');
  button.hidden = !!c.waiting || (c.view === 'fall' && !c.ready);
  button.textContent = c.view !== 'fall' ? 'Fall in' : c.over ? 'Again' : c.runs ? 'Stop' : 'Play';
});

// --- What the visitor does ---------------------------------------------------------------------------------------------------------

/** For what there is to see: on a phone, the card would cover it. */
const seeing =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
export const ON_HOLES = {
  open: what => choose({ hole: what }),
  /** Fall into the one that is open. From the page about all of them, into the one in the middle of our Galaxy, because there is time to look around. */
  fall: seeing(() => choose({ hole: `${state.hole.key === 'all' ? 'sagittarius-a' : state.hole.key}/fall` })),
  side: seeing(side => {
    const c = state.hole;
    Object.assign(c, { side, free: false });
    fly(poseOf(c.hole, side), 2.8);
    changed();
  }),
  gas() {
    scene.holes.gas = !scene.holes.gas;
    changed();
  },
  orbit() {
    scene.holes.line = !scene.holes.line;
    changed();
  },
  /** A moment of the fall, by its place in the list. */
  to(i) {
    const c = state.hole,
      [r] = known.about.holes.FALL[i];
    if (!c.ready) return;
    Object.assign(c, { t: Math.max(0, filmTo(r)), free: false, over: false, runs: !scene.calm });
    cut();
    look(c);
    scene.camera.go(ahead(c), { seconds: 0, ms: time.ms });
    if (narrow()) openCard(false);
    changed();
  },
  /** Let the film hold the camera again. */
  follow() {
    const c = state.hole;
    c.free = false;
    if (c.view === 'fall') fly(ahead(c), 1);
    changed();
  },
  play: () => pressHoles(),
  part: id => openHolePart(id),
  /** The place in our sky where it is, in real photos of it. */
  sky() {
    const { ra, dec, name } = state.hole.hole;
    choose({ spot: spotAt(ra, dec, name) ?? { ra, dec, dir: fromSky(ra, dec), name, fov: 0.6 } });
  },
};
/** The name of something on the picture was pressed. */
export function openHolePart(id) {
  const c = state.hole;
  if (!c || c.view === 'fall') return;
  c.part = id;
  changed(true);
  openCard();
}
/** Back from there to the page that it is on. Says whether there was anything to close. */
export function closeHolePart() {
  const c = state.hole;
  if (!c?.part) return false;
  c.part = null;
  changed(true);
  return true;
}
