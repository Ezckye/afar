// Next to a rocket on its way up: where it is, the light that falls on it, its fire and its smoke, and the names of its parts.
import { rocketry } from '../gl/rocket.js';
import { poseAt } from '../ascent.js';
import { curve } from '../shots.js';
import { SHIP, padOf } from '../pad.js';
import { HYDROGEN, KEROSENE, METHANE, PROPANE, SOLID, STORED, WAX } from '../rockets.js';
import { BODIES, EARTH_R, compass, earth, earthTurn } from '../astro.js';
import { RAD, add, apply, clamp, cross, dot, len, lerp, mix, mul, smooth, sub, transpose, unit } from '../math.js';
import { lineBatch } from './frame.js';

/** What a camera looks at is called "rise:" and the name of the launch. */
export const rise = slug => `rise:${slug}`;
const read = focus => (focus?.startsWith('rise:') ? focus.slice(5) : null);

/** How much red, green and blue light the air takes away on a path straight up, as in gl/earth.js. */
const AIR = [0.0464 + 0.01 + 0.015, 0.108 + 0.028 + 0.015, 0.265 + 0.0013 + 0.015],
  THIN = 8, // km. So much higher, there is a third of the air left
  SUNLIGHT = 1.9,
  LONG = 400, // the most corners that a ribbon of smoke has
  WAY = [1, 0.74, 0.4]; // the color of the line that shows where it has been

/** How much air a path crosses on its way out to space, from so many km up, with `c` for the cosine of its angle from straight up. See gl/earth.js. */
function airmass(km, c) {
  const h = km / THIN,
    r = EARTH_R / THIN + h,
    k = Math.sqrt(1.5708 * r);
  if (c >= 0) return (k / ((k - 1) * c + 1)) * Math.exp(-h);
  const low = r * Math.sqrt(Math.max(0, 1 - c * c));
  return 2 * Math.sqrt(1.5708 * low) * Math.exp(Math.min(EARTH_R / THIN - low, 50)) - (k / ((1 - k) * c + 1)) * Math.exp(-h);
}
/** The sunlight that is left up there, as red, green and blue. */
export const sunlightAt = (km, c) => AIR.map(k => SUNLIGHT * Math.exp(-k * 0.8 * Math.max(0, airmass(km, c))));
/** For someone on the ground whose way up is `up`: how much of the light of something gets through the air. `p` is where it is, in meters from the eye. */
function through(p, up) {
  const far = len(p) / 1000,
    km = Math.max(0.001, dot(p, up) / 1000 + far ** 2 / 2 / EARTH_R);
  return AIR.map(k => Math.exp((-k * 0.8 * far * (1 - Math.exp(-km / THIN))) / km));
}
/** How much air there is so many km up, in kg for a cubic meter. After the U.S. Standard Atmosphere of 1976. */
const AIR_AT = curve([[0, 0.088], [20, -1.05], [40, -2.4], [60, -3.51], [80, -4.73], [100, -6.25], [120, -7.65], [150, -8.68], [200, -9.6], [300, -10.7], [400, -11.55], [600, -13]]),
  airAt = km => 10 ** AIR_AT(km);
/** The wind high above the ground, in meters a second toward the east and the north. It blows another way at every height, and so it bends the trail. */
const windAt = km => {
  const strong = smooth(0.3, 5, km) * (6 + 15 * Math.exp(-(((km - 12) / 7) ** 2)));
  return [strong * (Math.sin(km * 0.55 + 0.6) + 0.5 * Math.sin(km * 1.31 + 2)), strong * (0.8 * Math.sin(km * 0.43 + 4) + 0.5 * Math.cos(km * 1.07))];
};

/**
 * What fire looks like, by what burns. `long` counts in widths of the engines, `thick` is how hard it is to see through, `shock` how clear the
 * bright knots in it are, and `smoke` how much of that it leaves.
 */
const FIRES = {
  [KEROSENE]: { heart: [13, 10, 5.6], body: [7.4, 3.3, 0.8], rim: [2.4, 0.5, 0.08], long: 29, thick: 1.15, shock: 0.4, smoke: 0.2, light: [1, 0.6, 0.28] },
  [PROPANE]: { heart: [8, 6.6, 4.6], body: [3.4, 1.7, 0.6], rim: [0.9, 0.3, 0.16], long: 24, thick: 0.7, shock: 1, smoke: 0.12, light: [1, 0.64, 0.36] },
  [METHANE]: { heart: [6.8, 5.6, 6.6], body: [2.7, 1.35, 1.25], rim: [0.5, 0.24, 0.62], long: 27, thick: 0.34, shock: 2.4, smoke: 0.07, light: [1, 0.68, 0.6] },
  [HYDROGEN]: { heart: [2.4, 2.7, 3.3], body: [0.5, 0.45, 0.72], rim: [0.2, 0.15, 0.34], long: 15, thick: 0.05, shock: 3, smoke: 0.05, light: [0.8, 0.74, 0.9] },
  [STORED]: { heart: [5.2, 3.7, 2], body: [1.7, 0.78, 0.26], rim: [0.6, 0.2, 0.05], long: 17, thick: 0.4, shock: 0.8, smoke: 0.12, light: [1, 0.62, 0.34] },
  [SOLID]: { heart: [16, 14, 10], body: [10, 6.4, 2.6], rim: [4, 1.6, 0.36], long: 25, thick: 3, shock: 0, smoke: 1, light: [1, 0.78, 0.46] },
  [WAX]: { heart: [8, 6.2, 3.2], body: [4.2, 1.9, 0.46], rim: [1.6, 0.34, 0.06], long: 22, thick: 1.4, shock: 0, smoke: 0.5, light: [1, 0.62, 0.3] },
};
const WHITE = [0.86, 0.86, 0.85],
  RUST = [0.7, 0.27, 0.08], // the gas that some of the stored liquids give off before they burn well
  random = seed => {
    let n = seed;
    return () => ((n = (Math.imul(n, 1103515245) + 12345) & 0x7fffffff), n / 0x7fffffff);
  };

