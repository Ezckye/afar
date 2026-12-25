// Never stop speeding up: how far somebody gets who leaves the Earth and goes faster all the time, by just as much as it takes to feel one's usual weight, and what
// the sky ahead looks like then.
//
// Such a ship can't overtake light, so it only gets closer and closer to its speed. What does grow without end is the push (physicists say rapidity): it is the
// speed for slow ships, and for fast ones the number of times they have been sped up. Everything follows from it. Clocks on board are cosh(push) times as slow, the ways ahead as
// many times as short, and light from straight ahead swings e ** push times as fast. That is about 2.8 times more with every year on board.
//
// From about 15 years on, one has to count in that the universe grows on the way. Then everything is added up in small steps (Heyl 2005, https://arxiv.org/abs/astro-ph/0509268).
import { AU, EARTH_R } from './astro.js';
import { LY } from './stars.js';
import { RAD, apply, clamp, dot, lerp, smooth } from './math.js';

const C = 299792458, // the speed of light, in m/s
  YEAR = 31557600, // in seconds
  G = 9.80665; // what we weigh, in m/s²
/** How much push a year on board adds. */
export const PUSH = (G * YEAR) / C;
/** What is sent after the ship from the Earth later than this never catches up with it, in years: it would have to be faster than light. */
export const LAST_CALL = 1 / PUSH;

// --- The flight ----------------------------------------------------------------------------------------------------------------------------------
/** The universe as the Planck satellite measured it in 2018: how fast it grows today, in km/s for every million parsecs, and which share of it is matter and which is light. The rest is dark energy. */
const OURS = { hubble: 67.66, matter: 0.3111, light: 9.1e-5 };
/** How much farther apart everything is after a year, as a share, if it stays at that. */
export const yearly = ({ hubble }) => (hubble / 3.0856775814913673e19) * YEAR;

const STEP = 1 / 64, // years on board
  LONGEST = 110;
/**
 * The whole flight in such a universe, step by step: the push, how far one is on today's map (light-years), the logarithm of how much the universe has grown, years at home, and how far
 * light that left home at the start has come on that map.
 */
export function travel(universe) {
  const { matter, light } = universe,
    today = yearly(universe),
    change = ([push, , grown]) => {
      const a = Math.exp(grown),
        h = today * Math.sqrt(light / a ** 4 + matter / a ** 3 + 1 - light - matter),
        quick = Math.cosh(push);
      return [PUSH - h * Math.sinh(push), Math.sinh(push) / a, h * quick, quick, quick / a];
    },
    on = (a, b, by) => a.map((x, i) => x + b[i] * by),
    steps = [[0, 0, 0, 0, 0]];
  let v = steps[0];
  for (let n = 0; n < LONGEST / STEP; n++) {
    const a = change(v),
      b = change(on(v, a, STEP / 2)),
      c = change(on(v, b, STEP / 2)),
      d = change(on(v, c, STEP));
    v = v.map((x, i) => x + ((a[i] + 2 * b[i] + 2 * c[i] + d[i]) * STEP) / 6);
    steps.push(v);
  }
  return steps;
}
let ours = null;
const flight = () => (ours ??= travel(OURS));
const EARLY = 10; // until then the growth of the universe doesn't show, and there are exact formulas
/**
 * After so many years on board: how much push there is, how far one is on a map of today in light-years, how many years have gone by at home, how many times as large the universe
 * is then, and how many times as fast light from straight ahead swings.
 */
