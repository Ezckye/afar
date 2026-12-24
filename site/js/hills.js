// The ground of a small world: how far out it goes on every side, and what stands in the way of a look. All lengths are in the units of the
// shape, where 1 is the farthest that any of its three axes goes out.
import { STRIDE } from './model.js';
import { RAD, TAU, add, apply, clamp, cross, dot, fromSky, len, lerp, mul, rotZ, smooth, sub, unit } from './math.js';

/** How many steps we take around it, and from one pole to the other: 5 degrees each. */
const AROUND = 72,
  DOWN = 36;

/** Get the ground of a shape that has just been unpacked. A rough shape will do. */
export function groundOf({ corners, index }) {
  const shorts = new Int16Array(corners),
    wide = STRIDE / 2,
    at = Float64Array.from({ length: (corners.byteLength / STRIDE) * 3 }, (_, i) => shorts[((i / 3) | 0) * wide + (i % 3)] / 32767),
    corner = i => [at[index[i] * 3], at[index[i] * 3 + 1], at[index[i] * 3 + 2]],
    // For each triangle: one corner, and the way from there to the other two.
    sides = new Float64Array(index.length * 3),
    table = new Float32Array(AROUND * DOWN);
  // Spread points over every triangle, and keep the farthest one on each side.
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    for (let k = 0; k < 3; k++) [sides[i * 3 + k], sides[i * 3 + 3 + k], sides[i * 3 + 6 + k]] = [a[k], b[k] - a[k], c[k] - a[k]];
    const edge = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])),
      n = clamp(Math.ceil(edge / (0.045 * Math.max(0.05, Math.min(len(a), len(b), len(c))))), 1, 16);
    for (let u = 0; u <= n; u++)
      for (let v = 0; v <= n - u; v++) {
        const [s, t] = [u / n, v / n],
          p = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * s + (c[k] - a[k]) * t),
          far = len(p),
          x = Math.floor((Math.atan2(p[1], p[0]) / TAU + 1) * AROUND) % AROUND,
          y = Math.min(DOWN - 1, Math.floor((Math.acos(clamp(p[2] / (far || 1), -1, 1)) / Math.PI) * DOWN));
        if (far > table[y * AROUND + x]) table[y * AROUND + x] = far;
      }
  }
  // Take the highest nearby, so that nobody flies into a hill, and then smooth out the steps.
  const near = (from, join) =>
    from.map((_, i) => {
      const [x, y] = [i % AROUND, (i / AROUND) | 0],
        around = [];
      for (let dy = -1; dy < 2; dy++)
        for (let dx = -1; dx < 2; dx++) around.push(from[clamp(y + dy, 0, DOWN - 1) * AROUND + ((x + dx + AROUND) % AROUND)]);
      return join(around);
    });
  for (let round = 0; round < 3 && table.includes(0); round++) near(table, a => Math.max(...a)).forEach((v, i) => (table[i] ||= v));
  const high = near(near(table, a => Math.max(...a)), a => a.reduce((s, v) => s + v, 0) / 9);
  let low = 0,
    faces = null;

  return {
    /** The farthest it goes out on any side. */
    reach: Math.max(...table),
    /** How far down it goes, along its own axis. */
    get low() {
      if (!low) for (let i = 2; i < at.length; i += 3) low = Math.min(low, at[i]);
      return low;
    },
    /**
     * How much light it sends in the direction `eye` while the Sun is in the direction `sun`. Dark, dusty ground gives light back as the Moon
     * does (Lommel and Seeliger). The shadows of hills are left out.
     */
    glow([sx, sy, sz], [ex, ey, ez]) {
      faces ??= (() => {
        const out = new Float32Array(sides.length / 3);
        for (let i = 0; i < out.length; i += 3) out.set(cross([...sides.subarray(i * 3 + 3, i * 3 + 6)], [...sides.subarray(i * 3 + 6, i * 3 + 9)]), i);
        return out;
      })();
      let sum = 0;
      for (let i = 0; i < faces.length; i += 3) {
        const a = faces[i] * sx + faces[i + 1] * sy + faces[i + 2] * sz,
          b = faces[i] * ex + faces[i + 1] * ey + faces[i + 2] * ez;
        if (a > 0 && b > 0) sum += (a * b) / (a + b);
      }
      return sum;
    },
    /** How far out the hills around a spot go, in the direction [x, y, z] from its middle. */
    above([x, y, z]) {
      const a = (Math.atan2(y, x) / TAU + 1) * AROUND - 0.5,
        b = clamp((Math.acos(clamp(z / Math.hypot(x, y, z), -1, 1)) / Math.PI) * DOWN - 0.5, 0, DOWN - 1),
        [i, j] = [Math.floor(a), Math.min(DOWN - 2, Math.floor(b))],
        of = (i, j) => high[j * AROUND + (((i % AROUND) + AROUND) % AROUND)];
      return lerp(lerp(of(i, j), of(i + 1, j), a - i), lerp(of(i, j + 1), of(i + 1, j + 1), a - i), b - j);
    },
    /**
     * The first ground on the way from a point in a direction (Möller and Trumbore, 1997): { far, up }, or null if there is none within
     * `most`. `up` points straight away from the ground there.
     */
    hit([ox, oy, oz], [dx, dy, dz], most = Infinity) {
      let far = most,
        on = -1;
      for (let i = 0; i < sides.length; i += 9) {
        const ux = sides[i + 3],
          uy = sides[i + 4],
          uz = sides[i + 5],
          vx = sides[i + 6],
          vy = sides[i + 7],
          vz = sides[i + 8],
          px = dy * vz - dz * vy,
          py = dz * vx - dx * vz,
          pz = dx * vy - dy * vx,
          size = ux * px + uy * py + uz * pz;
        if (size > -1e-14 && size < 1e-14) continue;
        const sx = ox - sides[i],
          sy = oy - sides[i + 1],
          sz = oz - sides[i + 2],
          u = (sx * px + sy * py + sz * pz) / size;
        if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy,
          qy = sz * ux - sx * uz,
          qz = sx * uy - sy * ux,
          v = (dx * qx + dy * qy + dz * qz) / size;
        if (v < 0 || u + v > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) / size;
        if (t > 1e-9 && t < far) {
          far = t;
          on = i;
        }
      }
      if (on < 0) return null;
      const up = cross([...sides.subarray(on + 3, on + 6)], [...sides.subarray(on + 6, on + 9)]);
      return { far, up: unit(up) };
    },
  };
}

