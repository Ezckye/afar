// Rocket launches: the next ones and the last ones, the places they leave from, which way they fly, and whether you could see them.
import { state, scene, changed, narrow } from './state.js';
import { clock, DAY, HOUR, MIN } from './time.js';
import { choose, fly, startOf } from './navigate.js';
import { over, turned, upAt } from './restless.js';
import { renew } from './nature.js';
import { known, learn } from './know.js';
import { live, local } from '../feeds.js';
import { FAILED, ahead, apart, behind, climbOf, freshen, fromLaunch, glows, liftoffsFrom, nextOf, placeAt, seenFrom, wayOf, webcastsOf, whenOf } from '../liftoffs.js';
import { clockIn } from '../words.js';
import { fold } from '../place.js';
import { unit } from '../math.js';

const R = 6371,
  SOON = 3 * DAY, // a rocket that leaves so soon gets a bright sign
  LATELY = 14 * DAY;
export const utc = clockIn('UTC');
/** All there is to know, once it is here. */
export const files = {
  /** Every launch of the list, soonest first. See liftoffs.js. */
  list: null,
  /** Those before it, only with what tells which way they went. */
  early: [],
  /** Every place they leave from: those that we tell about, and strangers. */
  ports: [],
  /** Every rocket family: those that we tell about, and strangers. */
  rockets: [],
  /** When the list was made, and whether it could not be had. */
  at: 0,
  trouble: false,
};
let arrived;
/** For whoever has to wait for the list, like a link to a launch. */
export const liftoffsHere = new Promise(resolve => (arrived = resolve));

const plain = name => fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export async function useLiftoffs(file) {
  await learn();
  if (!known.about) throw new Error('the texts are missing'); // so ask again later
  const { at, list, early } = liftoffsFrom(file, known.about.spaceports.PORTS);
  Object.assign(files, { at, trouble: false, list: renew(files.list, list), early });
  knowWays();
  arrived();
  changed();
}
/** Which launches belong to each place and to each rocket. */
function sortOut() {
  const { PORTS } = known.about.spaceports,
    { ROCKETS } = known.about.rockets,
    { list } = files,
    now = Date.now(),
    found = [...PORTS, ...new Set(list.map(l => l.port).filter(p => p.stranger))],
    before = new Map(files.ports.map(p => [p.key, p]));
  files.ports = found
    .map(port => {
      const from = list.filter(l => l.port === port),
        [next] = ahead(from, now),
        [last] = behind(from, now),
        soon = !!next?.timed && next.at < now + SOON;
      return Object.assign(before.get(port.key) ?? {}, { ...port, next, last, soon, lately: !!last && last.at > now - LATELY, flown: [...new Map(from.map(l => [l.pad.at, l.flown ?? 0])).values()].reduce((sum, n) => sum + n, 0) });
    })
    .sort((a, b) => (a.next?.at ?? 9e15) - (b.next?.at ?? 9e15) || (b.last?.at ?? 0) - (a.last?.at ?? 0));
  const families = new Map(ROCKETS.map(r => [r.key, { ...r, kinds: new Map(), flights: [] }]));
  for (const l of list) {
    const key = ROCKETS.find(r => r.is.test(l.rocket.name))?.key ?? plain(l.rocket.name);
    if (!families.has(key)) families.set(key, { key, name: l.rocket.name, one: true, stranger: true, kinds: new Map(), flights: [] });
    const family = families.get(key);
    family.kinds.set(l.rocketId, l.rocket);
    family.flights.push(l);
    l.family = family;
  }
  files.rockets = [...families.values()];
  nameSigns();
  scene.restless.set('ports', files.ports);
  const open = state.liftoffs;
  if (open?.rocket) open.rocket = rocketAt(open.rocket.key);
  if (open && !open.waiting) dress();
}
export const portAt = key => files.ports.find(p => p.key === key) ?? null;
export const rocketAt = key => files.rockets.find(r => r.key === key) ?? null;
export const launchAt = slug => files.list?.find(l => l.slug === slug) ?? null;
/** Whether there is such a page. */
export const hasPage = what => ['all', 'ports', 'rockets'].includes(what) || !!(what.startsWith('port/') ? portAt(what.slice(5)) : what.startsWith('rocket/') ? rocketAt(what.slice(7)) : launchAt(what));

/* ---------- Which way, and who can see it ---------- */

