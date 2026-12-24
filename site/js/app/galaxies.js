// The galaxies around us: the map of all of them, the places in it, one galaxy, a slice through everything, and the long way out from the Earth.
import { state, scene, changed, narrow, onChange, $ } from './state.js';
import { time, goLive, showSpeeds } from './time.js';
import { choose, fly, openCard, setView, startOf } from './navigate.js';
import { known, learn } from './know.js';
import { spotAt } from './spots.js';
import { endReplay } from './replay.js';
import { updateAddress } from './share.js';
import { local } from '../feeds.js';
import { roomy } from '../opening.js';
import { UPS, anglesOf, facing } from '../camera.js';
import { LY } from '../stars.js';
import { MLY, farAway } from '../scene/galaxies.js';
import { EDGE, farOf, openNear, openQuasars, openSloan, slugOf } from '../galaxies.js';
import { bestPhotos } from '../portraits.js';
import { DEG, RAD, add, clamp, cross, dot, fromSky, len, lerp, mul, slerp, smooth, sub, toSky, unit } from '../math.js';
import { distance } from '../words.js';

/** From so many light-years on, the stars page becomes the map of the galaxies, and nearer than that it turns back into it. In between, nothing changes. */
const OUT = 4.2e4 * LY,
  IN = 1.4e4 * LY,
  /** How far we stand back at first, and at most, in km. */
  FIRST = 620 * MLY,
  MOST = 3.3 * EDGE * MLY,
  /** How long it takes until the picture starts to turn by itself, in seconds, and how fast it does, in degrees a second. */
  REST = 4,
  TURN = 0.7,
  /**
   * How we go around a galaxy that we have a photo of. For so long it stands there as in the photo, and then it takes so long until we look over its disk, so
   * many degrees above it, and go on around it. All in seconds, degrees, and degrees a second.
   */
  LOOK = 2.2,
  DOWN = 8.5,
  SLANT = 21,
  PACE = 2.6,
  /** How long to wait for a photo that is still on its way, and how long to stay with each when we go from one to the next. */
  PATIENCE = 9,
  STAY = 17,
  /** After so many seconds, going on around one and the same galaxy need not be quite as smooth, which saves power. */
  SMOOTH = 60;
const wide = (much = 1.5) => (narrow() ? much : 1);

// --- What is fetched ---------------------------------------------------------------------------------------------------------------

export const files = {
  /** The near ones, their names, and how many parts of the great map are here. */
  near: null,
  names: [],
  hosts: {},
  parts: 0,
  quasars: null,
  /** How many parts there will be. A phone that saves data makes do with one, which shows the whole map with a third of the dots. */
  most: !roomy || globalThis.navigator?.connection?.saveData ? 1 : 3,
  /** Whether something could not be had. */
  trouble: false,
  /** How many of the photos are in the list. */
  shown: 24,
};
const asking = {},
  /** Ask once, and again only if it failed. */
  once =
    (what, get) =>
    () =>
      (asking[what] ??= get().then(
        () => {
          files.trouble = false;
          changed();
          return files;
        },
        e => {
          files.trouble = true;
          setTimeout(() => (asking[what] = null), 4000);
          changed();
          throw e;
        },
      ));
