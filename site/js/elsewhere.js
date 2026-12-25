// The Earth somewhere else: the whole Solar System moved to the middle of a star cluster, next to the center of the Milky Way, far outside of it, or to where
// there are no galaxies. This works out which stars would be there, how bright each looks from the way there, and how many of them an eye makes out.
// Lengths are in light-years, places are measured along the axes of astro.js, and brightness is that of astronomers: one less is two and a half times as
// bright. "Light" is counted in Suns.
import { RAD, TAU, add, clamp, cross, dot, fromSky, lerp, mul, smooth, unit } from './math.js';

/** A parsec, which astronomers measure in. */
export const PARSEC = 3.2615638;
/** How bright the Sun would look from ten parsecs away, which is how stars are compared, and how bright the full Moon looks. */
const SUN = 4.83,
  FULL_MOON = -12.7;
const TEN = 10 * PARSEC,
  /** How many square seconds of arc there are in the whole sky. */
  SKY = 5.3464e11;
/** How much light a star gives, next to the Sun, from how bright it would look from ten parsecs away, and how bright it looks from so many light-years. */
export const lightOf = bright => 10 ** (0.4 * (SUN - bright));
export const looksFrom = (bright, ly) => bright + 5 * Math.log10(Math.max(ly, 1e-7) / TEN);
/** Chance, but always the same: everybody finds the same stars there. */
export function chance(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** The value at x of a line through some points, whose x go up. */
function through(x, xs, ys) {
  let i = 0;
  while (i < xs.length - 2 && x > xs[i + 1]) i++;
  return lerp(ys[i], ys[i + 1], (x - xs[i]) / (xs[i + 1] - xs[i]));
}

// --- What an eye makes out ------------------------------------------------------------------------------------------------------------

/** The faintest star that an eye sees against a sky that is so bright, for each square second of arc. Bradley Schaefer, 1990. */
export const faintestIn = sky => 7.93 - 5 * Math.log10(10 ** (4.316 - sky / 5) + 1);
/** What the air adds to a night: its own faint glow, and starlight or moonlight that it scatters. A full Moon makes the sky about as bright as the second number. */
const AIRGLOW = 21.9,
  MOONLIT = 18;
/** The faintest star that can be seen, when so much light comes from the stars that are too faint, and the night is as light as with so many full Moons. */
export const limitOf = (rest, moons) => faintestIn(-2.5 * Math.log10(10 ** (-0.4 * rest) + moons * 10 ** (-0.4 * MOONLIT) + 10 ** (-0.4 * AIRGLOW)));
/** The faintest star that is seen while the Sun stands so high, in degrees, if there is no other light: from the end of dusk until noon. */
const DUSK = [
  [-18, 6.6],
  [-15, 6.3],
  [-12, 5.3],
  [-6, 1.6],
  [0, -2.6],
  [8, -4],
];
export function byTheSun(high) {
  const i = DUSK.findIndex(([at]) => high < at);
  if (i < 1) return DUSK[i < 0 ? DUSK.length - 1 : 0][1];
  const [a, b] = [DUSK[i - 1], DUSK[i]];
  return lerp(a[1], b[1], (high - a[0]) / (b[0] - a[0]));
}

// --- A star cluster ---------------------------------------------------------------------------------------------------------------------

/**
 * M13, the great cluster in Hercules. How far it is: Holger Baumgardt's catalog. How its stars are spread, and how much light they give together: the catalog
 * of William Harris, 2010. Its horizontal branch, stars that are hot and all about equally bright: Sandquist and others, 2010.
 */
export const CLUSTER = { far: 7420 * PARSEC, core: 4.3646, edge: 147.9, bright: -8.55, blue: 784, stars: 464000 };
/** How bright small stars of so many Suns are, when they have as little iron as those in M13. Isabelle Baraffe and others, 1997. */
const HEFT = [0.083, 0.085, 0.09, 0.1, 0.11, 0.13, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8],
  SHINE = [19.42, 17.5, 15.21, 13.71, 13.04, 12.25, 11.75, 10.89, 9.85, 9.11, 8, 6.66, 5.57, 4.96, 4.12],
  /** For how many stars of one Sun's weight there is one of another weight: the weight to this power. Today, after most of the light ones have left. */
  WEIGHTS = -0.94;
/** The brighter ones, that have used up their hydrogen, in steps: [how bright, how many, color]. Colors go from blue, below 0, to red, above 1. */
function grownOld() {
  const steps = [],
    { blue } = CLUSTER,
    giants = bright => (480 * (10 ** (0.35 * (bright + 2.4)) - 1)) / (10 ** (0.35 * 2.97) - 1); // how many red giants are brighter than that
  for (let i = 0; i < 12; i++) steps.push([0.5 + 3.6 * ((i + 0.5) / 12) ** 1.3, blue / 12, 0.15 - 0.4 * ((i + 0.5) / 12)]);
  for (let i = 0; i < 6; i++) steps.push([-2 + 2.1 * ((i + 0.5) / 6), ((blue * 0.1) / 6) * (0.5 + (i + 0.5) / 6), 1.4 - 0.6 * ((i + 0.5) / 6)]);
  for (let i = 0; i < 27; i++) {
    const from = -2.4 + i * 0.2;
    steps.push([from + 0.1, giants(from + 0.2) - giants(from), through(from + 0.1, [-2.4, -1, 0.6, 2, 3], [1.55, 1.1, 0.82, 0.73, 0.62])]);
  }
  const last = giants(3) - giants(2.8);
  for (let i = 0; i < 6; i++) steps.push([3.1 + i * 0.2, last * (1 + (0.2 + i * 0.2) * 1.6), 0.5]);
  return steps;
}
/** The small ones, that still burn hydrogen, in steps: [how bright, how many next to each other, color, how heavy]. */
function young() {
  const steps = [];
  for (let i = 0; i < 60; i++) {
    const weight = 0.1 + (0.7 * (i + 0.5)) / 60,
      bright = through(weight, HEFT, SHINE);
    steps.push([bright, weight ** WEIGHTS, through(bright, [4, 5, 6, 7, 8, 9, 10, 12, 14], [0.41, 0.46, 0.58, 0.8, 1.05, 1.25, 1.35, 1.5, 1.7]), weight]);
  }
  return steps;
}
const lightIn = steps => steps.reduce((sum, [bright, many]) => sum + many * lightOf(bright), 0);
/**
 * How the stars of a cluster are spread, as Ivan King described it in 1962: dense inside of its core, thinner and thinner outside of it, and none past its
 * edge. Gives how many there are at a distance from the middle, as a share of all for each cubic light-year, and, for chance from 0 to 1, a distance.
 */
export function spreadOf(core, edge) {
  const most = 1 + (edge / core) ** 2,
    raw = r => {
      const z = Math.sqrt((1 + (r / core) ** 2) / most);
      return z >= 1 ? 0 : (Math.acos(z) / z - Math.sqrt(1 - z * z)) / (z * z);
    };
  return spread(raw, edge);
}
function spread(raw, edge, steps = 600) {
  const at = new Float64Array(steps + 1),
    within = new Float64Array(steps + 1);
  for (let i = 1; i <= steps; i++) {
    at[i] = edge * (i / steps) ** 2.4;
    const mid = (at[i] + at[i - 1]) / 2;
    within[i] = within[i - 1] + 2 * TAU * mid * mid * raw(mid) * (at[i] - at[i - 1]);
  }
  const all = within[steps],
    find = (list, x) => {
      let lo = 0,
        hi = steps;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (list[m] < x) lo = m;
        else hi = m;
      }
      return [lo, (x - list[lo]) / Math.max(list[hi] - list[lo], 1e-30)];
    },
    along = (from, to, x) => {
      const [i, t] = find(from, x);
      return lerp(to[i], to[i + 1], clamp(t));
    };
  return { edge, at: r => (r > edge ? 0 : raw(r) / all), within: r => (r >= edge ? 1 : along(at, within, r) / all), pick: u => along(within, at, u * all) };
}

