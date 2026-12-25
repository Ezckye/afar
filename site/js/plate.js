// Which stars a photo of the night sky shows: first the dots in it, then the one way of laying the sky over them that fits. Astronomers call it
// solving a plate, from the glass plates that photos were once taken on. All of it is sums, so it runs on the device, in plate.worker.js.
//
// A photo is taken as what a straight lens makes: a direction (x, y, z) as the camera sees it, x to the right, y up and z backwards, lands
// `lens` * x / -z to the right of the middle. `lens` is in pixels, and it is what tells a wide view from a narrow one.
import { add, mul, dot, cross, unit, apply, transpose, clamp, RAD } from './math.js';

// --- The dots -------------------------------------------------------------------------------------------------------------

/** Around a dot, this far out, the sky has to be darker again, all around. */
const RING = 6;
const AROUND = Array.from({ length: 16 }, (_, i) => [Math.round(RING * Math.cos((i * Math.PI) / 8)), Math.round(RING * Math.sin((i * Math.PI) / 8))]);

/** How bright a photo is, one number a pixel from 0 to 255, out of the four that a canvas gives. */
export function grayOf(rgba) {
  const gray = new Float32Array(rgba.length / 4);
  for (let i = 0; i < gray.length; i++) gray[i] = 0.3 * rgba[i * 4] + 0.5 * rgba[i * 4 + 1] + 0.2 * rgba[i * 4 + 2];
  return gray;
}

/** Half as wide and half as high. */
function halved({ gray, w, h }) {
  const a = w >> 1,
    b = h >> 1,
    out = new Float32Array(a * b);
  for (let y = 0; y < b; y++)
    for (let x = 0; x < a; x++) {
      const i = y * 2 * w + x * 2;
      out[y * a + x] = (gray[i] + gray[i + 1] + gray[i + w] + gray[i + w + 1]) / 4;
    }
  return { gray: out, w: a, h: b };
}

/** A little blur, which is what makes a dot stand out from the noise of single pixels. */
function softened({ gray, w, h }) {
  const across = new Float32Array(w * h),
    out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      across[i] = (gray[i - (x > 0)] + 2 * gray[i] + gray[i + (x < w - 1)]) / 4;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      out[i] = (across[i - (y > 0) * w] + 2 * across[i] + across[i + (y < h - 1) * w]) / 4;
    }
  return out;
}

/** How restless the picture is in each square of `side` pixels: clouds and leaves are, a clear sky isn't. */
function unrest(soft, w, h, side) {
  const cols = Math.ceil(w / side),
    rows = Math.ceil(h / side),
    out = new Float32Array(cols * rows),
    held = new Float32Array(side * side);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      let n = 0;
      // The steps between pixels that stand a ring apart. Half of them are smaller than the middle one, whatever stars there are.
      for (let y = r * side; y < Math.min(h - RING, (r + 1) * side); y += 2)
        for (let x = c * side; x < Math.min(w - RING, (c + 1) * side); x += 2) {
          const i = y * w + x;
          held[n++] = Math.abs(soft[i] - (soft[i + RING] + soft[i + RING * w]) / 2);
        }
      const some = held.subarray(0, n).sort();
      out[r * cols + c] = n ? some[n >> 1] / 0.826 : 1; // for plain noise, that is how far a pixel strays
    }
  return { at: (x, y) => out[Math.floor(y / side) * cols + Math.floor(x / side)] };
}

