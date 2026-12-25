// What if another star stood in the Sun's place? How large it would look, how light and how warm it would make the day, how long a year would
// last, and what color the sky would be. The path of the Earth and the time of day stay as they are.
//
// The color of the sky is worked out and not painted. Air treats every wavelength for itself: it throws about blue light far more than red,
// and ozone takes away some of the yellow and orange. So the light of a star is followed through the air at 81 wavelengths, and what
// arrives is turned into a color the way eyes do it.
import { AU, SUN_R, earth, lookToward } from './astro.js';
import { DEG, RAD, add, clamp, cross, dot, fromSky, len, lerp, mix, mul, smooth, unit } from './math.js';

const DAY = 864e5;

/**
 * Who can stand in for the Sun, from the narrowest to the widest. How wide it is, how hot its surface, how much light and warmth it gives in all
 * (`power`), how much of that eyes can see (`light`) and what it weighs: in kelvins, or as many times as the Sun. `flat` is how much a fast spin
 * flattens it, and `kind` its class. Where these are from: about/suns.js. `light` follows from how bright each looks from here, and how far away it is.
 */
export const SUNS = {
  hole: { wide: 0, power: 0, light: 0, weight: 1 },
  dwarf: { wide: 0.0081, kelvin: 25369, power: 0.0245, light: 0.0025, weight: 1.018, kind: 'D' },
  trappist: { wide: 0.1192, kelvin: 2566, power: 0.000553, light: 4e-6, weight: 0.0898, kind: 'M', veiled: [0.25, 2.14, 1.04, 0.8, 1.47, 1.44, 1.35, 0.64, 0.53, 1, 0.58, 1.05, 0.48, 1.08, 2.49, 3.97, 2.8] },
  proxima: { wide: 0.154, kelvin: 2992, power: 0.00151, light: 5.1e-5, weight: 0.12, kind: 'M', veiled: [0.67, 0.84, 0.56, 1.38, 1.37, 1.49, 1.78, 1.2, 1.19, 1, 1.05, 2.03, 1.39, 2.33, 3.79, 5.43, 3.85] },
  eridani: { wide: 0.74, kelvin: 5085, power: 0.32, light: 0.29, weight: 0.82, kind: 'K' },
  sun: { wide: 1, kelvin: 5772, power: 1, light: 1, weight: 1, kind: 'G' },
  alpha: { wide: 1.22, kelvin: 5748, power: 1.51, light: 1.5, weight: 1.079, kind: 'G' },
  sirius: { wide: 1.71, kelvin: 9845, power: 24.7, light: 23, weight: 2.063, kind: 'A' },
  altair: { wide: 2.01, kelvin: 7700, power: 10.6, light: 11, weight: 1.86, kind: 'A', flat: 0.22 },
  pollux: { wide: 9, kelvin: 4810, power: 32.7, light: 32, weight: 1.91, kind: 'K', giant: 0.25 },
  arcturus: { wide: 25.4, kelvin: 4286, power: 197, light: 114, weight: 1.08, kind: 'K', giant: 0.4 },
  aldebaran: { wide: 45, kelvin: 3900, power: 422, light: 160, weight: 1.16, kind: 'K', giant: 0.55 },
  rigel: { wide: 74, kelvin: 12100, power: 106000, light: 60000, weight: 21, kind: 'B' },
  old: { wide: 149, kelvin: 3200, power: 2090, light: 118, weight: 0.546, kind: 'M', giant: 0.8 },
  betelgeuse: { wide: 764, kelvin: 3600, power: 87100, light: 26000, weight: 17.8, kind: 'M', giant: 1 },
};
export const KEYS = Object.keys(SUNS);
/** The second sun that comes with Alpha Centauri. */
export const COMPANION = { wide: 0.86, kelvin: 5154, light: 0.445 };

// --- How large, how light, how warm ----------------------------------------------------------------------------------------------------

