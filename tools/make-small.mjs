// Makes the small worlds you can look at up close, out of the shapes, maps and catalogs of Celestia
// (https://github.com/CelestiaProject/CelestiaContent): site/models/<key>-2.bin for each, all of them side by side in site/models/row-2.bin,
// and what there is to know about them in site/data/small.json. Where a world is comes from the list of the Minor Planet Center
// (https://www.minorplanetcenter.net/iau/MPCORB/MPCORB.DAT), if that is newer.
//
// It needs some packages that the site itself does without. In a folder of your own:
//   npm install meshoptimizer sharp
//   node …/afar/tools/make-small.mjs …/CelestiaContent …/MPCORB.DAT [key …]
// With keys, it only makes the files of those worlds. "row" stands for the two files with all of them.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { SMALL } from './small.mjs';
import { readCatalog, readShape } from './celestia.mjs';
import { bundle, keeper, pack, round } from './pack.mjs';
import { openness } from './openness.mjs';
import { fileOf } from '../site/js/model.js';
import { RAD, DEG, TAU, add, sub, mul, dot, cross, unit, len, times, transpose, apply, rotX, rotZ } from '../site/js/math.js';

const near = createRequire(path.join(process.cwd(), 'here.js')),
  need = async name => {
    const m = await import(pathToFileURL(near.resolve(name)));
    return m.default && Object.keys(m).length < 3 ? m.default : m;
  };
const { MeshoptSimplifier, MeshoptEncoder } = await need('meshoptimizer'),
  sharp = await need('sharp');
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const here = path.dirname(fileURLToPath(import.meta.url)),
  site = path.join(here, '../site'),
  [root, orbits, ...keys] = process.argv.slice(2);

const AU = 149597870.7,
  DAY = 864e5,
  /** Noon on 1 January 2000, which is where the catalogs count from, as a Julian day and in ms. */
  NOON = 2451545,
  dayOf = jd => jd - NOON,
  /** From axes along the Earth's path to those along its equator. */
  ECLIPTIC = rotX(23.4392911 * RAD),
  STRAIGHT = rotX(0),
  LIGHTEST = 0.35, // how bright a map is on average, out of 1
  SMALL_MAP = 512; // how many pixels across the maps in the row are

const catalog = new Map(['asteroids', 'comets', 'dwarfplanets', 'minormoons', 'solarsys', 'outersys'].flatMap(f => [...readCatalog(path.join(root, 'data', `${f}.ssc`))])),
  /** What the catalogs say about a world. Where that has changed at some point, take the latest. */
  bodyOf = key => {
    const o = SMALL[key].of ? (catalog.get(SMALL[key].of) ?? fail(`No ${SMALL[key].of} in the catalogs`)) : OWN[key];
    return { ...o, ...o.Timeline?.at(-1) };
  },
  /** Craters, boulders and the like that have names: name, longitude, latitude, size in km, and the short name of what it is. */
  places = new Map();
for (const f of ['asteroids', 'dwarfplanets', 'marsmoons', 'jupitermoons', 'saturnmoons', 'uranusmoons', 'neptunemoons'])
  for (const { names, of, LongLat, Size, Type } of readCatalog(path.join(root, 'data', `${f}_locs.ssc`)).values()) {
    const key = of.split('/').pop().toLowerCase(),
      name = names[0] === names[0].toUpperCase() ? names[0].toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase()) : names[0];
    if (SMALL[key] && LongLat) (places.get(key) ?? places.set(key, []).get(key)).push([name.replaceAll("'", '’'), ...LongLat.slice(0, 2).map(v => round(v, 2)), Size, Type]);
  }
function fail(why) {
  throw new Error(why);
}

/**
 * What is not in the catalogs. Apophis: how it tumbles is from Lee and others (2022, A&A 661, L3), its size and how dark it is from Brozović
 * and others (2018, Icarus 300, 115).
 */
const OWN = {
  apophis: {
    of: 'Sol',
    GeomAlbedo: 0.35,
    Color: [0.62, 0.59, 0.53],
    BodyFrame: { TwoVector: { Primary: { Axis: 'x', ConstantVector: { Vector: [0.0868, -0.9924, 0.0868], Frame: { EclipticJ2000: {} } } }, Secondary: { Axis: 'z', ConstantVector: { Vector: [0.0076, -0.0868, -0.9962], Frame: { EclipticJ2000: {} } } } } },
    PrecessingRotation: { Epoch: 2456284.676388, Period: -264.178, Inclination: 37, AscendingNode: 183, MeridianAngle: 3, PrecessionPeriod: -27.38547, 'PrecessionPeriod<>': 'h' },
  },
};

/**
 * Hyperion's path is worked out from a long formula in Celestia. This one is from JPL's mean elements (https://ssd.jpl.nasa.gov/sats/elem),
 * taken to the start of 2027: the long axis of its path turns backward once in 20.8 years. Over some years, it is right to a few degrees.
 */
const HYPERION = { Epoch: NOON + 9862, Period: 21.276658, SemiMajorAxis: 1481500, Eccentricity: 0.105, Inclination: 0.6, AscendingNode: 49.4, LongOfPericenter: 195.1, MeanLongitude: (64 + (360 / 21.276658) * 9862) % 360 };

// --- How each of them turns, and where it goes --------------------------------------------------------------------------------------

