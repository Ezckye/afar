// Next to a small world in its real shape, or in front of all of them, side by side.
import { smallWorlds } from '../gl/small.js';
import { download, fileOf } from '../model.js';
import { groundOf } from '../hills.js';
import { AU, BODIES, EARTH_R, ECLIPTIC_UP, SUN_R, earth, planet } from '../astro.js';
import { standing } from '../camera.js';
import { MOONS } from '../moons.js';
import { axisOf, placeOf, rideOf, rowOf, turnOf } from '../small.js';
import { SHINE } from './looks.js';
import { RAD, TAU, add, angle, apply, clamp, cross, dot, fromSky, len, lerp, mix, mul, rotZ, smooth, spin, sub, times, transpose, unit } from '../math.js';

/** A little light from nowhere, so that the dark side can be made out. It is more in the shadow of a planet. */
const FILL = [0.0036, 0.004, 0.0048],
  NIGHT = [0.016, 0.018, 0.021];
/** How far we stand from one in the row, counted in how far it reaches out from its middle. */
const AHEAD = 3.9;
/** How many we keep on the graphics card in full. */
const KEPT = 10;
/** From here on, counted in how far a world reaches out from its middle, it is only one of many again. */
const FAR = 150;
/** What a camera looks at is called "small:" and the name of a world, or this for all of them in a row. */
export const ROW = 'row:';
export const small = key => `small:${key}`;
/** And this is for one of them that stands on the Earth, at a place where somebody lives. */
export const guest = key => `guest:${key}`;
const read = name => (name?.startsWith('small:') ? name.slice(6) : null),
  readGuest = name => (name?.startsWith('guest:') ? name.slice(6) : null);

/**
 * The row stands in the asteroid belt, 2.7 times as far out as we are, so the light on it is real. `x` points at whoever looks at it from the front, `y` along
 * it, to the large end, and `z` up. The Sun shines from the front, over the shoulder on the side of the small ones.
 */
const STAND = (() => {
  const at = mul(fromSky(205, -11), 2.7 * AU),
    sun = unit(mul(at, -1)),
    // Where the Sun should be, in the axes of the row: 48 degrees to the left, and 24 degrees up.
    [c, s] = [Math.cos(24 * RAD), Math.sin(24 * RAD)],
    from = [c * Math.cos(48 * RAD), -c * Math.sin(48 * RAD), s],
    frame = (a, b) => {
      const e = unit(sub(b, mul(a, dot(a, b))));
      return [a, e, cross(a, e)];
    },
    [there, here] = [frame(sun, ECLIPTIC_UP), frame(from, [0, 0, 1])],
    [x, y, z] = [0, 1, 2].map(k => add(add(mul(there[0], here[0][k]), mul(there[1], here[1][k])), mul(there[2], here[2][k])));
  return { at, sun, x, y, z };
})();

