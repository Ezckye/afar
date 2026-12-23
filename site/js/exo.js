// The planets of other stars: what NASA's archive says of them, what follows from that, and where each is on its way around. Distances are
// in astronomical units, so the Earth is at 1, and sizes and weights are the Earth's. See tools/sources/exoplanets.mjs for the list itself.
import { AU, DAY, SUN_R } from './astro.js';
import { RAD, TAU, add, clamp, cross, dot, fromSky, len, mul, unit } from './math.js';
import { fold } from './place.js';

export const EARTH_KM = 6371,
  YEAR = 365.25;
/** How many Earths weigh as much as Jupiter, and how many times as wide it is. */
export const JUPITER = { weight: 317.8, size: 11.21 };
/** The list keeps moments in days since this one, which astronomers call 2,450,000. */
const SINCE = (2450000 - 2440587.5) * DAY,
  /** Something heavier than this many Earths burns a little in its middle: it is a failed star rather than a planet. */
  FAILED = 13 * JUPITER.weight;

/** The ways in which they are found: what the archive calls each, and the color it has on the map and on the strip of time. */
export const WAYS = {
  transit: { called: 'Transit', color: [0.416, 0.659, 1] },
  wobble: { called: 'Radial Velocity', color: [1, 0.69, 0.18] },
  lens: { called: 'Microlensing', color: [1, 0.353, 0.478] },
  photo: { called: 'Imaging', color: [0.184, 0.839, 0.635] },
  other: { color: [0.8, 0.8, 0.8] },
};
export const wayOf = p => Object.keys(WAYS).find(key => WAYS[key].called === p.how) ?? 'other';

// --- Names --------------------------------------------------------------------------------------------------------------