export function aboard(years) {
  const early = PUSH * years;
  if (years <= EARLY) {
    const gone = Math.sinh(early) / PUSH;
    return { years, push: early, far: (2 * Math.sinh(early / 2) ** 2) / PUSH, gone, grown: 1 + yearly(OURS) * gone, squeeze: Math.exp(early) };
  }
  const list = flight(),
    at = clamp(years / STEP, 0, list.length - 1.001),
    i = Math.floor(at),
    [a, b] = [list[i], list[i + 1]],
    t = at - i,
    by = k => Math.exp(lerp(Math.log(a[k]), Math.log(b[k]), t)),
    push = lerp(a[0], b[0], t);
  return { years, push, far: by(1), gone: by(3), grown: Math.exp(lerp(a[2], b[2], t)), squeeze: Math.exp(push) };
}
/** Nobody can get farther than this on a map of today, in light-years, however long they fly: beyond it, the universe grows faster than light can cross it. */
export const reach = () => flight().at(-1)[1];
/** After how many years on board one gets that far. Infinity for places that nobody gets to. */
export function whenFar(ly) {
  const years = (2 * Math.asinh(Math.sqrt((Math.max(ly, 0) * PUSH) / 2))) / PUSH;
  if (years <= EARLY) return years;
  const list = flight();
  if (ly >= list.at(-1)[1] * (1 - 1e-9)) return Infinity;
  let [low, high] = [0, list.length - 1];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (list[mid][1] <= ly) low = mid;
    else high = mid;
  }
  return (low + Math.log(ly / list[low][1]) / Math.log(list[high][1] / list[low][1])) * STEP;
}
/** After how many years on board no message gets home any more: by the time it is half way, there is more and more way left. */
export function lastWord() {
  const list = flight(),
    all = list.at(-1)[4]; // how far light gets that leaves home today
  return list.findIndex(v => v[4] + v[1] >= all) * STEP;
}
/** What a very good telescope on board shows of home: the Earth as it was so many years after the start. It slows down, and never gets past LAST_CALL. */
export const homeSeen = years => (1 - Math.exp(-PUSH * years)) / PUSH;
/** How much is missing to the speed of light, as a share of it. */
export const missing = push => 2 / (Math.exp(2 * push) + 1);
/** There and back in so many years on board: speeding up for the first quarter, then slowing down, and the same again on the way home. How far that is in light-years, and how many years go by at home. */
export function andBack(years) {
  const quarter = (PUSH * years) / 4;
  return { far: (4 * Math.sinh(quarter / 2) ** 2) / PUSH, gone: (4 * Math.sinh(quarter)) / PUSH };
}

// --- Where things are in the window --------------------------------------------------------------------------------------------------------------------------------
/** Something that is `angle` radians away from straight ahead for the people at home: how far away from it the crew sees it. The faster, the more the sky crowds together ahead. */
export const crowded = (angle, push) => 2 * Math.atan(Math.exp(-push) * Math.tan(angle / 2));
/** And back: what the crew sees `angle` radians away from straight ahead, on a map of the sky from home. */
export const spread = (angle, push) => 2 * Math.atan(Math.exp(push) * Math.tan(angle / 2));
/** How many times as fast light swings that comes from `angle` radians away from straight ahead, on a map from home. */
export const squeezeAt = (angle, push) => Math.exp(push) * Math.cos(angle / 2) ** 2 + Math.exp(-push) * Math.sin(angle / 2) ** 2;
/** And back: how far from straight ahead, on a map from home, light is squeezed so many times. NaN if it is so nowhere. */
export const angleOf = (squeeze, push) => 2 * Math.acos(Math.sqrt((squeeze - Math.exp(-push)) / (Math.exp(push) - Math.exp(-push))));
/** Eyes see best at this wavelength, in micrometers. What they see straight ahead had a longer one when it set out. */
export const BEST = 0.555;
/** The wavelength at which the crew sees what is straight ahead, in micrometers. */
export const seesAt = push => BEST * Math.exp(push);

const WIDE = 100, // degrees from top to bottom at the start
  ROOM = 1.7, // how much of the sky stays in the picture: the tangent of half the angle from the middle to the top
  RED = 300; // squeezed so many times, the light of the Big Bang begins to glow red
/**
 * How high the picture is after that much push, in degrees. The sky ahead shrinks to a dot, so the window comes closer and closer, and always shows about the same piece of it. Once the Big Bang glows,
 * it opens again, to keep all of its disc in the picture.
 */
export function fieldOf(push) {
  const four = (...parts) => parts.reduce((sum, x) => sum + x ** 4, 0) ** 0.25,
    all = Math.exp(push) * Math.tan((WIDE / 4) * (Math.PI / 180)),
    room = 1 / four(1 / all, 1 / ROOM),
    glow = 1.25 * Math.sqrt(Math.exp(push) / RED);
  return (4 * Math.atan(four(room, glow * smooth(0.6, 1.4, glow)) * Math.exp(-push)) * 180) / Math.PI;
}

