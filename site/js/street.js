// A real street under another sky: how a picture of it stands in the world, how wide it sees, how it is lit at another hour or under another sun, and when something stands
// in the piece of sky that it shows. What of it is sky is found in skyline.js, and what the phone wrote into it in exif.js. Nothing here knows about the page.
import { DEG, RAD, add, angle, clamp, cross, dot, lerp, mul, smooth, spin, unit } from './math.js';
import { around } from './skyline.js';
import { DAYLIGHT, dazzles, seemsOf } from './suns.js';
import { STARLIGHT, daylightAt } from './rings.js';
import { lensOf } from './plate.js';
import { earth, lookToward } from './astro.js';

/**
 * The street for everybody who has no picture at hand: the Bund in Shanghai, all the way around, by Greg Zaal of Poly Haven. `west` is the bearing of its left border, `down` how
 * far it goes from straight up, and `sky` how far down there is any sky, in degrees. Its stars said which way it faces and when it was: see tools/make-bund.py.
 */
export const BUND = {
  place: { name: 'Shanghai', lat: 31.242, lon: 121.4865, tz: 'Asia/Shanghai' },
  west: 236.8,
  down: (1707 / 2048) * 180,
  sky: (1100 / 2048) * 180,
  taken: Date.UTC(2018, 3, 21, 13, 28),
  /** The towers of Pudong, from the Pearl Tower to Shanghai Tower. */
  faces: 104,
};

// --- Where it stands ---------------------------------------------------------------------------------------------------------------------
/** The axes of a picture: to its right, up in it, and back to whoever took it. `roll` is how far the camera was turned clockwise. All of it in degrees. */
export function turnOf({ az, alt, roll = 0 }, { east, north, up }) {
  const level = add(mul(north, Math.cos(az * RAD)), mul(east, Math.sin(az * RAD))),
    ahead = add(mul(level, Math.cos(alt * RAD)), mul(up, Math.sin(alt * RAD))),
    flat = cross(level, up),
    right = roll ? spin(flat, ahead, roll * RAD) : flat;
  return [right, cross(right, ahead), mul(ahead, -1)];
}
/** Where a point is in a picture, as shares of its width and height from its upper left corner, or null if it is outside. `p` is along the axes of the picture. */
export function spotOn([x, y, z], { all, pose, wide = pose?.wide }) {
  if (all) return [(((Math.atan2(x, y) * DEG - all.west) % 360) + 360) % 360 / 360, (90 - Math.asin(clamp(z, -1, 1)) * DEG) / 180];
  if (z >= -1e-6) return null;
  const u = 0.5 - x / z / wide[0] / 2,
    v = 0.5 + y / z / wide[1] / 2;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [u, v] : null;
}
/** How wide and how high a picture sees, to each side of its middle, as slopes. Focal lengths are told for old film. The usual one of a phone is 26 mm. */
export const wideOf = (w, h, mm = 26) => [w, h].map(side => side / 2 / lensOf(mm, w, h));
/** The same for a camera of which only the slope of the longer side is known. */
export const wideFrom = (w, h, long) => [w, h].map(side => (long * side) / Math.max(w, h));
/** And in degrees, from one side to the other. */
export const seesOf = wide => wide.map(t => 2 * Math.atan(t) * DEG);

/**
 * How high a photo looks, from how far down in it there is sky, as a share of its height. In a street, houses hide the last few degrees above the horizon, and hardly anybody holds a
 * phone far from level, so the guess stays near that. But there is no sky below the horizon, so whoever has photographed a tower from its foot has looked up.
 */
export function pitchFrom(low, [, tall]) {
  const row = Math.max(clamp(low + 0.07, 0.5, 0.86), low + 0.02);
  return Math.atan((2 * row - 1) * tall) * DEG;
}

/**
 * How to look at a photo that fills `aspect`, of which something covers a share at the `right` and at the `bottom`: { az, alt, fov }. It can be there as a `whole`, standing on what is
 * below it. A wide one on an upright phone then goes past both sides, but not by more than it takes to be larger than a strip. It can `fill` what nothing covers. Or it fills
 * everything, also `under` what covers it, and what is up in it stays in sight.
 */