/** Calls `take(x, y, z, bright, color)` for a point at that distance from the middle, in any direction. */
function scatter(random, r, take, bright, color) {
  const z = 2 * random() - 1,
    turn = TAU * random(),
    flat = r * Math.sqrt(1 - z * z);
  take(flat * Math.cos(turn), flat * Math.sin(turn), r * z, bright, color);
}
/** As many as there are of something on average: 2.3 are two, and sometimes three. */
const some = (random, many) => Math.floor(many) + (random() < many % 1 ? 1 : 0);

/** Every star of the cluster, measured from its middle. */
function clusterStars(take, random = chance(13)) {
  const { core, edge, bright: all, stars } = CLUSTER,
    // Heavy stars have sunk to the middle over billions of years, and light ones drifted outward
    spreads = [1, 1.25, 1.6, 2].map(f => spreadOf(core * f, edge)),
    dwarfs = young(),
    many = stars / dwarfs.reduce((sum, [, n]) => sum + n, 0);
  const put = (n, bright, color, where) => {
    for (let left = some(random, n); left > 0; left--) scatter(random, where.pick(random()), take, bright, color);
  };
  for (const [bright, n, color] of grownOld()) put(n, bright, color, spreads[0]);
  for (const [bright, n, color, weight] of dwarfs) put(n * many, bright, color, spreads[weight > 0.65 ? 0 : weight > 0.4 ? 1 : weight > 0.25 ? 2 : 3]);
  return lightOf(all);
}
/** How many small stars it takes for the light that the cluster gives. */
export const smallStars = () => (lightOf(CLUSTER.bright) - lightIn(grownOld())) / (lightIn(young()) / young().reduce((sum, [, n]) => sum + n, 0));