// --- What eyes make of it ------------------------------------------------------------------------------------------------------------------------
/** How much each wavelength (in nanometers) adds to the three numbers that every color is made of, as measured in 1931 (the curves of Wyman, Sloan and Shirley, 2013). */
const bell = (x, middle, left, right) => Math.exp(-0.5 * ((x - middle) * (x < middle ? left : right)) ** 2);
const EYE = Array.from({ length: 81 }, (_, i) => {
  const nm = 380 + i * 5;
  return [
    nm,
    0.362 * bell(nm, 442, 0.0624, 0.0374) + 1.056 * bell(nm, 599.8, 0.0264, 0.0323) - 0.065 * bell(nm, 501.1, 0.049, 0.0382),
    0.821 * bell(nm, 568.8, 0.0213, 0.0247) + 0.286 * bell(nm, 530.9, 0.0613, 0.0322),
    1.217 * bell(nm, 437, 0.0845, 0.0278) + 0.681 * bell(nm, 459, 0.0385, 0.0725),
  ];
});
const PLANCK = 6.62607015e-34,
  WARM = 1.380649e-23;
/** The glow of something that is `kelvin` warm at a wavelength in micrometers, in W/m² per hertz and steradian. */
export const glowing = (micro, kelvin) => {
  const hz = C / (micro * 1e-6),
    x = (PLANCK * hz) / (WARM * kelvin);
  return x > 600 ? 0 : (2 * PLANCK * hz ** 3) / C ** 2 / Math.expm1(x);
};
/**
 * How bright and in which color eyes see a patch of sky whose light swings `squeeze` times as fast as it did at home: red, green and blue, which together (LIGHT_OF) make candelas per square meter.
 * `light` says how strong it is at home at a wavelength in micrometers, in W/m² per hertz and steradian.
 */
export function seen(light, squeeze) {
  let [x, y, z] = [0, 0, 0];
  for (const [nm, a, b, c] of EYE) {
    const power = ((light(nm * 1e-3 * squeeze) * squeeze ** 3 * C) / (nm * 1e-9) ** 2) * 5e-9 * 683;
    x += power * a;
    y += power * b;
    z += power * c;
  }
  return [3.2404542 * x - 1.5371385 * y - 0.4985314 * z, -0.969266 * x + 1.8760108 * y + 0.041556 * z, 0.0556434 * x - 0.2040259 * y + 1.0572252 * z];
}
const lightOf = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** A screen can't show the purest colors. This brings them closer to white until it can, and keeps their brightness. */
function shown(rgb) {
  const y = lightOf(rgb),
    least = Math.min(...rgb),
    by = least < 0 ? y / (y - least) : 1;
  return rgb.map(v => y + (v - y) * by);
}

/** One number between two in a list that goes up in equal steps. */
const between = (list, at) => {
  const i = clamp(Math.floor(at), 0, list.length - 2);
  return lerp(list[i], list[i + 1], clamp(at - i));
};
const MJY = 1e-20; // a million janskys, in W/m² per hertz
/** The light of the dust between the stars, where it reddens what is behind it by one magnitude. `dust` is dust.json. */
export function dustLight({ micro: [from, to], light }) {
  const steps = (light.length - 1) / Math.log(to / from);
  return micro => (micro < from || micro > to ? 0 : MJY * 10 ** (between(light, Math.log(micro / from) * steps) / 1000));
}
/** The light of all galaxies together, in nW/m² per steradian at some wavelengths (Driver et al. 2016, https://arxiv.org/abs/1605.01523). Beyond those it falls off like that of warm dust. */
const GALAXIES = [[0.153, 1.45], [0.225, 3.15], [0.356, 4.03], [0.47, 5.36], [0.618, 7.47], [0.749, 9.55], [0.895, 10.15], [1.021, 10.44], [1.252, 10.38], [1.643, 10.12], [2.15, 8.72], [3.544, 5.17], [4.487, 3.6], [7.841, 2.45], [23.675, 3.01], [70.89, 6.9], [101, 10.22], [161, 13.14], [249, 10], [357, 5.83], [504, 2.46], [850, 0.45], [2000, 0.014], [1e4, 3e-6]]; // prettier-ignore
export function galaxyLight(micro) {
  if (micro < GALAXIES[0][0] || micro > 1e4) return 0;
  const i = Math.max(1, GALAXIES.findIndex(([at]) => at >= micro)),
    [[a, low], [b, high]] = [GALAXIES[i - 1], GALAXIES[i]],
    power = Math.exp(lerp(Math.log(low), Math.log(high), Math.log(micro / a) / Math.log(b / a))) * 1e-9;
  return power / (C / (micro * 1e-6));
}
/** The afterglow of the Big Bang is that warm today. */
export const AFTERGLOW = 2.7255;
const bangLight = micro => glowing(micro, AFTERGLOW);
/** The light of the countless stars of the Milky Way, where it is one MJy per steradian at 2.2 micrometers: mostly from cool old ones, and a little from hot young ones. */
const starLight = micro => MJY * ((0.92 * glowing(micro, 3700)) / glowing(2.2, 3700) + (0.08 * glowing(micro, 6500)) / glowing(2.2, 6500));

