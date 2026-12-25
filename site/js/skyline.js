// Where the sky ends: which part of a photo is sky, and which is roofs, trees and people in front of it. There is no trained network in here, only what
// anybody can see: the sky begins at the top, has hardly any texture, and stops at the first hard edge below. That idea is Shen and Wang's (2013). Which
// edge is hard enough is settled by how many words it takes to describe both parts, and the edge gets as fine as the photo with a guided filter, weighted
// as in Google's "Sky Optimization" (Liba and others, 2020). All of it works on a small copy of the photo. Nothing here knows about the page.
import { DEG, RAD, clamp, dot } from './math.js';

/** The mean over a square around every dot, `r` dots to each side, smaller at the borders of the picture. */
export function around(src, w, h, r, out = new Float32Array(w * h)) {
  const sums = new Float64Array((w + 1) * (h + 1));
  for (let y = 0, i = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++, i++) {
      row += src[i];
      sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1] + row;
    }
  }
  for (let y = 0, i = 0; y < h; y++) {
    const a = Math.max(0, y - r) * (w + 1),
      b = Math.min(h, y + r + 1) * (w + 1),
      tall = (b - a) / (w + 1);
    for (let x = 0; x < w; x++, i++) {
      const c = Math.max(0, x - r),
        d = Math.min(w, x + r + 1);
      out[i] = (sums[b + d] - sums[a + d] - sums[b + c] + sums[a + c]) / (tall * (d - c));
    }
  }
  return out;
}

/** Light, blue against yellow, and red against green, each from 0 to 1 or around 0. */
function tones(rgba, n) {
  const l = new Float32Array(n),
    u = new Float32Array(n),
    v = new Float32Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    const r = rgba[o] / 255,
      g = rgba[o + 1] / 255,
      b = rgba[o + 2] / 255;
    l[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    u[i] = b - l[i];
    v[i] = r - l[i];
  }
  return [l, u, v];
}

/** How hard the edge is at every dot. */
function edges([l, u, v], w, h) {
  const out = new Float32Array(w * h);
  const slope = (m, x, y) => {
    const at = (dx, dy) => m[clamp(y + dy, 0, h - 1) * w + clamp(x + dx, 0, w - 1)],
      gx = at(1, -1) + 2 * at(1, 0) + at(1, 1) - at(-1, -1) - 2 * at(-1, 0) - at(-1, 1),
      gy = at(-1, 1) + 2 * at(0, 1) + at(1, 1) - at(-1, -1) - 2 * at(0, -1) - at(1, -1);
    return gx * gx + gy * gy;
  };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) out[i] = Math.sqrt(slope(l, x, y) + slope(u, x, y) + slope(v, x, y));
  return out;
}

/** How much of a part of it is sky. */
const share = (sky, from, to) => sky.subarray(from, to).reduce((sum, is) => sum + is, 0) / (to - from);
/** How much a cloud of colors is spread out: the determinant of its covariance, given as xx, yy, zz, xy, xz, yz. */
const cloud = ([a, b, c, d, e, f]) => Math.max(1e-6, a * (b * c - f * f) - d * (d * c - f * e) + e * (d * f - b * e));

/**
 * The first guess: the sky is what can be reached from the upper border of the picture without crossing an edge that is harder than a limit. The right limit
 * is the one that takes the fewest words to describe both parts: a mixture of roofs and sky is hard to describe, and so is a sky that is torn apart.
 * With `odds`, more is known than what the picture shows: see oddsOf.
 */
