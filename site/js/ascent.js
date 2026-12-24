// One flight of a rocket, second by second: which engines burn, what still holds on, and where the pieces go that have let go of each other.
// Pieces move in the axes of the rocket: z along it, with 0 where it stood on its pad, and x toward its belly, the side that faces the ground once
// it leans over. In meters and seconds.
import { EARTH_R, compass } from './astro.js';
import { climbOf } from './liftoffs.js';
import { HYDROGEN, KEROSENE, METHANE, PROPANE, SOLID, STORED, WAX, comesBack, tallOf } from './rockets.js';
import { piecesOf } from './clay.js';
import { RAD, add, clamp, cross, mul, smooth, spin } from './math.js';

const G = 9.81,
  STEP = 0.25,
  /** How long before it leaves its engines start, by what they burn. Solid fuel can't be stopped any more, so that is lit last. */
  EARLY = { [HYDROGEN]: 6, [KEROSENE]: 3, [METHANE]: 3, [PROPANE]: 3, [STORED]: 1.6, [WAX]: 1.5, [SOLID]: 0 },
  /** The nose opens where there is hardly any air left that could harm what is inside, in km. A crew's shell goes sooner. */
  OPENS = { fairing: 108, crew: 82 };
/** Whether the next stage is lit while the two still hold on to each other. Its fire gets out through open struts, or through vents. */
export const isHot = stage => !!(stage.truss || stage.vents || stage.hot);
/** What the launch library calls a moment, and what it is here. */
const NAMES = [
  [/^Ignition/, c => c.stages[0], 'light'],
  [/^Supersonic/, c => c, 'quick'],
  [/^Max-?Q/, c => c, 'press'],
  [/^(Booster|SRB|Side Booster).*(Sep|Jett)/, c => c.sides, 'off'],
  [/^(MECO|BECO)$/, c => c.stages[0], 'cut'],
  [/^(Stage 2|Stage 1|1st Stage|Core Stage) Separation|^Stage Sep/, c => c.stages[0], 'off'],
  [/^(SES-1|SES|MES-1)$/, c => c.stages[1], 'light'],
  [/^Fairing/, c => c, 'nose'],
  [/^(SECO-1|SECO)$/, c => c.stages[1], 'cut'],
];

