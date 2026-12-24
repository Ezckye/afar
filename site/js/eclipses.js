// Eclipses: when the next ones are, and what they look like from any place on Earth.
//
// For an eclipse of the Sun, picture a flat screen through the middle of the Earth, facing the Sun. The Moon's shadow slides across it
// in almost a straight line, so a few numbers describe the whole event: where the middle of the shadow is, how wide it is, and how the
// Earth turns behind it. Friedrich Bessel thought of this in 1829, and it is still how eclipses are worked out.
import { SearchGlobalSolarEclipse, NextGlobalSolarEclipse, SearchLunarEclipse, NextLunarEclipse } from './vendor/astronomy.js';
import { C, EARTH_R, EARTH_F, earth, moon, earthTurn } from './astro.js';
import { RAD, DEG, TAU, apply, transpose, sub, mul, dot, len, unit, cross, clamp, angle } from './math.js';

const MIN = 6e4,
  HOUR = 36e5,
  E2 = EARTH_F * (2 - EARTH_F);
/**
 * Sizes for working out shadows, in km. The Sun shines on through valleys along the Moon's edge, so the Moon covers it a little less well
 * than its true size would. These are the ones NASA uses.
 */
const SUN = 696000,
  MOON = 0.2725076 * EARTH_R,
  MOON_FULL = 0.272281 * EARTH_R;

/** How much of the Sun is left uncovered, from 0 to 1. `moon` is how wide the Moon looks if the Sun is 1, and `apart` how far their middles are. */
export function leftOf(moon, apart) {
  if (apart >= 1 + moon) return 1;
  if (apart <= Math.abs(1 - moon)) return moon >= 1 ? 0 : 1 - moon * moon;
  const a = Math.acos(clamp((apart * apart + 1 - moon * moon) / (2 * apart), -1, 1)),
    b = Math.acos(clamp((apart * apart + moon * moon - 1) / (2 * apart * moon), -1, 1)),
    covered = a - Math.sin(a) * Math.cos(a) + moon * moon * (b - Math.sin(b) * Math.cos(b));
  return 1 - covered / Math.PI;
}

/** The Moon seen from Earth's middle when it threw the shadow that lands at `ms`, a little over a second before. */
const casting = ms => {
  const home = earth(ms);
  return sub(moon(ms - (len(sub(moon(ms), home)) / C) * 1000), home);
};

/** Bessel's numbers at one moment, in km and radians. The screen's axes point east and north. */
function screenAt(ms) {
  const level = transpose(earthTurn(ms)),
    m = apply(level, casting(ms)),
    s = apply(level, earth(ms).map(v => -v)),
    away = sub(s, m),
    far = len(away),
    z = away.map(v => v / far),
    lon = Math.atan2(z[1], z[0]),
    x = [-Math.sin(lon), Math.cos(lon), 0],
    ahead = dot(m, z);
  return [
    dot(m, x), // where the middle of the shadow is, east
    dot(m, cross(z, x)), // and north
    Math.asin(z[2]), // how far north the Sun stands
    lon, // the longitude it stands over
    MOON + (ahead * (SUN + MOON)) / far, // the reach of the half-shadow on the screen
    MOON_FULL - (ahead * (SUN - MOON_FULL)) / far, // and of the full one. Below 0 the Moon is too small to cover the Sun
    (SUN + MOON) / far, // how much the half-shadow narrows toward the Moon
    (SUN - MOON_FULL) / far, // and how much the full one widens
  ];
}

/** Four points make a smooth curve (Lagrange's), good to a few meters over the six hours that an eclipse can take. */
const KNOTS = [-3.6, -1.2, 1.2, 3.6];
const WEIGHTS = KNOTS.map((a, i) => KNOTS.reduce((p, b, j) => (i === j ? p : p * (a - b)), 1));
/** The screen through an eclipse that peaks at `peak`, as a quick function of time. */
function screenOf(peak) {
  const at = KNOTS.map(h => screenAt(peak + h * HOUR));
  for (let i = 1; i < 4; i++) while (at[i][3] > at[i - 1][3]) at[i][3] -= TAU; // the Sun only ever moves west
  return ms => {
    const h = (ms - peak) / HOUR,
      share = KNOTS.map((_, i) => KNOTS.reduce((p, b, j) => (i === j ? p : p * (h - b)), 1) / WEIGHTS[i]);
    return at[0].map((_, k) => share.reduce((sum, w, i) => sum + w * at[i][k], 0));
  };
}