export function ascentLayer(studio) {
  const { gl, draw: marks } = studio,
    gpu = rocketry(gl);
  let on = null, // the flight that is being watched
    now = null, // what this frame has worked out about it
    spots = [], // where its parts are on the screen
    near = 1, // how far away we are, in km
    before = 0, // the moment in the last picture
    moving = false,
    held = null; // how long it had flown when everyone left
  const cloud = new Float32Array(260 * 8),
    ribbon = new Float32Array(LONG * 12);

  /** Where it is, and which way everything points, along the axes of the sky. The same answer for all who ask during one frame. */
  function stateOf(ms) {
    if (now?.ms === ms && now.on === on) return now;
    const t = held ?? (ms - on.at) / 1000,
      turn = earthTurn(ms),
      pose = poseAt(on.flight, on.pad, on.azimuth, t),
      home = earth(ms),
      out = v => apply(turn, v),
      [x, y, z, up, ahead] = [pose.x, pose.y, pose.z, pose.up, pose.ahead].map(out),
      from = out(pose.at), // from the middle of the Earth
      span = on.flight.span(t),
      sun = unit(mul(add(home, from), -1)),
      km = on.flight.climb.height(t);
    now = { on, ms, t, turn, x, y, z, up, ahead, left: cross(up, ahead), from, at: add(home, from), span, sun, km, high: dot(up, sun) };
    return now;
  }
  /** Where the pad is, measured from the middle of the Earth. */
  const padAt = turn => {
    const { up } = compass(on.pad.lat, on.pad.lon);
    return apply(turn, mul(up, EARTH_R));
  };

  /** The point that the camera looks at, in meters from the foot of the rocket. */
  const middleOf = s => s.span.middle + layer.aim * s.span.long;
  const focusOf = s => add(s.at, mul(s.z, middleOf(s) / 1000));

  const layer = {
    /** How much sunlight shone right into the lens in the last picture. */
    glare: 0,
    /** How far from the middle of the rocket we look, toward its tip, in lengths of the rocket. */
    aim: 0,
    /** Whether its parts have their names next to them. */
    naming: false,
    /** Nobody watches any more. It stays where it is until the camera has left. */
    leave() {
      held = now?.t ?? 0;
      layer.naming = false;
    },
    /** What the parts are called, by their kind. See about/ascent.js. */
    parts: {},
    /**
     * The flight to watch: { slug, flight, pad, azimuth, at, afloat, soot, watch }, or null when it is over. `at` is when it leaves, in ms. `watch` is where
     * someone stands on the ground to see it: { near, over, hills, km, toPad }, see ../lookout.js, or null if we are beside it.
     */
    set(ride) {
      now = held = null;
      studio.touch();
      if (on && on.flight === ride?.flight) return Object.assign(on, ride);
      if (on?.shapes) {
        for (const s of new Set(on.shapes.values())) gpu.drop(s);
        for (const t of on.nests.values()) gpu.dropNest(t);
        gpu.drop(on.padShape);
      }
      on = ride && { ...ride };
    },
    get ride() {
      return on;
    },
    /** For the camera: the middle of what is left of it, or near that. */
    where: (focus, ms) => (on && read(focus) === on.slug ? focusOf(stateOf(ms)) : null),
    /** And the axes that its angles are counted from: x is the way it flies, over the ground, and z is up. */
    axes(focus, ms) {
      if (!on || read(focus) !== on.slug) return null;
      const s = stateOf(ms);
      return { x: s.ahead, y: s.left, z: s.up, low: layer.lowest(ms, near) };
    },
    /** How far below it the camera can go before it meets the ground: the lowest angle, in degrees, from so many km away. */
    lowest(ms, dist) {
      const s = stateOf(ms),
        high = s.km + (middleOf(s) * dot(s.z, s.up) + on.flight.stand) / 1000 - 0.004;
      return high >= dist ? -88 : -Math.asin(clamp(high / dist)) / RAD;
    },
    sunFrom(ms) {
      const s = stateOf(ms);
      return [dot(s.ahead, s.sun), dot(s.left, s.sun), dot(s.up, s.sun)];
    },
    /** How close and how far the camera may go, in km. */
    reach(focus) {
      return on && read(focus) === on.slug ? [on.flight.tall * 0.00035, 9000] : null;
    },
    prepare(f, view, flying) {
      f.rise = f.climb = f.watch = 0;
      if (held !== null && !flying) layer.set(null);
      if (!on) return;
      near = f.dist;
      moving = f.ms !== before;
      before = f.ms;
      if (on.watch && f.ground > 0) f.watch = f.ground;
      if (f.watch) return;
      const s = stateOf(f.ms);
      if (len(sub(f.base, focusOf(s))) > Math.max(1, f.dist * 0.5)) return;
      f.climb = smooth(90, 900, f.dist) * smooth(5e4, 2e4, f.dist);
      f.rise = smooth(320, 160, f.dist);
      // By day the sky is too bright for stars, and so is whatever the Sun shines on.
      layer.glare = smooth(-0.14, 0.02, s.high) * lerp(1.25, 0.85, smooth(30, 100, s.km));
    },
    get busy() {
      return !!on && moving && near < 400;
    },
    draw,
    drawUp,
    pick(x, y, reach) {
      let best = null,
        least = 1;
      for (const { key, on: at, size } of spots) {
        const far = Math.hypot(at.x - x, at.y - y) / Math.max(reach, Math.min(size * 0.4, 50));
        if (far < least) [best, least] = [key, far];
      }
      return best && { stagepart: best };
    },
    spotOf: key => spots.find(s => s.key === key)?.on ?? null,
  };

  /** Hand everything over to the graphics card, once there is something to draw. */
  function load() {
    if (on.shapes) return;
    gpu.ready();
    const { flight, afloat } = on,
      shapes = new Map(),
      same = new Map(),
      nests = new Map();
    for (const p of flight.pieces) {
      if (!same.has(p.mesh)) same.set(p.mesh, gpu.shape(p.mesh));
      shapes.set(p, same.get(p.mesh));
      if (p.engines?.length) {
        const wide = Math.max(...p.engines.map(e => Math.hypot(e.x, e.y) + e.r));
        p.fire = { wide, jet: p.engines[0].r * 2 };
        nests.set(p, gpu.nest(p.engines.map(e => ({ x: e.x / wide, y: -e.y / wide, r: e.r / wide }))));
      }
    }
    const pad = padOf(flight.shape, { afloat, stand: flight.stand });
    Object.assign(on, { shapes, nests, padShape: gpu.shape(pad.mesh), padWide: pad.wide, lamps: pad.lamps, puffs: puffsFrom(flight, afloat) });
  }

  /** Smoke from the pad, worked out beforehand: when each ball of it leaves, which way, how far it gets, and how large it grows. */
  function puffsFrom(flight, afloat) {
    const next = random(77),
      { shape, times, climb } = flight,
      groups = flight.pieces.filter(p => p.engines?.length && (p.part === 'sides' || (p.stage === 0 && !shape.stages[0].late))),
      size = Math.sqrt(groups.reduce((sum, p) => sum + p.fire.wide ** 2, 0)) / 1.8, // 1 for a Falcon 9
      first = Math.min(...[times.sides?.light, shape.stages[0].late ? null : times.stages[0].light].filter(v => v !== null && v !== undefined));
    let clear = 0;
    while (climb.height(clear) * 1000 < 190 * size) clear += 0.5;
    return {
      size,
      red: groups.some(p => p.fuel === STORED),
      list: Array.from({ length: 150 }, () => {
        const u = next(),
          leaves = first + 0.25 + (clear - first) * u ** 0.85,
          ditch = !afloat && next() < 0.62,
          side = next() < 0.5 ? 1 : -1,
          turn = ditch ? (side > 0 ? 0 : Math.PI) + (next() - 0.5) * 0.7 : next() * Math.PI * 2;
        return { leaves, turn, reach: (ditch ? lerp(40, 128, next()) : lerp(16, 74, next())) * size, grows: lerp(0.7, 1.35, next()), rises: lerp(0.15, 1, next() ** 2), seed: next(), slow: lerp(1.6, 3.6, next()) };
      }),
    };
  }

  /** All that a frame has to know about it, wherever we look from: where it is, what burns, and the light that falls on it. */
  function survey(f) {
    const s = stateOf(f.ms),
      { flight } = on,
      { t, km } = s,
      base = mul(sub(s.at, f.eye), 1000), // from the eye to the foot of the rocket, in meters
      put = (x, y, z) => add(base, add(add(mul(s.x, x), mul(s.y, y)), mul(s.z, z))),
      axes = transpose([s.x, s.y, s.z]), // from the axes of the rocket to those of the sky
      away = Math.max(1, len(put(0, 0, s.span.middle))),
      big = s.span.long,
      night = smooth(0.06, -0.12, s.high),
      air = Math.exp(-km / 7.6),
      thin = km / 17.5, // tenfold less air for each of these
      sunlight = sunlightAt(km, s.high),
      fires = flight.firesAt(t).map(fire => ({ ...fire, kind: FIRES[fire.fuel], wide: fire.p.fire.wide })),
      moved = new Map(flight.piecesAt(t).map(m => [m.p, m])),
      space = smooth(8, 45, km),
      gain = lerp(1.12, 1, space);
    let bright = 0;
    for (const { p, wide, power } of fires) bright += moved.has(p) ? wide * wide * power : 0;
    const main = fires.filter(({ p }) => moved.get(p)?.off === 0).sort((a, b) => b.wide * b.power - a.wide * a.power)[0],
      near = main ? put(0, 0, main.p.mouth - Math.min(6, main.wide * 3)) : base,
      flash = 0.94 + 0.06 * Math.sin(f.view.uTime * 47) * Math.sin(f.view.uTime * 29),
      light = {
        uSun: s.sun,
        uSunlight: sunlight,
        uUp: s.up,
        uAbove: [0.045, 0.075, 0.12].map((v, i) => v * SUNLIGHT * 2.1 * smooth(-0.12, 0.3, s.high) * Math.exp(-km / 11) + [0.006, 0.0075, 0.011][i]),
        uBelow: [0.115, 0.125, 0.13].map((v, i) => v * lerp(1, 1.5, space * (i / 2)) * SUNLIGHT * smooth(-0.05, 0.6, s.high) + [0.004, 0.005, 0.007][i]),
        uFire: near,
        uFirelight: mul(main?.kind.light ?? [0, 0, 0], 260 * bright * flash * Math.exp(-thin * 0.5)),
        uLamps: mul([1, 0.97, 0.9], 0.62 * night * smooth(0.5, 0.12, km)),
        uGain: gain,
        uSpace: space,
        uHome: [0, 0, 0],
      },
      ground = mul(sub(add(earth(f.ms), padAt(s.turn)), f.eye), 1000);
    return { s, put, base, ground, axes, away, big, night, air, thin, fires, moved, space, sunlight, light, main, bright };
  }
  /** Everything about it that is solid, as gpu.hulls wants it. */
  function solidOf({ s, put, axes, moved, ground }) {
    const { flight } = on,
      { t } = s,
      cans = [...moved.values()].filter(m => m.off === 0).map(({ p }) => ({ can: [p.spot?.[0] ?? 0, p.spot?.[1] ?? 0, p.r, 0], ends: [p.from, p.to] })),
      solid = [...moved.values()].map(({ p, at, turn, off }) => {
        const own = p.spot ? spin2(p.turn) : null,
          whole = turnBy(axes, turn, own),
          place = add(at, p.spot ? apply(turn, [p.spot[0], p.spot[1], p.from]) : [0, 0, 0]);
        return {
          shape: on.shapes.get(p),
          at: put(...place),
          turn: whole,
          cans: off ? [] : own ? cans.map(c => aside(c, p, own)) : cans,
          soot: p.stage === 0 || p.part === 'sides' ? (on.soot ?? 0) : 0,
          long: p.to - p.from,
          hot: p.stage > 0 && p.engines.length && !flight.shape.stages[p.stage].cooled ? [smooth(1, 14, t - flight.times.stages[p.stage].light) * (t < flight.times.stages[p.stage].cut ? 1 : Math.exp((flight.times.stages[p.stage].cut - t) / 3)), p.mouth, Math.max(0.6, p.engines[0].r * 2.6)] : [0, 0, 1],
        };
      });
    if (len(ground) < 30e3) solid.push({ shape: on.padShape, at: ground, turn: transpose(padAxes(s)) });
    return solid;
  }
  /** The axes of the pad: the way it flies, to the left, and up. */
  function padAxes(s) {
    const { up } = compass(on.pad.lat, on.pad.lon),
      way = wayOut();
    return [way, cross(up, way), up].map(v => apply(s.turn, v));
  }

  function draw(f, chosen) {
    if (f.climb) drawWay(f);
    if (!f.rise) return;
    load();
    const now = survey(f),
      { s, put, ground, away, big, moved, space, sunlight, light } = now;
    spots = [];
    if (len(ground) < 60e3) drawYard(f, s, light, ground);
    // Now all that is solid. Whatever is far away has to fit in as well.
    gpu.open(f, { near: clamp((away - big) * 0.4, 0.5, 40), far: 4e5 });
    gpu.hulls(solidOf(now), light);
    gpu.soften();
    drawSmoke(f, now);
    layer.shine = Math.max(...sunlight) / SUNLIGHT;
    gpu.close(f, {
      sun: s.sun,
      glare: { wide: Math.asin(BODIES.sun.r / len(s.at)), color: layer.shine ? mul(sunlight, 1 / Math.max(...sunlight, 1e-6)) : [0, 0, 0], power: layer.shine * lerp(0.55, 1, space), big: 1 },
      world: { at: mul(add(s.from, mul(sub(f.eye, s.at), 1)), -1 / EARTH_R), air: [0, 0, 0] },
      fade: f.space * f.rise,
    });
    nameParts(f, s, moved, put, chosen);
  }

  /** As someone on the ground sees it: the land, the rocket above it, what that leaves in the air, and its light on all of this. */
  function drawUp(f, here) {
    load();
    const now = survey(f),
      { ground, away, big, night, main, light } = now,
      { watch } = on,
      { up, east, north, sun } = here,
      high = dot(up, sun),
      fade = f.ground * f.exposure,
      shown = fade * (watch.near ? 1 : smooth(-1.5, 0.5, Math.asin(clamp(dot(now.base, up) / len(now.base), -1, 1)) / RAD));
    spots = [];
    light.uHome = up;
    // At dusk, what is in the shadow is about as bright as the sky that lights it. And a telescope gathers light.
    const dusk = smooth(-0.3, -0.02, high) ** 2 * smooth(0.2, 0, high);
    light.uAbove = light.uAbove.map((v, i) => (v + [0.032, 0.056, 0.14][i] * dusk) * (1 + 7 * night * smooth(4, 0.8, f.fov)));
    let shore = null;
    if (watch.near) {
      const at = main ? now.put(0, 0, main.p.mouth - 12 * main.wide) : now.base,
        left = through(at, up),
        axes = padAxes(now.s),
        lamps = on.lamps.map(p => p.reduce((sum, v, i) => add(sum, mul(axes[i], v)), ground));
      shore = {
        ...f.air,
        uEast: east,
        uNorth: north,
        uZenith: [...up, 1],
        uSun: sun,
        uSunlight: sunlightAt(0, high),
        uSky: light.uAbove,
        // To eyes that are used to the dark, its fire is as bright as day.
        uFire: at,
        uFirelight: main ? main.kind.light.map((v, i) => v * left[i] * now.bright ** 0.7 * main.power ** 0.3 * Math.exp(lerp(Math.log(3e3), Math.log(1.6e6), night))) : [0, 0, 0],
        uLampAt: lamps.flat(),
        uLamplight: mul([1, 0.95, 0.86], 2e4 * night),
        uOver: watch.over,
        uToPad: watch.toPad * RAD,
        uFar: watch.km * 1000,
        uHigh: -dot(ground, up) - (watch.km * 1000) ** 2 / 2 / (EARTH_R * 1000),
        uHills: watch.hills * RAD,
        uSeed: here.seed,
        uTime: f.view.uTime % 600,
        uFade: fade,
      };
      studio.shore(f, { ...shore, uFront: 0 });
      now.lamps = lamps;
    }
    gpu.open(f, { near: clamp((Math.min(away, len(ground)) - big) * 0.3, 1, 5e4), far: 4e6 });
    if (f.pixels(big / 2, away) > 0.6) gpu.hulls(solidOf(now), light);
    gpu.soften();
    if (now.lamps && night > 0)
      for (const at of now.lamps) {
        const far = len(at);
        gpu.glow(f, { at, size: Math.max(f.radiusFor(8, far), 7), tint: mul([1, 0.95, 0.86], 0.85 * night), deep: far * 0.9 });
      }
    drawSmoke(f, now, up);
    gpu.close(f, { sun: mul(f.fwd, -1), glare: { wide: 0, color: [0, 0, 0], power: 0 }, fade: shown });
    if (!watch.near && shown > 0 && now.fires.length && smooth(0.06, -0.12, high) < 0.5 && away > 25e4) {
      const spot = f.screen(now.base);
      if (spot) f.label({ id: 'now', ...spot, text: 'Here, but too faint to see', kind: 'date', rank: 9, fade: shown });
    }
    if (shore) studio.shore(f, { ...shore, uFront: 1 });
  }
  /** From farther away: the way that it has come, and the one that lies ahead. */
  function drawWay(f) {
    const s = stateOf(f.ms),
      lines = lineBatch(f.px.ratio),
      home = earth(f.ms),
      end = on.flight.end,
      at = t => f.rel(add(home, apply(s.turn, poseAt(on.flight, on.pad, on.azimuth, t).at))),
      run = (from, to) => {
        const n = Math.max(1, Math.ceil((to - from) / 6));
        return Array.from({ length: n + 1 }, (_, i) => at(lerp(from, to, i / n)));
      },
      gone = clamp(s.t, 0, end + 60);
    if (gone < end) lines.path(run(gone, end), [...WAY, 0.3 * f.climb * f.space], { width: 1.4 });
    if (gone > 0) lines.path(run(0, gone), [...WAY, 0.95 * f.climb * f.space], { width: 2.4 });
    marks.drawLines(f, lines.list);
    const mark = (id, t, text) => {
      const p = at(t),
        spot = !f.hidden(mul(p, 0.9995)) && f.screen(p);
      if (spot) f.label({ id: 'date' + id, ...spot, text, kind: 'date', rank: 9, fade: f.climb * f.space });
    };
    mark('pad', 0, 'It leaves from here');
    if (gone > 30) mark('now', gone, on.name ?? 'The rocket');
  }
  const wayOut = () => {
    const { east, north } = compass(on.pad.lat, on.pad.lon);
    return add(mul(north, Math.cos(on.azimuth * RAD)), mul(east, Math.sin(on.azimuth * RAD)));
  };
  /** Turned around the axis of the rocket, as rows. */
  const spin2 = degrees => {
    const [c, s] = [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  };
  const product = (a, b) => a.map(r => [0, 1, 2].map(i => r[0] * b[0][i] + r[1] * b[1][i] + r[2] * b[2][i]));
  const turnBy = (axes, turn, own) => (own ? product(product(axes, turn), own) : product(axes, turn));
  /** Another round thing next to a rocket at the side, in the axes of that rocket. */
  function aside({ can, ends }, p, own) {
    const [x, y] = [can[0] - p.spot[0], can[1] - p.spot[1]];
    return { can: [own[0][0] * x + own[1][0] * y, own[0][1] * x + own[1][1] * y, can[2], 0], ends: [ends[0] - p.from, ends[1] - p.from] };
  }

  function drawYard(f, s, light, at) {
    const { up, east, north } = compass(on.pad.lat, on.pad.lon),
      [e, n, u] = [east, north, up].map(v => apply(s.turn, v)),
      way = wayOut(),
      { flight } = on,
      low = -dot(at, u), // how high the eye is above the ground
      foot = add(at, mul(sub(s.at, add(earth(f.ms), padAt(s.turn))), 1000));
    if (low < 0.5) return;
    gpu.yard(f, light, {
      at: add(at, mul(u, on.afloat ? -SHIP[2] : 0.02)),
      east: e,
      north: n,
      reach: 2600,
      fade: f.space * f.rise * smooth(30e3, 12e3, low),
      pad: on.padWide,
      tall: [Math.max(0.5, flight.shape.stages[0].wide / 2), flight.tall],
      foot,
      along: s.z,
      way: [dot(way, east), dot(way, north)],
      ship: on.afloat ? SHIP : null,
    });
  }

  /** Fire and smoke, from the far side to the near one. */
  function drawSmoke(f, { s, put, ground, light, fires, moved, thin, main, night }, up = null) {
    const { flight, puffs } = on,
      { km } = s,
      dense = fires.length ? Math.max(...fires.map(({ kind }) => kind.smoke)) : 0,
      count = padSmoke(f, s, ground, puffs, dense),
      corners = trailOf(f, s),
      pixel = f.radiusFor(1, 1) / f.px.ratio, // how large one dot of the picture is, seen from 1 away
      tint = puffs.red ? mix(WHITE, RUST, 0.85 * Math.exp(-Math.max(0, s.t) / 18)) : WHITE,
      low = { ...light, uSunlight: sunlightAt(0, dot(apply(s.turn, compass(on.pad.lat, on.pad.lon).up), s.sun)) }; // the cloud stays on the ground, where the Sun may have set
    if (corners) gpu.trail(f, light, ribbon, corners, tint);
    const fire = () => {
      const steps = f.quality < 0.7 ? 16 : f.quality > 1.2 ? 44 : 26;
      for (const { p, power, kind, wide, fuel } of fires) {
        const m = moved.get(p);
        if (!m) continue;
        const spread = 0.028 + Math.min(1.15, 0.17 * thin ** 1.25),
          foot = [p.spot?.[0] ?? 0, p.spot?.[1] ?? 0, p.mouth + (p.spot ? p.from : 0)],
          nozzle = put(...add(m.at, apply(m.turn, foot))),
          turn = turnBy(transpose([s.x, s.y, s.z]), m.turn, null),
          rows = transpose(turn),
          axes = [rows[0], rows[1], mul(rows[2], -1)],
          far = len(nozzle),
          below = dot(nozzle, mul(axes[2], -1)) > 0, // are we on the side that the fire comes out of?
          fade = Math.exp(-Math.max(0, thin - 0.3) * (fuel === SOLID ? 0.34 : 0.62)),
          floor = Math.max(0.5, (s.km * 1000 + flight.stand + (p.from ?? 0)) / Math.max(0.05, dot(s.z, s.up))),
          long = wide * kind.long * (1 + 0.9 * Math.min(thin, 2.2)) * lerp(0.35, 1, power),
          left = up ? through(nozzle, up) : [1, 1, 1],
          seen = color => color.map((v, i) => v * left[i]);
        if (up) spark(f, { at: nozzle, axes, wide, long, power, kind, far, left, night, thin, own: m.off === 0 });
        if (up ? wide / far < pixel * 0.35 : far > 60e3) continue;
        gpu.fire(f, {
          at: nozzle,
          axes,
          wide,
          long,
          spread,
          power: power * fade,
          nest: on.nests.get(p),
          deep: far - (below ? wide * 2.5 : 0),
          floor: Math.max(0, floor),
          heart: seen(kind.heart),
          body: seen(kind.body),
          rim: seen(kind.rim),
          thick: kind.thick * Math.exp(-thin * 1.1),
          shock: kind.shock * power * smooth(2.2, 0.4, thin),
          jet: p.fire.jet,
          steps,
          gain: 0.5,
        });
        if (up) continue;
        if (thin > 1.1 && m.off === 0) {
          const strong = power * smooth(1.1, 3, thin),
            sunny = Math.max(...light.uSunlight) / SUNLIGHT;
          gpu.fan(f, {
            at: nozzle,
            axes,
            size: wide,
            wider: wide * Math.min(9000, 5 * Math.exp(km / 13)),
            open: Math.min(1.15, 0.3 + 0.21 * thin),
            tint: mul([0.62, 0.72, 0.9], strong * (0.02 + 0.2 * sunny * smooth(1.1, 2.6, thin)) * (0.35 + kind.smoke * 0.9)),
            inner: mul(kind.body, strong * 0.05),
            gain: 1,
          });
        }
        const glow = wide * lerp(9, 16, night) * (1 + thin * 0.5);
        gpu.glow(f, { at: add(nozzle, mul(axes[2], wide * 3)), size: glow, tint: mul(kind.light, power * fade * lerp(0.16, 0.6, night) * smooth(0, 60, far / wide)), deep: far - wide * 3 });
      }
    };
    // Balls of smoke behind the fire come first, and then those in front of it.
    const split = main ? len(put(0, 0, main.p.mouth)) : 0;
    let behind = 0;
    while (behind < count && order[behind].d > split) behind++;
    if (behind) gpu.puffs(f, low, cloud, behind, tint);
    fire();
    if (count > behind) gpu.puffs(f, low, cloud.subarray(behind * 8), count - behind, tint);
  }
  let order = [];
  /** From the ground, the fire is a light in the sky, long after nobody could make out its shape. High up its gas goes out to all sides, and shines in the Sun. */
  function spark(f, { at, axes, wide, long, power, kind, far, left, night, thin, own }) {
    const s = now,
      speck = f.radiusFor(1, far), // how large something is out there that looks as large as a dot on an ordinary screen
      drowned = lerp(smooth(500, 150, far / 1000), 1, night), // by day the sky in front of it is brighter from far away
      strong = (wide * wide * power * (49 / 3.4) / (far / 1000) ** 2) ** 0.22 * drowned, // 1 for a Falcon 9 on a pad that is 7 km away
      seen = (c, k) => c.map((v, i) => v * left[i] * strong * k),
      tail = axes[2],
      flat = cross(tail, unit(at)),
      sheer = len(flat), // 1 if we see it from the side, and 0 from right behind it
      small = smooth(1.7, 0.6, wide / speck), // is it too small for the fire itself?
      middle = add(at, mul(tail, Math.min(wide * 9, far * 0.1))),
      deep = far * 0.98;
    if (!drowned) return;
    if (own && thin > 2) drawBell(f, { s, at, axes, wide, power, kind, far, left, night });
    gpu.glow(f, { at: middle, size: Math.min(far * 0.14, speck * 190) * strong ** 0.4, tint: seen(kind.light, 0.12 * night), deep });
    gpu.glow(f, { at: middle, size: Math.max(wide * 30, speck * 54 * strong ** 0.6), tint: seen(kind.light, lerp(0.1, 0.36, night)), deep });
    if (small <= 0) return;
    gpu.streak(f, {
      at,
      along: tail,
      side: sheer > 0.02 ? unit(flat) : f.right,
      long: Math.max(long * 1.1, (speck * lerp(11, 17, night) * strong ** 0.5) / Math.max(sheer, 0.3)),
      wide: Math.max(wide * 2.6, speck * lerp(4.4, 7.5, night) * strong ** 0.3),
      heart: seen(kind.heart, lerp(0.9, 2.4, night) * small),
      body: seen(kind.body, lerp(0.8, 1.6, night) * small),
      deep,
    });
    gpu.glow(f, { at: add(at, mul(tail, speck * 1.5)), size: speck * lerp(10, 20, night) * strong ** 0.3, tint: seen(add(kind.light, [0.35, 0.3, 0.2]), lerp(0.35, 0.8, night) * small), deep });
  }
  /**
   * The gas behind it, where the air is thin. It pushes out against the air that comes at the rocket, and where the two push equally hard is the edge of
   * the bowl. So how wide that is follows from how hard the engines push, how fast it goes, and how much air there is.
   */
  function drawBell(f, { s, at, axes, wide, power, kind, far, left, night }) {
    const push = 2.4e6 * wide * wide * power, // newtons, going by how large the engines are together
      fast = Math.max(0.5, on.flight.climb.speed(s.t)) * 1000,
      nose = (0.75 * Math.sqrt(push / (Math.PI * airAt(s.km) * fast * fast))) / 1000,
      long = 22 * nose ** 0.45 + 3,
      big = f.pixels(nose * 4500, far), // about half of how wide it looks
      shine = smooth(2, 7, big) * lerp(0.05, 1, night) * (0.72 + kind.smoke * 0.5) * power ** 0.3,
      seen = (c, k) => c.map((v, i) => v * left[i] * shine * k);
    if (big > 2) gpu.bell(f, { at, axes, nose, long, tint: seen([0.7, 0.82, 1], 0.42 * clamp(nose, 0.12, 9) ** -0.12), inner: seen(kind.light, 0.3 * clamp(nose, 0.04, 2) ** -0.3 * 0.3), from: s.from, sun: s.sun });
  }

  /** The cloud at the pad, as it is now. The farthest ball comes first. */
  function padSmoke(f, s, ground, { list, size }, dense) {
    order = [];
    const long = f.watch ? 90 : 30; // from afar one sees it hang there for minutes
    if (s.t > long * 5 || len(ground) > 40e3) return 0;
    const { up, east, north } = compass(on.pad.lat, on.pad.lon),
      way = wayOut(),
      side = cross(up, way),
      [w, v, u, e] = [way, side, up, add(mul(east, 0.8), mul(north, 0.6))].map(a => apply(s.turn, a)),
      soot = dense < 0.5 ? 0.25 : 0.12;
    for (const b of list) {
      const age = s.t - b.leaves;
      if (age <= 0) continue;
      const gone = 1 - Math.exp(-age / b.slow),
        r = size * b.grows * (3.2 + 12.5 * (1 - Math.exp(-age / 3.4)) + 0.5 * age),
        along = 6 * size + b.reach * gone,
        high = r * 0.42 + b.rises * 46 * size * (1 - Math.exp(-age / 9)),
        p = add(ground, add(add(mul(w, Math.cos(b.turn) * along), mul(v, Math.sin(b.turn) * along)), add(mul(u, high), mul(e, 2.4 * age)))),
        thick = smooth(0, 0.35, age) * Math.exp(-Math.max(0, age - 5) / long) * 0.95;
      if (thick > 0.01) order.push({ d: len(p), p, r, thick, seed: b.seed, hot: 1.5 * Math.exp(-age * 2.6), dark: soot * Math.exp(-age / 5) });
    }
    order.sort((a, b) => b.d - a.d);
    order.forEach(({ p, r, thick, seed, hot, dark }, i) => cloud.set([...p, r, thick, seed, hot, dark], i * 8));
    return order.length;
  }
  /** The smoke behind it: where the rocket was a moment ago, and before, blown down by its own fire at first. */
  function trailOf(f, s) {
    const { flight } = on,
      { t } = s,
      far = !!f.watch, // from the ground, one sees all of it, and what the wind makes of it
      wind = compass(on.pad.lat, on.pad.lon);
    if (t < 0.2) return 0;
    const turn = s.turn,
      home = earth(f.ms),
      places = [];
    let age = 0.03;
    while (places.length < (far ? LONG / 2 : 110) && age < Math.min(t, far ? 1e3 : 150)) {
      const then = t - age,
        fires = flight.firesAt(then);
      if (fires.length) {
        const pose = poseAt(flight, on.pad, on.azimuth, then),
          km = flight.climb.height(then),
          thin = km / 17.5,
          wide = Math.max(...fires.map(({ p }) => p.fire.wide * (p.spot ? 1.5 : 1))),
          strong = Math.max(...fires.map(({ power, fuel }) => power * FIRES[fuel].smoke)),
          cold = 0.24 * Math.exp(-(((km - 10) / 3) ** 2)), // where the air is coldest, the steam in it freezes at once
          low = Math.min(...fires.map(({ p }) => p.mouth + (p.spot ? p.from : 0))),
          blown = wide * 34 * (1 - Math.exp(-age / 0.4)) * Math.exp(-thin),
          down = Math.min(low - blown, low),
          blow = far ? mul(windAt(km), age / 1000) : [0, 0],
          at = add(home, apply(turn, add(add(pose.at, mul(pose.z, down / 1000)), add(mul(wind.east, blow[0]), mul(wind.north, blow[1]))))),
          puffed = wide * (1.25 + 3.4 * age ** 0.55) * (1 + 1.9 * Math.min(thin, 3)) * (far ? lerp(1, 1.6, strong) : 1),
          floor = (len(sub(at, home)) - EARTH_R) * 1000,
          rel = mul(sub(at, f.eye), 1000),
          r = far ? Math.max(puffed, f.radiusFor(1.3, len(rel))) : puffed, // never so thin that it breaks up into dots, but fainter instead
          fade = smooth(0.02, 0.34, age) * Math.exp(-age / (far ? lerp(130, 420, strong) : 60)) * Math.exp(-Math.max(0, thin - 1.4) * 0.8) * smooth(-2, 9, floor);
        places.push({ p: rel, r, along: km * 1000 + flight.climb.far(then) * 1000 + then * 26, dense: (strong + cold) * fade * Math.sqrt(puffed / r) * smooth(0.2, 1.1, t), hot: (strong > 0.4 ? 1.1 : 0.35) * Math.exp(-age * 7), air: Math.min(400, Math.max(0, airmass(km, dot(apply(turn, pose.up), s.sun)))) });
      }
      // Close behind it a lot happens in a moment. Farther back, a place every second and a half is enough, and there is none where the air is too thin for smoke.
      const step = age * 0.085 + 0.004;
      age += far ? Math.min(step, 1.4) : step;
      if (far && age > 4 && flight.climb.height(t - age) > 75) while (age < t && flight.climb.height(t - age) > 75) age += 1;
    }
    if (places.length < 2) return 0;
    places.forEach((q, i) => {
      const a = places[Math.max(0, i - 1)].p,
        b = places[Math.min(places.length - 1, i + 1)].p,
        along = unit(sub(b, a)),
        flat = cross(along, unit(q.p)),
        side = len(flat) > 0.05 ? unit(flat) : f.right,
        end = i === places.length - 1 ? 0 : 1;
      for (const u of [-1.3, 1.3]) ribbon.set([...q.p, q.r, ...side, u, q.along, q.dense * end, q.hot, q.air], (i * 2 + (u > 0 ? 1 : 0)) * 12);
    });
    return places.length * 2;
  }

  /** Write the names of the parts next to them. */
  function nameParts(f, s, moved, put, chosen) {
    const seen = new Set();
    for (const { p, at, turn, off } of moved.values()) {
      const part = layer.parts[p.part];
      if (!part || seen.has(p.part)) continue;
      seen.add(p.part);
      const middle = put(...add(at, apply(turn, [p.spot?.[0] ?? 0, p.spot?.[1] ?? 0, (p.from + p.to) / 2]))),
        spot = f.screen(middle),
        size = f.pixels((p.to - p.from) / 2, len(middle)) * 2;
      if (!spot || size < 14) continue;
      const open = p.part === chosen;
      spots.push({ key: p.part, on: spot, size });
      if (layer.naming || open) f.label({ id: 'stagepart' + p.part, ...spot, text: part.name, kind: 'part', rank: open ? 25 : 10 - off / 10, on: open, act: { stagepart: p.part }, fade: f.rise * smooth(14, 40, size) * smooth(30, 18, off) });
    }
  }
  return layer;
}
