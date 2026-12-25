// Throwing a snowball from the visitor's city: the sling that it is pulled back with, what comes of the throw, the film of its flight, and what somebody has hit
// so far. The sums are in ../toss.js, the camera's way is in ../chase.js, and scene/toss.js draws it.
import { state, scene, changed, narrow, onChange, store, toast, $ } from './state.js';
import { time, goLive, setTime, showSpeeds } from './time.js';
import { choose, fly, openCard } from './navigate.js';
import { learn, known } from './know.js';
import { updateQuietly } from './share.js';
import { isWater, readShores } from './shore.js';
import { CIRCLE, aim, apart, bestAngle, flight, shareFor, speedFor } from '../toss.js';
import { apartBy, chase, sideFor, traceOf } from '../chase.js';
import { nearest } from '../place.js';
import { EARTH_R, compass } from '../astro.js';
import { RAD, DEG, clamp, cross, dot, len, mul, smooth, sub, unit } from '../math.js';
import { num } from '../words.js';
import { moment } from '../moment.js';

/** What can be hit without any aiming, in the order of the bar. */
export const GOALS = ['around', 'home', 'moon', 'sun', 'out'];
/** How hard one can throw with the sliders, in km a second. The sling has less in it. */
export const HARD = [0.2, 45];
const TILT = 48, // how far we look down on the ball while it is being aimed
  /** On its way we go around it by and by, until we see the way from the side. */
  SIDE = 26,
  SWING = 2.4, // seconds
  /** How near the ball or its grip one has to press to take hold of it, in pixels. */
  HOLD = 44,
  /** Pulled less than this, it is put down again. */
  LEAST = 0.06,
  /** A throw that comes so close to the way to the Moon hits it, in degrees and km a second. */
  HELP = 12,
  ENOUGH = 10.8;

// --- Where something comes down ----------------------------------------------------------------------------------------------------------------
/** The city next to a place, and how far away that is: { name, country, tz, far, water }. */
export function whereabouts({ lat, lon }) {
  const near = nearest(state.data.places, lat, lon),
    city = state.data.places.find(p => p[0] === near.name && p[2] === near.country && p[1] === near.region);
  return { ...near, far: apart({ lat, lon }, { lat: city[3], lon: city[4] }), water: isWater(lat, lon) };
}
/** For a name on the picture: "Almaty", or "214 km from Almaty". */
function shortly(spot) {
  const { name, far } = whereabouts(spot);
  return far < 12 ? name : `${num(far < 1000 ? far : +far.toPrecision(3))} km from ${name}`;
}

// --- The page ----------------------------------------------------------------------------------------------------------------------------------
/** What a page is about: "free", one of the goals, or a throw like "5523/312/44": meters a second, degrees from north, and degrees above the ground. */
function readThrow(what) {
  const [speed, az, el] = what.split('/').map(Number);
  return { speed: speed / 1000, az, el };
}
export const isThrow = what => what === 'free' || GOALS.includes(what) || (/^\d{1,5}\/\d{1,3}\/\d{1,2}(\.\d{1,2})?$/.test(what) && +what.split('/')[0] >= HARD[0] * 1000 && +what.split('/')[0] <= HARD[1] * 1000 && +what.split('/')[1] < 361 && +what.split('/')[2] <= 90);
/** The same the other way around, for an address. */
const pathOf = ({ speed, az, el }) => `${Math.round(speed * 1000)}/${Math.round(az) % 360}/${+el.toFixed(1)}`;

