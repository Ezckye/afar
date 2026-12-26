// Every full Moon of a life: when each of them was, and how the Moon stood over one's own city in that night, how large, how tilted, which side turned to us, and how deep in the shadow of the Earth. Then the round picture that all of them make,
// from the first one in the middle outward like the rings of a tree, and the film about it.
import { SearchLunarEclipse } from './vendor/astronomy.js';
import { DAY, MOON_R, bodyTurn, compass, earth, earthTurn, ground, moon } from './astro.js';
import { castersOn, moonExposure, shadowAtMoon } from './shadow.js';
import { fullMoon } from './swap.js';
import { DEG, RAD, apply, clamp, cross, dot, fromSky, len, lerp, mul, smooth, sub, toSky, transpose, unit } from './math.js';

export const YEAR = 365.2425 * DAY;
/** So many are shown, or more for whoever has seen that many already. */
export const THOUSAND = 1000;
const MIN = 6e4,
  HOUR = 60 * MIN,
  /** How far the Moon gets around the sky in an hour, for somebody who stands on the turning Earth, in degrees. */
  PACE = 14.4921;

// --- Each of them -------------------------------------------------------------------------------------------------------------------------------------------
/** The Moon as it stands for somebody at a place: the way there, how far that is, in km, how high it is, in degrees, and what is up and to the right on the picture. North is at the top, or south, for whoever lives on the southern half of the Earth. */
function standing(place, ms) {
  const turn = earthTurn(ms),
    to = sub(sub(moon(ms), earth(ms)), apply(turn, ground(place.lat, place.lon))),
    far = len(to),
    fwd = mul(to, 1 / far),
    north = turn.map(row => row[2]),
    up = mul(unit(sub(north, mul(fwd, dot(north, fwd)))), place.lat < 0 ? -1 : 1);
  return { far, fwd, up, right: cross(fwd, up), el: Math.asin(clamp(dot(fwd, apply(turn, compass(place.lat, place.lon).up)), -1, 1)) * DEG };
}
/** When it stands highest over a place, as close to some moment as that ever is: at most half a day away. */
export function highest(place, ms) {
  for (let i = 0; i < 5; i++) {
    const at = apply(transpose(earthTurn(ms)), sub(moon(ms), earth(ms))),
      past = ((((place.lon - Math.atan2(at[1], at[0]) * DEG + 540) % 360) + 360) % 360) - 180; // so many degrees past its highest
    ms -= (past / PACE) * HOUR;
    if (Math.abs(past) < 0.004) break;
  }
  return Math.round(ms);
}
/**
 * How it looks from there: how far away it is, how wide, in minutes of arc, and how high it stands. `l` and `b` are the longitude and the latitude on the Moon from where the Earth is overhead, and `c` is how far its north pole leans to the left
 * of the top of the picture, all in degrees. `sun` says where the sunlight comes from, to the right and up, and `dark` where the shadow of the Earth is, in halves of the Moon's width: its middle, and how far the full shadow and the half-shadow
 * reach. `light` is how many times longer than usual one has to expose then.
 */