const slugs = new Map();
/** What a galaxy is called on the picture. Its own name if it has one, or else the shortest number. */
export const nameOf = i => files.names[i]?.[0] ?? null;
const isNumber = name => /^(M|NGC|IC|UGC|ESO|MCG|CGCG|PGC|KK|KKH|KKR|DDO|IRAS|Fairall|Markarian|Arp|VV|2M|SDSS)[ L\d+-]/.test(name);
/** The names alone, for the search: all that each of the near ones goes by, the brightest galaxies first. */
export const namesHere = once('names', async () => {
  const { names, hosts } = await local.galaxyNames();
  Object.assign(files, { hosts, names: names.map(line => line.split('|')) });
  files.names.forEach((all, i) => {
    for (const name of all) if (!slugs.has(slugOf(name))) slugs.set(slugOf(name), i);
  });
});
export const nearHere = once('near', async () => {
  const [near] = await Promise.all([local.galaxies().then(openNear), namesHere()]);
  files.near = near;
  scene.galaxies.openNear(near);
  scene.galaxies.names = files.names.map(([name], i) => [i, name.replace(/^(Andromeda|Triangulum) Galaxy$/, '$1'), isNumber(name) ? (/^M /.test(name) ? 0.6 : /^(NGC|IC) /.test(name) ? 0 : -1) : 1]);
  placeThem();
  pairPhotos();
});
/** Find out which of the near ones have a photo that shows them well, as soon as both lists are here, and again when there are new photos. */
export function pairPhotos() {
  const { photos } = state.data;
  if (files.near && photos) scene.galaxies.photos = bestPhotos(files.near, photos.photos, files.names);
}
/** The flight from one of those to the next: { i, line } for each. */
export const flight = () => known.about.galaxies.UP_CLOSE.map(([slug, line]) => ({ i: slugs.get(slug), line })).filter(({ i }) => scene.galaxies.photos.has(i));
export const mapHere = once('map', async () => {
  while (files.parts < files.most) {
    scene.galaxies.addSloan(openSloan(await local.sloan(files.parts + 1)));
    files.parts++;
    changed();
  }
});
export const quasarsHere = once('quasars', async () => {
  const rows = await local.quasars();
  files.quasars = rows;
  scene.galaxies.openQuasars(openQuasars(rows));
});
const quietly = ask => ask().catch(e => console.warn('afar: galaxies:', e.message));

/** Find out where each place is. A cluster is where its galaxies are. */
function placeThem() {
  if (!known.about || !files.near) return;
  const { near } = files;
  const { PLACES } = known.about.galaxies,
    // What it is flat against and how much flatter it is, or, below 1, where it runs to and how much longer it is. See gl/crowd.js
    shapeOf = ({ size, flat, long }) => flat || long ? [...fromSky((flat ?? long).ra, (flat ?? long).dec), size / (flat?.thick ?? long.half)] : null;
  scene.galaxies.places = PLACES.filter(p => !p.to).map(p => {
    if (!p.of) return { ...p, shape: shapeOf(p), at: p.at ? [...p.at] : mul(fromSky(p.ra, p.dec), p.far ?? farOf(p.z)) };
    const i = slugs.get(slugOf(p.of)),
      group = near.groups[i],
      members = [];
    for (let k = 0; k < near.n; k++) if (near.groups[k] === group && (group || k === i)) members.push(k);
    let sum = [0, 0, 0],
      weight = 0;
    const at = k => [near.place[3 * k], near.place[3 * k + 1], near.place[3 * k + 2]];
    for (const k of members) {
      const w = Math.sqrt(near.light[k]);
      sum = add(sum, mul(at(k), w));
      weight += w;
    }
    const middle = mul(sum, 1 / weight);
    return { ...p, at: middle, members: members.sort((a, b) => near.light[b] - near.light[a]), size: p.size ?? 2.2 * Math.sqrt(members.reduce((s, k) => s + len(sub(at(k), middle)) ** 2, 0) / members.length) };
  });
}

// --- Going there -------------------------------------------------------------------------------------------------------------------

/** A direction that is as far above the plane of the planets as above that of our Galaxy, from which both look good. */
const HIGH = 33,
  SLANTED = (() => {
    const { sun: e, galaxy: g } = UPS,
      a = Math.sin(HIGH / DEG) / (1 + dot(e, g)),
      flat = add(mul(e, a), mul(g, a));
    return unit(add(flat, mul(unit(cross(g, e)), Math.sqrt(1 - dot(flat, flat)))));
  })();
const view = (focus, dist, more) => ({ mode: 'world', focus: `deep:${focus}`, up: 'galaxy', dist, fov: 42, k: 1, aside: 1, roll: 0, ...more });
const mapView = (dist = FIRST * wide()) => view('home', dist, anglesOf(UPS.galaxy, SLANTED));
/** Look at something from so far `back` that our own Galaxy stands beside it, so many degrees from the middle of the picture. */
function besideUs(key, at, back) {
  // North of what? Of something that the way to it doesn't point along.
  const [up] = Object.entries(UPS).sort(([, a], [, b]) => Math.abs(dot(at, a)) - Math.abs(dot(at, b)))[0],
    beside = narrow() ? 13 : 19,
    turn = Math.min(75, beside + Math.asin(clamp((back * Math.sin(beside / DEG)) / len(at))) * DEG),
    fwd = facing(unit(mul(at, -1)), narrow() ? -0.25 * turn : -0.93 * turn, narrow() ? 0.95 * turn : 0.35 * turn, UPS[up]);
  return view(key, back * MLY, { up, ...anglesOf(UPS[up], mul(fwd, -1)) });
}
function placeView(p) {
  const back = p.size * (p.back ?? 5.2) * wide(1.6);
  return p.kind === 'home' || p.key === 'oldest-light' ? view(p.key, back * MLY, anglesOf(UPS.galaxy, SLANTED)) : besideUs(p.key, p.at, back);
}
/**
 * One galaxy, the way we see it from here, with north at the top. A quasar has nothing near it, so there we look back toward the map. And one of the great
 * map is no more than a dot, so whoever presses it (`pressed`) keeps the view that they have, and it only moves into the middle.
 */
