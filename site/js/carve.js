// Words dug into the ground of the Moon: where there is room, how they fit in, who can read them from the Earth, and when the light is right. The digging
// itself is in digging.js.
import { MOON_R, bodyTurn, compass, earth, lookToward, moon } from './astro.js';
import { RAD, add, apply, cross, dot, len, mul, sub, unit } from './math.js';
import { nextSunrise, dayOf, sunOver } from './daylight.js';
import { pitchOver, standing } from './camera.js';
import { fullMoon } from './swap.js';

/**
 * Where there is room to write: the middle of each piece of ground. All but the last have to match tools/make-ground.py. The Earth never sees the one that is
 * `behind`, and the one that is `whole` is all of the side that we see.
 */
export const PLACES = {
  tranquility: { name: 'the Sea of Tranquility', lat: 8.5, lon: 30.8 },
  serenity: { name: 'the Sea of Serenity', lat: 28, lon: 17.5 },
  crises: { name: 'the Sea of Crises', lat: 17, lon: 59 },
  rains: { name: 'the Sea of Rains', lat: 34, lon: -16 },
  storms: { name: 'the Ocean of Storms', lat: 18, lon: -52 },
  clouds: { name: 'the Sea of Clouds', lat: -20, lon: -16 },
  moscow: { name: 'the Sea of Moscow', lat: 27.3, lon: 147.9, behind: true },
  face: { name: 'the whole face of the Moon', lat: 0, lon: 0, whole: true },
};

// --- What is written ---------------------------------------------------------------------------------------------------------------------
export const MOST_LETTERS = 48;
/** What goes into the ground: no line breaks or other control characters, and not too much of it. What holds an emoji together may stay. */
export const legible = text =>
  [
    ...String(text ?? '')
      .normalize('NFC')
      .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, c => (c === '\u200d' ? c : ' '))
      .replace(/\s+/g, ' ')
      .trimStart(),
  ]
    .slice(0, MOST_LETTERS)
    .join('');
/**
 * The same for an address. Written out, most messages would lose their last mark where people pass on links, because many programs think that a "!" or "?" at the
 * end does not belong to them. And a word in Chinese would be three times as long.
 */
export const codeOf = text =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
/** And back again. Empty if it isn't one. */
export function textOf(code) {
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    return legible(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).trimEnd();
  } catch {
    return '';
  }
}

// --- How it fits in ----------------------------------------------------------------------------------------------------------------------
/** How much ground there is for the words, across and down, and how high a capital may be at the most, in km. Over the whole face they stay inside of a circle. */
export const ROOM = { w: 600, h: 390, high: 105 },
  RIM = 0.86 * MOON_R;
const LEADING = 1.24, // from one line to the next, by the size of the font
  CAPITAL = 0.7; // how high a capital is, by the size of the font

/** What a text can be broken into: words, and in Chinese and Japanese every sign, but none of the marks that belong to the one before. `gap` is whether there is a space. */
export function partsOf(text) {
  const parts = [];
  for (const word of text.trim().split(' ')) {
    const signs = word.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][\p{P}ー々ぁぃぅぇぉっゃゅょァィゥェォッャュョ]*|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu) ?? [];
    signs.forEach((sign, i) => parts.push({ text: sign, gap: !i }));
  }
  return parts;
}
/** A text in so many lines, as even as possible: of all ways to break it, the one whose longest line is shortest. `wide` measures a line. */
export function breakUp(parts, lines, wide) {
  const n = parts.length,
    line = (i, j) => parts.slice(i, j).map((p, k) => (k && p.gap ? ' ' : '') + p.text).join(''),
    each = parts.map(p => wide(p.text)),
    space = wide(' '),
    width = (i, j) => {
      let sum = 0;
      for (let k = i; k < j; k++) sum += each[k] + (k > i && parts[k].gap ? space : 0);
      return sum;
    };
  // The best way to put the first j parts into so many lines, for all j: how long the longest of these lines is, and where the last one begins.
  let best = Array.from({ length: n + 1 }, (_, j) => ({ most: j ? width(0, j) : Infinity, cuts: [] }));
  for (let k = 1; k < Math.min(lines, n); k++)
    best = best.map((_, j) => {
      let b = { most: Infinity, cuts: [] };
      for (let i = k; i < j; i++) {
        const most = Math.max(best[i].most, width(i, j));
        if (most < b.most) b = { most, cuts: [...best[i].cuts, i] };
      }
      return b;
    });
  const cuts = [0, ...best[n].cuts, n];
  return cuts.slice(1).map((to, i) => line(cuts[i], to));
}