/** A frame of the catalog, as rows that turn its axes into ours. `planet` is what its moons count from if nothing is said. */
function frameOf(frame, planet) {
  if (!frame) return planet;
  if (frame.EquatorJ2000) return STRAIGHT;
  if (frame.EclipticJ2000) return ECLIPTIC;
  const { Primary, Secondary } = frame.TwoVector,
    way = side => apply(frameOf(side.ConstantVector.Frame), side.ConstantVector.Vector);
  if (Primary.Axis !== 'x' || Secondary.Axis !== 'z') fail('Unknown axes');
  const x = unit(way(Primary)),
    y = unit(cross(way(Secondary), x));
  return transpose([x, y, cross(x, y)]);
}
/** The equator of a planet, which its moons count from. North is the end that it turns around to the right. */
function equatorOf(name) {
  const known = { Neptune: [299.36, 43.46], Mars: [317.68, 52.89] }[name.split('/').pop()];
  if (known) return tilted(STRAIGHT, known[0] + 90, 90 - known[1]);
  const o = catalog.get(name);
  return tilted(frameOf(o.BodyFrame, ECLIPTIC), o.UniformRotation.AscendingNode, o.UniformRotation.Inclination);
}
const tilted = (frame, node, tilt) => times(frame, times(rotZ(node * RAD), rotX(tilt * RAD))),
  flat = m => round(m.flat(), 7),
  short = v => +v.toPrecision(5),
  /** A time in days, of whatever the catalog counts in. */
  daysOf = (o, name, usual) => (o[name] * 1) / { d: 1, h: 24, min: 1440, y: 1 / 365.25 }[o[`${name}<>`] ?? usual];

/** Its path: `size` in km, `e`, where along it is on day 0 and how far it moves in a day, both in turns, and the two axes of the ellipse. */
function pathOf(o, frame, usual) {
  const e = o.EllipticalOrbit,
    days = daysOf(e, 'Period', usual),
    node = e.AscendingNode ?? 0,
    peri = e.ArgOfPericenter ?? (e.LongOfPericenter ?? 0) - (e.LongOfPericenter === undefined ? 0 : node),
    mean = e.MeanAnomaly ?? (e.MeanLongitude === undefined ? 0 : e.MeanLongitude - peri - node);
  return along({ size: e.SemiMajorAxis * (usual === 'y' ? AU : 1), e: e.Eccentricity ?? 0, days, node, peri, tilt: e.Inclination ?? 0, mean, epoch: dayOf(e.Epoch ?? NOON) }, frame);
}
function along({ size, e, days, node, peri, tilt, mean, epoch }, frame) {
  const m = times(tilted(frame, node, tilt), rotZ(peri * RAD)),
    axes = transpose(m);
  return { size: +size.toPrecision(9), e: round(e, 7), pace: +(1 / days).toPrecision(12), start: round((((mean / 360 - epoch / days) % 1) + 1) % 1, 7), near: round(axes[0], 7), on: round(axes[1], 7), epoch };
}
/** Where on its path something is, for checks. */
function spotOn(p, day) {
  const mean = (p.start + p.pace * day) * TAU;
  let E = mean;
  for (let i = 0; i < 50; i++) E -= (E - p.e * Math.sin(E) - mean) / (1 - p.e * Math.cos(E));
  return add(mul(p.near, p.size * (Math.cos(E) - p.e)), mul(p.on, p.size * Math.sqrt(1 - p.e ** 2) * Math.sin(E)));
}

/** How it turns: its axes as they are on day 0, and how far it turns in a day. A few also wobble, which takes a second turn. */
function turnOf(o, planet) {
  const r = o.UniformRotation ?? o.PrecessingRotation,
    frame = frameOf(o.BodyFrame, planet ?? ECLIPTIC);
  if (!r?.Period) return { held: true };
  const epoch = dayOf(r.Epoch ?? NOON),
    back = (start, days) => (((start / 360 - epoch / days) % 1) + 1) % 1,
    days = daysOf(r, 'Period', 'h'),
    spin = { pace: +(1 / days).toPrecision(12), start: round(back(r.MeridianAngle ?? 0, days), 6) };
  if (!r.PrecessionPeriod) return { axes: flat(tilted(frame, r.AscendingNode ?? 0, r.Inclination ?? 0)), ...spin };
  const slow = -daysOf(r, 'PrecessionPeriod', 'y');
  return { axes: flat(frame), ...spin, wobble: { tilt: r.Inclination ?? 0, pace: +(1 / slow).toPrecision(12), start: round(back(r.AscendingNode ?? 0, slow), 6) } };
}

/** The number that an asteroid has. Moons and comets have none, and neither have asteroids whose path is not known well enough. */
const numberOf = s => s.number ?? (s.beside ? null : +(s.of.match(/^Sol\/\(?(\d+)\)? (?![A-Z]{2}\d)/)?.[1] ?? 0) || null);
/** The newest path of an asteroid: { epoch, … }, from the list of the Minor Planet Center. For a comet, from the list that the site has already. */
async function newer() {
  const packed = n => (n < 1e5 ? String(n).padStart(5, '0') : '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'[Math.floor(n / 1e4)] + String(n % 1e4).padStart(4, '0')),
    wanted = new Map();
  for (const [key, s] of Object.entries(SMALL)) {
    const number = numberOf(s);
    if (number) wanted.set(packed(number), key);
    else if (s.mpc) wanted.set(s.mpc, key);
  }
  const found = {},
    comets = new Map(JSON.parse(readFileSync(path.join(site, 'data/comets.json'))).comets.map(c => [c[0].split('/')[0], c]));
  for (const key of ['67p', 'halley']) {
    const [, q, e, tilt, peri, node, tp] = comets.get(key === 'halley' ? '1P' : '67P'),
      size = q / (1 - e);
    found[key] = { epoch: tp - 10957.5, mean: 0, peri, node, tilt, e, days: 365.2568983 * size ** 1.5, size: size * AU };
  }
  const lines = createInterface({ input: createReadStream(orbits, 'latin1') });
  for await (const line of lines) {
    const key = wanted.get(line.slice(0, 7).trim());
    if (!key || line[7] !== ' ') continue;
    const at = (a, b) => +line.slice(a - 1, b),
      [century, year, month, day] = [parseInt(line[20], 36), +line.slice(21, 23), parseInt(line[23], 36), parseInt(line[24], 36)],
      epoch = (Date.UTC(century * 100 + year, month - 1, day) - Date.UTC(2000, 0, 1, 12)) / DAY;
    if (!at(81, 91)) continue; // the header
    found[key] = { epoch, mean: at(27, 35), peri: at(38, 46), node: at(49, 57), tilt: at(60, 68), e: at(71, 79), days: 360 / at(81, 91), size: at(93, 103) * AU };
  }
  return found;
}