/** The dots of one size: { x, y, light, wide, out }, places in pixels from the top left corner, `out` is how far one stands out of its sky. */
function dotsOf(picture) {
  const { gray, w, h } = picture,
    soft = softened(picture),
    noise = unrest(soft, w, h, 32),
    ring = AROUND.map(([x, y]) => y * w + x),
    arcs = new Float32Array(8),
    found = [];
  for (let y = RING + 1; y < h - RING - 1; y++)
    for (let x = RING + 1; x < w - RING - 1; x++) {
      const i = y * w + x,
        v = soft[i];
      if (v < 2 || v <= soft[i - 1] || v < soft[i + 1] || v <= soft[i - w] || v < soft[i + w]) continue;
      if (v <= soft[i - w - 1] || v <= soft[i - w + 1] || v < soft[i + w - 1] || v < soft[i + w + 1]) continue;
      for (let k = 0; k < 8; k++) arcs[k] = (soft[i + ring[k * 2]] + soft[i + ring[k * 2 + 1]]) / 2;
      arcs.sort();
      const around = (arcs[3] + arcs[4]) / 2,
        still = Math.max(noise.at(x, y), 0.35),
        // A star may stand next to another, so one of the eight sides doesn't count.
        out = v - arcs[6];
      if (out < 3.5 * still + 1 || v - around < 5 * still) continue;
      // The middle of its light, taken twice, because the first time it was measured around the brightest pixel.
      let cx = x,
        cy = y,
        light = 0,
        wide = 0;
      for (let pass = 0; pass < 2; pass++) {
        const mx = Math.round(cx),
          my = Math.round(cy);
        let sx = 0,
          sy = 0,
          sr = 0;
        light = 0;
        for (let dy = -4; dy <= 4; dy++)
          for (let dx = -4; dx <= 4; dx++) {
            if (dx * dx + dy * dy > 18) continue;
            const more = gray[clamp(my + dy, 0, h - 1) * w + clamp(mx + dx, 0, w - 1)] - around;
            if (more <= 0) continue;
            light += more;
            sx += more * dx;
            sy += more * dy;
            sr += more * (dx * dx + dy * dy);
          }
        if (!light) break;
        cx = mx + clamp(sx / light, -2, 2);
        cy = my + clamp(sy / light, -2, 2);
        wide = Math.sqrt(sr / light);
      }
      if (light) found.push({ x: cx + 0.5, y: cy + 0.5, light, wide, out });
    }
  return found;
}

/**
 * All dots of a photo, the clearest first: { x, y, light, wide, out }. It is looked at in three sizes, because a planet or a star out of focus
 * can be a large blob. A wisp of cloud gives a lot of light too, but hardly stands out of its sky, so both count.
 */
export function dotsIn(gray, w, h, most = 1500) {
  let picture = { gray, w, h },
    size = 1;
  const all = [];
  for (; size <= 4 && Math.min(picture.w, picture.h) > 60; size *= 2, picture = halved(picture))
    for (const d of dotsOf(picture)) {
      const one = { x: d.x * size, y: d.y * size, light: d.light * size * size, wide: d.wide * size, out: d.out },
        near = 3 * size + 1,
        same = all.find(o => Math.abs(o.x - one.x) < near + o.wide && Math.abs(o.y - one.y) < near + o.wide);
      if (!same) all.push(one);
      else if (one.light > same.light && one.out > same.out * 0.4) {
        // A blob that was too large for the finer look: only now its middle can be told.
        if (one.out > same.out * 0.8) ((same.x = one.x), (same.y = one.y));
        same.light = one.light;
        same.wide = Math.max(same.wide, one.wide);
      }
    }
  const clear = d => d.out * Math.sqrt(d.light);
  return all.sort((a, b) => clear(b) - clear(a)).slice(0, most);
}

// --- The sky --------------------------------------------------------------------------------------------------------------

/** So many of the brightest stars should lie within the photo for the first try. More take longer, fewer leave too much to luck. */
const WITHIN = 25;
/** Of all places in the sky, this many lie close enough to a star to count as a hit by luck. */
const LUCK = 0.05;
/** A dot may be a fainter star than those that pairs are made of. */
const DEEPER = 1.7;
/** Two dots that are closer than this, as a part of the whole view, say little about which way is up. */
const APART = 0.12;