/**
 * The lines of a text, how large its font is, how far it is from line to line, how much room it takes up, and how high a capital is, all in km.
 * `wide(line)` is how wide a line is in a font of size 1.
 */
export function fit(text, whole, wide) {
  const parts = partsOf(text);
  let best = null;
  for (let n = 1; n <= Math.min(parts.length, 4); n++) {
    const lines = breakUp(parts, n, wide),
      widths = lines.map(wide),
      most = Math.max(...widths),
      tall = (lines.length - 1) * LEADING + CAPITAL,
      em = whole
        ? Math.min(...widths.map((w, i) => RIM / Math.hypot(w / 2, Math.abs(i - (lines.length - 1) / 2) * LEADING + CAPITAL / 2)))
        : Math.min(ROOM.high / CAPITAL, ROOM.w / most, ROOM.h / tall);
    // From low over the ground, a line that is farther away looks smaller. So one more has to make the letters clearly larger.
    if (!best || em > best.em * (whole ? 1.02 : 1.18)) best = { lines, em, leading: LEADING * em, wide: most * em, tall: tall * em, high: CAPITAL * em };
  }
  return best;
}

// --- Who can read it ---------------------------------------------------------------------------------------------------------------------
const FAR_AWAY = 380000, // from a place on the Earth to the ground of the Moon, on average, in km
  READABLE = (5 / 60) * RAD; // how high a letter has to look for good eyes to read it at all: the line for 20/20 on an eye chart
/** How many times the Moon has to be magnified before letters of so many km can just be read from the Earth. Up to 1, the sharpest eyes need no help. */
export const powerFor = high => READABLE / (high / FAR_AWAY);
/** The glasses that people have, by how many times they magnify: none, binoculars, large ones, and telescopes. */
export const LENSES = [1, 10, 20, 50, 100, 200];
/**
 * Which of them it takes. Nobody holds binoculars still, so in glasses the letters look at least twice as high as they would have to. For bare eyes they are a
 * third higher. Toward the edge of the Moon we look along the ground, and letters look narrower than they are.
 */
export function lensFor(high, { lat = 0, lon = 0, whole = false } = {}) {
  const power = powerFor(high * (whole ? 1 : Math.max(0.1, Math.cos(lat * RAD) * Math.cos(lon * RAD))));
  return power <= 0.75 ? 1 : (LENSES.find(l => l > 1 && l >= 2 * power) ?? LENSES.at(-1));
}
/** A pixel of the page is as wide as this angle, in degrees, with the screen at arm's length. That is how CSS defines it: 1/96 of an inch at 28 inches. */
export const PIXEL = Math.atan(1 / 96 / 28) / RAD;

/** How much ground is dug in a year on Earth, and how much a cubic kilometer of the Moon weighs, both in billions of tonnes. */
export const YEARLY = 106,
  WEIGHT = 2.55;

// --- When the light is right -------------------------------------------------------------------------------------------------------------
const HOUR = 36e5,
  DAY = 24 * HOUR;
/** Where a place on the Moon stands in the sky of a place on the Earth: its bearing and height in degrees, and how far away it is in km. */
export function sightOf({ lat, lon }, site, ms) {
  const v = sub(add(moon(ms), mul(apply(bodyTurn('moon', ms), compass(lat, lon).up), MOON_R)), standing(site, ms).site),
    far = len(v),
    { az, el } = lookToward(site, mul(v, 1 / far), ms);
  return { az, el, far };
}
const sunAt = (site, ms) => lookToward(site, unit(mul(earth(ms), -1)), ms).el;
/**
 * How far the words are turned for whoever looks up at them from there, in degrees clockwise, from -180 to 180. The Moon comes up lying on one side and goes
 * down on the other, and south of the equator it stands on its head.
 */
