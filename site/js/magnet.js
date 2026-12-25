// The Earth's magnetic field, and the lines that it runs along: how steeply it goes into the ground at a place, how high the line over that place rises, and where it
// comes down again on the other side of the equator. The numbers are those of the official model, IGRF-14, for the years from 2025 to 2030. See about/lights.js.
import { DAY, compass, ground } from './astro.js';
import { DEG, clamp, dot, len, mul } from './math.js';

/** For each step of the model, a row: each step adds finer parts. In nanoteslas, at the start of 2025. */
const PARTS = [
    '-29350 -1410.3 4545.5',
    '-2556.2 2950.9 -3133.6 1648.7 -814.2',
    '1360.9 -2404.2 -56.9 1243.8 237.6 453.4 -549.6',
    '894.7 799.6 278.6 55.8 -134 -281.1 212 12 -375.4',
    '-232.9 369 45.3 187.2 220 -138.7 -122.9 -141.9 42.9 20.9 106.2',
    '64.3 63.8 -18.4 76.7 16.8 -115.7 48.9 -40.9 -59.8 14.9 10.9 -60.8 72.8',
    '79.6 -76.9 -48.9 -8.8 -14.4 59.3 -1 15.8 23.5 2.5 -7.4 -11.2 -25.1 14.3 -2.2',
    '23.1 10.9 7.2 -17.5 -12.6 2 11.5 -21.8 -9.7 16.9 12.7 14.9 0.7 -16.8 -5.2 1 3.9',
    '4.7 8 -24.8 3 12.1 -0.2 8.3 -2.5 -3.4 -13.1 -5.3 2.4 7.2 8.6 -0.6 -8.7 0.8 -12.8 9.8',
    '-1.3 -6.4 3.3 0.2 0.1 2 2.5 -1 5.4 -0.5 -9 -0.9 0.4 1.5 -4.2 0.9 -3.8 -2.6 0.9 -3.9 -9',
    '3 -1.4 0 -2.5 2.8 2.4 -0.6 -0.6 0.1 0 0.5 -0.6 -0.3 -0.1 -1.2 1.1 -1.7 -1 -2.9 -0.1 -1.8 2.6 -2.3',
    '-2 -0.1 -1.2 0.4 0.6 1.2 1 -1.2 -1.5 0.6 0 0.5 0.6 0.5 -0.2 -0.1 0.8 -0.5 0.1 -0.2 -0.9 -1.2 0.1 -0.7 0.2',
    '0.2 -0.9 -0.9 0.6 0.7 0.7 1.2 -0.2 -0.3 0.5 -1.3 0.1 -0.1 0.7 0.2 0 -0.2 0.3 0.5 0.2 0.6 0.4 -0.6 -0.5 -0.3 -0.4 -0.5',
  ].map(row => row.split(' ').map(Number)),
  /** And how much that changes in a year. */
  CHANGE = [
    '12.6 10 -21.5',
    '-11.2 -5.3 -27.3 -8.3 -11.1',
    '-1.5 -4.4 3.8 0.4 -0.2 -15.6 -3.9',
    '-1.7 -2.3 -1.3 -5.8 4.1 5.4 1.6 -6.8 -4.1',
    '0.6 1.3 -0.5 0 2.1 0.7 0.5 2.3 1.7 1 1.9',
    '-0.2 -0.3 0.3 0.8 -1.6 1.2 -0.4 -0.8 0.8 0.4 0.7 0.9 0.9',
    '-0.1 -0.1 0.6 -0.1 0.5 0.5 -0.7 -0.1 0 -0.8 -0.9 -0.8 0.5 0.9 -0.3',
    '-0.1 0.2 -0.3 0 0.4 0.4 -0.3 -0.1 0.4 0.3 -0.5 0.1 -0.6 0 0.3 0.3 0.2',
  ].map(row => row.split(' ').map(Number)),
  START = Date.UTC(2025, 0, 1),
  STEPS = PARTS.length,
  /** The size of the Earth that the model counts from, in km. */
  SIZE = 6371.2;

/** The model as it is at a moment. It only knows the years from 2025 to 2030, so for any other the nearest of those has to do. */
function modelAt(ms) {
  const years = clamp((ms - START) / (365.25 * DAY), 0, 5);
  return PARTS.map((row, n) => row.map((v, i) => v + years * (CHANGE[n]?.[i] ?? 0)));
}
const P = Array.from({ length: STEPS + 1 }, () => new Float64Array(STEPS + 1)),
  Q = Array.from({ length: STEPS + 1 }, () => new Float64Array(STEPS + 1));
