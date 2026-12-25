// The visitor's own city under the night sky of another place: the way there, what an eye can see on it, and the same sky by day. When to look and where to is in
// ../vantage.js. The sums are in ../elsewhere.js, a worker does them, and scene/elsewhere.js draws what comes out.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, setTime, goLive, showSpeeds, MIN } from './time.js';
import { choose, fly } from './navigate.js';
import { learn, known } from './know.js';
import { deepen } from './among.js';
import { nearHere } from './galaxies.js';
import { KEYS, STOPS, countFrom, deskFor, eyeAt, farAt, inbound, keepFew, shareAt, tallyOf } from '../elsewhere.js';
import { dayFor, momentFor, moonlightAt } from '../vantage.js';
import { standsAt as sunAt } from '../suns.js';
import { starColor } from '../stars.js';
import { standing } from '../camera.js';
import { clamp, lerp, smooth } from '../math.js';
import { num, plural } from '../words.js';
import { moment } from '../moment.js';

/** All places, as they stand in the bar: home comes first. */
export const PLACES = ['home', ...KEYS];
/** The other ways to look at some of them: "cluster/day" and "outside/eyes" are addresses. */
const WAYS = { cluster: 'day', center: 'day', outside: 'eyes', void: 'camera' };
export const isElsewhere = (key, way, more) => PLACES.includes(key) && (!way || WAYS[key] === way) && !more;
const FIRST = 'cluster',
  /** Seconds: how long the sky at home stays before we go, how long one sky takes to give way to another, how long each way takes, and how long a camera takes to open. */
  STAYS = 2.6,
  FADES = 1.5,
  LASTS = { cluster: 12, center: 10, outside: 15, void: 18 },
  OPENS = 1.6;
/** What a page is about: the place, whether we see it by day, and whether through a camera. */
function read(what) {
  const [key, way] = what.split('/');
  return { key, day: way === 'day', camera: key === 'outside' ? way !== 'eyes' : way === 'camera' };
}

/**
 * How to hold the camera, so that what we go to stands over the middle of the picture, with some land below it. From outside, our Galaxy fills the sky, so that takes
 * the widest lens.
 */
function standFor({ key, moment, day }) {
  const { az, alt } = day || moment,
    out = key === 'outside' || key === 'void',
    fov = narrow() ? (out ? 100 : 92) : out ? 97 : 84;
  return { mode: 'ground', place: null, az, alt: (out ? 36 : 31) + Math.max(0, alt - 48), fov };
}

// --- The stars ----------------------------------------------------------------------------------------------------------------------------
let worker = null,
  desk = null, // for browsers without such workers
  asked = 0;
const waiting = new Map(),
  fields = new Map(); // the last few, so that going back and forth takes no time
