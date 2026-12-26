// The planets of other stars: a map of all that are known, the paths of those around one star, and what a planet looks like from close by.
import { AU, SUN_R } from '../astro.js';
import { EARTH_KM, JUPITER, WAYS, chanceOf, pairAt, pathOf, squeezeOf, wayOf, whereIs, zoneOf } from '../exo.js';
import { aliens } from '../gl/aliens.js';
import { finds } from '../gl/finds.js';
import { zone } from '../gl/zone.js';
import { LY, seenFrom, sunFrom } from '../stars.js';
import { RAD, TAU, add, clamp, cross, dot, fromSky, len, lerp, mix, mul, smooth, spin, sub, unit } from '../math.js';
import { lookOfPlanet } from './aliens.js';
import { lookOf } from './among.js';
import { DASHED, lineBatch } from './frame.js';
import { glowOf } from './light.js';
import { LOOK } from './looks.js';

/** For the few whose distance nobody knows: so many light-years. */
const SOMEWHERE = 3000,
  PALE = [0.78, 0.86, 1],
  /** How far the planets of our own system are from the Sun, to compare others with. */
  OURS = [
    [0.387, 'As far as Mercury is from the Sun'],
    [1, 'As far as we are from the Sun'],
    [5.203, 'As far as Jupiter is from the Sun'],
    [30.07, 'As far as Neptune is from the Sun'],
  ],
  /** Parts of the sky where many were found: which way, how many light-years out to write it, and what. */
  PLACES = [
    [fromSky(290.67, 44.5), 2700, 'Where Kepler looked for four years'],
    [fromSky(266.4, -28.9), 21000, 'Toward the middle of the Galaxy'],
  ],
  /** Something else to put next to a planet, at the same scale. */
  GUESTS = { earth: { size: 1, name: 'The Earth' }, jupiter: { size: JUPITER.size, name: 'Jupiter' } };

/** What the camera calls a star and its planets, or one of these. */
export const focusOf = thing => (thing.planets ? `exo:${thing.i}` : `exo:${thing.system.i}/${thing.system.planets.indexOf(thing)}`);

const letterOf = ({ type, kelvin, dead }) =>
  dead ? 'D' : /^[OBAFGKMLTY]/.test(type ?? '') ? type[0] : ([[3e4, 'O'], [1e4, 'B'], [7300, 'A'], [6000, 'F'], [5300, 'G'], [3900, 'K'], [2300, 'M'], [1300, 'L']].find(([least]) => kelvin > least)?.[1] ?? 'T');
const looks = new Map();
/** The surface of a sun. See lookOf in among.js. */
function lookOfSun(sun) {
  if (!looks.has(sun)) looks.set(sun, lookOf({ letter: letterOf(sun), kelvin: sun.kelvin, radius: sun.radius * SUN_R, giant: sun.dead ? 0 : smooth(Math.log(4), Math.log(150), Math.log(sun.radius)) }));
  return looks.get(sun);
}

