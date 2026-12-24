// Galaxies from their real photos. A photo is flat, but it shows a disk that leans, and how it leans is known. So the photo is laid into that disk, and
// what is in it is sorted by where it must be: the smooth glow of old stars is a thick layer, young stars and their clouds are a thin one inside it, what
// is darker than its surroundings is dust, as thin as that, and what is round in the middle is a ball. From our side, all of it together is the photo again.
//
// Lengths in here are in units of the radius of the galaxy. x goes along its long side as we see it, y across that within its disk, and z out of the disk.
import { RAD, clamp, cross, dot, fromSky, len, lerp, mul, smooth, sub } from './math.js';
import { lying } from './galaxies.js';
import { inPhoto, photoAxes, photoCentre } from './gl/tiles.js';

/** How flat the ball in the middle is, next to how wide. */
export const SQUASH = 0.62;
/** How far out from the middle everything goes, and how wide the ball can be. */
export const OUT = 1.8,
  BALL = 0.5;
/** So many numbers are in each row, and so many on each side of the picture of the disk. */
export const ROW = 64,
  SIDE = 256;

// --- Which photo ----------------------------------------------------------------------------------------------------------------------

/** Photos in light that eyes can't see, in one color, of only a detail, with something drawn into them, or with a corner missing, as WFPC2 left it. */
const OTHERWISE = /infrared|ultraviolet|x-ray|radio|ground.based|H-alpha|MIRI|GALEX|Spitzer|Chandra|ALMA|VLT|WFPC2|component\)|annotat|compass|artist|illustrat|diagram|comparison|wide.?field|before and after|pull.?out|supernova in|location of/i,
  /** What the words with a photo say about pictures from other telescopes, and about galaxies that are no longer one disk. */
  OTHER = /ground-based telescope|black and white|\b(merg(er|ers|ing|ed)|collid(e|es|ed|ing)|collisions?)\b/i,
  SIDEWAYS = /edge.on|sidelong/i,
  /** Others that don't fit: a whole set of colliding galaxies, an asteroid's trail, only the middle in color, and a corner missing. */
  NOT = /^(heic0810.*|heic2407a|opo9812c|opo9919a|heic0002b|heic0205a)$/,
  /** Only disks. A photo can't show what a ball looks like from behind, and in a heap of colliding ones nobody knows what is where. */
  DISKS = new Set(['unknown', 'lenticular', 'Sa', 'Sb', 'Sc', 'Sd', 'irregular']),
  /** What catalogs call a disk, but we see it from the side, it is a ball or in tatters, or something stands before it. */
  NO_DISK = new Set(
    `M 82|NGC 5866|NGC 7814|NGC 660|NGC 4666|NGC 3568|NGC 2798|NGC 1511|NGC 6286|NGC 6285|UGC 9618|IC 2810
    NGC 1275|NGC 1947|NGC 3610|NGC 4874|NGC 4860|NGC 4993|IC 2006|ESO 306-17|ESO 174-1|IC 5063
    NGC 4038|NGC 4039|NGC 2207|NGC 2292|NGC 2293|NGC 520|NGC 3256|NGC 7252|NGC 4650A|IC 51|NGC 1222|NGC 1614|NGC 5954|NGC 1741|NGC 7714|NGC 3808|NGC 6052|NGC 6027|NGC 7319|NGC 7320
    NGC 2936|NGC 3447A|NGC 3447B|NGC 4485|NGC 454|NGC 169|NGC 192|NGC 196|NGC 7733|NGC 7734|NGC 5679B|NGC 3921|NGC 6621|UGC 1810|UGC 2369|UGC 8058|IC 298A|IC 298B|IC 5283
    NGC 5253|NGC 1569|NGC 1705|NGC 1487|NGC 1140|NGC 4861|ESO 495-21|NGC 5972|IC 2497|UGC 11185|NGC 5252
    NGC 3239|NGC 5530|NGC 3314A|NGC 4496B|NGC 4647`.split(/[|\n]\s*/),
  ),
  /** Those that lean more than this show too little of their disk, as the short side of what we see next to its long one. */
  LEAST = 0.33,
  /** At least this much of its light has to be in the photo. With less than that, it would be a patch with a lot of made-up glow around it. */
  MOST = 0.72;