function oneView(c, pressed) {
  const at = scene.galaxies.placeOf(c.id);
  if (c.quasar) return besideUs(c.id, at, 0.45 * len(at));
  if (pressed && !c.g) {
    const { dist, lon, lat, up } = scene.camera.view;
    return view(c.id, clamp(dist, 8 * MLY, 120 * MLY * wide(1.7)), { lon, lat, up });
  }
  return view(c.id, (c.g ? Math.max(c.g.wide, 1e-5) * (scene.galaxies.sizeOf(c.i) ?? 1) * 2.1 : 120) * MLY * wide(1.7), { up: 'earth', ...anglesOf(UPS.earth, mul(unit(at), -1)) });
}
/** What the picture shows of the one that is open, as long as it is only a dot. */
const dotOf = c => ({ i: c.i, at: scene.galaxies.placeOf(c.id), name: c.quasar || nameOf(c.i) ? titleOf(c) : 'This one', mag: c.quasar ? -3.4 : 0, look: c.quasar ? 0 : c.i === undefined ? lookOf(c.id)[0] : null });
/** Color and light of one of the great map: two bytes. See openSloan in galaxies.js. */
export function lookOf(id) {
  const [, part, i] = id.match(/^s(\d+)\/(\d+)$/),
    { look } = scene.galaxies.sloan[part];
  return [look[4 * i], look[4 * i + 1]];
}
/** The slice from above, which is from the north. */
const SLICE = { up: [0, 0, 1], half: 30, from: -640, to: 2560 };
const sliceView = () => view('slice', 5300 * MLY * wide(1.9), { up: 'earth', lon: 262, lat: 87.9 });

