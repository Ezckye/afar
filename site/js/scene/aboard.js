// On the asteroid Apophis while the Earth passes: you from behind, the ground around you, and from farther away all of it in its real shape. How it lies in space is worked out in ../aboard.js, app/aboard.js
// says what is shown, and the Earth in its sky is the one that everybody sees, where it will be. How the ground leans and bends comes from its shape. The stones on it are made up. Nobody has ever been there.
import { floors } from '../gl/floor.js';
import { figures } from '../gl/figure.js';
import { blazes } from '../gl/blaze.js';
import { glares } from '../gl/burst.js';
import { poseOf, suited } from '../pose.js';
import { HOUR, LAND, SPOT, from, landAt, lineAt, seenAt, standAt } from '../aboard.js';
import { EARTH_R, SUN_R, bodyTurn, earth, ground as groundOf } from '../astro.js';
import { DEG, RAD, add, apply, clamp, cross, dot, len, lerp, mul, smooth, spin, sub, unit } from '../math.js';

/** Is that something that this page looks at? */
export const isAboard = key => /^aboard:/.test(key);
/** The middle of you, and the top of your helmet, in meters above your feet. */
const MIDDLE = 0.92,
  TALL = 1.86;
/**
 * How that ground looks, as far as one can tell from here: gray with a little red in it, and stones of all sizes, as on Itokawa, which is of the same kind. Out of a thousand ways to strew them, this one
 * leaves the horizon free where the Earth comes up, touches it and sinks in.
 */
const GROUND = { seed: 515, rough: [1.4, 0], largest: 9, open: 8, color: [0.3, 0.265, 0.215], other: [0.37, 0.335, 0.28], dusty: 0.6, land: LAND };
/** Along its flatter side it bends like a ball of so many meters, and nowhere can one see farther than on that. From far away it all fits into the other one. */
const FLAT = 1 / LAND.bends[0],
  BODY = 170;
/** Sunlight in empty space, and that of the Earth once the Sun is down and the camera has opened up for it. */
const SUNNY = [1.5, 1.47, 1.42],
  EARTHLIT = [0.42, 0.5, 0.58];
/** From so many meters above the ground on, one sees the real shape instead of the made-up ground. */
const GIVES_WAY = [7, 14];
const SAME = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; // prettier-ignore