/**
 * Where to fly low around a world, as { lat, lon } in the axes that it turns in: along the way with the best light all around, which comes from the side, and
 * neither too low nor from right above. `ground` knows how far out it goes on every side, and `sun` is where the light comes from.
 */
export function brightWay(ground, sun) {
  /** Away from the ground, on one side of it. */
  const upright = d => {
      const a = unit(cross(d, [0, 0, 1])),
        b = cross(d, a),
        step = 0.16,
        slope = way => (ground.above(unit(add(d, mul(way, step)))) - ground.above(unit(sub(d, mul(way, step))))) / (2 * step * ground.above(d)),
        [x, y] = [slope(a), slope(b)];
      return unit(sub(d, mul(add(mul(a, x), mul(b, y)), 1 / Math.max(1, Math.hypot(x, y)))));
    },
    turned = (v, degrees) => apply(rotZ(degrees * RAD), v);
  let best = { score: -Infinity };
  for (let lat = -60; lat <= 60; lat += 10) {
    // What comes by at that latitude: which way is up there, and which way we face.
    const spots = Array.from({ length: 24 }, (_, i) => ({ at: i * 15, up: upright(fromSky(i * 15, lat)), ahead: fromSky(i * 15 + 90, 0) }));
    for (let lon = 0; lon < 360; lon += 15) {
      const score = spots.reduce((sum, { at, up, ahead }) => {
        const light = turned(sun, at - lon),
          high = dot(up, light);
        return sum + smooth(0, 0.4, high) * (1 - 0.6 * smooth(0.7, 1, high)) * (1 - 0.35 * Math.abs(dot(ahead, light)));
      }, 0);
      if (score > best.score) best = { score, lat, lon };
    }
  }
  return best;
}