/** The stars in the shape the search needs, brightest first. `dirs` holds three numbers a star, `mags` how bright each is. */
export function atlasOf(dirs, mags) {
  const count = mags.length,
    levels = new Map(),
    belts = new Map();

  /** For every pair of the `n` brightest stars, from `least` to `most` apart: three axes that stand still with the two, sorted by how far apart. */
  function pairsOf(n, least, most) {
    const far = Math.cos(most),
      close = Math.cos(least),
      bins = Math.ceil(most / BIN) + 1,
      starts = new Uint32Array(bins + 1);
    let next, axes;
    // Once to count them, and once to write them down in their places.
    for (const count of [true, false]) {
      for (let i = 0; i < n * 3; i += 3) {
        const x = dirs[i],
          y = dirs[i + 1],
          z = dirs[i + 2];
        for (let j = i + 3; j < n * 3; j += 3) {
          const d = x * dirs[j] + y * dirs[j + 1] + z * dirs[j + 2];
          if (d < far || d > close) continue;
          const bin = Math.floor(Math.acos(d) / BIN);
          if (count) {
            starts[bin + 1]++;
            continue;
          }
          const at = next[bin]++ * 9,
            // The same as framed(), written out.
            m = 1 / Math.sqrt(2 + 2 * d),
            s = 1 / Math.sqrt(1 - d * d),
            a0 = (x + dirs[j]) * m,
            a1 = (y + dirs[j + 1]) * m,
            a2 = (z + dirs[j + 2]) * m,
            b0 = (y * dirs[j + 2] - z * dirs[j + 1]) * s,
            b1 = (z * dirs[j] - x * dirs[j + 2]) * s,
            b2 = (x * dirs[j + 1] - y * dirs[j]) * s;
          axes[at] = a0;
          axes[at + 1] = a1;
          axes[at + 2] = a2;
          axes[at + 3] = b0;
          axes[at + 4] = b1;
          axes[at + 5] = b2;
          axes[at + 6] = a1 * b2 - a2 * b1;
          axes[at + 7] = a2 * b0 - a0 * b2;
          axes[at + 8] = a0 * b1 - a1 * b0;
        }
      }
      if (!count) break;
      for (let b = 0; b < bins; b++) starts[b + 1] += starts[b];
      next = starts.slice();
      axes = new Float32Array(starts[bins] * 9);
    }
    return { starts, axes, bins };
  }

  /** A map of the sky on the six sides of a cube, with a 1 wherever one of the `n` brightest stars is less than `reach` away. */
  function mapOf(n, reach) {
    const size = Math.ceil(2.86 / reach),
      cells = new Uint8Array(size * size * 6);
    for (let i = 0; i < n; i++) {
      const s = star(i),
        a = unit(cross(s, Math.abs(s[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0])),
        b = cross(s, a);
      for (let u = -3; u <= 3; u++)
        for (let v = -3; v <= 3; v++)
          if (u * u + v * v <= 9) cells[cellOf(add(s, add(mul(a, (u / 3) * reach), mul(b, (v / 3) * reach))), size)] = 1;
    }
    return { cells, size };
  }

  const star = i => [dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]];
  return {
    count,
    star,
    mags,
    /** What a search needs that expects WITHIN of the `n` brightest stars in the photo. */
    level(n, wide) {
      if (!levels.has(n)) {
        const seen = Math.min(count, Math.round(n * DEEPER)),
          reach = Math.sqrt((4 * LUCK) / seen);
        levels.set(n, { n, seen, reach, pairs: pairsOf(n, wide * APART * 0.8, Math.min(2.2, wide * 1.25)), map: mapOf(seen, reach) });
      }
      return levels.get(n);
    },
    /** The nearest of the `n` brightest stars to a direction, no more than `reach` away: its number, or -1. */
    nearest(dir, n, reach) {
      if (!belts.has(n)) {
        const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => dirs[a * 3 + 2] - dirs[b * 3 + 2]);
        belts.set(n, { order: Uint32Array.from(order), heights: Float64Array.from(order, i => dirs[i * 3 + 2]) });
      }
      const { order, heights } = belts.get(n);
      let low = 0,
        high = n,
        best = -1,
        least = Math.cos(reach);
      while (low < high) {
        const mid = (low + high) >> 1;
        if (heights[mid] < dir[2] - reach) low = mid + 1;
        else high = mid;
      }
      for (; low < n && heights[low] <= dir[2] + reach; low++) {
        const i = order[low] * 3,
          d = dirs[i] * dir[0] + dirs[i + 1] * dir[1] + dirs[i + 2] * dir[2];
        if (d > least) ((least = d), (best = order[low]));
      }
      return best;
    },
  };
}