let staying = false; // a page that opens without moving the camera
/** Open the map, a place in it, one galaxy, the slice or the way out. Called by choose. "@andromeda-galaxy" and "@187.28+2.05" are what addresses say. */
export function showGalaxies(what) {
  const was = state.galaxies,
    stay = staying;
  staying = false;
  if (!known.about) {
    state.galaxies = { what, view: 'map', waiting: true, speeds: [] };
    learn().then(() => state.galaxies?.waiting && state.galaxies.what === what && known.about && choose({ galaxy: what }));
    return showSpeeds();
  }
  if (time.borrowed) goLive();
  scene.galaxies.wake();
  quietly(nearHere);
  if (!scene.galaxies.places.length) placeThem();
  const c = (state.galaxies = { what, view: 'map', free: false, speeds: [], rested: 0 }),
    layer = scene.galaxies;
  layer.chosen = layer.ahead = null;
  if (what !== 'slice') layer.slice = null;
  if (what === 'all') {
    if (!stay) fly(mapView(), long(was));
  } else if (what === 'zoom') startZoom(c);
  else if (what === 'slice') startSlice(c, was);
  else if (/^photos/.test(what)) Object.assign(c, { view: 'photos', waiting: true, n: was?.via ? lastStop : 0, runs: what === 'photos/play' && !scene.calm }); // followGalaxies goes on from here
  else {
    // The rest needs the list.
    Object.assign(c, { view: 'one', waiting: true, via: was?.view === 'photos' ? 'photos' : was?.via });
    find(what).then(
      found => {
        if (state.galaxies !== c) return;
        if (!found) return choose({ galaxy: 'all' });
        Object.assign(c, found, { waiting: false });
        layer.chosen = found.place ?? dotOf(c);
        if (!stay) fly(found.place ? placeView(found.place) : oneView(c, was && !was.waiting), long(was));
        changed(true);
        updateAddress();
      },
      () => {},
    );
  }
  showSpeeds();
}
const long = was => (was && !was.waiting ? 4 : 6);
/** What a word in an address, or a number in our lists, stands for: { place } or { id, i, g }. Null if there is no such thing. */
async function find(what) {
  const plain = known.about.galaxies.PLACES.find(p => p.key === what);
  if (plain?.to) return find(plain.to);
  if (plain) {
    await nearHere();
    return { view: 'place', place: scene.galaxies.places.find(p => p.key === what) };
  }
  if (/^g\d+$/.test(what)) return nearHere().then(({ near }) => (+what.slice(1) < near.n ? nearOne(+what.slice(1)) : null));
  if (/^s\d+\/\d+$/.test(what)) return mapHere().then(() => (scene.galaxies.placeOf(what) ? { id: what } : null));
  if (/^q\d+$/.test(what)) return quasarsHere().then(({ quasars }) => (quasars[+what.slice(1)] ? { id: what, quasar: quasars[+what.slice(1)] } : null));
  const [, name] = what.match(/^@(.+)$/) ?? [];
  if (!name) return null;
  await nearHere();
  if (slugs.has(name)) return nearOne(slugs.get(name));
  const [, ra, dec] = name.match(/^([\d.]+)([+-][\d.]+)$/) ?? [];
  if (ra !== undefined) return at(+ra, +dec);
  const { quasars } = await quasarsHere(),
    i = quasars.findIndex(q => slugOf(q[0]) === name);
  return i < 0 ? null : { id: `q${i}`, quasar: quasars[i] };
}
const nearOne = i => ({ id: `g${i}`, i, g: files.near.of(i) });
/** The galaxy at a place in the sky, by looking through all lists. */
async function at(ra, dec) {
  const dir = fromSky(ra, dec),
    search = ({ place, n }) => {
      let best = -1,
        least = Math.cos(12 / 3600 / DEG);
      for (let i = 0; i < n; i++) {
        const [x, y, z] = [place[3 * i], place[3 * i + 1], place[3 * i + 2]],
          c = (x * dir[0] + y * dir[1] + z * dir[2]) / Math.hypot(x, y, z);
        if (c > least) [best, least] = [i, c];
      }
      return best;
    };
  let i = search(files.near);
  if (i >= 0) return nearOne(i);
  await mapHere();
  for (const [k, part] of scene.galaxies.sloan.entries()) if ((i = search(part)) >= 0) return { id: `s${k}/${i}` };
  await quasarsHere();
  return (i = search(scene.galaxies.quasars)) >= 0 ? { id: `q${i}`, quasar: files.quasars[i] } : null;
}
/** How a galaxy is called in an address: by its name, or by where it is in the sky. */
export function pathOf(what) {
  const c = state.galaxies;
  if (what.startsWith('photos')) return `galaxies/photos${c?.runs ? '/play' : ''}`;
  if (!/^([gsq]\d|@)/.test(what)) return `galaxies${what === 'all' ? '' : `/${what}`}`;
  if (what.startsWith('@') && (!c?.id || c.what !== what)) return `galaxy/${what.slice(1)}`;
  const id = what.startsWith('@') ? c.id : what,
    i = +id.slice(1),
    slug = id[0] === 'g' && files.names[i] ? slugOf(files.names[i][0]) : id[0] === 'q' && files.quasars ? slugOf(files.quasars[i][0]) : null;
  if (slug && (id[0] === 'q' || slugs.get(slug) === i)) return `galaxy/${slug}`;
  const place = scene.galaxies.placeOf(id);
  if (!place) return 'galaxies';
  const { ra, dec } = toSky(unit(place));
  return `galaxy/${ra.toFixed(4)}${dec < 0 ? '-' : '+'}${Math.abs(dec).toFixed(4)}`;
}
/** `kind` is what comes next. */
export function leaveGalaxies(kind) {
  const c = state.galaxies;
  if (!c || kind === 'galaxy') return;
  state.galaxies = null;
  Object.assign(scene.galaxies, { slice: null, chosen: null, ahead: null, film: false });
}