// --- The center of the Milky Way --------------------------------------------------------------------------------------------------------

/**
 * How the old stars are spread there: Rainer Schödel and others, 2018. A million Suns of weight within a parsec of the black hole, and more and more the
 * closer it is. The young ones: Genzel, Eisenhauer and Gillessen, 2010. How bright each of those is, nobody has listed, so these fit how much they shine together.
 */
export const CENTER = {
  far: 26600, // from here
  weight: 4.3e6, // of the black hole, in Suns
  slope: 1.13,
  bend: 3.1 * PARSEC, // where they start to thin out faster
  per: 4, // Suns of weight for each Sun of light
  young: [
    [7, -7.2, 0.4],
    [30, -6, 0.5],
    [60, -5, 0.5],
    [80, -4, 0.6],
  ],
  reach: [0.04 * PARSEC, 0.5 * PARSEC], // of the young ones
};
const heavy = r => (Math.max(r, 1e-3) / CENTER.bend) ** -CENTER.slope * (1 + (r / CENTER.bend) ** 8) ** ((CENTER.slope - 3) / 8);
let nucleus = null;
/** The same as spreadOf, and how much all of it weighs, in Suns. */
function heart() {
  if (!nucleus) {
    nucleus = spread(heavy, 30 * PARSEC, 900);
    nucleus.weight = 1e6 / nucleus.within(PARSEC);
  }
  return nucleus;
}
/** How much the stars weigh within so many light-years of the black hole, in Suns. */
export const weightWithin = r => heart().weight * heart().within(r);
/** The old stars there, for each Sun of light: [how bright, how many, color]. They have more iron than those of M13, which makes the giants redder and less bright. */
function oldThere() {
  const steps = grownOld().map(([bright, n, color], i) => (i < 12 ? [0.9 + 0.02 * i, n * 1.3, 1.1] : [bright < 0.6 ? 0.6 - (0.6 - bright) * 0.55 : bright, n, color + (color > 0.7 ? 0.35 : 0.15)])),
    small = young(),
    many = (lightIn(steps) * 0.4) / lightIn(small),
    all = [...steps, ...small.map(([bright, n, color]) => [bright, n * many, color])],
    light = lightIn(all);
  return all.map(([bright, n, color]) => [bright, n / light, color]);
}
/**
 * The stars there, but of each kind only those no farther from the middle than `within` says. Gives how bright all the others make the sky near the middle, for
 * each square second of arc.
 */
function centerStars(take, { within }, random = chance(4)) {
  const where = heart(),
    all = where.weight / CENTER.per,
    [near, far] = CENTER.reach;
  let rest = 0;
  for (const [n, bright, wide] of CENTER.young) for (let i = 0; i < n; i++) scatter(random, near * (far / near) ** random(), take, bright + wide * (2 * random() - 1), -0.25);
  for (const [bright, n, color] of oldThere()) {
    const most = within(bright),
      share = where.within(most);
    for (let i = some(random, n * all * share); i > 0; i--) scatter(random, where.pick(random() * share), take, bright, color);
    // As seen from the middle, which is nearly the same for whatever is so much farther out
    for (let r = most; r < where.edge; r *= 1.1) rest += (n * all * (where.within(r * 1.1) - where.within(r)) * 10 ** (-0.4 * bright)) / ((r * 1.05) / TEN) ** 2;
  }
  return -2.5 * Math.log10(rest / SKY);
}