// --- Shapes ------------------------------------------------------------------------------------------------------------------------

/** A shape in kilometers and in the axes of its world: x where longitude 0 is, z north. */
async function shapeOf(key) {
  const s = SMALL[key],
    o = bodyOf(key);
  if (s.ball) return raised(ball(o.SemiAxes, 7), await heightsOf(path.join(root, 'textures/hires', o.NormalMap.replace('.*', '.png'))));
  const raw = s.file ? readObj(path.join(here, `${s.file}.obj`)) : readShape(path.join(root, 'models', o.Mesh)),
    n = raw.at.length / 3,
    at = new Float64Array(n * 3),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i++) {
    low[i % 3] = Math.min(low[i % 3], raw.at[i]);
    high[i % 3] = Math.max(high[i % 3], raw.at[i]);
  }
  const aside = o.MeshCenter ?? [0, 0, 0],
    middle = s.file || key === 'phoebe' ? [0, 0, 0] : low.map((v, k) => (v + high[k]) / 2 + aside[k]),
    turned = o.Orientation && transpose(about(o.Orientation.slice(1), o.Orientation[0] * RAD));
  for (let i = 0; i < n; i++) {
    let p = mul(sub([raw.at[i * 3], raw.at[i * 3 + 1], raw.at[i * 3 + 2]], middle), s.times ?? 1);
    if (turned) p = apply(turned, p);
    at.set(s.file ? p : [-p[0], p[2], p[1]], i * 3);
  }
  return { at, spot: raw.spot, index: raw.index };
}
/** Turning around an axis, as rows. */
function about(axis, angle) {
  const [x, y, z] = unit(axis),
    [c, s] = [Math.cos(angle), Math.sin(angle)],
    d = 1 - c;
  return [
    [c + x * x * d, x * y * d - z * s, x * z * d + y * s],
    [y * x * d + z * s, c + y * y * d, y * z * d - x * s],
    [z * x * d - y * s, z * y * d + x * s, c + z * z * d],
  ];
}
function readObj(file) {
  const at = [],
    index = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [what, ...rest] = line.trim().split(/\s+/);
    if (what === 'v') at.push(...rest.slice(0, 3).map(Number));
    if (what === 'f') index.push(...rest.slice(0, 3).map(v => parseInt(v, 10) - 1));
  }
  return { at: Float64Array.from(at), spot: new Float64Array((at.length / 3) * 2), index: Uint32Array.from(index) };
}
/** A ball, or one that is a little flat. Each round makes four triangles out of every one. */
function ball(axes, rounds) {
  const t = (1 + Math.sqrt(5)) / 2,
    at = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit); // prettier-ignore
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]; // prettier-ignore
  for (let round = 0; round < rounds; round++) {
    const known = new Map(),
      half = (a, b) => {
        const k = a < b ? a * 1e6 + b : b * 1e6 + a;
        return known.get(k) ?? known.set(k, at.push(unit(add(at[a], at[b]))) - 1).get(k);
      };
    faces = faces.flatMap(([a, b, c]) => {
      const [d, e, f] = [half(a, b), half(b, c), half(c, a)];
      return [[a, d, f], [b, e, d], [c, f, e], [d, e, f]]; // prettier-ignore
    });
  }
  return { at: Float64Array.from(at.flatMap(p => p.map((v, k) => v * axes[k]))), spot: new Float64Array(at.length * 2), index: Uint32Array.from(faces.flat()) };
}

/** Put hills and valleys on a ball. */
function raised({ at, spot, index }, height) {
  const up = new Float64Array(at.length);
  for (let i = 0; i < at.length; i += 3) {
    const p = [at[i], at[i + 1], at[i + 2]];
    up.set(mul(p, 1 + height(...spotOf(p))), i);
  }
  return { at: up, spot, index };
}
/**
 * How high the ground is, worked out from a map of which way it leans (red to the east, green to the south, blue up). Gives a function from a
 * spot on the map to the height there, in parts of the radius. We look for the heights that lean as the map says, or as close to it as any can:
 * that is Poisson's equation on a ball. Around the ball, everything is a sum of waves, and for each wave there is one line of numbers from pole to
 * pole, where each only depends on its two neighbors.
 */