/** The rows of the table below. The last one is for the photo of the Milky Way: how many times as much red, green and blue there is of it. */
export const ROWS = ['dust', 'galaxies', 'bang', 'stars', 'photo'];
const FROM = -1.5, // the logarithm of the squeeze at the left end of the table, and at the right end
  TO = 15,
  WIDTH = 1024,
  NONE = -60; // the logarithm of no light at all
/**
 * What eyes see of each kind of light, by how much it is squeezed. Four numbers a place: the color, as red, green and blue that together are 1 bright, and the logarithm of the brightness.
 * It is worked out once, when the page opens.
 */
export function tableOf(dust) {
  const data = new Float32Array(WIDTH * ROWS.length * 4),
    plain = seen(micro => glowing(micro, 5500), 1),
    rows = [
      [dustLight(dust), 0.4, 11],
      [galaxyLight, FROM, 10.5],
      [bangLight, 4.2, TO],
      [starLight, FROM, TO],
      [micro => glowing(micro, 5500), FROM, 6],
    ];
  rows.forEach(([light, from, to], row) => {
    for (let i = 0; i < WIDTH; i++) {
      const at = FROM + ((TO - FROM) * i) / (WIDTH - 1),
        o = (row * WIDTH + i) * 4,
        rgb = at < from || at > to ? null : seen(light, Math.exp(at)),
        fair = rgb && (row === 4 ? rgb.map((v, k) => Math.max(v, 0) / plain[k]) : shown(rgb)),
        y = fair ? lightOf(fair) : 0;
      data.set(y > 0 ? [...fair.map(v => v / y), Math.max(NONE, Math.log(y))] : [1, 1, 1, NONE], o);
    }
  });
  return { width: WIDTH, height: ROWS.length, from: FROM, to: TO, data };
}
/** How bright one kind of light is in the table, in cd/m² (or for the photo, how many times as bright), when it is squeezed exp(`at`) times. */
export function brightIn(table, row, at) {
  const x = clamp(((at - table.from) / (table.to - table.from)) * (table.width - 1), 0, table.width - 1.001),
    i = Math.floor(x),
    o = (row * table.width + i) * 4 + 3;
  return Math.exp(lerp(table.data[o], table.data[o + 4], x - i));
}

/** And in which color: red, green and blue that together are 1 bright. */
export function colorIn(table, row, at) {
  const i = Math.round(clamp(((at - table.from) / (table.to - table.from)) * (table.width - 1), 0, table.width - 1)),
    o = (row * table.width + i) * 4;
  return [table.data[o], table.data[o + 1], table.data[o + 2]];
}

// --- What there is to see at home ------------------------------------------------------------------------------------------------------------------------------
/** Turns a direction in the sky into one measured from the middle of the Milky Way: toward it, along the turning of the disk, and north. */
const GALAXY = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
export const inGalaxy = dir => apply(GALAXY, dir);
const CELL = 10; // degrees, the squares of the coarse map in dust.json
/** The direction (as from inGalaxy) of a place on a map of the Milky Way, by its degrees. */
const galactic = (l, b) => [Math.cos(b * RAD) * Math.cos(l * RAD), Math.cos(b * RAD) * Math.sin(l * RAD), Math.sin(b * RAD)];
/** Goes through the squares of the coarse map: the middle of each in degrees, and which one it is. */
function squares(visit) {
  const n = 360 / CELL;
  for (let k = 0; k < (n * n) / 2; k++) visit(180 - ((k % n) + 0.5) * CELL, 90 - (Math.floor(k / n) + 0.5) * CELL, k);
}
/** How much the dust in a direction (from inGalaxy) reddens what is behind it, in magnitudes, as a mean over a square of ten degrees. */
export function dustIn(dust, [x, y, z]) {
  const across = (((0.5 - Math.atan2(y, x) / (2 * Math.PI)) % 1) + 1) % 1,
    down = 0.5 - Math.asin(clamp(z, -1, 1)) / Math.PI,
    n = 360 / CELL;
  return dust.cells[Math.min(n / 2 - 1, Math.floor(down * (n / 2))) * n + Math.min(n - 1, Math.floor(across * n))] / 1000;
}
const LAYER = 400, // light-years: so far above the middle of the disk, there is only a third of the dust left
  OUT = [8e3, 3e4]; // and from there to there on the way, all of it is left behind
