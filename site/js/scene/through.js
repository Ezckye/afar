// What goes through the visitor right now: somebody made of glass, on an Earth made of glass, in the middle of all that flies by. What there is of it and where it comes
// from is in ../through.js, and gl/glass.js paints it.
import { glass } from '../gl/glass.js';
import { PEOPLE, SHELLS, anyWay, belowAt, citiesBelow, crossing, darkOne, offStage, onStage, personAt, rain, shine, wayTo } from '../through.js';
import { bodyTurn } from '../astro.js';
import { DEG, RAD, add, clamp, dot, lerp, mul, smooth, spin, sub, transpose, unit } from '../math.js';

/** How far from that person we stand, in meters, and how far the lines go to all sides. */
const AWAY = 2.7,
  REACH = 7,
  /**
   * How many lines there are of each kind, which share of them right around the body, how long they are, in meters, how fast they seem to fly, in meters a second, their
   * color, and how wide they are. `few` is the share of them that is shown when everything is shown at once.
   */
  FLOWS = {
    sun: { n: 1500, close: 0.2, long: 0.62, fast: 4.2, color: [1, 0.72, 0.3], wide: 1.5, few: 0.3 },
    earth: { n: 1200, close: 0.25, long: 0.5, fast: 2.6, color: [1, 0.36, 0.17], wide: 1.4, few: 0.22 },
    bang: { n: 1900, close: 0.4, long: 0.012, fast: 0.3, color: [0.75, 0.66, 1], wide: 2.6, few: 0.4 },
    dark: { n: 900, close: 0.25, long: 0.34, fast: 1.5, color: [0.42, 0.5, 0.66], wide: 1.6, few: 0.3 },
  },
  COLORS = { rays: [0.62, 0.86, 1], satellites: [0.45, 1, 0.76], you: [1, 0.9, 0.72], all: [0.7, 0.8, 1] },
  /** How much each kind glows inside of that person. */
  GLOWS = { sun: 0.5, you: 1.1, earth: 0.35, bang: 0.5, all: 0.1 },
  /** Seconds: how long a muon can be seen after it went through, and a neutrino of our own. In truth both are gone after a few billionths. */
  STAYS = { rays: 0.5, you: 0.16 },
  /** Seconds that it takes to lie down. */
  FALLS = 1.1,
  MOST = 4200;