export function lookAt(place, ms) {
  const { far, fwd, up, right, el } = standing(place, ms),
    body = bodyTurn('moon', ms),
    eye = apply(transpose(body), mul(fwd, -1)),
    pole = body.map(row => row[2]),
    toSun = unit(mul(moon(ms), -1)),
    shadow = shadowAtMoon(ms),
    on = v => [dot(v, right), dot(v, up)];
  return {
    ms,
    far,
    wide: 2 * Math.asin(MOON_R / far) * DEG * 60,
    el,
    l: Math.atan2(eye[1], eye[0]) * DEG,
    b: Math.asin(eye[2]) * DEG,
    c: ((Math.atan2(-dot(pole, right), dot(pole, up)) * DEG + 450) % 360) - 90, // from the south it is around 180, and must not jump there
    sun: on(toSun),
    dark: shadow && [...on(shadow.off), shadow.full, shadow.half].map(v => v / MOON_R),
    light: moonExposure(ms, shadow),
  };
}
/** How much of its width is in the full shadow, from 0 to 1. */
export const sunkIn = look => (look?.dark ? clamp((look.dark[2] + 1 - Math.hypot(look.dark[0], look.dark[1])) / 2) : 0);
/** Whether it goes through the full shadow of the Earth while it is full, and when: { ms, kind, half }, with half as long as it takes, or null. */
function eclipseAt(full) {
  const [c] = castersOn('moon', full);
  if (!c || c.aside > 7000) return null;
  const { kind, peak, sd_partial: half } = SearchLunarEclipse(new Date(full - 3 * DAY)),
    ms = peak.date.getTime();
  return Math.abs(ms - full) < DAY && kind !== 'penumbral' ? { ms, kind, half: half * MIN } : null;
}
/** The moment in which somebody at a place sees most of it: its middle, or as close to that as the Moon is up. Null if it stays below the ground the whole time. */
function darkest(place, { ms, half }) {
  for (let off = 0; off <= half; off += 4 * MIN) for (const t of [ms - off, ms + off]) if (standing(place, t).el > 0.3) return t;
  return null;
}
/** What it is called in an address: the day of the full Moon, by the clock of Greenwich. */
export const keyOf = full => new Date(full).toISOString().slice(0, 10);
/** One of them, as it looked from a place when it stood highest in that night. If it went through the shadow of the Earth, `eclipse` says when, and `gone` is how it looked in there, or null if it was below the ground for as long as that took. */
export function moonOver(place, full) {
  const eclipse = eclipseAt(full),
    at = eclipse && darkest(place, eclipse);
  return { full, key: keyOf(full), ...lookAt(place, highest(place, full)), eclipse, gone: at && lookAt(place, at) };
}
/** The moments of so many full Moons, the first of them after `from`. */
export function fullsFrom(from, many) {
  const out = [];
  while (out.length < many) out.push(fullMoon(out.length ? out.at(-1) + 20 * DAY : from));
  return out;
}
/** The same up to a moment, and how many come after that are needed for `least` of them. */
const manyFor = (from, now, least) => Math.max(least, Math.ceil((now - from) / (29.53 * DAY)) + 124);
/** All of them, from a day on, as { list, now }: `now` is how many have been so far. It takes a good part of a second, so it is done in pieces: whenever it has worked for `most` ms, it waits for `pause`. */
export async function everyFull({ place, from, now, least = THOUSAND, pause = () => {}, most = 7 }) {
  const list = [],
    many = manyFor(from, now, least);
  let since = performance.now();
  for (let at = from; list.length < many; at = list.at(-1).full + 20 * DAY) {
    list.push({ n: list.length + 1, ...moonOver(place, fullMoon(at)) });
    if (performance.now() - since < most) continue;
    await pause();
    since = performance.now();
  }
  return { list: settle(list, from), now: list.filter(m => m.full <= now).length };
}

// --- The round picture ----------------------------------------------------------------------------------------------------------------------------------------
/** From one to the next it goes around by this much. This way, no two of them ever stand in a line from the middle, and all have the same room, as in a sunflower. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5)),
  /** Every ten years there is a gap, so many times as wide as the first one is from the middle. */
  GAP = 1.3,
  /** The widest that it can look from the ground, in minutes of arc, and half of how much room that takes. */
  WIDEST = 34.1,
  HALF = 0.775;