/** A place on the ground, in km from Earth's middle: out from the axis, and up along it. */
function stand(lat, height = 0) {
  const s = Math.sin(lat * RAD),
    c = Math.cos(lat * RAD),
    n = EARTH_R / Math.sqrt(1 - E2 * s * s);
  return [(n + height) * c, (n * (1 - E2) + height) * s];
}
/** How the shadow lies around a place: how far off its middle is, how wide both shadows are there, and how high the Sun stands. */
function around(screen, [out, up], lon, ms) {
  const [x, y, d, west, wide, full, narrows, widens] = screen(ms),
    turned = lon * RAD - west,
    [sd, cd] = [Math.sin(d), Math.cos(d)],
    c = out * Math.cos(turned),
    high = up * sd + c * cd; // above the screen, on the Sun's side
  return { u: x - out * Math.sin(turned), v: y - (up * cd - c * sd), wide: wide - high * narrows, full: full + high * widens, high };
}

/** The moment when the middle of the shadow comes closest to a place. `look` finds the shadow from there, and `from` is a first guess. */
function closest(look, from, rounds = 8) {
  const pace = ms => {
    const [a, b] = [look(ms - MIN / 2), look(ms + MIN / 2)];
    return [b.u - a.u, b.v - a.v]; // how fast the shadow moves over the place, in km a minute
  };
  let best = from;
  for (let i = 0; i < rounds; i++) {
    const { u, v } = look(best),
      [du, dv] = pace(best),
      step = (u * du + v * dv) / (du * du + dv * dv);
    best -= clamp(step, -60, 60) * MIN;
    if (Math.abs(step) < 1e-4) break;
  }
  const at = look(best);
  return { best, at, off: Math.hypot(at.u, at.v), pace };
}

/** What someone at a place sees. All times are in ms. Null if the Moon misses the Sun there, or if the Sun is down all the while. */
function seenFrom({ screen, peak }, { lat, lon }) {
  const here = stand(lat),
    look = ms => around(screen, here, lon, ms),
    { best, at, off, pace } = closest(look, peak);
  if (off >= at.wide) return null;
  const speed = Math.hypot(...pace(best));
  /** When the edge of a shadow comes and goes. */
  const edges = which => {
    const reach = Math.abs(at[which]);
    if (off >= reach) return null;
    return [-1, 1].map(way => {
      let ms = best + (way * Math.sqrt(reach * reach - off * off) * MIN) / speed;
      for (let i = 0; i < 6; i++) {
        const { u, v, [which]: r } = look(ms),
          [du, dv] = pace(ms),
          m = Math.hypot(u, v);
        ms += clamp(((Math.abs(r) - m) / ((u * du + v * dv) / m || way * speed)) * MIN, -10 * MIN, 10 * MIN);
      }
      return ms;
    });
  };
  const part = edges('wide'),
    whole = edges('full'),
    up = part.map(ms => look(ms).high > 0),
    size = (at.wide + at.full) / (at.wide - at.full), // how wide the Moon looks if the Sun is 1
    /** How much of the Sun is covered at any moment, from 0 to 1. */
    covered = ms => {
      const { u, v, wide, full } = look(ms);
      return 1 - leftOf((wide + full) / (wide - full), (2 * Math.hypot(u, v)) / (wide - full));
    };
  if (at.high <= 0 && !up[0] && !up[1]) return null;
  return {
    start: part[0],
    end: part[1],
    best,
    /** The Moon is all inside the Sun's edge, or the Sun all behind the Moon: from when to when. */
    whole: whole && { start: whole[0], end: whole[1], ring: at.full < 0, seconds: (whole[1] - whole[0]) / 1000 },
    covered: covered(best),
    coveredAt: covered,
    size,
    up: at.high > 0, // is the Sun above the horizon at the best moment
    rises: !up[0],
    sets: !up[1],
  };
}