/** The stars page turns into this one as somebody goes on outward, and back again. The view stays the same. */
function crossOver(into) {
  const { eye } = scene.camera.pose(time.ms),
    { dist } = scene.camera.view;
  endReplay();
  if (into) {
    staying = true;
    choose({ galaxy: 'all' });
    fly(view('home', dist, anglesOf(UPS.galaxy, unit(sub(eye, scene.where('deep:home', time.ms, 1, dist))))), 0.8);
  } else {
    choose(null, { quiet: true });
    setView('stars');
    fly({ ...startOf('stars'), roll: 0, dist: len(eye), ...anglesOf(UPS.galaxy, unit(eye)) }, 0.8);
    changed(true);
    updateAddress();
  }
}

// --- Around one of them, and from one to the next ----------------------------------------------------------------------------------

/** From nothing to one, without any sudden start or end. */
const gently = x => x * x * x * (x * (x * 6 - 15) + 10);
/**
 * The way around the galaxy that is open, over its disk. At first the camera is where we see it from, with north at the top, and at the end the disk lies
 * flat in the picture. Going around turns the picture, too, and the more so the higher up we are. So we go around just the way that makes up for that.
 */
function wayAround(c) {
  const { x, y, z } = scene.galaxies.stand(c.i),
    { lon, lat: high } = anglesOf({ x, y, z }, mul(unit(scene.galaxies.placeOf(c.id)), -1)),
    lat = Math.min(high, 89.9),
    flat = add(mul(x, Math.cos(lon * RAD)), mul(y, Math.sin(lon * RAD))),
    fwd = mul(add(mul(flat, Math.cos(lat * RAD)), mul(z, Math.sin(lat * RAD))), -1),
    right = unit(cross(fwd, z)),
    roll = Math.atan2(dot(UPS.earth, right), dot(UPS.earth, cross(right, fwd))) * DEG,
    along = clamp(-roll / Math.sin(((lat + SLANT) / 2) * RAD), -95, 95);
  return { lon, lat, roll, along, on: along < 0 ? -PACE : PACE, from: scene.camera.view.dist, to: (narrow() ? 0.88 : 0.73) * oneView(c).dist };
}
/** Where we are on that way after so many seconds. */
function onWay({ lon, lat, roll, along, on, from, to }, t) {
  const s = gently(clamp(t / DOWN)),
    [late, takes] = [Math.max(0, t - 0.45 * DOWN), 0.55 * DOWN]; // it begins to go around by itself while the rest comes to its end
  return { lon: lon + along * s + on * (late < takes ? (late * late) / (2 * takes) : late - takes / 2), lat: lerp(lat, SLANT, s), roll: roll * (1 - s), dist: from * (to / from) ** s };
}
const newRound = () => ({ t: 0, waited: 0, way: null });
/** Somebody wants to look at it in their own way. */
function letGo(c) {
  c.round = null;
  if (c.view !== 'photos' || !c.runs) return;
  c.runs = false;
  scene.galaxies.ahead = null;
  changed();
  updateAddress();
}
/** One more step on that way. Whoever touches the picture takes over. */
function goRound(c, dt, touched) {
  const { round: r } = c;
  if (touched) return letGo(c);
  if (r.t < LOOK) {
    if (r.t + dt < LOOK || scene.galaxies.pictured(c.i) || r.waited > PATIENCE) r.t += dt;
    else r.waited += dt;
    return;
  }
  r.way ??= wayAround(c);
  r.t += dt;
  scene.camera.go(view(c.id, 0, { up: `deep:${c.id}`, ...onWay(r.way, r.t - LOOK) }), { seconds: 0, ms: time.ms });
}
/** Fly to one of those with a photo, by its place on the flight. The photo of the next one is fetched in the meantime. */
function visit(c, n) {
  const stops = flight(),
    { i, line } = stops[n];
  lastStop = n;
  Object.assign(c, nearOne(i), { view: 'photos', waiting: false, n, line, round: newRound() });
  scene.galaxies.chosen = dotOf(c);
  lookAhead(c);
  fly(oneView(c), 5.5);
  changed();
}
const nextStop = c => (c.n + 1) % flight().length;
const lookAhead = c => (scene.galaxies.ahead = c.runs ? flight()[nextStop(c)].i : null);
let lastStop = 0; // where to go on when somebody comes back from the page of one of them

// --- The way out -------------------------------------------------------------------------------------------------------------------