async function heightsOf(file) {
  const W = 1024,
    H = W / 2,
    data = await sharp(file).removeAlpha().resize({ width: W, height: H, fit: 'fill' }).raw().toBuffer(),
    [step, tall] = [TAU / W, Math.PI / H],
    line = () => [new Float64Array(W), new Float64Array(W)],
    east = Array.from({ length: H }, line),
    north = Array.from({ length: H }, line),
    mean = [0, 1].map(k => data.reduce((n, v, i) => (i % 3 === k ? n + v : n), 0) / (W * H)),
    around = j => Math.cos((0.5 - j / H) * Math.PI); // how long the way around is there
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const [r, g, b] = [0, 1, 2].map(k => data[(j * W + i) * 3 + k]),
        up = Math.max(0.2, (b / 255) * 2 - 1) * 127.5;
      east[j][0][i] = (mean[0] - r) / up;
      north[j][0][i] = (g - mean[1]) / up;
    }
    waves(...east[j]);
    waves(...north[j]);
  }
  const high = Array.from({ length: H }, line);
  for (let m = 1; m < H; m++) {
    const [below, on, above, want] = [new Float64Array(H), new Float64Array(H), new Float64Array(H), [new Float64Array(H), new Float64Array(H)]];
    for (let j = 0; j < H; j++) {
      const [a, c] = [j ? around(j) / tall ** 2 : 0, j < H - 1 ? around(j + 1) / tall ** 2 : 0],
        lean = (k, d) => 0.5 * (north[d - 1][k][m] + north[d][k][m]);
      [below[j], above[j], on[j]] = [a, c, -(a + c) - (m * m) / around(j + 0.5)];
      for (const k of [0, 1]) want[k][j] = (k ? 1 : -1) * m * east[j][1 - k][m] + (j ? (around(j) * lean(k, j)) / tall : 0) - (j < H - 1 ? (around(j + 1) * lean(k, j + 1)) / tall : 0);
    }
    for (let j = 1; j < H; j++) {
      const q = below[j] / on[j - 1];
      on[j] -= q * above[j - 1];
      for (const k of [0, 1]) want[k][j] -= q * want[k][j - 1];
    }
    for (const k of [0, 1])
      for (let j = H - 1; j >= 0; j--) {
        const v = (want[k][j] - (j < H - 1 ? above[j] * high[j + 1][k][m] : 0)) / on[j];
        high[j][k][m] = v;
        high[j][k][W - m] = k ? -v : v;
      }
  }
  // The rest, how high each circle around the pole is on average, is a simple sum.
  let sum = 0;
  for (let j = 0; j < H; j++) {
    if (j) sum -= (0.5 * (north[j - 1][0][0] + north[j][0][0]) * tall);
    high[j][0][0] = sum;
  }
  for (const row of high) waves(row[1], row[0]); // back again: the same with the two parts exchanged
  let [all, share] = [0, 0];
  high.forEach((row, j) => {
    for (const v of row[0]) all += (v / W) * around(j + 0.5);
    share += W * around(j + 0.5);
  });
  return (u, v) => {
    const x = u * W - 0.5,
      y = Math.min(H - 1.001, Math.max(0, v * H - 0.5)),
      [i, j] = [Math.floor(x), Math.floor(y)],
      at = (a, b) => high[b][0][(a + W) % W] / W - all / share;
    return mix2(mix2(at(i, j), at(i + 1, j), x - i), mix2(at(i, j + 1), at(i + 1, j + 1), x - i), y - j);
  };
}
const mix2 = (a, b, t) => a + (b - a) * t;
/** Take a line of numbers apart into waves, in place (a fast Fourier transform). Its length has to be a power of two. */
function waves(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  for (let size = 2; size <= n; size *= 2)
    for (let k = 0; k < size / 2; k++) {
      const [c, s] = [Math.cos((-TAU * k) / size), Math.sin((-TAU * k) / size)];
      for (let a = k; a < n; a += size) {
        const b = a + size / 2,
          [x, y] = [re[b] * c - im[b] * s, re[b] * s + im[b] * c];
        [re[b], im[b], re[a], im[a]] = [re[a] - x, im[a] - y, re[a] + x, im[a] + y];
      }
    }
}

/** Corners in the same place become one. */
function weld({ at, index }) {
  const known = new Map(),
    keep = [],
    to = new Uint32Array(at.length / 3);
  let most = 0;
  for (const v of at) most = Math.max(most, Math.abs(v));
  const fine = 4e6 / most;
  for (let i = 0; i < to.length; i++) {
    const p = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
      k = p.map(v => Math.round(v * fine)).join();
    if (!known.has(k)) known.set(k, keep.push(p) - 1);
    to[i] = known.get(k);
  }
  const list = [];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [to[index[t]], to[index[t + 1]], to[index[t + 2]]];
    if (a !== b && b !== c && c !== a) list.push(a, b, c);
  }
  return { at: Float64Array.from(keep.flat()), index: Uint32Array.from(list) };
}
const corner = (at, i) => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
/** Which way the ground faces at each corner. */
function normals({ at, index }) {
  const up = new Float64Array(at.length);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => corner(at, index[t + k])),
      n = cross(sub(b, a), sub(c, a));
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) up[index[t + k] * 3 + j] += n[j];
  }
  for (let i = 0; i < up.length; i += 3) up.set(unit([up[i], up[i + 1], up[i + 2]]), i);
  return up;
}
/** Its volume, the middle of its mass if it is the same all through, and how hard it is to turn around each of its axes. */
function weigh({ at, index }) {
  let volume = 0,
    middle = [0, 0, 0];
  const S = [0, 1, 2].map(() => [0, 0, 0]);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => corner(at, index[t + k])),
      v = dot(a, cross(b, c)) / 6,
      m = add(a, add(b, c));
    volume += v;
    middle = add(middle, mul(m, v / 4));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] += (v / 20) * (a[i] * a[j] + b[i] * b[j] + c[i] * c[j] + m[i] * m[j]);
  }
  middle = mul(middle, 1 / volume);
  const trace = S[0][0] + S[1][1] + S[2][2],
    hard = S.map((row, i) => row.map((v, j) => ((i === j ? trace : 0) - v) / volume));
  return { volume, middle, hard };
}
/** Shapes with few corners get rounder ones between them (after Boubekeur and Alexa, 2008): the old corners stay where they are. */
function rounder({ at, index }) {
  const up = normals({ at, index }),
    all = Array.from(at),
    known = new Map(),
    n = at.length / 3,
    half = (a, b) => {
      const k = a < b ? a * n + b : b * n + a;
      if (known.has(k)) return known.get(k);
      const [p, q] = [corner(at, a), corner(at, b)],
        m = mul(add(p, q), 0.5),
        onto = (r, u) => sub(m, mul(u, dot(sub(m, r), u))),
        to = mul(add(onto(p, corner(up, a)), onto(q, corner(up, b))), 0.5),
        r = add(mul(m, 0.4), mul(to, 0.6)),
        i = all.length / 3;
      all.push(...r);
      known.set(k, i);
      return i;
    },
    list = [];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]],
      [d, e, f] = [half(a, b), half(b, c), half(c, a)];
    list.push(a, d, f, b, e, d, c, f, e, d, e, f);
  }
  return { at: Float64Array.from(all), index: Uint32Array.from(list) };
}

/**
 * Take away spikes and holes that are a single corner wide, and leave everything larger as it is (Taubin, 1995): move every corner toward the middle
 * of its neighbors, and then a little farther back again.
 */