/**
 * The photo that shows most of each galaxy: a map from its number to { p, part, across }: the photo, how much of the light of the galaxy is in it, from 0
 * to 1, and how many of its pixels, at a width of 1280, the galaxy is wide. `near` is from galaxies.js, `photos` from photos.js, and `names` has the
 * names of each galaxy, the first one first.
 */
export function bestPhotos(near, photos, names) {
  const found = new Map(),
    { place, n } = near,
    height = i => place[3 * i + 2] / Math.hypot(place[3 * i], place[3 * i + 1], place[3 * i + 2]),
    heights = Float32Array.from({ length: n }, (_, i) => height(i)),
    order = Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => heights[a] - heights[b]),
    from = z => {
      let [a, b] = [0, n];
      while (a < b) {
        const m = (a + b) >> 1;
        if (heights[order[m]] < z) a = m + 1;
        else b = m;
      }
      return a;
    };
  for (const p of photos) {
    if (p.tel !== 'h' || p.ra === undefined || NOT.test(p.id) || OTHERWISE.test(p.title) || OTHER.test(p.title + ' ' + p.text)) continue;
    const middle = photoCentre(p),
      reach = (Math.hypot(p.sw, p.sh) / 2) * RAD;
    for (let k = from(middle[2] - reach); k < n && heights[order[k]] < middle[2] + reach; k++) {
      const i = order[k],
        at = [place[3 * i], place[3 * i + 1], place[3 * i + 2]];
      if (dot(at, middle) < Math.cos(reach) * len(at) || !names[i]) continue;
      const g = near.of(i);
      if (!DISKS.has(g.kind) || g.ratio < LEAST || (g.ratio < 0.5 && SIDEWAYS.test(p.title + ' ' + p.text)) || names[i].some(name => NO_DISK.has(name))) continue;
      const frame = laidOut(g, p, lying(g, false)),
        inside = ([u, v]) => u > 0.01 && u < 0.99 && v > 0.01 && v < 0.99,
        across = 2 * 1280 * Math.hypot(frame.along[0], (frame.along[1] * p.h) / p.w);
      if (across < 480 || !inside(frame.at)) continue;
      let part = 0,
        all = 0;
      for (let r = 0.1; r < 0.85; r += 0.1)
        for (let a = 0; a < 24; a++) {
          const light = r * Math.exp(-r / 0.35);
          all += light;
          if (inside(seenAt(frame, r * Math.cos((a * Math.PI) / 12), r * Math.sin((a * Math.PI) / 12)))) part += light;
        }
      part /= all;
      // The galaxy should fill the photo, but not be cut off.
      const score = part * 1.4 + 0.17 * Math.min(3, Math.log2(across / 400)) - (Math.max(p.sw, p.sh) * RAD > (4 * g.wide) / g.far ? 0.3 : 0);
      if (part > MOST && !(found.get(i)?.score >= score)) found.set(i, { p, part, across, score });
    }
  }
  return found;
}

// --- What is in it ----------------------------------------------------------------------------------------------------------------------

/** How the photo `p` lies across the disk of the galaxy `g`, which lies in space as `lying` in galaxies.js says. */
export function laidOut(g, p, { up, long }) {
  const { right, up: top } = photoAxes(p),
    dir = fromSky(g.ra, g.dec),
    side = cross(up, long),
    r = Math.atan(g.wide / 2 / g.far),
    onto = v => {
      const w = sub(v, mul(dir, dot(v, dir)));
      return [(dot(w, right) / (p.sw * RAD)) * r, (-dot(w, top) / (p.sh * RAD)) * r];
    };
  return { at: inPhoto(p, dir), along: onto(long), across: onto(side), home: [long, side, up].map(a => -dot(dir, a)) };
}
/** Which place of the photo shows this spot of the disk, from 0 to 1 from its top left. */
export const seenAt = ({ at, along, across }, x, y) => [at[0] + along[0] * x + across[0] * y, at[1] + along[1] * x + across[1] * y];
/** How close our line of sight to a spot in the disk comes to the middle of the ball, in a space where the ball is round. */
export const pastBall = ({ home }, x, y) => Math.sqrt(x * x + (y * y * home[2] ** 2) / (home[2] ** 2 + SQUASH ** 2 * home[1] ** 2));

