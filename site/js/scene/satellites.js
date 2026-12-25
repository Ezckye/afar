// Satellites. A worker finds where each one is at two moments a little apart, and the graphics card fills in between.
import { EARTH_R, earthTurn, dayTurn, ground, compass } from '../astro.js';
import { DEG, add, sub, mul, dot, len, clamp, times, transpose, apply } from '../math.js';
import { lineBatch } from './frame.js';
import { sort } from '../about/satellites.js';
import { launchesOf } from '../launches.js';

/** A color for each kind, in the order of KINDS. */
export const COLOR = [
  [1, 0.93, 0.7],
  [0.62, 0.75, 0.95],
  [0.72, 0.66, 0.98],
  [0.98, 0.78, 0.42],
  [0.56, 0.9, 0.74],
  [0.98, 0.62, 0.74],
  [1, 0.52, 0.4],
  [0.8, 0.84, 0.92],
];
/** The ones everybody knows, and the ones you can see without a telescope. */
export const FAMOUS = [
  [25544, 'Space station'],
  [48274, 'Tiangong'],
  [20580, 'Hubble'],
];
/** The oldest ones that have a story. They get a name while the sky fills up. */
export const EARLY = [
  [900, 'Calsphere 1'],
  [7530, 'OSCAR 7'],
];
/** The famous ones are drawn bigger, so the graphics card gets them as a kind of their own. */
const SEEN = COLOR.length;