export function smallLayer(studio) {
  const gpu = smallWorlds(studio.gl),
    kept = new Map(), // worlds that are here or on their way, by name: { model, ground, share, since, whole, trouble, used }
    axes = new Map(); // which way we count angles next to each of them: { ms, turn, x, y, z }
  let spots = null, // where they stand in the row
    ride = null,
    close = 0, // how much we turn along with the ground: 1 when we are close to it
    drawn = [], // what is in the picture, for pointing at: { key, x, y, size }
    free = 1, // how much of the Sun can be seen past whatever is in the way
    looked = { at: 0, hidden: new Map() }; // which names are behind something, and when we last looked

  /** All that belong together: one that others go around comes first. */
  const familyOf = key => {
    const all = layer.worlds,
      home = all.get(key).beside ?? key;
    return [home, ...[...all.values()].filter(w => w.beside === home).map(w => w.key)];
  };
  const entryOf = key => kept.get(key);
  /** Does it always show its planet the same side? Then we watch it in axes that go around with it. */
  const isHeld = w => !!w.turn.held || !!MOONS[w.key];

  function fetch(name, load) {
    const old = kept.get(name);
    if (old && !old.trouble) {
      old.used = performance.now();
      return old.ready;
    }
    const entry = { model: old?.model ?? null, ground: old?.ground ?? null, share: 0, since: old?.since ?? 0, whole: false, trouble: null, used: performance.now() },
      failed = (kind, e) => {
        console.warn('afar: the world:', e.message);
        entry.trouble = { kind, text: e.message };
      };
    kept.set(name, entry);
    entry.ready = (async () => {
      try {
        gpu.ready(studio.big);
      } catch (e) {
        failed('graphics', e);
        throw e;
      }
      try {
        entry.model = await load(download(fileOf(name), { tell: share => (entry.share = share) }));
      } catch (e) {
        failed('connection', e);
        throw e;
      }
      entry.since ||= performance.now();
      studio.touch();
      entry.model.whole.then(
        () => {
          entry.whole = true;
          studio.touch();
        },
        e => failed('connection', e),
      );
      return entry.model;
    })();
    return entry.ready;
  }
  /** Make room for new ones. */
  function tidy(but) {
    const full = [...kept].filter(([name, e]) => name !== 'row' && e.whole && !but.has(name)).sort((a, b) => a[1].used - b[1].used);
    while (full.length > KEPT) {
      const [name, e] = full.shift();
      gpu.drop(e.model);
      kept.delete(name);
    }
  }

  /** How much of the Sun a moon sees past its planet, from 0 to 1. */
  function lightOn(w, at, ms) {
    if (!w.of) return 1;
    const c = sub(planet(w.of, ms), at),
      sun = unit(mul(at, -1)),
      ahead = dot(c, sun);
    if (ahead <= 0) return 1;
    const soft = (ahead * SUN_R) / len(at);
    return clamp((len(sub(c, mul(sun, ahead))) - BODIES[w.of].r + soft) / (2 * soft));
  }
  /** The light of its planet: which way it comes from, how wide that is, and its color. */
  function shineOn(w, at, ms) {
    if (!w.of) return null;
    const v = sub(at, planet(w.of, ms)),
      far = len(v),
      wide = BODIES[w.of].r / far,
      lit = angle(mul(at, -1), v); // how far the moon stands from the planet's noon
    return { from: mul(v, -1 / far), wide, color: mul(SHINE[w.of], 1.1 * wide ** 2 * (((Math.PI - lit) * Math.cos(lit) + Math.sin(lit)) / Math.PI)) };
  }
  /** Side by side, coal should still look darker than snow, but not so dark that there is nothing to see. */
  const glowOf = ({ color: [r, g, b], light = 0.15 }) => mul(mix([Math.max(r, g), g, b], [0.94, 0.94, 0.94], 0.42), 0.36 * clamp((light / 0.2) ** 0.33, 0.58, 1.8));

  /** Turn our axes along with the ground, as much as we are close to it. While we fly around it, they stay as they are. */
  function axesOf(key, ms) {
    const w = layer.worlds.get(key),
      loose = layer.loose === key;
    if (loose && isHeld(w) && !axes.has(key)) {
      const [x, y, z] = transpose(turnOf(w, ms));
      axes.set(key, { ms, turn: turnOf(w, ms), x, y, z });
    }
    if (isHeld(w) && !loose) {
      axes.delete(key);
      const [x, y, z] = transpose(turnOf(w, ms));
      return { x, y, z };
    }
    let a = axes.get(key);
    if (!a) {
      // To begin with, angles count from the side where the Sun is.
      const z = axisOf(w, ms),
        sun = unit(mul(placeOf(layer.worlds, w, ms), -1)),
        side = cross(z, sun),
        y = unit(len(side) > 0.05 ? side : cross(z, Math.abs(z[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]));
      axes.set(key, (a = { ms, turn: turnOf(w, ms), x: cross(y, z), y, z }));
    }
    if (a.ms === ms) return a;
    const turn = turnOf(w, ms),
      m = times(turn, transpose(a.turn)),
      way = [m[2][1] - m[1][2], m[0][2] - m[2][0], m[1][0] - m[0][1]],
      s = len(way) / 2,
      by = Math.atan2(s, (m[0][0] + m[1][1] + m[2][2] - 1) / 2) * close;
    if (by && s > 1e-9 && !loose) {
      const k = unit(way),
        z = unit(spin(a.z, k, by)),
        y = unit(cross(z, spin(a.x, k, by)));
      Object.assign(a, { x: cross(y, z), y, z });
    }
    Object.assign(a, { ms, turn });
    return a;
  }

  const layer = {
    /** All of them, by name, from small to large, see small.js. Null until the list is here. */
    worlds: null,
    use(worlds) {
      layer.worlds = worlds;
      spots = rowOf(worlds);
      ride = rideOf(spots, AHEAD);
    },
    get spots() {
      return spots;
    },
    /** Things that everybody knows the size of, to stand between them in the row: { at, up, lines, name }. */
    things: [],
    /** The place on a world that is picked out, by its number in the list of names. */
    chosen: null,
    /** Where on the Earth one may stand: { lat, lon, name }. */
    site: null,
    /** The one that we fly around, low over the ground. */
    loose: null,
    /** How much farther we stand from the row in a narrow picture. */
    back: 1,
    /** How far that is, in km, for one of them to be in the middle. */
    before: key => ride.before(key) * layer.back,
    /** And on a ride along the row, from 0 to 1. */
    along: share => ride.along(share) * layer.back,
    /** Start fetching a world, if that has not been done. Done once there is something to see. */
    fetch: key => fetch(key, async file => {
      const model = await gpu.load(file, { smaller: !studio.big, step: studio.touch });
      kept.get(key).ground ??= groundOf(model.rough);
      return model;
    }),
    fetchRow: () => fetch('row', file => gpu.loadRow(file)),
    /** How that is going: how much has been downloaded, from 0 to 1, if that is the `whole` of it, and what the `trouble` is, if any. */
    progressOf: key => entryOf(key) ?? { model: null, share: 0, whole: false, trouble: null },
    /** Count angles from the side where the Sun is again. */
    settle: key => axes.delete(key),

    /** For the camera: where the thing it looks at is. In the row, that goes by how far away it is. */
    where(focus, ms, dist) {
      if (!layer.worlds) return null;
      if (focus === ROW) return add(STAND.at, mul(STAND.y, ride.middle((dist ?? 1) / layer.back)));
      if (readGuest(focus)) return stood(readGuest(focus), ms)?.p ?? null;
      const w = layer.worlds.get(read(focus));
      return w ? placeOf(layer.worlds, w, ms) : null;
    },
    /** And the axes that its angles are counted from. */
    axes(focus, ms) {
      if (focus === ROW) return STAND;
      if (readGuest(focus)) return stood(readGuest(focus), ms);
      return layer.worlds?.has(read(focus)) ? axesOf(read(focus), ms) : null;
    },
    /** How far out the ground goes in a direction, in km, if we are close enough for that to matter. */
    heightOf(focus, out, ms) {
      const key = read(focus),
        ground = key && close > 0 && entryOf(key)?.ground;
      return ground ? close * ground.above(apply(transpose(turnOf(layer.worlds.get(key), ms)), out)) * layer.worlds.get(key).row.wide : 0;
    },
    /**
     * For a flight low over the hills: how far up from straight down the highest of them stands that is ahead, in radians. `eye` is where we are, from the middle
     * of the world, `up` is away from the ground there, and `way` is where we are heading. Null as long as its shape is not here.
     */
    horizonOf(focus, eye, up, way, ms) {
      const w = layer.worlds?.get(read(focus)),
        ground = w && entryOf(w.key)?.ground;
      if (!ground) return null;
      const back = transpose(turnOf(w, ms)),
        from = mul(apply(back, eye), 1 / w.row.wide),
        [u, a] = [apply(back, up), apply(back, way)],
        there = high => ground.hit(from, sub(mul(a, Math.sin(high * RAD)), mul(u, Math.cos(high * RAD))));
      for (let high = 116; high > 20; high -= 6)
        if (there(high)) {
          for (let step = 3; step > 0.3; step /= 2) high += there(high + step) ? step : 0;
          return high * RAD;
        }
      return null;
    },
    /** How close and how far the camera may go, in km. */
    reach(focus) {
      if (focus === ROW) return [[...spots.values()][0].half * 2.6 * layer.back, [...spots.values()].at(-1).half * 9 * layer.back];
      const stands = layer.worlds?.get(readGuest(focus));
      if (stands) return [stands.row.radius * 1.25, Math.max(9000, stands.row.radius * 40)];
      const w = layer.worlds?.get(read(focus));
      return w && [Math.max(w.row.radius * 0.05, layer.floor * 1.045), w.row.radius * (w.of ? 400 : FAR)];
    },
    /** How far out the ground below us goes, in km, as far as we know. */
    floor: 0,
    /** Which way the Sun is, seen from a world, in the axes that we count from there. */
    sunFrom(key, ms) {
      const { x, y, z } = axesOf(key, ms),
        sun = unit(mul(placeOf(layer.worlds, layer.worlds.get(key), ms), -1));
      return [dot(x, sun), dot(y, sun), dot(z, sun)];
    },
    lightAt: (key, ms) => lightOn(layer.worlds.get(key), placeOf(layer.worlds, layer.worlds.get(key), ms), ms),
    /** Where a spot on the ground is, by longitude and latitude, as a direction from the middle of its world. */
    toward: (key, lon, lat, ms) => apply(turnOf(layer.worlds.get(key), ms), fromSky(lon, lat)),

    /** What this frame has of it: `f.row` and `f.near` say how much we see of the row, and of one world. */
    prepare(f, view) {
      const { focus } = view,
        key = view.mode === 'world' ? read(focus) : null,
        w = layer.worlds?.get(key);
      f.near = f.row = 0;
      layer.back = clamp(0.95 / f.aspect, 1, 2.2);
      f.shapes = f.guest = f.covered = null;
      drawn = [];
      if (w) {
        const { radius } = w.row,
          here = len(sub(f.base, placeOf(layer.worlds, w, f.ms))) < radius * 2;
        close = isHeld(w) ? 1 : smooth(1.75, 1.15, f.dist / radius);
        f.near = here && entryOf(key)?.model ? smooth(radius * FAR * 1.6, radius * FAR, f.dist) : 0;
        if (w.of && here) f.near = entryOf(key)?.model ? 1 : 0;
        if (f.near) f.shapes = new Set([key]);
        const ground = entryOf(key)?.ground;
        layer.floor = ground ? ground.above(apply(transpose(turnOf(w, f.ms)), unit(f.back))) * w.row.wide : 0;
      } else if (view.mode === 'world' && focus === ROW && layer.worlds) f.row = entryOf('row')?.model && len(sub(f.base, STAND.at)) < 1e5 ? 1 : 0;
      f.small = f.row ? ROW : f.near ? key : null;
      const stands = view.mode === 'world' && layer.site && layer.worlds?.get(readGuest(focus));
      if (stands && entryOf(stands.key)?.model?.shape) {
        const s = stood(stands.key, f.ms);
        if (len(sub(f.base, s.p)) < stands.r * 3) {
          const { wide } = stands.row,
            { ground } = entryOf(stands.key),
            back = transpose(layDown(stands, s)),
            eye = mul(apply(back, sub(f.eye, s.p)), 1 / wide);
          f.guest = { ...s, w: stands, at: f.rel(s.p), r: stands.r * f.scale };
          f.small = focus;
          /** Is a point behind it, seen from here? */
          f.covered = p => !!ground.hit(eye, apply(back, unit(p)), len(p) / f.scale / wide);
        }
      }
    },
    /** Does the picture move by itself? */
    get busy() {
      return drawn.some(d => d.turning);
    },

    /**
     * One of them for another page, as `f` sees it: `size` is how many drawing units a kilometer has, `turn` how it lies, and `at` where its middle is, when
     * told how wide the shape is. Returns how much of it is there: 0 while it is on its way, and 1 once it is all there.
     */
    drawAt(f, key, { size, turn, at, color, ...light }) {
      const w = layer.worlds?.get(key),
        entry = w && entryOf(key);
      if (!entry?.model?.shape) return 0;
      const { shape, map, across } = entry.model,
        wide = w.row.wide * size,
        shown = clamp((performance.now() - entry.since) / 700);
      entry.used = performance.now();
      if (shown < 1) studio.touch();
      gpu.draw(f, [{ shape, map, across, at: at(wide), wide, reach: w.row.radius / w.row.wide, turn, color, dusty: w.dusty ?? 1, rough: [w.rocks, w.holes] }], { torch: 0, glare: { wide: 0.0047, color: [1, 1, 1], power: 0 }, ...light, fade: light.fade * shown });
      return shown;
    },
    draw(f, chosen) {
      if (f.row) drawRow(f, chosen);
      else if (f.guest) drawGuest(f);
      else if (f.near) drawFamily(f, f.small);
    },
    /** What is under a finger or the mouse: another world, or a place on this one. */
    pick(x, y, reach) {
      let best = null,
        least = 1;
      for (const { pick, on, size } of drawn) {
        const far = on && pick ? Math.hypot(on.x - x, on.y - y) / Math.max(reach, size) : 1;
        if (far < least) [best, least] = [pick, far];
      }
      return best;
    },
    spotOf({ small: key, place }) {
      const d = drawn.find(d => (place !== undefined ? d.pick?.place === place : d.pick?.small === key));
      return d?.on ? { ...d.on, size: d.size } : null;
    },
  };

  /** How one of them stands on the Earth: where its middle is, and what is south (x), east (y) and up (z) there. It sinks in a little. */
  function stood(key, ms) {
    const w = layer.worlds?.get(key);
    if (!w || !layer.site) return null;
    const { up, east, north } = standing(layer.site, ms),
      low = -(entryOf(key)?.ground?.low ?? -w.size[2] / 2 / w.row.wide) * w.row.wide;
    return { p: add(earth(ms), mul(up, EARTH_R + low * 0.97)), x: mul(north, -1), y: east, z: up, low: 3 };
  }
  /** And how it is turned there: its long side goes from west to east. */
  const layDown = (w, { x, y, z }) => times([0, 1, 2].map(i => [x[i], y[i], z[i]]), rotZ(Math.PI / 2 + (w.size[1] > w.size[0] ? Math.PI / 2 : 0)));
  /** One of them on the Earth, with its shadow on the ground. */
  function drawGuest(f) {
    const { w, at, z } = f.guest,
      entry = entryOf(w.key),
      up = dot(f.sun, z),
      day = smooth(-0.02, 0.12, up),
      shown = clamp((performance.now() - entry.since) / 700);
    entry.used = performance.now();
    if (shown < 1) studio.touch();
    layer.glare = 0;
    gpu.draw(
      f,
      [
        {
          shape: entry.model.shape,
          map: entry.model.map,
          across: entry.model.across,
          at,
          wide: w.row.wide * f.scale,
          reach: w.row.radius / w.row.wide,
          turn: layDown(w, f.guest),
          color: glowOf(w),
          dusty: w.dusty ?? 1,
          rough: [w.rocks, w.holes],
          shine: { from: mul(z, -1), wide: 0.9, color: mul(SHINE.earth, 0.32 * Math.max(up, 0)) },
        },
      ],
      {
        sun: f.sun,
        light: mul([1.5, 1.5, 1.5], day),
        fill: mul([0.03, 0.036, 0.048], lerp(0.25, 1, day)),
        torch: 0,
        glare: { wide: 0.0047, color: [1, 1, 1], power: 0 },
        globe: { at: f.rel(earth(f.ms)), r: EARTH_R * f.scale, dark: 0.62 * smooth(0.02, 0.2, up) },
        fade: f.space * shown,
      },
    );
    // Its name goes above it, and the name of the place right below.
    const tall = apply(transpose(layDown(w, f.guest)), f.up),
      high = mul(f.up, len(tall.map((v, i) => (v * w.size[i]) / 2)) * f.scale),
      [top, foot] = [f.screen(add(at, high)), f.screen(sub(at, high))];
    if (top) f.label({ id: 'small' + w.key, x: top.x, y: top.y - 28, text: layer.titleOf(w), kind: 'lump', rank: 24, on: true, act: { small: w.key }, fade: f.space * shown });
    if (foot) f.label({ id: 'here', x: foot.x, y: foot.y + 8, text: layer.site.name, kind: 'lump', rank: 22, act: { ground: true }, fade: f.space });
  }

  /** One world, and those that go around it. */
  function drawFamily(f, key) {
    const all = layer.worlds,
      ms = f.ms,
      mine = familyOf(key).map(k => {
        const w = all.get(k),
          p = placeOf(all, w, ms),
          at = f.rel(p);
        return { key: k, w, p, at, d: len(at), entry: entryOf(k) };
      }),
      me = mine.find(m => m.key === key),
      sun = unit(mul(me.p, -1)),
      light = lightOn(me.w, me.p, ms),
      shown = clamp((performance.now() - me.entry.since) / 700),
      // Close to the ground, what is in the middle of the picture is what we look at.
      look = me.entry.ground ? groundAhead(f, me) : null,
      shade = smooth(0.35, -0.25, dot(mul(f.fwd, -1), sun)),
      near = smooth(me.w.row.radius * 2.2, me.w.row.radius * 1.2, f.dist);
    if (shown < 1) studio.touch();
    me.entry.used = performance.now();
    for (const m of mine) if (!m.entry && f.pixels(m.w.r, m.d / f.scale) > 3) layer.fetch(m.key).catch(() => {});
    tidy(new Set(mine.map(m => m.key)));
    const list = [me, ...mine.filter(m => m !== me)]
      .filter(({ entry, at, d, w }) => entry?.model?.shape && (dot(at, f.fwd) > -w.row.radius * f.scale || d < w.row.radius * f.scale * 1.2))
      .map(m => ({
        shape: m.entry.model.shape,
        map: m.entry.model.map,
        across: m.entry.model.across,
        at: m.at,
        wide: m.w.row.wide * f.scale,
        reach: m.w.row.radius / m.w.row.wide,
        turn: turnOf(m.w, ms),
        color: glowOf(m.w),
        dusty: m.w.dusty ?? 1,
        rough: [m.w.rocks, m.w.holes],
        shine: shineOn(m.w, m.p, ms),
        others: mine.filter(o => o !== m).map(o => ({ at: o.at, r: o.w.r * f.scale })),
        look: m === me ? look : null,
      }));
    if (!list.length) return;
    // Is the Sun behind it? Ask for a few points of its disc.
    if (dot(sun, f.fwd) > 0.3 && light > 0) {
      const back = transpose(turnOf(me.w, ms)),
        eye = mul(apply(back, sub(f.eye, me.p)), 1 / me.w.row.wide),
        seen = me.entry.ground?.hit(eye, apply(back, sun)) ? 0 : 1;
      free += (seen - free) * 0.35;
    } else free = 1;
    const far = len(me.p) / AU,
      wide = Math.asin(SUN_R / len(me.p)),
      power = light * free;
    layer.glare = f.near * power * Math.min(1, 1 / far) * (f.screen(sun) ? 1 : 0.3) * smooth(0.2, 0.6, dot(sun, f.fwd));
    gpu.draw(f, list, {
      sun,
      light: mul([1.5, 1.5, 1.5], light),
      fill: FILL.map((v, i) => lerp(NIGHT[i], v, smooth(0, 0.3, light))),
      torch: near * lerp(0.015, 0.2, Math.max(shade, 1 - light)),
      glare: { wide, color: [1, 0.985, 0.96], power, big: far ** -0.3 },
      fade: f.space * f.near * shown,
    });
    nameThings(f, me, mine, look);
  }

  /** Where the ground is that we look at: { at, dist }, in drawing units. */
  function groundAhead(f, { w, p, entry, at }) {
    if (f.dist > w.row.radius * 2.4) return null;
    const back = transpose(turnOf(w, f.ms)),
      eye = mul(apply(back, sub(f.eye, p)), 1 / w.row.wide),
      hit = entry.ground.hit(eye, apply(back, f.fwd)) ?? entry.ground.hit(eye, unit(mul(eye, -1)));
    if (!hit) return null;
    const far = hit.far * w.row.wide * f.scale,
      way = mul(f.fwd, far);
    return { at: way, dist: Math.max(far, (len(at) - w.row.radius * f.scale) * 0.5) / (f.zoom * 0.7) };
  }

  /** The names of places on it, of its companions, and of its planet. */
  function nameThings(f, me, mine) {
    const { w, entry, p, at } = me,
      turn = turnOf(w, f.ms),
      back = transpose(turn),
      eye = mul(apply(back, sub(f.eye, p)), 1 / w.row.wide),
      names = (entry.ground && w.names) ?? [],
      now = performance.now(),
      tall = f.px.h / f.px.ratio;
    // Which of them are behind a hill? That takes a while to find out, so ask for a few at a time.
    entry.spots ??= names.map(([, lon, lat]) => {
      const dir = fromSky(lon, lat),
        hit = entry.ground.hit(mul(dir, 3), mul(dir, -1));
      return hit && { at: mul(dir, 3 - hit.far), up: hit.up };
    });
    const found = names
      .map((name, i) => {
        const spot = entry.spots[i];
        if (!spot) return null;
        const to = sub(spot.at, eye),
          d = len(to),
          facing = -dot(to, spot.up) / d,
          place = add(at, mul(apply(turn, spot.at), w.row.wide * f.scale)),
          on = facing > 0.12 && f.screen(place),
          size = on ? f.pixels(name[3] / 2, len(place) / f.scale) * 2 : 0;
        return on && { i, name, on, size, facing, to, d };
      })
      .filter(o => o && (o.i === layer.chosen || (o.size > 22 && o.size < tall * 1.6)));
    if (now - looked.at > 90) {
      looked.at = now;
      looked.of = w.key === looked.of ? looked.of : (looked.hidden.clear(), w.key);
      const next = found.sort((a, b) => (looked.hidden.get(a.i)?.at ?? 0) - (looked.hidden.get(b.i)?.at ?? 0)).slice(0, 5);
      for (const { i, to, d } of next) looked.hidden.set(i, { at: now, is: !!entry.ground.hit(eye, mul(to, 1 / d), d * 0.985) });
      if (next.length) studio.touch();
    }
    for (const { i, name, on, size, facing } of found) {
      const chosen = i === layer.chosen;
      if (!chosen && (looked.hidden.get(i)?.is ?? true)) continue;
      drawn.push({ pick: { place: i }, on, size: Math.min(size * 0.35, 40) });
      f.label({ id: `place${i}`, ...on, text: name[0], kind: 'part', rank: chosen ? 25 : 4 + clamp(Math.log2(size / 30), 0, 5), on: chosen, act: { place: i }, fade: f.near * (chosen ? 1 : smooth(22, 40, size) * smooth(0.12, 0.35, facing) * smooth(tall * 1.6, tall, size)) });
    }
    for (const m of mine) {
      if (m === me) continue;
      const on = f.screen(m.at),
        size = f.pixels(m.w.row.radius, m.d / f.scale);
      if (!on) continue;
      drawn.push({ pick: { small: m.key }, on, size });
      f.label({ id: 'small' + m.key, x: on.x, y: on.y + size + 5, text: m.w.name, kind: 'lump', rank: 12, act: { small: m.key }, fade: f.near * smooth(1.2, 1, size / tall) });
    }
    if (w.of) {
      const q = f.rel(planet(w.of, f.ms)),
        on = f.screen(q),
        size = f.pixels(BODIES[w.of].r, len(q) / f.scale);
      if (on && size < tall) {
        drawn.push({ pick: { world: w.of }, on, size });
        f.label({ id: 'small' + w.of, x: on.x, y: Math.min(on.y + size + 5, tall - 30), text: BODIES[w.of].name, kind: 'lump', rank: 11, act: { world: w.of }, fade: f.near });
      }
    }
  }

  /** All of them side by side. The ones that look largest get the best shadows, and the one in the middle its best shape. */
  function drawRow(f, chosen) {
    const row = entryOf('row').model,
      tall = f.px.h / f.px.ratio,
      seen = [],
      still = f.calm ? 0 : f.seconds * (TAU / 48),
      across = Math.hypot(1, f.aspect) / f.zoom;
    let n = 0;
    for (const w of layer.worlds.values()) {
      const { at: along, half } = spots.get(w.key),
        at = f.rel(add(STAND.at, mul(STAND.y, along))),
        r = half * f.scale,
        ahead = dot(at, f.fwd),
        d = len(at),
        size = f.pixels(half, d / f.scale);
      n++;
      if (ahead < -r || size < 0.35) continue;
      if (len(sub(at, mul(f.fwd, ahead))) - r * 1.3 > Math.max(ahead, r) * across * 1.4) continue;
      const lean = times([STAND.x, STAND.y, STAND.z].map((_, i) => [STAND.x[i], STAND.y[i], STAND.z[i]]), rotZ(Math.PI / 2 + still + (f.calm ? 0 : n * 0.7)));
      seen.push({ w, half, at, d, size, turn: lean, on: f.screen(at) });
    }
    seen.sort((a, b) => b.size - a.size);
    // Get the best shape of whatever is large, once we have stopped racing past.
    const big = seen.filter(s => s.size > 90 && s.on && !kept.has(s.w.key)).slice(0, 2);
    if (!layer.rushing?.() && big.length) for (const s of big) layer.fetch(s.w.key).catch(() => {});
    tidy(new Set(seen.slice(0, 6).map(s => s.w.key)));
    const list = seen.map(({ w, at, size, turn }) => {
      const full = size > 90 && entryOf(w.key)?.model;
      if (full) entryOf(w.key).used = performance.now();
      return {
        ...(full?.shape ? { shape: full.shape, map: full.map, across: full.across } : { shape: { ...row.shape, first: w.row.span[0], count: w.row.span[1] } }),
        layer: w.row.layer,
        at,
        wide: w.row.wide * f.scale,
        reach: w.row.radius / w.row.wide,
        turn,
        color: glowOf(w),
        dusty: w.dusty ?? 1,
        rough: [w.rocks, w.holes],
      };
    });
    if (!list.length) return;
    layer.glare = 0;
    gpu.draw(f, list, {
      sun: STAND.sun,
      light: [1.5, 1.5, 1.5],
      fill: FILL,
      torch: 0.012,
      glare: { wide: SUN_R / len(STAND.at), color: [1, 0.985, 0.96], power: smooth(0.9, 0.99, dot(STAND.sun, f.fwd)), big: 0.74 },
      maps: row.maps && row,
      fade: f.space * f.row,
    });
    for (const { w, half, on, size } of seen) {
      if (!on) continue;
      drawn.push({ pick: { small: w.key }, on, size, turning: !f.calm });
      if (size > 9 && size < tall * 0.8)
        f.label({
          id: 'small' + w.key,
          x: on.x,
          y: on.y - (size * w.size[2]) / 2 / half - 32, // above it, because the large words are below
          text: layer.titleOf(w),
          kind: 'lump',
          rank: 5 + clamp(Math.log2(size / 9), 0, 6),
          on: w.key === chosen,
          act: { small: w.key },
          fade: f.row * smooth(9, 18, size) * smooth(tall * 0.8, tall * 0.6, size),
        });
    }
  }
  /** What to write under one in the row. */
  layer.titleOf = w => w.name;
  layer.glare = 0;
  return layer;
}
