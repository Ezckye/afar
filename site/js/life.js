// Days among the stars. For each day there are stars whose light set out at about that time and gets here tonight, and one of them stands for it. Together they make a figure
// in the sky. Seen from the side that is a timeline, because light goes one light-year a year: the farther out, the longer ago.
import { standsAt as sunAt, noonOf } from './suns.js';
import { moonlightAt } from './vantage.js';
import { lookToward } from './astro.js';
import { markOf, wordsOf } from './labels.js';
import { DEG, RAD, add, angle, clamp, cross, dot, mul, smooth, sub, unit } from './math.js';

const MIN = 6e4,
  HOUR = 36e5,
  DAY = 864e5;
/** So many days fit into a constellation, and so many letters into the name of a day. */
export const MANY = 16,
  LONGEST = 40;
/** What is shown to those who have not told us any days of their own. */
export const SPACE_AGE = [
  ['1957-10-04', 'Sputnik'],
  ['1961-04-12', 'Gagarin in space'],
  ['1969-07-20', 'First on the Moon'],
  ['1977-09-05', 'Voyager 1 sets out'],
  ['1990-04-24', 'Hubble'],
  ['2000-11-02', 'Space station'],
  ['2012-08-06', 'Curiosity on Mars'],
  ['2021-12-25', 'Webb'],
].map(([when, name]) => ({ when, name }));

// --- When ----------------------------------------------------------------------------------------------------------------------------------
/** A day as it is kept, from what somebody typed: "1998", "1998-06" or "1998-06-12". A month and a day may be left out. Null if there is no such day. */
export function dayFrom(year, month, day) {
  const [y, m, d] = [year, month, day].map(v => (v ? +v : 0));
  if (!Number.isInteger(y) || y < 1800 || y > 2200 || (d && !m)) return null;
  const when = [String(y), m && String(m).padStart(2, '0'), d && String(d).padStart(2, '0')].filter(Boolean).join('-');
  return isDay(when) ? when : null;
}
const isDay = when => {
  const [, y, m = '01', d = '01'] = /^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?$/.exec(when) ?? [],
    ms = y ? Date.parse(`${y}-${m}-${d}T12:00Z`) : NaN;
  return ms > 0 || ms <= 0 ? new Date(ms).toISOString().startsWith(`${y}-${m}-${d}`) : false;
};
/** The moment that stands for it: noon, or the middle of the month or the year if that is all there is. Never later than now, and null if all of it still lies ahead. */
export function momentOf(when, now) {
  const [y, m, d] = when.split('-').map(Number),
    from = Date.UTC(y, (m || 1) - 1, d || 1),
    to = d ? from + DAY : m ? Date.UTC(y, m, 1) : Date.UTC(y + 1, 0, 1);
  return from > now + 12 * HOUR ? null : Math.min((from + to) / 2, now); // in some places it is tomorrow already
}

// --- Which stars ---------------------------------------------------------------------------------------------------------------------------
/** By how many years the light of a star may miss the day that it stands for: about as well as we know how far the stars are, and half a year for the near ones, because there are so few. */
export const fitOf = reach => Math.max(0.5, reach * 0.012);
/** So many times that is still allowed when there is nothing better. */
const MOST = 3;
/** Light that is younger than this, in years, has not come to any star yet. */
export const FIRST_STAR = 4.24;

/** What it takes to see a star: "eyes" in most places, "dark" away from the lamps, "binoculars" or a "telescope". */
export const seenWith = mag => (mag <= 4.5 ? 'eyes' : mag <= 6.2 ? 'dark' : mag <= 9.6 ? 'binoculars' : 'telescope');
/** How much it speaks against a star that it is hard to see. One that needs more than eyes is only taken if hardly any other would do, because people want to go out and look at it. */
const faintness = mag => (mag <= 4.5 ? (mag - 4.5) * 0.25 : mag <= 6 ? (mag - 4.5) * 0.7 : mag <= 6.5 ? 1.6 : mag <= 9.5 ? 9 + (mag - 6.5) * 0.5 : 11 + (mag - 9.5));
const rises = (dec, lat) => Math.abs(dec - lat) < 82;