/** Whether the Earth would be inside it. */
export const swallows = key => SUNS[key].wide * SUN_R > AU;
/** How far away it stands, in times the distance of the Sun: in the Sun's place, or where it gives as much warmth as the Sun does here. */
export const farOf = (key, warm) => ((warm || swallows(key)) && SUNS[key].power ? Math.sqrt(SUNS[key].power) : 1);
/** From its middle to its edge as it looks from there, in radians. */
export const halfOf = (key, warm) => Math.asin(Math.min(1, (SUNS[key].wide * SUN_R) / (farOf(key, warm) * AU)));
/** Full daylight in lux, with the Sun high up. */
export const DAYLIGHT = 1e5;
/** How much light there is by day, next to today's. */
export const lightOf = (key, warm) => SUNS[key].light / farOf(key, warm) ** 2;
/** What the average temperature would come to, in °C. The Earth sends out as much warmth as it takes in, and that grows with the fourth power of how warm it is. It is 15 °C now. */
export const warmthOf = (key, warm) => 288 * (SUNS[key].power / farOf(key, warm) ** 2) ** 0.25 - 273;
/** How long the Earth would take to go around it once at that distance, in days: Kepler's third law. */
export const yearOf = (key, warm) => 365.25 * Math.sqrt(farOf(key, warm) ** 3 / SUNS[key].weight);
/**
 * How light a day seems, from 0 to 1. Eyes get used to very little light and go by how many times darker something is, so each tenth of the light
 * takes away as much again. The light of the stars is ten million times weaker than that of a day.
 */
export const seemsOf = light => clamp(1 + Math.log10(Math.max(light, 1e-9)) / 7);
/** The same at first glance. Then dim light is darker still, and too much of it dazzles: that is so many times as long as a picture should be exposed. */
export const dazzles = light => (light < 1 ? seemsOf(light) ** 2.2 : 1 + 0.9 * Math.log10(light));
/** How far the day outshines the stars, from 0 to 1. In the light of a full Moon, a quarter of a lux, many of them stay. At 5 lux, like half an hour after sunset, only the brightest do. */
export const outshines = light => smooth(-2, 1.4, Math.log10(Math.max(light * DAYLIGHT, 1e-9)));

/** What a night becomes when something up there gives so many lux: { bright, out }, both from 0, as under our own full Moon, to 1. */
export const nightOf = lux => ({ bright: clamp((seemsOf(lux / DAYLIGHT) - 0.21) / 0.79), out: clamp((outshines(lux / DAYLIGHT) - 0.38) / 0.62) });

/** What so much light is like, from the darkest to the brightest: [from so many lux, words]. */
const LIKE = [
  [0, 'No light at all'],
  [0.1, 'Like a night with a full Moon'],
  [2, 'Like a street at night, under its lamps'],
  [20, 'Like a hallway at home'],
  [100, 'Like a living room in the evening'],
  [400, 'Like an office'],
  [1500, 'Like an overcast day'],
  [15000, 'Like a day with thin clouds'],
  [60000, 'Like a clear day'],
  [250000, 'More than any eye should look at'],
  [5e6, 'Blinding, even with your eyes closed'],
];
export const likeOf = light => LIKE.findLast(([from]) => light * DAYLIGHT >= from)[1];