/** The field at a point, in nanoteslas. Both are in axes that turn with the Earth, and the point is in km from its middle. */
function fieldAt([x, y, z], model) {
  const r = Math.hypot(x, y, z),
    c = z / r,
    s = Math.max(1e-9, Math.hypot(x, y) / r),
    lon = Math.atan2(y, x);
  let [out, south, east, less] = [0, 0, 0, (SIZE / r) ** 2];
  P[0][0] = 1;
  for (let n = 1; n <= STEPS; n++) {
    less *= SIZE / r;
    for (let m = 0; m <= n; m++) {
      if (m === n) {
        const k = n === 1 ? 1 : Math.sqrt(1 - 1 / (2 * n));
        P[n][n] = k * s * P[n - 1][n - 1];
        Q[n][n] = k * (s * Q[n - 1][n - 1] + c * P[n - 1][n - 1]);
      } else {
        const wide = Math.sqrt(n * n - m * m),
          one = (2 * n - 1) / wide,
          two = n > 1 ? Math.sqrt((n - 1) ** 2 - m * m) / wide : 0;
        P[n][m] = one * c * P[n - 1][m] - (two && two * P[n - 2][m]);
        Q[n][m] = one * (c * Q[n - 1][m] - s * P[n - 1][m]) - (two && two * Q[n - 2][m]);
      }
      const g = model[n - 1][m ? 2 * m - 1 : 0],
        h = m ? model[n - 1][2 * m] : 0,
        [cm, sm] = [Math.cos(m * lon), Math.sin(m * lon)],
        a = g * cm + h * sm;
      out += (n + 1) * less * a * P[n][m];
      south -= less * a * Q[n][m];
      east -= (less * m * (h * cm - g * sm) * P[n][m]) / s;
    }
  }
  const [cl, sl] = [Math.cos(lon), Math.sin(lon)],
    flat = out * s + south * c;
  return [flat * cl - east * sl, flat * sl + east * cl, out * c - south * s];
}

/** How far a compass points to the east of true north at a place, in degrees. */
export function turnedAt({ lat, lon }, ms = Date.now()) {
  const { east, north } = compass(lat, lon),
    here = fieldAt(ground(lat, lon), modelAt(ms));
  return Math.atan2(dot(here, east), dot(here, north)) * DEG;
}

/** How far out a line is followed, in radii of the Earth. Farther than that, the wind from the Sun has more to say than the Earth. */
const FARTHEST = 12;
/** Latitude and longitude of a point in axes that turn with the Earth, and how high it is, in km. */
function under(p) {
  const flat = Math.hypot(p[0], p[1]),
    lat = Math.atan2(p[2], flat * (1 - 1 / 298.257223563) ** 2) * DEG,
    lon = Math.atan2(p[1], p[0]) * DEG;
  return { lat, lon, high: len(p) - len(ground(lat, lon)) };
}
/**
 * The field at a place: how strong it is, how steeply it goes into the ground (`dip`, in degrees, less than 0 where it comes out of it), and how far a compass points to
 * the east of true north (`turned`). Then the line that runs up from `high` km over that place: its points, how high it gets (`top`), and where it comes down to the same
 * height again (`twin`). There is none for a line that goes out too far. `lat` is the latitude that counts for auroras: that of a line that gets as high, if the Earth
 * was a plain bar magnet.
 */
export function follow({ lat, lon }, { ms = Date.now(), high = 110 } = {}) {
  const model = modelAt(ms),
    { east, north, up } = compass(lat, lon),
    here = fieldAt(ground(lat, lon), model),
    strength = len(here),
    dip = Math.asin(clamp(-dot(here, up) / strength, -1, 1)) * DEG,
    turned = Math.atan2(dot(here, east), dot(here, north)) * DEG,
    way = dip > 0 ? -1 : 1, // up, against the field or with it
    along = p => {
      const b = fieldAt(p, model);
      return mul(b, way / len(b));
    },
    from = ground(lat, lon, high),
    path = [from];
  let p = from,
    top = len(p),
    twin = null;
  for (let i = 0; i < 4000 && !twin; i++) {
    const step = 0.02 * len(p),
      to = (k, share) => [p[0] + k[0] * step * share, p[1] + k[1] * step * share, p[2] + k[2] * step * share],
      a = along(p),
      b = along(to(a, 0.5)),
      c = along(to(b, 0.5)),
      d = along(to(c, 1)),
      next = p.map((v, j) => v + (step / 6) * (a[j] + 2 * b[j] + 2 * c[j] + d[j]));
    top = Math.max(top, len(next));
    if (top > FARTHEST * SIZE) break;
    const now = under(next);
    if (now.high < high) {
      const before = under(p).high, // where it goes through that height
        share = clamp((before - high) / (before - now.high || 1));
      p = p.map((v, j) => v + (next[j] - v) * share);
      twin = under(p);
    } else p = next;
    path.push(p);
  }
  return { place: { lat, lon }, strength, dip, turned, path, top: top - SIZE, twin, lat: Math.sign(dip || 1) * Math.acos(Math.sqrt(clamp(len(from) / top))) * DEG };
}