/** Distances between two stars are sorted into boxes this wide. */
const BIN = 0.02 * RAD;
/** Three axes that stand still with two directions: their middle, what is square to both, and the third. */
function framed(a, b) {
  const middle = unit(add(a, b)),
    across = unit(cross(a, b));
  return [middle, across, cross(middle, across)];
}
/** In which cell of the cube a direction lies. */
function cellOf([x, y, z], size) {
  const ax = Math.abs(x),
    ay = Math.abs(y),
    az = Math.abs(z);
  let side, u, v;
  if (ax >= ay && ax >= az) ((side = x > 0 ? 0 : 1), (u = y / ax), (v = z / ax));
  else if (ay >= az) ((side = y > 0 ? 2 : 3), (u = x / ay), (v = z / ay));
  else ((side = z > 0 ? 4 : 5), (u = x / az), (v = y / az));
  const half = size / 2 - 1e-6;
  return (side * size + (((v + 1) * half) | 0)) * size + (((u + 1) * half) | 0);
}

// --- Laying one over the other ------------------------------------------------------------------------------------------------

/**
 * How a photo was taken: { turn, lens, bend, wave, edge, mid, w, h }. `turn` holds the camera's right, up and backwards in the sky, `bend` is how much
 * the lens bends straight lines, `wave` how much it bends them back further out, `mid` is where its middle lies in the photo. `edge` is how far out
 * the last star is: nothing tells how it goes on from there, so it bends no further.
 * This says where a direction lands in it, in pixels from the top left corner, or null if it is behind the camera.
 */
export function landing(pose, dir) {
  const [x, y, z] = apply(pose.turn, dir);
  if (z > -0.02) return null;
  const u = x / -z,
    v = y / -z,
    far = u * u + v * v;
  // What bends back would bring stars into the photo that are far outside of it.
  if (far > (0.34 * (pose.w * pose.w + pose.h * pose.h)) / (pose.lens * pose.lens)) return null;
  const k = pose.lens * stretch(pose, far);
  return [pose.mid[0] + k * u, pose.mid[1] - k * v];
}
const stretch = ({ bend, wave, edge = Infinity }, r2) => {
  const far = Math.min(r2, edge);
  return 1 + (bend + wave * far) * far;
};
/** And this, which direction a place in the photo shows. */
export function lookingAt(pose, x, y) {
  const a = (x - pose.mid[0]) / pose.lens,
    b = (pose.mid[1] - y) / pose.lens;
  let k = 1;
  if (pose.bend || pose.wave) for (let i = 0; i < 8; i++) k = stretch(pose, (a * a + b * b) / (k * k));
  return apply(transpose(pose.turn), unit([a / k, b / k, -1]));
}

/** Which of the dots lie on which of the `n` brightest stars: [dot, star, how far off in pixels]. No star is taken twice. */
function matches(dots, pose, atlas, n, reach) {
  const best = new Map();
  dots.forEach((d, i) => {
    const dir = lookingAt(pose, d.x, d.y),
      s = atlas.nearest(dir, n, reach);
    if (s < 0) return;
    const at = landing(pose, atlas.star(s));
    if (!at) return;
    const off = Math.hypot(at[0] - d.x, at[1] - d.y),
      other = best.get(s);
    if (!other || off < other[2]) best.set(s, [i, s, off]);
  });
  return [...best.values()];
}

/** The same view, moved a little: three small turns, the lens, its bend, its middle, and its wave. */
function nudged(pose, [a, b, c, lens, bend, x, y, wave]) {
  const [r, u, k] = pose.turn,
    right = unit(add(r, add(mul(u, c), mul(k, -b)))),
    up = add(u, add(mul(r, -c), mul(k, a))),
    back = unit(cross(right, up));
  return {
    ...pose,
    turn: [right, cross(back, right), back],
    lens: pose.lens * Math.exp(lens),
    bend: pose.bend + bend,
    wave: pose.wave + wave,
    mid: [pose.mid[0] + x * pose.w, pose.mid[1] + y * pose.w],
  };
}
/**
 * What is known before looking: lenses bend a little at most, and the middle of the lens is close to the middle of the photo unless it was cut.
 * The wave only gets free when there are many stars to tell. An iPhone's main camera has one, of three pixels in 2,000.
 */