export function showToss(what) {
  const { place } = state,
    was = state.toss;
  if (!known.about) learn().then(() => known.about && state.toss && changed());
  const from = was?.from ?? { live: time.live, ms: time.ms, rate: time.rate };
  scene.toss.leave(time.ms);
  if (was && was.phase !== 'aim') rewind(from);
  const goal = GOALS.includes(what) ? what : null,
    own = !goal && what !== 'free',
    steep = goal || own ? null : (was?.steep ?? null),
    // The next one starts like the last one did, unless a button has thrown that, or it was only meant for another city.
    last = was && !was.goal && (was.mine || was.place === place) ? (was.raw ?? was.thrown) : null;
  state.toss = {
    what,
    goal,
    from,
    place,
    phase: 'aim',
    thrown: goal ? null : own ? readThrow(what) : last ? { speed: last.speed, az: last.az, el: steep } : { ...firstThrow(place), el: null },
    raw: null, // what the sling says, before it is helped onto the Moon
    steep, // the angle that somebody has set by hand
    mine: false, // whether the visitor has aimed it
    auto: !!goal || own, // it flies by itself after a moment
    rests: 0,
    zoom: 1,
    set: null,
    pull: null,
    moon: null,
    sure: was?.sure ?? false, // whether we know by now what is land and what is water
    told: 0,
    speeds: [],
  };
  if (goal && !aimAgain()) {
    toast('Nobody can do that from here today.');
    return choose({ toss: 'free' });
  }
  plan();
  fly({ mode: 'world', focus: scene.toss.focus, up: scene.toss.focus, lon: 0, lat: TILT, dist: farFor(state.toss), fov: 42, k: 1, aside: 1, roll: 0, turn: 0 }, was ? 2.6 : 3.8);
  showSpeeds();
  const t = state.toss;
  readShores().then(() => {
    if (state.toss !== t) return;
    t.sure = true;
    if (t.phase !== 'aim' || t.pull) return;
    if (!t.goal && !own && !last && !t.mine) t.thrown = { ...firstThrow(place), el: null }; // now that we know where land is
    plan();
    changed();
  });
}
/** Put the clock back to where it was before the throw. */
function rewind({ live, ms, rate }) {
  if (live) goLive();
  else setTime(ms, Math.min(rate, 1));
}
/** The visitor has moved. */
export const moveToss = () => showToss(state.toss.what);
/** `kind` is what comes next. */
export function leaveToss(kind) {
  if (!state.toss || kind === 'toss') return;
  scene.toss.leave(time.ms);
  scene.toss.moving = false;
  state.toss = null;
  scene.touch();
}

/** Something to begin with: a throw that comes down on land, somewhere in another country, and not too far to see. Otherwise somewhere in the sea. */
function firstThrow(place) {
  let best = null;
  for (const speed of [4.6, 5.2, 5.8])
    for (let az = 0; az < 360; az += 22.5) {
      const thrown = { place, ms: time.ms, speed, az },
        path = flight({ ...thrown, el: bestAngle(thrown) });
      if (!path.spot) continue;
      const { country, far, water } = whereabouts(path.spot),
        good = (country !== place.country) * 2 - 3 * (water ?? far > 150) - Math.abs(far - 120) / 400;
      if (!best || good > best.good) best = { good, speed, az };
    }
  return { speed: best?.speed ?? 5.2, az: best?.az ?? 300 };
}

// --- Aiming ------------------------------------------------------------------------------------------------------------------------------------
/** The throw as it is now, with the best angle if nobody has set one. */
export const aimed = ({ thrown: { speed, az, el } }) => ({ place: state.place, ms: time.ms, speed, az, el: el ?? bestAngle({ place: state.place, ms: time.ms, speed, az }) });
/** The ground turns, and the Moon moves on. So whatever is thrown at something in the sky has to be aimed again after some seconds. Returns false if that can't be hit today. */
function aimAgain() {
  const t = state.toss;
  if (!t.goal) {
    if (t.helped) t.thrown = withHelp(t, t.raw, 2e3);
    return true;
  }
  if (Math.abs(time.ms - t.aimed) < 2e3) return true;
  const thrown = aim(t.goal, t.place, time.ms);
  if (!thrown) return false;
  if (thrown.ms - time.ms > 6e4) setTime(thrown.ms, 1, null, 'toss'); // it only works later, so go there
  Object.assign(t, { thrown, aimed: thrown.ms });
  return true;
}
/** How to hit the Moon from here, or a throw without any speed if nobody can today. That takes a moment to work out, so it is kept for `good` ms. */
function toMoon(t, good = 6e4) {
  if (!t.moon || Math.abs(time.ms - t.moon.at) > good) t.moon = { speed: 0, ...aim('moon', t.place, time.ms), at: time.ms };
  return t.moon;
}
/** Work out where it would go, and show that. */
function plan() {
  const t = state.toss;
  aimAgain();
  t.path = flight(aimed(t));
  t.planned = time.ms;
  t.dirty = false;
  t.trace = traceOf(t.path);
  scene.toss.show = { place: state.place, path: t.path, trace: t.trace, film: null, flying: false, over: null, end: endOf(t.path), pull: null };
  scene.touch();
}
/** What to write where it comes down. */
const endOf = path => (path.spot ? shortly(path.spot) : path.kind === 'moon' ? 'Where the Moon will be' : '');
/** From how far away to look while it is being aimed, so that all of the way is in the picture. What goes farther than the Earth is wide may leave it. */
function farFor({ place, path, trace, zoom }) {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    { focus, lon, lat } = scene.camera.view,
    [a, b] = focus === scene.toss.focus ? [lon * RAD, lat * RAD] : [0, TILT * RAD],
    out = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)], // to the camera, counted south, east and up from the ball
    right = unit(cross([0, 0, 1], out)),
    over = cross(out, right),
    { east, north, up } = compass(place.lat, place.lon),
    { grounded, points } = trace,
    axes = grounded ? [mul(north, -1), east, up] : Object.values(scene.toss.axes(scene.toss.focus, path.ms)).slice(0, 3),
    from = points[0][grounded ? 'own' : 'e'],
    wide = (Math.tan(21 * RAD) * w * (1 - scene.cover.right)) / h;
  // On a phone, the ball is a little higher up, and the sentence takes some of the room below it.
  const above = 0.26 - 0.3 * scene.cover.bottom;
  let far = 0;
  for (const p of points) {
    const way = sub(p[grounded ? 'own' : 'e'], from);
    if (len(way) > 2 * EARTH_R) break;
    const [x, y, z] = [right, over, out].map(to => dot(axes.map(axis => dot(way, axis)), to));
    far = Math.max(far, z + Math.max(Math.abs(x) / (0.8 * wide), y / (y > 0 ? above : -0.16)));
  }
  return clamp(far, 2400, narrow() ? 6e4 : 3.6e4) * zoom;
}