/** When what happens, in seconds after it leaves the ground: for the rockets at the sides and for each stage when it is lit, cut off, and let go. */
function timesOf(shape, plan) {
  const { stages, sides, nose } = shape,
    [first] = stages,
    told = { stages: stages.map(() => ({})), sides: {} };
  for (const [name, t] of plan ?? []) {
    const [, of, key] = NAMES.find(([is]) => is.test(name)) ?? [];
    const on = of?.(told);
    if (on && !(key in on)) on[key] = t;
  }
  const times = { stages: [], sides: null };
  if (sides) {
    const light = -(sides.early ?? EARLY[sides.fuel] ?? 2),
      off = told.sides.off ?? sides.burn + 1.5;
    times.sides = { light, cut: Math.min(sides.burn, off - 1), off };
  }
  stages.forEach((s, i) => {
    if (i === 1 && sides?.stays) times.sides.off = times.stages[0].off = told.stages[0].off ?? times.sides.cut + 1.5;
    const before = times.stages[i - 1],
      own = told.stages[i],
      hot = i && isHot(stages[i - 1]),
      light = hot ? before.off - 1.1 : (own.light ?? (i ? before.off + (s.fuel === SOLID ? 1.5 : 4) : (s.late ?? -(EARLY[s.fuel] ?? 2)))),
      cut = own.cut ?? Math.max(light, 0) + s.burn,
      last = i === stages.length - 1;
    times.stages.push({ light, cut, off: last ? Infinity : (own.off ?? cut + (stages[i].truss ? 0.5 : 3)) });
  });
  if (sides && !first.late && !sides.stays) times.sides.off = Math.min(times.sides.off, times.stages[0].cut);
  times.quick = told.quick;
  times.press = told.press;
  times.nose = nose.kind in OPENS ? (told.nose ?? nose.off) : Infinity;
  return times;
}
/** How it climbs, going by when its engines burn. Those times are its own, and the heights and speeds are what is usual for such a time. */
function wayUp(shape, times, { push, mass } = {}) {
  const { stages, sides } = shape,
    solid = !sides && stages[0].fuel === SOLID && (!stages[1] || stages[1].fuel === SOLID),
    cut = sides ? times.sides.cut : times.stages[0].cut,
    long = cut / 147,
    flying = stages.map((s, i) => ({ s, i, from: Math.max(cut, times.stages[i].light), till: times.stages[i].cut })).filter(({ s, from, till }) => !s.later && till > from + 1),
    last = flying.length ? flying.at(-1).till : cut,
    base = {
      cut,
      break: solid ? 24 * (cut / 70) ** 1.3 : 66 * long ** (long < 1 ? 1.9 : 1),
      fast: solid ? 1.75 * (cut / 70) ** 0.35 : 2.22 * long ** (long < 1 ? 1.5 : 1.2),
      steep: 28 + (147 - cut) * (long < 1 ? 0.28 : 0.08),
      push: push && mass ? clamp(((push / mass - G) * 0.65) / 1000, 0.0018, 0.012) : solid ? 0.009 : sides?.fuel === SOLID ? 0.0035 : 0.0026,
      high: solid ? 320 : 190,
      there: solid ? last * 2.3 : last,
    },
    end = solid ? 6.9 : 7.6;
  return climbOf({ ...base, end, burns: shareOut(flying, end - base.fast) });
}
/** How much faster each stage makes it, in km/s, when all of them together have to make it `left` faster. None may push harder than one can. */
function shareOut(flying, left) {
  const list = flying.map(({ s, from, till }) => ({ from, till, want: (till - from) ** 0.4 * (s.fuel === SOLID ? 1.6 : 1), most: (till - from) * (s.fuel === SOLID ? 0.047 : 0.024), more: 0 }));
  for (let open = list; open.length && left > 1e-6; open = open.filter(b => b.more < b.most - 1e-9)) {
    // What one can't take goes to the others.
    const all = open.reduce((sum, b) => sum + b.want, 0),
      each = left / all;
    for (const b of open) {
      const take = Math.min(b.want * each, b.most - b.more);
      b.more += take;
      left -= take;
    }
  }
  const all = list.reduce((sum, b) => sum + b.more, 0);
  return list.map(({ from, till, more }) => [from, till, more * (1 + Math.max(0, left) / all)]);
}

/** Turned by so many degrees around an axis, as rows. */
const turned = (axis, degrees) => {
  const [a, b, c] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => spin(v, axis, degrees * RAD));
  return [0, 1, 2].map(i => [a[i], b[i], c[i]]);
};
const STILL = turned([0, 0, 1], 0);

/**
 * `shape` is that of rockets.js, `record` what the launch library knows about the rocket, `plan` when what happens, if anybody has told, and
 * `many` whether it carries a stack of satellites.
 */