/** How old somebody was, in years, who has been here since `from`. */
export const ageAt = (from, ms) => (ms - from) / YEAR;
/** Gives every one of them its place: { x, y, r }, to the right, up, and half its width. */
function settle(list, from) {
  for (const m of list) {
    const tens = Math.floor(ageAt(from, m.full) / 10),
      out = Math.sqrt(m.n - 0.5) + GAP * tens,
      a = Math.PI / 2 - m.n * GOLDEN;
    Object.assign(m, { x: out * Math.cos(a), y: out * Math.sin(a), out, tens, r: (HALF * m.wide) / WIDEST });
  }
  return list;
}
/** How far it is from the middle to the outer edge of the first `n`. */
export function edgeOf(list, n) {
  const i = clamp(n, 1, list.length) - 1,
    a = list[Math.floor(i)],
    b = list[Math.ceil(i)];
  return lerp(a.out, b.out, i % 1) + HALF;
}
/** Where the rings between the decades are: { tens, n, x, y }, with the number of the first one after each, and where near the top there is most room for a word. */
export const gapsIn = list =>
  list.flatMap((m, i) => {
    if (!i || m.tens === list[i - 1].tens) return [];
    const out = (m.out + list[i - 1].out) / 2,
      near = list.slice(Math.max(0, i - 40), i + 40),
      places = Array.from({ length: 41 }, (_, k) => {
        const a = (k - 20) * 0.02,
          [x, y] = [out * Math.sin(a), out * Math.cos(a)];
        return { x, y, room: Math.min(...near.map(o => Math.hypot((o.x - x) * 0.8, o.y - y))) - Math.abs(a) * 0.4 }; // a word is wider than high
      });
    const { x, y } = places.reduce((a, b) => (b.room > a.room ? b : a));
    return [{ tens: m.tens, n: m.n, x, y }];
  });
/** The one that is nearest to a point of the picture, or null if none of them is within reach. */
export function nearestTo(list, x, y, reach = 0) {
  let best = null,
    least = Infinity;
  for (const m of list) {
    const off = Math.hypot(m.x - x, m.y - y) - m.r;
    if (off < least) [best, least] = [m, off];
  }
  return least <= reach ? best : null;
}

/** The picture hangs on the sky, in a corner of its own, and one looks at it as if through a telescope. A step to the right or up on it is only so many radians. */
export const STEP = 0.001;
/** The direction in which a point of the picture is, and which point it is that one sees in a direction. */
export const dirTo = (x, y) => unit([1, -x * STEP, y * STEP]);
export const pointIn = dir => ({ x: -dir[1] / dir[0] / STEP, y: dir[2] / dir[0] / STEP });
/**
 * Where to point the camera to see so much of it: { x, y, reach } is a circle on the picture, and `free` the one on the page that it should fill: half its width, and where its middle is from the middle of what the camera sees, to the right and up,
 * all as parts of the height of the page. And back.
 */
export function viewAt({ x, y, reach }, free) {
  const high = reach / free.r, // so many steps are as high as the page
    { ra, dec } = toSky(dirTo(x - free.x * high, y - free.y * high));
  return { mode: 'sky', ra, dec, fov: 2 * Math.atan((high * STEP) / 2) * DEG, roll: 0, held: [0, 0, 1] };
}
export function seenIn({ ra, dec, fov }, free) {
  const at = pointIn(fromSky(ra, dec)),
    high = (2 * Math.tan((fov / 2) * RAD)) / STEP;
  return { x: at.x + free.x * high, y: at.y + free.y * high, reach: free.r * high };
}

// --- From one to the next -----------------------------------------------------------------------------------------------------------------------------------------
/** A smooth way through four numbers, from the second to the third (Catmull and Rom, 1974). */
const glide = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
/** What it looks like on the way from one full Moon to the next, for a number in between: 3.5 is halfway from the third to the fourth. */
export function between(list, s) {
  const i = clamp(Math.floor(s), 1, list.length) - 1,
    t = clamp(s - 1 - i),
    four = [i - 1, i, i + 1, i + 2].map(k => list[clamp(k, 0, list.length - 1)]),
    mid = key => glide(...four.map(m => m[key]), t),
    [, a, b] = four;
  return { l: mid('l'), b: mid('b'), c: mid('c'), wide: mid('wide'), r: mid('r'), sun: [0, 1].map(k => lerp(a.sun[k], b.sun[k], t)), full: lerp(a.full, b.full, t) };
}
/** Where a spot on the Moon is on the picture of it, to the right and up, in halves of its width, and whether it is in front: { x, y, z }. */
export function spotOn({ l, b, c }, lon, lat) {
  const [east, up, around] = [(lon - l) * RAD, lat * RAD, b * RAD],
    x = Math.cos(up) * Math.sin(east),
    y = Math.sin(up) * Math.cos(around) - Math.cos(up) * Math.sin(around) * Math.cos(east),
    z = Math.sin(up) * Math.sin(around) + Math.cos(up) * Math.cos(around) * Math.cos(east),
    [s, k] = [Math.sin(c * RAD), Math.cos(c * RAD)];
  return { x: x * k - y * s, y: y * k + x * s, z };
}