// --- The sling ---------------------------------------------------------------------------------------------------------------------------------
/** As far as it can be pulled, in pixels. There has to be room for that on every side of the ball. */
function fullPull() {
  const { clientWidth: w, clientHeight: h } = $('#view'),
    { right, bottom } = scene.cover;
  return clamp(0.36 * Math.min(w * (1 - right), h * (1 - bottom) - (narrow() ? 230 : 210)), 60, 240);
}
/** How much of what lies ahead of us can still be seen on the picture, looking down at a slant. */
const slant = () => Math.max(0.35, Math.sin(scene.camera.view.lat * RAD));
/** Where the grip is for a throw: pixels from the ball, against the way that it goes. */
function gripOf({ speed, az }) {
  const way = (az + scene.camera.view.lon) * RAD,
    [x, y] = [Math.sin(way), -Math.cos(way) * slant()],
    long = (shareFor(speed) * fullPull()) / Math.hypot(x, y);
  return { x: -x * long, y: -y * long };
}
/** And the other way around: { share, az }. */
function throwOf(x, y) {
  return { share: Math.min(1, Math.hypot(x, y) / fullPull()), az: (((Math.atan2(-x, y / slant()) * DEG - scene.camera.view.lon) % 360) + 360) % 360 };
}
/** Somebody presses on the picture. Returns whether that takes hold of the sling. */
export function holdSling(x, y) {
  const t = state.toss;
  if (t?.phase !== 'aim' || t.auto || scene.camera.flying) return false;
  const ball = ballOnScreen(),
    grip = gripOf(t.thrown);
  if (!ball) return false;
  const [dx, dy] = [x - ball.x, y - ball.y],
    fromBall = Math.hypot(dx, dy),
    fromGrip = Math.hypot(dx - grip.x, dy - grip.y);
  if (Math.min(fromBall, fromGrip) > HOLD) return false;
  const on = fromGrip < fromBall ? grip : { x: 0, y: 0 };
  t.pull = { off: { x: dx - on.x, y: dy - on.y }, ...on, before: t.thrown };
  return true;
}
/** And moves the hand. Pulled too far, the sling stays where it ends. */
export function pullSling(x, y) {
  const t = state.toss,
    ball = t?.pull && ballOnScreen();
  if (!ball) return;
  const { off } = t.pull,
    most = fullPull();
  let [px, py] = [x - ball.x - off.x, y - ball.y - off.y];
  const far = Math.hypot(px, py),
    much = far > most ? most / far : 1;
  px *= much;
  py *= much;
  Object.assign(t.pull, { x: px, y: py });
  const { share, az } = throwOf(px, py);
  t.pull.share = share;
  if (share < LEAST) return;
  t.raw = { speed: speedFor(share), az, el: t.steep };
  t.thrown = withHelp(t, t.raw);
  t.dirty = true;
  scene.touch();
}
/** Let go. Whether that throws it depends on how far it was pulled, and `off` says that it was only put down. */
export function dropSling(off = false) {
  const t = state.toss;
  if (!t?.pull) return;
  const { share = 0, before } = t.pull;
  t.pull = null;
  if (off || share < LEAST) {
    Object.assign(t, { thrown: before, raw: null, helped: false });
    plan();
    return changed();
  }
  t.mine = true;
  launch(true);
}
const ballOnScreen = () => scene.last?.screen(scene.last.rel(scene.toss.ballAt(scene.last.ms)));
/** To hit the Moon, one would have to be right to half a degree and to 2 meters a second. So whoever comes close to that does hit it. */
function withHelp(t, raw, good) {
  const moon = raw.el === null && raw.speed > ENOUGH && toMoon(t, good);
  t.helped = !!moon && moon.ms - time.ms < 6e4 && Math.abs(apartBy(raw.az, moon.az)) < HELP;
  return t.helped ? { speed: moon.speed, az: moon.az, el: moon.el } : raw;
}