// --- The stars around us ---------------------------------------------------------------------------------------------------------------

/** Toward the center of our Galaxy, the way it turns, and the north of it. The Sun is a little off its middle plane, which doesn't matter here. */
export const INWARD = [-0.0548755604162154, -0.873437090234885, -0.4838350155487132],
  ONWARD = [0.494109427875584, -0.444829629960011, 0.746982244497219],
  NORTH = [-0.867666149019005, -0.198076373431202, 0.455983776175067];
/** How far the Sun is from the center, in light-years. */
export const MIDST = 8150 * PARSEC;
/**
 * How many stars there are near the Sun for each cubic light-year, by how bright they are, and how they thin out farther from the plane and from the center:
 * John Bahcall and Raymond Soneira, 1980. Then the thick disk and the halo, which have only old stars.
 */
export function crowdAt(bright, height, out = MIDST) {
  const x = Math.min(bright, 15) - 1.28,
    n = ((4.03e-3 / PARSEC ** 3) * 10 ** (0.04 * x)) / (1 + 10 ** (-0.7 * (x / 3.4))) ** 3.4,
    giants = bright < 3.7 ? 1 - 0.44 * Math.exp(1.5e-4 * (bright + 8) ** 3.5) : 0,
    up = Math.abs(height) / PARSEC,
    r = out / PARSEC,
    sun = MIDST / PARSEC,
    thin = bright < 2.3 ? 90 : bright > 5.1 ? 325 : 90 + ((bright - 2.3) / 2.8) * 235,
    broad = bright < -4 ? 90 : bright < -2 ? 170 : 250,
    old = bright > -2.5 ? n * (bright < 3.7 ? giants : 1) : 0;
  return (
    n * (giants * Math.exp(-up / broad) + (1 - giants) * Math.exp(-up / thin)) * Math.exp((sun - r) / 2600) +
    0.12 * old * Math.exp(-up / 900) * Math.exp((sun - r) / 3600) +
    0.005 * old * (Math.hypot(r, up / 0.8) / sun) ** -2.8
  );
}
/** How much dust there is in the way, straight up from a height, or through the plane, in steps of brightness for each light-year. */
const DUST = 1e-3 / PARSEC,
  DUSTY = 100 * PARSEC;