const LOOSE = [Infinity, Infinity, Infinity, Infinity, 0.05, 0.02, 0.02, 1e-4],
  FREE = [...LOOSE.slice(0, 7), 0.1];

/** The view that brings the dots closest to their stars. `pairs` as `matches` gives them. */
function fitted(pose, pairs, dots, atlas, rounds = 3, loose = LOOSE) {
  const size = loose.length;
  let now = pose;
  for (let round = 0; round < rounds; round++) {
    const off = (p, [i, s]) => {
        const at = landing(p, atlas.star(s));
        return at ? [(at[0] - dots[i].x) / p.lens, (at[1] - dots[i].y) / p.lens] : [0, 0];
      },
      tiny = 1e-5,
      moved = loose.map((_, k) => nudged(now, loose.map((__, m) => (m === k ? tiny : 0)))),
      a = Array.from({ length: size }, () => new Float64Array(size + 1)),
      spread = pose.spread ?? 0.0015; // how far off a dot usually is, against how loose the rest may be
    for (const pair of pairs) {
      const here = off(now, pair),
        slopes = moved.map(p => off(p, pair).map((v, axis) => (v - here[axis]) / tiny));
      for (let axis = 0; axis < 2; axis++)
        for (let k = 0; k < size; k++) {
          for (let m = 0; m < size; m++) a[k][m] += slopes[k][axis] * slopes[m][axis];
          a[k][size] -= slopes[k][axis] * here[axis];
        }
    }
    const gone = [0, 0, 0, 0, now.bend, (now.mid[0] - now.w / 2) / now.w, (now.mid[1] - now.h / 2) / now.w, now.wave];
    for (let k = 0; k < size; k++) {
      const firm = (spread / loose[k]) ** 2;
      a[k][k] += firm + 1e-12;
      a[k][size] -= firm * gone[k];
    }
    const step = solved(a);
    if (!step) return null;
    now = nudged(now, step);
    if (!(now.lens > 0) || Math.abs(now.bend) > 0.4) return null;
  }
  return now;
}
/** Linear equations, by elimination. Each row ends with its right side. */
function solved(a) {
  const n = a.length;
  for (let k = 0; k < n; k++) {
    let top = k;
    for (let r = k + 1; r < n; r++) if (Math.abs(a[r][k]) > Math.abs(a[top][k])) top = r;
    if (Math.abs(a[top][k]) < 1e-14) return null;
    [a[k], a[top]] = [a[top], a[k]];
    for (let r = 0; r < n; r++) {
      if (r === k) continue;
      const f = a[r][k] / a[k][k];
      for (let c = k; c <= n; c++) a[r][c] -= f * a[k][c];
    }
  }
  return a.map((row, k) => row[n] / row[k]);
}

/** The logarithm of the odds that at least `k` of `n` tries are hits if each is one with the chance `p`. */
export function luck(n, k, p) {
  if (k <= 0) return 0;
  let term = 0; // the logarithm of n over k, times p^k, times (1-p)^(n-k)
  for (let i = 0; i < k; i++) term += Math.log((n - i) / (i + 1));
  term += k * Math.log(p) + (n - k) * Math.log(1 - p);
  let sum = 1,
    next = 1;
  for (let i = k; i < n; i++) ((next *= (((n - i) / (i + 1)) * p) / (1 - p)), (sum += next));
  return Math.min(0, (term + Math.log(sum)) / Math.LN10);
}

/** Which of the `n` brightest stars a view should show, brightest first. */
export function shown(pose, atlas, n) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const at = landing(pose, atlas.star(i));
    if (at && at[0] >= 0 && at[1] >= 0 && at[0] < pose.w && at[1] < pose.h) list.push(i);
  }
  return list;
}