// --- The flight --------------------------------------------------------------------------------------------------------------------------------
/** Off it goes. `hand` says that the visitor has thrown it, and not one of the buttons. */
function launch(hand) {
  const t = state.toss;
  aimAgain();
  const path = flight(aimed(t)),
    { view } = scene.camera,
    { clientWidth: w, clientHeight: h } = $('#view'),
    film = chase(path, { from: view.dist, gap: path.kind === 'round' ? path.far : 0, aspect: (w * (1 - scene.cover.right)) / h });
  Object.assign(t, { path, film, auto: false, phase: 'fly', dirty: false, zoom: 1, set: view.dist, swung: 0, about: sideFor(view.lon, path.az), sink: SIDE - view.lat });
  scene.toss.show = { place: state.place, path, trace: traceOf(path, film), film, flying: true, over: null, end: endOf(path), pull: null };
  t.speeds = [
    ['film', 'As a film'],
    [1, 'Real time'],
  ];
  if (hand) {
    state.pick = { toss: (t.what = t.helped ? 'moon' : pathOf(path)) }; // so that the link leads to this one
    t.goal = null;
  }
  if (scene.calm) {
    setTime(endMs(path), 0, null, 'toss');
    scene.camera.circle(t.about, film.distAt(path.seconds), t.sink);
    finish();
  } else run(path.ms);
  if (narrow()) openCard(false); // on a phone, the card would cover it
  changed(true);
  updateQuietly();
}
const endMs = path => path.ms + path.seconds * 1000;
/** Let the film run from some moment on. */
function run(from) {
  const { path, film } = state.toss,
    pace = ms => film.paceAt((ms - path.ms) / 1000);
  setTime(from, pace(from), endMs(path), 'toss', pace);
}
function finish() {
  const t = state.toss;
  t.phase = 'done';
  scene.toss.show.over = moment() / 1000;
  if (t.mine) keepScore(t);
  changed();
}
/** The button next to the strip, and the space bar. */
export function pressToss() {
  const t = state.toss;
  if (!t) return;
  if (t.phase === 'aim') return ON_TOSS.throw();
  if (t.phase === 'done') return ON_TOSS.again();
  if (time.rate) setTime(time.ms, 0, time.until, 'toss');
  else run(time.ms);
  changed();
}
/** A hand on the strip: look at any moment of the flight. */
export function turnToss(at) {
  const t = state.toss;
  if (t.phase === 'aim') launch(false);
  const { path } = t,
    end = endMs(path),
    ms = clamp(at, path.ms, end);
  t.phase = 'fly';
  scene.toss.show.over = null;
  setTime(ms, 0, end, 'toss');
  if (ms > end - 1) finish();
  changed();
}