const bright = a => 0.3 * a[0] + 0.55 * a[1] + 0.15 * a[2],
  usual = (list, part = 0.5) => (list.length ? list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] : 0),
  root = v => Math.round(Math.sqrt(clamp(v)) * 255);

// Reading a photo takes a tenth of a second or more, and the picture must not stop for that long. So all of this pauses again and again, at each
// `yield`, and whoever wants to know what is in a photo goes on with it a little in every frame.

/** Go on with one of these for so many milliseconds. Returns what comes out of it once it is done, and null before that. */
export function goOn(work, ms = Infinity) {
  const until = performance.now() + ms;
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    if (performance.now() > until) return null;
  }
}

/** Smooth a square picture of three layers, three times over with a square, which comes close to a round blur. */
function* soften(a, n, reach) {
  const pass = (from, step, jump) => {
    const to = new Float32Array(from.length);
    for (let j = 0; j < n; j++)
      for (let c = 0; c < 3; c++) {
        const at = i => (j * jump + clamp(i, 0, n - 1) * step) * 3 + c;
        let sum = 0;
        for (let i = -reach; i <= reach; i++) sum += from[at(i)];
        for (let i = 0; i < n; i++) {
          to[at(i)] = sum / (2 * reach + 1);
          sum += from[at(i + reach + 1)] - from[at(i - reach)];
        }
      }
    return to;
  };
  for (let k = 0; k < 3; k++) {
    a = pass(a, 1, n);
    yield;
    a = pass(a, n, 1);
    yield;
  }
  return a;
}

/** How bright each pixel is, from 0 to 1, smoothed over so many of them on each side, and with the stars in it held down. */
function* calmed(data, w, h, reach) {
  const n = w * h,
    a = new Float32Array(n),
    sums = new Float64Array((w + 1) * (h + 1)),
    mean = from => {
      for (let y = 0; y < h; y++)
        for (let x = 0, s = 0; x < w; x++) {
          s += from[y * w + x];
          sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1] + s;
        }
      const to = new Float32Array(n);
      for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - reach),
          y1 = Math.min(h, y + reach + 1);
        for (let x = 0; x < w; x++) {
          const x0 = Math.max(0, x - reach),
            x1 = Math.min(w, x + reach + 1);
          to[y * w + x] = (sums[y1 * (w + 1) + x1] - sums[y0 * (w + 1) + x1] - sums[y1 * (w + 1) + x0] + sums[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
        }
      }
      return to;
    };
  for (let i = 0; i < n; i++) a[i] = (0.3 * data[4 * i] + 0.55 * data[4 * i + 1] + 0.15 * data[4 * i + 2]) / 255;
  yield;
  const first = mean(a);
  yield;
  for (let i = 0; i < n; i++) a[i] = Math.min(a[i], 1.25 * first[i]);
  const second = mean(a);
  yield;
  return mean(second);
}
/**
 * Not every photo is exactly where it is said to be, and not everything that catalogs say about a galaxy is right. So the photo has a word in it: its middle
 * is where it is brightest, and if it looks quite different from what was measured, the photo wins. `g` are the numbers of the galaxy. Returned are how the
 * photo lies then, and its { ratio, angle } if those are others. `alone` says that nothing large is close to it.
 */