function calm({ at, index }, rounds) {
  const near = Array.from({ length: at.length / 3 }, () => new Set());
  for (let t = 0; t < index.length; t += 3)
    for (const [i, j] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ]) {
      near[index[t + i]].add(index[t + j]);
      near[index[t + j]].add(index[t + i]);
    }
  let now = at;
  for (const by of Array.from({ length: rounds }, () => [0.45, -0.47]).flat()) {
    const next = new Float64Array(now.length);
    near.forEach((others, i) => {
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const j of others) sum += now[j * 3 + k];
        next[i * 3 + k] = now[i * 3 + k] + (others.size ? (sum / others.size - now[i * 3 + k]) * by : 0);
      }
    });
    now = next;
  }
  return { at: now, index };
}

/** Leave out triangles until only so many are left, but none that would move the ground by more than `error` of its whole size. */
function lighter({ at, up, index }, triangles, error) {
  if (index.length <= triangles * 3) return ordered({ at, up, index });
  const pos = Float32Array.from(at),
    [list] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, Float32Array.from(up), 3, [0.3, 0.3, 0.3], null, triangles * 3, error, []);
  return ordered({ at, up, index: list });
}
/** In an order that is quick to draw, without corners that nothing uses. */
function ordered({ at, up, index }) {
  const used = [...new Set(index)],
    small = new Map(used.map((v, i) => [v, i])),
    own = Uint32Array.from(index, v => small.get(v)),
    [remap] = MeshoptEncoder.reorderMesh(own, true, false),
    pos = new Float32Array(used.length * 3),
    nor = new Float32Array(used.length * 3);
  used.forEach((v, i) => {
    for (let k = 0; k < 3; k++) {
      pos[remap[i] * 3 + k] = at[v * 3 + k];
      nor[remap[i] * 3 + k] = up[v * 3 + k];
    }
  });
  return { pos, nor, joint: new Uint8Array(used.length), index: own };
}

// --- Maps --------------------------------------------------------------------------------------------------------------------------

/** The map of a world, in light: { wide, high, light (one number for each spot), tint }. Nothing if there is none. */
async function mapOf(key, shape) {
  const s = SMALL[key],
    name = bodyOf(key).Texture?.replace(/\.\w+$|\.\*$/, '');
  if (!name || name === 'asteroid' || name === 'icy') return null;
  const file = ['hires', 'medres', 'lores'].map(d => path.join(root, 'textures', d, `${name}.jpg`)).find(existsSync) ?? fail(`No map called ${name}`),
    { data, info } = await sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }),
    { width: wide, height: high, channels } = info,
    bend = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2),
    light = new Float32Array(wide * high),
    sum = [0, 0, 0];
  let all = 0;
  for (let y = 0; y < high; y++) {
    const share = Math.cos(((y + 0.5) / high - 0.5) * Math.PI);
    for (let x = 0; x < wide; x++) {
      const i = (y * wide + x) * channels,
        rgb = [0, 1, 2].map(k => bend[data[i + (channels > 2 ? k : 0)]]);
      light[y * wide + x] = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
      for (let k = 0; k < 3; k++) sum[k] += rgb[k] * share;
      all += share;
    }
  }
  const map = { wide, high, light, tint: sum.map(v => v / all) };
  if (s.turned) map.light = redrawn(map, shape);
  // How bright it is on average, going by the ground there is rather than by the paper.
  const { at, index } = shape;
  let ground = 0,
    bright = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => corner(at, index[t + k])),
      area = len(cross(sub(b, a), sub(c, a))),
      [u, v] = spotOf(add(a, add(b, c)));
    ground += area;
    bright += area * map.light[Math.min(high - 1, Math.floor(v * high)) * wide + (Math.floor(u * wide) % wide)];
  }
  map.mean = bright / ground;
  return map;
}
/** Where a direction is on a map: longitude 0 in the middle, north at the top. Both from 0 to 1. */
const spotOf = p => [(Math.atan2(p[1], p[0]) / TAU + 1.5) % 1, 0.5 - Math.asin(p[2] / len(p)) / Math.PI];
/** Draw a map again by longitude and latitude: go over all of the ground, and take each spot of it to its new place. */
function redrawn({ wide, high, light }, { at, spot, index }) {
  const sum = new Float32Array(wide * high),
    count = new Float32Array(wide * high),
    look = (u, v) => {
      const x = (((u % 1) + 1) % 1) * wide - 0.5,
        y = Math.min(high - 1.001, Math.max(0, v * high - 0.5)),
        [i, j] = [Math.floor(x), Math.floor(y)],
        [f, g] = [x - i, y - j],
        at = (a, b) => light[b * wide + ((a + wide) % wide)];
      return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
    };
  for (let t = 0; t < index.length; t += 3) {
    const P = [0, 1, 2].map(k => corner(at, index[t + k])),
      T = [0, 1, 2].map(k => [spot[index[t + k] * 2], spot[index[t + k] * 2 + 1]]);
    for (const k of [1, 2]) T[k][0] -= Math.round(T[k][0] - T[0][0]); // across the edge of the old map
    const U = P.map(unit),
      size = Math.max(len(sub(U[0], U[1])), len(sub(U[1], U[2])), len(sub(U[2], U[0]))),
      n = Math.max(2, Math.ceil((size / TAU) * wide * 2.2));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n - i; j++) {
        const [b, c] = [(i + 1 / 3) / n, (j + 1 / 3) / n],
          a = 1 - b - c,
          p = add(mul(P[0], a), add(mul(P[1], b), mul(P[2], c))),
          [u, v] = spotOf(p),
          to = Math.min(high - 1, Math.floor(v * high)) * wide + (Math.floor(u * wide) % wide);
        sum[to] += look(a * T[0][0] + b * T[1][0] + c * T[2][0], a * T[0][1] + b * T[1][1] + c * T[2][1]);
        count[to]++;
      }
  }
  // Near the poles a map has many more spots than there is ground. They take what is next to them.
  const out = Float32Array.from(sum, (v, i) => (count[i] ? v / count[i] : -1));
  for (let more = true, rounds = 0; more && rounds < wide; rounds++) {
    more = false;
    const old = out.slice();
    for (let y = 0; y < high; y++)
      for (let x = 0; x < wide; x++) {
        if (old[y * wide + x] >= 0) continue;
        let [s, c] = [0, 0];
        for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const v = y + j < 0 || y + j >= high ? -1 : old[(y + j) * wide + ((x + i + wide) % wide)];
          if (v >= 0) [s, c] = [s + v, c + 1];
        }
        if (c) out[y * wide + x] = s / c;
        else more = true;
      }
  }
  return out;
}
/** A map as a gray picture. */
function gray({ wide, high, light, mean }, size) {
  const data = Buffer.alloc(wide * high);
  for (let i = 0; i < data.length; i++) data[i] = Math.min(255, Math.round(255 * ((light[i] / mean) * LIGHTEST) ** (1 / 2.2)));
  const s = sharp(data, { raw: { width: wide, height: high, channels: 1 } });
  return size < wide ? s.resize({ width: size, height: size / 2, kernel: 'lanczos3', fit: 'fill' }) : s;
}
const webp = (picture, quality) => picture.toColourspace('b-w').webp({ quality, effort: 6 }).toBuffer();