/** Between the stages the logarithm of the distance goes along a smooth line that never turns back. */
function lineThrough(points) {
  const n = points.length,
    slope = i => (points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]),
    tilt = points.map((_, i) => (i === 0 || i === n - 1 ? 0 : (2 * slope(i - 1) * slope(i)) / (slope(i - 1) + slope(i)))),
    along = t => {
      const i = clamp(points.findLastIndex(([at]) => at <= t), 0, n - 2),
        [[a, from], [b, to]] = [points[i], points[i + 1]],
        w = b - a,
        x = clamp((t - a) / w);
      return from * (1 + 2 * x) * (1 - x) ** 2 + tilt[i] * w * x * (1 - x) ** 2 + to * x * x * (3 - 2 * x) + tilt[i + 1] * w * x * x * (x - 1);
    };
  return { along, takes: points.at(-1)[0] };
}
let way = null;
const wayOut = () => (way ??= lineThrough(known.about.galaxies.ZOOM.map(([t, km], i, all) => [t, Math.log10(km * (i === all.length - 1 ? wide(1.6) : 1))])));
/** When the film is so far out. */
function whenAt(log) {
  let [lo, hi] = [0, wayOut().takes];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (wayOut().along(mid) < log) lo = mid;
    else hi = mid;
  }
  return lo;
}
/** How far out we are, as the logarithm of kilometres. */
export const farNow = () => Math.log10(scene.camera.view.dist);
/** Where the film looks from when it is so far out: from the day side of the Earth at first, with its north at the top. */
function zoomPose(log) {
  const from = unit(add(mul(unit(scene.where('earth', time.ms)), -1), [0, 0, 0.28])),
    turn = smooth(6.6, 13.5, log),
    dir = slerp(from, SLANTED, turn),
    { lon, lat } = anglesOf(UPS.galaxy, dir),
    // Lean the picture so that the Earth stands upright at first.
    right = unit(cross(mul(dir, -1), UPS.galaxy)),
    over = cross(right, mul(dir, -1)),
    roll = Math.atan2(dot(UPS.earth, right), dot(UPS.earth, over)) * DEG;
  return { lon, lat, dist: 10 ** log, roll: roll * (1 - smooth(6.2, 10.5, log)), k: 1 };
}
function startZoom(c) {
  Object.assign(c, { view: 'zoom', t: 0, runs: false, ready: false, over: false });
  quietly(mapHere).then?.(() => quietly(quasarsHere));
  fly(view('home', 0, zoomPose(wayOut().along(0))), 3);
}
function stepZoom(c, dt) {
  if (!c.ready) {
    if (scene.camera.flying) return false;
    Object.assign(c, { ready: true, runs: !scene.calm });
    changed();
  }
  if (!c.runs) return false;
  c.t = Math.min(wayOut().takes, c.t + dt);
  scene.camera.go(view('home', 0, zoomPose(wayOut().along(c.t))), { seconds: 0, ms: time.ms });
  if (c.t >= wayOut().takes) {
    Object.assign(c, { runs: false, over: true });
    changed();
  }
  return true;
}

// --- The slice ---------------------------------------------------------------------------------------------------------------------

function startSlice(c, was) {
  Object.assign(c, { view: 'slice', at: 0, runs: false });
  scene.galaxies.slice = { ...SLICE, at: 0 };
  quietly(mapHere);
  if (was?.view !== 'slice') fly(sliceView(), 5);
}
export function setSlice(at) {
  const c = state.galaxies;
  c.at = clamp(at, SLICE.from, SLICE.to);
  scene.galaxies.slice = { ...SLICE, at: c.at };
  scene.touch();
}

// --- The heartbeat -----------------------------------------------------------------------------------------------------------------