/**
 * How much of the dust that we see from home is still ahead `far` light-years on, for somebody who flies toward `dir` (from inGalaxy): to the north of the disk, and to the south of it.
 * Whoever climbs out of the disk leaves the dust on that side behind, and sees all of the layer from above, instead of the lower half of it.
 */
export function dustLeft(far, dir) {
  const high = (far * dir[2]) / LAYER,
    left = Math.exp(-Math.abs(high)),
    still = 1 - smooth(...OUT, far);
  return (high > 0 ? [left, 2 - left] : [2 - left, left]).map(v => v * still);
}

/**
 * How bright the stars of the Milky Way would be at 2.2 micrometers if there were no dust before them, as the logarithm of MJy per steradian: a disk that thins out by a factor of e every 2,600 parsecs from
 * the middle and every 300 from its plane, with a bulge. It is a drawing, not a measurement: photos of the sky don't show what is behind the dust. The lines of the map lie closer together near the plane.
 * `cells` has the mean over each square of the coarse map of the dust, but not as a logarithm.
 */
export function discStars(width = 128, height = 64) {
  const data = new Float32Array(width * height),
    disc = { width, height, data, cells: [] },
    SUN = 8.2;
  for (let j = 0; j < height; j++) {
    const v = 1 - (2 * (j + 0.5)) / height,
      b = Math.sign(v) * v * v * 90 * RAD;
    for (let i = 0; i < width; i++) {
      const l = (0.5 - (i + 0.5) / width) * 2 * Math.PI;
      let sum = 0,
        s = 0;
      for (let step = 0.04; s < 24; step *= 1.09) {
        const at = s + step / 2,
          x = SUN - at * Math.cos(b) * Math.cos(l),
          y = at * Math.cos(b) * Math.sin(l),
          z = Math.abs(at * Math.sin(b)),
          r = Math.hypot(x, y);
        sum += step * (0.27 * Math.exp((SUN - r) / 2.6 - z / 0.3) + 8 * Math.exp(-Math.hypot(r / 0.9, z / 0.45)));
        s += step;
      }
      data[j * width + i] = Math.log(sum);
    }
  }
  const PARTS = 5;
  squares((l, b) => {
    let [sum, all] = [0, 0];
    for (let i = 0; i < PARTS * PARTS; i++) {
      const lat = b + ((Math.floor(i / PARTS) + 0.5) / PARTS - 0.5) * CELL;
      sum += starsIn(disc, galactic(l + (((i % PARTS) + 0.5) / PARTS - 0.5) * CELL, lat)) * Math.cos(lat * RAD);
      all += Math.cos(lat * RAD);
    }
    disc.cells.push(sum / all);
  });
  return disc;
}

/** How bright they are in a direction (from inGalaxy), in MJy per steradian. */
export function starsIn({ width, height, data }, [x, y, z]) {
  const across = (((0.5 - Math.atan2(y, x) / (2 * Math.PI)) % 1) + 1) % 1,
    b = Math.asin(clamp(z, -1, 1)) / (Math.PI / 2),
    down = 0.5 - 0.5 * Math.sign(b) * Math.sqrt(Math.abs(b));
  return Math.exp(data[Math.min(height - 1, Math.floor(down * height)) * width + Math.min(width - 1, Math.floor(across * width))]);
}