/**
 * The stars that would do for something so many years ago, the best first: { i, off, cost }. `off` is by how many years their light is older than that day. `stars` are
 * { ly, mag, dec, dir }, `lat` is where they should be seen from, and `named(i)` says whether one has a name of its own.
 */
export function matches(stars, reach, { lat = 0, named = () => true } = {}) {
  const fit = fitOf(reach),
    list = [];
  if (reach < FIRST_STAR - fit) return list;
  stars.forEach((s, i) => {
    const off = s.ly ? s.ly - reach : Infinity;
    if (Math.abs(off) < MOST * fit) list.push({ i, off, cost: (off / fit) ** 2 + faintness(s.mag) + (rises(s.dec, lat) ? 0 : 6) + (named(i) ? 0 : 0.7) });
  });
  return list.sort((a, b) => a.cost - b.cost);
}

/** A star so many degrees from the middle of the figure costs as much as one that is off by all that is allowed for a good one, and so does a line of so many degrees. */
const SPREAD = 16,
  LINE = 60,
  /** What it costs if two lines cross. */
  CROSSED = 8,
  /** A figure that reaches farther than this from its middle, in degrees, hardly fits into one look, and soon costs much more. */
  WIDE = [48, 7],
  /** So many of the best stars are tried for each day, and so many middles for the figure. */
  TRIED = 30,
  MIDDLES = 90,
  /** So many of the figures are looked at once more, to see if they can get better. */
  POLISHED = 20,
  /** What it is worth not to change a star that somebody has got used to. */
  LIKED = 2.2,
  SAME = Math.cos(0.7 * RAD); // closer together than this, two stars are one to the eye
const middleOf = dirs => unit(dirs.reduce(add, [0, 0, 0]));
/** How often a line that goes from one to the next crosses itself, on the sky. */
export function crossingsOf(dirs) {
  let n = 0;
  for (let i = 1; i < dirs.length - 2; i++) {
    const [a, b] = [dirs[i - 1], dirs[i]],
      ab = cross(a, b);
    for (let k = i + 2; k < dirs.length; k++) {
      const [c, d] = [dirs[k - 1], dirs[k]];
      if (dot(ab, c) * dot(ab, d) >= 0) continue;
      const cd = cross(c, d);
      n += dot(cd, a) * dot(cd, b) < 0 && dot(add(a, b), add(c, d)) > 0;
    }
  }
  return n;
}
/**
 * Find figures for a list of days, given by how many years ago they were, the oldest first. Each figure has a star for each day, or null where there is none yet, and the
 * older of two days has the star farther out. Two days only share a star if there is no other. The best figure comes first: close together, bright, right in
 * time, and with lines that don't cross.
 * `kept` are stars that are to stay, by the place of their day in the list, and `liked` stars that should stay unless others are much better. Each: { stars, cost }.
 */