let told = '';
/** Once a frame. Returns true when the sentence on the picture should be read again. */
export function followGalaxies(dt, fingers) {
  const { camera } = scene,
    { view: v } = camera,
    c = state.galaxies;
  scene.galaxies.around = !!c?.round && !scene.calm && c.round.t < SMOOTH;
  if (c?.waiting && c.view === 'photos' && files.near && flight().length) visit(c, c.n);
  if (v.mode !== 'world') return false;
  if (!c) {
    if (state.view !== 'stars' || camera.flying) return false;
    if (v.dist > 1200 * LY) {
      scene.galaxies.wake();
      quietly(nearHere);
    }
    if (v.focus === 'sun' && v.dist > OUT) crossOver(true);
    return false;
  }
  const { dist } = v,
    mly = dist / MLY;
  if (mly > 15 || c.view === 'zoom') quietly(mapHere);
  if (mly > 700) quietly(quasarsHere);
  if (c.waiting) return false;
  if (c.view === 'zoom') {
    if (fingers && c.runs) {
      c.runs = false;
      changed();
    }
    stepZoom(c, dt);
  } else if (c.view === 'slice') {
    if (c.runs) {
      setSlice(c.at + dt * 60);
      if (c.at >= SLICE.to) {
        c.runs = false;
        changed();
      }
    }
  } else {
    if (c.view === 'map' && !camera.flying && v.focus === 'deep:home' && dist < IN) return crossOver(false), false;
    const touched = !!fingers || camera.moving || camera.rushing();
    if (c.view === 'one' && c.round === undefined && scene.galaxies.photos.has(c.i)) c.round = newRound();
    if (c.round && !scene.calm) {
      if (!camera.flying) goRound(c, dt, touched);
      if (c.runs && c.round?.t > STAY) visit(c, nextStop(c));
    } else {
      // Turning is what shows which are near and which are far.
      c.rested = touched ? 0 : c.rested + dt;
      if (c.rested > REST && !scene.calm) camera.circle(dt * TURN * smooth(REST, REST + 3, c.rested));
    }
  }
  scene.galaxies.film = c.view === 'zoom' && c.runs;
  const now = `${c.view}${c.n}${stageNow(Math.log10(dist))}`;
  if (now === told) return false;
  told = now;
  return true;
}
/** Which of the stages on the way out we have come to, by its place in the list. */
export const stageNow = log => (known.about ? Math.max(0, known.about.galaxies.ZOOM.findLastIndex(([, km]) => log >= Math.log10(km) - 0.02)) : 0);

/** The button next to the strip, and the space bar. */
export function pressGalaxies() {
  const c = state.galaxies;
  if (!c || c.waiting) return;
  if (c.view === 'zoom') {
    if (!c.ready) return;
    if (c.over) Object.assign(c, { t: 0, over: false, runs: true });
    else {
      if (!c.runs) c.t = whenAt(farNow()); // it may have been moved in the meantime
      c.runs = !c.runs;
    }
  } else if (c.view === 'slice') {
    if (!c.runs && c.at >= SLICE.to - 1) setSlice(SLICE.from);
    c.runs = !c.runs;
  } else if (c.view === 'photos') {
    // Whoever wants less motion goes from one to the next by pressing. Everybody else is taken there.
    c.runs = !c.runs && !scene.calm;
    if (scene.calm || (c.runs && !c.round)) visit(c, nextStop(c));
    else lookAhead(c);
    updateAddress();
  } else return choose({ galaxy: 'zoom' });
  scene.touch();
  changed();
}
/** How far the strip reaches: the logarithm of kilometres on the map, all the way from the Earth in the film, or a place along the axis of the Earth. */
export const stripOf = () => {
  const c = state.galaxies;
  if (c.view === 'slice') return [SLICE.from, SLICE.to];
  if (c.view === 'zoom') return [Math.log10(known.about.galaxies.ZOOM[0][1]), Math.log10(MOST)];
  return [Math.log10(IN), Math.log10(MOST)];
};
export function turnGalaxies(at) {
  const c = state.galaxies;
  if (c.waiting) return;
  if (c.view === 'slice') {
    c.runs = false;
    setSlice(at);
    return changed();
  }
  letGo(c);
  const log = clamp(at, ...stripOf());
  if (c.view === 'zoom') {
    if (!c.ready) return;
    Object.assign(c, { t: whenAt(log), runs: false, over: false });
    scene.camera.go(view('home', 0, zoomPose(log)), { seconds: 0, ms: time.ms });
    return changed();
  }
  if (!scene.camera.flying) scene.camera.circle(0, clamp(10 ** log, ...reach()));
}
/** How near and how far one can go, in km. */
export function reach() {
  const c = state.galaxies,
    { focus } = scene.camera.view;
  if (focus === 'deep:home') return [c?.view === 'zoom' ? 1.2e4 : 0.9 * IN, MOST];
  return [Math.max(0.6 * (c?.g?.wide ?? 0), (c?.place?.size ?? 0) * 0.02, 0.02) * MLY, MOST];
}
/** What the clock says: how far away we are. */
export function galaxyClock() {
  const c = state.galaxies;
  if (!c || c.waiting) return null;
  if (c.view === 'slice') return { at: c.at, text: Math.abs(c.at) < 1 ? 'Through our own place' : `${farAway(Math.abs(c.at))} ${c.at > 0 ? 'north' : 'south'} of us` };
  const { dist } = scene.camera.view;
  return { at: clamp(Math.log10(dist), ...stripOf()), text: `${howFar(dist)} away` };
}
export const howFar = km => (km < 0.5 * LY ? distance(km) : farAway(round3(km / MLY)));
const round3 = x => Number(x.toPrecision(x < 1e-3 ? 2 : 3));