// --- How bright that is ------------------------------------------------------------------------------------------------------------------------
/** How thick the dust is that reddens stars by one magnitude, for the light that eyes see at home. Where it is squeezed `by` so many times, they see heat, which gets through dust more easily. */
export const THICK = 0.92 * 3.1;
/** And how much light gets out of a layer of such dust that has stars all through it. */
const through = (dust, by) => {
  const thick = THICK * by ** -1.6 * dust;
  return thick < 1e-3 ? 1 : (1 - Math.exp(-thick)) / thick;
};
/** How much light falls on the bow, in lux, by where it comes from: { stars, dust, galaxies, bang, all }. A full Moon gives 0.25, a lamp on a desk 500, and the Sun 100,000. */
export function lightAhead({ table, dust, disc }, { push, far }, dir) {
  const [north, south] = dustLeft(far, dir);
  let [stars, dusty, galaxies, bang] = [0, 0, 0, 0];
  // Stars and dust, square by square on the coarse maps. That is right to a fifth for each, and to a hundredth for all of the light.
  squares((l, b, k) => {
    const by = squeezeAt(Math.acos(clamp(dot(dir, galactic(l, b)), -1, 1)), push),
      size = (CELL * RAD * (Math.sin((b + CELL / 2) * RAD) - Math.sin((b - CELL / 2) * RAD))) / by ** 2,
      here = (dust.cells[k] / 1000) * (b > 0 ? north : south);
    stars += brightIn(table, 3, Math.log(by)) * disc.cells[k] * through(here, by) * size;
    dusty += brightIn(table, 0, Math.log(by)) * here * size;
  });
  // Everything else is the same all around, so rings around the way ahead will do.
  for (let i = 0; i < 400; i++) {
    const angle = ((i + 0.5) / 400) * Math.PI,
      by = squeezeAt(angle, push),
      size = (2 * Math.PI * Math.sin(angle) * Math.PI) / 400 / by ** 2;
    galaxies += brightIn(table, 1, Math.log(by)) * size;
    bang += brightIn(table, 2, Math.log(by)) * size;
  }
  return { stars, dust: dusty, galaxies, bang, all: stars + dusty + galaxies + bang };
}

// --- The page about it -----------------------------------------------------------------------------------------------------------------------------
/** The film ends after so many years on board. From then on, the picture hardly changes any more. */
export const END = 10;
/** Seen from outside, it goes on until all that anybody can ever reach is less than a hundredth away. */
export const LAST = 28;
export const lastOf = ({ out }) => (out ? LAST : END);
/** Where to go, by right ascension and declination: straight up from the visitor's city, to the middle of the Milky Way, right out of its disk, or to the Andromeda Galaxy. */
export const WAYS = { up: null, heart: [266.41684, -29.00781], out: [192.85948, 27.12825], andromeda: [10.68471, 41.26875] };
/** How far it is to where two of them lead, in light-years. */
export const GOALS = { heart: 27e3, andromeda: 2.5e6 };
/** Reads an address: "", "5.3", "heart/5.3", or for the view from outside "outside", "outside/2.02d" (days) or "outside/heart/15". Null if it is none. */
export function readBoost(text = '') {
  const page = { to: 'up', at: null, out: false };
  for (const part of text.split('/').filter(Boolean)) {
    if (part === 'outside') page.out = true;
    else if (Object.hasOwn(WAYS, part)) page.to = part;
    else if (/^\d{1,2}(\.\d+)?d?$/.test(part)) page.at = part.endsWith('d') ? parseFloat(part) / 365.25 : +part;
    else return null;
  }
  if (page.at !== null) page.at = Math.min(page.at, lastOf(page));
  return page;
}
export const boostWhat = ({ to = 'up', at = null, out = false }) => [out && 'outside', to !== 'up' && to, at !== null && (out && at < 0.2 ? `${+(at * 365.25).toFixed(2)}d` : String(+at.toFixed(2)))].filter(Boolean).join('/');

