// The sums for digging into the ground of the Moon: from a picture of words to trenches with sloping walls, and from the packed files to the heights of real
// ground. They take a moment, so a worker does them. See digging.worker.js.
const MOON_R = 1737.4; // the same as in astro.js, which is large, and a worker needs nothing else of it

/** Loose ground slides where it is steeper than this. So the wider a letter is drawn, the deeper it goes, down to a flat floor at the most. In km. */
export const SLOPE = Math.tan((30 * Math.PI) / 180),
  DEEPEST = 4;

/**
 * How far it is from the middle of a dot to the edge that runs through it, in dots: less than 0 if the middle is covered. `a` says how much of it is, from 0 to
 * 1, and (x, y) which way leads out, as a direction of length 1.
 */
function toEdge(a, x, y) {
  const [far, near] = [Math.max(Math.abs(x), Math.abs(y)), Math.min(Math.abs(x), Math.abs(y))],
    corner = near / far / 2; // how much of the dot an edge cuts off when it goes through one of its corners
  if (a < corner) return (far + near) / 2 - Math.sqrt(2 * far * near * a);
  return a > 1 - corner ? Math.sqrt(2 * far * near * (1 - a)) - (far + near) / 2 : (0.5 - a) * far;
}
/**
 * How far every dot of a picture is from the edge of what is drawn on it, in dots: less than 0 inside. `alpha` says how much of each dot is covered, from 0
 * to 255, and that tells where in the dot the edge runs. Every dot looks for the closest one with an edge in it, first in its own column and then along the
 * rows (Felzenszwalb and Huttenlocher, "Distance transforms of sampled functions", 2012), and measures from there to the edge itself (Gustavson and Strand,
 * "Anti-aliased Euclidean distance transform", 2011).
 */
export function distances(alpha, w, h) {
  // All dots with an edge in them, by number: where they are, which way leads out, and how far the edge is from their middle.
  const [cols, rows, outX, outY, off] = [[], [], [], [], []],
    near = new Int32Array(w * h), // which of them is the closest in the same column, or -1
    last = new Int32Array(w).fill(-1);
  for (let y = 0, i = 0; y < h; y++) {
    const [up, down] = [y ? -w : 0, y < h - 1 ? w : 0];
    for (let x = 0; x < w; x++, i++) {
      const a = alpha[i];
      if (a) {
        const [left, right] = [x ? -1 : 0, x < w - 1 ? 1 : 0];
        if (a < 255 || !alpha[i + left] || !alpha[i + right] || !alpha[i + up] || !alpha[i + down]) {
          const [a1, a2, a3, a4] = [alpha[i + up + left], alpha[i + up + right], alpha[i + down + left], alpha[i + down + right]],
            gx = a1 + a3 - a2 - a4 + Math.SQRT2 * (alpha[i + left] - alpha[i + right]),
            gy = a1 + a2 - a3 - a4 + Math.SQRT2 * (alpha[i + up] - alpha[i + down]),
            long = Math.hypot(gx, gy);
          last[x] = rows.push(y) - 1;
          cols.push(x);
          outX.push(long ? gx / long : 0);
          outY.push(long ? gy / long : 0);
          off.push(long ? toEdge(a / 255, gx / long, gy / long) : 0.5 - a / 255);
        }
      }
      near[i] = last[x];
    }
  }
  last.fill(-1);
  for (let y = h - 1, i = w * h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--, i--) {
      const [above, below] = [near[i], last[x]];
      if (above >= 0 && rows[above] === y) last[x] = above;
      else if (below >= 0 && (above < 0 || rows[below] - y < y - rows[above])) near[i] = below;
    }
  const [col, row, ox, oy, rest] = [cols, rows, outX, outY, off].map(a => Float64Array.from(a));
  /** How far it is from a dot to the edge, by way of number `e` of those with an edge in them. `way` is 1 outside and -1 inside. */
  const by = (e, x, y, way) => {
    const dx = x - col[e],
      dy = y - row[e],
      out = dx * ox[e] + dy * oy[e],
      square = dx * dx + dy * dy;
    // Where it comes out far beside that dot, as around a corner, or on the other side of a stroke, only the way there counts.
    return (square - out * out < 0.7 && (out * way > 0 || square < 3) ? out : way * Math.sqrt(square)) + rest[e];
  };
  const far = new Float32Array(w * h),
    down = new Float64Array(w), // how far it is to that one, squared
    at = new Int32Array(w),
    from = new Float64Array(w + 1);
  for (let y = 0, i = 0; y < h; y++) {
    // Of all columns, which one is closest from where on? `at` are those, and `from` is where each begins to be.
    for (let q = 0; q < w; q++) down[q] = near[i + q] < 0 ? 1e12 : (y - row[near[i + q]]) ** 2;
    let k = 0;
    at[0] = 0;
    from[0] = -Infinity;
    from[1] = Infinity;
    for (let q = 1; q < w; q++) {
      let s;
      do {
        const r = at[k];
        s = (down[q] - down[r] + q * q - r * r) / (q - r) / 2;
      } while (s <= from[k] && --k > -1);
      k++;
      at[k] = q;
      from[k] = s;
      from[k + 1] = Infinity;
    }
    k = 0;
    const start = i;
    for (let x = 0; x < w; x++, i++) {
      while (from[k + 1] < x) k++;
      const way = alpha[i] > 127 ? -1 : 1;
      let e = near[start + at[k]];
      if (e < 0) {
        far[i] = way * 1e6; // nothing is drawn, or everything is
        continue;
      }
      let best = by(e, x, y, way);
      // The edge may be a little closer by way of the next dot along it, or the one after that. Far outside, that no longer matters.
      for (let round = 0, was = -1; round < 4 && e !== was && best < 48; round++) {
        was = e;
        const c = col[was],
          here = row[was] * w + c;
        for (let side = 0; side < 4; side++) {
          if (side === 0 ? !c : side === 1 ? c === w - 1 : side === 2 ? here < w : here >= w * (h - 1)) continue;
          const next = near[here + (side === 0 ? -1 : side === 1 ? 1 : side === 2 ? -w : w)];
          if (next < 0 || next === e) continue;
          const d = by(next, x, y, way);
          if (d * way < best * way) {
            best = d;
            e = next;
          }
        }
      }
      far[i] = best;
    }
  }
  return far;
}