// --- All of it ---------------------------------------------------------------------------------------------------------------------

/** One world. Gives back what goes into the row and the list. */
async function make(key, whole) {
  const began = Date.now(),
    s = SMALL[key],
    o = bodyOf(key),
    raw = await shapeOf(key),
    map = await mapOf(key, raw);
  let g = weld(raw);
  const corners = g.index.length / 3;
  while (g.index.length / 3 < 9000) g = rounder(g);
  if (corners > 2e4) g = calm(g, s.calm ?? 1);
  const { volume, middle, hard } = weigh(g),
    r = Math.cbrt((Math.abs(volume) * 3) / (4 * Math.PI)),
    shape = { ...g, up: normals(g) };
  if (volume < 0) fail(`${key} is inside out`);
  let radius = 0,
    wide = 0;
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < g.at.length; i += 3) {
    const p = corner(g.at, i / 3);
    radius = Math.max(radius, len(p));
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k], p[k]);
      high[k] = Math.max(high[k], p[k]);
      wide = Math.max(wide, Math.abs(p[k]));
    }
  }
  const about = { r, radius, wide, size: high.map((v, k) => v - low[k]), low, high },
    rows = lighter(shape, 2600, 0.03),
    packed = async g => ({ ...(await pack(g, [0, 0, 0], radius, wide)) });
  let bytes = 0;
  if (whole) {
    const { pieces, keep } = keeper(),
      [rough, fine] = [await packed(lighter(shape, 5000, 0.01)), await packed(lighter(shape, s.triangles ?? 50e3, 0.0004))],
      head = { shapes: [rough, fine].map(({ n, triangles, data }) => ({ n, triangles, at: keep(data) })), radius: +radius.toPrecision(7), wide: +wide.toPrecision(7) };
    if (map) {
      head.map = keep(await webp(gray(map, 2048), 80));
      if (map.wide > 2048) head.fine = keep(await webp(gray(map, map.wide), 74));
      head.across = map.wide;
    }
    const file = bundle(head, pieces);
    await mkdir(path.join(site, 'models'), { recursive: true });
    await writeFile(path.join(site, fileOf(key)), file);
    bytes = file.length;
    console.log(
      `${key.padEnd(14)} ${corners} to ${head.shapes.map(h => h.triangles).join(' and ')} triangles, ${(bytes / 1024) | 0} KB: ${pieces.map(p => (p.length / 1024) | 0).join(' + ')}, map ${map?.wide ?? 'none'}, ${((Date.now() - began) / 1000).toFixed(0)} s`,
    );
  }
  // Around its shortest axis it is hardest to turn, and that is the one that it turns around, unless it tumbles.
  const lean = Math.acos(Math.min(1, Math.abs(unit(hardest(hard))[2]))) * DEG;
  if (process.env.LIST || !whole)
    console.log(
      `${key.padEnd(14)} ${about.size.map(v => +v.toPrecision(4)).join(' x ')} km, mean ${(2 * r).toPrecision(4)} km across, catalog ${o.Radius ?? '-'}, middle off by ${(len(middle) / r).toFixed(3)}, leans ${lean.toFixed(1)}°${o.Mass ? `, ${(o.Mass / (volume * 1e12)).toFixed(2)} g/cm³ (catalog ${o.Density ?? '-'})` : ''}`,
    );
  return { key, s, o, about, rows: { ...rows, radius, wide }, map };
}
/** The axis that something is hardest to turn around: multiply any other by how hard it is often enough, and it ends up there. */
function hardest(m) {
  let v = [0.3, 0.4, 0.86];
  for (let i = 0; i < 400; i++) v = unit(apply(m, v));
  return v;
}

const names = Object.keys(SMALL),
  wanted = keys.filter(k => k !== 'row');
for (const k of wanted) SMALL[k] ?? fail(`Nothing is called ${k}`);
if (wanted.length || !keys.length) for (const key of wanted.length ? wanted : names) await make(key, !process.env.LOOK);
if (!keys.length || keys.includes('row')) await makeRow();