// --- The film -----------------------------------------------------------------------------------------------------------------------------------------------------
/** So many seconds each part takes: a single Moon, which turns into the next one and the next, then all of them so far, then those that are still to come, and in the end the next one. And when there is most to see in each. */
const PARTS = { first: 8, turns: 6.5, breathes: 6.5, rocks: 6.5, gather: 14, sofar: 5, largest: 8.5, red: 6.5, clouds: 6.5, room: 11, next: 11 },
  BEST = { first: 3, turns: 4, breathes: 4, rocks: 4.2, gather: 13.2, sofar: 2.5, largest: 6, red: 4, clouds: 4.5, room: 8.5, next: 8 },
  /** So many Moons go by in the place of the first one, two whole breaths of it, and at least so many, or there would be nothing to see. */
  DANCE = 28,
  FEWEST = 8,
  /** A single Moon has this much room, and a round picture of many of them this much around it. */
  CLOSE = 1.42 * HALF,
  AROUND = 1.1,
  /** From when to when all of them come into the picture, and those that are still to come. */
  COMES = [2.6, 12.4],
  FOLLOWS = [0.8, 7];
const slowly = t => (1 - Math.cos(Math.PI * clamp(t))) / 2,
  /** From standing still to standing still, with an even pace in between. */
  evenly = x => (x = clamp(x)) && (x < 0.1 ? (x * x) / 0.18 : x > 0.9 ? 1 - (1 - x) ** 2 / 0.18 : 0.1 / 1.8 + (x - 0.1) / 0.9);
/** Those that went dark over the visitor's own city: `whole` in the full shadow, or only `part` of them. */
export function darkOnes(past) {
  const seen = past.filter(m => m.gone);
  return { whole: seen.filter(m => sunkIn(m.gone) >= 1), part: seen.filter(m => sunkIn(m.gone) < 1) };
}
/** The widest and the narrowest of them. */
export const extremes = past => past.reduce(([a, b], m) => [m.wide > a.wide ? m : a, m.wide < b.wide ? m : b], [past[0], past[0]]);
/**
 * The film, as { long, parts, stages, stays, dances, pair, ends, usual }: how many seconds it lasts, when each of its parts begins, and what there is to tell: [name, from when on, when there is most to see of it]. `stays` is the number of the one whose
 * place the single Moon has, `pair` the widest and the narrowest so far, `ends` the same of all, also those still to come, and `usual` half the width that they have on average. Whoever has seen only a few of them gets a shorter one.
 */