// --- The color of the light ------------------------------------------------------------------------------------------------------------------
const WAVES = Array.from({ length: 81 }, (_, i) => 380 + i * 5); // in nanometers
const bump = (x, middle, below, above) => Math.exp(-0.5 * ((x - middle) / (x < middle ? below : above)) ** 2);
/** What the three kinds of cones in an eye make of each wavelength, as X, Y and Z. From Wyman, Sloan and Shirley (2013). */
const EYE = WAVES.map(nm => [
  1.056 * bump(nm, 599.8, 37.9, 31) + 0.362 * bump(nm, 442, 16, 26.7) - 0.065 * bump(nm, 501.1, 20.4, 26.2),
  0.821 * bump(nm, 568.8, 46.9, 40.5) + 0.286 * bump(nm, 530.9, 16.3, 31.1),
  1.217 * bump(nm, 437, 11.8, 36) + 0.681 * bump(nm, 459, 26, 13.8),
]);
/** From there to the red, green and blue of a screen, as light. */
const SCREEN = [
  [3.2404542, -1.5371385, -0.4985314],
  [-0.969266, 1.8760108, 0.041556],
  [0.0556434, -0.2040259, 1.0572252],
];
/** The color of some light on a screen, from its strength at each wavelength, and how bright it seems. */
export const colorOf = light => {
  const seen = [0, 1, 2].map(c => light.reduce((sum, l, i) => sum + l * EYE[i][c], 0));
  return { rgb: SCREEN.map(row => dot(row, seen)), bright: seen[1] };
};
/** The light of something this hot, at each wavelength (Planck's law). */
export const glow = kelvin => WAVES.map(nm => (560 / nm) ** 5 / (Math.exp(1.4387769e7 / nm / kelvin) - 1));
const between = (list, from, step) => x => {
  const at = clamp((x - from) / step, 0, list.length - 1.001),
    i = Math.floor(at);
  return lerp(list[i], list[i + 1], at - i);
};
/** The light of a star. Red dwarfs are cool enough for molecules, which take out whole bands. `veiled` is how much is left of it every 25 nm, worked out from the spectra of the MUSCLES survey and the Virtual Planetary Laboratory. */
function lightAt({ kelvin, veiled }) {
  const left = veiled ? between(veiled, 380, 25) : () => 1;
  return glow(kelvin).map((l, i) => l * left(WAVES[i]));
}

/** How much of the light clear air throws out of its way, straight up, and how much of it the ozone keeps (300 Dobson units, every 25 nm from 375 nm on). */
const AIR = WAVES.map(nm => 0.0975 * (nm / 550) ** -4.08);
const OZONE = WAVES.map(between([0, 0, 0.02, 0.15, 0.32, 1.15, 2.2, 3.35, 4.75, 5.1, 3.9, 2.5, 1.45, 0.87, 0.5, 0.35, 0.25, 0.2].map(v => v * 0.00807), 375, 25));
/**
 * The ways light takes before it reaches an eye: how much air it crosses and how much ozone, in times of what there is straight above, and what
 * share is thrown about by dust and haze, which hardly mind the color. `today` is how that looks in the light of the Sun, as Afar has always drawn it.
 * The numbers are chosen so that they lead to these colors.
 */
const WAYS = [
  { today: [0.1, 0.28, 0.66], air: 2, ozone: 12, dust: 0.1 }, // the sky overhead
  { today: [0.62, 0.78, 0.92], air: 5, ozone: 18, dust: 0.7 }, // and above the horizon
  { today: [1, 0.69, 0.36], air: 5, ozone: 0, dust: 1 }, // the horizon in the hour before sunset
  { today: [1, 0.85, 0.6], air: 4, ozone: 0, dust: 0.85 }, // around the Sun
  { today: [1, 0.6, 0.24], air: 8, ozone: 0, dust: 0.85 }, // and around it when it is low
  { today: [0.018, 0.04, 0.11], air: 0.5, ozone: 12, dust: 0.35 }, // dusk overhead, away from the Sun
  { today: [0.06, 0.13, 0.3], air: 1, ozone: 2, dust: 0 }, // and toward it
  { today: [0.42, 0.3, 0.34], air: 5, ozone: 9, dust: 0.85 }, // lower down
  { today: [1, 0.42, 0.12], air: 17, ozone: 35, dust: 1 }, // where the Sun went down
];
const through = (light, { air, ozone, dust }) => light.map((l, i) => l * Math.exp(-AIR[i] * air - OZONE[i] * ozone) * ((1 - dust) * (WAVES[i] / 550) ** -4.08 + dust * (WAVES[i] / 550) ** -0.8));
/** The color of some light on a screen, with the strongest of the three at 1: as it is, or as deep as Afar has always drawn the sky. */
const plain = rgb => rgb.map(v => Math.max(v / Math.max(...rgb), 0) ** (1 / 2.2));
const deep = rgb => rgb.map(v => Math.max(1 - (1 - v / Math.max(...rgb)) * 1.12, 0.02));
const brightnessOf = rgb => dot(rgb, [0.2126, 0.7152, 0.0722]),
  /** The same for a color as the screen has it, and the color made so many times as bright. */
  shownAs = rgb => brightnessOf(rgb.map(v => v ** 2.2)),
  brighter = (rgb, by) => mul(rgb, by ** (1 / 2.2));