const onPage = async job => (desk ??= deskFor(starColor))(job);
function hire() {
  try {
    worker = new Worker(new URL('../elsewhere.worker.js', import.meta.url), { type: 'module' });
  } catch {
    return (worker = false);
  }
  worker.onmessage = ({ data: { id, failed, answer } }) => {
    const { done, fail } = waiting.get(id) ?? {};
    waiting.delete(id);
    if (failed) fail?.(new Error(failed));
    else done?.(answer);
  };
  worker.onerror = e => {
    console.warn('afar: elsewhere:', e.message);
    worker = false;
    fields.clear(); // it has taken what it knew with it
    for (const { job, done, fail } of waiting.values()) onPage(job).then(done, fail);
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
    : onPage(job);
/** The stars of a place, for the way that we take there. Both ways out go through the same ones. */
function starsFor(key, { dir }, up) {
  const kind = key === 'void' ? 'outside' : key,
    name = [kind, ...dir.map(v => v.toFixed(4))].join();
  if (!fields.has(name)) {
    const field = ask({ make: { name, key: kind, dir, up, most: narrow() ? 130000 : 250000 } }).then(f => ({ ...f, name }));
    keepFew(fields, name, field);
    field.catch(() => fields.delete(name));
  }
  return fields.get(name);
}
let own = null; // the real stars, ready to be counted
function realOnes() {
  const { stars } = scene.sky;
  if (!stars) return null;
  if (own?.of === stars && own.many === stars.length) return own.tally;
  const data = new Float32Array(stars.length * 11);
  stars.forEach((s, i) => data.set([...s.dir, 0, 0, 0, s.mag, s.ly || 1500], i * 11)); // where nobody knows how far one is, that is a good guess
  own = { of: stars, many: stars.length, tally: tallyOf({ data, n: stars.length }) };
  return own.tally;
}

/** Between the sky at home and that of another place, do we still see ours? */
const atHome = show => !show || (inbound(show.key) && show.home > 0.5);
let question = 0;
/** What an eye could count over this city right now, from where we are. The answer takes a moment. */
async function count(w) {
  const { show } = scene.elsewhere,
    { up } = standing(w.place, time.ms),
    moonlit = moonlightAt(w.place, time.ms),
    sun = sunAt(w.place, time.ms).el,
    home = atHome(show),
    n = ++question,
    from = home ? {} : eyeAt(show.key, show.dir, show.far),
    real = (home || !inbound(show.key)) && realOnes(),
    parts = [real && countFrom(real, { ...from, up, moonlit, sun })];
  if (!home && w.field) parts.push((await ask({ count: { name: w.field.name, ...from, up, moonlit, sun } }).catch(() => ({}))).found);
  if (n !== question || state.elsewhere !== w) return; // there is a newer one
  const all = parts.filter(Boolean),
    sum = k => all.reduce((s, c) => s + c[k], 0);
  if (!all.length) return;
  w.counted = {
    ...Object.fromEntries(['seen', 'sirius', 'day', 'moon', 'moons'].map(k => [k, sum(k)])),
    near: Math.min(...all.map(c => c.near)),
    limit: Math.min(...all.map(c => c.limit)),
    far: home ? 0 : show.far,
    home,
    sun,
    at: time.ms,
  };
  if (w.phase === 'there' || home) changed();
}
/** For the ribbon: how many stars there are to see along the way, next to where there are most, from 0 to 1. */
export function starsAlong() {
  const w = state.elsewhere,
    real = w?.field && !inbound(w.key) && realOnes();
  if (!w?.field) return null;
  if (!w.curve || w.curve.real !== !!real) {
    const { up } = standing(w.place, w.moment.at),
      list = w.field.along.map((_, i) => {
        const from = eyeAt(w.key, w.moment.dir, farAt(w.key, i / STOPS)),
          made = w.key === 'void' ? w.field.along[Math.round(shareAt('outside', farAt('void', i / STOPS)) * STOPS)] * (farAt('void', i / STOPS) < 1e5) : w.field.along[i];
        return made + (real ? countFrom(real, { ...from, up }).seen : 0);
      });
    w.curve = { real: !!real, list, most: Math.max(...list, 1) };
  }
  const { list, most } = w.curve;
  return share => {
    const i = Math.min(Math.floor(clamp(share) * STOPS), STOPS - 1);
    return lerp(list[i], list[i + 1], clamp(share) * STOPS - i) / most;
  };
}

// --- What is shown ------------------------------------------------------------------------------------------------------------------------
/** Go there. Whoever goes from one place to the next stays in the same night. */
export function showElsewhere(what) {
  const { key, day, camera } = read(isElsewhere(...what.split('/')) ? what : FIRST),
    { place } = state,
    layer = scene.elsewhere,
    { show } = layer,
    was = state.elsewhere,
    stays = was?.place === place && scene.camera.view.mode === 'ground',
    moment = stays ? was.moment : momentFor(place, Date.now());
  learn().then(() => state.elsewhere && deepen()); // how far the real stars are
  if (stays && was.key === key && show && !show.leaves) {
    // Only how we look at it is new
    const w = (state.elsewhere = { ...was, what, day: null, film: null, camera });
    if (day && moment.sunny) byDay(w);
    else if (was.day) byNight(w);
    showSpeeds();
    return;
  }
  const w = (state.elsewhere = {
    what,
    key,
    day: null, // how we stand by day, if we do
    camera,
    place,
    moment,
    base: moment.at,
    film: null, // from when to when the clock runs fast
    field: null, // the stars there, once they are made
    phase: 'home', // then 'fade', while one sky gives way to the other, 'way' and 'there'
    left: stays ? 0.5 : STAYS,
    waited: 0,
    runs: !scene.calm,
    s: 0, // how much of the film to there is over, from 0 to 1
    leg: { key, from: 0, to: 1 }, // and what it shows: shares of the way to a place
    open: camera ? 1 : 0, // the camera
    byDay: day && moment.sunny, // begin with that
    counted: stays ? was.counted : null,
    aim: 0, // how much light the stars give, where this goes to
    speeds: key === 'home' || (day && moment.sunny) ? undefined : [],
  });
  if (!stays || was.day) byNight(w, stays ? 1.6 : 3);
  else fly(standFor(w), 1.6);
  const { up } = standing(place, moment.at);
  if (key !== 'home') {
    starsFor(key, moment, up).then(
      field => {
        if (state.elsewhere !== w) return;
        w.field = field;
        changed();
      },
      e => console.warn('afar: elsewhere:', e.message),
    );
    if (!inbound(key)) layer.load();
    if (key === 'void') nearHere().then(() => scene.galaxies.near && layer.keepGalaxies(scene.galaxies.near));
  }
  if (show && !show.leaves) {
    if (key !== 'home' && !inbound(key) && !inbound(show.key)) {
      // Between the two ways out there is nothing to cross: one goes on where the other one is.
      const long = key === 'void' ? key : show.key;
      Object.assign(w, { phase: 'way', leg: { key: long, from: shareAt(long, show.far), to: shareAt(long, farAt(key, 1)) }, open: was.open });
      show.key = long;
    } else show.leaves = true;
  }
  showSpeeds();
  count(w);
}
/** Back to our own sky, and to today. A planet in the same sky can be opened while the other stars stay there. */
export function leaveElsewhere(kind) {
  if (!state.elsewhere || kind === 'elsewhere') return;
  if (kind === 'spot' && state.view === 'ground') return;
  state.elsewhere = scene.elsewhere.show = null;
  scene.elsewhere.keep(null);
  scene.touch();
}
/** To the night in which it all begins. */
function byNight(w, seconds = 1.6) {
  Object.assign(w, { day: null, film: null, base: w.moment.at });
  if (w.key !== 'home') w.speeds = [];
  if (w.moment.at > Date.now() + MIN) setTime(w.moment.at, 1, null, 'elsewhere');
  else goLive();
  fly(standFor(w), seconds);
}
/** Out of the night into the day. */
function byDay(w) {
  const { show } = scene.elsewhere,
    { from, to, ...stand } = dayFor(w.place, w.moment);
  Object.assign(show, { far: farAt(w.key, 1), home: 0 });
  Object.assign(w, { s: 1, leg: { key: w.key, from: 0, to: 1 }, phase: 'there', day: stand, base: to, speeds: undefined });
  fly(standFor(w), 2);
  if (scene.calm) return setTime(to, 1, null, 'elsewhere');
  w.film = { from, to };
  setTime(from, (to - from) / 12e3, to, 'elsewhere');
}

/** Slow at both ends, and at which time of a film we are so far. */
const eased = t => clamp(t) ** 2 * (3 - 2 * clamp(t)),
  when = share => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(share)) / 3);