/** The spot of the ground that a line toward the Sun through a point of the screen comes out of, or null if it misses the Earth. */
function groundUnder([x, y, d, west], onto = [0, 0]) {
  const [sd, cd] = [Math.sin(d), Math.cos(d)],
    [a, b] = [x + onto[0], y + onto[1]],
    k = 1 / (1 - EARTH_F) ** 2,
    // A point h above the screen lies at (across, a) from the axis and `up` along it. Solve for the h that is on the surface.
    q = cd * cd + k * sd * sd,
    p = b * sd * cd * (k - 1),
    r = a * a + b * b * (sd * sd + k * cd * cd) - EARTH_R ** 2,
    inside = p * p - q * r;
  if (inside < 0) return null;
  const h = (-p + Math.sqrt(inside)) / q,
    across = h * cd - b * sd,
    up = b * cd + h * sd,
    lon = ((((west + Math.atan2(a, across)) * DEG + 540) % 360) + 360) % 360;
  return { lat: Math.atan2(up, (1 - E2) * Math.hypot(a, across)) * DEG, lon: lon - 180, high: h };
}

/** The same, or if it misses, the spot that comes closest. The Sun is on the horizon there. */
function groundNear([x, y, ...rest]) {
  let [low, high] = [0, 1];
  const at = k => groundUnder([x * k, y * k, ...rest]);
  if (at(1)) return at(1);
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (at(middle)) low = middle;
    else high = middle;
  }
  return at(low);
}

/** Go `km` from a place, in a direction in degrees from north. Near enough for the width of a shadow. */
export function onward({ lat, lon }, bearing, km) {
  const a = km / 6371,
    [sl, cl, sb, cb] = [Math.sin(lat * RAD), Math.cos(lat * RAD), Math.sin(bearing * RAD), Math.cos(bearing * RAD)],
    to = Math.asin(clamp(sl * Math.cos(a) + cl * Math.sin(a) * cb, -1, 1));
  return { lat: to * DEG, lon: lon + Math.atan2(sb * Math.sin(a) * cl, Math.cos(a) - sl * Math.sin(to)) * DEG };
}
const bearingTo = (a, b) => {
  const [p, q, d] = [a.lat * RAD, b.lat * RAD, (b.lon - a.lon) * RAD];
  return Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) * DEG;
};

/**
 * The strip of ground that the full shadow passes over: its middle line and both edges, as [{ ms, lat, lon }]. Null if it misses the Earth.
 * `n` is how many points to work out.
 */
function trackOf({ screen, peak }, n = 160) {
  const on = ms => groundUnder(screen(ms));
  if (!on(peak)) return null;
  /** The moment, before or after the peak, when the middle of the shadow comes onto the Earth or leaves it. */
  const [start, end] = [-1, 1].map(way => {
    let [low, high] = [0, 3.4 * HOUR];
    while (high - low > 500) {
      const middle = (low + high) / 2;
      if (on(peak + way * middle)) low = middle;
      else high = middle;
    }
    return peak + way * low;
  });
  const line = [];
  for (let i = 0; i <= n; i++) {
    const t = (1 - Math.cos((Math.PI * i) / n)) / 2, // closer together at the ends, where the shadow races
      ms = start + (end - start) * t;
    line.push({ ms, ...on(ms) });
  }
  /** The edge on the left (-1) or right (1) of the way the shadow goes: step aside until it only just touches. */
  const edge = side =>
    line.map((p, i) => {
      const across = bearingTo(line[Math.max(0, i - 1)], line[Math.min(n, i + 1)]) + side * 90;
      let km = 80,
        there;
      for (let k = 0; k < 4; k++) {
        there = onward(p, across, km);
        const here = stand(there.lat),
          { at, off } = closest(ms => around(screen, here, there.lon, ms), p.ms, 3);
        km = clamp(km * clamp(Math.abs(at.full) / Math.max(off, 1), 0.2, 4), 1, 900);
      }
      return { ms: p.ms, ...there, km };
    });
  let edges;
  return {
    start,
    end,
    line,
    edges: () => (edges ??= [edge(-1), edge(1)]),
    /** How wide the strip is where the eclipse is greatest, in km. */
    wide() {
      const i = line.findIndex(p => p.ms >= peak);
      return this.edges()[0][i].km + this.edges()[1][i].km;
    },
    /** Where the middle of the shadow is at a moment. Before and after, where it comes on and goes off. */
    at: ms => on(clamp(ms, start, end)),
  };
}