export function* straightened(data, w, h, frame, g, alone = true) {
  const wide = Math.hypot(frame.along[0] * w, frame.along[1] * h),
    soft = yield* calmed(data, w, h, Math.max(1, Math.round(0.03 * wide))),
    [mx, my] = [frame.at[0] * w, frame.at[1] * h],
    at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? soft[Math.floor(y) * w + Math.floor(x)] : 0),
    here = at(mx, my);
  let best = [mx, my],
    most = here * 1.2;
  for (let y = Math.ceil(my - 0.25 * wide); y < my + 0.25 * wide; y++)
    for (let x = Math.ceil(mx - 0.25 * wide); x < mx + 0.25 * wide; x++) {
      const v = at(x, y) * (1 - 5 * ((x - mx) ** 2 + (y - my) ** 2) / wide ** 2);
      if (v > most) [best, most] = [[x + 0.5, y + 0.5], v];
    }
  const moved = { ...frame, at: [best[0] / w, best[1] / h] };
  if (!alone) return { frame: moved };
  // Outward from the middle, always to the brightest place that touches what we have, until it is as large as six tenths of the galaxy.
  const steps = Array.from({ length: 256 }, () => []),
    seen = new Uint8Array(w * h),
    want = 0.36 * Math.PI * w * h * Math.abs(frame.along[0] * frame.across[1] - frame.along[1] * frame.across[0]);
  let top = 0,
    n = 0,
    edge = 0;
  const sum = [0, 0, 0, 0, 0],
    add = i => {
      if (seen[i]) return;
      seen[i] = 1;
      const b = Math.min(255, Math.floor(soft[i] * 255));
      steps[b].push(i);
      top = Math.max(top, b);
    };
  add(clamp(Math.floor(best[1]), 0, h - 1) * w + clamp(Math.floor(best[0]), 0, w - 1));
  while (n < want) {
    while (top >= 0 && !steps[top].length) top--;
    if (top < 0) break;
    const i = steps[top].pop(),
      x = i % w,
      y = (i - x) / w;
    if (++n % 3000 === 0) yield;
    sum[0] += x;
    sum[1] += y;
    sum[2] += x * x;
    sum[3] += y * y;
    sum[4] += x * y;
    if (x > 0) add(i - 1);
    if (x < w - 1) add(i + 1);
    if (y > 0) add(i - w);
    if (y < h - 1) add(i + w);
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge++;
  }
  const [x, y, xx, yy, xy] = sum.map(v => v / n),
    a = xx - x * x,
    b = yy - y * y,
    c = xy - x * y,
    t = Math.hypot((a - b) / 2, c),
    ratio = Math.sqrt(((a + b) / 2 - t) / ((a + b) / 2 + t)),
    // How far its long side is turned from where it should be, on the picture, from -90 to 90 degrees
    turn = ((((Math.atan2(2 * c, a - b) / 2 - Math.atan2(frame.along[1] * h, frame.along[0] * w)) / RAD + 90) % 180) + 180) % 180 - 90,
    other = Math.abs(Math.log(ratio / g.ratio)) > Math.log(1.75),
    turned = Math.abs(turn) > 40 && Math.max(ratio, g.ratio) < 0.72;
  if (!(ratio > 0.1) || edge > 0.35 * Math.sqrt(n) || !(other || turned)) return { frame: moved };
  // On the picture, y goes down, so the angle on the sky, from north by way of east, grows the other way round.
  return { frame: moved, ratio: other ? ratio : g.ratio, angle: g.angle - turn };
}

