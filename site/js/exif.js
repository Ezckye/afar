// What cameras write into their pictures: when, through which lens, and with phones also where it was, which way it looked and how it was held. Nothing here knows about the page.
import { DEG, clamp } from './math.js';

/** The numbers under which cameras keep what we want to know. */
const TAGS = { 0x0110: 'camera', 0x829a: 'open', 0x9003: 'taken', 0x9011: 'zone', 0xa405: 'mm' },
  /** The same for where it was, and for what iPhones keep for themselves. */
  PLACE = { 1: 'south', 2: 'lat', 3: 'west', 4: 'lon', 16: 'from', 17: 'az' },
  HELD = { 8: 'pull' };
const MORE = 0x8769,
  GPS = 0x8825,
  MAKER = 0x927c;

/**
 * Reads lists of notes. They begin the same way in every kind of picture file: after "Exif", with two letters that say in which order the bytes go. `names` has those to be read, for
 * the main list and the one that belongs to it, and `also` what to do with other lists, by their numbers. A file that ends too early, or is something else after all, gives as much as could be read.
 */
function read(buffer, names, also = {}) {
  const v = new DataView(buffer),
    end = v.byteLength - 12,
    out = {};
  let from = -1;
  for (let i = 0; i < end && from < 0; i++) {
    const word = v.getUint32(i);
    if (word !== 0x45786966 && word !== 0x65584966) continue;
    for (const skip of [4, 6]) {
      const mark = v.getUint32(i + skip);
      if (mark === 0x49492a00 || mark === 0x4d4d002a) from = i + skip;
    }
  }
  if (from < 0) return out;
  /** One list, at `at`, with its places counted from `base`. */
  const list = (at, base, little, wanted, deep) => {
    const short = i => v.getUint16(i, little),
      long = i => v.getUint32(i, little),
      signed = i => v.getInt32(i, little),
      count = short(at);
    for (let k = 0; k < Math.min(count, 200); k++) {
      const o = at + 2 + k * 12,
        tag = short(o),
        kind = short(o + 2),
        many = long(o + 4),
        far = base + long(o + 8);
      if (tag === MORE && deep < 1) list(far, base, little, wanted, deep + 1);
      if (deep < 2) also[tag]?.({ v, far, base, little, list });
      const name = wanted[tag];
      if (!name) continue;
      if (kind === 2) {
        const text = many > 4 ? far : o + 8;
        let s = '';
        for (let i = 0; i < Math.min(many, 60) && v.getUint8(text + i); i++) s += String.fromCharCode(v.getUint8(text + i));
        out[name] = s.trim();
      } else if (kind === 3) out[name] = short(o + 8);
      else if (kind === 4) out[name] = long(o + 8);
      else if (kind === 5 || kind === 10) {
        const whole = kind === 5 ? long : signed,
          all = Array.from({ length: Math.min(many, 3) }, (_, i) => whole(far + i * 8) / (whole(far + i * 8 + 4) || 1));
        out[name] = many > 1 ? all : all[0];
      }
    }
  };
  try {
    const little = v.getUint16(from) === 0x4949;
    list(from + v.getUint32(from + 4, little), from, little, names, 0);
  } catch {
    // It ends too early.
  }
  return out;
}

/** { camera, open, taken, zone, mm }, as far as they are there: how long the shutter was open, in seconds, the date and the time zone as text, and the focal length as on old film. */
export const notesOf = buffer => read(buffer, TAGS);

/**
 * Where a picture was taken from and which way it looked, as far as the phone wrote that down: { lat, lon, az, alt, roll }, in degrees. `az` counts from true north. iPhones also keep which way
 * their weight pulled, and that says how high they looked and how far they were turned, next to the nearest way of holding them straight.
 */
export function standOf(buffer) {
  const n = read(buffer, {}, {
      [GPS]: ({ far, base, little, list }) => list(far, base, little, PLACE, 2),
      [MAKER]({ v, far, list }) {
        if (String.fromCharCode(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => v.getUint8(far + i))) === 'Apple iOS') list(far + 14, far, v.getUint16(far + 12) === 0x4949, HELD, 2);
      },
    }),
    out = {},
    whole = (parts, negative) => (negative ? -1 : 1) * [].concat(parts).reduce((sum, q, i) => sum + q / 60 ** i, 0);
  if (n.lat && n.lon) {
    const lat = whole(n.lat, n.south === 'S'),
      lon = whole(n.lon, n.west === 'W');
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon)) Object.assign(out, { lat, lon });
  }
  if (n.az >= 0 && n.az <= 360) Object.assign(out, { az: n.az % 360, magnetic: n.from === 'M' });
  if (n.pull?.length === 3) {
    const [x, y, z] = n.pull,
      g = Math.hypot(x, y, z);
    if (g > 0.8 && g < 1.25) {
      const turned = Math.atan2(x, -y) * DEG;
      out.alt = Math.asin(clamp(z / g, -1, 1)) * DEG;
      if (Math.hypot(x, y) > 0.3) out.roll = turned - 90 * Math.round(turned / 90); // held flat, there is no telling
    }
  }
  return out;
}

/** The moment at which the clocks of a time zone show `said`, which is to be read as if it were universal time. */
export function momentIn(tz, said) {
  const f = new Intl.DateTimeFormat('en', { timeZone: tz || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }),
    shown = ms => {
      const p = Object.fromEntries(f.formatToParts(ms).map(({ type, value }) => [type, +value]));
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    };
  let ms = said;
  for (let i = 0; i < 2; i++) ms += said - shown(ms);
  return ms;
}
/** When it was taken, or null. Without a time zone in the file, it is taken to be `tz`, or that of this device. */
export function takenAt({ taken, zone }, tz) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(taken ?? '');
  if (!m || +m[1] < 1990) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number),
    off = /^([+-])(\d\d):(\d\d)$/.exec(zone ?? ''),
    ms = off ? Date.UTC(y, mo - 1, d, h, mi, s) - (off[1] === '-' ? -1 : 1) * (+off[2] * 60 + +off[3]) * 60e3 : momentIn(tz, Date.UTC(y, mo - 1, d, h, mi, s));
  return Number.isFinite(ms) ? ms : null;
}

/** The date and the hour that the camera's own clock showed, wherever that was. To be read as if it were universal time. */
export function clockSaid({ taken }) {
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(taken ?? '');
  return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null;
}