export function exoLayer(studio, sky) {
  const { draw, suns, globe, mapOf } = studio;
  let paint, dots, ring; // the shaders for all this, made when they are first needed
  let stage = [], // the systems we are at, or have just left: { s, eye, away, bodies, … }
    mates = [], // the planets that we last flew to, newest first
    was = 0, // on the clock of the page
    settled = true;

  const layer = {
    /** All of them, from openList in exo.js. Null until they are here. */
    list: null,
    /** Show the map, up to this moment, in years. Those that are new shine brighter for `flash` years. */
    map: false,
    year: 3000,
    flash: 0,
    /** Systems with a name on the map, the most important first: [system, text]. */
    names: [],
    /** Which systems the map shows, by their numbers in the list, or null for all of them. */
    only: null,
    /** Whether to show the distances as they are, and not pulled together. */
    trueDistances: false,
    /** Where water could be liquid. */
    zone: true,
    /** The planet that is seen passing in front of its star. */
    crossing: null,
    /** Show how large our own Sun looks from here, next to the sun in the sky of the planet that we are at. */
    compare: false,
    /** Give worlds that might have them air and seas. */
    air: true,
    /** What to put next to the planet: 'earth' or 'jupiter'. */
    guest: null,

    /** `starOf` says which of the stars in our own list each system's is, or -1. */
    open(list, starOf) {
      paint ??= aliens(studio.gl);
      dots ??= finds(studio.gl);
      ring ??= zone(studio.gl);
      for (const s of list.systems) s.twin = starOf(s);
      layer.list = list;
      const now = 1970 + Date.now() / 3.15576e10;
      for (const s of list.systems) {
        const [first] = [...s.planets].sort((a, b) => a.year - b.year),
          rest = Math.min(1, now - first.year); // the archive only tells the year, so spread them out over it
        Object.assign(s, { way: wayOf(first), since: first.year + rest * chanceOf(s.name) * 0.98 });
      }
      fill();
    },
    /** Narrow the map down to the systems for which `fits` is true. Without it, all of them are back. */
    narrow(fits) {
      layer.only = fits ? new Set(layer.list.systems.filter(fits).map(s => s.i)) : null;
      fill();
    },
    shows: s => !layer.only || layer.only.has(s.i),
    /** Where a system is, in light-years from the Sun. */
    at: s => (s.twin >= 0 && sky.at(s.twin, 0)) || mul(s.dir, s.ly ?? SOMEWHERE),
    /** Where something is that the camera looks at, in km. */
    where(key, ms) {
      const [s, p] = find(key);
      return s && add(mul(layer.at(s), LY), p ? drawnAt(p, ms) : [0, 0, 0]);
    },
    radiusOf(key) {
      if (!key?.startsWith('exo:')) return 0;
      const [s, p] = find(key);
      if (!s) return 0;
      if (p) return p.wide * EARTH_KM;
      return s.pair ? s.pair.au * (1 + s.pair.ecc) * AU : Math.max(s.star.radius * SUN_R, 700);
    },
    /** The axes of a system, for the camera: x toward us, and z up from the orbits. */
    axes: name => (name.startsWith('exo:') ? (find(name)[0]?.axes ?? null) : null),
    /** How near and how far the camera may go, in km. */
    reach(key) {
      const [, p] = find(key);
      return p ? [p.wide * EARTH_KM * 2.65, 2e4 * LY] : [Math.max(layer.radiusOf(key) * 2.6, 3e4), 2e4 * LY];
    },
    /** How far out the last of its planets gets, as drawn, in km: now, and when everything has moved to where it should be. */
    reachOf: s => pulled(s, outermost(s)),
    spanOf: s => pulled(s, outermost(s), layer.trueDistances ? 1 : squeezeOf(s)),
    get busy() {
      return !settled;
    },

    /** Before anything is drawn: where everything is around us, and what the rest of the picture needs to know of it. */
    prepare(f, camera) {
      f.exo = null;
      if (!layer.list) return;
      const { focus } = camera.view,
        [here, mate] = camera.view.mode === 'world' && focus.startsWith('exo:') ? find(focus) : [], // looking at the sky from the ground or from orbit, there is no focus
        dt = Math.min(0.1, Math.max(0, f.seconds - was)),
        toward = (from, to, pace = 3.2) => (f.calm || Math.abs(to - from) < 0.002 ? to : ((settled = false), from + (to - from) * (1 - Math.exp(-dt * pace))));
      was = f.seconds;
      settled = true;
      if (here && stage[0]?.s !== here) stage = [{ s: here, cross: 0 }, ...stage.filter(o => o.s !== here).slice(0, 1)];
      if (mate && mates[0] !== mate) mates = [mate, ...mates.filter(p => p !== mate).slice(0, 1)];
      layer.shown = toward(layer.shown ?? 0, layer.map ? 1 : 0, 2.4);
      layer.beside = toward(layer.beside ?? 0, layer.guest && mate ? 1 : 0, 4);
      if (layer.guest) layer.lastGuest = layer.guest;
      for (const o of stage) {
        const { s } = o,
          own = here === s && !camera.flying;
        s.power = toward(s.power ?? squeezeOf(s), layer.trueDistances ? 1 : squeezeOf(s));
        o.cross = toward(o.cross, layer.crossing?.system === s ? 1 : 0, 4);
        // Kilometers from so far away need more digits than there are, so while we stay with a system, count from its middle.
        o.eye = add(own ? (mate ? drawnAt(mate, f.ms) : [0, 0, 0]) : sub(f.base, mul(layer.at(s), LY)), f.back);
        o.away = len(o.eye) / LY;
      }
      stage = stage.filter(o => o.s === here || o.away < 0.6);
      const [nearest] = [...stage].sort((a, b) => a.away - b.away);
      f.exo = { map: layer.shown, away: nearest?.away ?? Infinity, twin: nearest?.s.twin ?? -1, focus, plan: 0 };
      const hiders = [];
      for (const o of stage) {
        place(f, o);
        hiders.push(...o.bodies.filter(b => b.size > 1));
        f.exo.plan = Math.max(f.exo.plan, o.open * (1 - o.true));
      }
      hiders.sort((a, b) => b.size - a.size);
      f.hide.fill(0);
      hiders.slice(0, 2).forEach((b, i) => f.hide.set([...b.at, b.radius], i * 4));
    },

    draw(f) {
      if (!f.exo || !f.among) return;
      drawMap(f, f.exo.map * f.among * (1 - f.next));
      for (const o of [...stage].sort((a, b) => b.away - a.away)) drawSystem(f, o, f.among);
    },

    /** The star or the planet under a point of the picture. */
    pick(f, x, y, reach, focus) {
      let best = null,
        score = 1;
      const consider = (exo, on, size, more = 0) => {
        const d = on ? Math.max(0, Math.hypot(on.x - x, on.y - y) - size) / reach : 2;
        if (d < 1 && d * 0.8 + more < score) [best, score] = [{ exo }, d * 0.8 + more];
      };
      for (const o of stage)
        for (const b of o.bodies) {
          const thing = b.p ?? o.s;
          if (o.open > 0.3 && !b.gone && focusOf(thing) !== focus && !f.hidden(b.at)) consider(thing, f.screen(b.at), b.size, b.p ? 0 : 0.1);
        }
      if (f.exo?.map > 0.5 && f.next < 0.5)
        for (const s of layer.list.systems) {
          if (!s.ly || s.since > layer.year || !layer.shows(s)) continue;
          const to = sub(layer.at(s), f.eyeAt);
          if (dot(to, f.fwd) > 0) consider(s, f.screen(to), 0, clamp((len(to) * LY) / f.dist / 40, 0, 0.15) - (layer.names.some(([n]) => n === s) ? 0.1 : 0)); // the nearer one, or the one with a name
        }
      return best;
    },
    spotOf(f, { exo: thing }) {
      for (const o of stage) {
        const b = o.bodies.find(b => (b.p ?? o.s) === thing);
        if (b && o.open > 0.3) return b.gone ? null : withSize(f.screen(b.at), b.size);
      }
      return thing.planets && f.exo?.map > 0.5 ? withSize(f.screen(sub(layer.at(thing), f.eyeAt)), 0) : null;
    },
  };
  const withSize = (on, size) => on && { ...on, size };
  /** Hand all of the dots to the graphics card. Those that the map leaves out are never found. */
  function fill() {
    dots.set(new Float32Array(layer.list.systems.flatMap(s => [...(s.ly ? layer.at(s) : [0, 0, -1e7]), ...WAYS[s.way].color, s.planets.length, layer.shows(s) ? s.since : 1e9])));
    studio.touch();
  }

  /** From what the camera calls it to a system, and a planet if it is one. */
  function find(key) {
    const [i, n] = key.slice(4).split('/'),
      s = layer.list?.systems[+i];
    return s ? [s, n === undefined ? null : s.planets[+n]] : [];
  }

  // --- Where to draw what ------------------------------------------------------------------------------------------------

  const outermost = s => Math.max(...s.planets.map(p => p.au * (1 + p.ecc)));
  /** Pull a distance from a star, in au, together with the others, so that all of a system fits in the picture. In km. */
  const pulled = (s, r, power = s.power ?? squeezeOf(s)) => r * AU * (r / s.planets[0].au) ** (power - 1);
  const pull = (s, v) => {
    const r = len(v);
    return r ? mul(v, pulled(s, r) / r) : v;
  };
  /** Where a planet is drawn, in km from its star. */
  const drawnAt = (p, ms) => pull(p.system, whereIs(p, ms));

  /** Next to a planet everything has its true size and distance, or its sun would look too large. This is how much so, from 0 to 1. */
  function closeTo(p, d) {
    const from = pulled(p.system, p.au) * 0.5,
      to = Math.min(from * 0.6, Math.max(from / 9, 7 * p.wide * EARTH_KM));
    return smooth(Math.log(from), Math.log(to), Math.log(d));
  }
  /** Work out where all of a system is this frame: `bodies` with { at, radius, size } in drawing units and pixels, and `put` for the rest. */
  function place(f, o) {
    const { s, eye } = o;
    let true_ = o.cross,
      from = [0, 0, 0], // the point that stays where it is while distances become true ones
      at = [0, 0, 0];
    for (const p of mates)
      if (p.system === s) {
        const there = drawnAt(p, f.ms),
          close = closeTo(p, len(sub(there, eye)));
        if (close > true_) [true_, from, at] = [close, mul(whereIs(p, f.ms), AU), there];
      }
    const real = v => add(at, sub(mul(v, AU), from));
    o.true = true_;
    /** From au around the star to drawing units from the eye. */
    o.put = v => mul(sub(true_ ? mix(pull(s, v), real(v), true_) : pull(s, v), eye), f.scale);
    const middle = true_ ? mix([0, 0, 0], real([0, 0, 0]), true_) : [0, 0, 0],
      far = len(sub(middle, eye)),
      reach = layer.reachOf(s);
    o.middle = mul(sub(middle, eye), f.scale);
    o.wide = f.pixels(Math.min(reach, far * 0.999), far); // how much of the picture it takes up, in pixels
    o.open = smooth(5, 26, o.wide);
    const body = (km, p, least) => {
      const d = len(sub(km, eye)),
        shown = Math.max(p.r, f.radiusFor(least, d));
      return { d, at: mul(sub(km, eye), f.scale), radius: shown * f.scale, size: f.pixels(shown, d), ...p };
    };
    const inner = f.pixels(Math.min(pulled(s, s.planets[0].au * (1 - s.planets[0].ecc)), far * 0.999), far),
      pair = s.pair && pairAt(s, f.ms),
      apart = pair ? f.pixels(Math.min(s.pair.au * AU, far * 0.999), far) : 0;
    // While a planet crosses one of two suns, that one is in the middle.
    o.bodies = (s.pair?.suns ?? [s.star]).map((sun, n) =>
      body(add(middle, pair ? mul(sub(pair[n], mul(pair[0], o.cross)), AU) : [0, 0, 0]), { sun, r: sun.radius * SUN_R }, lerp(Math.min(sun.dead ? 5 : 13, inner * 0.5, pair ? Math.max(1.5, apart * 0.42) : 99), 1.3, true_)),
    );
    const out = s.planets.map(p => pulled(s, p.au)),
      room = n => f.pixels(Math.min(far * 0.999, Math.min(out[n] - (out[n - 1] ?? 0), (out[n + 1] ?? Infinity) - out[n])), far) * 0.42;
    s.planets.forEach((p, n) => {
      const v = whereIs(p, f.ms),
        km = true_ ? mix(pull(s, v), real(v), true_) : pull(s, v),
        b = body(km, { p, r: p.wide * EARTH_KM }, lerp(Math.min(3.1 + 2.5 * Math.log2(1 + p.wide), Math.max(1.8, room(n))), 0.9, true_));
      b.toSun = unit(sub(middle, km));
      if (p === mates[0] && layer.beside > 0.001 && true_ > 0.5) b.at = add(b.at, mul(pairWay(f), -layer.beside * (GUESTS[layer.lastGuest].size * EARTH_KM * f.scale + gapTo(b.radius, f) / 2)));
      // Behind its star, and nothing shows of it.
      b.gone = o.bodies.some(sun => {
        const ahead = dot(b.at, unit(sun.at));
        return sun.sun && ahead > len(sun.at) && len(sub(b.at, mul(unit(sun.at), ahead))) * (len(sun.at) / ahead) < Math.max(0, sun.radius - b.radius * 0.5);
      });
      o.bodies.push(b);
    });
  }

  // --- Drawing -----------------------------------------------------------------------------------------------------------

  function drawMap(f, fade) {
    if (fade < 0.01) return;
    const wide = f.dist / LY,
      { eyeAt: eye } = f;
    dots.draw(f, { eye, year: layer.year, wide, fade, flash: layer.flash, bold: layer.only ? 1 + smooth(400, 40, layer.only.size) : 1, skip: stage[0]?.away < 0.6 ? stage[0].s.i : -1 });
    layer.names.forEach(([s, text], n) => {
      if (s.since > layer.year || !s.ly || !layer.shows(s)) return;
      const to = sub(layer.at(s), eye),
        on = dot(to, f.fwd) > 0 && f.screen(to),
        near = clamp(wide / len(to), 0, 2.5);
      if (on && near > 0.3) f.label({ id: 'exo' + s.id, ...on, text, kind: 'star', rank: 6 + near * 1.6 - n * 0.05, fade: fade * smooth(0.3, 0.7, near), act: { exo: s } });
    });
    for (const [dir, ly, text] of PLACES) {
      const to = sub(mul(dir, ly), eye),
        on = dot(to, f.fwd) > 0 && f.screen(to);
      if (on) f.label({ id: 'exo' + text, ...on, text, kind: 'ring', rank: 7.5, fade: fade * smooth(ly * 0.08, ly * 0.2, wide) });
    }
  }

  function drawSystem(f, o, fade) {
    const { s, bodies, true: true_ } = o,
      alone = s.twin < 0 || o.away < 0.05, // from farther away, one of our own stars is drawn with all the others
      plan = o.open * fade * (1 - true_) * (1 - layer.beside), // with something next to a planet, the two of them are what this is about
      lines = lineBatch(f.px.ratio);
    if (plan > 0.01) drawZone(f, o, plan);
    const [stars, planets] = [bodies.filter(b => b.sun), bodies.filter(b => b.p && !b.gone)].map(list => list.sort((a, b) => b.d - a.d));
    // What is behind the star comes first, and what is in front of it last.
    const behind = planets.filter(b => b.d > stars[0].d),
      ahead = planets.filter(b => b.d <= stars[0].d);
    if (plan > 0.01) {
      drawPaths(f, o, lines, plan);
      drawPlain(f, o, lines, plan);
    }
    for (const b of behind) drawPlanet(f, o, b, fade);
    if (alone) for (const b of stars) drawSun(f, b, fade, lines);
    if (plan > 0.01) for (const b of planets) drawRim(f, b, lines, plan);
    draw.drawLines(f, lines.list);
    for (const b of ahead) drawPlanet(f, o, b, fade);
    nameAll(f, o, fade);
  }

  /** The way that each planet goes, brightest just behind it. */
  function drawPaths(f, { s, put }, lines, fade) {
    const n = s.planets.length > 4 ? 120 : 170;
    for (const p of s.planets) lines.path(pathOf(p, n, f.ms).map(put), t => [...PALE, fade * (0.13 + 0.55 * (1 - t) ** 3)], { width: 1.2 });
  }
  /** A thin ring around a planet, because from behind it is as dark as the rest. */
  function drawRim(f, { at, d, size }, lines, fade) {
    const strong = 0.3 * fade * smooth(60, 24, size),
      r = f.radiusFor(size + 3, d) * f.scale;
    if (strong < 0.02) return;
    const n = 26,
      point = i => add(at, add(mul(f.right, r * Math.cos((i / n) * TAU)), mul(f.up, r * Math.sin((i / n) * TAU))));
    for (let i = 0; i < n; i++) lines.add(point(i), point(i + 1), [...PALE, strong], { width: 1 });
  }
  /** A circle around the star, to compare its size with something at home, and a line that shows where we are. */
  function drawPlain(f, { s, put }, lines, fade) {
    const { x, y, us } = s.axes,
      last = outermost(s),
      circle = (r, a) => put(add(mul(x, r * Math.cos(a)), mul(y, r * Math.sin(a)))),
      crowded = r => s.planets.some(p => Math.abs(Math.log(pulled(s, p.au) / pulled(s, r))) < 0.09),
      [like] = OURS.filter(([r]) => pulled(s, r) < 1.5 * pulled(s, last) && r > 0.3 * s.planets[0].au && !crowded(r)).sort((a, b) => Math.abs(Math.log(a[0] / last)) - Math.abs(Math.log(b[0] / last)));
    if (like) {
      const n = 144,
        [r, text] = like;
      for (let i = 0; i < n; i++) lines.add(circle(r, (i / n) * TAU), circle(r, ((i + 1) / n) * TAU), [...PALE, 0.3 * fade], { kind: DASHED, from: i, to: i + 1 });
      const at = roomFor(f, s, [[0.6, -0.8], [0.9, 0.4], [-0.9, 0.4], [-0.5, 0.8]], way => put(mul(way, r)));
      if (at) f.label({ id: 'exolike', ...at, text, kind: 'ring', rank: 7, fade: fade * 0.95 });
    }
    // Pulled together like everything else, it still points the right way.
    const end = mul(us, last * 1.7),
      from = bodyEdge(f, s, put, us),
      at = f.screen(put(end));
    lines.add(from, put(end), [...PALE, 0.42 * fade], { kind: DASHED, to: 26 });
    if (at) f.label({ id: 'exous', ...at, text: 'This way to the Earth', kind: 'ring', rank: 8, fade: fade * 0.95 });
  }
  /** Just outside the star, on the way to us. */
  const bodyEdge = (f, s, put, us) => put(mul(us, s.planets[0].au * 0.35));

  /** The first of these sides of the picture, seen from its middle, where a name for a ring would be in the open. `at` finds the place for a way. */
  function roomFor(f, s, sides, at) {
    const [w, h] = f.centre;
    for (const [right, up] of sides) {
      const on = f.screen(at(toSide(f, s, right, up)));
      if (on && on.x > 90 && on.x < 2 * w - 90 && on.y > 80 && on.y < 2 * h - 110) return on;
    }
    return null;
  }
  /** The way in the plane of the planets that leads to this side of the picture. */
  function toSide(f, { axes: { x, y } }, right, up) {
    const side = add(mul(f.right, right), mul(f.up, up));
    return unit(add(mul(x, dot(x, side)), mul(y, dot(y, side))));
  }
  function drawZone(f, o, fade) {
    const { s, middle } = o,
      edges = layer.zone && zoneOf(s.star),
      last = outermost(s);
    if (!edges || pulled(s, edges[0]) > 1.9 * pulled(s, last) || edges[1] < 0.12 * s.planets[0].au) return;
    const [from, to] = edges.map(r => pulled(s, r) * f.scale),
      { x, y } = s.axes;
    ring(f, { middle, x, y, from, to, fade: fade * 0.24 });
    // Where the ring crosses the picture from left to right, below the star.
    const on = roomFor(f, s, [[-0.55, -0.8], [0.2, -0.9], [0.9, 0.4], [-0.9, 0.4], [-0.5, 0.8], [0.4, 0.8]], way => add(middle, mul(way, (from + to) / 2)));
    if (on && f.pixels(to - from, len(middle)) > 14) f.label({ id: 'exozone', ...on, text: 'Water could be liquid here', kind: 'ring', rank: 7.8, fade: fade * 0.95 });
  }

  /** The way a ball is turned, as rows of a matrix: z is its axis, and `toward` where the middle of its map faces. */
  function turned(z, toward, by = 0) {
    const x = spin(unit(sub(toward, mul(z, dot(z, toward)))), z, by),
      y = cross(z, x);
    return [0, 1, 2].map(k => [x[k], y[k], z[k]]);
  }

  function drawSun(f, { sun, at, d, radius, size }, fade, lines) {
    const pulsar = sun.dead === 'pulsar',
      ball = smooth(0.4, 1.6, size),
      away = d / LY,
      // What we would see from there with our own eyes, and a pulsar would hardly be there at all.
      mag = pulsar ? seenFrom(-1, 1e-6, Math.max(away, 1e-6)) : sunFrom(away) - 2.5 * Math.log10(Math.max(sun.light || 1e-3, 1e-3)),
      hue = pulsar ? [0.72, 0.86, 1] : glowOf(sun.kelvin).map(v => lerp(1, v, 0.75));
    if (size < 9) draw.drawMoving(f.view, [...unit(at), ...hue, pulsar ? Math.max(mag, -1.6) : mag], { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: fade * smooth(9, 3, size), uTwinkle: 0, uBall: new Float32Array(8) });
    if (pulsar) return drawBeams(f, at, radius, size, fade, lines);
    if (ball < 0.01) return;
    const z = unit([0.2, 0.3, 0.93]);
    suns.draw(f, { at, radius, turn: turned(z, [1, 0, 0], f.calm ? 0 : f.seconds * 0.02), flat: 0, sun: [0, 0, 1], fade: ball * fade }, lookOfSun(sun));
  }
  /** A pulsar is a lighthouse. Its real spin would only be a blur, so this one turns much more slowly. */
  function drawBeams(f, at, radius, size, fade, lines) {
    suns.draw(f, { at, radius, turn: turned([0, 0, 1], [1, 0, 0]), flat: 0, sun: [0, 0, 1], fade: fade * smooth(0.4, 1.6, size) }, lookOf({ letter: 'D', kelvin: 30000, radius: 1 }));
    const axis = unit([0.35, -0.2, 0.9]),
      out = spin(unit(add(mul(axis, 0.75), unit(cross(axis, [0, 1, 0])))), axis, f.calm ? 1 : f.seconds * 2.6),
      long = f.radiusFor(240, len(at)); // both in drawing units
    for (const way of [out, mul(out, -1)])
      for (const [width, strong] of [
        [14, 0.07],
        [6, 0.14],
        [1.6, 0.6],
      ]) {
        const points = Array.from({ length: 25 }, (_, i) => add(at, mul(way, radius + (long * i) / 24)));
        lines.path(points, t => [0.7, 0.86, 1, strong * fade * (1 - t) ** 1.6], { width });
      }
  }

  const dressed = new Map();
  function dress(p) {
    const key = p.id + layer.air;
    if (!dressed.has(key)) dressed.set(key, lookOfPlanet(p, layer.air ? {} : { air: false }));
    return dressed.get(key);
  }
  function drawPlanet(f, { s }, { p, at, radius, size, toSun }, fade) {
    const alpha = fade * smooth(0.35, 1.1, size);
    if (alpha < 0.01) return;
    const look = dress(p),
      by = k => chanceOf(p.name + k) - 0.5,
      // One that always faces its star stands upright on its path. The others lean and spin as they like: nobody knows how.
      z = p.locked ? s.axes.z : unit(add(s.axes.z, add(mul(s.axes.x, by('lean') * 1.1), mul(s.axes.y, by('tip') * 1.1)))),
      turn = turned(z, p.locked ? toSun : s.axes.x, (look.east ?? 0) + (p.locked || f.calm ? 0 : f.seconds * 0.016 * (1 + by('spin'))) + (p.locked ? 0 : by('start') * TAU)),
      ball = { at, radius, turn, sun: toSun, fade: alpha };
    if (!look.map) return paint(f, ball, look);
    const map = size > 7 && mapOf(look.map),
      relief = map && look.relief && size > 40 ? mapOf(look.map + '-relief', { wrap: true, gray: true }) : null;
    globe.planet(f, ball, { ...look, map: map || studio.white, relief, gain: map ? look.gain : mul(look.gain, 0.4) });
  }
  /** One of our own planets next to it, at the same scale: on its right, or below it where the picture is narrow. */
  const pairWay = f => (f.aspect < 0.8 ? mul(f.up, -1) : f.right),
    gapTo = (radius, f) => Math.max(radius, GUESTS[layer.lastGuest].size * EARTH_KM * f.scale) * 0.32;
  function drawGuest(f, { at, radius, toSun }, fade) {
    const { size, name } = GUESTS[layer.lastGuest],
      r = size * EARTH_KM * f.scale,
      there = add(at, mul(pairWay(f), radius + r + gapTo(radius, f))),
      toUs = unit(mul(there, -1)),
      ball = { at: there, radius: r, sun: toSun, fade };
    if (layer.lastGuest === 'earth') {
      const maps = studio.earthMaps();
      if (maps) globe.earth(f, { ...ball, turn: turned(unit(add(f.up, mul(f.right, 0.35))), toUs, -15 * RAD + (f.calm ? 0 : f.seconds * -0.02)) }, { ...maps, moon: [0, 0, 0] });
    } else {
      const map = mapOf('jupiter');
      if (map) globe.planet(f, { ...ball, flat: LOOK.jupiter.flat, turn: turned(unit(add(f.up, mul(f.right, 0.06))), toUs, 2 + (f.calm ? 0 : f.seconds * -0.02)) }, { ...LOOK.jupiter, map, glow: 0.0015 });
    }
    const on = f.screen(there);
    if (on) f.label({ id: 'exoguest', x: on.x, y: on.y + f.pixels(r, len(there)) + 6, text: name, kind: 'world', rank: 16, fade });
  }

  /** A circle as large as the Sun looks from the Earth, next to the sun of this place. */
  function drawOurs(f, bodies, fade) {
    const { at, size } = bodies[0],
      way = unit(at),
      own = Math.tan((0.533 / 2) * RAD),
      wide = f.pixels(own, 1),
      right = unit(cross(way, f.up)),
      up = cross(right, way),
      middle = unit(add(way, mul(right, ((size + wide + 16) / wide) * own))),
      lines = lineBatch(f.px.ratio),
      n = 40,
      point = i => add(middle, add(mul(right, own * Math.cos((i / n) * TAU)), mul(up, own * Math.sin((i / n) * TAU))));
    if (f.hidden(middle, true)) return;
    for (let i = 0; i < n; i++) lines.add(point(i), point(i + 1), [1, 0.96, 0.86, 0.9 * fade], { width: 1.3 });
    draw.drawLines(f, lines.list);
    const on = f.screen(middle);
    if (on) f.label({ id: 'exoours', ...on, text: 'As large as our Sun looks to us', kind: 'sign', room: wide, rank: 14, fade });
  }
  function nameAll(f, o, fade) {
    const { s, bodies, true: true_ } = o;
    for (const b of bodies) {
      const thing = b.p ?? s,
        on = !b.gone && !f.hidden(b.at) && f.screen(b.at);
      if (b.p && b.p === mates[0] && layer.beside > 0.01) drawGuest(f, b, layer.beside * fade);
      if (!on || o.cross > 0.5 || (b.p && !b.p.system)) continue;
      const me = f.exo.focus === focusOf(thing);
      if (b.p) {
        if (me && b.size > 30) continue;
        const text = true_ > 0.5 || !b.p.letter ? (b.p.given ?? b.p.name) : (b.p.given ?? b.p.letter);
        f.label({ id: 'exo' + b.p.id, x: on.x, y: on.y + b.size + 4, text, kind: 'world', rank: 10 + Math.min(b.p.wide, 12) * 0.05, fade: fade * o.open * lerp(1, 0.85, true_), act: { exo: b.p } });
      } else if (true_ > 0.5 && b.sun === (s.pair?.suns[0] ?? s.star)) f.label({ id: 'exo' + s.id, x: on.x, y: on.y + b.size + 5, text: s.name, kind: 'world', rank: 9, fade: fade * true_, act: { exo: s } });
    }
    if (layer.compare && true_ > 0.5 && o.cross < 0.5) drawOurs(f, bodies, fade * true_);
  }
  return layer;
}