/** What there is to see ahead, and from which year on. `best` is a good moment to stop and look. */
export const STAGES = [
  { key: 'start', from: 0 },
  { key: 'crowd', from: 0.3, best: 0.9 },
  { key: 'heat', from: 1.2, best: 1.8 },
  { key: 'soot', from: 2.45, best: 3.1 },
  { key: 'dust', from: 4.1, best: 5.4 },
  { key: 'bang', from: 6.35, best: 7 },
  { key: 'sun', from: 7.42, best: 8.4 },
  { key: 'stroll', from: 9.6, best: END },
];
export const stageAt = years => STAGES.findLast(s => s.from <= years);
/** Circles around the way ahead. On each, all light set out with the same wavelength, in micrometers. At home one needs one of these to see it. */
export const SEERS = [
  { key: 'remote', micro: 0.94, name: 'Light of a remote control' },
  { key: 'webb', micro: 7.7, name: 'What Webb sees' },
  { key: 'spitzer', micro: 24, name: 'What Spitzer saw' },
  { key: 'herschel', micro: 100, name: 'What Herschel saw' },
  { key: 'alma', micro: 450, name: 'What ALMA sees' },
  { key: 'planck', micro: 2100, name: 'What Planck saw' },
];
/** The tangent of half the angle between straight ahead and such a circle, on a map from home. Null if there is none, because light is not squeezed that much anywhere. */
export const ringAt = (micro, push) => {
  const by = micro / BEST;
  return by < Math.exp(push) ? Math.sqrt((Math.exp(push) - by) / (by - Math.exp(-push))) : null;
};
/** How far one gets in a life: how many light-years away these things are on a map of today, or what happens at home by then. */
export const SIGHTS = [
  { key: 'moon', far: 384400 / LY },
  { key: 'sun', far: AU / LY },
  { key: 'neptune', far: (30 * AU) / LY },
  { key: 'star', far: 4.2465 },
  { key: 'night', far: 1200 },
  { key: 'heart', far: GOALS.heart },
  { key: 'wide', far: 1e5 },
  { key: 'andromeda', far: GOALS.andromeda },
  { key: 'virgo', far: 54e6 },
  { key: 'billion', far: 1e9 },
  { key: 'burnt', gone: 7.6e9 },
  { key: 'word' },
  { key: 'edge', years: LAST },
];
/** And after how many years on board that is. */
export function whenSight({ far, gone, years }) {
  if (years) return years;
  if (far) return whenFar(far);
  if (!gone) return lastWord();
  let [low, high] = [0, LONGEST - 1];
  while (high - low > 1e-3) {
    const mid = (low + high) / 2;
    if (aboard(mid).gone < gone) low = mid;
    else high = mid;
  }
  return high;
}

// --- The same flight from outside ----------------------------------------------------------------------------------------------------------------
const HOME = EARTH_R / LY;
/** How far one would be in a universe that doesn't grow, counted in powers of ten from the ground up. After the first year, every year adds as much to it as any other. */
const tens = years => Math.log10(1 + (2 * Math.sinh((PUSH * years) / 2) ** 2) / PUSH / HOME),
  ALL = tens(LAST);
/** Where a moment stands on the strip of the whole way, from 0 to 1. On it, all birthdays are equally far apart. */
export const shareAt = years => tens(years) / ALL;
/** And back. */
export const yearsAt = share => (2 / PUSH) * Math.asinh(Math.sqrt((Math.expm1(share * ALL * Math.LN10) * HOME * PUSH) / 2));
/** The film: which moment it shows `dt` seconds after another. In the first year, two seconds take it ten times as far. After that, every birthday gets the same time. */
export const filmOn = (years, dt) => (years < 1 ? yearsAt(shareAt(years) + dt / 2 / ALL) : years + dt / 1.6);
/** What it is about, and from which year on. `sight` is what one has come to by then. */
export const PASSED = [
  { key: 'home', from: 0 },
  ...['moon', 'sun', 'neptune'].map(key => ({ key, sight: key })),
  { key: 'half', from: Math.atanh(0.5) / PUSH },
  ...['star', 'night', 'wide', 'andromeda', 'virgo', 'billion', 'burnt'].map(key => ({ key, sight: key })),
  { key: 'word', from: 24.6 }, // a little later than it happens, so that one can read the one before
  { key: 'edge', from: 26.4 },
].map(s => ({ ...s, from: s.from ?? whenSight(SIGHTS.find(({ key }) => key === s.sight)) }));
export const passedAt = years => PASSED.findLast(s => s.from <= years + (years < 0.2 ? 0.005 / 365.25 : 0.005) + 1e-9); // as exact as an address, which rounds
/** Which of the galaxies that we can see anybody could still get to, as a share of them. `edge` is how far we see, in light-years. */
export const inReach = edge => (reach() / edge) ** 3;

/** How many times as large everything is in a picture that is `fov` degrees high, compared to one of WIDE, which is about what eyes take in. */
export const enlarged = fov => Math.tan((WIDE / 2) * RAD) / Math.tan((fov / 2) * RAD);
export { WIDE };