/** From a first idea to a view that fits, or null. It comes with its `odds`: ten to the power of that, against luck. */
function settle(idea, dots, atlas, level) {
  let pose = idea;
  const some = dots.slice(0, 60);
  for (const part of [1.3, 0.8, 0.5, 0.3, 0.2]) {
    const pairs = matches(some, pose, atlas, level.seen, level.reach * part);
    if (pairs.length < 5) return null;
    pose = fitted(pose, pairs, some, atlas, 2);
    if (!pose) return null;
  }
  const reach = Math.max(3 / pose.lens, level.reach * 0.12),
    pairs = matches(some, pose, atlas, level.seen, reach),
    bright = shown(pose, atlas, level.seen),
    chance = Math.min(0.5, (bright.length * Math.PI * (reach * pose.lens) ** 2) / (pose.w * pose.h));
  // Two of them were used to find the view, and the lens took another.
  let odds = 0;
  for (const n of [15, 25, 40, 60]) {
    const tried = Math.min(n, some.length),
      hits = pairs.filter(([i]) => i < tried).length;
    odds = Math.min(odds, luck(tried - 3, hits - 3, chance));
  }
  // The brightest stars of the view should be among those that were found. By luck, a bright one is no likelier to be hit than a faint one.
  let first = 0;
  for (const s of bright.slice(0, 8)) first += pairs.some(p => p[1] === s);
  odds += luck(Math.min(8, bright.length), first, clamp(pairs.length / bright.length, 0.02, 0.9));
  // A lens that bends a lot, or a photo cut from the side of a larger one, are rare, so they speak against a view.
  const odd = (pose.bend / LOOSE[4]) ** 2 + ((pose.mid[0] / pose.w - 0.5) / LOOSE[5]) ** 2 + (((pose.mid[1] - pose.h / 2) / pose.w) / LOOSE[6]) ** 2;
  return { ...pose, level, odds: -odds - odd / 2 / Math.LN10, hits: pairs.length };
}

// --- The search -----------------------------------------------------------------------------------------------------------

/** Pairs are made of the clearest dots: of a few first and then, if that led nowhere, of a few more. All of these have to agree. */
const PAIRED = [8, 14],
  ASKED = 30;
/** Each step in the width of view changes it by this much. */
const STEP = 0.012;
/**
 * What the odds have to be, as a power of ten, before a view counts as found. Millions of ways are tried, so luck gets far too: dots that were
 * thrown at random reached 2 with eight of them, 6 with fifteen, 9 with thirty and 11 with sixty. Real photos reach 50 and more.
 */
export const enough = dots => Math.max(9, 6 + 10 * Math.log10(Math.min(dots, 60) / 8));
/** The levels of depth: how many of the brightest stars are looked at. */
const DEPTHS = Array.from({ length: 11 }, (_, i) => Math.round(130 * 1.5 ** i));

/** How much of the whole sky a photo shows, from 0 to 1. */
export const share = (w, h, lens) => Math.asin((w * h) / 4 / Math.sqrt((lens * lens + (w * w) / 4) * (lens * lens + (h * h) / 4))) / Math.PI;
/** Focal lengths are told for old film, whose picture was 36 by 24 mm. This makes pixels of them, by the diagonal, and back. */
export const lensOf = (mm, w, h) => (mm / 43.267) * Math.hypot(w, h);
export const filmOf = (lens, w, h) => (lens * 43.267) / Math.hypot(w, h);

