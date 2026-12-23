// How much of the sky each point of a spacecraft can see past the rest of it, from 0 to 1. Corners and the backs of dishes are darker
// than flat, open sides. Look at the craft from all around, and count from how many sides each point shows. Straight above it counts more
// than along the surface, as it does for light. Every processor takes a share of the sides.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const SIDES = 128,
  SIZE = 1536; // pixels across each look

const unit = ([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  shared = a => {
    const b = new a.constructor(new SharedArrayBuffer(a.byteLength));
    b.set(a);
    return b;
  };

/** `middle` and `radius` are of a ball that holds all of it. */
export async function openness({ pos, nor, index }, middle, radius) {
  const n = pos.length / 3,
    shape = { pos: shared(pos), nor: shared(nor), index: shared(index), middle, radius },
    share = availableParallelism(),
    parts = await Promise.all(
      Array.from(
        { length: share },
        (_, first) =>
          new Promise((done, fail) => {
            const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ...shape, first, share } });
            w.once('message', done);
            w.once('error', fail);
          }),
      ),
    );
  return Float32Array.from({ length: n }, (_, i) => {
    let seen = 0,
      all = 0;
    for (const p of parts) {
      seen += p.seen[i];
      all += p.all[i];
    }
    return all ? seen / all : 1;
  });
}

function look({ pos, nor, index, middle, radius, first, share }) {
  const n = pos.length / 3,
    corners = index.length,
    seen = new Float32Array(n),
    all = new Float32Array(n),
    depth = new Float32Array(SIZE * SIZE),
    x = new Float32Array(n),
    y = new Float32Array(n),
    z = new Float32Array(n),
    k = (SIZE - 6) / 2 / radius,
    half = SIZE / 2,
    lift = 2.5 / k, // look from just above the surface, or it would hide itself
    [m0, m1, m2] = middle;
  for (let s = first; s < SIDES; s += share) {
    const up = 1 - (2 * s + 1) / SIDES,
      flat = Math.sqrt(1 - up * up),
      [d0, d1, d2] = [flat * Math.cos(s * 2.399963), flat * Math.sin(s * 2.399963), up],
      [x0, x1, x2] = unit(cross(Math.abs(up) < 0.9 ? [0, 0, 1] : [1, 0, 0], [d0, d1, d2])),
      [y0, y1, y2] = cross([d0, d1, d2], [x0, x1, x2]);
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const a = pos[j] - m0,
        b = pos[j + 1] - m1,
        c = pos[j + 2] - m2;
      x[i] = (a * x0 + b * x1 + c * x2) * k + half;
      y[i] = (a * y0 + b * y1 + c * y2) * k + half;
      z[i] = a * d0 + b * d1 + c * d2;
    }
    depth.fill(-1e9);
    for (let t = 0; t < corners; t += 3) {
      const a = index[t],
        b = index[t + 1],
        c = index[t + 2],
        ax = x[a],
        ay = y[a],
        bx = x[b],
        by = y[b],
        cx = x[c],
        cy = y[c],
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (area < 1e-5 && area > -1e-5) continue;
      const left = Math.ceil((ax < bx ? (ax < cx ? ax : cx) : bx < cx ? bx : cx) - 0.5),
        right = Math.floor((ax > bx ? (ax > cx ? ax : cx) : bx > cx ? bx : cx) - 0.5),
        low = Math.ceil((ay < by ? (ay < cy ? ay : cy) : by < cy ? by : cy) - 0.5),
        high = Math.floor((ay > by ? (ay > cy ? ay : cy) : by > cy ? by : cy) - 0.5);
      if (left > right || low > high) continue; // it falls between the pixels
      const one = 1 / area,
        za = z[a],
        zb = z[b],
        zc = z[c];
      for (let j = low; j <= high; j++)
        for (let i = left; i <= right; i++) {
          const px = i + 0.5,
            py = j + 0.5,
            u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) * one,
            v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) * one,
            w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          const d = u * za + v * zb + w * zc,
            at = j * SIZE + i;
          if (d > depth[at]) depth[at] = d;
        }
    }
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const a = nor[j],
        b = nor[j + 1],
        c = nor[j + 2],
        facing = a * d0 + b * d1 + c * d2;
      if (facing <= 0.02) continue;
      const px = Math.floor(x[i] + (a * x0 + b * x1 + c * x2) * 2.5),
        py = Math.floor(y[i] + (a * y0 + b * y1 + c * y2) * 2.5);
      all[i] += facing;
      if (z[i] + facing * lift + lift * 0.6 > depth[py * SIZE + px]) seen[i] += facing;
    }
  }
  return { seen, all };
}
if (!isMainThread) parentPort.postMessage(look(workerData));