/** How much dimmer dust makes a star, between two heights that are so far apart. */
export function dimmed(from, to, far) {
  const [a, b] = [from, to].map(h => Math.sign(h) * (1 - Math.exp(-Math.abs(h) / DUSTY))),
    rise = to - from;
  return DUST * far * (Math.abs(rise) < 1 ? Math.exp(-Math.abs(from) / DUSTY) : (DUSTY * (b - a)) / rise);
}
/** The usual color of a star that is so bright, by chance: a giant or not. */
function hueOf(random, bright) {
  if (bright > 3.7) return through(bright, [3.7, 5, 6, 7, 8, 10, 14], [0.42, 0.66, 0.85, 1.05, 1.3, 1.5, 1.7]);
  const giant = random() < 1 - 0.44 * Math.exp(1.5e-4 * (bright + 8) ** 3.5);
  return giant ? through(bright, [-7, -4, -1, 1, 3.7], [0.6, 1.5, 1.45, 1.05, 0.95]) + 0.3 * (random() - 0.5) : through(bright, [-7, -3, 0, 2, 3.7], [-0.25, -0.2, 0, 0.2, 0.42]);
}
/** Brighter than this they look from here, and are in the list of real stars. */
const LISTED = 7.3;
/** Made-up stars like those that lie along a way through the disk, `at(far)`, as far as each kind can be seen from it. The real ones are left out. */
function diskStars(take, { at, faintest, to }, random = chance(80)) {
  const start = unit(at(100)),
    side = unit(cross(start, [0.3, 0.5, 0.81])),
    other = cross(start, side),
    height = p => dot(p, NORTH),
    out = p => Math.hypot(MIDST - dot(p, INWARD), dot(p, ONWARD));
  for (let bright = -7.75; bright < 13; bright += 0.5) {
    const reach = TEN * 10 ** ((faintest - bright) / 5),
      cuts = [-reach, 0];
    for (let a = Math.max(60, reach / 4); a < to; a *= 1.6) cuts.push(a);
    cuts.push(to);
    for (let i = 1; i < cuts.length; i++) {
      const [from, end] = [cuts[i - 1], cuts[i]],
        room = (TAU / 2) * reach * reach * (end - from) * 0.5, // these steps are half as wide as those that the count is for
        place = a => (a < 0 ? mul(start, a) : at(a));
      let most = 0;
      for (let k = 0; k <= 4; k++) {
        const p = place(lerp(from, end, k / 4)),
          h = height(p);
        for (const near of [Math.max(0, Math.abs(h) - reach), Math.abs(h)]) most = Math.max(most, crowdAt(bright, near, Math.max(out(p) - reach, 3000)));
      }
      for (let left = some(random, room * most); left > 0; left--) {
        const p = place(lerp(from, end, random())),
          r = reach * Math.sqrt(random()),
          turn = TAU * random(),
          c = r * Math.cos(turn),
          s = r * Math.sin(turn),
          x = p[0] + side[0] * c + other[0] * s,
          y = p[1] + side[1] * c + other[1] * s,
          z = p[2] + side[2] * c + other[2] * s,
          star = [x, y, z],
          h = height(star);
        if (random() * most > crowdAt(bright, h, out(star))) continue;
        const it = bright + 0.5 * (random() - 0.5),
          far = Math.hypot(x, y, z);
        if (looksFrom(it, far) + dimmed(0, h, far) < LISTED) continue;
        take(x, y, z, it + dimmed(height(p), h, r), hueOf(random, it));
      }
    }
  }
}

// --- The ways there ---------------------------------------------------------------------------------------------------------------------

/** Where nothing is: the Local Void, whose middle is at least 75 million light-years from here, in Hercules. Brent Tully and others, 2008. This is well inside of it. */
export const VOID = { ra: 279.5, dec: 18, far: 5e7 };
/** What else can be seen with bare eyes from outside our Galaxy: [name, ra, dec, how far in light-years, how bright it looks from here, how wide in light-years, how flat it looks, how it is turned]. */
export const NEXT_DOOR = [
  ['Andromeda', 10.685, 41.269, 2.5e6, 3.4, 130600, 0.3, 35],
  ['Triangulum', 23.462, 30.66, 2.7e6, 5.7, 55000, 0.59, 23],
  ['Large Magellanic Cloud', 80.89, -69.76, 162000, 0.9, 26000, 0.84, 170],
  ['Small Magellanic Cloud', 13.19, -72.83, 203000, 2.7, 18000, 0.6, 45],
];
/** The brightest star clusters around our Galaxy, from the catalog of William Harris: [longitude, latitude, how far in thousands of parsecs, how bright]. From far away each looks like a star. */
const GLOBES = [
  [309.1, 14.97, 5.2, -10.26], [5.61, -14.09, 26.5, -9.98], [353.53, -5.01, 11.6, -9.63], [305.89, -44.89, 4.5, -9.42], [180.37, 25.24, 82.6, -9.42], [345.56, -6.74, 9.9, -9.41],
  [282.19, -11.25, 9.6, -9.39], [65.01, -27.31, 10.4, -9.19], [353.57, 7.32, 6.8, -9.18], [356.87, 9.38, 8.8, -9.13], [21.32, 14.81, 9.3, -9.1], [53.37, -35.77, 11.5, -9.03], [42.22, 78.71, 10.2, -8.88],
  [332.56, 22.07, 32.1, -8.85], [3.86, 46.8, 7.5, -8.81], [7.73, 3.8, 8.5, -8.75], [311.61, 10.57, 11.7, -8.74], [332.96, 79.76, 17.9, -8.71], [20.3, -25.75, 20.9, -8.57], [59.01, 40.91, 7.1, -8.55],
  [349.29, -11.19, 7.5, -8.52], [6.72, 10.22, 15.1, -8.51], [9.89, -7.55, 3.2, -8.5], [337.02, 13.27, 10.4, -8.44], [301.53, -46.25, 8.6, -8.43],
];
/** A direction in the sky from its longitude and latitude along our Galaxy, in degrees. */
export const galactic = (l, b) => add(add(mul(INWARD, Math.cos(l * RAD) * Math.cos(b * RAD)), mul(ONWARD, Math.sin(l * RAD) * Math.cos(b * RAD))), mul(NORTH, Math.sin(b * RAD)));
/**
 * The places: how far from the middle the way begins and ends, or how far from home, in light-years. The clock of the way goes by equal shares of the
 * distance, not by equal lengths, except close to its `soft` end.
 */