function firstGuess(rgba, rough, w, h, odds) {
  const n = w * h,
    S = 9,
    whole = new Float64Array(S + 1),
    sky = new Uint8Array(n),
    each = i => {
      const o = i * 4,
        [r, g, b] = [rgba[o], rgba[o + 1], rgba[o + 2]];
      return [1, r, g, b, r * r, g * g, b * b, r * g, r * b, g * b];
    },
    bits = s => {
      const [m, r, g, b, rr, gg, bb, rg, rb, gb] = s;
      if (m < 1) return 0;
      const [mr, mg, mb] = [r / m, g / m, b / m];
      return m * Math.log(cloud([rr / m - mr * mr + 4, gg / m - mg * mg + 4, bb / m - mb * mb + 4, rg / m - mr * mg, rb / m - mr * mb, gb / m - mg * mb]));
    };
  for (let i = 0; i < n; i++) each(i).forEach((q, k) => (whole[k] += q));
  const all = bits(whole),
    up = new Float64Array(S + 1),
    waiting = [];
  let best = { gain: 0, limit: 0.3, sky: sky.slice() },
    edge = new Set(odds?.above),
    likely = 0, // how well the heights go with it
    uneven = 0; // how much texture there is in the sky
  const can = odds ? i => odds.each[i] > -Infinity : () => true,
    take = i => {
      sky[i] = 1;
      each(i).forEach((q, k) => (up[k] += q));
      waiting.push(i);
      if (odds) ((likely += odds.each[i]), (uneven += rough[i]));
    };
  if (odds) for (let i = 0; i < n; i++) if (can(i)) likely -= odds.each[i] / 2;
  if (odds) best.gain = likely / n; // if there is no sky at all
  // The limit rises, and the sky can only grow with it. So go on from where the last one stopped.
  if (!odds) for (let x = 0; x < w; x++) edge.add(x);
  for (let k = 0; k < 56; k++) {
    const limit = 0.03 * 1.08 ** k,
      later = new Set();
    for (const i of edge) if (!sky[i]) rough[i] < limit ? take(i) : later.add(i);
    while (waiting.length) {
      const i = waiting.pop(),
        x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !sky[j] && can(j)) rough[j] < limit ? take(j) : later.add(j);
    }
    edge = later;
    if (up[0] < 0.005 * n) continue;
    const down = whole.map((q, j) => q - up[j]);
    let gain = (all - bits(up) - bits(down)) / n;
    if (odds) {
      // These five numbers were settled with 1,920 ways of holding a phone in ten places, each time leaving one place out. See the test.
      const long = later.size / Math.sqrt(n),
        hard = later.size ? [...later].reduce((sum, i) => sum + Math.log(rough[i] + 0.01), 0) / later.size : Math.log(0.15);
      gain += likely / n + 0.15 * clamp(hard - Math.log(0.15), -2, 2) * Math.min(1, long) - 0.27 * long - (38 * uneven) / n + 0.1;
    }
    if (gain > best.gain) best = { gain, limit, sky: sky.slice() };
  }
  return best;
}

/** Groups the dots that hang together and are all sky, or all not. `each` is called with every group: its dots, whether it reaches the lower border, and whether one of the others. */
function groups(sky, w, h, what, each) {
  const n = w * h,
    seen = new Uint8Array(n),
    list = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (seen[s] || sky[s] !== what) continue;
    let many = 1,
      low = false,
      aside = false;
    list[0] = s;
    seen[s] = 1;
    for (let k = 0; k < many; k++) {
      const i = list[k],
        x = i % w;
      if (i >= n - w) low = true;
      if (!x || x === w - 1 || i < w) aside = true;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < n && !seen[j] && sky[j] === what) {
          seen[j] = 1;
          list[many++] = j;
        }
    }
    each(list.subarray(0, many), low, aside);
  }
}

/** The colors of the sky at every dot, also behind the houses, from the parts of it that are nearby. */
function skyBehind(tone, sky, w, h) {
  const n = w * h,
    out = tone.map(() => new Float32Array(n)),
    done = new Float32Array(n),
    weight = Float32Array.from(sky);
  for (const r of [w / 24, w / 9, w / 3, 2 * w]) {
    const much = around(weight, w, h, Math.ceil(r));
    tone.forEach((m, k) => {
      const mean = around(m.map((q, i) => q * weight[i]), w, h, Math.ceil(r));
      for (let i = 0; i < n; i++) if (done[i] < 1 && much[i] > 0) out[k][i] += (mean[i] / much[i]) * Math.min(1 - done[i], much[i] * 4);
    });
    for (let i = 0; i < n; i++) done[i] = Math.min(1, done[i] + much[i] * 4);
  }
  return out.map(m => m.map((q, i) => (done[i] ? q / done[i] : 0)));
}

