// The path a craft has taken since launch, and where it goes next.
import { state, scene } from './state.js';
import { time, DAY } from './time.js';
import { json } from '../feeds.js';
import { earth, ECLIPTIC_UP } from '../astro.js';
import { sub, mul, add, dot, cross, unit } from '../math.js';

let whole = null; // every journey, loaded the first time one is wanted
async function load() {
  const [index, buffer] = await Promise.all([
    json('data/journeys.json'),
    fetch('data/journeys.bin').then(r => r.arrayBuffer()),
  ]);
  return { index: index.craft, data: new Float32Array(buffer) };
}

/** A smooth curve through the saved points (Catmull-Rom). t runs from point i to the next. */
function between({ offset, n }, i, t) {
  const at = (k, axis) => whole.data[(offset + Math.min(n - 1, Math.max(0, k))) * 3 + axis];
  return [0, 1, 2].map(axis => {
    const [a, b, c, d] = [at(i - 1, axis), at(i, axis), at(i + 1, axis), at(i + 2, axis)];
    return b + (t / 2) * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  });
}

/** Sun-to-Earth axes. Near Earth, orbits only make sense in a frame that turns with it. */
function turning(ms) {
  const x = unit(earth(ms)),
    y = unit(cross(ECLIPTIC_UP, x));
  return [x, y, cross(x, y)];
}

export async function findJourney(key) {
  const c = scene.signals.fleet.byKey.get(key);
  if (!c || c.at || c.loop) return;
  if (c.around === 'earth') {
    // Half a year around its balance point beside Earth, or a few weeks for craft that circle us.
    if (!c.track) return;
    const days = c.track.step > 0.5 * DAY ? 180 : 14,
      from = Math.max(c.track.t0, time.ms - 40 * DAY),
      points = [];
    for (let i = 0; i <= 200; i++) {
      const ms = from + (days * DAY * i) / 200,
        p = c.where(ms);
      if (!p) continue;
      const v = sub(p, earth(ms));
      points.push([ms, days > 100 ? turning(ms).map(axis => dot(axis, v)) : v]);
    }
    const place = v => {
      const [x, y, z] = turning(time.ms);
      return add(add(mul(x, v[0]), mul(y, v[1])), mul(z, v[2]));
    };
    scene.signals.journey = {
      key,
      home: true,
      points: () => (days > 100 ? points.map(([ms, v]) => [ms, place(v)]) : points),
    };
    scene.touch();
    return;
  }
  try {
    whole ??= await load();
  } catch {
    return; // the page works without it
  }
  const j = whole.index[key];
  if (!j || state.pick?.craft !== key) return;
  const points = [];
  for (let i = 0; i < j.n - 1; i++)
    for (let part = 0; part < 4; part++) points.push([j.t0 + (i + part / 4) * j.step, between(j, i, part / 4)]);
  const span = (Date.now() - j.t0) / (365.25 * DAY);
  scene.signals.journey = {
    key,
    points: () => points,
    years: span > 30 ? 10 : span > 12 ? 5 : span > 5 ? 2 : 1,
  };
  scene.touch();
}