export function turnedFor({ lat, lon }, site, ms) {
  const turn = bodyTurn('moon', ms),
    { up, north } = compass(lat, lon),
    { site: eye, up: zenith } = standing(site, ms),
    way = unit(sub(add(moon(ms), mul(apply(turn, up), MOON_R)), eye)),
    right = unit(cross(way, zenith)),
    top = apply(turn, north);
  return Math.atan2(dot(top, right), dot(top, cross(right, way))) / RAD;
}

/** The next sunset over a place on the Moon, or null. */
function nextSunset(place, ms) {
  const step = 6 * HOUR;
  for (let t = ms; t < ms + 1.1 * dayOf('moon'); t += step) {
    if (sunOver('moon', place, t) <= 0 || sunOver('moon', place, t + step) > 0) continue;
    let [low, high] = [t, t + step];
    while (high - low > 1e4) {
      const middle = (low + high) / 2;
      if (sunOver('moon', place, middle) > 0) low = middle;
      else high = middle;
    }
    return high;
  }
  return null;
}
/** How far it is from the middle of the words to their ends, around the Moon, in degrees. `half` is that in km. */
const across = (place, half) => half / MOON_R / Math.cos(place.lat * RAD) / RAD;
/**
 * When somebody at a place on the Earth can look up and find the words in good light. The Sun has just come up over all of them, or is about to go down, so
 * that they are full of shadows, the Moon is well above the horizon, and it is dark. Over the whole face it can't be low everywhere. There it takes a full
 * Moon, when nothing but the light ground shows. `many` such nights from `from` on: [{ ms, dawn }…], with `dawn` null for those. `half` is half of how wide
 * the words are, in km.
 */
export function nights(place, site, from, many = 3, half = 200) {
  const found = [],
    low = Math.max(1.5, across(place, half) + 1), // how high the Sun is over their middle once it is up over all of them
    high = Math.min(32, low + 14);
  /**
   * The best moment of these hours, or null if there is none. Before midnight is better than after it, and words that lie on their side are hard to read. `off`
   * says how bad the light is, or null where it won't do.
   */
  const best = (a, b, dawn, off) => {
    let top = null;
    for (let ms = Math.max(a, from); ms <= b; ms += HOUR / 4) {
      const bad = off(ms),
        dusk = sunAt(site, ms) + 12; // above 0, the sky isn't black yet
      if (bad === null || dusk > 5) continue;
      const { el } = sightOf(place, site, ms),
        hour = (((ms / HOUR + site.lon / 15) % 24) + 24) % 24,
        good = Math.min(el, 45) / 15 - bad - (hour < 12 ? 1.2 : 0) - 1.6 * Math.abs(Math.sin(turnedFor(place, site, ms) * RAD)) - 0.4 * Math.max(0, dusk);
      if (el >= 12 && (!top || good > top.good)) top = { good, ms, dawn };
    }
    return top;
  };
  if (place.behind) return found;
  for (let at = from - 2.2 * DAY; place.whole && found.length < many && at < from + 130 * DAY; ) {
    const full = fullMoon(at),
      hit = best(full - 2.2 * DAY, full + 2.2 * DAY, null, ms => Math.abs(ms - full) / DAY);
    if (hit) found.push({ ms: hit.ms, dawn: null });
    at = full + 20 * DAY;
  }
  if (place.whole) return found;
  const slanting = ms => {
    const sun = sunOver('moon', place, ms);
    return sun < low || sun > high ? null : Math.abs(sun - low - 3) / 4;
  };
  for (let at = from - 70 * HOUR; found.length < many && at < from + 130 * DAY; ) {
    const [rise, set] = [nextSunrise('moon', place, at), nextSunset(place, at)],
      dawn = rise < set,
      hit = dawn ? best(rise, rise + 70 * HOUR, true, slanting) : best(set - 70 * HOUR, set, false, slanting);
    if (hit) found.push({ ms: hit.ms, dawn });
    at = Math.min(rise, set) + HOUR;
  }
  return found;
}
/** The film of a sunrise over the words: when the light reaches the first of them, and when it reaches the last. */
export function dawnOf(place, half, from) {
  const wide = across(place, half) * 1.06,
    first = nextSunrise('moon', { lat: place.lat, lon: place.lon + wide }, from),
    last = nextSunrise('moon', { lat: place.lat, lon: place.lon - wide }, first);
  return { first, last };
}

