// A photo of the night sky that somebody took themselves: what the camera wrote into it, how its stars are lifted out of it, when their light set
// out, and a painted one for those who have none at hand. Which star is which is found out in plate.js. Nothing here knows about the page.
import { landing, lensOf, lookingAt } from './plate.js';
import { RAD, clamp, dot, lerp, smooth, unit, cross } from './math.js';

// --- What the camera wrote into the file --------------------------------------------------------------------------------------------------

/** The numbers under which cameras keep what we want to know. */
const TAGS = { 0x0110: 'camera', 0x829a: 'open', 0x9003: 'taken', 0x9011: 'zone', 0xa405: 'mm' },
  MORE = 0x8769;

/**
 * The notes in a file: { camera, open, taken, zone, mm }, as far as they are there: how long the shutter was open, in seconds, the date and the
 * time zone as text, and the focal length as on old film. Where it was taken may be there too, and that is left alone.
 */
export function notesOf(buffer) {
  const v = new DataView(buffer),
    end = v.byteLength - 12;
  // They begin the same way in every kind of picture file: after "Exif", with two letters that say in which order the bytes go.
  let from = -1;
  for (let i = 0; i < end && from < 0; i++) {
    const word = v.getUint32(i);
    if (word !== 0x45786966 && word !== 0x65584966) continue;
    for (const skip of [4, 6]) {
      const mark = v.getUint32(i + skip);
      if (mark === 0x49492a00 || mark === 0x4d4d002a) from = i + skip;
    }
  }
  if (from < 0) return {};
  const little = v.getUint16(from) === 0x4949,
    short = i => v.getUint16(i, little),
    long = i => v.getUint32(i, little),
    out = {};
  const read = (at, deep) => {
    const count = short(at);
    for (let k = 0; k < Math.min(count, 200); k++) {
      const o = at + 2 + k * 12,
        tag = short(o),
        kind = short(o + 2),
        many = long(o + 4);
      if (tag === MORE && deep < 1) read(from + long(o + 8), deep + 1);
      const name = TAGS[tag];
      if (!name) continue;
      if (kind === 2) {
        const text = many > 4 ? from + long(o + 8) : o + 8;
        let s = '';
        for (let i = 0; i < Math.min(many, 60) && v.getUint8(text + i); i++) s += String.fromCharCode(v.getUint8(text + i));
        out[name] = s.trim();
      } else if (kind === 3) out[name] = short(o + 8);
      else if (kind === 4) out[name] = long(o + 8);
      else if (kind === 5) out[name] = long(from + long(o + 8)) / (long(from + long(o + 8) + 4) || 1);
    }
  };
  try {
    read(from + long(from + 4), 0);
  } catch {
    // The file ends too early, or is something else after all. What was read so far is as good as it gets.
  }
  return out;
}

/** When it was taken, or null. Without a time zone in the file, it is taken to be the one of this device. */
export function takenAt({ taken, zone }) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(taken ?? '');
  if (!m || +m[1] < 1990) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number),
    off = /^([+-])(\d\d):(\d\d)$/.exec(zone ?? ''),
    ms = off ? Date.UTC(y, mo - 1, d, h, mi, s) - (off[1] === '-' ? -1 : 1) * (+off[2] * 60 + +off[3]) * 60e3 : new Date(y, mo - 1, d, h, mi, s).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/** The date and the hour that the camera's own clock showed, wherever that was. To be read as if it were universal time. */
export function clockSaid({ taken }) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(taken ?? '');
  return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null;
}

/** How much room each of these has: the angle to the nearest one that comes before it in the list. The first has all the room there is. */
export function roomOf(dirs) {
  return dirs.map(([x, y, z], i) => {
    let most = -1;
    for (let k = 0; k < i; k++) most = Math.max(most, x * dirs[k][0] + y * dirs[k][1] + z * dirs[k][2]);
    return Math.acos(Math.min(1, most));
  });
}

// --- Lifting the stars out ------------------------------------------------------------------------------------------------------------------

const SIDES = 16;
/**
 * Takes the dots out of a photo, as if the sky had no stars that night. What is taken out is just the light on top of the sky around it, so the
 * photo is the same again when it is put back. `dots` are { x, y, wide }. The answer: { plate, reach }, the new picture and how far each dot went.
 */