/** How much it counts that a dot was sky a moment ago. Without this, the border of the sky would flicker while somebody turns around. */
const KEPT = 0.8;
/**
 * What is known about a picture before one looks at it, if it is known how the camera was held: { each, above }. `axes` are those of the picture, as turnOf in street.js has them over a
 * level ground, and `wide` says how much it sees. The higher something stands, the likelier it is sky, and nothing below the horizon is: `each` has the logarithm of the odds for every
 * dot. `above` are the dots on the border from which one leaves the picture on the way up. `was` is what the look before this one found: { sky, w, h, axes, wide }.
 */
export function oddsOf(w, h, { axes, wide, was }) {
  const up = axes.map(axis => axis[2]),
    then = was && was.axes.map(old => axes.map(now => dot(old, now))),
    each = new Float32Array(w * h),
    above = [];
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const [a, b] = [((2 * (x + 0.5)) / w - 1) * wide[0], (1 - (2 * (y + 0.5)) / h) * wide[1]],
        high = Math.asin(clamp((a * up[0] + b * up[1] - up[2]) / Math.hypot(a, b, 1), -1, 1)) * DEG;
      if (high <= 0.5) {
        each[i] = -Infinity;
        continue;
      }
      each[i] = clamp((high - 10) / 3, -3, 13);
      if (then) {
        const [p, q, r] = then.map(t => t[0] * a + t[1] * b - t[2]),
          [s, t] = [(1 - p / r / was.wide[0]) / 2, (1 + q / r / was.wide[1]) / 2];
        if (r < 0 && s >= 0 && s < 1 && t >= 0 && t < 1) each[i] += was.sky[Math.floor(t * was.h) * was.w + Math.floor(s * was.w)] ? KEPT : -KEPT;
      }
      const [s, t] = [x + 1.5 * up[0], y - 1.5 * up[1]];
      if (s < 0 || t < 0 || s > w - 1 || t > h - 1) above.push(i);
    }
  return { each, above };
}

/** Below this gain, a picture has no sky in it, or none that can be told from the rest. */
export const PLAIN = 0.7;
/**
 * Which dots of a small picture are sky: { sky, sure, gain, low }. `sky` has a 1 for each of them, `sure` says how much that is to be trusted, from 0 along the edges to 1. The higher
 * `gain`, the more it has to be like this. `low` is how far down the sky goes, as a share of the height. `held` says how a camera was held: see oddsOf.
 */
export function skyIn(rgba, w, h, held = null) {
  const tone = tones(rgba, w * h),
    rough = edges(tone, w, h),
    odds = held && oddsOf(w, h, held),
    { sky, gain, limit } = firstGuess(rgba, rough, w, h, odds);
  if (gain && (!held || sky.includes(1))) roundOff(tone, rough, limit, sky, w, h, odds);
  return settled(sky, gain, w, h);
}
function settled(sky, gain, w, h) {
  // Nothing is sure within two dots of an edge.
  const sure = around(Float32Array.from(sky), w, h, 2).map(much => (much > 0.001 && much < 0.999 ? 0.002 : 1));
  let low = h;
  while (low && share(sky, (low - 1) * w, low * w) <= 0.04) low--;
  return { sky, sure, gain, low: low / h };
}
/** How most people hold a camera in a street: level, and tilted up a little. */
const [UP, AHEAD] = [Math.sin(10 * RAD), Math.cos(10 * RAD)],
  MOSTLY = {
    axes: [
      [1, 0, 0],
      [0, -UP, AHEAD],
      [0, -AHEAD, -UP],
    ],
    slope: 0.6,
  };
/**
 * The same for a photo of which nobody knows how it was taken. It is asked twice: once without a guess about that, and once as if it had been taken the way that most are. The first is
 * better at bare trees and gray days, and the second hardly ever takes a dark street for sky. Where both say about the same, that is it. In 19 of 593 pictures they
 * didn't at all, and there the first was always wrong, and the second right in 16. But clouds have hard edges, so the second may see no sky at all in a stormy one. Then it only has a say if
 * the first took everything down to the foot of the picture for sky.
 */