let ways = new WeakMap();
/** There are new satellites, or a new list: look at everything again. */
export function knowWays() {
  ways = new WeakMap();
  if (files.list) sortOut();
}
/** Which way a launch goes, if there is a way to know. See wayOf in ../liftoffs.js. */
export function wayFor(l) {
  const { satellites } = state.data;
  if (!satellites) return null;
  if (!ways.has(l)) ways.set(l, wayOf(l, [...files.early, ...files.list], satellites));
  return ways.get(l);
}
const climb = climbOf();
/** What can be seen of it from the visitor's place, or from another: see seenFrom in ../liftoffs.js. Undefined if nobody knows which way it goes. */
export function sightOf(l, place = state.place) {
  const way = wayFor(l);
  return way?.azimuth === undefined ? undefined : seenFrom(place, l, way.azimuth, climb);
}
export const farOff = l => apart(state.place, l.pad);
export const willGlow = l => l.exact && glows(l, wayFor(l)?.azimuth, climb);
/** What a launch left up there that is still there, by its places in the list of satellites. */
export const leftBy = l => (l.number && state.data.satellites ? fromLaunch(l.number, state.data.satellites) : []);
/** All satellites that came from a place. Null if the list doesn't say where they came from. */
export function cameFrom(port) {
  const { satellites } = state.data;
  if (!satellites?.site || !port.codes?.length) return null;
  const codes = new Set(port.codes);
  return satellites.site.flatMap((code, i) => (codes.has(code) ? [i] : []));
}

/* ---------- The pages ---------- */

/** The colors of the ways: of rockets that have flown, of those that failed, and of those still to fly. */
export const ARC = { past: [0.74, 0.84, 1], lost: [1, 0.36, 0.3], next: [1, 0.72, 0.36] };
/** The way of a launch over the globe: as high as it flies, up to where its engines stop and a little farther. */
function arcOf(l, wide = false) {
  const way = wayFor(l);
  if (way?.azimuth === undefined || way?.azimuth === null) return null;
  const points = [];
  for (let t = 0; t <= climb.there + 480; t += t < 60 ? 6 : 12) points.push(placeAt(climb, l.pad, way.azimuth, t).map(v => (v / R) * 1.0018));
  return { id: l.id, points, color: l.over ? (l.status === FAILED ? ARC.lost : ARC.past) : ARC.next, dashed: !l.over, width: wide ? 2.6 : 1.7 };
}
/** What stands at the signs: the name, and when a rocket leaves there next. If the page is about one launch, its place tells the time of that one. */
function nameSigns() {
  const one = state.liftoffs?.launch;
  for (const p of files.ports) {
    const l = one?.port.key === p.key ? one : p.soon ? p.next : null;
    p.label = l?.timed && !l.over ? `${p.name}, ${whenOf(l, clock, utc, Date.now())}` : p.name;
  }
}
/** What is on the globe besides the signs: the ways of the launches that the page is about, and what happens along the one that is open. */
function dress() {
  const { restless } = scene,
    { launch, port } = state.liftoffs,
    now = Date.now(),
    shown = launch ? [launch] : port ? files.list.filter(l => l.port.key === port.key) : files.list.filter(l => l.at > now - LATELY && l.at < now + LATELY && l.timed);
  restless.standout = port ?? (launch && portAt(launch.port.key));
  restless.arcs = shown.map(l => arcOf(l, !!launch)).filter(Boolean);
  restless.dates = [];
  nameSigns();
  const way = launch && wayFor(launch);
  if (way?.azimuth) {
    const at = t => {
        const p = placeAt(climb, launch.pad, way.azimuth, t),
          far = Math.hypot(...p);
        return { up: unit(p), high: far / R };
      },
      put = (id, text, spot) => restless.dates.push({ id, text, ...spot }),
      [stage] = launch.stages ?? [];
    put('cut', 'First stage falls away', at(climb.cut));
    if (stage?.lands && stage.away > 100) {
      // Where the ship waits: so many km along the way, at sea level.
      const t = [...Array(climb.there).keys()].find(t => climb.far(t) >= stage.away) ?? climb.there;
      put('ship', 'It lands here', { up: at(t).up, high: 1 });
    }
    put('orbit', 'In orbit', at(climb.there));
  }
  scene.touch();
}
let trail = []; // the pages that were open before this one
/** Open one of the pages: 'all', 'ports', 'rockets', "port/xichang", "rocket/falcon-9", or a launch by its name in the address. */
export async function showLiftoffs(what) {
  const { pick } = state;
  if (trail.at(-1) !== what) trail.push(what);
  state.liftoffs = { what, waiting: !files.list, more: state.liftoffs?.more ?? { next: 6, last: 6 }, lit: null };
  if (!files.list) {
    fly(startOf('overhead'), 2);
    askAgain();
    await liftoffsHere;
    if (state.pick !== pick) return;
  }
  const port = what.startsWith('port/') ? portAt(what.slice(5)) : null,
    rocket = what.startsWith('rocket/') ? rocketAt(what.slice(7)) : null,
    launch = launchAt(what);
  Object.assign(state.liftoffs, { waiting: false, port, rocket, launch });
  dress();
  lookAt();
  askNow();
  askAbout(launch ?? (what === 'all' ? nextOf(files.list, Date.now()) : null));
  changed();
}
/** Where to look from. */
function lookAt() {
  const { launch, port, rocket } = state.liftoffs,
    [next] = ahead(files.list, Date.now());
  if (launch) {
    const way = wayFor(launch),
      middle = way?.azimuth ? unit(placeAt(climb, launch.pad, way.azimuth, 330)) : upAt(launch.pad);
    return over(turned(middle), way?.azimuth ? 1.75 : 1.6, 3);
  }
  if (port) return over(turned(upAt(port)), 1.7, 3);
  const flight = rocket && (ahead(rocket.flights, Date.now())[0] ?? rocket.flights.at(-1)),
    from = flight?.pad ?? (rocket ? null : (next?.pad ?? state.place));
  if (from) over(turned(upAt(from)), 3.1, 3);
}
/** Something else is being opened: `kind` says what. Whoever rides along with a rocket comes back to its page. */
export function leaveLiftoffs(kind) {
  if (!['liftoff', 'ride'].includes(kind)) trail = [];
  if (!state.liftoffs) return;
  scene.satellites.pickOut(null);
  scene.restless.arcs = [];
  scene.restless.standout = null;
  if (kind !== 'liftoff') state.liftoffs = null;
  nameSigns();
}
/** The page before this one, or null. */
export function pageBefore() {
  trail.pop();
  return trail.pop() ?? null;
}