export const PLACES = {
  cluster: { from: 300, to: 0, soft: 13 },
  outside: { from: 0, to: 6e4, soft: 8 },
  center: { from: 5, to: 1, soft: 1.5 },
  void: { from: 0, to: VOID.far, soft: 8 },
};
export const KEYS = Object.keys(PLACES);
/** Do we come closer to the middle of something, or go away from home? */
export const inbound = key => PLACES[key]?.to < PLACES[key]?.from;
/** How far from the middle, or from home, after a share of the way there. */
export function farAt(key, share) {
  const { from, to, soft } = PLACES[key],
    folds = Math.log(1 + Math.abs(from - to) / soft);
  return inbound(key) ? to + soft * (Math.exp(folds * (1 - share)) - 1) : soft * (Math.exp(folds * share) - 1);
}
/** And back: at which share of the way we are so far away. */
export function shareAt(key, far) {
  const { from, to, soft } = PLACES[key],
    folds = Math.log(1 + Math.abs(from - to) / soft);
  return clamp(inbound(key) ? 1 - Math.log(1 + Math.max(0, far - to) / soft) / folds : Math.log(1 + far / soft) / folds);
}
/** From here to the center of the Galaxy, and into the void. */
const CORE = mul(INWARD, MIDST);
/**
 * Where we are on the way out: straight away from what we look at, `dir`, until the center of the Galaxy lies in the middle of the picture. Nobody can see
 * anything any more by the time that this turns toward the void.
 */
export function outAt(dir, far, emptiness) {
  const turn = emptiness ? smooth(Math.log(8e6), Math.log(3e7), Math.log(Math.max(far, 1))) : 0,
    way = turn ? unit(add(mul(dir, turn - 1), mul(emptiness, turn))) : mul(dir, -1);
  return add(mul(way, far), mul(CORE, smooth(Math.log(1500), Math.log(5e4), Math.log(Math.max(far, 1))) * (1 - turn)));
}

// --- All of it together -----------------------------------------------------------------------------------------------------------------

/**
 * On the way there: [how far, the faintest star that an eye sees, how bright all those are together that it can't see, for each square second of arc, and
 * what share of the light in GLOWS that is]. Counted by `test/elsewhere.test.js` from the stars above, on a night without a Moon.
 */
const ALONG = {
  cluster: [
    [0, 5.16, 23.01, 0.006],
    [6, 5.27, 23.1, 0.01],
    [10, 5.56, 23.36, 0.015],
    [16, 5.86, 23.65, 0.021],
    [25, 6.14, 23.97, 0.032],
    [40, 6.32, 24.23, 0.055],
    [60, 6.43, 24.45, 0.105],
    [90, 6.49, 24.75, 0.18],
    [130, 6.53, 25.17, 0.27],
    [200, 6.56, 25.84, 0.35],
    [300, 6.57, 26.5, 0.43],
  ],
  center: [
    [0.5, -2.24, 14.62, 0.29],
    [1, -1.27, 14.97, 0.26],
    [2, -0.21, 15.4, 0.23],
    [4, 0.76, 15.87, 0.2],
    [8, 1.53, 16.35, 0.21],
  ],
  outside: [[0, 6.55, 99, 0]],
};
ALONG.void = ALONG.outside;
/** What a night is like so far on the way: { limit, rest, share }, as in the list above. */
export function thereAt(key, far) {
  const rows = ALONG[key];
  let i = 0;
  while (i < rows.length - 2 && far > rows[i + 1][0]) i++;
  const [a, b] = [rows[i], rows[i + 1] ?? rows[i]],
    t = a === b ? 0 : clamp((far - a[0]) / (b[0] - a[0]));
  return { limit: lerp(a[1], b[1], t), rest: lerp(a[2], b[2], t), share: lerp(a[3], b[3], t) };
}
/**
 * Light that no star can be told apart in: a few balls of it, each thickest in the middle, that together are spread as the stars are. [How wide, how much of all
 * the light], and all of it, in Suns.
 */
