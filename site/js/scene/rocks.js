// The asteroids: a cloud of more than a million and a half dots around the Sun, and the path of the one that is open.
import { AU, DAY, planet } from '../astro.js';
import { add, clamp, dot, lerp, mul, smooth, spin, sub, unit } from '../math.js';
import { rocks } from '../gl/rocks.js';
import { GROUPS, PATH, along, anomaly, jupiterAt, meanAt, placeOf, unpack } from '../rocks.js';
import { UPS } from '../camera.js';
import { lineBatch } from './frame.js';

/** Between Mars and Jupiter they are the color of dust. The other kinds stand out from it. */
export const COLORS = {
  belt: [0.8, 0.74, 0.63],
  near: [1, 0.5, 0.2],
  hilda: [0.98, 0.45, 0.66],
  ahead: [0.3, 0.86, 0.62],
  behind: [0.3, 0.86, 0.62],
  between: [0.72, 0.56, 1],
  beyond: [0.42, 0.68, 1],
};
/** How much room each kind has around the Sun, seen from above, in squares as wide as the way from the Earth to the Sun. */
const ROOM = { belt: 20, near: 16, hilda: 17, ahead: 7, behind: 7, between: 700, beyond: 3200 };
/** How bright each kind is as a whole, if there are enough of them. */
const GLOW = { belt: 0.5, near: 0.16, hilda: 0.2, ahead: 0.34, behind: 0.34, between: 0.3, beyond: 0.3 };
/** How many of the belt's there may be for each pixel. More would only make it white. */
const CROWD = 4;
/** The names of the kinds stand where most of them are: how far from the Sun, how far around from Jupiter, and since when a few are known. */
const SIGNS = [
  ['belt', 'The asteroid belt', 2.75, 214, 1850],
  ['ahead', 'Trojans, ahead of Jupiter', 5.2, 60, 1908],
  ['behind', 'Trojans, behind Jupiter', 5.2, -60, 1908],
  ['hilda', 'Hildas', 4.4, 180, 1905],
  ['beyond', 'Beyond Neptune', 43, 150, 1995],
];
/** Both camps of Trojans are one kind to a visitor. */
export const kindOf = group => (GROUPS[group] === 'behind' ? 'ahead' : GROUPS[group]);