onChange(() => {
  const c = state.galaxies;
  if (!c) return;
  const button = $('.play');
  button.hidden = !!c.waiting || (c.view === 'zoom' && !c.ready);
  button.textContent = c.runs ? 'Stop' : c.view === 'zoom' && c.over ? 'Again' : c.view === 'photos' && scene.calm ? 'Next' : ['zoom', 'slice', 'photos'].includes(c.view) ? 'Play' : 'Zoom from the Earth';
});

// --- What the visitor does ----------------------------------------------------------------------------------------------------------

/** For what there is to see: on a phone, the card would cover it. */
const seeing =
  act =>
  (...of) => {
    if (narrow()) openCard(false);
    act(...of);
  };
export const ON_GALAXIES = {
  open: what => choose({ galaxy: what }),
  play: () => pressGalaxies(),
  /** A stage of the way out, by its place in the list. */
  to: seeing(i => {
    const c = state.galaxies,
      [t] = known.about.galaxies.ZOOM[i];
    if (!c.ready) return;
    Object.assign(c, { t: Math.max(0, t - 0.6), runs: !scene.calm, over: false });
    if (scene.calm) scene.camera.go(view('home', 0, zoomPose(wayOut().along(t))), { seconds: 0, ms: time.ms });
    changed();
  }),
  /** Along the strip of the slice to where something is. */
  cut: seeing(at => {
    setSlice(+at);
    changed();
  }),
  /** Look at the one that is open the way we see it from here, from the side, or from straight above. */
  side: seeing(side => {
    const c = state.galaxies,
      { camera } = scene,
      home = oneView(c),
      { back } = camera.pose(time.ms);
    letGo(c);
    if (side === 'home') return fly(home, 2.6);
    fly({ ...home, dist: Math.min(camera.view.dist, home.dist * 1.2), up: `deep:${c.id}`, lon: anglesOf(scene.galaxies.stand(c.i), unit(back)).lon, lat: side === 'above' ? 88 : 3 }, 2.6);
  }),
  /** Stand back, to see what is around it. */
  around: seeing(() => {
    letGo(state.galaxies);
    fly(view(state.galaxies.id, 60 * MLY, { lon: scene.camera.view.lon, lat: scene.camera.view.lat, up: scene.camera.view.up }), 3.4);
  }),
  /** More of the photos in the list. */
  more() {
    files.shown += 48;
    changed();
  },
  /** The place in our sky where it is, in real photos of it. */
  sky() {
    const c = state.galaxies,
      { place: p } = c,
      { ra, dec } = c.g ?? toSky(unit(p?.at ?? scene.galaxies.placeOf(c.id))),
      name = p?.name ?? titleOf(c),
      across = c.g ? c.g.wide / c.g.far : p ? (1.4 * p.size) / len(p.at) : 0;
    choose({ spot: (!p && spotAt(ra, dec, name)) || { ra, dec, dir: fromSky(ra, dec), name, fov: clamp(across * DEG * (p ? 1 : 4), 0.12, 40) } });
  },
};
/** Whether the one that is open is drawn as a disk or a ball, and not only as a dot. */
export const isShaped = c => c.g?.kind !== 'globular' && c.g?.wide > 1e-3;
/** What the one that is open is called. */
export const titleOf = c => (c.quasar ? c.quasar[0] : c.i !== undefined ? (nameOf(c.i) ?? 'A galaxy without a name') : 'A galaxy without a name');