export const GLOWS = {
  cluster: { balls: [[6.2, 0.39], [13, 0.206], [28, 0.416], [60, 0.043]], light: lightOf(CLUSTER.bright), hue: [1, 0.92, 0.79] },
  center: { balls: [[0.35, 0.0006], [1.3, 0.0053], [4.5, 0.0572], [14, 0.593], [45, 0.403]], light: weightWithin(1e9) / CENTER.per, hue: [1, 0.82, 0.62] },
};
/** How bright that is in a direction which is so far off its middle, in radians, from so many light-years away: in Suns for each square light-year. */
export function glowAt({ balls, light }, far, off) {
  let sum = 0;
  for (const [wide, part] of balls) {
    const ahead = far * Math.cos(off),
      q = wide * wide + (far * Math.sin(off)) ** 2,
      v = ahead / Math.sqrt(q + ahead * ahead);
    sum += ((part * 3 * wide * wide) / (2 * TAU)) * ((2 / 3 + v - v ** 3 / 3) / (q * q));
  }
  return sum * light;
}
/** The same as astronomers count it, for each square second of arc. */
export const bySecond = light => SUN - 2.5 * Math.log10(light) - 5 * Math.log10(TEN) + 2.5 * Math.log10(SKY / (2 * TAU));

/** What it takes to count the stars of a field from anywhere: where each of them is, and how much of its light would arrive from one light-year away. */
export function tallyOf({ data, n }) {
  const list = new Float64Array(4 * n);
  for (let i = 0, o = 0; i < n; i++, o += WIDE) {
    const far = data[o + 7];
    list[4 * i] = data[o] * far;
    list[4 * i + 1] = data[o + 1] * far;
    list[4 * i + 2] = data[o + 2] * far;
    list[4 * i + 3] = 10 ** (-0.4 * data[o + 6]) * far * far;
  }
  return { list, n };
}
let room = new Float64Array(0); // the same each time
/**
 * What can be counted from a place, `eye`, with `up` straight above: how many can be seen, how many are brighter than Sirius, brighter than the full Moon, and bright
 * enough for the day, how far the closest is, and how many full Moons their light is worth. `rest` is how bright all the stars are that are too faint, and
 * `moonlit` how much light the real Moon gives, and the `sun` stands so high, in degrees.
 */
export function countFrom({ list, n }, { eye = [0, 0, 0], up, rest = 99, moonlit = 0, sun = -90 }) {
  if (room.length < n) room = new Float64Array(n);
  let light = 0,
    near = Infinity;
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    const x = list[o] - eye[0],
      y = list[o + 1] - eye[1],
      z = list[o + 2] - eye[2],
      d = x * x + y * y + z * z;
    if (d < near) near = d;
    light += room[i] = x * up[0] + y * up[1] + z * up[2] > 0 ? list[o + 3] / d : 0;
  }
  const moons = light / 10 ** (-0.4 * FULL_MOON),
    limit = Math.min(limitOf(rest, moons + moonlit), byTheSun(sun)),
    [seen, sirius, day, moon] = [limit, -1.46, BY_DAY, FULL_MOON].map(m => 10 ** (-0.4 * m)),
    found = { seen: 0, sirius: 0, day: 0, moon: 0, near: Math.sqrt(near), moons, limit };
  for (let i = 0; i < n; i++) {
    const v = room[i];
    if (v > seen) found.seen++;
    if (v > sirius) found.sirius++;
    if (v > day) found.day++;
    if (v > moon) found.moon++;
  }
  return found;
}
/** The faintest star that can be seen in the blue sky of the day: about as bright as Venus. */
export const BY_DAY = -4;
/** How many numbers the painter wants for each star: which way it is, its color, how bright it is from the middle, how far that is, and how it moves. */
const WIDE = 11;
/** Fainter than what an eye sees by this much, and still painted, as the grain of the sky. */
const GRAIN = 0.8;
/**
 * The stars of a place that can be seen from somewhere on the way there, as the painter wants them, measured from the middle of it, or from home. `dir` is
 * where the middle stands in the sky, and `hue` gives the color of a star. Those that look brightest come first, and there are at most `most`.
 */