export function flightOf(shape, { record, plan, many } = {}) {
  const times = timesOf(shape, plan),
    climb = wayUp(shape, times, record),
    find = (over, from = 0) => {
      let t = from;
      while (t < climb.there && !over(t)) t += 0.5;
      return t;
    },
    pieces = piecesOf(shape, { many }),
    tall = tallOf(shape),
    kind = shape.nose.kind,
    crewed = pieces.some(p => p.key === 'tower'),
    last = times.stages.findLastIndex((s, i) => !shape.stages[i].later),
    end = times.stages[last].cut,
    /** Does anything push it at that moment? */
    pushed = t => t >= 0 && ((times.sides && t < times.sides.cut) || times.stages.some(({ light, cut }) => t >= light && t < cut));
  times.quick ??= find(t => climb.speed(t) > 0.31);
  times.press ??= Math.min(find(t => climb.height(t) > 11.5), climb.cut * 0.62);
  if (times.nose === undefined) times.nose = clamp(find(t => climb.height(t) > OPENS[kind]), climb.cut + 5, end - 5);
  // Never while two stages are letting go of each other.
  if (Number.isFinite(times.nose)) for (const { cut, off } of times.stages) if (off < 1e9 && times.nose > cut - 6 && times.nose < off + 9) times.nose = off + 12;
  times.tower = crewed ? (shape.nose.tower ?? Math.min(times.nose - 6, (times.sides?.off ?? climb.cut) + 8)) : null;
  times.end = end;

  // Whatever lets go is falling freely from then on, while the rest is still being pushed. Add that up, to know how far behind it stays.
  const n = Math.ceil((end + 130) / STEP),
    gain = new Float64Array(n + 1),
    lead = new Float64Array(n + 1),
    pull = t => (pushed(t) ? Math.max(2, (climb.speed(t + 0.5) - climb.speed(t - 0.5)) * 1000 + G * Math.cos(climb.lean(t) * RAD)) : 0);
  for (let i = 1; i <= n; i++) {
    gain[i] = gain[i - 1] + pull((i - 0.5) * STEP) * STEP;
    lead[i] = lead[i - 1] + ((gain[i] + gain[i - 1]) / 2) * STEP;
  }
  const at = t => {
      const x = clamp(t / STEP, 0, n - 1e-6),
        i = Math.floor(x),
        s = (x - i) * STEP,
        more = (gain[i + 1] - gain[i]) / STEP;
      return { fast: gain[i] + more * s, far: lead[i] + gain[i] * s + (more * s * s) / 2 };
    },
    /** How far something has fallen behind at `t` that let go at `from`, in meters. */
    behind = (from, t) => at(t).far - at(from).far - at(from).fast * (t - from);

  /** When a piece lets go. The nose of a rocket that keeps it on stays with the last stage. */
  function lets(p) {
    if (p.part === 'sides') return times.sides.off;
    if (p.stage !== undefined) return times.stages[p.stage].off;
    if (p.part === 'nose' || p.part === 'shell') return times.nose;
    if (p.part === 'tower') return times.tower;
    return p.part === 'jaws' ? times.stages[0].off : Infinity; // they belong to the first stage
  }
  /** When a piece that was hidden comes out. */
  const shows = p => (p.stage ? times.stages[p.stage - 1].off : times.nose),
    off = pieces.map(lets);
  /** Where a piece is `s` seconds after it has let go, and how it is turned: { at, turn }, around its own middle. */
  function drift(p, from, t) {
    if (p.part === 'jaws' || (p.part === 'sides' && shape.sides.stays)) return drift(pieces[0], from, t);
    const s = t - from,
      down = behind(from, t),
      middle = [p.spot?.[0] ?? 0, p.spot?.[1] ?? 0, (p.from + p.to) / 2];
    if (p.part === 'sides') {
      const [x, y] = p.spot,
        far = Math.hypot(x, y),
        out = [x / far, y / far, 0],
        swing = shape.sides.drop ? -20 : 13; // which end goes out first
      return about(middle, cross([0, 0, 1], out), swing * s * smooth(0, 1.2, s), add(mul(out, 2.2 * s + 2 * Math.min(s, 3) * smooth(0, 1.5, s)), [0, 0, -down]));
    }
    if (p.stage !== undefined) {
      const own = shape.stages[p.stage],
        again = comesBack(own); // it turns around
      return about(middle, [0, 1, 0], again ? 175 * smooth(5, 34, s) : 1.4 * s, [again ? 1.6 * Math.max(0, s - 5) : 0, 0, -down - 3 * s]);
    }
    if (p.half !== undefined) {
      const out = [0, p.half ? -1 : 1, 0],
        open = 34 * s * smooth(0, 1, s),
        hinge = add([0, 0, p.from], mul(out, p.r)); // at first it is held at its lower edge
      return about(s < 1.1 ? hinge : middle, cross([0, 0, 1], out), open, add(mul(out, 4.6 * Math.max(0, s - 0.5)), [0, 0, -down - 0.6 * s]), s < 1.1 ? null : [hinge, 34 * 1.1 * smooth(0, 1, 1.1)]);
    }
    // The tower has a rocket of its own, which pulls it up and to the side.
    const burn = Math.min(s, 2.6);
    if (p.part === 'tower') return about(middle, [0, 1, 0], 9 * s, [1.5 * s * s, 0, 16 * burn * burn + 83 * Math.max(0, s - burn) - down]);
    return about(middle, [0, 1, 0], 10 * s * smooth(0, 1, s), [2.6 * s, 0, -down - s]);
  }
  /** Turned around a point, and moved. `held` is a turn that it has made before around another point. */
  function about(point, axis, degrees, move, held) {
    const turn = turned(axis, degrees),
      swung = q => [0, 1, 2].map(i => turn[i][0] * q[0] + turn[i][1] * q[1] + turn[i][2] * q[2]);
    if (!held) return { at: add(add(point, move), mul(swung(point), -1)), turn };
    const [hinge, before] = held,
      first = turned(axis, before),
      there = add(hinge, [0, 1, 2].map(i => first[i][0] * (point[0] - hinge[0]) + first[i][1] * (point[1] - hinge[1]) + first[i][2] * (point[2] - hinge[2])));
    return { at: add(add(there, move), mul(swung(point), -1)), turn };
  }

  /** How hard a group of engines pushes, from 0 to 1. */
  function power(fuel, { light, cut }, t) {
    if (fuel === SOLID) return smooth(light - 0.1, light + 0.35, t) * (1 - smooth(cut - 2.5, cut + 1.8, t));
    return smooth(light, light + (fuel === HYDROGEN ? 2.6 : 1.5), t) * (1 - smooth(cut - 0.3, cut + 0.35, t));
  }
  const timesFor = p => (p.part === 'sides' ? times.sides : times.stages[p.stage]);

  /** What is left of it: from where to where it goes. */
  const rest = t => {
      const on = pieces.filter((p, i) => t < off[i] && !(p.hidden && t < shows(p)));
      return [Math.min(...on.map(p => p.from)), Math.max(...on.map(p => p.to))];
    },
    changes = [...new Set(off.filter(Number.isFinite))].sort((a, b) => a - b),
    lasting = changes.map(t => [t, rest(t - 0.01), rest(t + 0.01)]);
  /** From where to where it goes, as the eye follows: that takes a few seconds, whenever something has let go. */
  function span(t) {
    let [low, high] = rest(-100);
    for (const [when, from, to] of lasting) {
      if (t < when) break;
      const u = smooth(0.8, 6, t - when);
      low += (to[0] - from[0]) * u;
      high += (to[1] - from[1]) * u;
    }
    return { low, high, middle: (low + high) / 2, long: high - low };
  }

  return {
    shape,
    pieces,
    climb,
    times,
    tall,
    /** How high above the ground its lower end stands on the pad. */
    stand: clamp(tall * 0.075, 1.5, 9),
    end,
    span,
    pushed,
    /** Where every piece is: { p, at, turn, off, on }, less those that nobody could see. `off` is for how long it has been alone. */
    piecesAt(t) {
      return pieces.flatMap((p, i) => {
        if (p.hidden && t < shows(p)) return [];
        const s = t - off[i];
        if (s <= 0) return [{ p, at: [0, 0, 0], turn: STILL, off: 0 }];
        const moved = drift(p, off[i], t);
        return s < 75 && moved.at[2] > -9e3 ? [{ p, ...moved, off: s }] : [];
      });
    },
    /** What burns: { p, fuel, power }, for every group of engines. */
    firesAt: t => pieces.filter(p => p.engines?.length).map(p => ({ p, fuel: p.fuel, power: power(p.fuel, timesFor(p), t) })).filter(f => f.power > 0.004),
    /** What the stage that is burning now is called, or null: "sides", or the number of a stage. */
    burning: t => (times.sides && t < times.sides.cut && t >= times.sides.light ? 'sides' : times.stages.findIndex(({ light, cut }) => t >= light && t < cut)),
  };
}