/** Always the same numbers, one after the other. */
function dice(seed) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function throughLayer(studio) {
  const { gl } = studio,
    data = new Float32Array(MOST * 12),
    random = dice(7),
    flows = new Map(), // the lines of each kind: { spots, ways, starts, cuts, … }
    struck = { rays: [], you: [] }; // what is seen for a moment: { from, dir, cuts, born }
  let paint = null,
    last = null,
    person = PEOPLE.stands,
    down = null, // how far that person lies down, from 0 to 1
    seconds = 0,
    n = 0;
  const line = (a, bright, b, dimmer, color, wide) => {
    if (n >= MOST) return;
    data.set([...a, bright, ...b, dimmer, ...color, wide], 12 * n++);
  };

  const layer = {
    /** What to show, or null: { key, place, pose, lift, signals }. `pose` is how that person is, `lift` how far above the middle of the picture, in degrees, and `signals` which satellites are up, as { i, system, az, el }. */
    show: null,
    /** How much of it there is to see, from 0 to 1. */
    on: 0,
    /** The part of the picture which that person takes up, in CSS pixels: [left, top, right, bottom]. Names stay out of it. */
    box: null,
    /** How many of the lines go through that person each second. */
    hits: 0,
    /** Muons since we have been looking. */
    counted: 0,
    /** Told of each muon that comes, by how many seconds it is after this picture. */
    onRays: null,
    get busy() {
      return layer.on > 0 && layer.on < 1;
    },
    prepare(f) {
      const step = clamp(f.seconds - seconds, 0, 0.1),
        here = !!layer.show && f.ground > 0.4,
        lies = layer.show ? +(layer.show.pose === 'lies') : (down ?? 0);
      layer.on = f.calm ? +here : clamp(layer.on + (step / 1.1) * (here ? 1 : -1));
      if (down !== lies) {
        down = down === null || f.calm || !layer.on ? lies : clamp(down + (lies ? step : -step) / FALLS);
        person = down === 0 ? PEOPLE.stands : down === 1 ? PEOPLE.lies : personAt(smooth(0, 1, down));
        for (const flow of flows.values()) flow.due = flow.spots.length;
      }
      if (!layer.on) struck.rays.length = struck.you.length = 0;
      f.through = smooth(0, 1, layer.on) * f.ground;
      layer.box = null;
    },
    /** In front of the sky, and behind the hills: the Earth as if it were of glass. */
    drawEarth(f, here) {
      const show = layer.show ?? last,
        maps = studio.earthMaps();
      if (!maps || !show || !f.through) return;
      paint ??= glass(gl);
      last = show;
      const { eye } = stand(f, here, show),
        shines = show.key === 'sun' || show.key === 'all';
      paint.earth(f, { maps, turn: transpose(bodyTurn('earth', f.ms)), shine: shines ? 1 : 0, wide: studio.earthWide(), feet: offStage(here, mul(eye, -1)), fade: Math.min(f.ground, layer.on * 8) }); // the ground opens over it
    },
    draw(f, here) {
      const show = layer.show ?? last;
      if (!show || !f.through) return;
      paint ??= glass(gl);
      const { key } = show,
        all = key === 'all',
        { view, eye } = stand(f, here, show),
        dt = clamp(f.seconds - seconds, 0, 0.1),
        beam = key === 'sun' || all ? onStage(here, f.sun) : null;
      seconds = f.seconds;
      n = 0;
      for (const kind of Object.keys(FLOWS)) if (all || key === kind) stream(f, kind, all, here, beam, eye);
      for (const kind of ['rays', 'you']) if (all || key === kind) strike(f, kind, all, eye, dt);
      if (all || key === 'satellites') signals(f, show.signals ?? [], all, eye);
      const color = FLOWS[key]?.color ?? COLORS[key];
      paint.body(f, { bones: person.bones, view, eye, beam: beam ?? [0, 1, 0], tint: mul(color, 0.55), inner: mul(color, GLOWS[key] ?? 0.12), fade: f.through });
      paint.lines(f, { data, n, view, fade: f.through });
      if (!layer.show) return;
      layer.box = boxOf(f, here, eye);
      names(f, here, show);
    },
  };

  /** Around the crown and the soles, with some room to all sides. */
  function boxOf(f, here, eye) {
    const spots = person.ends
      .map(end => offStage(here, sub(end, eye)))
      .flatMap(at => [-0.2, 0.2].flatMap(x => [-0.12, 0.12].map(y => f.screen(add(at, add(mul(f.right, x), mul(f.up, y)))))))
      .filter(Boolean);
    if (!spots.length) return null;
    const [xs, ys] = [spots.map(s => s.x), spots.map(s => s.y)];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  // --- Names ---------------------------------------------------------------------------------------------------------------------------------
  let cities = null;
  /** What there is to see down there: the parts of the Earth, cities on its other side, and the Sun behind it all. */
  function names(f, here, { key, place, signals: up = [] }) {
    if (cities?.place !== place) cities = { place, list: citiesBelow(place) };
    const put = (id, text, kind, az, el, rank, fade = 1, act) => {
        const on = f.screen(here.toward(az, el));
        if (on) f.label({ id: `through-${id}`, ...on, text, kind, rank, fade: f.through * fade, act });
      },
      rim = r => Math.asin(r / SHELLS.crust) * DEG - 90; // how far below the horizon a part of the Earth begins
    if (key === 'sun' || key === 'all') {
      const up = dot(f.sun, here.up);
      if (up < 0) put('sun', 'The Sun', 'lump', Math.atan2(dot(f.sun, here.east), dot(f.sun, here.north)) * DEG, Math.asin(clamp(up, -1, 1)) * DEG, 24);
    }
    const az = Math.atan2(dot(f.fwd, here.east), dot(f.fwd, here.north)) * DEG;
    put('inner', 'Solid core', 'lump', az, -90, 15, 0.8);
    put('outer', 'Liquid core', 'lump', az + 62, (rim(SHELLS.outer) + rim(SHELLS.inner)) / 2, 14, 0.8);
    put('mantle', 'Mantle', 'lump', az + 62, rim(SHELLS.outer) + 14, 13, 0.7);
    if (key === 'satellites') for (const { i, system, az: at, el } of up) put(`sat${i}`, system, 'sat', at, el, 9, 1, { sat: i });
    for (const { name, az: at, el } of cities.list) put(name, name, 'city', at, el, 6, 0.85);
  }

  /** The axes of the camera on the stage, and where our eye is: so far from that person that they are where they should be in the picture. */
  function stand(f, here, { lift = 0 }) {
    const view = [onStage(here, f.right), onStage(here, f.up), onStage(here, mul(f.fwd, -1))];
    return { view, eye: sub(person.middle, mul(spin(mul(view[2], -1), view[0], lift * RAD), AWAY)) };
  }

  // --- What flows ----------------------------------------------------------------------------------------------------------------------------
  /** Spots that the lines go through: many in the body and right around it, and fewer farther out. */
  function flowOf(kind) {
    const { n: count, close } = FLOWS[kind],
      flow = { spots: [], near: [], ways: [], starts: [], cuts: [], due: count, at: -1, beam: null };
    for (let i = 0; i < count; i++) {
      flow.near.push((i * 0.618034) % 1 < close); // so that any first part of them has its share
      flow.spots.push([0, 0, 0].map(() => random() * 2 - 1));
      flow.starts.push(random());
      flow.ways.push(kind === 'dark' ? unit(darkOne(random)) : kind === 'earth' ? mul(wayTo(360 * random(), -belowAt(random())), -1) : anyWay(random));
    }
    return flow;
  }
  function stream(f, kind, all, here, beam, eye) {
    if (!flows.has(kind)) flows.set(kind, flowOf(kind));
    const flow = flows.get(kind),
      { long, fast, color, wide, few } = FLOWS[kind],
      { spots, near, ways, starts, cuts } = flow,
      { bones, middle } = person,
      count = Math.round(spots.length * (all ? few : 1)),
      stands = 1 - smooth(0, 1, down ?? 0),
      around = [lerp(0.34, 0.32, stands), lerp(0.14, 0.86, stands), lerp(0.86, 0.2, stands)],
      spotOf = i => add(middle, near[i] ? spots[i].map((v, k) => v * around[k]) : [spots[i][0] * 5, spots[i][1] * 3, spots[i][2] * 5]),
      // The Sun's all fly the same way, and dark matter keeps its way among the stars, so both turn with the Earth.
      fall = kind === 'sun' ? mul(beam, -1) : null,
      wayOf = fall ? () => fall : kind === 'dark' ? i => onStage(here, ways[i]) : i => ways[i],
      turned = fall ?? (kind === 'dark' ? onStage(here, [1, 0, 0]) : null),
      period = (2 * REACH) / fast,
      t = f.calm ? 0.37 : f.seconds / period;
    // Which of them go through the body. When their direction turns, some are looked at again in each picture.
    if (turned && (!flow.beam || dot(flow.beam, turned) < 1 - 1e-6)) {
      flow.due = count;
      flow.beam = turned;
    }
    const some = cuts.length < count ? count : Math.min(flow.due, 260);
    for (let k = 0; k < some; k++) {
      flow.at = (flow.at + 1) % count;
      cuts[flow.at] = crossing(bones, spotOf(flow.at), wayOf(flow.at));
    }
    flow.due = Math.max(0, Math.min(flow.due, count) - some);
    let hits = 0;
    for (let i = 0; i < count; i++) {
      const way = wayOf(i),
        s = ((((t + starts[i]) % 1) + 1) % 1) * 2 * REACH - REACH,
        cut = cuts[i],
        from = sub(spotOf(i), eye),
        at = d => add(from, mul(way, d)),
        bright = (cut ? 0.6 : 0.2) * smooth(REACH, REACH * 0.55, Math.abs(s));
      if (cut) hits++;
      if (cut && fall) line(at(-160), 0, at(cut[0]), 0.045, color, 1.1); // where they come from
      if (bright < 0.01) continue;
      line(at(s - long), 0, at(s), bright, color, wide);
      if (!cut) continue;
      const [a, b] = [Math.max(s - long, cut[0]), Math.min(s, cut[1])];
      if (b > a) line(at(a), 0.9, at(b), 1.3, mul(add(color, [0.6, 0.6, 0.6]), 0.8), wide * 1.7);
    }
    if (!all) layer.hits = hits / period;
  }

  // --- What strikes ----------------------------------------------------------------------------------------------------------------------------
  /** One by one, as often as they really come. Each stays for a moment, or nobody could see it. Next to everything else that is a shorter one, and only a tenth of our own are shown. */
  function strike(f, kind, all, eye, dt) {
    const stays = STAYS[kind] * (all && kind === 'rays' ? 0.5 : 1),
      list = struck[kind],
      come = kind === 'rays' ? time => rain(person, time, random) : time => shine(person, time * (all ? 0.1 : 1), random),
      more = !f.calm ? come(dt) : list.length ? [] : come(kind === 'rays' ? 0.25 : 0.06);
    if (!f.calm) struck[kind] = list.filter(one => f.seconds - one.born < stays);
    for (const one of more) struck[kind].push({ ...one, born: f.seconds - (f.calm ? 0 : dt * random()) });
    if (kind === 'rays') layer.counted += more.length;
    if (kind === 'rays' && !all && more.length) layer.onRays?.(more.map(() => dt * random()));
    for (const { from, dir, cuts, born } of struck[kind]) {
      const left = f.calm ? 0.7 : 1 - (f.seconds - born) / stays,
        at = d => sub(add(from, mul(dir, d)), eye),
        color = COLORS[kind];
      if (kind === 'rays') {
        line(at(-26), 0.05 * left, at(cuts[0]), 0.5 * left, color, 1.2);
        line(at(cuts[0]), 1.6 * left, at(cuts[1]), 1.6 * left, [0.9, 0.97, 1], 2.8);
        line(at(cuts[1]), 0.5 * left, at(cuts[1] + 5), 0, color, 1.2);
      } else line(at(0), 0.36 * left, at(9), 0, color, 0.9);
    }
  }

  // --- What is sent to us ----------------------------------------------------------------------------------------------------------------------
  /** From every satellite up there, waves run down to that person, and end there. */
  function signals(f, list, all, eye) {
    const goal = sub(add(person.middle, [0, 0.35 * (1 - (down ?? 0)), 0]), eye),
      color = COLORS.satellites,
      FAR = 60;
    list.forEach(({ az, el }, i) => {
      const way = wayTo(az, el),
        at = d => add(goal, mul(way, d));
      line(at(FAR), 0.08, at(0.05), all ? 0.12 : 0.2, color, 0.8);
      for (let k = 0; k < (all ? 2 : 5); k++) {
        const s = ((f.calm ? 0.3 : f.seconds * 0.16) + k / (all ? 2 : 5) + i * 0.37) % 1,
          d = FAR * (1 - s) ** 3;
        line(at(d + 0.02 + 0.22 * d ** 0.8), 0, at(d), 0.9 * smooth(0, 0.12, s), color, 1.7);
      }
    });
  }
  return layer;
}