/** All of them side by side, from small to large, each as a rough shape with a small map. And the list of what there is to know about them. */
async function makeRow() {
  const known = await newer(),
    worlds = [];
  for (const key of names) worlds.push(await make(key, false));
  worlds.sort((a, b) => a.about.r - b.about.r);
  const total = worlds.reduce((n, { rows }) => n + rows.joint.length, 0),
    all = { pos: new Float32Array(total * 3), nor: new Float32Array(total * 3), joint: new Uint8Array(total), index: [] },
    seen = new Float32Array(total),
    maps = [],
    list = [];
  let base = 0;
  for (const w of worlds) {
    const { rows, about, map } = w,
      { radius, wide } = rows,
      first = all.index.length,
      sky = await openness(rows, [0, 0, 0], radius);
    const { sides, from } = sidesOf(rows),
      askew = sides[0] > Math.max(...about.size) * 1.04, // its long way is not along any of the axes that the shape came with
      { long, line } = outlineOf(rows, askew ? [from] : undefined),
      outline = { ...(askew && { sides: sides.map(v => +v.toPrecision(4)) }), long: +long.toPrecision(5), line };
    rows.pos.forEach((v, i) => (all.pos[base * 3 + i] = v / wide));
    all.nor.set(rows.nor, base * 3);
    seen.set(sky, base);
    for (const i of rows.index) all.index.push(base + i);
    base += rows.joint.length;
    w.span = [first, rows.index.length];
    if (map) w.layer = maps.push(await gray(map, SMALL_MAP).toColourspace('b-w').raw().toBuffer()) - 1;
    list.push({ ...entryOf(w, known[w.key], about), ...outline });
  }
  all.index = Uint32Array.from(all.index);
  const { pieces, keep } = keeper(),
    { n, triangles, data } = await pack(all, [0, 0, 0], 1, 1, undefined, seen),
    head = { shape: { n, triangles, at: keep(data) }, across: SMALL_MAP };
  head.maps = keep(await sharp(Buffer.concat(maps), { raw: { width: SMALL_MAP, height: (SMALL_MAP / 2) * maps.length, channels: 1 } }).webp({ quality: 72, effort: 6 }).toBuffer());
  const file = bundle(head, pieces);
  await writeFile(path.join(site, fileOf('row')), file);
  const text = `{\n"from": "Shapes, maps, sizes and rotation: Celestia (https://github.com/CelestiaProject/CelestiaContent), paths: Minor Planet Center",\n"worlds": [\n${list.map(w => JSON.stringify(w)).join(',\n')}\n]\n}\n`;
  await writeFile(path.join(site, 'data/small.json'), text);
  console.log(`row: ${worlds.length} worlds, ${triangles} triangles, ${maps.length} maps, ${pieces.map(p => (p.length / 1024) | 0).join(' + ')} KB. List: ${(text.length / 1024) | 0} KB`);
}

/** How long it is the longest way, then the widest way across that, and then the way that is left. The first two are seen in full `from` there. */
function sidesOf({ pos }) {
  const across = d => {
      let [low, high] = [Infinity, -Infinity];
      for (let i = 0; i < pos.length; i += 3) {
        const at = pos[i] * d[0] + pos[i + 1] * d[1] + pos[i + 2] * d[2];
        [low, high] = [Math.min(low, at), Math.max(high, at)];
      }
      return high - low;
    },
    longest = ways => ways.map(d => [across(d), d]).reduce((a, b) => (b[0] > a[0] ? b : a)),
    all = Array.from({ length: 1800 }, (_, i) => {
      const z = (i + 0.5) / 1800, // half of all directions will do
        flat = Math.sqrt(1 - z * z);
      return [Math.cos(i * 2.39996) * flat, Math.sin(i * 2.39996) * flat, z];
    }),
    [a, first] = longest(all),
    side = unit(cross(Math.abs(first[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], first)),
    other = cross(first, side),
    [b, second] = longest(Array.from({ length: 90 }, (_, i) => add(mul(side, Math.cos(i * 2 * RAD)), mul(other, Math.sin(i * 2 * RAD)))));
  const from = unit(cross(first, second));
  return { sides: [a, b, across(from)], from };
}

/**
 * Its outline, from the one of some `sides` where it looks largest, with the long way across. Goes around it as x, y, x, y, in thousandths of its
 * length, with the lowest point at 0. Also gives that length.
 */
function outlineOf({ pos, index }, sides = [[0, 0, 1], ...Array.from({ length: 9 }, (_, i) => [Math.cos(i * 20 * RAD), Math.sin(i * 20 * RAD), 0])]) {
  const N = 260,
    flat = (dir, turn) => {
      const a = unit(cross(Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], dir)),
        b = cross(dir, a),
        [c, s] = [Math.cos(turn), Math.sin(turn)],
        out = new Float64Array((pos.length / 3) * 2);
      for (let i = 0; i < pos.length / 3; i++) {
        const p = corner(pos, i),
          [u, v] = [dot(p, a), dot(p, b)];
        out[i * 2] = u * c + v * s;
        out[i * 2 + 1] = v * c - u * s;
      }
      return out;
    },
    span = (at, k) => {
      let [low, high] = [Infinity, -Infinity];
      for (let i = k; i < at.length; i += 2) [low, high] = [Math.min(low, at[i]), Math.max(high, at[i])];
      return [low, high];
    },
    /** What it covers, on squared paper. */
    fill = at => {
      const [[x0, x1], [y0, y1]] = [span(at, 0), span(at, 1)],
        size = Math.max(x1 - x0, y1 - y0) / N,
        cells = new Uint8Array((N + 3) * (N + 3)),
        put = i => [(at[i * 2] - x0) / size + 1, (at[i * 2 + 1] - y0) / size + 1];
      let area = 0;
      for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [put(index[t]), put(index[t + 1]), put(index[t + 2])],
          side = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
        for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++)
          for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
            const at = y * (N + 3) + x,
              s = [side(a, b, x + 0.5, y + 0.5), side(b, c, x + 0.5, y + 0.5), side(c, a, x + 0.5, y + 0.5)];
            if (cells[at] || (s.some(v => v > 1e-9) && s.some(v => v < -1e-9))) continue;
            cells[at] = 1;
            area++;
          }
      }
      return { cells, size, area: area * size * size };
    },
    best = sides.map(d => [fill(flat(d, 0)).area, d]).reduce((a, b) => (b[0] > a[0] * 1.03 ? b : a))[1],
    long = Array.from({ length: 36 }, (_, i) => i * 5 * RAD).map(t => [(([a, b]) => b - a)(span(flat(best, t), 0)), t]).reduce((a, b) => (b[0] > a[0] ? b : a)),
    { cells, size } = fill(flat(best, long[1])),
    on = (x, y) => cells[y * (N + 3) + x] === 1;
  // Walk around it, with the inside on the left.
  let [x, y] = [0, 0];
  while (!on(x, y)) if (++x > N + 2) [x, y] = [0, y + 1];
  const start = [x, y],
    line = [];
  let way = [1, 0];
  do {
    line.push([x, y]);
    const [dx, dy] = way,
      ahead = side => on(x + (dx - dy * side - 1) / 2, y + (dy + dx * side - 1) / 2);
    if (ahead(-1)) way = [dy, -dx];
    else if (!ahead(1)) way = [-dy, dx];
    [x, y] = [x + way[0], y + way[1]];
  } while (x !== start[0] || y !== start[1]);
  // Even out the steps, and leave out the points that make no difference.
  const n = line.length,
    even = line.map((_, i) => [0, 1].map(k => [-3, -2, -1, 0, 1, 2, 3].reduce((sum, d) => sum + line[(i + d + n) % n][k], 0) / 7)),
    keep = (from, to, far) => {
      const [a, b] = [even[from], even[to % n]],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let [most, at] = [far, -1];
      for (let i = from + 1; i < to; i++) {
        const p = even[i],
          off = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / d;
        if (off > most) [most, at] = [off, i];
      }
      return at < 0 ? [a] : [...keep(from, at, far), ...keep(at, to, far)];
    },
    half = even.reduce((a, p, i) => (Math.hypot(p[0] - even[0][0], p[1] - even[0][1]) > Math.hypot(even[a][0] - even[0][0], even[a][1] - even[0][1]) ? i : a), 0);
  let points,
    far = 0.6;
  do points = [...keep(0, half, far), ...keep(half, n, far)];
  while (points.length > 46 && (far *= 1.15));
  const [xs, ys] = [0, 1].map(k => points.map(p => p[k])),
    [x0, y0] = [Math.min(...xs), Math.min(...ys)],
    across = Math.max(...xs) - x0;
  return { long: long[0], line: points.flatMap(p => [Math.round(((p[0] - x0) / across) * 1000), Math.round(((p[1] - y0) / across) * 1000)]) };
}