const DIRECT = { air: 1.5, ozone: 1, dust: 1 }; // what falls on something white

const worked = new Map();
/** Everything about the light of a star that doesn't change: its color, and that of each part of the sky. */
function lightFrom(star) {
  if (worked.has(star.kelvin)) return worked.get(star.kelvin);
  const light = lightAt(star),
    direct = colorOf(through(light, DIRECT)),
    all = { direct, own: colorOf(light).rgb, ways: WAYS.map(way => colorOf(through(light, way))) };
  worked.set(star.kelvin, all);
  return all;
}
const SUN = lightFrom(SUNS.sun);
/** How much of the color of the light eyes take off once they are used to it. In lamplight, white paper still looks a little yellow. */
const USED = 0.8;
/**
 * The colors of the sky in the light of a star, one for each of the ways above, and its own. They are as light as in the light of the Sun, except
 * for what the air throws about more or less of. `used` is how far the eyes have got used to that star, from 0 to 1: they take off most of the color
 * that everything has in common. Afar draws our own sky deeper than it is. The stranger the light, the less of that is done, so that strange
 * colors are shown as they are.
 */
export function skyOf(star, used = 1) {
  const from = lightFrom(star),
    tint = from.direct.rgb.map((v, c) => Math.log(v / SUN.direct.rgb[c])), // of something white, next to what it has here
    seen = rgb => rgb.map((v, c) => v / Math.exp(tint[c] * USED * used)),
    strange = (Math.max(...tint) - Math.min(...tint)) * (1 - USED * used),
    hues = WAYS.map(({ today }, i) => {
      const [there, here] = [from.ways[i], SUN.ways[i]],
        share = there.bright / from.direct.bright / (here.bright / SUN.direct.bright), // red light passes, so less of it is left in the sky
        usual = deep(here.rgb),
        asEver = deep(seen(there.rgb)).map((v, c) => (v * today[c]) / usual[c]),
        asItIs = plain(seen(there.rgb)),
        light = shownAs(mul(plain(here.rgb), Math.max(...today)));
      return mix(brighter(asItIs, (light * share) / shownAs(asItIs)), mul(asEver, (brightnessOf(today) * share) / brightnessOf(asEver)), Math.exp(-1.6 * strange));
    });
  return { hues, hue: plain(seen(from.own)) };
}
/** What white paper looks like in the light of a star, next to how it looks in that of the Sun, to eyes that are used to that light. The strongest color is 1. */
export const paperIn = (star, used = 1) => plain(lightFrom(star).direct.rgb.map((v, c) => (Math.max(v, 0) / SUN.direct.rgb[c]) ** (1 - USED * used)));
/** The colors in the light of the Sun: exactly those that Afar has always had. */
export const TODAY = WAYS.map(way => way.today);

// --- Where it stands ---------------------------------------------------------------------------------------------------------------------------
/** The way to the Sun, and so to whatever stands in its place. */
export const wayTo = ms => unit(mul(earth(ms), -1));
/** Where that is in the sky over a place: how far around from the north and how high, in degrees. */
export const standsAt = (place, ms) => lookToward(place, wayTo(ms), ms);
/**
 * How high the middle of what is up of it stands, in radians. `high` is that of its own middle, and `half` how far it is from there to its edge.
 * Once it is down, this goes on below the horizon as the rest of its light does.
 */
export function lampHeight(high, half) {
  if (high >= half) return high;
  if (high <= -half * 0.9999) return Math.min(high + half, 0);
  const h = high / half; // the horizon cuts it here, from -1 to 1
  return high + (half * (2 / 3) * (1 - h * h) ** 1.5) / (Math.acos(-h) + h * Math.sqrt(1 - h * h));
}
/** The same as a direction: straight above the middle of it, or below. */
export function lampAt(way, up, half) {
  const high = Math.asin(clamp(dot(way, up), -1, 1)),
    to = lampHeight(high, half),
    side = cross(cross(up, way), up);
  return len(side) < 1e-6 ? way : unit(add(mul(unit(side), Math.cos(to)), mul(up, Math.sin(to))));
}