export function figures(stars, reaches, { kept = [], liked = [], ...where } = {}) {
  const rows = reaches.map((reach, k) => {
      const all = matches(stars, reach, where),
        own = kept[k] >= 0 && all.find(m => m.i === kept[k]),
        dear = liked[k] >= 0 && all.find(m => m.i === liked[k]);
      if (dear) dear.cost -= LIKED;
      return own ? [own] : dear ? [dear, ...all.filter(m => m !== dear).slice(0, TRIED)] : all.slice(0, TRIED);
    }),
    ways = rows.flatMap((row, k) => (row.length ? [k] : [])),
    costs = ways.map(k => new Map(rows[k].map(m => [m.i, m.cost])));
  if (!ways.length) return [{ stars: reaches.map(() => null), cost: 0 }];
  /** What it costs to go from one star to the next: a long line, and more if the light of the later day is the older one, or if we can't tell them apart. */
  function between(a, b) {
    if (a === b) return 60;
    const [last, next] = [stars[a], stars[b]],
      near = dot(last.dir, next.dir);
    return (2 - 2 * near) * (DEG / LINE) ** 2 + (last.ly > next.ly + 0.02 && near < SAME ? 0 : 14);
  }
  /** The best star for each day if the middle of the figure is there. Day after day, it remembers the best way to get to each star. */
  function around(middle) {
    let before = null;
    const steps = ways.map(k => {
      const step = rows[k].map(m => {
        const own = m.cost + (angle(stars[m.i].dir, middle) * (DEG / SPREAD)) ** 2;
        if (!before) return { i: m.i, sum: own, from: -1 };
        let from = -1,
          least = Infinity;
        before.forEach((b, n) => {
          const sum = b.sum + between(b.i, m.i);
          if (sum < least) [from, least] = [n, sum];
        });
        return { i: m.i, sum: own + least, from };
      });
      return (before = step);
    });
    let at = before.reduce((best, one, n) => (one.sum < before[best].sum ? n : best), 0);
    const picked = [];
    for (let n = steps.length - 1; n >= 0; n--) {
      picked.unshift(steps[n][at].i);
      at = steps[n][at].from;
    }
    return picked;
  }
  /** What a figure costs in all, with the lines that cross. */
  function priceOf(picked) {
    const dirs = picked.map(i => stars[i].dir),
      middle = middleOf(dirs),
      off = dirs.map(d => angle(d, middle) * DEG),
      over = Math.max(0, Math.max(...off) - WIDE[0]) / WIDE[1];
    return picked.reduce((sum, i, n) => sum + costs[n].get(i) + (off[n] / SPREAD) ** 2 + (n ? between(picked[n - 1], i) : 0), CROSSED * crossingsOf(dirs) + over ** 2);
  }
  /** Is there a star for one of the days with which it gets better still? */
  function polished(one) {
    let { picked, cost } = one;
    for (let turn = 0, better = true; better && turn < 4; turn++) {
      better = false;
      for (let n = 0; n < picked.length; n++)
        for (const { i, cost: own } of rows[ways[n]].slice(0, 16)) {
          if (i === picked[n] || own > costs[n].get(picked[n]) + 6) continue;
          const other = [...picked];
          other[n] = i;
          const price = priceOf(other);
          if (price < cost - 0.01) [picked, cost, better] = [other, price, true];
        }
    }
    return { picked, cost };
  }
  const middles = [];
  for (const m of ways.flatMap(k => rows[k].slice(0, 14)).sort((a, b) => a.cost - b.cost)) {
    const { dir } = stars[m.i];
    if (middles.length < MIDDLES && !middles.some(other => dot(other, dir) > 0.99)) middles.push(dir);
  }
  const found = new Map();
  for (let middle of middles) {
    let picked;
    for (let turn = 0; turn < 5; turn++) {
      picked = around(middle);
      const next = middleOf(picked.map(i => stars[i].dir));
      if (dot(next, middle) > 1 - 1e-7) break;
      middle = next;
    }
    found.set(picked.join(), picked);
  }
  const best = [...found.values()].map(picked => ({ picked, cost: priceOf(picked) })).sort((a, b) => a.cost - b.cost),
    list = new Map();
  for (const one of [...best.slice(0, POLISHED).map(polished), ...best]) if (!list.has(one.picked.join())) list.set(one.picked.join(), one);
  return [...list.values()]
    .sort((a, b) => a.cost - b.cost)
    .map(({ picked, cost }) => ({ stars: reaches.map((_, k) => (ways.includes(k) ? picked[ways.indexOf(k)] : null)), cost }));
}
/** Of these figures, the ones that look different: each has at least a third of its stars for itself, next to each of those before it. */
export function varied(found, most = 8) {
  const list = [];
  for (const one of found) {
    const many = one.stars.filter(i => i !== null).length,
      other = list.every(({ stars }) => one.stars.filter((i, k) => i !== null && i !== stars[k]).length >= Math.max(1, many / 3));
    if (other && list.length < most) list.push(one);
  }
  return list;
}