export function satelliteLayer(studio) {
  const { draw } = studio,
    worker = new Worker(new URL('../sky.worker.js', import.meta.url), { type: 'module' }),
    asked = new Map();
  let lastId = 0,
    swarm = null,
    list = null,
    born = null, // the year each one was launched
    now = null, // the two moments being drawn
    next = null, // the two after that, ready before they are needed
    busy = false,
    some = null, // the few that are picked out: { list, swarm, states }
    loop = null; // the path of the chosen one
  worker.onmessage = ({ data }) => {
    asked.get(data.id)?.(data.r);
    asked.delete(data.id);
  };
  const ask = message =>
    new Promise(done => {
      message.id = ++lastId;
      asked.set(message.id, done);
      worker.postMessage(message);
    });
  const within = (pair, ms) => pair && (ms - pair.a) * (ms - pair.b) <= 0;
  const use = pair => {
    now = pair;
    swarm.set(pair.first, pair.second);
    if (some) follow();
    studio.touch();
  };
  /** The two moments again, but only for those that are picked out. */
  function follow() {
    [now.first, now.second].forEach((all, k) => some.list.forEach((i, j) => some.states[k].set(all.subarray(i * 6, i * 6 + 6), j * 6)));
    some.swarm.set(...some.states);
  }

  /** Which kinds to draw. From the ground, only the ones bright enough to see. The famous ones come last. */
  const visible = f => [
    ...(f.ground > 0.5 && !layer.faint ? layer.shown.map(() => 0) : layer.shown),
    layer.shown[0],
  ];
  const isSeen = i => FAMOUS.some(f => f[0] === list.id[i]);

  const layer = {
    ask,
    /** Which kinds to draw. */
    shown: COLOR.map(() => 1),
    /** From the ground, whether to draw the ones too faint to see. */
    faint: false,
    /** Show only those that were launched before this year. And for how many years after that they stand out as new. */
    until: Infinity,
    fresh: 0,
    /** When there are only a few, draw them larger: from 0, as usual, to 1. */
    bold: 0,
    /** What the list says about when they were launched. See launches.js. */
    launches: null,
    above: 0,
    named: [],
    early: [],
    nameOf: () => '',
    get list() {
      return list;
    },
    /** How many are picked out, and shown alone. */
    get few() {
      return some?.list.length ?? 0;
    },
    /** Show only these, by their places in the list, and larger the fewer they are. Null shows all again. */
    pickOut(chosen) {
      some?.swarm.drop();
      some = null;
      if (chosen?.length && swarm) {
        const looks = new Float32Array(chosen.flatMap(i => [...COLOR[list.sorted[i].kind], list.sorted[i].kind || 1])); // none of them larger than the others
        some = { list: chosen, swarm: draw.swarm(chosen.length, looks, new Float32Array(chosen.length)), states: [0, 1].map(() => new Float32Array(chosen.length * 6)) };
        if (now) follow();
      }
      studio.touch();
    },
    async load(d) {
      const { epoch0, name, intl, id, epoch, n, e, i, node, peri, m, bstar } = d;
      await ask({ do: 'load', data: { epoch0, name, intl, id, epoch, n, e, i, node, peri, m, bstar } });
      list = d;
      d.sorted = d.name.map(sort);
      const looks = new Float32Array(d.count * 4);
      d.sorted.forEach(({ kind }, i) => looks.set([...COLOR[kind], isSeen(i) ? SEEN : kind], i * 4));
      layer.launches = launchesOf(d, Date.now());
      ({ born } = layer.launches);
      swarm = draw.swarm(d.count, looks, born);
      studio.touch();
    },
    /** Keep positions ready around a moment. At high speed the two moments are farther apart. */
    async follow(ms, rate, place) {
      if (!swarm) return;
      if (!within(now, ms) && within(next, ms)) {
        use(next);
        next = null;
      }
      if (busy) return;
      busy = true;
      const step = clamp(Math.abs(rate) * 2500, 2500, 6e5) * (rate < 0 ? -1 : 1);
      if (!within(now, ms)) {
        const [a, b] = await Promise.all([
          ask({ do: 'at', ms, place }),
          ask({ do: 'at', ms: ms + step, place }),
        ]);
        next = null;
        layer.above = a.above;
        use({ a: a.ms, b: b.ms, first: a.states, second: b.states });
      } else if (!next) {
        const c = await ask({ do: 'at', ms: now.b + step, place });
        next = { a: now.b, b: c.ms, first: now.second, second: c.states };
        layer.above = c.above;
      }
      busy = false;
    },
    /** Where one is, in km from Earth's centre, in the axes of the day. The same blend the graphics card does. */
    at(i, ms) {
      if (!now) return null;
      const A = now.first,
        B = now.second,
        o = i * 6;
      if (!A[o]) return null;
      const h = (now.b - now.a) / 1000,
        t = clamp((ms - now.a) / (now.b - now.a), -0.2, 1.2),
        u = t * t,
        w = u * t;
      const blend = k =>
        A[o + k] * (2 * w - 3 * u + 1) +
        A[o + 3 + k] * h * (w - 2 * u + t) +
        B[o + k] * (3 * u - 2 * w) +
        B[o + 3 + k] * h * (w - u);
      return [blend(0), blend(1), blend(2)];
    },
    /** Height, speed and place under one right now, and where to look for it. */
    about(i, ms, place) {
      const p = layer.at(i, ms);
      if (!p) return null;
      const e = apply(times(transpose(earthTurn(ms)), dayTurn(ms)), p),
        r = len(p),
        { up, east, north } = compass(place.lat, place.lon),
        v = sub(e, ground(place.lat, place.lon)),
        far = len(v);
      return {
        height: r - 6371,
        speed: len(now.first.subarray(i * 6 + 3, i * 6 + 6)),
        lat: Math.asin(e[2] / r) * DEG,
        lon: Math.atan2(e[1], e[0]) * DEG,
        el: Math.asin(clamp(dot(v, up) / far, -1, 1)) * DEG,
        az: (Math.atan2(dot(v, east), dot(v, north)) * DEG + 360) % 360,
      };
    },
    async choose(i, ms) {
      const found = await ask({ do: 'loop', i, ms });
      loop = found && { i, ...found };
      studio.touch();
    },

    /**
     * Draw them all. `centre` is Earth's, in drawing units. `passing` is the one being watched from the ground. `alone` is how far those that
     * are picked out have faded in. `dark` is how much of one is left to see in the shadow of the Earth: on a map more than there really is.
     */
    draw(f, { centre, sun, fade, chosen, passing, alone = 0, dark = 0.42 }) {
      if (!swarm || !now) return;
      const day = dayTurn(f.ms),
        along = (f.ms - now.a) / (now.b - now.a),
        paint = (which, look) => {
          if (along > -0.5 && along < 2)
            draw.drawSwarm(f.view, which, {
              uTurn: day.map(row => mul(row, f.scale)),
              uCentre: centre,
              uSun: sun,
              uEarth: EARTH_R * f.scale,
              uScale: f.scale,
              uT: along,
              uStep: (now.b - now.a) / 1000,
              uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.75, 1.4),
              uSize: 1.5,
              uDark: dark,
              uBall: f.hide,
              ...look,
            });
        };
      if (some && alone > 0) paint(some.swarm, { uBold: clamp(1 - layer.few / 900), uFade: alone, uShow: new Float32Array(9).fill(1), uYears: [1, 0] });
      if (fade <= 0) return;
      paint(swarm, { uBold: layer.bold, uFade: fade, uShow: new Float32Array(visible(f)), uYears: [Math.min(layer.until, 1e4), layer.fresh] });
      const spot = p => add(centre, mul(apply(day, p), f.scale));
      if (chosen !== undefined && loop?.i === chosen && !f.ground) {
        const lines = lineBatch(f.px.ratio),
          points = [];
        for (let j = 0; j < loop.path.length; j += 3) points.push(spot(loop.path.subarray(j, j + 3)));
        lines.path(points, [1, 0.88, 0.58, 0.75 * fade], { width: 1.6 });
        draw.drawLines(f, lines.list);
      }
      const name = (i, text, look) => {
        if (born[i] > layer.until) return;
        const p = layer.at(i, f.ms),
          at = p && spot(p),
          on = at && f.screen(at);
        if (on && (look.on || !f.hidden(at)))
          f.label({
            id: 'sat' + i,
            ...on,
            text,
            kind: 'sat',
            fade: f.hidden(at) ? fade * 0.4 : fade,
            act: { sat: i },
            ...look,
          });
      };
      if (layer.shown[0])
        for (const s of layer.until < Infinity ? [...layer.named, ...layer.early] : layer.named)
          if (s.i === passing) name(s.i, s.name, { rank: 20, kind: 'passing' });
          else if (s.i !== chosen) name(s.i, s.name, { rank: 12 });
      if (chosen !== undefined) name(chosen, layer.nameOf(chosen), { rank: 25, on: true });
    },
    /** Where one is on the screen, or null if it is hidden or off the edge. */
    spotOf(f, centre, i) {
      const p = layer.at(i, f.ms),
        at = p && add(centre, mul(apply(dayTurn(f.ms), p), f.scale));
      return at && !f.hidden(at) ? f.screen(at) : null;
    },
    /** The satellite nearest to a spot on the screen, if one is close enough to mean it. */
    pick(f, centre, x, y, reach = 13) {
      if (!swarm || !now) return null;
      const day = dayTurn(f.ms),
        show = visible(f);
      let best = null,
        least = reach;
      for (let k = 0; k < (some ? layer.few : list.count); k++) {
        const i = some ? some.list[k] : k,
          { kind } = list.sorted[i];
        if (!some && (born[i] > layer.until || (!show[kind] && !(kind === 0 && isSeen(i) && show[SEEN])))) continue;
        const p = layer.at(i, f.ms);
        if (!p) continue;
        const at = add(centre, mul(apply(day, p), f.scale)),
          on = f.screen(at);
        if (!on) continue;
        const d = Math.hypot(on.x - x, on.y - y) - (kind === 0 ? 6 : 0);
        if (d < least && !f.hidden(at)) {
          least = d;
          best = i;
        }
      }
      return best;
    },
  };
  return layer;
}
