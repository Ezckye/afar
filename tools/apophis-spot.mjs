// Where on Apophis to stand on April 13, 2029, so that the Earth stands right on the horizon when it is closest. Run it, and it goes through all corners of the shape and prints the best of them,
// with the numbers that site/js/aboard.js begins with. It takes a few seconds.
//
//   node tools/apophis-spot.mjs
//
// The shape is the one from its light curves, see site/THIRD-PARTY.txt, as large as radar says. Down is where all of it pulls, if it is the same stuff all through. The ground around the spot is then
// put into five numbers: how it leans, and how it bends away, more to one side than to the other.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openModel, shapeOf, STRIDE } from '../site/js/model.js';
import { readSmall } from '../site/js/small.js';
import { HOUR, lineAt, tumbling, turnAt } from '../site/js/aboard.js';
import { placeAt } from '../site/js/flybys.js';
import { EARTH_R } from '../site/js/astro.js';
import { DEG, add, apply, clamp, cross, dot, len, mul, sub, toSky, transpose, unit } from '../site/js/math.js';

const read = name => readFileSync(new URL(`../site/${name}`, import.meta.url));

/** Its shape, in meters from the middle: { at: all corners, faces: three of them for each triangle }. */
export async function shapeOfApophis() {
  const { row } = readSmall(JSON.parse(read('data/small.json'))).get('apophis'),
    file = read('models/apophis-2.bin'),
    { head, piece } = await openModel({ part: async (a, b) => file.subarray(a, b) }),
    finest = head.shapes.reduce((a, b) => (b.triangles > a.triangles ? b : a)),
    { corners, index } = await shapeOf(finest, await piece(finest.at)),
    shorts = new Int16Array(corners),
    at = Array.from({ length: finest.n }, (_, i) => [0, 1, 2].map(k => (shorts[(i * STRIDE) / 2 + k] / 32767) * row.wide * 1000));
  return { at, faces: index };
}
/** All of it in blocks of so many meters: the middle of each. */
function blocksOf({ at, faces }, size = 9) {
  const from = [0, 1].map(k => Math.min(...at.map(p => p[k])) + 0.013),
    columns = new Map();
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at[faces[i + k]]),
      all = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]),
      [xs, ys] = [0, 1].map(k => [Math.ceil((Math.min(a[k], b[k], c[k]) - from[k]) / size), Math.floor((Math.max(a[k], b[k], c[k]) - from[k]) / size)]);
    if (Math.abs(all) < 1e-9) continue;
    for (let i = xs[0]; i <= xs[1]; i++)
      for (let j = ys[0]; j <= ys[1]; j++) {
        const [x, y] = [from[0] + i * size, from[1] + j * size],
          s = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / all,
          t = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / all;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const key = `${i},${j}`;
        columns.set(key, [...(columns.get(key) ?? []), [x, y, s * a[2] + t * b[2] + (1 - s - t) * c[2]]]);
      }
  }
  const out = [];
  for (const walls of columns.values()) {
    walls.sort((a, b) => a[2] - b[2]);
    for (let k = 0; k + 1 < walls.length; k += 2) for (let z = Math.ceil(walls[k][2] / size) * size; z < walls[k + 1][2]; z += size) out.push(walls[k][0], walls[k][1], z);
  }
  return Float64Array.from(out);
}
/** Gives the way up at a spot: away from where all of it pulls. */
export function upFor(shape) {
  const blocks = blocksOf(shape);
  return ([x, y, z]) => {
    const sum = [0, 0, 0];
    for (let i = 0; i < blocks.length; i += 3) {
      const a = x - blocks[i],
        b = y - blocks[i + 1],
        c = z - blocks[i + 2],
        far = a * a + b * b + c * c + 20,
        pull = 1 / (far * Math.sqrt(far));
      sum[0] += a * pull;
      sum[1] += b * pull;
      sum[2] += c * pull;
    }
    return unit(sum);
  };
}
/** East and north for a way up, as in standAt() in aboard.js. */
export function sidesOf(up) {
  const north = unit(sub([0, 0, 1], mul(up, up[2])));
  return { north, east: cross(north, up) };
}
/** How high the ground stands all around, in degrees, for eyes so many meters above a spot: one number for every ten degrees, from north over east. */
export function horizonAt({ at, faces }, spot, up, eye) {
  const { north, east } = sidesOf(up),
    from = add(spot, mul(up, eye)),
    most = Array(36).fill(-Infinity);
  for (let i = 0; i < faces.length; i++) {
    const a = faces[i],
      b = faces[i % 3 === 2 ? i - 2 : i + 1];
    if (a > b) continue; // every edge belongs to two triangles
    for (const share of [0, 1 / 3, 2 / 3]) {
      const way = [0, 1, 2].map(k => at[a][k] + (at[b][k] - at[a][k]) * share - from[k]),
        [x, y, h] = [east, north, up].map(v => dot(way, v)),
        far = Math.hypot(x, y),
        side = Math.round((Math.atan2(x, y) * DEG + 360) / 10) % 36;
      if (far > 3 && h / far > most[side]) most[side] = h / far;
    }
  }
  return most.map(slope => Math.atan(slope) * DEG);
}
/** The ground of LAND in aboard.js that comes closest to that horizon: how much it rises to the east and to the north, how it bends, and by how many degrees the horizon is off. What lies where the Earth goes counts three times. */
export function landFor(shape, spot, up) {
  const seen = [1.6, 2.3, 4].map(eye => [eye, horizonAt(shape, spot, up, eye)]),
    offFor = ([a, b, c, d, e]) => {
      if (c <= 0 || e <= 0 || c * e <= d * d) return Infinity;
      let [sum, n] = [0, 0];
      for (const [eye, line] of seen)
        line.forEach((el, i) => {
          const heavy = i > 3 && i < 14 ? 3 : 1;
          sum += heavy * (el - lineAt(i * 10, eye, [0, 0], { slope: [a, b], bends: [c, d, e] })) ** 2;
          n += heavy;
        });
      return Math.sqrt(sum / n);
    };
  // Many small changes, and smaller and smaller ones. What comes closer is kept.
  let best = [0, 0, 0.007, 0, 0.007],
    off = offFor(best),
    dice = 7;
  for (let i = 0; i < 24000; i++) {
    const next = best.map((v, k) => v + (((dice = (dice * 16807) % 2147483647) / 2147483647) * 2 - 1) * (k < 2 ? 0.05 : 0.004) * 10 ** (-i / 7000)),
      now = offFor(next);
    if (now < off) [best, off] = [next, now];
  }
  return { slope: best.slice(0, 2), bends: best.slice(2), off };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const shape = await shapeOfApophis(),
    { at, faces } = shape,
    upAt = upFor(shape),
    pass = JSON.parse(read('data/flybys.json')).great.find(p => p.des === '99942'),
    ride = tumbling(pass),
    /** The Earth in the axes of Apophis, so many hours after it is closest: the way to it, and half of how wide it is. */
    earth = t => {
      const p = placeAt(pass, pass.at + t * HOUR);
      return { t, dir: apply(transpose(turnAt(ride, t)), unit(mul(p, -1))), half: Math.asin(EARTH_R / len(p)) * DEG };
    },
    [now, ...later] = [0, 1, 2, 3, 4, 5, 6].map(earth),
    leans = at.map(() => [0, 0, 0]),
    found = [];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at[faces[i + k]]),
      way = cross(sub(b, a), sub(c, a));
    for (let k = 0; k < 3; k++) leans[faces[i + k]] = add(leans[faces[i + k]], way);
  }
  const high = (up, { dir }) => Math.asin(clamp(dot(dir, up), -1, 1)) * DEG;
  at.forEach((spot, i) => {
    const flat = unit(leans[i]);
    if (Math.abs(high(flat, now) - now.half) > 14) return; // far off, wherever down may be
    const up = upAt(spot),
      slope = Math.acos(clamp(dot(up, flat), -1, 1)) * DEG;
    if (slope > 5 || Math.abs(high(up, now) - now.half) > 8) return;
    const line = horizonAt(shape, spot, up, 1.6),
      { north, east } = sidesOf(up),
      over = e => high(up, e) - e.half - line[Math.round((Math.atan2(dot(e.dir, east), dot(e.dir, north)) * DEG + 360) / 10) % 36],
      sinks = Math.max(...later.map(e => -over(e) / (2 * e.half)));
    if (Math.abs(over(now)) < 2 && sinks > 0.3 && sinks < 0.7) found.push({ spot, up, slope, over: over(now), sinks });
  });
  console.log(`${at.length} corners, and ${found.length} level places where the Earth stands on the horizon when it is closest, and sinks in later:`);
  for (const { spot, up, slope, over, sinks } of found.sort((a, b) => a.slope - b.slope).slice(0, 8)) {
    const { ra, dec } = toSky(up),
      land = landFor(shape, spot, up);
    console.log(`up [${ra.toFixed(1)}, ${dec.toFixed(1)}], spot [${spot.map(v => (v / 1000).toFixed(5)).join(', ')}]: slope ${slope.toFixed(1)}°, ${over.toFixed(1)}° over the horizon, then ${Math.round(sinks * 100)} % of it below.`);
    console.log(`  slope [${land.slope.map(v => v.toFixed(3)).join(', ')}], bends [${land.bends.map(v => v.toFixed(5)).join(', ')}], and that horizon is off by ${land.off.toFixed(1)}°`);
  }
}
