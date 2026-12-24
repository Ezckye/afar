// Rockets: who launches what, from where and when, which way it flies, and who could see it go.
import { EARTH_R, bodyTurn, compass, ground, planet } from './astro.js';
import { DEG, RAD, add, apply, clamp, cross, dot, len, mul, spin, sub, transpose, unit } from './math.js';

const MIN = 6e4,
  DAY = 864e5,
  R = 6371;

/* ---------- The list ---------- */

/** What the numbers of a launch's state mean. The rest are still to come, more or less certain. */
export const GO = 1,
  VAGUE = 2,
  WELL = 3,
  FAILED = 4,
  HELD = 5,
  FLYING = 6,
  PARTLY = 7,
  LIKELY = 8,
  DEPLOYED = 9;
const OVER = new Set([WELL, FAILED, FLYING, PARTLY, DEPLOYED]);
/** How well its time is known: to the minute, about to the hour, or only the day, the month and so on. */
const EXACT = new Set(['SEC', 'MIN']),
  TIMED = new Set(['SEC', 'MIN', 'HR']);
const marked = l => Object.assign(l, { over: OVER.has(l.status), exact: EXACT.has(l.sure), timed: TIMED.has(l.sure) });

/** How far apart two places are over the ground, in km. */
export const apart = (a, b) => R * Math.acos(clamp(dot(compass(a.lat, a.lon).up, compass(b.lat, b.lon).up), -1, 1));

/**
 * The file as a list of launches, each with its rocket, its pad and its spaceport. `ports` are the spaceports we know: { key, lat, lon }. A pad
 * belongs to the nearest of them, if that is not far, and otherwise it makes a spaceport of its own. `early` are the launches before those, with
 * just enough to tell which way they went.
 */
export function liftoffsFrom({ at, rockets, pads, places, companies, launches, before = [] }, ports) {
  const found = new Map(),
    portOf = id => {
      if (found.has(id)) return found.get(id);
      const pad = pads[id],
        place = places[pad.at],
        near = ports.map(p => [p, apart(p, pad)]).sort((a, b) => a[1] - b[1])[0],
        // A ship can be anywhere, and so can an island, so they may be farther from where we have them.
        port = near && near[1] < (near[0].wide ?? 60) ? near[0] : { key: `place-${pad.at}`, name: place.name.split(',')[0], lat: pad.lat, lon: pad.lon, country: place.country, stranger: true };
      found.set(id, port);
      return port;
    };
  return {
    at: Date.parse(at),
    list: launches.map(l =>
      marked({
        ...l,
        rocketId: l.rocket,
        rocket: rockets[l.rocket],
        pad: pads[l.pad],
        port: portOf(l.pad),
        zone: places[pads[l.pad].at].zone,
        flown: places[pads[l.pad].at].flown,
        by: companies[l.by],
      }),
    ),
    early: before.map(([name, number, at, rocketId, pad, orbit]) => ({ name, number, at, rocketId, pad: pads[pad], port: portOf(pad), orbit, over: true })),
  };
}
/** Times change until the last minute. Take over what the library says now, and tell whether that is news. `results` are its own words. */
export function freshen(list, results) {
  let news = false;
  for (const { id, net, status, net_precision: sure, failreason: why } of results) {
    const l = list.find(l => l.id === id),
      now = { at: Date.parse(net), status: status?.id, sure: sure?.abbrev };
    if (!l || !now.at || !now.status || Object.entries(now).every(([key, value]) => l[key] === value)) continue;
    marked(Object.assign(l, now, why && { why }));
    news = true;
  }
  if (news) list.sort((a, b) => a.at - b.at);
  return news;
}
/** The next one with a time of day to count down to, and those after it. One stays the next until half an hour after its time. */
export const ahead = (list, now) => list.filter(l => !l.over && l.at > now - 30 * MIN);
export const behind = (list, now) => list.filter(l => l.over && l.at <= now + 30 * MIN).reverse();
export const nextOf = (list, now) => ahead(list, now).find(l => l.timed) ?? null;

const QUARTERS = { Q1: 'January and March', Q2: 'April and June', Q3: 'July and September', Q4: 'October and December' },
  HALVES = { H1: 'first', H2: 'second' };
/**
 * When it is, as well as anyone knows: "tonight at 9:30 PM", "tomorrow at about …", "on Mon, Jan 4", "in January 2027", "between April and June
 * 2027". `clock` writes times as they are for the visitor. Without a time of day it is a day in Greenwich, which `utc` writes.
 */