const reached = ({ leg, s }) => farAt(leg.key, lerp(leg.from, leg.to, eased(s)));
/** How far open the shutter is. Close to home, there are stars enough for bare eyes, and in the middle of nowhere it is dark also for those who don't close it. */
function shutterAt({ key, open }, far) {
  const f = Math.log(Math.max(far, 1)),
    out = smooth(Math.log(200), Math.log(4000), f);
  return key === 'void' ? out * lerp(1 - smooth(Math.log(4e6), Math.log(3e7), f), 1, open) : out * open;
}
/** Is there enough to go with? Whoever has waited for too long goes without the pictures. */
const ready = w => !!w.field && (inbound(w.key) || w.waited > 9 || (!!known.moves && scene.elsewhere.ready));
/** The sky that was there gives way to our own. */
function giveWay(dt) {
  const layer = scene.elsewhere,
    { show } = layer,
    step = scene.calm ? 1 : dt;
  if (inbound(show.key)) show.home = Math.min(1, show.home + step / FADES);
  else {
    show.shutter = Math.max(0, show.shutter - step);
    show.far = farAt(show.key, Math.max(0, shareAt(show.key, show.far) - step / 1.6));
  }
  if (show.home >= 1 || show.far <= farAt(show.key, 0) * (inbound(show.key) ? 0 : 1)) layer.show = null;
  scene.touch();
}
function begin(w) {
  const near = inbound(w.key),
    atOnce = w.byDay || !w.runs;
  scene.elsewhere.keep(w.field);
  scene.elsewhere.show = { key: w.key, dir: w.moment.dir, far: farAt(w.key, 0), home: near ? 1 : 0, shutter: 0, moons: 0 };
  w.phase = near ? 'fade' : 'way';
  if (!atOnce) return changed();
  w.s = 1;
  if (w.byDay) byDay(w);
  arrive(w);
}
function arrive(w) {
  const { show } = scene.elsewhere;
  Object.assign(show, { key: w.key, far: farAt(w.key, 1), home: 0 });
  Object.assign(w, { phase: 'there', s: 1, leg: { key: w.key, from: 0, to: 1 }, aim: thereNow(w) });
  count(w);
  changed();
}
const thereNow = w => (w.counted?.home === false ? w.counted.moons : 0);
let told = '',
  looked = 0;