export function filmOf({ list, now }) {
  const past = list.slice(0, now),
    { whole, part } = darkOnes(past),
    dances = now >= FEWEST,
    there = {
      first: now > 0,
      turns: dances,
      breathes: dances,
      rocks: dances,
      gather: now >= 3,
      sofar: now >= 3,
      largest: now >= 14,
      red: whole.length + part.length > 0,
      clouds: now >= 3,
      room: true,
      next: true,
    },
    parts = {},
    stages = [];
  let long = 0;
  for (const [name, seconds] of Object.entries(PARTS)) {
    if (!there[name]) continue;
    parts[name] = long;
    stages.push([name, long, long + BEST[name]]);
    long += seconds;
  }
  return { long, parts, stages, dances, stays: dances ? past.slice(0, DANCE).findLast(m => !m.gone).n : 1, pair: now ? extremes(past) : null, ends: extremes(list), usual: list.reduce((sum, m) => sum + m.r, 0) / list.length };
}
/** Which of its parts it is. */
export const stageAt = ({ stages }, u) => stages.findLast(([, from]) => u >= from - 1e-6)?.[0] ?? stages[0][0];
const many = (a, b, x) => (x <= 0 ? a : x >= 1 ? b : lerp(Math.sqrt(a), Math.sqrt(b), x) ** 2); // the edge of the round picture moves outward at an even pace
/** At which second of the film the one with that number comes into the picture. */
export function whenOf({ parts, stays }, { list, now }, n) {
  const at = (from, to, [begins, ends]) => lerp(begins, ends, Math.acos(1 - 2 * clamp(to > from ? (Math.sqrt(n) - Math.sqrt(from)) / (Math.sqrt(to) - Math.sqrt(from)) : 0)) / Math.PI);
  if (n > now) return parts.room + at(now, list.length, FOLLOWS);
  return n <= stays || parts.gather === undefined ? 0 : parts.gather + at(stays, now, COMES);
}
/** Closer to something, or away from it, so that whatever is in both pictures doesn't move on the way. */
function zoomed(a, b, t) {
  const reach = a.reach * (b.reach / a.reach) ** t,
    on = Math.abs(a.reach / b.reach - 1) < 1e-3 ? t : (a.reach - reach) / (a.reach - b.reach);
  return { x: lerp(a.x, b.x, on), y: lerp(a.y, b.y, on), reach };
}
/** Close to one of them. */
export const closeTo = ({ x, y }, room = CLOSE) => ({ x, y, reach: room });
/** What is on the picture when the first `n` of them are. */
export const allOf = (list, n) => ({ x: 0, y: 0, reach: edgeOf(list, Math.max(n, 1)) + AROUND });
/**
 * What there is to see at a second of the film. `live` is which Moon the single one is, with everything in between, or null, `count` how many there are, `ahead` how many with those that are still to come, and `soft` how many of the last ones are
 * only on their way. `rest` is how far all others next to the single one are there, `bright` how much light there is, `dim` how much those stand back that are not `only`, one of them by its number, or the 'red' ones. `veil` is how far the clouds
 * of those nights are in front of them, `lit` how far the next one is a real Moon, `pair` how far the widest one shows the narrowest in its right half. `ring`, `axis`, `sea`, `ages`, `last` and `thousandth` are for what is written or drawn
 * around them. `view` is where to look: { x, y, reach }, the middle and how much has to be in the picture around it. All other numbers are from 0 to 1. `full` is the full Moon that the clock shows.
 */