export function cleaned(rgba, w, h, dots) {
  const plate = new Uint8ClampedArray(rgba),
    reach = new Float32Array(dots.length),
    ring = new Float32Array(SIDES * 3);
  dots.forEach(({ x, y, wide }, n) => {
    const at = (px, py, c) => plate[(clamp(Math.floor(py), 0, h - 1) * w + clamp(Math.floor(px), 0, w - 1)) * 4 + c],
      round = r => {
        // The usual brightness this far out. A star nearby is on one side only and doesn't count, nor does a dark tree on the other.
        const all = Array.from({ length: SIDES }, (_, k) => at(x + r * Math.cos((k * Math.PI) / 8), y + r * Math.sin((k * Math.PI) / 8), 1)).sort((a, b) => a - b);
        return (all[10] + all[11]) / 2;
      };
    // Out to where it no longer gets darker. A bright star has a wide glow.
    let r = Math.max(4, Math.ceil(wide * 1.6 + 1)),
      last = round(r);
    for (; r < 40; r += 2) {
      const next = round(r + 2);
      if (next > last - 1.2) break;
      last = next;
    }
    reach[n] = r;
    for (let k = 0; k < SIDES; k++) {
      const a = (k * Math.PI) / 8,
        cx = Math.cos(a),
        sx = Math.sin(a);
      for (let c = 0; c < 3; c++) ring[k * 3 + c] = (at(x + (r + 1) * cx, y + (r + 1) * sx, c) + at(x + (r + 2) * cx, y + (r + 2) * sx, c) + at(x + (r + 3) * cx, y + (r + 3) * sx, c)) / 3;
    }
    // Another star on the ring would leave a stain.
    for (let c = 0; c < 3; c++) {
      const all = Array.from({ length: SIDES }, (_, k) => ring[k * 3 + c]).sort((a, b) => a - b),
        most = (all[7] + all[8]) / 2 + 2.5 * (all[8] - all[3]) + 2;
      for (let k = 0; k < SIDES; k++) ring[k * 3 + c] = Math.min(ring[k * 3 + c], most);
    }
    for (let py = Math.max(0, Math.floor(y - r)); py <= Math.min(h - 1, y + r); py++)
      for (let px = Math.max(0, Math.floor(x - r)); px <= Math.min(w - 1, x + r); px++) {
        const dx = px + 0.5 - x,
          dy = py + 0.5 - y,
          far = Math.hypot(dx, dy) / r;
        if (far >= 1) continue;
        const keep = 1 - smooth(0.75, 1, far),
          o = (py * w + px) * 4;
        let sum = 0,
          sky0 = 0,
          sky1 = 0,
          sky2 = 0;
        for (let k = 0; k < SIDES; k++) {
          const a = (k * Math.PI) / 8,
            near = 1 / ((dx - (r + 2) * Math.cos(a)) ** 2 + (dy - (r + 2) * Math.sin(a)) ** 2 + 0.5);
          sum += near;
          sky0 += near * ring[k * 3];
          sky1 += near * ring[k * 3 + 1];
          sky2 += near * ring[k * 3 + 2];
        }
        plate[o] -= Math.max(0, plate[o] - sky0 / sum) * keep;
        plate[o + 1] -= Math.max(0, plate[o + 1] - sky1 / sum) * keep;
        plate[o + 2] -= Math.max(0, plate[o + 2] - sky2 / sum) * keep;
      }
  });
  return { plate, reach };
}

// --- When their light set out ---------------------------------------------------------------------------------------------------------------

/** The film of the light: how long it runs, in seconds, and how long the last of it takes, when the shutter is open. */
export const FILM = { lasts: 17, shutter: 2.4 };
/**
 * How many years before the photo it is, `t` seconds into the film. Long ago it goes fast and later slowly, by the same part of what is left in
 * every second, because half of the stars of any photo are within a few hundred light-years, and a few are thousands away.
 */
export function yearsBefore(t, oldest, nearest) {
  const from = oldest * 1.12,
    to = nearest * 0.8,
    x = t / (FILM.lasts - FILM.shutter);
  return x >= 1 ? 0 : from * (to / from) ** clamp(x);
}
/** And when, in the film, light sets out that is on its way for so many years. */
export const setsOut = (years, oldest, nearest) => {
  const from = oldest * 1.12,
    to = nearest * 0.8;
  return (Math.log(from / clamp(years, to, from)) / Math.log(from / to)) * (FILM.lasts - FILM.shutter);
};

// --- A painted one --------------------------------------------------------------------------------------------------------------------------