export function viewOf({ az, alt, wide: [across, tall] }, aspect, { right = 0, bottom = 0 } = {}, how = 'whole') {
  const [sides, height] = how === 'under' ? [aspect / across, 1 / tall] : [((1 - right) * aspect) / across, (1 - bottom) / tall],
    zoom = how !== 'whole' ? Math.max(sides, height) : sides < height ? Math.min(Math.sqrt(sides * height), 1.6 * sides) : height,
    edge = Math.atan((1 - bottom) / zoom) - Math.atan(tall),
    lift = how === 'whole' ? edge : how === 'under' ? -edge : 0;
  return { az, alt: clamp(alt + lift * DEG, -30, 85), fov: 2 * Math.atan(1 / zoom) * DEG };
}

/**
 * How wide a camera sees. No browser tells, but it can be seen: whoever turns by ten degrees sees the picture move by so many dots. `was` and `is` are two small pictures, four bytes
 * a dot, and `from` and `to` the axes of the camera when it took them. The answer is how steep its longer side is, as a slope, and `sure`, how much better that fits than
 * anything else, from 0 to 1. Null if it was hardly turned, or was only turned like a steering wheel.
 */
export function lensFrom({ was, is, w, h, from, to }) {
  const gone = angle(from[2], to[2]) * DEG;
  if (gone < 4 || gone > 26) return null;
  const n = w * h,
    long = Math.max(w, h),
    // What is lighter or darker than its surroundings. A sky that is light all over says nothing.
    marks = rgba => {
      const l = Float32Array.from({ length: n }, (_, i) => 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]),
        soft = around(l, w, h, 5);
      return l.map((v, i) => v - soft[i]);
    },
    [a, b] = [marks(was), marks(is)],
    turn = from.map(row => to.map(axis => dot(row, axis))), // from the axes now to those before
    /** How well the two pictures fit onto each other, from -1 to 1, if the camera sees so wide. */
    fits = s => {
      let [many, ab, aa, bb, ma, mb] = [0, 0, 0, 0, 0, 0];
      const by = (2 * s) / long;
      for (let y = 1; y < h - 1; y += 2)
        for (let x = 1; x < w - 1; x += 2) {
          const p = [(x + 0.5 - w / 2) * by, (h / 2 - y - 0.5) * by, -1],
            z = dot(turn[2], p);
          if (z > -0.2) continue;
          const u = -dot(turn[0], p) / z / by + w / 2 - 0.5,
            v = h / 2 + dot(turn[1], p) / z / by - 0.5;
          if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) continue;
          const [i, j] = [Math.floor(u), Math.floor(v)],
            [f, g] = [u - i, v - j],
            o = j * w + i,
            before = (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + w] * (1 - f) + a[o + w + 1] * f) * g,
            now = b[y * w + x];
          many++;
          ab += before * now;
          aa += before * before;
          bb += now * now;
          ma += before;
          mb += now;
        }
      if (many < n / 24) return -1;
      const [va, vb] = [aa - (ma * ma) / many, bb - (mb * mb) / many];
      return va > 0 && vb > 0 ? (ab - (ma * mb) / many) / Math.sqrt(va * vb) : -1;
    },
    tries = Array.from({ length: 45 }, (_, i) => 0.3 * 1.03 ** i), // from 33 degrees along the longer side to 95
    all = tries.map(fits),
    k = all.indexOf(Math.max(...all));
  if (k < 1 || k > tries.length - 2) return null;
  const [l, m, r] = [all[k - 1], all[k], all[k + 1]],
    others = Math.max(...all.filter((_, i) => Math.abs(i - k) > 4));
  return { wide: tries[k] * 1.03 ** clamp((0.5 * (l - r)) / (l - 2 * m + r || 1), -0.5, 0.5), sure: clamp(m) * clamp((m - others) / 0.15) };
}