/* ---------- What the buttons do ---------- */

const HIGH = 3; // rounds a day. Whatever makes fewer of them is far out
export const ON_LIFTOFFS = {
  open: what => choose({ liftoff: what }),
  more(which) {
    state.liftoffs.more[which] += 10;
    changed();
  },
  /** Show what a launch put up there, or everything that came from a place, and nothing else. Again, and all is as it was. */
  light() {
    const l = state.liftoffs,
      { n } = state.data.satellites ?? {},
      list = l.launch ? leftBy(l.launch) : (cameFrom(l.port) ?? []);
    l.lit = l.lit === null && list.length ? list.length : null;
    scene.satellites.pickOut(l.lit === null ? null : list);
    if (l.lit === null) lookAt();
    else {
      const high = list.filter(i => n[i] < HIGH).length > (l.launch ? 0 : list.length * 0.02), // if some are far out, stand back far enough to see them
        { lon } = startOf('overhead');
      fly({ mode: 'world', focus: 'earth', up: 'earth', dist: (high ? 135e3 : 24500) * (narrow() ? 1.9 : 1), ...(high ? { lon, lat: 24 } : {}), fov: 42, k: 0.42, aside: 1, roll: 0, tilt: 0 }, 3);
    }
    changed();
    scene.touch();
  },
  again() {
    files.trouble = false;
    askAgain();
    changed();
  },
};

/* ---------- Keeping up ---------- */

export function askAgain() {
  local
    .liftoffs()
    .then(useLiftoffs)
    .catch(e => {
      files.trouble = !files.list;
      console.warn('afar: launches:', e.message);
      changed();
    });
}
let asked = 0;
/**
 * The site hears of launches every three hours. On the day of a launch, ask the library itself, because times change until the last minute.
 * It answers 15 times an hour, so this asks far less often than that.
 */
export async function askNow(now = Date.now()) {
  const next = files.list && ahead(files.list, now)[0];
  if (!next || now - asked < 10 * MIN || now - files.at < 10 * MIN || next.at > now + DAY) return;
  asked = now;
  const results = await live.liftoffs().catch(e => (console.warn('afar: launch library:', e.message), []));
  if (!freshen(files.list, results)) return;
  knowWays();
  changed();
}
const heard = new Map(); // when we last asked about each launch, by its id
let asks = []; // and when we asked at all, in the last hour
/**
 * Links to webcasts often come only on the day itself. So once that has come, ask the library about the launch that somebody looks at. The list
 * needs some of the 15 answers an hour as well.
 */
export async function askAbout(l, now = Date.now()) {
  if (!l || l.at > now + DAY || l.at < now - 3 * HOUR || now - Math.max(files.at, heard.get(l.id) ?? 0) < 10 * MIN) return;
  asks = asks.filter(t => t > now - HOUR);
  if (asks.length > 7) return;
  asks.push(now);
  heard.set(l.id, now);
  const r = await live.liftoff(l.id).catch(e => console.warn('afar: launch library:', e.message));
  if (!r) return;
  const watch = webcastsOf(r),
    moved = freshen(files.list, [r]);
  if (!moved && JSON.stringify(watch) === JSON.stringify(l.watch ?? [])) return;
  l.watch = watch.length ? watch : undefined;
  if (moved) knowWays();
  changed();
}
/** Called now and then. When the next rocket is about to leave, or has just left, look whether it really does, and who shows it. */
export function watchClock() {
  if (!files.list) return;
  sortOut();
  const now = Date.now(),
    [next] = ahead(files.list, now),
    soon = !!next && Math.abs(next.at - now) < HOUR,
    open = state.liftoffs?.launch ?? state.ride?.launch;
  if (next && (state.liftoffs || soon)) askNow();
  askAbout(open ?? (soon || state.liftoffs?.what === 'all' ? next : null));
  if (soon) changed(); // the picture says how many minutes are left, and where to see it
}