/**
 * The ground after digging. For every dot: how much higher or lower it is, in km, and how much of it is fresh, from 0 to 1. The walls are as steep as loose
 * ground can stand, and some of what came out lies along the edges. `dot` is how many km a dot is wide, `km3` how much there was to dig, and `km2` how
 * much ground that covers.
 */
export function dig(alpha, w, h, dot) {
  const far = distances(alpha, w, h),
    data = new Float32Array(2 * w * h);
  let widest = 0,
    sum = 0,
    area = 0;
  for (const d of far) if (-d > widest) widest = -d;
  const deepest = Math.min(DEEPEST, widest * dot * SLOPE),
    heap = deepest * 0.14, // how high the banks are
    reach = Math.max(dot, (deepest / SLOPE) * 0.6); // and how far out they are highest
  for (let i = 0; i < far.length; i++) {
    const d = far[i] * dot;
    if (d < 0) {
      const deep = Math.min(DEEPEST, -d * SLOPE);
      data[2 * i] = -deep;
      sum += deep;
      area++;
    } else data[2 * i] = heap * (d / reach) * Math.exp(1 - d / reach);
    // Along the edges, what came out covers the old ground, thinner and thinner.
    data[2 * i + 1] = d < 0 ? 1 : 0.55 * Math.exp(-d / (reach * 0.9));
  }
  return { w, h, data, top: heap, low: -deepest, deepest, km3: sum * dot * dot, km2: area * dot * dot };
}

/** Half as large, again and again, for whoever looks from far away: [{ w, h, data }…], beginning with the picture itself. `n` numbers a dot. */
export function smaller({ w, h, data }, n = data.length / (w * h)) {
  const all = [{ w, h, data }];
  while (w > 1 || h > 1) {
    const from = all.at(-1).data,
      [W, H] = [Math.max(1, w >> 1), Math.max(1, h >> 1)],
      to = new Float32Array(n * W * H);
    for (let y = 0, i = 0; y < H; y++) {
      const y0 = Math.min(2 * y, h - 1) * w,
        y1 = Math.min(2 * y + 1, h - 1) * w;
      for (let x = 0; x < W; x++) {
        const x0 = Math.min(2 * x, w - 1),
          x1 = Math.min(2 * x + 1, w - 1);
        for (let k = 0; k < n; k++, i++) to[i] = (from[n * (y0 + x0) + k] + from[n * (y0 + x1) + k] + from[n * (y1 + x0) + k] + from[n * (y1 + x1) + k]) / 4;
      }
    }
    all.push({ w: W, h: H, data: to });
    [w, h] = [W, H];
  }
  return all;
}

/** The pieces of real ground: how many heights across and down, and how many km from one to the next. See tools/make-ground.py. */
export const GRID = { w: 1536, h: 1024, step: (Math.PI * MOON_R) / 180 / 64 };
/**
 * Heights as that tool packs them: how much each differs from what its neighbors to the west and north let us expect, in meters over the mean radius. The
 * answer is in km over the middle height of the piece, with the highest and the lowest.
 */
export function unpackHeights(bytes, { w, h } = GRID) {
  const n = w * h,
    data = new Float32Array(n),
    row = new Int32Array(w); // the one before
  if (bytes.length !== 2 * n) throw new Error('that is not a piece of ground');
  let sum = 0,
    top = -Infinity,
    low = Infinity;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0, left = 0, corner = 0; x < w; x++, i++) {
      const z = bytes[i] | (bytes[n + i] << 8),
        here = ((z >>> 1) ^ -(z & 1)) + left + row[x] - corner;
      corner = row[x];
      row[x] = left = here;
      data[i] = here / 1000;
      sum += here;
      if (here > top) top = here;
      if (here < low) low = here;
    }
  const mean = sum / n / 1000;
  for (let i = 0; i < n; i++) data[i] -= mean;
  return { w, h, data, top: top / 1000 - mean, low: low / 1000 - mean, mean };
}

// --- What the page asks for ---------------------------------------------------------------------------------------------------------------
/** The ground around words. `rgba` are the pixels of a picture with nothing on it but them, and `dot` is how many km wide each is. */
export function dug({ rgba, w, h, dot }) {
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[4 * i + 3];
  const { data, top, low, deepest, km3, km2 } = dig(alpha, w, h, dot);
  return { levels: smaller({ w, h, data }), top, low, deepest, km3, km2 };
}
/** A piece of real ground, from its file. */
export async function unpacked(file) {
  const bytes = await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
    { w, h, data, top, low } = unpackHeights(new Uint8Array(bytes));
  return { levels: smaller({ w, h, data }), top, low };
}