const TURNS = ['first', 'second', 'third', 'fourth'];
/** What happens on the way up, in order: [what, seconds after it leaves the ground]. The words for it are in about/ascent.js. */
export function momentsOf({ shape: { stages, sides }, times: T, climb, end }) {
  const first = Math.min(sides ? T.sides.light : Infinity, stages[0].late ? Infinity : T.stages[0].light),
    list = [
      ['light', first < 0 ? first : Infinity], // with solid fuel it leaves at the same moment
      ['leave', 0],
      ['quick', T.quick],
      ['press', T.press],
      ['late', stages[0].late ? T.stages[0].light : Infinity],
      ['sides', sides && !sides.stays ? T.sides.off : Infinity],
      ['tower', T.tower ?? Infinity],
      ['nose', T.nose],
      ['end', end],
    ];
  T.stages.forEach(({ off, light }, i) => {
    if (off < end && !i) list.push(['first', off]);
    if (i && light < end) list.push([TURNS[i], light]);
  });
  let space = 0;
  while (space < end && climb.height(space) < 100) space += 0.5;
  if (space < end) list.push(['space', space]);
  return list.filter(([, t]) => t <= end).sort((a, b) => a[1] - b[1]);
}

/** Launches by these names carry many satellites, stacked on top of each other. */
const STACKS = /Starlink|SatNet|Guo ?wang|Hulian|Qianfan|Kuiper|Amazon Leo|OneWeb|Lightspeed|Rassvet|SDA Tranche|Iridium|Globalstar/i,
  /** What ship it is, where the library doesn't say so by itself. */
  SHIPS = [
    [/^(USCV-|Crew-)\d|^(Dragon )?(CRS-|SpX-)|^Cargo Dragon|^Axiom|^Ax-|^Vast-PAM|^Haven-1 Crew/i, 'Dragon'],
    [/^Soyuz MS/i, 'Soyuz MS'],
    [/^Progress/i, 'Progress'],
    [/^Shenzhou/i, 'Shenzhou'],
    [/^Gaganyaan/i, 'Gaganyaan'],
  ];