const keyOf = ms => new Date(ms).toISOString().slice(0, 10);
/** An eclipse of the Sun from what the search found. Its path takes longer to work out, so that waits until someone asks. */
function solar(found) {
  const peak = +found.peak.date,
    screen = screenOf(peak),
    deepest = groundNear(screen(peak)),
    e = { kind: 'sun', key: keyOf(peak), peak, screen, deepest };
  let track, span;
  /** What someone at a place sees of it. */
  e.from = place => seenFrom(e, place);
  /** Where the full shadow goes. */
  e.track = () => (track ??= trackOf(e));
  const { whole: all, covered } = e.from(deepest);
  e.type = all ? (all.ring ? 'ring' : 'total') : 'partial';
  e.seconds = all?.seconds ?? 0; // how long that lasts where it is deepest
  e.covered = covered;
  /** From when to when the half-shadow touches the Earth. */
  e.span = () => {
    if (span) return span;
    // The shadow touches the Earth when its edge comes within one Earth's radius of the middle of the screen.
    const gap = ms => {
      const [x, y, d, , wide] = screen(ms);
      return Math.hypot(x, y / (1 - EARTH_F * Math.cos(d) ** 2)) - wide - EARTH_R;
    };
    span = [-1, 1].map(way => {
      let [low, high] = [0, 3.6 * HOUR];
      while (high - low > 1000) {
        const middle = (low + high) / 2;
        if (gap(peak + way * middle) < 0) low = middle;
        else high = middle;
      }
      return peak + way * low;
    });
    return span;
  };
  return e;
}

/** An eclipse of the Moon. It looks the same from everywhere the Moon is up. Null if only the half-shadow falls on it, which nobody would notice. */
function lunar(found) {
  if (found.kind === 'penumbral') return null;
  const peak = +found.peak.date,
    span = minutes => (minutes > 0 ? [peak - minutes * MIN, peak + minutes * MIN] : null);
  return {
    kind: 'moon',
    key: keyOf(peak),
    peak,
    type: found.kind,
    covered: found.obscuration,
    /** From when to when the Moon is in the half-shadow, partly in the full shadow, and all the way in it. */
    span: () => span(found.sd_penum),
    part: span(found.sd_partial),
    whole: span(found.sd_total),
  };
}

/** The next eclipses after `from`, soonest first. */
export function eclipsesAfter(from, count) {
  const list = [];
  let s = SearchGlobalSolarEclipse(new Date(from)),
    m = SearchLunarEclipse(new Date(from));
  while (list.length < count) {
    if (s.peak.ut < m.peak.ut) {
      list.push(solar(s));
      s = NextGlobalSolarEclipse(s.peak);
    } else {
      if (lunar(m)) list.push(lunar(m));
      m = NextLunarEclipse(m.peak);
    }
  }
  return list;
}
/** The eclipse that peaks on a day, written like 2027-08-02, or null. The day is Greenwich's. */
export function eclipseOn(day) {
  const from = /^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(day + 'T00:00Z') : NaN;
  if (!(from > Date.parse('1800-01-01') && from < Date.parse('2200-01-01'))) return null;
  for (const e of [solar(SearchGlobalSolarEclipse(new Date(from))), lunar(SearchLunarEclipse(new Date(from)))]) if (e?.key === day) return e;
  return null;
}

/** The Sun and the Moon as someone at `site` sees them: the ways there, how wide the Sun is in radians, how wide the Moon is next to it, and how much of the Sun is left. */
export function sunAndMoon(site, ms) {
  const toSun = unit(mul(site, -1)),
    there = sub(moon(ms - (len(sub(moon(ms), site)) / C) * 1000), site),
    toMoon = unit(there),
    wide = Math.asin(SUN / len(site)),
    size = Math.asin(MOON_FULL / len(there)) / wide;
  return { toSun, toMoon, wide, size, left: leftOf(size, angle(toSun, toMoon) / wide) };
}
/**
 * How bright the sky is during an eclipse: overhead, and low down toward eight points of the compass. That is lit by the Sun as it is seen
 * from places hundreds of kilometers away. Null when there is no eclipse. Eyes get used to the dark, so it only looks dark near the end.
 */
export function skyLight(place, ms, siteOf) {
  const here = sunAndMoon(siteOf(place, ms), ms);
  if (angle(here.toSun, here.toMoon) > 0.05) return null;
  const eyes = left => left ** 0.28,
    around = Array.from({ length: 8 }, (_, i) => {
      const far = [150, 300, 450].map(km => sunAndMoon(siteOf(onward(place, i * 45, km), ms), ms).left);
      return eyes((far[0] + far[1] + far[2]) / 3);
    });
  return around.every(l => l === 1) && here.left === 1 ? null : { ...here, overhead: eyes(here.left), around };
}