export function pictureAt(film, u, { list, now }) {
  const { parts, stays, dances, pair } = film,
    since = name => (parts[name] === undefined ? -1e9 : u - parts[name]),
    left = name => (parts[name] === undefined ? -1e9 : parts[name] + PARTS[name] - u),
    during = (name, from, to, out = 0.7) => smooth(from, to, since(name)) * smooth(-out / 2, out / 2, left(name)),
    begins = parts.gather ?? parts.clouds ?? parts.room, // before that there is only one
    alone = now > 0 && u < begins,
    live = !alone ? null : dances ? 1 + (Math.min(DANCE, now) - 1) * evenly((u - parts.turns) / (begins - parts.turns)) * ((stays - 1) / (Math.min(DANCE, now) - 1)) : 1,
    grows = (from, to, name, [begins, ends], off = 0) => many(from, to, slowly((since(name) + off - begins) / (ends - begins))),
    count = u >= (parts.sofar ?? begins) ? now : since('gather') >= 0 ? grows(stays, now, 'gather', COMES) : Math.min(stays, now),
    ahead = since('room') < 0 ? now : grows(now, list.length, 'room', FOLLOWS),
    // Each of them takes half a second to come up. So the faster they come, the more of them are on their way at the same moment.
    [from, to, name, when] = since('room') < 0 ? [stays, now, 'gather', COMES] : [now, list.length, 'room', FOLLOWS],
    soft = Math.max(1, Math.min(since(name) < 0 ? 1 : 2.5 * (grows(from, to, name, when, 0.1) - grows(from, to, name, when, -0.1)), (name === 'room' ? ahead : count) + 1 - from)),
    upcoming = list[now],
    one = now ? closeTo(list[stays - 1]) : allOf(list, 1),
    so = parts.gather === undefined ? one : allOf(list, now); // whoever has seen one or two never gets to see them from farther away
  let view = one,
    full = live ? between(list, live).full : list[Math.max(0, now - 1)].full;
  if (since('gather') >= 0) {
    view = zoomed(one, allOf(list, count), smooth(0, 3.4, since('gather')));
    full = between(list, count).full;
  } else if (u >= begins) view = so;
  if (since('largest') >= 0) {
    const [widest] = pair;
    view = zoomed(so, closeTo(widest), smooth(0, 2.4, since('largest')));
    if (left('largest') < 0) view = zoomed(closeTo(widest), so, smooth(0, 2.4, -left('largest')));
    else full = widest.full;
  }
  if (since('room') >= 0) {
    view = zoomed(so, allOf(list, ahead), smooth(0, 1.2, since('room')));
    full = between(list, Math.max(1, ahead)).full;
  }
  if (since('next') >= 0) {
    view = zoomed(allOf(list, list.length), closeTo(upcoming), smooth(0, 3, since('next')));
    full = upcoming.full;
  }
  return {
    live,
    count,
    ahead,
    soft,
    rest: alone ? 0 : smooth(0, 1.6, u - begins),
    bright: smooth(0.1, 1.7, u),
    dim: Math.max(0.62 * during('largest', 0.4, 2), 0.86 * during('red', 1.4, 2.6)),
    only: parts.red !== undefined && since('red') >= 0 && left('red') > -1 ? 'red' : since('largest') >= 0 && left('largest') > -1 ? pair[0].n : null,
    veil: smooth(0.8, 2.8, since('clouds')),
    lit: smooth(1.6, 3.4, since('next')),
    pair: during('largest', 2.8, 4.2),
    ring: during('breathes', 0.4, 1.4),
    axis: during('rocks', 0.3, 1.3),
    sea: during('turns', 0.5, 1.4),
    ages: smooth(3, 4.4, since('gather')) * (1 - during('largest', 0, 1)) * (1 - smooth(0, 1, since('next'))),
    last: during('sofar', 0.4, 1.2),
    thousandth: during('room', 6.4, 7.4),
    full,
    view,
  };
}

// --- Its address --------------------------------------------------------------------------------------------------------------------------------------------------
/** What stands in the address after "my-moons/": 'all' of them, the 'next' one, or the day of one of them, like 2016-11-14, with "/sky" for the view from below. */
export const fullsWhat = ({ page = '', day = null, sky = false } = {}) => (day ? day + (sky ? '/sky' : '') : page);
/** And back: { page, day, sky }, or null if it says something else. Any day will do: the full Moon next to it is meant. */
export function readFulls(what = '') {
  const [one = '', sky, more] = what.split('/').filter(Boolean);
  if (more !== undefined || (sky !== undefined && sky !== 'sky')) return null;
  if (one === '' || one === 'all' || one === 'next') return sky ? null : { page: one, day: null, sky: false };
  const ms = /^\d{4}-\d\d-\d\d$/.test(one) ? Date.parse(`${one}T12:00Z`) : NaN;
  return ms > Date.parse('1799-12-31') && ms < Date.parse('2200-01-01') && new Date(ms).toISOString().startsWith(one) ? { page: '', day: one, sky: !!sky } : null;
}