export function rockLayer(studio) {
  const { gl, draw } = studio;
  let card = null, // the drawing program
    words = new Uint32Array(0),
    from = 0, // the date that all of them are given for, in ms
    here = 0, // how many have arrived
    rare = 0, // how many come before the belt's crowd
    fade = 0,
    round = 0,
    dim = 0, // how far the others have made way for the kind that is open
    aside = 0, // and all of them for the one that is open
    last = 0,
    lit = null; // what the last frame was drawn with
  const many = new Array(GROUPS.length).fill(0); // how many of each kind are here

  /** How many pixels of the screen are as wide as the way from the Earth to the Sun, where we look. */
  const pixelsPer = f => ((f.zoom * f.px.h) / 2 / f.dist) * AU;
  /** The runs of the file to draw: always the named and the rare ones, and of the others no more than there is room for. */
  function parts(f) {
    const room = CROWD * lerp(0.4, 1, f.quality) * ROOM.belt * pixelsPer(f) ** 2,
      rest = Math.max(0, here - rare);
    return [
      [rare, Math.floor(Math.min(rest, Math.max(room / layer.share, 6e4)))],
      [0, Math.min(here, rare)], // on top, so that they are found first
    ];
  }

  const layer = {
    /** Are they asked for? They come and go slowly. */
    on: false,
    /** Whether all of their paths are to be drawn round and flat. */
    round: false,
    /** Only those found by this day, counted as in rocks.js, for how many days a new one is brighter, and what share of all that is. */
    until: Infinity,
    flash: 0,
    /** How much larger new ones are. When very many light up at once, that is less. */
    spark: 1.6,
    share: 1,
    /** The kind that is picked out, or null. */
    only: null,
    /** The one that is open: its path, as from `unpack`, its number in the file `n`, and its name. */
    chosen: null,
    /** Names on the picture: [number in the file, name]. */
    names: [],
    /** The gaps that show once all paths are round: [how far from the Sun, words, fewer words]. */
    gaps: [],
    get fade() {
      return fade;
    },
    get busy() {
      return fade !== +layer.on || round !== +layer.round || dim !== +!!layer.only || aside !== +!!layer.chosen;
    },
    get count() {
      return here;
    },
    /** Make room for all that the file has. `about` is asteroids.json. */
    open(about) {
      card ??= rocks(gl);
      words = new Uint32Array((about.count * PATH) / 4);
      here = 0;
      many.fill(0);
      ({ epoch: from, rare } = about);
      card.open(about.count);
    },
    /** The next ones have arrived. */
    add(more) {
      words.set(more, (here * PATH) / 4);
      card.add(here, more);
      for (let i = 1; i < more.length; i += 3) many[more[i] & 7]++;
      here += (more.length * 4) / PATH;
      studio.touch();
    },
    /** The path of number n in the file, or null if it is not here yet. */
    path: n => (n < here ? unpack(words.subarray(n * 3, n * 3 + 3), n) : null),
    /** Where something that goes along a path is, in km from the Sun. */
    at: (path, ms) => placeOf(path, (ms - from) / DAY, from),

    /** Before anything is drawn: how much of all this is in the picture. */
    prepare(f) {
      const dt = clamp(f.seconds - last, 0, 0.1);
      last = f.seconds;
      const toward = (x, goal, seconds) => (f.calm ? goal : x < goal ? Math.min(goal, x + dt / seconds) : Math.max(goal, x - dt / seconds));
      fade = toward(fade, +layer.on, layer.on ? 2.2 : 0.8);
      round = toward(round, +layer.round, 3.4);
      dim = toward(dim, +!!layer.only, 0.8);
      aside = toward(aside, +!!layer.chosen, 0.8);
      f.rocks = here ? fade * f.space * smooth(0.8, 1, f.k) : 0;
    },
    draw(f) {
      lit = null;
      if (!f.rocks) return;
      const px = pixelsPer(f),
        slant = clamp(Math.abs(dot(f.fwd, UPS.sun)), 0.3, 1), // seen from the side, they are closer together
        runs = parts(f),
        shown = (runs[0][1] + runs[1][1]) / here,
        base = lerp(1.25, 2.3, smooth(90, 1400, px / f.px.ratio)) * f.px.ratio, // from closer by, dots are larger
        /** How bright each has to be, for all of a kind to be as bright as they should. */
        each = i => (GLOW[GROUPS[i]] * ROOM[GROUPS[i]] * px * px * slant) / Math.max(1, many[i] * layer.share * (i ? 1 : shown)) / base ** 2,
        size = base * clamp(Math.sqrt(each(0)), 1, 1.7), // when there are few of them, larger too
        ease = smooth(0, 1, dim),
        light = GROUPS.map((kind, i) => {
          const own = lerp(1, kindOf(i) === layer.only ? 1.5 : 0.13, layer.only ? ease : 0);
          return clamp(each(i) * (base / size) ** 2, 0.022, 0.85) * own * f.rocks * f.exposure * lerp(1, 0.45, smooth(0, 1, aside));
        });
      lit = {
        uEye: mul(f.eye, 1 / AU),
        uDays: (f.ms - from) / DAY,
        uJupiter: jupiterAt(from) % (2 * Math.PI),
        uRound: smooth(0, 1, round),
        uUntil: Math.min(layer.until, 1e6),
        uFlash: layer.flash,
        uSpark: layer.spark,
        uStand: f.dist / AU,
        uSize: size,
        uLight: light,
        uColor: GROUPS.flatMap(kind => COLORS[kind]),
      };
      card.draw(f, runs, lit);
      drawSigns(f, px / f.px.ratio);
      drawGaps(f, px / f.px.ratio);
      drawChosen(f);
    },
    /** What is under the mouse or a finger, as its number in the file. */
    pick(f, x, y, reach) {
      return lit && f.rocks > 0.5 ? card.pick(f, parts(f), { ...lit, uFlash: 0 }, x, y, reach) : null;
    },
    /** Where number n is on the screen. Null if it can't be seen. */
    spotOf(f, n) {
      const path = layer.path(n);
      return path && f.screen(f.rel(layer.at(path, f.ms)));
    },
  };

  /** Names of the kinds, and of the ones that people may have heard of. `px` are CSS pixels. */
  function drawSigns(f, px) {
    const jupiter = planet('jupiter', f.ms),
      flat = unit(add(jupiter, mul(UPS.sun, -dot(jupiter, UPS.sun))));
    for (const [kind, text, far, turn, since] of SIGNS) {
      const group = kind === 'behind' ? 'ahead' : kind;
      if (layer.chosen || layer.round || (layer.only && layer.only !== group) || layer.until < (since - 1801) * 365.25) continue;
      const on = f.screen(f.rel(mul(spin(flat, UPS.sun, (turn * Math.PI) / 180), far * AU))),
        fits = smooth(70, 130, far * px) * smooth(2600, 1500, far * px);
      if (on) f.label({ id: 'rocks' + kind, ...on, text, kind: 'region', rank: 7, fade: f.rocks * fits, act: { rock: group } });
    }
    for (const [n, text] of layer.names) {
      const path = n === layer.chosen?.n ? null : layer.path(n);
      if (!path || path.found > layer.until || layer.round || (layer.only && layer.only !== kindOf(path.group))) continue;
      const on = f.screen(f.rel(layer.at(path, f.ms)));
      if (on) f.label({ id: 'rock' + n, ...on, text, kind: 'rock', rank: 4, fade: f.rocks * smooth(60, 120, path.a * px), act: { rock: n } });
    }
  }
  /** A line from each gap to its words, outside of the belt, one below the other. */
  function drawGaps(f, px) {
    const fade = f.rocks * smooth(0.75, 1, round);
    if (!fade || !layer.gaps.length) return;
    const across = unit(sub(f.right, mul(UPS.sun, dot(f.right, UPS.sun)))),
      small = px < 62, // on a phone
      lines = lineBatch(f.px.ratio);
    layer.gaps.forEach(([far, text, short], i) => {
      const way = spin(across, UPS.sun, 0.2 * (1.5 - i)),
        [from, to] = [far, small ? 3.36 : 4.2].map(r => f.rel(mul(way, r * AU))),
        on = f.screen(to);
      lines.path([from, to], [1, 1, 1, 0.85 * fade], { width: 1.2 });
      if (on) f.label({ id: 'gap' + i, ...on, text: small ? short : text, kind: 'gap', rank: 16, fade });
    });
    draw.drawLines(f, lines.list);
  }
  /** The path of the one that is open, brightest just behind it. */
  function drawChosen(f) {
    if (!layer.chosen) return;
    const { path, n, name } = layer.chosen,
      now = anomaly(meanAt(path, (f.ms - from) / DAY, from), path.e),
      steps = 256,
      color = COLORS[GROUPS[path.group]].map(c => lerp(c, 1, 0.25)),
      lines = lineBatch(f.px.ratio),
      points = Array.from({ length: steps + 1 }, (_, i) => f.rel(along(path, now - (2 * Math.PI * i) / steps)));
    lines.path(points, t => [...color, f.rocks * (0.4 + 0.6 * (1 - t) ** 2)], { width: 2 });
    draw.drawLines(f, lines.list);
    const on = f.screen(points[0]);
    if (on) f.label({ id: 'rock' + n, ...on, text: name, kind: 'rock', rank: 30, fade: f.rocks, on: true });
  }
  return layer;
}