export function skyOf(rgba, w, h) {
  const one = skyIn(rgba, w, h),
    two = skyIn(rgba, w, h, { axes: MOSTLY.axes, wide: [w, h].map(side => (MOSTLY.slope * side) / Math.max(w, h)) }),
    alike = one.sky.reduce((sum, is, i) => sum + +(is === two.sky[i]), 0) / (w * h),
    stormy = !two.sky.includes(1) && one.gain > 1 && share(one.sky, (h - 1) * w, h * w) < 0.3;
  if (alike < 0.75 && !stormy) return { ...two, gain: two.sky.includes(1) ? PLAIN : 0 };
  return { ...one, gain: alike > 0.85 && one.gain > 0.3 ? Math.max(one.gain, PLAIN) : one.gain };
}
/** The same once more after somebody has pointed at a spot, { x, y, sky } as shares of the width and the height: what is around it and looks the same is sky from then on, or not. */
export function skyTold(rgba, w, h, { sky, gain }, spot) {
  const tone = tones(rgba, w * h),
    now = gain < PLAIN ? new Uint8Array(w * h) : sky.slice(); // if no sky was found, go by what somebody says and nothing else
  spread(tone, edges(tone, w, h), now, w, h, spot);
  return settled(now, spot.sky ? Math.max(gain, PLAIN) : gain, w, h);
}

/** What somebody has pointed at, and all around it that looks the same and isn't behind a hard edge. */
function spread([l, u, v], rough, sky, w, h, { x, y, sky: is }) {
  const n = w * h,
    first = clamp(Math.floor(y * h), 0, h - 1) * w + clamp(Math.floor(x * w), 0, w - 1),
    seen = new Uint8Array(n),
    waiting = [first],
    alike = (i, j, far) => Math.hypot(l[i] - l[j], u[i] - u[j], v[i] - v[j]) < far;
  seen[first] = 1;
  while (waiting.length) {
    const i = waiting.pop(),
      at = i % w;
    sky[i] = +is;
    if (rough[i] > 0.35 && i !== first) continue; // that is the edge itself
    for (const j of [at ? i - 1 : -1, at < w - 1 ? i + 1 : -1, i - w, i + w])
      if (j >= 0 && j < n && !seen[j] && alike(i, j, 0.05) && alike(first, j, 0.24)) {
        seen[j] = 1;
        waiting.push(j);
      }
  }
}
/** The first guess has hard edges in mind and nothing else. Clouds, branches and what is under a bridge are settled here. */
function roundOff(tone, rough, limit, sky, w, h, odds) {
  const n = w * h,
    [l, u, v] = tone;
  let foot = 0;
  for (let i = n - 1; i >= 0 && !foot; i--) if (sky[i]) foot = Math.floor(i / w);
  // Edges are as wide as the filter that finds them, so the first guess ends too early.
  const behind = skyBehind(tone, sky, w, h),
    off = i => Math.hypot(l[i] - behind[0][i], u[i] - behind[1][i], v[i] - behind[2][i]);
  let usual = 0,
    many = 0;
  for (let i = 0; i < n; i++) if (sky[i]) ((usual += off(i) ** 2), many++);
  usual = Math.max(0.012, Math.sqrt(usual / many));
  // Clouds, the Moon and planes are islands in the sky. The bright ones belong to it.
  groups(sky, w, h, 0, (dots, low, aside) => {
    if (low || (odds && aside) || dots.length > 0.2 * n) return;
    let lighter = 0;
    for (const i of dots) lighter += l[i] - behind[0][i];
    if (lighter / dots.length > -0.1) for (const i of dots) sky[i] = 1;
  });
  // And between branches, under arches and behind wires there is more of it than one gets to from above.
  const more = new Uint8Array(n);
  for (let i = 0; i < foot * w; i++) more[i] = +(sky[i] || (off(i) < 2.2 * usual && rough[i] < 1.6 * limit && !(odds?.each[i] === -Infinity)));
  groups(more, w, h, 1, dots => {
    let known = 0;
    for (const i of dots) known += sky[i];
    if (known || dots.length > 5) for (const i of dots) sky[i] = 1;
  });
  onlyOne(tone, sky, w, h);
}
/**
 * There is only one sky, so all pieces of it look alike. A wall in the sun can be as smooth as the sky and reach the upper border just like it, but it is darker or yellower than the
 * bluest piece. How much of that is too much was settled with 2,880 pictures of ten places: it takes away a third of everything that was wrong, and hardly anything that was right.
 */