const GREEK = Object.fromEntries(
  'alf α alpha,bet β beta,gam γ gamma,del δ delta,eps ε epsilon,zet ζ zeta,eta η eta,tet θ theta,iot ι iota,kap κ kappa,lam λ lambda,mu μ mu,nu ν nu,ksi ξ xi,xi ξ xi,omi ο omicron,pi π pi,rho ρ rho,sig σ sigma,tau τ tau,ups υ upsilon,phi φ phi,chi χ chi,psi ψ psi,ome ω omega'
    .split(',')
    .map(line => line.split(' '))
    .map(([short, letter, word]) => [short, { letter, word }]),
);
const RAISED = [...'⁰¹²³⁴⁵⁶⁷⁸⁹'];
/** The archive writes "bet Pic" and "55 Cnc". `of` maps the three letters to "Pictoris". Gives the name for the eye, and the one to type. */
export function spellOut(code, of = {}) {
  const [, first, n = '', con, rest] = code.match(/^(\w+?)([1-9])? ([A-Z][A-Za-z]{2})( .+)?$/) ?? [],
    own = first && of[con],
    greek = own && GREEK[first];
  if (greek) return { name: `${greek.letter}${n && RAISED[n]} ${own}${rest ?? ''}`, typed: `${greek.word}${n} ${own}${rest ?? ''}` };
  if (own) return { name: `${first}${n} ${own}${rest ?? ''}`, typed: `${first}${n} ${own}${rest ?? ''}` };
  const name = code.replace("'", '’').replace(/^Barnard’s star/, 'Barnard’s Star').replace(/^(GJ|Gl) (?=\d{1,3}(\D|$))/, 'Gliese ');
  return { name, typed: name.replace('’', '') };
}
/** Some stars go by several names. The lower the number, the better people know that kind. */
const fame = (name, of) => (/^Kepler-/.test(name) ? 0 : of[name.match(/^\w+ ([A-Z][A-Za-z]{2})$/)?.[1]] ? 1 : /^K2-/.test(name) ? 2 : /^(EPIC|KIC|KOI|TIC|2MASS|Gaia)/.test(name) ? 4 : 3);
function bestName(host, planets, of) {
  let best = host;
  for (const p of planets) {
    const own = p[0].match(/^=(.+) [a-z]$/)?.[1];
    if (own && (fame(own, of) < fame(best, of) || host.replace(/ [A-Z][A-Za-z]?$/, '') === own)) best = own;
  }
  return best;
}
/** Stars that people know by another name than the archive's. */
const KNOWN_AS = {
  'HD 62509': 'Pollux',
  'HD 6860': 'Mirach',
  'HD 112300': 'del Vir',
  'HD 160691': 'mu Ara',
  'alf Tau': 'Aldebaran',
  'alf Ari': 'Hamal',
  'gam1 Leo': 'Algieba',
  'bet UMi': 'Kochab',
  'GJ 411': 'Lalande 21185',
  'GJ 273': 'Luyten’s Star',
  Kapteyn: 'Kapteyn’s Star',
  '2MASS J12073346-3932539': '2M1207',
};
/** A name the way it looks in an address: "55-cancri". */
const plain = text => fold(text).replace(/['’]/g, '').replace(/[^a-z0-9.+-]+/g, '-').replace(/^-|-$/g, '');

// --- What we work out ----------------------------------------------------------------------------------------------------

/** How bright a star is next to the Sun, by its size and its heat. */
const lightOf = (radius, kelvin) => radius ** 2 * (kelvin / 5772) ** 4;
/** For stars that nobody has measured well: roughly what one of this weight is like. */
function likely(mass) {
  const m = clamp(mass ?? 1, 0.08, 20);
  return { radius: m < 1 ? m ** 0.8 : m ** 0.57, kelvin: clamp(5772 * m ** 0.54, 2600, 30000) };
}
/** Something as hot as a dead star is one, however little we know of its size. */
const DEAD = /^PSR|^MXB|^M62H/;
function starFrom([code, ra, dec, ly, kelvin, radius, mass, light, type, mag, hip, suns]) {
  const pulsar = DEAD.test(code),
    dwarf = /^D|^WD|^AM Her/.test(type ?? '') || /^WD /.test(code) || (radius && radius < 0.05),
    guess = likely(mass),
    r = pulsar ? 12 / SUN_R : (radius ?? (dwarf ? 0.012 : guess.radius)),
    k = kelvin ?? (pulsar ? 3e4 : dwarf ? 11000 : guess.kelvin);
  return {
    code,
    ra,
    dec,
    ly,
    kelvin: k,
    radius: r,
    mass: mass ?? (pulsar ? 1.4 : null),
    light: light ?? (pulsar ? 0 : lightOf(r, k)),
    type,
    mag,
    hip,
    suns,
    /** 'pulsar', 'white' for a white dwarf, or null for one that still burns. */
    dead: pulsar ? 'pulsar' : dwarf ? 'white' : null,
    /** Whether its heat and size have been measured. */
    sure: !!(kelvin && radius),
  };
}
/**
 * Planets that go around two suns: in how many days those circle each other, how stretched that path is, and then for each its weight and its
 * size next to our Sun, and its heat. From the Open Exoplanet Catalogue.
 */
const PAIRS = {
  'Kepler-16': [41.079, 0.159, [0.69, 0.649, 4450], [0.203, 0.226, 3300]],
  'Kepler-34': [27.7958, 0.521, [1.048, 1.162, 5913], [1.021, 1.093, 5867]],
  'Kepler-35': [20.7337, 0.142, [0.89, 1.02, 5606], [0.81, 0.786, 5202]],
  'Kepler-38': [18.795, 0.103, [0.949, 1.757, 5640], [0.249, 0.272, 3325]],
  'Kepler-47': [7.4483, 0.023, [1.043, 0.964, 5636], [0.362, 0.351, 3357]],
  'Kepler-413': [10.1161, 0.037, [0.82, 0.776, 4700], [0.542, 0.484, 3463]],
  'Kepler-453': [27.322, 0.051, [0.934, 0.833, 5527], [0.194, 0.214, 3309]],
  'Kepler-1647': [11.2588, 0.16, [1.221, 1.79, 6210], [0.968, 0.966, 5770]],
  PH1: [20.0002, 0.212, [1.384, 1.759, 6407], [0.386, 0.422, 3561]],
  'TOI-1338 A': [14.608, 0.156, [1.13, 1.33, 6050], [0.316, 0.31, 3330]],
  'TIC 172900988 Aa': [19.7, 0.45, [1.238, 1.384, 6050], [1.203, 1.317, 5983]],
  '2MASS J19383260+4603591': [0.12577, 0, [0.48, 0.223, 29564], [0.12, 0.158, 3100]],
  'NSVS 14256825': [0.11037, 0, [0.419, 0.19, 40000], [0.109, 0.151, 3100]],
  'NY Vir': [0.10102, 0, [0.46, 0.175, 33000], [0.14, 0.15, 3000]],
  'RR Cae': [0.3037, 0, [0.622, 0.015, 7540], [0.182, 0.203, 3100]],
  'NN Ser': [0.13008, 0, [0.535, 0.021, 57000], [0.111, 0.149, 2920]],
  'DP Leo': [0.06236, 0, [0.6, 0.0144, 13500], [0.09, 0.134, 3000]],
  'HU Aqr': [0.08682, 0, [0.8, 0.0104, 13500], [0.18, 0.22, 3400]],
  'PSR B1620-26': [191.443, 0.025, [1.35, 12 / SUN_R, 3e4, 'pulsar'], [0.34, 0.018, 25000]],
};
/** A number from 0 to 1 that is always the same for the same word. */
export function chanceOf(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** Two suns that belong together, or null: { days, ecc, au, suns }. */
function pairOf(star) {
  const [days, ecc, ...both] = PAIRS[star.code] ?? [];
  if (!days) return null;
  const suns = both.map(([mass, radius, kelvin, dead]) => ({ code: star.code, mass, radius, kelvin, light: dead ? 0 : lightOf(radius, kelvin), dead: dead ?? (radius < 0.05 ? 'white' : null), sure: true }));
  return { days, ecc, au: auAfter(days, suns[0].mass + suns[1].mass), suns };
}
/** Kepler's third law: the length of a year in days, and the distance, around a star of this mass. */
const daysAt = (au, mass) => YEAR * Math.sqrt(au ** 3 / mass),
  auAfter = (days, mass) => Math.cbrt(mass * (days / YEAR) ** 2);

/** The angle from the nearest point of an orbit to where the planet is, for one that is `mean` along by the clock. */
function trueAngle(mean, ecc) {
  if (!ecc) return mean;
  const m = mean - TAU * Math.round(mean / TAU);
  let e = ecc > 0.8 ? Math.PI * Math.sign(m || 1) : m;
  for (let i = 0; i < 12; i++) {
    const step = (e - ecc * Math.sin(e) - m) / (1 - ecc * Math.cos(e));
    e -= step;
    if (Math.abs(step) < 1e-9) break;
  }
  return 2 * Math.atan2(Math.sqrt(1 + ecc) * Math.sin(e / 2), Math.sqrt(1 - ecc) * Math.cos(e / 2));
}
/** And back: how far along by the clock something is at that angle. */
function meanAngle(angle, ecc) {
  const e = 2 * Math.atan2(Math.sqrt(1 - ecc) * Math.sin(angle / 2), Math.sqrt(1 + ecc) * Math.cos(angle / 2));
  return e - ecc * Math.sin(e);
}

/** About how wide something of this weight usually is, if nobody has measured it. After Chen and Kipping, 2017. */
const usualSize = weight => (!weight ? 2.4 : weight < 2.04 ? 1.008 * weight ** 0.279 : weight < 132 ? 0.808 * weight ** 0.589 : weight < 26600 ? 17.74 * weight ** -0.044 : 11.2);

/**
 * Of a few, the list has no size or weight, or only the most that they could have. This is what the people who studied them say instead:
 * about how wide and how heavy they are, and what kind of world that makes them.
 */
const BETTER = {
  'BD+05 4868 A b': { size: 0.32, weight: 0.03 }, // between the Moon and Mercury, and falling apart
  'Kepler-1520 b': { size: 0.35, weight: 0.03 }, // the same
  'K2-22 b': { size: 0.6, weight: 0.15 }, // and the same
  'PSR J1719-1438 b': { size: 4, kind: 'rocky' }, // less than 60,000 km, or its star would tear it apart
  'M62H b': { size: 7.8, kind: 'rocky' }, // about 11 times as dense as water
  'WD 1856+534 b': { weight: 1900 }, // Webb found it to weigh 4 to 11 times as much as Jupiter
};

const FLAG = { crosses: 1, two: 2, doubted: 4, sizeGuess: 8, weightGuess: 16, least: 32 };
function planetFrom(row, star, name, list) {
  let [own, year, how, by, flags = 0, days, au, size, weight, ecc, tilt, near, epoch, epochOff, daysOff, nearest, heat, light, webb] = row;
  const letter = own.startsWith('=') ? (own.match(/ ([a-z])$/)?.[1] ?? null) : own,
    better = BETTER[`${star.code} ${letter}`];
  if (better?.size) [size, flags] = [better.size, flags | FLAG.sizeGuess];
  if (better?.weight) [weight, flags] = [better.weight, (flags | FLAG.weightGuess) & ~FLAG.least];
  const mass = star.mass ?? 1,
    known = au ?? (days ? auAfter(days, mass) : null),
    e = clamp(ecc ?? 0, 0, 0.97),
    p = {
      letter,
      better,
      name: letter ? `${name} ${letter}` : own.slice(1),
      year,
      how: list.methods[how],
      by: list.finders[by] ?? null,
      crosses: !!(flags & FLAG.crosses),
      two: !!(flags & FLAG.two),
      doubted: !!(flags & FLAG.doubted),
      size: size ?? null,
      weight: weight ?? null,
      /** How large to draw it. What we can photograph is always a giant. */
      wide: size ?? (!weight && list.methods[how] === WAYS.photo.called ? 13 : usualSize(weight)),
      /** Whether these were measured, or worked out from each other. */
      sizeKnown: !!size && !(flags & FLAG.sizeGuess),
      weightKnown: !!weight && !(flags & FLAG.weightGuess),
      /** It weighs at least this much. */
      least: !!(flags & FLAG.least),
      /** Neither its year nor its distance has been measured, so both are made up. */
      lost: !known,
      au: known ?? 1,
      days: days ?? daysAt(known ?? 1, mass),
      daysKnown: !!days,
      ecc: e,
      eccKnown: ecc !== null && ecc !== undefined,
      tiltKnown: tilt !== null && tilt !== undefined,
      webb: webb ?? 0,
    };
  // Some of the numbers for the light that a planet gets are plainly wrong. They should be near what its star gives off, at its distance.
  const due = star.light ? star.light / p.au ** 2 : null;
  p.lightKnown = !!light && (!due || !star.sure || Math.abs(Math.log(light / due)) < Math.log(1.6));
  p.light = p.lightKnown ? light : due;
  // How warm a black ball would be there that turns, without any air to keep the warmth in.
  // Clouds can throw light back and make it cooler, but not cooler than six tenths of that.
  const black = p.light ? 278.5 * p.light ** 0.25 : null;
  p.heatKnown = !!heat && !(heat < black * 0.6);
  p.heat = p.heatKnown ? heat : black;
  // The usual sizes were learned from hot planets, which are puffed up. Cold giants are all about as wide as Jupiter, however heavy they are.
  if (!p.sizeKnown && !better && p.weight > 132 && !(p.heat > 1000)) {
    p.wide = Math.min(p.wide, 11.5);
    if (p.size) p.size = p.wide;
  }
  // As the star pulls the planet, so the planet pulls the star. By custom this angle is the star's.
  const turn = (near ?? 90) * RAD;
  p.turn = turn;
  const crossing = meanAngle(Math.PI / 2 - turn, e),
    has = v => v !== null && v !== undefined;
  /** At the moment `from`, it was `mean` along its way. `passes` is a moment when it was right between its star and us, and `off` how sure we are of that. */
  if (has(epoch)) Object.assign(p, { from: SINCE + epoch * DAY, mean: crossing, passes: SINCE + epoch * DAY, off: [epochOff ?? 0, daysOff ?? 0] });
  else if (has(nearest)) Object.assign(p, { from: SINCE + nearest * DAY, mean: 0, passes: has(near) || !e ? SINCE + (nearest + (crossing / TAU) * p.days) * DAY : null, off: null });
  else Object.assign(p, { from: null, mean: chanceOf(p.name) * TAU, passes: null, off: null });
  // How high above the middle of its star's face it passes, in star radii. The numbers come from different people, so make sure it does pass.
  const radii = (p.au * AU) / (star.radius * SUN_R),
    way = (1 - e * e) / (1 + e * Math.sin(turn)),
    most = Math.asin(clamp(0.8 / (radii * way), 0, 1));
  p.tilt = tilt === null || tilt === undefined ? null : tilt * RAD;
  if (p.crosses) p.tilt = Math.PI / 2 + clamp((p.tilt ?? Math.PI / 2) - Math.PI / 2, -most, most);
  return p;
}

/**
 * Makes the list ready to use. `of` maps three letters to the name of a constellation, and `names` the names that planets were given to
 * them. The systems are sorted by distance, and those whose distance nobody knows come last.
 */
export function openList(list, of = {}, names = {}) {
  const used = new Set(),
    systems = list.stars.map((row, i) => {
      const star = starFrom(row),
        planets = row.at(-1),
        { name, typed } = spellOut(KNOWN_AS[star.code] ?? bestName(star.code, planets, of), of),
        s = { i, name, typed, key: plain(typed), star, pair: pairOf(star), ly: star.ly, dir: fromSky(star.ra ?? 0, star.dec ?? 0) };
      if (used.has(s.key)) s.key = plain(star.code); // two stars of one family
      used.add(s.key);
      s.id = s.key;
      s.planets = planets.map(p => planetFrom(p, star, name, list)).sort((a, b) => a.au - b.au);
      for (const p of s.planets) {
        p.system = s;
        p.id = p.key = `${s.key}/${p.letter ?? plain(p.name.split('.').pop())}`;
        p.given = names[`${star.code} ${p.letter}`] ?? null;
        const what = kindOf(p);
        Object.assign(p, what);
      }
      s.two = s.planets.some(p => p.two);
      // The brightness of a star and the light on its planets were measured by different people. Go by the planets, or they would not fit the zone.
      const seen = s.planets.filter(p => p.lightKnown).map(p => p.light * p.au ** 2).sort((a, b) => a - b);
      if (seen.length && star.light) star.light = seen[seen.length >> 1];
      s.axes = axesOf(s);
      return s;
    }),
    byKey = new Map();
  for (const s of systems) if (!byKey.has(s.key)) byKey.set(s.key, s);
  const planets = systems.flatMap(s => s.planets);
  for (const p of planets) if (!byKey.has(p.key)) byKey.set(p.key, p);
  return { at: list.at, systems, planets, byKey, first: planets.reduce((y, p) => Math.min(y, p.year), 9999), last: planets.reduce((y, p) => Math.max(y, p.year), 0) };
}

// --- What kind of world --------------------------------------------------------------------------------------------------

/** How tightly packed it is, in times as heavy as water. Null unless both its size and its weight have been measured. */
export const densityOf = p => (p.sizeKnown && p.weightKnown ? (5.51 * p.weight) / p.size ** 3 : null);
/** From about 1.6 times as wide as the Earth, most planets have a deep atmosphere. If we know how heavy one is, that tells more. */
export function kindOf(p) {
  const { wide: size, weight, heat } = p,
    dense = densityOf(p),
    kind =
      p.better?.kind ??
      (p.system.star.dead === 'pulsar' && !(weight > 30)
        ? 'rocky' // nothing with a deep air would have lived through the explosion
        : weight > FAILED && p.weightKnown
          ? 'failed'
          : size > 6
            ? 'giant'
            : size > 3.2 || (size > 1.7 && !(dense > 5.2)) || (size > 1.4 && dense && dense < 3)
              ? 'cloudy'
              : 'rocky');
  return { kind, hot: heat > 1000, molten: kind === 'rocky' && heat * Math.SQRT2 > 1350, locked: locked(p) };
}
/** Close to a star, its pull slows a planet down until the same side always faces it. For the Sun that would reach out to about here. */
const locked = p => p.ecc < 0.25 && p.au < 0.3 * Math.cbrt(p.system?.star.mass ?? 1);

/** Where water could stay liquid on a world like ours, from Kopparapu and others, 2014: [hottest, coldest], as light compared with the Earth's. */
const ZONE = [
  [1.776, 2.136e-4, 2.533e-8, -1.332e-11, -3.097e-15], // Venus may have had seas until it got more than this
  [0.32, 5.547e-5, 1.526e-9, -2.874e-12, -5.011e-16], // and Mars had rivers with this little
];
export function zoneOf({ kelvin, light, dead }) {
  if (dead || !light) return null;
  const t = clamp(kelvin, 2600, 7200) - 5780;
  return ZONE.map(([s, a, b, c, d]) => Math.sqrt(light / (s + a * t + b * t ** 2 + c * t ** 3 + d * t ** 4)));
}
export const inZone = p => {
  const zone = p.system.two && !p.system.star.sure ? null : zoneOf(p.system.star);
  return !!zone && p.au > zone[0] && p.au < zone[1];
};
/** How much like the Earth it is in size and in light, from 0 to 1. */
export function likeEarth(p) {
  if (!p.size || !p.light) return 0;
  const off = (a, b) => ((a - b) / (a + b)) ** 2;
  return 1 - Math.sqrt((off(p.size, 1) + off(p.light, 1)) / 2);
}

// --- Where they are ------------------------------------------------------------------------------------------------------

/** The north pole of the Galaxy. */
const NORTH = fromSky(192.8595, 27.1283);
/** Found by how they pull or shine, most of them lean to our line of sight by some angle that nobody knows. */
const SOMEHOW = 62 * RAD;
/**
 * How the orbits of a system lie. `us` points toward the Earth, `node` across our line of sight, and `north` up from there. Nobody knows which
 * way most of them are turned on the sky, so we let them lie along the Galaxy. x, y and z are the axes of the whole system: x toward us, and
 * z up from the orbits.
 */
function axesOf(s) {
  const us = mul(s.dir, -1),
    node = unit(cross(us, NORTH)),
    north = cross(node, us),
    known = s.planets.map(p => p.tilt).filter(t => t !== null).sort((a, b) => a - b);
  s.tilt = known.length ? known[known.length >> 1] : SOMEHOW;
  const x = add(mul(us, Math.sin(s.tilt)), mul(north, Math.cos(s.tilt)));
  return { us, node, north, x, y: mul(node, -1), z: cross(node, x) };
}
/** How far along its way a planet is: its distance, and the angle since it came out of the plane of our sky toward us. */
function along(p, ms) {
  const angle = trueAngle(p.mean + (TAU * (ms - (p.from ?? 0))) / (p.days * DAY), p.ecc);
  return { r: (p.au * (1 - p.ecc ** 2)) / (1 + p.ecc * Math.cos(angle)), at: p.turn + angle };
}
const placed = (p, r, at) => {
  const { us, node, north } = p.system.axes,
    tilt = p.tilt ?? p.system.tilt;
  return add(mul(node, r * Math.cos(at)), mul(add(mul(us, Math.sin(tilt)), mul(north, Math.cos(tilt))), r * Math.sin(at)));
};
/** Where a planet is at a moment, from its star, as its light shows it to us now. */
export function whereIs(p, ms) {
  const { r, at } = along(p, ms);
  return placed(p, r, at);
}
/** Where the two suns of a pair are, from the middle between them. When each passes the other nobody has written down, so that is made up. */
export function pairAt(s, ms) {
  const { days, ecc, au, suns } = s.pair,
    angle = trueAngle((TAU * ms) / (days * DAY), ecc),
    r = (au * (1 - ecc ** 2)) / (1 + ecc * Math.cos(angle)),
    way = add(mul(s.axes.x, Math.cos(angle)), mul(s.axes.y, Math.sin(angle))),
    share = suns[1].mass / (suns[0].mass + suns[1].mass);
  return [mul(way, -r * share), mul(way, r * (1 - share))];
}
/** Its whole path, as so many points, from where it is at a moment. */
export function pathOf(p, n = 180, ms = 0) {
  const from = along(p, ms).at;
  return Array.from({ length: n + 1 }, (_, i) => {
    const at = from - (TAU * i) / n;
    return placed(p, (p.au * (1 - p.ecc ** 2)) / (1 + p.ecc * Math.cos(at - p.turn)), at);
  });
}

// --- Crossing the star ---------------------------------------------------------------------------------------------------

/** The next time that it is right between its star and us, for one that crosses it. Null if nobody knows. */
export const nextCrossing = (p, ms) => (p.crosses && p.passes !== null ? p.passes + Math.ceil((ms - p.passes) / (p.days * DAY)) * p.days * DAY : null);
/** All of those from one moment to another. */
export function crossings(p, from, to, most = 400) {
  const list = [];
  for (let t = nextCrossing(p, from); t !== null && t <= to && list.length < most; t += p.days * DAY) list.push(t);
  return list;
}
/** By how much that time may be off, in ms. What little is wrong with the length of its year adds up. */
export const offBy = (p, ms) => (p.off ? Math.hypot(p.off[0], (p.off[1] * (ms - p.passes)) / (p.days * DAY)) * DAY : null);
/** How wide a planet is next to its star. */
export const share = p => (p.wide * EARTH_KM) / (p.system.star.radius * SUN_R);
/** How long it takes to cross its star, in ms. */
export function crossingTime(p) {
  const { star } = p.system,
    radii = (p.au * AU) / (star.radius * SUN_R),
    way = (1 - p.ecc ** 2) / (1 + p.ecc * Math.sin(p.turn)),
    high = radii * way * Math.cos(p.tilt ?? Math.PI / 2),
    half = Math.sqrt(Math.max((1 + share(p)) ** 2 - high ** 2, 0)),
    slow = Math.sqrt(1 - p.ecc ** 2) / (1 + p.ecc * Math.sin(p.turn));
  return ((p.days * DAY) / Math.PI) * Math.asin(clamp(half / radii, 0, 1)) * slow;
}
/** How much two discs cover each other: one of radius 1 and one of radius k, with their middles d apart. As a share of the first. */
function covered(k, d) {
  if (d >= 1 + k) return 0;
  if (d <= Math.abs(1 - k)) return Math.min(1, k * k);
  const a = Math.acos(clamp((d * d + k * k - 1) / (2 * d * k), -1, 1)),
    b = Math.acos(clamp((d * d + 1 - k * k) / (2 * d), -1, 1));
  return (k * k * a + b - 0.5 * Math.sqrt(Math.max(0, (1 + k - d) * (d + k - 1) * (d - k + 1) * (d + k + 1)))) / Math.PI;
}
/** How much of its star's light a planet takes away from us at a moment, from 0 to 1. A star is brighter in the middle of its face. */
export function dimmed(p, ms) {
  const at = whereIs(p, ms),
    { us } = p.system.axes,
    ahead = dot(at, us);
  if (ahead <= 0) return 0;
  const off = (len(add(at, mul(us, -ahead))) * AU) / (p.system.star.radius * SUN_R),
    k = share(p),
    part = covered(k, off),
    bright = 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - Math.min(off, 1) ** 2));
  return Math.min(1, (part * bright) / 0.85);
}

// --- Pulling its star -----------------------------------------------------------------------------------------------------

/** How fast a planet makes its star move toward us and away again, in meters a second. */
export function wobbleOf(p) {
  if (!p.weight) return 0;
  const mass = p.system.star.mass ?? 1,
    lean = p.least ? 1 : Math.sin(p.tilt ?? p.system.tilt); // the least it can weigh is what it would if we saw its path from the side
  return (28.4329 * (p.weight / JUPITER.weight) * lean) / Math.sqrt(1 - p.ecc ** 2) / Math.cbrt((mass + p.weight / 333000) ** 2 * (p.days / YEAR));
}
/** How fast the star comes toward us at a moment, in meters a second, with all of its planets pulling. */
export const comingAt = (s, ms) =>
  s.planets.reduce((sum, p) => {
    const { at } = along(p, ms);
    return sum - wobbleOf(p) * (Math.cos(at) + p.ecc * Math.cos(p.turn));
  }, 0);

// --- How to show a whole system ------------------------------------------------------------------------------------------

/** Farther apart than this many times, and the inner ones would be lost in the picture next to the outer ones. */
const ROOM = 13;
/** By what power distances are pulled together, so that all of a system fits in one picture. 1 leaves them as they are. */
export function squeezeOf(s) {
  const wide = s.planets.at(-1).au / s.planets[0].au;
  return wide > ROOM ? Math.log(ROOM) / Math.log(wide) : 1;
}
/** Speeds that are easy to say, in seconds of time there for each second of ours. */
export const PACES = [
  [60, '1 minute'],
  [600, '10 minutes'],
  [3600, '1 hour'],
  [3 * 3600, '3 hours'],
  [6 * 3600, '6 hours'],
  [12 * 3600, '12 hours'],
  [86400, '1 day'],
  [3 * 86400, '3 days'],
  [7 * 86400, '1 week'],
  [30.44 * 86400, '1 month'],
  [91.3 * 86400, '3 months'],
  [YEAR * 86400, '1 year'],
  [5 * YEAR * 86400, '5 years'],
  [25 * YEAR * 86400, '25 years'],
  [100 * YEAR * 86400, '100 years'],
  [1000 * YEAR * 86400, '1,000 years'],
];
/** The pace at which the innermost planet takes about this many seconds to go around. */
export function paceFor(s, seconds = 9) {
  const want = (s.planets[0].days * 86400) / seconds;
  return PACES.reduce((best, p) => (Math.abs(Math.log(p[0] / want)) < Math.abs(Math.log(best[0] / want)) ? p : best))[0];
}