/** What the page has to know about a world. Lengths are in km, and `mass` in kg. `path` and `turn` are for small.js. */
function entryOf({ key, s, o, map, span, layer }, orbit, { r, radius, wide, size }) {
  const planet = s.kind === 'moon' ? s.of.split('/')[1].toLowerCase() : undefined,
    home = s.kind === 'moon' || s.kind === 'with' || s.beside ? equatorOf : null,
    parent = s.kind === 'moon' ? s.of.split('/').slice(0, 2).join('/') : s.beside && SMALL[s.beside].of,
    // Moons of asteroids count from the equator of the asteroid, unless the catalog says otherwise.
    equator = !home ? ECLIPTIC : s.beside ? asteroidEquator(parent) : equatorOf(parent),
    spin = turnOf(o, equator),
    own = key === 'hyperion' ? HYPERION : o.EllipticalOrbit,
    late = !planet && !s.beside && orbit && (!own || orbit.epoch > dayOf(own.Epoch)) ? along(orbit, ECLIPTIC) : null,
    way = late ?? pathOf({ EllipticalOrbit: own }, key === 'hyperion' ? equator : frameOf(o.OrbitFrame, equator), planet || s.beside ? 'd' : 'y'),
    { epoch: _, ...where } = way,
    color = s.color ?? (map && !o.BlendTexture ? map.tint : (o.Color ?? [1, 1, 1]).map((v, k) => v ** 2.2 * (map?.tint[k] ?? 1))),
    most = Math.max(...color),
    names = (places.get(key) ?? []).sort((a, b) => b[3] - a[3]);
  if (process.env.LIST && spin.held && o.UniformRotation) {
    // Does its longitude 0 face the planet? The catalog says where it was on some day.
    const { AscendingNode: node = 0, Inclination: tilt = 0, MeridianAngle: angle, Epoch: day } = o.UniformRotation,
      m = times(tilted(frameOf(o.BodyFrame, equator), node, tilt), rotZ(angle * RAD)),
      to = unit(mul(spotOn(way, dayOf(day)), -1));
    console.log(`${key.padEnd(14)} longitude 0 is ${(Math.acos(Math.min(1, dot(to, transpose(m)[0]))) * DEG).toFixed(1)}° from where its planet is`);
  }
  return {
    key,
    name: s.name,
    kind: s.kind,
    ...(numberOf(s) && { number: numberOf(s) }),
    ...(planet && { of: planet }),
    ...(s.beside && { beside: s.beside }),
    r: short(r),
    size: size.map(short),
    ...(o.Mass && { mass: o.Mass }),
    ...(o.GeomAlbedo && { light: o.GeomAlbedo }),
    ...(o.LunarLambert && { dusty: o.LunarLambert }),
    color: color.map(v => round(v / most, 3)),
    ...(map && { map: map.wide }),
    ...(s.painted && { painted: true }),
    rocks: r < 40 ? s.rocks : 0, // on a large one, no boulder is large enough to show
    holes: s.holes,
    path: where,
    turn: spin,
    row: { span, radius: short(radius), wide: +wide.toPrecision(7), ...(layer !== undefined && { layer }) },
    ...(names.length && { names }),
  };
}
/** The axis of an asteroid that has moons, as its catalog has it. */
function asteroidEquator(name) {
  const raw = catalog.get(name),
    o = { ...raw, ...raw.Timeline?.at(-1) },
    { AscendingNode = 0, Inclination = 0 } = o.UniformRotation;
  return tilted(frameOf(o.BodyFrame, ECLIPTIC), AscendingNode, Inclination);
}