// --- How it lies ---------------------------------------------------------------------------------------------------------------------------
/**
 * How to hold a figure: its middle `out`, the way `along` in which it reaches farthest, and the third axis `over`. `long` and `wide` say how far it reaches from the middle
 * along the last two, in degrees. Seen from the Earth `out` is ahead of us. From the side we look against `over`, and see all of it spread out.
 */
export function layOf(dirs) {
  let out = middleOf(dirs),
    along,
    over,
    reach;
  for (let turn = 0; turn < 3; turn++) {
    const a = unit(cross(Math.abs(out[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], out)),
      b = cross(out, a);
    let [aa, bb, ab] = [1e-9, 0, 0];
    for (const d of dirs) {
      const [x, y] = [dot(d, a), dot(d, b)];
      aa += x * x;
      bb += y * y;
      ab += x * y;
    }
    const lean = Math.atan2(2 * ab, aa - bb) / 2;
    along = unit(add(mul(a, Math.cos(lean)), mul(b, Math.sin(lean))));
    if (along[0] * out[1] - along[1] * out[0] < 0) along = mul(along, -1); // with north rather up than down
    over = cross(along, out);
    // The middle of a figure is where it reaches equally far to both sides.
    const spans = [along, over].map(axis => dirs.map(d => Math.atan2(dot(d, axis), dot(d, out)))),
      [x, y] = spans.map(list => (Math.max(...list) + Math.min(...list)) / 2);
    reach = spans.map(list => (Math.max(...list) - Math.min(...list)) / 2);
    out = unit(add(out, add(mul(along, Math.tan(clamp(x, -1, 1))), mul(over, Math.tan(clamp(y, -1, 1))))));
  }
  along = unit(sub(along, mul(out, dot(along, out))));
  return { out, along, over: cross(along, out), long: reach[0] * DEG, wide: reach[1] * DEG };
}
/** How far it is from one end of a figure to the other, in degrees. */
export const acrossOf = dirs => Math.max(0, ...dirs.flatMap((a, n) => dirs.slice(n + 1).map(b => angle(a, b)))) * DEG;
// --- Where to look from --------------------------------------------------------------------------------------------------------------------
// `room` is a picture, in pixels: { h, middle, free, words }, how high it is, where in it the camera looks, [x, y], the part in which the stars should be,
// [left, top, right, foot], and where the sentence at the foot ends, [right, top].

/**
 * From the Earth: { aim, fov, spots, tight }, where to look, how much of the sky to show from top to foot, in degrees, and where in the picture each star is then. `up` is what
 * should be up. The larger `tight`, the smaller everything has to be to fit.
 */
export function aimFor(dirs, out, up, { h, middle: [mx, my], free: [left, top, right, foot] }, [least, most]) {
  const slopeOf = deg => Math.tan((deg / 2) * RAD);
  let aim = out,
    tight,
    per, // how much the slope changes from one pixel to the next
    spots;
  for (let turn = 0; turn < 24; turn++) {
    const along = unit(cross(aim, up)),
      over = cross(along, aim),
      [xs, ys] = [along, over].map(axis => dirs.map(d => dot(d, axis) / Math.max(dot(d, aim), 0.12))),
      [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    tight = Math.max((x1 - x0) / (right - left), (y1 - y0) / (foot - top));
    per = clamp(tight, (2 * slopeOf(least)) / h, (2 * slopeOf(most)) / h);
    spots = xs.map((x, k) => [mx + x / per, my - ys[k] / per]);
    const [x, y] = [(x0 + x1) / 2 - ((left + right) / 2 - mx) * per, (y0 + y1) / 2 + ((top + foot) / 2 - my) * per]; // by how much its middle is off
    aim = unit(add(aim, add(mul(along, x / (1 + ((x1 - x0) / 2) ** 2)), mul(over, y / (1 + ((y1 - y0) / 2) ** 2))))); // what is far from the middle moves faster
  }
  return { aim, fov: 2 * Math.atan((per * h) / 2) * DEG, spots, tight };
}
/** The arcs reach so many degrees farther to both sides than the figure, and at least so many from the middle. */
const BESIDE = 7,
  NARROW = 24;
export const fanOf = ({ long }) => Math.max(long + BESIDE, NARROW);
/**
 * From the side, with the Earth at the foot: { x, y, dist, spots }. `x` and `y` are where to look, in light-years along the figure and out from us, `dist` from how far away,
 * and `spots` has three lists of where the stars are in the picture: as it is, and with everything turned by `swing` degrees to one side and to the other. The Earth stands over the sentence, or beside it if everything can be larger there. `far` is how far the farthest star is, and `fov` how much the picture shows from
 * top to foot, in degrees.
 */
export function besideFor(days, lay, far, { h, middle: [mx, my], free: [left, top, right], words: [end, line], foot }, fov, swing = 0) {
  const wide = fanOf(lay) * RAD,
    sizeAt = (x, y) => Math.min(y - top, (right - x) / Math.sin(wide), (x - left) / Math.sin(wide)), // of the outermost arc
    centre = (left + right) / 2,
    ways = [
      [centre, line - 42],
      [Math.max(centre, end + 14 + (foot - line) * Math.tan(wide)), foot],
    ],
    [x, y] = sizeAt(...ways[1]) > sizeAt(...ways[0]) ? ways[1] : ways[0],
    per = sizeAt(x, y) / (far * 1.05); // pixels to a light-year
  return {
    x: (mx - x) / per,
    y: (y - my) / per,
    dist: h / 2 / Math.tan((fov / 2) * RAD) / per,
    spots: [0, -swing, swing].map(turn => days.map(({ dir, ly }) => [x + ly * (dot(dir, lay.along) * Math.cos(turn * RAD) + dot(dir, lay.over) * Math.sin(turn * RAD)) * per, y - ly * dot(dir, lay.out) * per])),
  };
}
/** Whether the line from one spot to another goes through a box. */
function through([ax, ay], [bx, by], [x0, y0, x1, y1]) {
  let [from, to] = [0, 1];
  for (const [a, way, low, high] of [
    [ax, bx - ax, x0, x1],
    [ay, by - ay, y0, y1],
  ]) {
    if (Math.abs(way) < 1e-9 && (a < low || a > high)) return false;
    const ends = Math.abs(way) < 1e-9 ? [0, 1] : [(low - a) / way, (high - a) / way];
    from = Math.max(from, Math.min(...ends));
    to = Math.min(to, Math.max(...ends));
  }
  return from < to;
}
/** A long name in two rows of about the same length, for small screens. Words stay whole. */
export function inRows(name) {
  const longest = rows => Math.max(...rows.map(row => row.length)),
    ways = [...name.matchAll(/ /g)].map(({ index }) => [name.slice(0, index), name.slice(index + 1)]);
  return name.length > 12 && ways.length ? ways.reduce((a, b) => (longest(b) < longest(a) ? b : a)).join('\n') : name;
}
/** What is written next to a star: the day, and its year if there is room for it. `now` is when all the light has come to its stars. */
export function saidOf({ text, year, i }, small, now = true) {
  const all = now && i === null ? `${text}, on its way` : now && !small ? `${text}, ${year}` : text;
  return small ? inRows(all) : all;
}
/** Where the name of a day can stand, by the words for it in labels.js: right of its star, left of it, over it and under it. Beside it, it is a little easier to read. */
const SIDES = ['', ' flip', ' over', ' under'],
  EFFORT = [0, 0.1, 0.5, 0.6],
  /** What it costs if two names cover each other, because then one of them has to go, or if one runs into the edge or the sentence, and what if it covers the star of another. A line through its letters costs 1. */
  LOST = 10,
  HIDES = 13,
  /** So many pixels of room are left around a name. */
  AIR = 4,
  STARTS = 24;
const overlap = (a, b) => a[0] - AIR < b[2] && a[2] + AIR > b[0] && a[1] - AIR < b[3] && a[3] + AIR > b[1];
/**
 * On which sides of its star the name of each day may stand, the best one first. As many as possible should be up, clear of each other and of `clear`, a list of boxes, and
 * no line should go through their letters. `ways` are lists of spots, if everything moves a little, lines go from one to the next, `sizes` say how wide each name is in
 * pixels, and how many rows it has, and `edges` where the picture begins and ends.
 */
export function sidesOf(ways, sizes, { edges: [from, to], clear = [] }) {
  const share = 1 / ways.length,
    marks = ways.map(spots => spots.map(([x, y]) => markOf({ x, y }))),
    boxes = ways.map(spots => spots.map(([x, y], k) => SIDES.map(side => wordsOf({ x, y }, ...sizes[k])[side]))),
    alone = sizes.map((_, k) =>
      SIDES.map((_, s) =>
        ways.reduce((sum, spots, w) => {
          const box = boxes[w][k][s];
          let bad = box[0] - AIR < from || box[2] + AIR > to || clear.some(c => overlap(box, c)) ? LOST : 0;
          for (let n = 1; n < spots.length; n++) bad += through(spots[n - 1], spots[n], box);
          return sum + bad * share;
        }, EFFORT[s]),
      ),
    ),
    both = (k, s, n, t) =>
      boxes.reduce((sum, at, w) => {
        const [a, b] = [at[k][s], at[n][t]];
        return sum + share * (overlap(a, marks[w][n]) || overlap(b, marks[w][k]) ? HIDES : overlap(a, b) ? LOST : 0);
      }, 0),
    pairs = sizes.map((_, k) => SIDES.map((_, s) => sizes.map((_, n) => SIDES.map((_, t) => (n === k ? 0 : both(k, s, n, t))))));
  let best = null,
    seed = 1;
  for (let start = 0; start < STARTS; start++) {
    // From somewhere, the first time with all of them on the right, every name goes where it does least harm, until nobody wants to move any more.
    const at = sizes.map(() => (start ? (seed = (seed * 1103515245 + 12345) % 2147483648) >> 16 : 0) % 4),
      costOf = (k, s) => at.reduce((sum, t, n) => sum + pairs[k][s][n][t], alone[k][s]);
    for (let turn = 0, moved = true; moved && turn < 12; turn++) {
      moved = false;
      at.forEach((now, k) => {
        const costs = SIDES.map((_, s) => costOf(k, s)),
          s = costs.indexOf(Math.min(...costs));
        if (costs[s] < costs[now] - 1e-9) {
          at[k] = s;
          moved = true;
        }
      });
    }
    const cost = at.reduce((sum, s, k) => sum + (alone[k][s] + costOf(k, s)) / 2, 0);
    if (!best || cost < best.cost - 1e-9) best = { cost, at };
  }
  return best.at.map((s, k) =>
    SIDES.map((side, t) => [t === s ? -1 : alone[k][t], side])
      .sort(([a], [b]) => a - b)
      .map(([, side]) => side),
  );
}
/** The arcs to measure it by: every so many light-years, and at most seven of them. */
export function arcsTo(far) {
  const step = [1, 2, 5, 10, 20, 50].find(n => far / n <= 7.4) ?? 50;
  return Array.from({ length: Math.floor(far / step + 0.15) }, (_, n) => (n + 1) * step);
}

// --- When to see it ------------------------------------------------------------------------------------------------------------------------
/** How well it stands, `well` from 0 to 1 if all of it is well up, and how many of its stars are `up`. Each star counts by its `weight`. */
export function standing(place, corners, ms) {
  let sum = 0,
    all = 0,
    up = 0;
  for (const { dir, weight } of corners) {
    const { el } = lookToward(place, dir, ms);
    sum += weight * smooth(3, 26, el);
    all += weight;
    up += el > 6;
  }
  return { well: sum / all, up };
}
/**
 * The best moment to look up in the night that comes next, or that it is now: { at, well, up }. `well` is how well it stands then, from 0 to 1, and `up` how many of its
 * stars are up. If there are far better evenings in the year, `later` is one of them. `corners` are { dir, weight }.
 */
export function nightFor(place, corners, now) {
  const from = Math.floor(now / (10 * MIN)) * 10 * MIN;
  let best = null;
  for (let at = from; at < from + DAY; at += 10 * MIN) {
    const { el } = sunAt(place, at),
      past = (at - noonOf(place, at)) / HOUR, // hours since noon, and before noon less than nothing
      dusk = Math.max(0, el + 15) * 0.09,
      { well, up } = standing(place, corners, at),
      score = well - dusk - 0.15 * moonlightAt(place, at) - 0.014 * Math.max(0, (past < 0 ? past + 24 : past) - 11) + (at === from ? 0.06 : 0);
    if (!best || score > best.score) best = { at: Math.max(at, now), well, up, score, dark: el < -9 };
  }
  let later = null;
  for (let day = 5; day < 365; day += 5) {
    // On an evening, as soon as it is dark after nine, by the Sun.
    let at = noonOf(place, now + day * DAY) + 9 * HOUR;
    while (sunAt(place, at).el > -12 && at < now + (day + 0.4) * DAY) at += 20 * MIN;
    if (sunAt(place, at).el > -12) continue;
    const { well, up } = standing(place, corners, at);
    if (!later || well > later.well + 0.01) later = { at, well, up };
  }
  return { ...best, later: later && later.well > (best.dark ? best.well : 0) + 0.22 ? later : null };
}

// --- Links ---------------------------------------------------------------------------------------------------------------------------------
/** Days and their names in a link: letters and numbers only. `days` are { when, name, star }, with a word for the star, and `name` is that of the constellation. */
export function codeOf({ name = '', days }) {
  const text = [name, ...days.flatMap(d => [d.when.replaceAll('-', ''), d.star ?? '', d.name])].join('\n'),
    bytes = new TextEncoder().encode(text);
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
/** And back again. Null if it is not such a link. */
export function lifeOf(code) {
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)),
      [name, ...rest] = new TextDecoder('utf-8', { fatal: true }).decode(bytes).split('\n'),
      days = [];
    if (!rest.length || rest.length % 3 || rest.length > 3 * MANY) return null;
    for (let i = 0; i < rest.length; i += 3) {
      const [digits, star, what] = rest.slice(i, i + 3),
        [, y, m, d] = /^(\d{4})(\d\d)?(\d\d)?$/.exec(digits) ?? [],
        when = y && dayFrom(y, m, d);
      if (!when || !/^[a-z0-9]{0,9}$/.test(star)) return null;
      days.push({ when, name: what.slice(0, LONGEST), ...(star && { star }) });
    }
    return { name: name.slice(0, LONGEST), days };
  } catch {
    return null;
  }
}
/** The ways to look at it, by the last part of the address. "years" is from the side, with the film. */
const VIEWS = ['earth', 'side', 'years', 'tonight'];
/** What an address means, or a button: { whose, view }. "side", "space-age", "space-age/tonight", or the days of somebody else, written as letters and numbers. Null if it is none of these. */
export function readLife(what) {
  const [a, b, more] = (what || 'mine').split('/'),
    alone = VIEWS.includes(a) && a !== 'earth',
    [whose, view] = alone ? ['mine', a] : [a, b ?? 'earth'];
  if (more !== undefined || (alone && b) || !VIEWS.includes(view)) return null;
  return whose === 'mine' || whose === 'space-age' || lifeOf(whose) ? { whose, view } : null;
}
/** And back again. */
export const whatOf = ({ whose, view = 'earth' }) => [whose, view === 'earth' ? '' : view].filter(Boolean).join('/');
