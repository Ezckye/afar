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

/* ---------- Where to watch it ---------- */

/**
 * The kinds of videos that are for watching a launch, by their numbers in the library, and the better ones first: the company's own webcast, a
 * copy of it that the company shows elsewhere, those of others, copies that others show, a technical one, and a camera that always runs.
 * https://ll.thespacedevs.com/2.3.0/config/vidurl_types/
 */
const OWN = 1,
  OWN_COPY = 2,
  OTHER = 3,
  COPY = 4,
  TECHNICAL = 5,
  ALWAYS = 7,
  SHOWS = [OWN, OWN_COPY, OTHER, COPY, TECHNICAL, ALWAYS],
  SITE = /^(x|twitter|youtube|twitch|facebook)$/i; // where a video is, which the library sometimes has in place of who shows it
export const isOwn = v => v.kind <= OWN_COPY;
export const isCopy = v => v.kind === COPY;
export const isTechnical = v => v.kind === TECHNICAL;
export const isAlways = v => v.kind === ALWAYS;
/**
 * The webcasts of a launch, from what the library says about it: { url, kind, by, tongue, from, to, on }. Whatever it doesn't say is left out. A
 * copy only counts if there is nothing better on the same site, and the last two kinds only if there is nothing else at all.
 */
export function webcastsOf({ vid_urls: own, mission }, most = 4) {
  const seen = new Set(),
    all = [...(own ?? []), ...(mission?.vid_urls ?? [])]
      .filter(({ url, type }) => SHOWS.includes(type?.id) && /^https?:\/\/[^/]/.test(url) && !seen.has(url) && seen.add(url))
      .sort((a, b) => SHOWS.indexOf(a.type.id) - SHOWS.indexOf(b.type.id) || (b.priority ?? 0) - (a.priority ?? 0)),
    good = all.filter(v => v.type.id <= OTHER),
    site = v => new URL(v.url).hostname,
    copies = all.filter(v => v.type.id === COPY && !good.some(g => site(g) === site(v)));
  return (good.length || copies.length ? [...good, ...copies] : all)
    .slice(0, most)
    .map(({ url, type, publisher, language, start_time: from, end_time: to, live }) => ({
      url: url.replace(/^http:/, 'https:'),
      kind: type.id,
      ...(publisher && !SITE.test(publisher) && { by: publisher }),
      ...(language && language.code !== 'en' && { tongue: language.name }),
      ...(from && { from: Date.parse(from) }),
      ...(to && { to: Date.parse(to) }),
      ...(live && { on: true }),
    }));
}
/**
 * Whether one of them is running, as far as we can tell: somebody has said so today, or it was to begin before now. Many were set up for an
 * earlier day on which nothing left, so its times only count around the launch.
 */
export function onAir(v, l, now) {
  if (v.kind === ALWAYS) return true;
  if (now > l.at + 75 * MIN || now < l.at - 6 * 60 * MIN || now >= v.to) return false;
  return !!v.on || (v.from > l.at - 6 * 60 * MIN && now >= v.from);
}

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
 * when the first engines and the last ones stop, in seconds, `break` how high the first stage gets by then, and how `fast`, in km and km/s.
 * `high` is how high the orbit is, `end` how fast it goes there, `push` how fast it picks up speed at first, and `steep` how
 * many degrees above the horizon it is still heading at `cut`. If its engines do not burn all
 * the way from `cut` to `there`, `burns` says when they do, and how much speed each time adds: [from, till, km/s].
 */
export const CLIMB = { cut: 147, there: 520, break: 66, fast: 2.22, high: 160, end: 7.55, push: 0.0026, steep: 28 };
const UPRIGHT = 12, // it goes straight up for so many seconds first
  STEP = 0.5;
/** The number between `a` and `b` for which `f` gives `goal`. `f` only goes up, or only down. */
function solve(f, goal, a, b) {
  const rising = f(b) > f(a);
  for (let i = 0; i < 40; i++) {
    const mid = (a + b) / 2;
    if (f(mid) > goal === rising) b = mid;
    else a = mid;
  }
  return (a + b) / 2;
}
export function climbOf(own = {}) {
  const c = { ...CLIMB, ...own },
    start = Math.min(c.push, (0.6 * c.fast) / c.cut),
    free = Math.min(UPRIGHT, c.cut * 0.1),
    burns = own.burns ?? [[c.cut, c.there, c.end - c.fast]],
    speed = t => {
      if (t <= 0) return 0;
      if (t < c.cut) return start * t + (c.fast - start * c.cut) * (t / c.cut) ** 2.77;
      return burns.reduce((sum, [from, till, more]) => sum + more * clamp((t - from) / (till - from)) ** 1.75, c.fast);
    },
    // How many degrees above the horizon it is heading. It leans over slowly, so that the air never pushes against its side.
    first = bend => t => (t <= free ? 90 : 90 - (90 - c.steep) * Math.min(1, (t - free) / (c.cut - free)) ** bend),
    second = bend => t => c.steep * Math.max(0, 1 - (t - c.cut) / (c.there - c.cut)) ** bend,
    risen = (way, from, till) => {
      let sum = 0;
      for (let t = from + STEP / 2; t < till; t += STEP) sum += speed(t) * Math.sin(way(t) * RAD) * STEP;
      return sum;
    },
    one = first(solve(bend => risen(first(bend), 0, c.cut), c.break, 0.2, 6)),
    two = second(solve(bend => risen(second(bend), c.cut, c.there), c.high - c.break, 0.3, 14)),
    lean = t => 90 - (t < c.cut ? one(t) : two(t)),
    // How high it is and how far it has gone over the ground, added up in small steps.
    high = [0],
    far = [0];
  for (let i = 1; i <= Math.ceil(c.there / STEP) + 1; i++) {
    const t = Math.min((i - 0.5) * STEP, c.there),
      v = speed(t),
      way = (90 - lean(t)) * RAD;
    high.push(high[i - 1] + v * Math.sin(way) * STEP);
    far.push(far[i - 1] + (v * Math.cos(way) * STEP) / (1 + high[i - 1] / R));
  }
  const over = high[Math.floor(c.cut / STEP)] / c.break, // rounding takes a little, so give it back
    read = (list, t) => {
      const at = Math.max(0, t / STEP),
        i = Math.min(Math.floor(at), list.length - 2),
        u = Math.min(1, at - i),
        // A curve through four points, so that nothing jerks when we ride along.
        [a, b, d, e] = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(list.length - 1, i + 2)]];
      return b + (u / 2) * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)));
    };
  return {
    ...c,
    speed,
    /** In km above the sea. */
    height: t => (t <= 0 ? 0 : t >= c.there ? c.high : read(high, t) / over),
    /** Degrees from straight up: where it is heading, and where it points. */
    lean: t => (t <= 0 ? 0 : lean(t)),
    /** In km over the ground. After the engines stop it goes on at the same speed. */
    far(t) {
      if (t <= 0) return 0;
      const last = Math.floor(c.there);
      return t >= last ? read(far, last) + (c.end / (1 + c.high / R)) * (t - last) : read(far, t);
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

/** The way to the Sun, along the axes of the Earth. */
export const sunAt = ms => apply(transpose(bodyTurn('earth', ms)), unit(mul(planet('earth', ms), -1)));
/** Whether the Sun shines on something at `p`, in km from the middle of the Earth. */
export const inSunlight = (p, sun) => {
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