function onlyOne([l, u, v], sky, w, h) {
  const n = w * h,
    pieces = [];
  groups(sky, w, h, 1, dots => {
    let [light, blue] = [0, 0];
    for (const i of dots) ((light += l[i]), (blue += u[i] - v[i]));
    pieces.push({ dots: dots.slice(), light: light / dots.length, blue: blue / dots.length });
  });
  const large = pieces.filter(({ dots }) => dots.length > 0.01 * n),
    first = (large.length ? large : pieces).reduce((a, b) => (b.blue > a.blue ? b : a), { blue: -Infinity });
  for (const { dots, light, blue } of pieces) {
    const likely = 4.5 + 0.9 * Math.log(Math.max(0.02, dots.length / n)) + 12.4 * Math.min(0, light - first.light) + 7.1 * Math.min(0, blue - first.blue);
    if (likely < 0 || (first.blue > 0.16 && blue < -0.03)) for (const i of dots) sky[i] = 0;
  }
}

/**
 * The colors that its sky has all over the picture, also where houses stand in front of it: four bytes a dot, to be laid out like a picture that is twice as high.
 * Its upper half goes on above the photo. There, what is different from left to right gets less and less.
 */
export function behindOf(rgba, w, h, sky) {
  const [l, u, v] = skyBehind(tones(rgba, w * h), sky, w, h),
    out = new Uint8ClampedArray(w * h * 8),
    paint = (o, light, blue, red) => {
      const [r, b] = [light + red, light + blue];
      out[o] = 255 * r;
      out[o + 1] = (255 * (light - 0.299 * r - 0.114 * b)) / 0.587;
      out[o + 2] = 255 * b;
      out[o + 3] = 255;
    };
  for (let i = 0; i < w * h; i++) paint((w * h + i) * 4, l[i], u[i], v[i]);
  const deep = Math.max(1, Math.round(h / 12)),
    top = [l, u, v].map(m => Float32Array.from({ length: w }, (_, x) => Array.from({ length: deep }, (__, y) => m[y * w + x]).reduce((a, b) => a + b) / deep)),
    mean = top.map(m => m.reduce((a, b) => a + b) / w);
  for (let up = 1; up <= h; up++) {
    const t = up / h,
      flat = clamp(3 * t),
      wide = top.map(m => around(around(m, w, 1, Math.round(t * w * 0.5)), w, 1, Math.round(t * w * 0.5)));
    for (let x = 0; x < w; x++) {
      // Close to the photo, go on from its uppermost row, and from the mean of a few rows a little farther up.
      const near = clamp(up / deep),
        at = [l, u, v].map((m, k) => (m[x] * (1 - near) + wide[k][x] * near) * (1 - flat) + mean[k] * flat);
      paint(((h - up) * w + x) * 4, ...at);
    }
  }
  return out;
}
/** How light the sky of a picture is, from 0 to 1, and how light the brighter parts of all the rest are: { light, lit }. Each is null if there is none. */
export function lightOf(rgba, sky) {
  const light = i => (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) / 255,
    rest = [];
  let sum = 0;
  for (let i = 0; i < sky.length; i++) sky[i] ? (sum += light(i)) : rest.push(light(i));
  const many = sky.length - rest.length;
  return { light: many ? sum / many : null, lit: rest.length ? rest.sort((a, b) => a - b)[Math.floor(rest.length * 0.75)] : null };
}
/** A small copy of a picture, no longer than `most` dots. Every dot is the mean of all that it stands for, so that wires and twigs leave their mark. */
export function smallOf(rgba, w, h, most) {
  const by = Math.max(1, Math.max(w, h) / most),
    [a, b] = [w, h].map(side => Math.max(1, Math.round(side / by))),
    out = new Uint8ClampedArray(a * b * 4);
  for (let y = 0; y < b; y++) {
    const [y0, y1] = [Math.floor((y * h) / b), Math.max(Math.floor((y * h) / b) + 1, Math.floor(((y + 1) * h) / b))];
    for (let x = 0; x < a; x++) {
      const [x0, x1] = [Math.floor((x * w) / a), Math.max(Math.floor((x * w) / a) + 1, Math.floor(((x + 1) * w) / a))],
        many = (y1 - y0) * (x1 - x0);
      let [r, g, bl] = [0, 0, 0];
      for (let j = y0; j < y1; j++)
        for (let i = x0, o = (j * w + x0) * 4; i < x1; i++, o += 4) {
          r += rgba[o];
          g += rgba[o + 1];
          bl += rgba[o + 2];
        }
      const o = (y * a + x) * 4;
      out[o] = r / many;
      out[o + 1] = g / many;
      out[o + 2] = bl / many;
      out[o + 3] = 255;
    }
  }
  return { rgba: out, w: a, h: b };
}