/** Ways of laying the sky over the dots with a lens of this length, the best few of them. */
function ideas(dots, w, h, lens, atlas, round) {
  const wide = 2 * Math.atan(Math.hypot(w, h) / 2 / lens),
    wanted = WITHIN / share(w, h, lens),
    n = Math.min(atlas.count, DEPTHS.reduce((best, d) => (Math.abs(Math.log(d / wanted)) < Math.abs(Math.log(best / wanted)) ? d : best))),
    level = atlas.level(n, wide),
    { starts, axes, bins } = level.pairs,
    { cells, size } = level.map,
    half = size / 2 - 1e-6,
    seen = dots.slice(0, ASKED).map(d => unit([d.x - w / 2, h / 2 - d.y, -lens])),
    count = seen.length,
    own = new Float64Array(count * 3),
    found = [];
  let least = 5;
  for (let j = 1; j < Math.min(PAIRED[round], count); j++)
    for (let i = 0; i < j; i++) {
      if (round && j < PAIRED[0]) continue; // asked already
      const apart = Math.acos(clamp(dot(seen[i], seen[j]), -1, 1));
      if (apart < wide * APART) continue;
      const mine = framed(seen[i], seen[j]);
      let m = 0;
      for (let k = 0; k < count; k++) {
        if (k === i || k === j) continue;
        for (let a = 0; a < 3; a++) own[m++] = dot(seen[k], mine[a]);
      }
      const asked = m / 3,
        // Every pair of stars is asked once in the whole search, at the width of view where it fits these two dots.
        from = starts[clamp(Math.round((apart * (1 - STEP / 2)) / BIN), 0, bins)],
        to = starts[clamp(Math.round((apart * (1 + STEP / 2)) / BIN), 0, bins)];
      for (let p = from; p < to; p++) {
        const o = p * 9,
          a0 = axes[o],
          a1 = axes[o + 1],
          a2 = axes[o + 2];
        for (let way = 1; way >= -1; way -= 2) {
          const b0 = way * axes[o + 3],
            b1 = way * axes[o + 4],
            b2 = way * axes[o + 5],
            c0 = way * axes[o + 6],
            c1 = way * axes[o + 7],
            c2 = way * axes[o + 8];
          let hits = 0,
            k = 0;
          for (; k < asked; k++) {
            if ((k === 4 && !hits) || (k === 9 && hits < 2) || (k === 17 && hits < 4)) break;
            const u = own[k * 3],
              v = own[k * 3 + 1],
              t = own[k * 3 + 2],
              x = u * a0 + v * b0 + t * c0,
              y = u * a1 + v * b1 + t * c1,
              z = u * a2 + v * b2 + t * c2,
              ax = x < 0 ? -x : x,
              ay = y < 0 ? -y : y,
              az = z < 0 ? -z : z;
            // The same as cellOf, written out, because this runs many million times.
            let q;
            if (ax >= ay && ax >= az) q = ((x > 0 ? 0 : size) + (((z / ax + 1) * half) | 0)) * size + (((y / ax + 1) * half) | 0);
            else if (ay >= az) q = ((y > 0 ? 2 * size : 3 * size) + (((z / ay + 1) * half) | 0)) * size + (((x / ay + 1) * half) | 0);
            else q = ((z > 0 ? 4 * size : 5 * size) + (((y / az + 1) * half) | 0)) * size + (((x / az + 1) * half) | 0);
            hits += cells[q];
          }
          if (hits < least || k < asked) continue;
          found.push({ hits, mine, theirs: [[a0, a1, a2], [b0, b1, b2], [c0, c1, c2]] });
          if (found.length > 120) {
            found.sort((a, b) => b.hits - a.hits).length = 12;
            least = Math.max(least, found[11].hits);
          }
        }
      }
    }
  return found
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 12)
    .map(({ hits, mine, theirs }) => ({
      hits,
      level,
      // From the camera's axes to those of the pair, and from there to the sky.
      pose: { turn: [0, 1, 2].map(k => [0, 1, 2].map(axis => mine[0][k] * theirs[0][axis] + mine[1][k] * theirs[1][axis] + mine[2][k] * theirs[2][axis])), lens, bend: 0, wave: 0, mid: [w / 2, h / 2], w, h },
    }));
}