/** What goes up in a launch by that name: whether it is a stack of satellites, and which ship, if it is one. `ship` is what the library says. */
export const loadOf = (name, ship) => ({ many: STACKS.test(name), ship: ship || (SHIPS.find(([is]) => is.test(name))?.[1] ?? '') });

/**
 * Where a rocket is in its flight, along the axes of the Earth: `at`, from the middle of the Earth in km, for the point where it stood on its pad,
 * and which way its own axes point: { x, y, z }. `up` and `ahead` are those of the ground below it.
 */
export function poseAt(flight, pad, azimuth, t) {
  const { up, east, north } = compass(pad.lat, pad.lon),
    way = add(mul(north, Math.cos(azimuth * RAD)), mul(east, Math.sin(azimuth * RAD))),
    side = cross(up, way),
    gone = flight.climb.far(t) / 6371,
    here = spin(up, side, gone),
    ahead = cross(side, here),
    lean = flight.climb.lean(t) * RAD,
    z = add(mul(here, Math.cos(lean)), mul(ahead, Math.sin(lean))),
    x = add(mul(ahead, Math.cos(lean)), mul(here, -Math.sin(lean)));
  return { at: mul(here, EARTH_R + flight.climb.height(t) + flight.stand / 1000), x, y: cross(z, x), z, up: here, ahead, side };
}