/** How the two suns of Alpha Centauri go around each other: from Akeson and others (2021). Angles in degrees, `apart` in seconds of arc. */
const PAIR = { days: 79.762 * 365.25, near: Date.UTC(1955, 0, 1) + 0.564 * 365.25 * DAY, long: 0.51947, apart: 17.493, parallax: 0.75081, tilt: 79.243, turn: 231.519, node: 205.073, ra: 219.9, dec: -60.833 };
/**
 * Where the second sun stands from the first: { away, north, east } as seen from here, in seconds of arc or as deep, and the way to it as { to, far }, far in
 * times the distance of the Sun. It is where it really is at the moment.
 */
export function companionAt(ms) {
  const { days, near, long, apart, parallax, tilt, turn, node, ra, dec } = PAIR,
    m = (((ms - near) / DAY / days) % 1) * 2 * Math.PI;
  let e = m;
  for (let i = 0; i < 30; i++) e -= (e - long * Math.sin(e) - m) / (1 - long * Math.cos(e));
  const u = 2 * Math.atan2(Math.sqrt(1 + long) * Math.sin(e / 2), Math.sqrt(1 - long) * Math.cos(e / 2)) + turn * RAD,
    r = apart * (1 - long * Math.cos(e)),
    [cn, sn, ci, si] = [Math.cos(node * RAD), Math.sin(node * RAD), Math.cos(tilt * RAD), Math.sin(tilt * RAD)],
    north = r * (Math.cos(u) * cn - Math.sin(u) * sn * ci),
    east = r * (Math.cos(u) * sn + Math.sin(u) * cn * ci),
    away = r * Math.sin(u) * si,
    line = fromSky(ra, dec),
    toEast = unit(cross([0, 0, 1], line)),
    toNorth = cross(line, toEast);
  return { north, east, away, far: r / parallax, to: unit(add(add(mul(toNorth, north), mul(toEast, east)), mul(line, away))) };
}

// --- When there is something to see ----------------------------------------------------------------------------------------------------------------
const MIN = 6e4;
/** Step through time until something is so, then halve the gap until the moment is known to half a minute. Null if it doesn't happen. */
function first(is, from, reach, step = 10 * MIN) {
  let a = from;
  if (is(a)) return a;
  for (let b = a + step; b <= from + reach; a = b, b += step) {
    if (!is(b)) continue;
    while (b - a > MIN / 2) {
      const middle = (a + b) / 2;
      if (is(middle)) b = middle;
      else a = middle;
    }
    return b;
  }
  return null;
}
const heightAt = (place, ms) => standsAt(place, ms).el;

/** When it next comes over the horizon there: { edge, all }, the first of it, and when all of it is up, or as much as there will be. Null close to the poles. */
export function riseOf(key, warm, place, from) {
  const half = halfOf(key, warm) * DEG,
    down = first(t => heightAt(place, t) < -half - 0.3, from, 1.2 * DAY),
    edge = down && first(t => heightAt(place, t) > -half, down, 1.2 * DAY),
    all = edge && (first(t => heightAt(place, t) > half, edge, 0.5 * DAY) ?? noonOf(place, edge));
  return edge ? { edge, all } : null;
}
/** When it stands highest within the day that starts at `from`. */
export function noonOf(place, from) {
  let best = from;
  for (let t = from; t < from + DAY; t += 10 * MIN) if (heightAt(place, t) > heightAt(place, best)) best = t;
  return best;
}
/** The next moment that it stands so high there, or as high as it gets: right away if it is up. */
export function seenFrom(place, from, high = 16) {
  if (heightAt(place, from) > high * 0.6) return from;
  return first(t => heightAt(place, t) > high, from, 1.1 * DAY) ?? noonOf(place, from);
}
/** From when to when any of it is up, between two moments: [{ from, to }]. */
export function upBetween(key, warm, place, from, to) {
  const half = halfOf(key, warm) * DEG,
    out = [];
  for (let t = from; t < to; t += 10 * MIN) {
    if (heightAt(place, t) < -half) continue;
    if (out.at(-1)?.to === t) out.at(-1).to = t + 10 * MIN;
    else out.push({ from: t, to: t + 10 * MIN });
  }
  return out;
}