// --- How it is lit -----------------------------------------------------------------------------------------------------------------------
/** How far eyes are down to seeing without colors, from 0 to 1. Under a full Moon they nearly are. */
const colorless = lux => smooth(0.9, -1.4, Math.log10(lux));
/**
 * How a picture is shown in another light than the one it was taken in: { tint, gray, own, keep, fits }. `was` is how high the Sun stood then, in degrees, or null for a picture from the
 * night. Now the Sun, or whatever stands in its place, is `high` up and gives `day`, everything else gives `night`, both in lux, and `white` is the color of white paper in it. Eyes get used to
 * darkness, so it only gets as dark as it would seem to them. `own` is how far the sky of the picture takes the place of the one that is drawn, and `keep` how light it is. When it was
 * taken by day and it is getting dark now, the drawn one takes over. A picture from the night has all its lamps on, and there is no way to take those out, so it only `fits` the night.
 * `lit` is how light the brighter parts of its houses are already, from 0 to 1. Those must not drown in light.
 */
export function litAt(was, { high, day, night, white = [1, 1, 1], strange = false, lit = null }) {
  const most = lit === null ? 9 : Math.max(1, Math.log(1 - 0.75) / Math.log(1 - clamp(lit, 0.05, 0.95)));
  if (was === null) return { tint: [1, 1, 1].map(() => Math.min(most, 1 + 0.42 * Math.log10(1 + night / 3))), gray: 0, own: 0, keep: 1, fits: smooth(1.4, 0, Math.log10(day + 1e-3)) };
  const lux = day + night + STARLIGHT,
    much = lux / DAYLIGHT,
    then = seemsOf(Math.max(daylightAt(was), 40) / DAYLIGHT),
    seems = much > 1.05 ? dazzles(much) : clamp(seemsOf(much) / then, 0.05, 1.12),
    gray = colorless(lux),
    low = clamp(was, -2, 4),
    own = strange ? 0 : smooth(low - 7, low - 1, high);
  return { tint: white.map((c, i) => c * seems * lerp(1, [0.8, 0.93, 1.3][i], gray)), gray: 0.75 * gray, own, keep: own * Math.min(1, seems), fits: 1 };
}

// --- When ----------------------------------------------------------------------------------------------------------------------------------
const MIN = 60e3,
  sunAt = (place, ms) => lookToward(place, unit(mul(earth(ms), -1)), ms);
/** The next moment, from `from` on, at which the Sun is as high as `fits` wants it, or `from` if there is none within a year. */
export function stoodAt(place, from, fits) {
  for (let ms = from; ms < from + 366 * 1440 * MIN; ms += 10 * MIN) if (fits(sunAt(place, ms).el)) return ms;
  return from;
}
const aside = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
/**
 * The piece of the sky in which a photo shows no houses: { least, most, az, wide, top }, in degrees. `low` is how far down in it there is sky, as a share of its height. Something that
 * reaches `half` around its middle should stand in there.
 */
export function freeIn({ az, alt, wide }, low, half = 0) {
  const [across, tall] = seesOf(wide).map(d => d / 2),
    foot = alt + Math.atan((1 - 2 * low) * wide[1]) * DEG;
  return { least: lerp(foot, alt + tall, 0.35), most: alt + tall - Math.min(0.5 * half, 0.3 * tall), az, wide: across, top: alt + tall };
}
/**
 * The next moment within a month at which something stands in a piece of the sky, by day or by `night`, or null. `standsAt` says where it is at any moment, { az, el }. If nobody
 * knows which way a photo looks, `known` is false. Then only the height counts. By day, the Sun itself stays out of the picture.
 */
export function momentOver(place, from, { least, most, az: middle, wide, top, known, night }, standsAt) {
  for (let ms = from; ms < from + 31 * 1440 * MIN; ms += 15 * MIN) {
    const { az, el } = standsAt(ms);
    if (el < least || el > most || (known && aside(az, middle) > 0.7 * wide)) continue;
    const sun = sunAt(place, ms);
    if (night ? sun.el < -12 : sun.el > 14 && (sun.el > top + 8 || aside(sun.az, known ? middle : az) > wide + 10)) return ms;
  }
  return null;
}