export function fieldOf(key, { dir, hue, most = 250000 }) {
  const near = inbound(key),
    { from, to } = PLACES[key],
    kept = [];
  if (near) {
    // From where on the way does it look brightest, next to what an eye can see there? A few places and the closest one are enough to find out. What matters
    // most is what can be seen at the end.
    const stops = [to, (to + 2) * 1.6, (to + 2) * 4, from].filter(far => far <= from).map(far => [...mul(dir, -far), 10 ** (-0.4 * (thereAt(key, far).limit + GRAIN)), far === to ? 2.5 : 1]),
      most = Math.max(...stops.map(([, , , least]) => 1 / least));
    let last = null,
      shine = 0,
      reach = 0;
    const take = (x, y, z, bright, color) => {
      if (bright !== last) [last, shine] = [bright, TEN * TEN * 10 ** (-0.4 * bright)];
      reach = shine * most;
      const past = clamp(-(x * dir[0] + y * dir[1] + z * dir[2]), to, from), // where we come closest to it
        d = (x + dir[0] * past) ** 2 + (y + dir[1] * past) ** 2 + (z + dir[2] * past) ** 2;
      if (d > reach) return; // nearly all of them end here
      let best = (shine / d) * 10 ** (0.4 * (thereAt(key, past).limit + GRAIN));
      for (const [a, b, c, least, more] of stops) best = Math.max(best, (shine / ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / least) * more);
      if (best > 1) kept.push([-best, x, y, z, bright, color]);
    };
    if (key === 'cluster') clusterStars(take);
    else centerStars(take, { within: bright => Math.max(...stops.map(([x, y, z, least]) => Math.hypot(x, y, z) + TEN * Math.sqrt(10 ** (-0.4 * bright) / least))) });
  } else {
    diskStars((x, y, z, bright, color) => kept.push([bright, x, y, z, bright, color]), { at: far => outAt(dir, far), faintest: 7.4, to: Math.min(to, 6e4) });
    for (const [l, b, far, bright] of GLOBES) kept.push([bright, ...mul(galactic(l, b), far * 1000 * PARSEC), bright, 0.75]);
  }
  kept.sort((a, b) => a[0] - b[0]);
  const n = Math.min(most, kept.length),
    data = new Float32Array(n * WIDE);
  for (let i = 0; i < n; i++) {
    const [, x, y, z, bright, color] = kept[i],
      far = Math.max(Math.hypot(x, y, z), 1e-4);
    data.set([x / far, y / far, z / far, ...hue(color), looksFrom(bright, far), far, 0, 0, 0], i * WIDE);
  }
  return { data, n };
}
/** Where the eye is on the way to a place, measured from what its stars are measured from, and what else it takes to count them from there. */
export function eyeAt(key, dir, far) {
  if (inbound(key)) return { eye: mul(dir, -far), rest: thereAt(key, far).rest };
  return { eye: outAt(dir, far, key === 'void' ? fromSky(VOID.ra, VOID.dec) : null), rest: 99 };
}
/** At how many places along the way the stars are counted before we go, for the ribbon. */
export const STOPS = 32;
/**
 * Does what a page wants to know, in a worker or, where there is none, on the page itself. `make` makes the stars of a place, and counts how many of them can be seen all
 * along the way. `count` counts them from one place. The last few fields stay here, each by its name.
 */
export function deskFor(hue) {
  const tallies = new Map();
  return ({ make, count }) => {
    if (count) return { found: countFrom(tallies.get(count.name), count) };
    const { name, key, dir, up, most } = make,
      field = fieldOf(key, { dir, hue, most }),
      tally = tallyOf(field);
    keepFew(tallies, name, tally);
    return { ...field, along: Array.from({ length: STOPS + 1 }, (_, i) => countFrom(tally, { ...eyeAt(key, dir, farAt(key, i / STOPS)), up }).seen) };
  };
}
/** The last few of something. A page and its worker forget the same ones. */
export function keepFew(map, name, value) {
  if (map.size > 2) map.delete(map.keys().next().value);
  map.set(name, value);
}
export { centerStars, clusterStars, diskStars };