export function aboardLayer(studio, small) {
  const { gl } = studio;
  let ground = null,
    man = null,
    blaze = null,
    glare = null,
    many = 0, // looks so far, because a camera that flies away still asks where the last one was
    near = { dist: 1, lon: 0 }, // where the camera is, in km and in degrees from where it should look from
    rest = {};
  const layer = {
    /**
     * What there is to see, or null: { ride, place, named, face, over, beside }. `ride` is how Apophis turns, see tumbling() in ../aboard.js, `place` a city that gets its name on the Earth, if that is large
     * enough or if the city is what this is about (`named`), and the others are where the camera looks, see viewAt() there.
     */
    show: null,
    you: 'aboard:you:0',
    /** How much there is to see of it, from 0 to 1. */
    on: 0,
    /** How much of the stars the light hides. */
    glare: 0,
    get busy() {
      return layer.on > 0 && (layer.on < 1 || !layer.show || layer.calm === false);
    },
    hours: ms => (ms - layer.show.ride.pass.at) / HOUR,
    /** East, north and up where you stand, in the axes of the sky, and how all of it has turned. */
    stand: ms => standAt(layer.show.ride, layer.hours(ms)),
    /** The ground under your feet, in km from the middle of the Earth. */
    feet: ms => add(from(layer.show.ride, layer.hours(ms)), apply(layer.stand(ms).turn, SPOT)),
    where(key, ms) {
      if (rest[key]) return add(earth(ms), rest[key].at);
      if (!layer.show || key !== layer.you) return null;
      const { east, north, up } = layer.stand(ms),
        [x, y] = middle();
      return add(earth(ms), add(layer.feet(ms), mul(add(add(mul(east, x), mul(north, y)), mul(up, layer.show.over)), 1e-3)));
    },
    /** z leads straight up, and x back toward a camera that looks the way it should. */
    axes(name, ms) {
      if (rest[name]) return rest[name].axes;
      if (!layer.show || name !== layer.you) return null;
      const { east, north, up } = layer.stand(ms),
        a = layer.show.face * RAD,
        x = mul(add(mul(north, Math.cos(a)), mul(east, Math.sin(a))), -1);
      return { x, y: cross(up, x), z: up, low: layer.lowest(near) };
    },
    /** The lowest angle, in degrees, from which the camera can look at you without going into the ground: from so many km away, and so many degrees around you. */
    lowest({ dist, lon }) {
      if (!layer.show) return -88;
      const d = dist * 1e3,
        side = (layer.show.face + 180 - lon) * RAD,
        from = middle(),
        free = lat => {
          const [out, high] = [d * Math.cos(lat * RAD), layer.show.over + d * Math.sin(lat * RAD)],
            [x, y] = [from[0] + out * Math.sin(side), from[1] + out * Math.cos(side)];
          return Math.min(high - landAt(x, y) - 0.55 - 0.02 * d, Math.hypot(x, y, high + BODY) - BODY - 0.03 * d);
        };
      let [low, high] = [-88, 60];
      if (free(low) > 0) return low;
      for (let i = 0; i < 16; i++) free((low + high) / 2) > 0 ? (high = (low + high) / 2) : (low = (low + high) / 2);
      return high;
    },
    /** Whoever goes away flies on from where this was. */
    leave(ms) {
      if (!layer.show) return;
      rest = { [layer.you]: { at: sub(layer.where(layer.you, ms), earth(ms)), axes: layer.axes(layer.you, ms) } };
      Object.assign(layer, { you: `aboard:you:${++many}`, show: null });
    },
    prepare(f, view) {
      const here = !!layer.show && view.mode === 'world' && view.focus === layer.you,
        step = Math.min(1, (f.seconds - (layer.seconds ?? f.seconds)) / 0.6);
      if (here) near = { dist: view.dist, lon: view.lon };
      layer.on = f.calm ? +here : clamp(layer.on + step * (here ? 1 : -1));
      layer.seconds = f.seconds;
      layer.calm = f.calm;
      f.aboard = layer.on * f.space;
      layer.glare = here ? lerp(0.35, 0.95, sunOn(TALL, layer.hours(f.ms))) : 0;
    },
    /** What is behind the ground, for whoever paints stars and names: a ball, in drawing units. */
    hides(f) {
      const { up } = layer.stand(f.ms),
        middle = add(earth(f.ms), sub(layer.feet(f.ms), mul(up, (BODY + 0.4) / 1e3)));
      return [...f.rel(middle), (BODY / 1e3) * f.scale];
    },
    draw(f) {
      const { show } = layer;
      if (!show || f.aboard < 0.01) return;
      ground ??= floors(gl);
      man ??= figures(gl);
      blaze ??= blazes(gl);
      glare ??= glares(gl);
      ground.ready(studio.big);
      const t = layer.hours(f.ms),
        { turn, east, north, up } = layer.stand(f.ms),
        // The picture as somebody sees it who stands upright: across, up, and back to us.
        across = unit(sub(f.right, mul(up, dot(f.right, up)))),
        back = cross(across, up),
        to = v => [dot(v, across), dot(v, up), dot(v, back)],
        fromFeet = mul(sub(f.eye, add(earth(f.ms), layer.feet(f.ms))), 1e3),
        eye = to(fromFeet),
        spot = [dot(fromFeet, east), dot(fromFeet, north)],
        high = heightOver(spot, eye[1]),
        sun = unit(mul(f.eye, -1)),
        home = seenAt(show.ride, 'earth', t),
        // Once the Sun is gone even for your helmet, the camera opens up, and one sees by the light of the Earth.
        sunny = sunOn(TALL, t),
        opened = smooth(-0.3, -2.2, sunOver(TALL, t)),
        lamp = sunny > 0 ? sun : home.dir,
        // Against the light the ground is darker, and a camera makes up for some of that.
        light = sunny > 0 ? mul(SUNNY, sunny) : mul(EARTHLIT, opened * smooth(-2, 6, home.el) * lerp(1, 1.6, clamp(dot(lamp, f.fwd)))),
        way = to(lamp),
        fill = mul([0.022, 0.024, 0.028], lerp(1.4, 1, sunny)),
        lies = [east, north].map(v => [dot(across, v), dot(back, v)]),
        pitch = -Math.asin(clamp(dot(f.fwd, up), -1, 1)),
        shift = f.view.uShift,
        fine = 2 / (f.zoom * f.px.h),
        own = { ...f, right: to(f.right), up: to(f.up), fwd: to(f.fwd), view: { ...f.view, uView: [f.right, f.up, mul(f.fwd, -1)].map(to) } },
        bones = bonesOf(show, f, { east, north, up }),
        free = sunny > 0 ? sunFree(f, sun, { spot, high, bones: bones.map(([p, r]) => [add(mul(up, MIDDLE), p), r]), eye: fromFeet, east, north, up }) : 0;
      if (free > 0) blaze({ ...f, zenith: sun }, { to: sun, half: SUN_R / len(f.eye), hue: [1.9, 1.86, 1.8], fade: f.aboard });
      let left = 1; // how much there is of the made-up ground
      if (high > GIVES_WAY[0] && small.worlds) {
        const rows = [across, up, back].map(v => [0, 1, 2].map(k => v[0] * turn[0][k] + v[1] * turn[1][k] + v[2] * turn[2][k])),
          middle = sub(mul(apply(rows, SPOT), -1e3), eye),
          real = small.drawAt(own, 'apophis', { size: 1000, turn: rows, at: () => middle, color: GROUND.color, sun: way, light, fill, fade: f.aboard });
        left -= real * smooth(...GIVES_WAY, high);
      }
      if (left > 0) {
        // The same light in the axes of the ground, which leans a little.
        const plumb = unit(sub(sub(up, mul(east, LAND.slope[0])), mul(north, LAND.slope[1]))),
          along = unit(sub(east, mul(plumb, dot(east, plumb))));
        ground.draw(own, {
          eye,
          pitch,
          low: ((-1 - shift[1]) / f.zoom) * 1.25, // it goes down behind you, so more of it is in the picture
          wide: ((1 + Math.abs(shift[0])) * f.aspect) / f.zoom,
          fine,
          r: FLAT,
          sun: way,
          lies,
          look: { ...GROUND, light, fill, lamp: [dot(lamp, along), dot(lamp, plumb), dot(lamp, cross(plumb, along))] },
          body: high < 60 ? { bones: placed(bones, to, [0, MIDDLE, 0]), at: [0, 0.85, 0], wide: 1.4 } : null,
          fade: f.aboard * left,
        });
      }
      if (high < 400) {
        const inPicture = v => [dot(v, f.right), dot(v, f.up), -dot(v, f.fwd)],
          middle = add(earth(f.ms), add(layer.feet(f.ms), mul(up, MIDDLE / 1e3)));
        man.draw(
          { ...f, view: { ...f.view, uView: SAME } },
          {
            bones: placed(bones, inPicture),
            high: 0,
            eye: inPicture(mul(sub(f.eye, middle), 1e3)),
            sun: inPicture(lamp),
            light: mul(light, 1.15),
            fill: mul(fill, 1.6),
            ground: GROUND.color.map((v, i) => v * light[i] * 0.8 * Math.max(0, dot(lamp, up) - LAND.slope[0] * dot(lamp, east) - LAND.slope[1] * dot(lamp, north))),
            fine,
            up: inPicture(up),
            visor: [...inPicture(bones.front), 1],
            dusk: sunny > 0 ? shadeUpTo(t) - MIDDLE : -1e6,
            fade: f.aboard,
          },
        );
      }
      // Some of the light of the Sun is thrown about in the eye. That lies over everything.
      if (free > 0) glare(f, { to: sun, power: 300 * free, needle: 2.8, hue: [1, 0.985, 0.95], fade: f.aboard * free, seconds: f.calm ? 0 : f.seconds, up: sun });
      nameCity(f, { spot, high, east, north, up });
    },
  };
  /** Where the camera looks, in meters to the east and to the north of you: a little to the left, or you would stand in front of what there is to see. */
  function middle() {
    const { face, beside } = layer.show;
    return [-beside * Math.cos(face * RAD), beside * Math.sin(face * RAD)];
  }
  /** How high the Sun stands over the edge of the ground for something so many meters above your feet, in degrees, and how much of it can be seen from there. */
  function sunOver(eye, t) {
    const { az, el } = seenAt(layer.show.ride, 'sun', t);
    return el - lineAt(az, eye);
  }
  const sunOn = (eye, t) => clamp(0.5 + sunOver(eye, t) / 0.53);
  /** How far up from your feet the shadow of the ground has climbed, in meters. */
  function shadeUpTo(t) {
    if (sunOver(0.02, t) > 0) return -1;
    let [low, high] = [0.02, TALL + 0.3];
    for (let i = 0; i < 12; i++) sunOver((low + high) / 2, t) > 0 ? (high = (low + high) / 2) : (low = (low + high) / 2);
    return high;
  }
  /** How high something is above the ground there, in meters: over what is known around your feet, and farther out over all of it. */
  const heightOver = ([x, y], z) => lerp(z - landAt(x, y), Math.hypot(x, y, z + BODY) - BODY, smooth(20, 60, Math.hypot(x, y)));
  /** Is that direction free, or is the ground in the way? In degrees above its edge, seen from the camera. */
  function overLine(dir, { spot, high, east, north, up }) {
    const el = Math.asin(clamp(dot(dir, up), -1, 1)) * DEG;
    if (high > 20) return el + Math.acos(BODY / (BODY + high)) * DEG;
    return el - lineAt(Math.atan2(dot(dir, east), dot(dir, north)) * DEG, Math.max(high, 0.05), spot);
  }
  /** How much of the Sun the camera sees, from 0 to 1. The ground may be in the way, or you. */
  function sunFree(f, sun, seen) {
    const wide = SUN_R / len(f.eye);
    let free = clamp(0.5 + overLine(sun, seen) / (2 * wide * DEG));
    for (const [p, r] of seen.bones) {
      const v = sub(p, seen.eye),
        along = dot(v, sun);
      if (along > 0) free = Math.min(free, clamp(0.5 + (len(sub(v, mul(sun, along))) - r) / (2 * wide * along)));
    }
    return free;
  }
  /** The name of a city, where it is on the Earth. */
  function nameCity(f, seen) {
    const { place, named } = layer.show,
      fade = f.aboard * (named ? 1 : smooth(30, 50, f.pixels(EARTH_R, len(sub(earth(f.ms), f.eye)))));
    if (!place || fade < 0.05) return;
    const middle = earth(f.ms),
      p = add(middle, apply(bodyTurn('earth', f.ms), groundOf(place.lat, place.lon))),
      way = sub(p, f.eye);
    if (dot(sub(p, middle), way) > -0.08 * len(way) * len(sub(p, middle)) || overLine(unit(way), seen) < 0.4) return; // it is around the back, or behind the stones
    const at = f.screen(f.rel(p));
    if (at) f.label({ ...at, id: 'here', text: place.name, kind: 'here', rank: 22, fade, ours: true });
  }
  /** Your bones, as [way from the middle of you, how thick], in the axes of the sky and in meters. You look at the Earth, and hardly weigh anything. */
  function bonesOf({ face, look }, f, { east, north, up }) {
    const s = f.calm ? 0 : f.seconds,
      a = (look ?? face) * RAD,
      front = add(mul(north, Math.cos(a)), mul(east, Math.sin(a))),
      side = cross(up, front),
      axes = [side, up, front].map(v => spin(spin(v, side, 0.02 * Math.sin(s * 0.37) - 0.03), front, 0.02 * Math.sin(s * 0.29 + 1))),
      flat = suited(poseOf({ loose: 1, idle: 0.68, sway: s * 0.5, crouch: 0.04 }), 1, true),
      out = [];
    for (let i = 0; i < flat.length; i += 4) {
      const [x, y, z, r] = flat.slice(i, i + 4);
      out.push([add(add(mul(axes[0], x), mul(axes[1], y - MIDDLE)), mul(axes[2], z)), r]);
    }
    return Object.assign(out, { front: axes[2] });
  }
  /** The same in other axes, for a painter: four numbers each. `lift` moves the origin from the middle of you. */
  function placed(bones, to, lift = [0, 0, 0]) {
    const out = new Float32Array(bones.length * 4);
    bones.forEach(([p, r], i) => out.set([...add(to(p), lift), r], i * 4));
    return out;
  }
  return layer;
}