/** The same numbers every time, so that a painted photo looks the same again. */
function dice(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A camera that looks along `ahead` and stands level, with a lens of so many mm on old film. */
export function cameraAt(ahead, up, w, h, mm = 26) {
  const back = unit(ahead.map(x => -x)),
    right = unit(cross(up, back));
  return { turn: [right, cross(back, right), back], lens: lensOf(mm, w, h), bend: 0, wave: 0, mid: [w / 2, h / 2], w, h };
}

/**
 * What a phone would take: the real stars (`stars` are { dir, mag, color }, brightest first) as small blobs that swim in noise, the glow of a town
 * over the horizon, and fir trees. `up` is straight up where it is taken. Without `up` it is all sky. The answer is four numbers a pixel.
 */
export function painted(pose, stars, { up = null, seed = 7, faintest = 6.2, noise = 2.6, blur = 1.15 } = {}) {
  const { w, h } = pose,
    roll = dice(seed),
    light = new Float32Array(w * h * 3),
    trees = up ? forest(pose, up, roll) : null;
  for (const { dir, mag, color } of stars) {
    if (mag > faintest) break;
    const at = landing(pose, dir);
    if (!at || at[0] < -9 || at[1] < -9 || at[0] > w + 9 || at[1] > h + 9) continue;
    // What a star has too much for its pixel spills over to those around it.
    const full = 34 * 10 ** (-0.4 * (mag - 5.4)),
      size = blur * (1 + 0.16 * Math.log2(1 + full / 160)),
      r = Math.ceil(size * 4 + 1);
    for (let y = Math.max(0, Math.floor(at[1] - r)); y <= Math.min(h - 1, at[1] + r); y++)
      for (let x = Math.max(0, Math.floor(at[0] - r)); x <= Math.min(w - 1, at[0] + r); x++) {
        const d2 = ((x + 0.5 - at[0]) ** 2 + (y + 0.5 - at[1]) ** 2) / (size * size),
          v = full * (Math.exp(-d2 / 2) + 0.012 * Math.exp(-d2 / 14));
        for (let c = 0; c < 3; c++) light[(y * w + x) * 3 + c] += v * lerp(1, color[c], 0.75);
      }
  }
  const out = new Uint8ClampedArray(w * h * 4),
    town = trees?.town ?? 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        o = i * 4,
        dir = up && lookingAt(pose, x + 0.5, y + 0.5),
        high = up ? Math.asin(clamp(dot(dir, up), -1, 1)) / RAD : 60,
        side = up ? Math.atan2(dot(dir, trees.east), dot(dir, trees.north)) : 0,
        low = Math.exp(-Math.max(0, high) / 13),
        glow = up ? low * (0.45 + 0.55 * Math.max(0, Math.cos(side - town)) ** 3) : 0,
        // Phones make their pictures out of blocks, so the noise is a little coarser than single pixels.
        grain = (roll() + roll() + roll() - 1.5) * 2 * noise,
        lit = up ? !trees.covers(side, high) : true,
        sky = lit ? [9 + 60 * glow, 12 + 44 * glow, 22 + 26 * glow] : [5, 6, 7];
      for (let c = 0; c < 3; c++) out[o + c] = sky[c] + (lit ? light[i * 3 + c] : 0) + grain + (roll() - 0.5) * noise;
      out[o + 3] = 255;
    }
  return out;
}

/** Fir trees along the horizon. `covers` says whether one stands in the way, going by how far around and how high, in radians and degrees. */
function forest(pose, up, roll) {
  const ahead = lookingAt(pose, pose.w / 2, pose.h / 2),
    east = unit(cross(ahead, up)),
    north = cross(up, east),
    trees = Array.from({ length: 34 }, () => ({ at: (roll() - 0.5) * 2.6, tall: 3.5 + 8 * roll() ** 3, wide: 0.012 + 0.012 * roll(), ragged: roll() * 9 }));
  const hill = a => 1.6 + 1.1 * Math.sin(a * 2.3 + 1) + 0.5 * Math.sin(a * 7.1 + 2);
  return {
    east,
    north,
    town: 0.5,
    covers(a, high) {
      if (high < hill(a)) return true;
      if (high > 14) return false;
      for (const t of trees) {
        const top = hill(t.at) + t.tall,
          left = (top - high) / t.tall;
        if (left < 0 || left > 1.2) continue;
        // Wider toward the ground, in steps like branches.
        const branch = 0.72 + 0.28 * Math.abs(((left * (5 + t.ragged * 0.3) + t.ragged) % 1) * 2 - 1);
        if (Math.abs(a - t.at) < (t.wide * t.tall * left * branch) / 5) return true;
      }
      return false;
    },
  };
}