/** The same view as if the lens were straight and its middle in the middle of the photo. */
function plain(pose) {
  const [x, y] = [pose.w / 2, pose.h / 2],
    back = mul(lookingAt(pose, x, y), -1),
    right = unit(cross(add(lookingAt(pose, x, y - 9), back), back));
  return { ...pose, turn: [right, cross(back, right), back], bend: 0, wave: 0, mid: [x, y] };
}
/** A first find can be a little off, with half of the stars missed. This tries the views around it, and takes the one that fits best. */
function polished(view, dots, atlas) {
  const from = plain(view);
  let best = view;
  for (const wider of [0.94, 0.96, 0.98, 1, 1.02, 1.04, 1.06]) {
    const other = settle({ ...from, lens: view.lens * wider }, dots, atlas, view.level);
    if (other?.odds > best.odds) best = other;
  }
  return best;
}

/**
 * Finds out where a photo looks. `dots` as `dotsIn` gives them, `mm` is the focal length if the photo says it (as on old film), `tell` hears how
 * far the search is, from 0 to 1. The answer is a pose with its `odds`, or null.
 */
export function recognize(dots, w, h, atlas, { mm, tell } = {}) {
  if (dots.length < 6) return null;
  // First what the photo says itself, then what phones and cameras usually have, then everything between a fisheye and a small telescope.
  const usual = lensOf(26, w, h),
    lenses = [];
  for (let k = Math.ceil(Math.log(11 / 26) / STEP); 26 * Math.exp(k * STEP) < 170; k++) lenses.push(usual * Math.exp(k * STEP));
  const told = mm > 8 && mm < 170 ? lensOf(mm, w, h) : 0,
    far = lens => (told && Math.abs(Math.log(lens / told)) < 0.12 ? Math.abs(Math.log(lens / told)) - 9 : Math.abs(Math.log(lens / usual)));
  lenses.sort((a, b) => far(a) - far(b));
  let best = null;
  for (const round of [0, 1])
    for (const [i, lens] of lenses.entries()) {
      tell?.((round * 0.4 + (i / lenses.length) * (round ? 0.6 : 0.4)));
      for (const { pose, level } of ideas(dots, w, h, lens, atlas, round)) {
        const view = settle(pose, dots, atlas, level);
        if (view && (!best || view.odds > best.odds)) best = view;
      }
      if (best?.odds > enough(dots.length)) return polished(best, dots, atlas);
    }
  return best && { ...best, unsure: true };
}

// --- Star by star ------------------------------------------------------------------------------------------------------------

/**
 * With the view known, every dot that is a star gets to know which one: { pose, pairs: [[dot, star, off]], off }. `off` is how many pixels a dot
 * usually is from where its star should be.
 */
export function readStars(found, dots, atlas) {
  let pose = found,
    off = 3,
    pairs = [];
  // Every round looks at more dots and at fainter stars, and is stricter about where they lie.
  for (const [many, times] of [[60, 1.7], [120, 3], [250, 6], [500, 12], [1500, 30]]) {
    const n = Math.min(atlas.count, Math.round((WITHIN / share(pose.w, pose.h, pose.lens)) * times)),
      some = dots.slice(0, many),
      reach = clamp(off * 3, 1.5, 6);
    pairs = matches(some, pose, atlas, n, (reach * 1.6) / pose.lens).filter(p => p[2] < reach);
    // Where stars stand as close as this, a dot would find one everywhere.
    if ((shown(pose, atlas, n).length * Math.PI * reach ** 2) / (pose.w * pose.h) > 0.08 || pairs.length < 6) break;
    const next = fitted({ ...pose, spread: 0.0004 }, pairs, some, atlas, 3, pairs.length > 40 ? FREE : LOOSE);
    if (!next) break;
    pose = next;
    off = Math.sqrt(matches(some, pose, atlas, n, (reach * 1.6) / pose.lens).filter(p => p[2] < reach).reduce((sum, p) => sum + p[2] ** 2, 0) / pairs.length);
  }
  const out = pairs
    .map(([i]) => {
      const [x, y, z] = apply(pose.turn, lookingAt(pose, dots[i].x, dots[i].y));
      return (x * x + y * y) / (z * z);
    })
    .sort((a, b) => a - b);
  return { pose: { ...pose, edge: out[Math.floor(out.length * 0.98)] ?? Infinity }, pairs, off };
}