/** Which pixel shows a spot of the disk, or -1 if none does. */
const finder = (frame, w, h, others) => (x, y) => {
  const [u, v] = seenAt(frame, x, y);
  return u > 0.01 && u < 0.99 && v > 0.01 && v < 0.99 && !others.some(o => (x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r) ? Math.floor(v * h) * w + Math.floor(u * w) : -1;
};
/**
 * How large the galaxy looks in the photo, next to its size in the catalogs, which can be far off: in most photos, nine tenths of the light come from
 * within 0.72 of its radius. If the photo ends before the galaxy does, it can only be larger than that.
 */
function sizeIn(data, w, h, frame, others) {
  const seen = finder(frame, w, h, others),
    rings = [];
  for (let r = 0; r < 3; r += 0.03) {
    const list = [];
    for (let i = 0; i < 96; i++) {
      const at = seen(r * Math.cos((i / 48) * Math.PI), r * Math.sin((i / 48) * Math.PI));
      if (at >= 0) list.push((0.3 * data[4 * at] + 0.55 * data[4 * at + 1] + 0.15 * data[4 * at + 2]) / 255);
    }
    if (list.length < 24) break;
    rings.push(usual(list));
  }
  const dark = Math.min(...rings),
    sum = [0];
  rings.forEach((v, i) => sum.push(sum[i] + i * (v - dark) ** 2));
  const most = 0.03 * sum.findIndex(s => s >= 0.9 * sum.at(-1)),
    whole = rings.length * 0.03 > 1.3 * most;
  return rings.length < 5 ? 1 : clamp(most / 0.72, whole ? 0.7 : 1, 2.2);
}

/**
 * What a photo says about the galaxy in it. `data` are the pixels of a small copy of it, four bytes each, w by h of them, and `lies` how it lies.
 * `others` are galaxies that stand before or behind this one: { x, y, r }. `round` is how far out its ball could reach. Returned are:
 * size, frame: how large the galaxy is in the photo next to what the catalogs say, and how it lies when measured in that
 * sky: how bright the empty sky is, from 0 to 1 for each color
 * disk: the smooth glow of the disk as seen from above, SIDE by SIDE from -OUT to OUT, four bytes each. The last says how much the photo counts there.
 * ball: the light of the ball by how close to its middle we look, ROW times four bytes, up to BALL
 * near: which side is the nearer one, if the dust tells: 1 for the side of positive y, -1 for the other one, else 0
 * Light is kept as its square root, as in photos.
 */
export function* readPhoto(data, w, h, lies, { others = [], round = 0.2 } = {}) {
  const n = w * h,
    size = sizeIn(data, w, h, lies, others),
    frame = { ...lies, along: lies.along.map(v => v * size), across: lies.across.map(v => v * size) },
    blocked = others.map(o => ({ x: o.x / size, y: o.y / size, r: o.r / size })),
    seen = finder(frame, w, h, blocked),
    [a, b] = frame.along,
    [c, d] = frame.across,
    whole = a * d - b * c;
  // The empty sky: what is usual well outside of the galaxy, but hardly brighter than the darkest there is, because the photo may not reach that far
  const often = [0, 1].map(() => new Float64Array(768)), // how many pixels are how bright: outside, and in all
    many = [0, 0];
  for (let j = 0; j < h; j++) {
    if (j % 32 === 0) yield;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w - frame.at[0],
        v = (j + 0.5) / h - frame.at[1],
        at = 4 * (j * w + i);
      for (const k of Math.hypot((u * d - v * c) / whole, (v * a - u * b) / whole) > 1.15 ? [0, 1] : [1]) {
        many[k]++;
        for (let m = 0; m < 3; m++) often[k][256 * m + data[at + m]]++;
      }
    }
  }
  const level = (k, m, part) => {
      let left = many[k] * part,
        i = 0;
      while (i < 255 && (left -= often[k][256 * m + i]) > 0) i++;
      return i / 255;
    },
    sky = [0, 1, 2].map(m => {
      const dark = Math.min(0.3, level(1, m, 0.004));
      return many[0] > n * 0.05 ? clamp(level(0, m, 0.65), dark, dark + 0.05) : dark;
    }),
    light = new Float32Array(3 * n);
  yield;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) light[3 * i + k] = (Math.max(0, data[4 * i + k] / 255 - sky[k]) / (1 - sky[k])) ** 2;
  yield;
  const of = at => [light[3 * at], light[3 * at + 1], light[3 * at + 2]];

  // Rings around the middle, as we would see them from above
  const rings = Array.from({ length: ROW }, (_, k) => {
    const r = (k / (ROW - 1)) * OUT,
      list = [];
    for (let i = 0; i < 96; i++) {
      const at = seen(r * Math.cos((i / 48) * Math.PI), r * Math.sin((i / 48) * Math.PI));
      if (at >= 0) list.push(at);
    }
    return { r, part: list.length / 96, light: [0, 1, 2].map(j => usual(list.map(at => light[3 * at + j]))) };
  });
  // How the light of the disk falls off outward: half of it comes from within 1.68 times the way on which it falls to 1/e. Farther out than the photo
  // shows, it goes on like that.
  const shown = rings.filter(o => o.part > 0.25),
    sum = [0];
  for (const o of shown) if (o.r < 1.1) sum.push(sum.at(-1) + bright(o.light) * o.r);
  const fall = clamp(shown[Math.max(0, sum.findIndex(s => s > sum.at(-1) / 2) - 1)]?.r / 1.68 || 0.25, 0.1, 0.45),
    last = shown.at(-1) ?? rings[0];
  for (const o of rings) if (o.r > last.r) o.light = last.light.map(v => v * Math.exp(-(o.r - last.r) / fall));
  const ring = r => {
      const x = clamp(r / OUT) * (ROW - 1),
        i = Math.min(ROW - 2, Math.floor(x));
      return [0, 1, 2].map(k => lerp(rings[i].light[k], rings[i + 1].light[k], x - i));
    },
    // Where another galaxy is in the way, what is around it goes on behind it.
    rims = blocked.map(o => {
      const list = [];
      for (let i = 0; i < 32; i++) {
        const at = seen(o.x + 1.12 * o.r * Math.cos((i / 16) * Math.PI), o.y + 1.12 * o.r * Math.sin((i / 16) * Math.PI));
        if (at >= 0) list.push(at);
      }
      return [0, 1, 2].map(k => usual(list.map(at => light[3 * at + k]), 0.4));
    });

  /** How bright it is around a pixel, next to what is usual so far from the middle, and never more than that. */
  const CELL = 16,
    cw = Math.ceil(w / CELL),
    ch = Math.ceil(h / CELL),
    cells = new Float32Array(2 * cw * ch);
  for (let i = 0; i < n; i++) {
    const k = 2 * (Math.floor(i / w / CELL) * cw + Math.floor((i % w) / CELL));
    cells[k] += bright(of(i));
    cells[k + 1]++;
  }
  const beside = (at, was) => {
    const x = clamp((at % w) / CELL - 0.5, 0, cw - 1.001),
      y = clamp(Math.floor(at / w) / CELL - 0.5, 0, ch - 1.001),
      [i, j] = [Math.floor(x), Math.floor(y)],
      cell = (a, b) => cells[2 * (Math.min(ch - 1, j + b) * cw + Math.min(cw - 1, i + a))] / cells[2 * (Math.min(ch - 1, j + b) * cw + Math.min(cw - 1, i + a)) + 1],
      light = lerp(lerp(cell(0, 0), cell(1, 0), x - i), lerp(cell(0, 1), cell(1, 1), x - i), y - j);
    return clamp((light + 1e-4) / (bright(was) + 1e-4));
  };
  yield;
  /** How much of what we see out there belongs to a neighbor: its glow goes on a good way beyond its rim. */
  const theirs = (x, y, away) => (away < 0.7 ? 0 : smooth(0.7, 0.95, away) * blocked.reduce((most, o) => Math.max(most, smooth(5 * o.r, 2.6 * o.r, Math.hypot(x - o.x, y - o.y))), 0));
  // From above, and without stars and bright knots, which would leave spots. Beyond the edge of the photo goes on what is at its edge, and then the rings
  // do, but where it is dark at the edge, it stays dark, and the farther beyond it, the less we claim to know.
  const flat = new Float32Array(3 * SIDE * SIDE),
    counts = new Float32Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++) {
    if (j % 8 === 0) yield;
    for (let i = 0; i < SIDE; i++) {
      const x = ((i + 0.5) / SIDE - 0.5) * 2 * OUT,
        y = ((j + 0.5) / SIDE - 0.5) * 2 * OUT,
        away = Math.hypot(x, y),
        k = j * SIDE + i,
        before = blocked.findIndex(o => Math.hypot(x - o.x, y - o.y) < o.r);
      if (before >= 0) {
        const usually = ring(away);
        flat.set(
          rims[before].map((v, m) => Math.min(v, 1.2 * usually[m]) * smooth(1, 0.65, away)),
          3 * k,
        );
        continue;
      }
      let at = seen(x, y),
        around = ring(away),
        was = around,
        part = 1;
      counts[k] = at < 0 ? 0 : 1;
      if (at < 0) {
        const [u, v] = seenAt(frame, x, y).map(q => clamp(q, 0.015, 0.985)),
          [p, q] = [u - frame.at[0], v - frame.at[1]],
          ex = (p * d - q * c) / whole,
          ey = (q * a - p * b) / whole;
        at = seen(ex, ey);
        was = ring(Math.hypot(ex, ey));
        const beyond = Math.hypot(x - ex, y - ey);
        part = at < 0 ? 0 : Math.exp(-beyond / 0.1);
        const less = smooth(1.05, 0.5, away) * (0.35 + 0.65 * Math.exp(-beyond / 0.35)) * (at < 0 ? 1 : beside(at, was));
        around = around.map(v => v * less);
      }
      const here = at < 0 ? around : of(at),
        less = Math.min(1, (2.2 * bright(was) + 0.004) / Math.max(bright(here), 1e-6));
      const ours = 1 - theirs(x, y, away);
      counts[k] *= ours * blocked.reduce((least, o) => Math.min(least, smooth(1, 1.35, Math.hypot(x - o.x, y - o.y) / o.r)), 1);
      for (let m = 0; m < 3; m++) flat[3 * k + m] = (around[m] * (1 - part) + here[m] * less * part) * ours;
    }
  }
  const glow = yield* soften(flat, SIDE, Math.round((0.017 * SIDE) / OUT));

  // The ball: what is brighter in the middle than the disk around it lets us expect, and as round as a ball would look from here
  const flatter = pastBall(frame, 0, 1),
    around = bright(ring(round)),
    glowAt = (x, y) => 3 * (Math.floor((y / OUT / 2 + 0.5) * SIDE) * SIDE + Math.floor((x / OUT / 2 + 0.5) * SIDE));
  let before = Infinity;
  const ball = Array.from({ length: ROW }, (_, k) => {
    const s = (k / (ROW - 1)) * BALL,
      list = [],
      hue = [0, 0, 0];
    for (let i = 0; i < 64; i++) {
      const x = s * Math.cos((i / 32) * Math.PI),
        y = Math.min(OUT * 0.99, (s * Math.sin((i / 32) * Math.PI)) / flatter);
      const at = glowAt(x, Math.max(-OUT * 0.99, y)),
        now = [glow[at], glow[at + 1], glow[at + 2]];
      list.push(clamp(bright(now) - around * Math.exp(round - Math.hypot(x, y)), 0, 0.92 * bright(now)));
      for (let m = 0; m < 3; m++) hue[m] += now[m];
    }
    before = Math.min(before, usual(list, 0.28)) * smooth(1, 0.7, k / (ROW - 1));
    return hue.map(v => (v / Math.max(bright(hue), 1e-9)) * before);
  });

  // Dust stands out before the ball, on the side that is nearer to us. Behind the ball it doesn't show.
  const edge = ball.findIndex(o => bright(o) < 0.12 * bright(ball[0])),
    reach = clamp((edge / ROW) * BALL * 1.6, 0.08, 0.32);
  let more = 0,
    pairs = 0;
  for (let x = -reach; x <= reach; x += reach / 14)
    for (let y = reach * 0.12; y <= reach; y += reach / 14) {
      const one = seen(x, y / flatter),
        other = seen(x, -y / flatter);
      if (one < 0 || other < 0 || x * x + y * y > reach * reach) continue;
      more += clamp(Math.log((bright(of(one)) + 1e-3) / (bright(of(other)) + 1e-3)), -1, 1);
      pairs++;
    }
  const tilt = pairs ? more / pairs : 0,
    lean = Math.acos(clamp(Math.abs(frame.home[2]))) / RAD,
    disk = new Uint8Array(4 * SIDE * SIDE);
  for (let j = 0; j < SIDE; j++) {
    if (j % 8 === 0) yield;
    for (let i = 0; i < SIDE; i++) {
      const x = ((i + 0.5) / SIDE - 0.5) * 2 * OUT,
        y = ((j + 0.5) / SIDE - 0.5) * 2 * OUT,
        k = j * SIDE + i,
        s = (pastBall(frame, x, y) / BALL) * (ROW - 1),
        m = Math.min(ROW - 2, Math.floor(s)),
        less = s < ROW - 1 ? [0, 1, 2].map(q => lerp(ball[m][q], ball[m + 1][q], s - m)) : [0, 0, 0],
        now = [glow[3 * k], glow[3 * k + 1], glow[3 * k + 2]],
        dim = lerp(0.0001, 0.003, smooth(0.8, 1.5, Math.hypot(x, y))), // the farther out, the brighter it has to be to belong to the galaxy
        there = smooth(dim, 8 * dim, bright(now));
      disk.set([...less.map((v, q) => root(there * Math.max(now[q] - v, 0.12 * now[q]))), counts[k] * there * 255], 4 * k);
    }
  }
  const row = new Uint8Array(4 * ROW);
  ball.forEach((o, i) => row.set([...o.map(root), 255], 4 * i));
  return { size, frame, sky, disk, ball: row, tilt, near: lean > 28 && Math.abs(tilt) > 0.08 ? (tilt < 0 ? 1 : -1) : 0, fall, bulge: bright(ball[0]) };
}