/** Once a frame: go on along the way. Gives whether the sentence on the picture has something new to say. */
export function followElsewhere(dt) {
  const w = state.elsewhere,
    layer = scene.elsewhere;
  if (!w) return false;
  if (layer.show?.leaves) giveWay(dt);
  else if (w.key !== 'home' && w.phase === 'home' && !scene.camera.flying) {
    w.waited += dt;
    if ((w.left -= dt) < 0 && ready(w)) begin(w);
  }
  const { show } = layer;
  if (show && !show.leaves) {
    if (w.phase === 'fade' && w.runs) {
      show.home = Math.max(0, show.home - dt / FADES);
      if (!show.home) w.phase = 'way';
      scene.touch();
    } else if (w.phase === 'way' && w.runs) {
      w.s = Math.min(1, w.s + dt / Math.max(3, LASTS[w.key] * Math.abs(w.leg.to - w.leg.from)));
      show.far = reached(w);
      scene.touch();
      if (w.s >= 1) arrive(w);
    }
    const open = w.camera ? 1 : 0;
    if (w.open !== open) w.open = scene.calm ? open : clamp(w.open + clamp(open - w.open, -dt / OPENS, dt / OPENS));
    const shutter = shutterAt(w, show.far);
    if (Math.abs(shutter - show.shutter) > 1e-4) {
      show.shutter = scene.calm ? shutter : show.shutter + clamp(shutter - show.shutter, -dt * 1.5, dt * 1.5);
      scene.touch();
    }
    // The light of the stars grows as evenly as we move, although it is only counted now and then
    if (inbound(show.key) && w.counted) {
      const moons = thereNow(w);
      if (Math.abs(moons - show.moons) > 1e-4 * (1 + moons)) {
        show.moons = scene.calm || !show.moons ? moons : lerp(show.moons, moons, Math.min(1, dt * 5));
        scene.touch();
      }
    }
  }
  if (w.film && !time.rate && !time.until && time.borrowed === 'elsewhere') {
    w.film = null; // it is day, and the clock goes on at its own pace
    setTime(time.ms, 1, null, 'elsewhere');
    changed();
  }
  const c = w.counted,
    now = moment(),
    new_ = !c || Math.abs(c.at - time.ms) > 5 * MIN || c.home !== atHome(layer.show) || (!c.home && Math.abs(c.far / layer.show.far - 1) > 1e-3);
  if (new_ && now - looked > (w.phase === 'there' ? 130 : 280)) {
    looked = now;
    count(w);
  }
  const says = [w.phase, w.key, w.camera, !!w.day, !!w.film, c?.seen, c?.day, layer.show && Math.round(Math.log(layer.show.far + 1) * 40)].join();
  return says !== told && ((told = says), true);
}