/** Once a frame. `held` says whether somebody has a finger on the picture. Returns whether there is something else to say. */
export function followToss(dt) {
  const t = state.toss;
  if (!t || state.pick?.toss === undefined) return false;
  const { camera, toss } = scene,
    { view } = camera;
  if (view.focus !== toss.focus) return false;
  toss.moving = t.phase === 'fly' && time.rate > 0;
  if (camera.flying) return false;
  // Whatever the visitor has zoomed in or out stays.
  if (t.set) t.zoom = clamp((t.zoom * view.dist) / t.set, 0.2, 6);
  if (t.phase === 'aim') {
    if (t.dirty || time.ms - t.planned > 15e3) {
      plan(); // the Earth turns on
      t.stale = true;
    }
    if (!t.goal && !t.pull) toMoon(t, 3e5); // the card says which way that is
    // Whoever pulls or turns sees in the card what comes of it. Several times a second is enough for that.
    if (t.stale && moment() - t.told > 130) {
      Object.assign(t, { stale: false, told: moment() });
      changed();
    }
    const far = farFor(t),
      near = view.dist * (far / view.dist) ** (scene.calm ? 1 : 1 - Math.exp(-dt * 5));
    if (Math.abs(near / view.dist - 1) > 1e-4) {
      camera.circle(0, near);
      scene.touch();
    }
    toss.show.pull = t.pull ? { x: t.pull.x, y: t.pull.y, live: true, full: (shareFor(CIRCLE) * fullPull()) } : { ...gripOf(t.thrown), live: false, full: 0 };
    if (t.auto && toss.on === 1 && (t.rests += dt) > 0.9) launch(t.what === 'free');
  } else {
    const s = (time.ms - t.path.ms) / 1000,
      far = t.film.distAt(s) * t.zoom,
      swung = Math.min(1, t.swung + dt / SWING),
      part = smooth(0, 1, swung) - smooth(0, 1, t.swung);
    t.swung = swung;
    camera.circle(part * t.about, far, part * t.sink);
    const low = Math.min(80, t.film.lowAt(s, far) + 2);
    if (camera.view.lat < low) camera.circle(0, far, low - camera.view.lat);
    if (t.phase === 'fly' && !time.until && !time.rate) finish();
  }
  t.set = camera.view.dist;
  return t.phase === 'fly' || !!t.pull;
}
onChange(() => {
  const t = state.toss;
  document.body.classList.toggle('tossing', !!t);
  if (!t) return;
  const button = $('.play');
  button.hidden = t.phase === 'aim';
  button.textContent = t.phase === 'done' ? 'Again' : time.rate ? 'Stop' : 'Play';
});

// --- What has been hit -------------------------------------------------------------------------------------------------------------------------
/** What there is to do by hand, from easy to hard, and whether a throw does it. */
export const FEATS = {
  space: ({ top }) => top >= 100,
  abroad: ({ spot, kind }) => kind === 'lands' && !!spot && (({ country, far, water }) => country !== state.place.country && far < 150 && !water)(whereabouts(spot)),
  antipode: ({ far, kind }) => kind === 'lands' && far > 18000,
  around: ({ kind, laps }) => kind === 'round' || (kind !== 'moon' && laps > 1),
  moon: ({ kind }) => kind === 'moon',
  away: ({ sun }) => !!sun,
  home: ({ kind, far, top }) => kind === 'lands' && far < 100 && top > 1000,
  sun: ({ kind }) => kind === 'sun',
  out: ({ kind }) => kind === 'out',
};
export const scored = () => store.get('tossed') ?? [];
/** Keeps what this throw has done for the first time, and says what that was. */
function keepScore(t) {
  const had = scored(),
    fresh = Object.keys(FEATS).filter(key => !had.includes(key) && FEATS[key](t.path)),
    names = known.about?.toss.FEATS_OF;
  if (!fresh.length) return;
  t.fresh = fresh;
  store.set('tossed', [...had, ...fresh]);
  if (names) toast(`Done for the first time: ${fresh.map(key => names[key][0][0].toLowerCase() + names[key][0].slice(1)).join(', ')}`);
}

/** What the buttons do, by the second part of their name. */
export const ON_TOSS = {
  open: (what = 'free', ...more) => choose({ toss: [what, ...more].join('/') }),
  throw() {
    const t = state.toss;
    if (t.phase !== 'aim') return choose({ toss: 'free' });
    if (scene.camera.flying) t.auto = true;
    else launch(true);
  },
  again() {
    const t = state.toss;
    if (!t.path || t.phase === 'aim') return;
    t.phase = 'fly';
    scene.toss.show.over = null;
    run(t.path.ms);
    changed();
  },
  speed(rate) {
    const t = state.toss;
    if (t.phase === 'aim') return;
    if (t.phase === 'done') ON_TOSS.again();
    if (rate === 'film') run(time.ms);
    else setTime(time.ms, 1, endMs(t.path), 'toss');
    changed();
  },
  /** One of the sliders: "speed", "az" or "el". Without an angle, it is the one that goes farthest. */
  turn(what, value) {
    const t = state.toss;
    if (t?.phase !== 'aim' || t.auto) return;
    if (what === 'el') t.steep = value;
    Object.assign(t, { thrown: { ...t.thrown, [what]: value }, raw: null, helped: false, mine: true, dirty: true });
    scene.touch();
  },
  best: () => ON_TOSS.turn('el', null),
};
/** From 0 to 1 on the slider for how hard, and back. */
export const dialOf = speed => Math.log(speed / HARD[0]) / Math.log(HARD[1] / HARD[0]);
export const hardAt = share => HARD[0] * (HARD[1] / HARD[0]) ** share;