/**
 * As fine as the photo itself. Around every dot, sky or not is taken to follow from the color of a dot by a simple sum, a·color + b, and those sums are what
 * comes back: four numbers a dot, for red, green, blue and 1. Put to the full photo, they find every twig, because it has another color than what is behind it.
 */
export function fineOf(rgba, w, h, { sky, sure }, r = Math.max(4, Math.round(Math.max(w, h) / 36)), even = 6e-4) {
  const n = w * h,
    ch = [0, 1, 2].map(k => Float32Array.from({ length: n }, (_, i) => rgba[i * 4 + k] / 255)),
    mean = get => around(Float32Array.from({ length: n }, (_, i) => get(i) * sure[i]), w, h, r),
    all = around(sure, w, h, r),
    p = mean(i => sky[i]),
    m = ch.map(c => mean(i => c[i])),
    mp = ch.map(c => mean(i => c[i] * sky[i])),
    mm = [[0, 0], [1, 1], [2, 2], [0, 1], [0, 2], [1, 2]].map(([a, b]) => mean(i => ch[a][i] * ch[b][i])),
    out = [0, 1, 2, 3].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    const t = 1 / all[i],
      [r0, g0, b0] = [m[0][i] * t, m[1][i] * t, m[2][i] * t],
      p0 = p[i] * t,
      A = mm[0][i] * t - r0 * r0 + even,
      B = mm[1][i] * t - g0 * g0 + even,
      C = mm[2][i] * t - b0 * b0 + even,
      D = mm[3][i] * t - r0 * g0,
      E = mm[4][i] * t - r0 * b0,
      F = mm[5][i] * t - g0 * b0,
      x = mp[0][i] * t - r0 * p0,
      y = mp[1][i] * t - g0 * p0,
      z = mp[2][i] * t - b0 * p0,
      // The three equations, solved by hand.
      a0 = B * C - F * F,
      a1 = E * F - D * C,
      a2 = D * F - E * B,
      det = A * a0 + D * a1 + E * a2,
      ar = (a0 * x + a1 * y + a2 * z) / det,
      ag = (a1 * x + (A * C - E * E) * y + (D * E - A * F) * z) / det,
      ab = (a2 * x + (D * E - A * F) * y + (A * B - D * D) * z) / det;
    out[0][i] = ar;
    out[1][i] = ag;
    out[2][i] = ab;
    out[3][i] = p0 - ar * r0 - ag * g0 - ab * b0;
  }
  const smooth = out.map(o => around(o, w, h, Math.max(1, Math.round(r / 2)))),
    four = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) four[i * 4 + k] = smooth[k][i];
  return four;
}