export function whenOf({ at, sure, exact, timed }, clock, utc, now = Date.now()) {
  const year = new Date(at).getUTCFullYear();
  if (exact) return clock.soon(at, now);
  if (timed) return clock.soon(at, now).replace(' at ', ' at about ');
  if (['AM', 'PM', 'DAY'].includes(sure)) return `on ${utc.date(at)}`;
  if (sure === 'WK') return `in the week of ${utc.short(at)}`;
  if (QUARTERS[sure]) return `between ${QUARTERS[sure]} ${year}`;
  if (HALVES[sure]) return `in the ${HALVES[sure]} half of ${year}`;
  if (sure === 'Y' || sure === 'FY') return `in ${year}`;
  return sure === 'DEC' ? 'in a few years' : `in ${utc.month(at)}`;
}
/** How long until then, or since then: { days, hours, minutes, seconds }. */
export function countdown(at, now) {
  const s = Math.floor(Math.abs(at - now) / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}
/** The same as on a clock: "9:21:14", "0:04:30". */
export const ticking = (at, now) => {
  const { days, hours, minutes, seconds } = countdown(at, now);
  return [days * 24 + hours, String(minutes).padStart(2, '0'), String(seconds).padStart(2, '0')].join(':');
};

/** What comes before the number of a series: "Starlink Group 15-21" and "Starlink Group 15-19" are of one kind, and so is "SatNet LEO Group 32". */
export const seriesOf = name =>
  name
    .replace(/\(.*?\)/g, '')
    .replace(/[-#]?\b\d+[a-z]?\b.*$/i, m => (/^\d+-\d+/.test(m) ? m.split('-')[0] : ''))
    .replace(/\b(TBD|Unknown Payload|Group)\b\??/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/* ---------- Which way ---------- */

const turnOfDay = ms => {
  const x = apply(bodyTurn('earth', ms), [1, 0, 0]);
  return Math.atan2(x[1], x[0]) * DEG;
};
const wrap = a => ((a + 540) % 360) - 180;
/** How many degrees a day the plane of an orbit turns, because the Earth is thicker at its middle. */
const drift = (tilt, n, e) => {
  const a = (398600.4418 / ((n * 2 * Math.PI) / 86400) ** 2) ** (1 / 3);
  return (-9.9641 * Math.cos(tilt * RAD) * (EARTH_R / a) ** 3.5) / (1 - e * e) ** 2;
};
/**
 * The two ways from a place into an orbit that leans by `tilt` degrees: up toward the north, or down toward the south, as { node, azimuth }.
 * `node` is where that orbit crosses the equator going north, in degrees from the place, and `azimuth` counts over the turning ground.
 */
export function waysInto(tilt, lat) {
  const reach = Math.min(Math.abs(lat), 90 - 1e-6),
    lean = clamp(tilt, reach, 180 - reach), // nobody can go straight into an orbit that does not come over the place
    u = Math.asin(clamp(Math.sin(lat * RAD) / Math.sin(lean * RAD), -1, 1)) * DEG;
  return [u, 180 - u].map((along, down) => {
    const node = -Math.atan2(Math.cos(lean * RAD) * Math.sin(along * RAD), Math.cos(along * RAD)) * DEG,
      east = clamp(Math.cos(lean * RAD) / Math.cos(lat * RAD), -1, 1),
      north = Math.sqrt(1 - east * east) * (down ? -1 : 1),
      azimuth = (Math.atan2(7.8 * east - 0.4651 * Math.cos(lat * RAD), 7.8 * north) * DEG + 360) % 360;
    return { node, azimuth, tilt: lean, down: !!down };
  });
}
const groups = new WeakMap();
/** The satellites of each launch, by its number: their places in the list. */
export function fromLaunch(number, satellites) {
  if (!groups.has(satellites)) {
    const all = new Map();
    satellites.intl.forEach((name, k) => {
      const launch = name.match(/^\d{4}-\d{3}/)?.[0];
      if (launch) (all.get(launch) ?? all.set(launch, []).get(launch)).push(k);
    });
    groups.set(satellites, all);
  }
  return groups.get(satellites).get(number) ?? [];
}
/**
 * Which way a rocket went, from the orbits of what it left up there: { azimuth, tilt, count }. An orbit keeps its place among the stars but for
 * a slow turn that we can undo, so we know where it was when the rocket left, and which way it came over the pad. Null if they can't tell.
 */
export function wentWhere({ number, at, pad }, satellites) {
  if (!number || !satellites) return null;
  const { i: tilts, node, n, e, epoch, epoch0 } = satellites,
    start = Date.parse(epoch0),
    here = pad.lon + turnOfDay(at),
    votes = [],
    left = fromLaunch(number, satellites),
    count = left.length;
  for (const k of left) {
    if (n[k] < 11 || e[k] > 0.05) continue; // those far up have moved on from the orbit that they were left in
    const days = start / DAY + epoch[k] - at / DAY,
      then = node[k] - drift(tilts[k], n[k], e[k]) * days,
      ways = waysInto(tilts[k], pad.lat).map(way => ({ ...way, off: Math.abs(wrap(then - here - way.node)) }));
    ways.sort((a, b) => a.off - b.off);
    if (ways[0].off < 40 && ways[1].off > ways[0].off + 30) votes.push(ways[0]);
    else if (Math.abs(ways[0].azimuth - ways[1].azimuth) < 25) votes.push({ ...ways[0], azimuth: (ways[0].azimuth + ways[1].azimuth) / 2 });
  }
  if (!votes.length) return count ? { azimuth: null, tilt: null, count } : null;
  const south = votes.filter(v => v.down).length > votes.length / 2,
    same = votes.filter(v => v.down === south).sort((a, b) => a.tilt - b.tilt);
  return { ...same[same.length >> 1], count };
}
/** Orbits that a rocket reaches by flying east, where the spin of the Earth helps it most. */
const EASTWARD = new Set(['GTO', 'GEO', 'Direct-GEO', 'TLI', 'LO', 'Lunar', 'Helio-N/A', 'Helio.', 'Mars', 'L1', 'L2']);
/**
 * Which way a launch goes, as { azimuth, tilt, how, like }. `how` says how we know: 'seen' from its own satellites, 'series' from others of its
 * kind that went before it, 'place' from others that left the same spaceport for the same kind of orbit, 'east' because of where it is going, or
 * 'rocket' from others like it that left from there. `list` has the launches before it, oldest first. Null if we can't tell.
 */
export function wayOf(l, list, satellites) {
  const own = wentWhere(l, satellites);
  if (own?.azimuth) return { ...own, how: 'seen' };
  const kind = seriesOf(l.name),
    before = list.filter(o => o !== l && o.over && o.at < l.at && o.port === l.port).reverse(),
    agreed = group => {
      const ways = group.slice(0, 12).flatMap(o => wentWhere(o, satellites)?.azimuth ? [wentWhere(o, satellites)] : []);
      if (!ways.length) return null;
      const [first] = ways,
        same = ways.filter(w => Math.abs(wrap(w.azimuth - first.azimuth)) < 12);
      return same.length > ways.length * 0.75 ? { ...first, like: same.length } : null;
    };
  const series = kind.length > 3 && agreed(before.filter(o => seriesOf(o.name) === kind));
  if (series) return { ...series, how: 'series' };
  if (l.orbit && l.orbit !== 'LEO') {
    const alike = agreed(before.filter(o => o.orbit === l.orbit));
    if (alike?.like > 1) return { ...alike, how: 'place' };
  }
  if (EASTWARD.has(l.orbit)) return { ...waysInto(Math.abs(l.pad.lat) + 0.01, l.pad.lat)[0], how: 'east' };
  const same = !l.over && agreed(before.filter(o => o.rocketId === l.rocketId));
  return same?.like > 1 ? { ...same, how: 'rocket' } : null;
}

/* ---------- On its way up ---------- */

/**
 * How a rocket climbs. It is fitted to what the webcasts of Falcon 9 show, and stretched to the times of other rockets: `cut` and `there` are
 * when the first engines and the last ones stop, in seconds, `break` how high the first stage gets by then, and `high` how high the orbit is.
 */
export const CLIMB = { cut: 147, there: 520, break: 66, fast: 2.22, high: 160, end: 7.55 };
export function climbOf(own = {}) {
  const c = { ...CLIMB, ...own },
    up = (c.break * 2.4) / c.cut, // how fast it rises when the first stage stops
    height = t => {
      if (t <= 0) return 0;
      if (t < c.cut) return c.break * (t / c.cut) ** 2.4;
      if (t >= c.there) return c.high;
      const s = t - c.cut,
        long = c.there - c.cut,
        u = s / long;
      return c.break * (1 + 2 * u) * (1 - u) ** 2 + c.high * u * u * (3 - 2 * u) + up * long * u * (1 - u) ** 2;
    },
    speed = t => {
      if (t <= 0) return 0;
      if (t < c.cut) return c.fast * (t / c.cut) ** 2.3;
      return c.fast + (c.end - c.fast) * Math.min(1, (t - c.cut) / (c.there - c.cut)) ** 1.75;
    },
    // How far it has gone over the ground, added up second by second.
    far = [0];
  for (let t = 1; t <= c.there + 1; t++) {
    const v = speed(t - 0.5),
      rise = height(t) - height(t - 1);
    far.push(far[t - 1] + Math.sqrt(Math.max(0, v * v - rise * rise)) / (1 + height(t - 0.5) / R));
  }
  return {
    ...c,
    height,
    speed,
    /** In km over the ground. After the engines stop it goes on at the same speed. */
    far(t) {
      if (t <= 0) return 0;
      if (t >= c.there) return far[Math.floor(c.there)] + (c.end / (1 + c.high / R)) * (t - Math.floor(c.there));
      const i = Math.floor(t);
      return far[i] + (far[i + 1] - far[i]) * (t - i);
    },
  };
}
/** Where it is so many seconds after it left, in km from the middle of the Earth, along the Earth's own axes. */
export function placeAt(climb, pad, azimuth, t) {
  const { up, east, north } = compass(pad.lat, pad.lon),
    way = add(mul(north, Math.cos(azimuth * RAD)), mul(east, Math.sin(azimuth * RAD)));
  return mul(spin(up, cross(up, way), climb.far(t) / R), R + climb.height(t));
}

/* ---------- Could you see it ---------- */

const sunAt = ms => apply(transpose(bodyTurn('earth', ms)), unit(mul(planet('earth', ms), -1)));
/** Whether the Sun shines on something at `p`, in km from the middle of the Earth. */
const inSunlight = (p, sun) => {
  const along = dot(p, sun);
  return along > 0 || len(sub(p, mul(sun, along))) > R + 12;
};
/**
 * What someone at `place` could see of a launch: { first, last, best: { t, az, el, km }, dark, lit }, with times in seconds after it left. `dark`
 * is whether the sky there is dark enough for its flame, and `lit` whether the Sun shines on its exhaust meanwhile, high above a dark ground.
 * Null if it stays below the horizon. Haze hides what is lower than `least` degrees.
 */
export function seenFrom(place, l, azimuth, climb, least = 3) {
  const eye = mul(unit(ground(place.lat, place.lon)), R),
    { up, east, north } = compass(place.lat, place.lon),
    sun = sunAt(l.at + 3 * MIN),
    seen = [];
  for (let t = 4; t <= climb.there; t += 4) {
    const p = placeAt(climb, l.pad, azimuth, t),
      v = sub(p, eye),
      km = len(v),
      el = Math.asin(clamp(dot(v, up) / km, -1, 1)) * DEG;
    if (el > least) seen.push({ t, el, km, az: (Math.atan2(dot(v, east), dot(v, north)) * DEG + 360) % 360, lit: inSunlight(p, sun) });
  }
  if (!seen.length) return null;
  const best = seen.reduce((a, b) => (b.el > a.el ? b : a)),
    high = Math.asin(clamp(dot(up, sun), -1, 1)) * DEG;
  return { first: seen[0], last: seen.at(-1), best, dark: high < -5, day: high > -1, lit: high < -5 && seen.some(s => s.lit && s.t > 100), least: Math.min(...seen.map(s => s.km)) };
}
/**
 * Whether the Sun will shine on its exhaust while it is still night, or night again, around the pad. Then it glows in the dark sky, wider than the
 * full Moon, and people take it for a jellyfish or something stranger. It takes a Sun between about 4 and 18 degrees below the horizon.
 */
export function glows(l, azimuth, climb) {
  const sun = sunAt(l.at + 3 * MIN),
    high = Math.asin(clamp(dot(compass(l.pad.lat, l.pad.lon).up, sun), -1, 1)) * DEG;
  if (high > -4 || high < -18) return false;
  return [150, 200, 250, 300].some(t => t < climb.there && inSunlight(placeAt(climb, l.pad, azimuth ?? 90, t), sun));
}