// --- The ribbon -----------------------------------------------------------------------------------------------------------------------------
/** "40 light-days", "4.2 light-years", "1,770 light-years", "27 million light-years" */
export function lightYears(n) {
  if (n < 0.6) return plural(Math.max(1, Math.round(n * 365.25)), 'light-day');
  const all = n < 9.95 ? +n.toFixed(1) : n < 1e6 ? num(+n.toPrecision(n < 100 ? 2 : 3)) : `${+(n / 1e6).toPrecision(2)} million`;
  return `${all} light-year${all === 1 ? '' : 's'}`;
}
/** How far from there we are, or from home. */
export const wayTo = (key, far) => (inbound(key) ? (far < 0.02 ? 'In the middle' : `${lightYears(far)} from the ${key === 'center' ? 'black hole' : 'middle'}`) : far < 1 ? 'At home' : `${lightYears(far)} from home`);
/** The way there is on the ribbon, instead of the time. */
const onRibbon = () => !!state.elsewhere?.speeds;
export function elsewhereClock() {
  const { show } = scene.elsewhere;
  if (!onRibbon()) return null;
  const { key } = state.elsewhere,
    far = show && !show.leaves ? show.far : farAt(key, 0);
  return { at: shareAt(key, far), text: narrow() && far > 1 ? lightYears(far) : wayTo(key, far) };
}
/** To any point of the way. */
export function turnElsewhere(share) {
  const w = state.elsewhere,
    { show } = scene.elsewhere;
  if (!w?.field || (!show && !ready(w)) || show?.leaves) return;
  if (!show) begin(Object.assign(w, { runs: true }));
  Object.assign(w, { runs: false, leg: { key: w.key, from: 0, to: 1 }, s: when(share), phase: share < 1 ? 'way' : 'there' });
  Object.assign(scene.elsewhere.show, { key: w.key, far: farAt(w.key, share), home: 0 });
  scene.touch();
  changed();
}
/** Stop, go on, or go there again. */
export function pressElsewhere() {
  const w = state.elsewhere,
    { show } = scene.elsewhere;
  if (!onRibbon() || show?.leaves) return;
  if (show && w.s >= 1) {
    Object.assign(show, { far: farAt(w.key, 0), home: inbound(w.key) ? 1 : 0 });
    Object.assign(w, { phase: inbound(w.key) ? 'fade' : 'way', s: 0, runs: true });
  } else w.runs = !w.runs;
  changed();
}
onChange(() => {
  const w = state.elsewhere;
  if (!w) return;
  const button = $('.play');
  button.hidden = !onRibbon() || !scene.elsewhere.show;
  button.textContent = w.s >= 1 ? 'Again' : w.runs ? 'Stop' : 'Play';
});

/** What the buttons do. */
export const ON_ELSEWHERE = {
  open: (key = FIRST, way) => choose({ elsewhere: [key, way].filter(Boolean).join('/') }),
  now() {
    goLive();
    Object.assign(state.elsewhere, { film: null, base: Date.now() });
    changed();
  },
};