// --- How to look at it -------------------------------------------------------------------------------------------------------------------
/** From how far above the ground all of the Moon has room in the free part of the picture, in radii. The rest as below. */
export const wholeFrom = (room, h, fov) => 1 / Math.sin(Math.atan(((0.95 * Math.min(room.wide, room.high)) / h) * Math.tan((fov / 2) * RAD))) - 1;
/**
 * From where all the words can be seen, from as low as possible, facing north: { high, onto }. `high` is how far above the ground, in radii, and `onto` how far
 * north of the middle of the words the ground is that comes to lie in the middle of the picture, in radians around the Moon. `words` is how { wide, tall }
 * they are, in km, `room` how { wide, high } the free part of the picture is, in pixels around its middle, `h` how high all of it is, and `fov` how much
 * it shows from top to bottom, in degrees. `tilt` is how much more than usual the camera looks toward the horizon, and `least` how low it may go.
 */
export function overlook({ wide, tall }, room, h, fov, tilt = 0, least = 0.2) {
  const lens = h / 2 / Math.tan((fov / 2) * RAD),
    [x, y] = [wide / 2 / MOON_R, tall / 2 / MOON_R],
    /** What there is to see of the words from there, `south` of their middle by such an angle: how far out they reach in the picture, and to the top and the foot. */
    seen = (high, south) => {
      const pitch = pitchOver(tilt, high),
        [c, s] = [Math.cos(south), Math.sin(south)],
        [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
      let [side, top, foot] = [0, -Infinity, Infinity];
      for (const [px, py] of [[x, y], [x, -y], [x, 0], [0, y], [0, -y]]) {
        // Their place, counted along the ground to the north and away from the Moon, and then the same for the way there from the camera.
        const out = Math.sqrt(Math.max(0, 1 - px * px - py * py)),
          up = out * c - py * s, // away from the Moon where the camera is
          north = py * c + out * s,
          down = 1 + high - up,
          far = down * cp + north * sp,
          above = (north * cp - down * sp) / far;
        if (far <= 0 || up * (1 + high) < 1) return null; // behind the camera, or below its horizon
        side = Math.max(side, (px / far) * lens);
        top = Math.max(top, above * lens);
        foot = Math.min(foot, above * lens);
      }
      return { side, top, foot };
    },
    /** How far south to stand to have them halfway up the free part. */
    southOf = high => {
      let [a, b] = [-0.5, 1.2];
      for (let i = 0; i < 30; i++) {
        const middle = (a + b) / 2,
          s = seen(high, middle);
        if (s ? s.top + s.foot < 0 : middle < 0.2) a = middle;
        else b = middle;
      }
      return (a + b) / 2;
    },
    fits = high => {
      const s = seen(high, southOf(high));
      return !!s && s.side <= room.wide / 2 && s.top - s.foot <= room.high;
    };
  let [a, b] = [Math.log(least), Math.log(12)];
  if (fits(least)) b = a;
  for (let i = 0; i < 24 && b > a; i++) {
    const middle = (a + b) / 2;
    if (fits(Math.exp(middle))) b = middle;
    else a = middle;
  }
  const high = Math.exp(b),
    pitch = pitchOver(tilt, high);
  return { high, onto: Math.asin(Math.min(1, (1 + high) * Math.sin(pitch))) - pitch - southOf(high) };
}