// --- All of it --------------------------------------------------------------------------------------------------------------------------

/** How far out the ball of each kind can reach, next to the radius of the galaxy. */
const ROUND = { lenticular: 0.3, Sa: 0.3, Sb: 0.22, Sd: 0.14, irregular: 0.12 };
/**
 * Other galaxies that stand before or behind this one, for `readPhoto`. `how` is how this one lies in space. Of the glow around large ones not everything is
 * left out: it is thin, and we would lose too much of what is behind it.
 */
export function besides(near, i, { up, long }) {
  const g = near.of(i),
    dir = fromSky(g.ra, g.dec),
    side = cross(up, long),
    r = g.wide / 2 / g.far,
    lean = 1 - dot(side, dir) ** 2,
    list = [];
  for (let k = 0; k < near.n; k++) {
    const x = near.place[3 * k],
      y = near.place[3 * k + 1],
      z = near.place[3 * k + 2],
      far = Math.sqrt(x * x + y * y + z * z),
      c = (x * dir[0] + y * dir[1] + z * dir[2]) / far;
    if (k === i || c < 0.99 || Math.sqrt(1 - c * c) > 2.2 * r || near.of(k).kind === 'globular') continue;
    const off = sub(mul([x, y, z], 1 / far), mul(dir, c)),
      much = near.wide[k] / 2 / far / r;
    if (much > 0.02) list.push({ x: dot(off, long) / r, y: dot(off, side) / lean / r, r: much * (1 - 0.4 * clamp((much - 0.1) / 0.25)) });
  }
  return list;
}
/**
 * Everything about galaxy number `i` that its photo `p` says, of which `data` is a small copy, w by h pixels: { read, up, long, ratio }. `read` is what
 * readPhoto returns, `up` and `long` how it lies in space, as in galaxies.js, and `ratio` how flat it looks.
 */
export function* portraitOf(near, i, p, data, w, h) {
  let g = near.of(i),
    how = lying(g, false),
    others = besides(near, i, how);
  const as = { round: ROUND[g.kind] ?? 0.2 },
    first = laidOut(g, p, how),
    { frame, ratio, angle } = yield* straightened(data, w, h, first, g, !others.some(o => o.r > 0.25)),
    lay = flip => {
      how = lying(g, flip);
      others = besides(near, i, how);
      return { ...laidOut(g, p, how), at: frame.at };
    };
  if (ratio) g = { ...g, ratio, angle };
  let read = yield* readPhoto(data, w, h, lay(false), { ...as, others });
  // The dust says which side is nearer to us. If it is the other one, the disk leans the other way.
  if (read.near && read.near !== Math.sign(read.frame.home[1])) read = yield* readPhoto(data, w, h, lay(true), { ...as, others });
  return { read, ...how, ratio: g.ratio };
}
