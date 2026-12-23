// The restless Earth: the plates of its crust, where it has shaken lately, and the waves of one earthquake on their way around it and through it.
import { bodyTurn, compass } from '../astro.js';
import { add, apply, clamp, cross, dot, lerp, mul, slerp, smooth, sub, transpose, unit, DEG } from '../math.js';
import { ANGLES, CORE, DEPTHS, INNER_CORE, arrival, wavesFrom } from '../inside.js';
import { SLOW } from '../quakes.js';
import { gapAlong } from '../gl/shake.js';

const R = 6371,
  HOUR = 36e5,
  OPEN = (62 * Math.PI) / 180, // how far the gap opens to either side
  FRESH = [1, 0.36, 0.16],
  OLDER = [1, 0.72, 0.4];
/** The edges of the plates, by what they do there: move apart, slide past each other, or push together. */
export const EDGES = [
  [0.36, 0.72, 1],
  [0.86, 0.86, 0.86],
  [1, 0.42, 0.36],
];

export function restlessLayer(studio) {
  const { globe, pins, seams } = studio;
  let last = null, // where the Earth was in the last picture: { at, radius, turn }
    before = 0,
    signs = 1, // the marks on the ground, which make way for the waves
    numbers = new Map(), // of the plates, for the graphics card
    names = []; // of the large ones: { code, text, up }

  const layer = {
    /** Shown instead of the satellites. `fade` follows it, from 0 to 1. */
    on: false,
    fade: 0,
    quakes: [],
    /** What is on the ground: { quakes, edges }. */
    shown: { quakes: true, edges: true },
    /** See plates.js. Null until they are here. */
    plates: null,
    /** The one whose waves we are watching: { q, up, middle, toward, cut }. All its directions are in the Earth's own axes. */
    show: null,
    /** How far the Earth is cut open, from 0 to 1. */
    open: 0,
    frame: null, // the show we saw last, for the camera, which still flies away from it when it is over

    /** `spots` says where the names go: { code: [latitude, longitude] }. */
    setPlates(plates, spots) {
      layer.plates = plates;
      numbers = new Map([...plates.byCode.keys()].map((code, i) => [code, i]));
      names = Object.entries(spots).map(([code, [lat, lon]]) => nameOf(code, compass(lat, lon).up));
      seams.set(plates.edges.flatMap(e => e.points.slice(1).flatMap((p, i) => [...e.points[i], ...p, e.kind, numbers.get(e.left), numbers.get(e.right)])));
      studio.touch();
    },
    /** Start the waves of an earthquake. `side` points to the middle of the gap and `toward` to the visitor, both square to the way up there. */
    watch(q, side, cut, toward) {
      const up = compass(q.lat, q.lon).up;
      globe.shake.use(wavesFrom(q.deep));
      layer.show = layer.frame = { q, up, middle: unit(sub(side, mul(up, dot(side, up)))), toward, cut };
      studio.touch();
    },
    stop() {
      layer.show = null;
      studio.touch();
    },
    /** The axes to look at the cut from: the earthquake on top, and the gap in front. */
    axes(name, ms) {
      if (name !== 'quake' || !layer.frame) return null;
      const turn = bodyTurn('earth', ms),
        { up, middle } = layer.frame;
      return { x: apply(turn, middle), y: apply(turn, cross(up, middle)), z: apply(turn, up) };
    },
    /** What is missing from the Earth now, for whoever draws it. */
    gap(ms) {
      if (layer.open <= 0) return null;
      const { x, z } = layer.axes('quake', ms),
        { q } = layer.frame;
      return { ...gapAlong(z, x, OPEN * layer.open), wave: { axis: z, since: (ms - q.ms) / 1000, deep: q.deep / R } };
    },

    /** Once a frame, before anything is drawn. Things come and go gently. */
    step(f) {
      const dt = f.calm ? 1 : clamp(f.seconds - before, 0, 0.1);
      before = f.seconds;
      const ease = (now, to, pace) => (Math.abs(to - now) < 0.002 ? to : now + (to - now) * Math.min(1, dt * pace)),
        was = [layer.fade, layer.open, signs];
      layer.fade = ease(layer.fade, layer.on ? 1 : 0, 4);
      layer.open = ease(layer.open, layer.show?.cut ? 1 : 0, 2.4);
      signs = ease(signs, layer.show ? 0 : 1, 5);
      if (was.some((v, i) => v !== [layer.fade, layer.open, signs][i])) studio.touch();
    },
    /** `at` and `radius` are the Earth's in this frame, in drawing units. `chosen` is what is open in the card. */
    draw(f, { at, radius }, { chosen, fade }) {
      const turn = bodyTurn('earth', f.ms),
        ball = { at, radius, turn, sun: f.sun, fade, gap: layer.gap(f.ms) };
      last = { at, radius, turn };
      if (fade <= 0) return;
      const there = fade * layer.fade * signs;
      if (there > 0 && layer.shown.edges && layer.plates) edges(f, ball, chosen?.plate, there);
      if (there > 0 && layer.shown.quakes) shaken(f, ball, chosen?.quake, there);
      if (layer.show) waves(f, ball);
    },
    /** What is under a point of the picture: an earthquake, or the ground of a plate. */
    pick(f, x, y, reach) {
      if (!last || layer.fade < 0.5 || layer.show) return null;
      let best = null,
        least = reach;
      if (layer.shown.quakes)
        for (const q of layer.quakes) {
          const on = spotOn(f, compass(q.lat, q.lon).up),
            off = on && Math.hypot(on.x - x, on.y - y) - sizeOf(q) * 0.25;
          if (on && off < least) [best, least] = [q, off];
        }
      return best && { quake: best };
    },
    /** The plate under a point of the picture. */
    pickPlate(f, x, y) {
      if (!last || layer.fade < 0.5 || layer.show || !layer.shown.edges || !layer.plates) return null;
      const { at, radius, turn } = last,
        ray = f.ray(x, y),
        ahead = dot(at, ray),
        below = radius ** 2 - dot(at, at) + ahead ** 2;
      if (below < 0 || ahead < 0) return null;
      layer.pressed = unit(apply(transpose(turn), sub(mul(ray, ahead - Math.sqrt(below)), at)));
      const [a, b, c] = layer.pressed;
      return { plate: layer.plates.under({ lat: Math.asin(c) * DEG, lon: Math.atan2(b, a) * DEG }) };
    },
    pressed: null, // where that was
    /** Where an earthquake is on the screen, or the ground that was pointed at. */
    spotOf(f, { quake, plate }) {
      if (!last) return null;
      if (quake) return spotOn(f, compass(quake.lat, quake.lon).up);
      const on = plate && layer.pressed && spotOn(f, layer.pressed);
      return on && { ...on, size: 14 };
    },
  };

  /** A place on the ground, on our side of the Earth: where it is on the screen. */
  function spotOn(f, up) {
    const { at, radius, turn } = last,
      way = apply(turn, up),
      p = add(at, mul(way, radius));
    return dot(p, way) < -0.1 * Math.hypot(...p) ? f.screen(p) : null;
  }
  /** Half the width of an earthquake's sign, in CSS pixels. Its ring is 0.4 times that. */
  const sizeOf = q => 9 + 9 * Math.max(0, q.mag - 4) ** 1.5;

  const nameOf = (code, up) => ({ code, text: `${layer.plates.byCode.get(code).name} Plate`, up });
  function edges(f, ball, chosen, fade) {
    seams.draw(f, ball, { colors: EDGES, chosen: numbers.get(chosen) ?? -1, fade });
    const list = !numbers.has(chosen) || names.some(n => n.code === chosen) ? names : [...names, nameOf(chosen, layer.plates.frame(chosen).middle)];
    for (const { code, text, up } of list) {
      const on = spotOn(f, up),
        mine = code === chosen;
      if (on) f.label({ id: 'plate' + code, ...on, text, kind: 'plate', rank: mine ? 25 : 3.4, on: mine, fade: fade * (chosen && !mine ? 0.7 : 1), act: { plate: code } });
    }
  }
  function shaken(f, { at, radius, turn }, chosen, fade) {
    const now = Date.now(),
      list = [];
    for (const [i, q] of layer.quakes.entries()) {
      const up = compass(q.lat, q.lon).up,
        way = apply(turn, up),
        far = Math.hypot(...add(at, mul(way, radius))),
        fresh = clamp(1.15 - (now - q.ms) / HOUR / 30),
        beat = f.calm ? 0.35 : (f.seconds * 0.45 + q.lon * 0.37 + 100) % 1,
        color = OLDER.map((v, i) => lerp(v, FRESH[i], fresh)),
        strong = clamp((q.mag - 4.4) / 1.6);
      list.push(...way, f.radiusFor(sizeOf(q), far), ...color, fade * lerp(0.5, 1, Math.max(strong, fresh)) * (q === chosen ? 1 : 0.92), 0, fresh, beat, 0);
      const on = (q === chosen || q.mag >= 5.5 || i < 8) && spotOn(f, up);
      if (on) f.label({ id: 'quake' + q.id, ...on, text: `${q.mag.toFixed(1)} ${q.name}`, kind: 'quake', rank: q === chosen ? 26 : 4 + q.mag, on: q === chosen, fade, room: Math.max(0, sizeOf(q) * 0.4 - 5), act: { quake: q } });
    }
    pins(f, { at, radius, pole: turn.map(row => row[2]) }, list);
    if (layer.quakes.some(q => now - q.ms < 34 * HOUR) && !f.calm) studio.touch(); // their rings keep spreading
  }

  /** The names of the waves, each at its front on the way to where the visitor is. */
  function waves(f, ball) {
    const { q, up, middle, toward } = layer.show,
      since = (f.ms - q.ms) / 1000;
    globe.shake.ground(f, ball, { axis: apply(ball.turn, up), since });
    if (since < 0) return;
    const { at, radius, turn, fade } = ball,
      place = (way, r = 1) => add(at, mul(apply(turn, way), radius * r)),
      name = (id, text, p, look = {}) => {
        const on = f.screen(p);
        if (on) f.label({ id: 'wave' + id, ...on, text, kind: 'wave ' + id, rank: 18, fade, ...look });
      };
    if (layer.open > 0.5) {
      // The waves on the side that goes through the visitor's place, and the names of the layers on the other.
      const there = fade * smooth(0.6, 1, layer.open),
        other = sub(mul(middle, 2 * dot(middle, toward)), toward);
      for (const [id, text, r, w] of [
        ['mantle', 'Mantle', (1 + CORE) / 2, 112],
        ['outer', 'Outer core', (CORE + INNER_CORE) / 2, 118],
        ['inner', 'Inner core', INNER_CORE * 0.55, 100],
      ])
        name(id, text, place(slerp(up, other, w / 90), r), { kind: 'layer', rank: 14, fade: there });
      const front = (id, text, wave, path) => {
        const on = frontOn(wave, since, q.deep, path);
        if (on) name(id, text, place(slerp(up, toward, on[1] / 90), on[0]), { fade: there });
      };
      front('push', 'P waves', 'p', t => [Math.hypot(1 - 2 * t, 0.14), Math.atan2(0.14, 1 - 2 * t) * DEG]); // down past the middle
      front('shear', 'S waves', 's', t => [0.78, t * 104]); // around it
      return;
    }
    for (const [id, text, degrees] of [
      ['push', 'P waves', frontAt('p', since, q.deep)],
      ['shear', 'S waves', frontAt('s', since, q.deep)],
      ['slow', 'Surface waves', (since * SLOW * 360) / (2 * Math.PI * R)],
    ]) {
      if (!(degrees > 1.5 && degrees < 178)) continue;
      const way = slerp(up, toward, degrees / 90),
        p = place(way);
      if (dot(p, apply(turn, way)) < -0.12 * Math.hypot(...p)) name(id, text, p);
    }
  }
  /** How far a wave has come along a path through the Earth. `path` takes 0 to 1 and gives radii from the middle and degrees from the earthquake. */
  function frontOn(wave, since, deep, path) {
    const { time, power } = wavesFrom(deep)[wave].straight,
      steps = 80;
    for (let i = 0, was = null; i <= steps; i++) {
      const [r, degrees] = path(i / steps),
        o = Math.round(Math.min(1, r) * (DEPTHS - 1)) * ANGLES + Math.round(degrees * 2);
      if (power[o] < 0.2) return null;
      if (time[o] > since) return was === null ? null : path((i - 1 + (since - was) / Math.max(1e-3, time[o] - was)) / steps);
      was = time[o];
    }
    return null;
  }
  /** How many degrees around the Earth a wave has come after so many seconds. */
  function frontAt(wave, since, deep) {
    let low = 0,
      high = 98; // past this, the core is in the way
    if (since <= (arrival(wave, 0, deep) ?? 0)) return 0;
    if (since >= (arrival(wave, high, deep) ?? 0)) return null;
    for (let i = 0; i < 14; i++) {
      const half = (low + high) / 2;
      if ((arrival(wave, half, deep) ?? Infinity) < since) low = half;
      else high = half;
    }
    return low;
  }
  return layer;
}
