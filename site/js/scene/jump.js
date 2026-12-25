// Whoever jumps: on several worlds side by side, all at one scale, or on one of them, where the camera comes along. How high it goes and for how
// long is worked out in ../jump.js. ../gl/floor.js paints the ground, and ../gl/figure.js the one who jumps.
import { SUNLIGHT, floors } from '../gl/floor.js';
import { figures } from '../gl/figure.js';
import { poseOf, stand } from '../pose.js';
import { AU, BODIES } from '../astro.js';
import { LOOK } from './looks.js';
import { DEG, RAD, apply, clamp, cross, dot, fromSky, len, lerp, mix, mul, smooth, spin, sub, unit } from '../math.js';

/** Where the camera goes for this: as far above the Sun as we are away from it, where there is nothing but stars. */
export const LEAP = 'leap:';
const PLACE = mul(fromSky(270, 66.56), AU),
  /** From so many kilometers away on, all of it comes up. */
  NEAR = 4e6;

/** Where the Sun shines from: from the left, over our shoulder. */
const SUN = SUNLIGHT,
  /** No air: a hard light, and nothing in the shadows but what the ground around gives back. */
  BARE = { light: [2.2, 2.17, 2.1], fill: [0.018, 0.019, 0.022] };
/** How each ground looks. Its colors are those that people or cameras have seen there. Every stone and every pit is made up. See ../gl/floor.js. */
const LOOKS = {
  earth: { seed: 1, rough: [0.25, 0], largest: 0.3, color: [0.05, 0.1, 0.018], other: [0.1, 0.14, 0.035], dusty: 0.2, light: [1.5, 1.4, 1.22], fill: [0.26, 0.34, 0.48], haze: [0.6, 0.78, 0.98], high: [0.09, 0.23, 0.6], clouds: 0.9, far: 14e3, grass: 1 },
  mars: { seed: 2, rough: [1, 0.3], largest: 3, color: [0.26, 0.11, 0.05], other: [0.34, 0.16, 0.08], dusty: 0.7, light: [1.4, 1.2, 0.95], fill: [0.17, 0.12, 0.08], haze: [0.72, 0.5, 0.33], high: [0.36, 0.23, 0.15], far: 9e3 },
  moon: { seed: 3, rough: [0.3, 1.2], largest: 200, color: [0.12, 0.118, 0.115], other: [0.16, 0.157, 0.15], dusty: 0.85, ...BARE },
  titan: { seed: 7, rough: [0.8, 0], largest: 0.12, color: [0.2, 0.115, 0.045], other: [0.27, 0.165, 0.07], dusty: 0.4, light: [0.3, 0.21, 0.09], fill: [0.62, 0.41, 0.16], haze: [0.66, 0.4, 0.13], high: [0.4, 0.23, 0.07], far: 5e3 },
  pluto: { seed: 8, rough: [0.45, 0.5], largest: 200, color: [0.27, 0.215, 0.165], other: [0.4, 0.36, 0.31], dusty: 0.5, light: [1.7, 1.67, 1.6], fill: [0.02, 0.023, 0.03] },
  ceres: { seed: 4, rough: [0.7, 0.8], largest: 200, color: [0.05, 0.05, 0.052], other: [0.075, 0.074, 0.075], dusty: 0.8, ...BARE },
  enceladus: { seed: 9, rough: [0.7, 0.25], largest: 60, color: [0.5, 0.52, 0.55], other: [0.62, 0.635, 0.65], dusty: 0.25, light: [1.25, 1.24, 1.21], fill: [0.03, 0.035, 0.045] },
  phobos: { seed: 5, rough: [0.45, 1.1], largest: 200, color: [0.075, 0.056, 0.044], other: [0.1, 0.08, 0.065], dusty: 0.9, ...BARE },
  deimos: { seed: 10, rough: [0.3, 0.7], largest: 120, color: [0.084, 0.069, 0.055], other: [0.11, 0.093, 0.076], dusty: 0.95, ...BARE },
  '67p': { seed: 11, rough: [1.2, 0.15], largest: 60, color: [0.042, 0.038, 0.034], other: [0.062, 0.056, 0.049], dusty: 0.8, ...BARE },
  bennu: { seed: 6, rough: [1.4, 0], largest: 60, color: [0.04, 0.043, 0.049], other: [0.062, 0.065, 0.072], dusty: 0.6, ...BARE },
};
/**
 * These we have in their real shape. From higher up, that takes the place of the made-up ground. `at` is where to stand, and `up` is away from the
 * ground there, both in the axes and units of the shape.
 */
const SPOTS = {
  phobos: { at: [0.56122, -0.65019, 0.039], up: [0.3793, -0.9189, -0.1081], ahead: [1, 0, 0] }, // in Stickney, its largest crater, with Mars ahead
  deimos: { at: [0.21914, -0.61542, 0.27059], up: [0.3354, -0.765, 0.5498], ahead: [1, 0, 0] },
  '67p': { at: [0.86727, -0.18434, 0.1183], up: [0.9803, -0.1303, 0.1487], ahead: [0, 0, 1] }, // on the smaller half, near the place where Philae first touched down
  bennu: { at: [0.31272, 0.29161, 0.63392], up: [0.4143, 0.5448, 0.7291], ahead: [0, 0, 1] }, // near the crater from which OSIRIS-REx took its sample
};
/** What stands in the sky: how large and how far away it is, in km, and so many degrees above the horizon, a little to the right of the middle. */
const SKIES = {
  moon: { key: 'earth', r: 6371, far: 384400, high: 15 },
  phobos: { key: 'mars', r: 3389.5, far: 9376, high: 22.3 },
  deimos: { key: 'mars', r: 3389.5, far: 23463, high: 19.6 },
  enceladus: { key: 'saturn', r: 60268, far: 238042, high: 17 },
  pluto: { key: 'charon', r: 606, far: 19596, high: 14 },
};
/** The ground made up here gives way to the real shape between these heights of the camera, counted in how large the world is. */
const GIVES_WAY = [0.03, 0.12];
const IDENTITY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; // prettier-ignore

export function leapLayer(studio, small) {
  const { gl, globe } = studio;
  let ground = null, // the painters, made when somebody comes here for the first time
    man = null,
    seconds = 0,
    last = null;
  const turns = new Map();
  /** How a real shape lies, so that we stand on it at the right place: from its own axes to ours, and where its middle is, in its own units. */
  function layDown(key) {
    if (!turns.has(key)) {
      const { at, up, ahead } = SPOTS[key],
        y = unit(up),
        z = unit(mul(sub(ahead, mul(y, dot(ahead, y))), -1)),
        turn = [cross(y, z), y, z];
      turns.set(key, { turn, middle: mul(apply(turn, at), -1) });
    }
    return turns.get(key);
  }

  const layer = {
    /**
     * What to show, or null: { lanes, top, along }. Each of `lanes` is { key, r, high, pose }: on which world, how large that is, and how high whoever
     * jumps is, both in meters, and the pose, see poseOf(). `top` is how many meters there is room for, from the feet up. With `along`, there
     * is only one, and the camera goes up with whoever jumps.
     */
    show: null,
    /** How far up the feet are in the picture, and where its upper end is, both as shares of its height from below. */
    low: 0.3,
    head: 0.92,
    /** How much of it there is to see, from 0 to 1. */
    on: 0,
    /** Where everything was in the last picture, in CSS pixels, for the words that go with it: { left, wide, foot, scale }, one for each lane. */
    placed: [],
    where: key => (key === LEAP ? PLACE : null),
    get busy() {
      return layer.on > 0 && layer.on < 1;
    },
    /** Looking down past whoever jumps, we also see other stars. */
    tilt(pose) {
      const { show, on } = layer;
      if (!show?.along || !on) return pose;
      const { pitch, F } = alongside(show.lanes[0], layer.head - layer.low),
        fwd = spin(pose.fwd, pose.right, -pitch * on);
      return { ...pose, fwd, up: cross(pose.right, fwd), fov: lerp(pose.fov, 2 * Math.atan(0.5 / F) * DEG, on) };
    },
    prepare(f, view) {
      const here = !!layer.show && view.focus === LEAP && len(sub(f.eye, PLACE)) < NEAR,
        step = Math.min(0.1, f.seconds - seconds) / 0.8;
      layer.on = f.calm ? +here : clamp(layer.on + step * (here ? 1 : -1));
      seconds = f.seconds;
      f.leap = layer.on;
      f.space *= 1 - layer.on;
      if (here) last = layer.show;
    },
    draw(f) {
      const show = layer.show ?? last; // whoever has left still sees it for a moment
      if (!show || !f.leap) return;
      ground ??= floors(gl);
      man ??= figures(gl);
      ground.ready(studio.big);
      man.ready();
      const { w, h, ratio } = f.px,
        free = f.cover.right > 0.02 ? w * (1 - f.cover.right) + 10 * ratio : w; // up to the edge of the card
      gl.enable(gl.SCISSOR_TEST);
      layer.placed = show.lanes.map((lane, i) => {
        if (show.along) {
          paint(f, lane, { x: 0, w, ...alongside(lane, h * (layer.head - layer.low), layer.low * h + 0.47 * h * (layer.head - layer.low), free / 2) });
          return null;
        }
        const wide = free / show.lanes.length,
          left = Math.round(wide * i),
          side = beside(show.top, h * (layer.head - layer.low), wide);
        paint(f, lane, { x: left, w: Math.round(wide * (i + 1)) - left - (i < show.lanes.length - 1 ? Math.max(1, Math.round(ratio)) : 0), ...side, middle: [wide / 2, layer.low * h + side.tall] });
        return { left: left / ratio, wide: wide / ratio, foot: (h - layer.low * h) / ratio, scale: side.scale / ratio };
      });
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, w, h);
    },
  };

  /**
   * From the side, straight ahead, from far enough away to have room for `top` meters above the feet. `tall` is how far the horizon is above the feet,
   * `F` how far away the picture is from the eye, both in pixels, and `scale` how many of them there are to a meter at the feet.
   */
  function beside(top, high, wide) {
    const scale = Math.min((0.9 * high) / top, wide / 0.95),
      F = 1.75 * high,
      tall = 0.26 * high;
    return { F, scale, tall, eye: [0, tall / scale, F / scale], pitch: 0, k: 0.25 * top };
  }
  /** Next to whoever jumps. The higher it goes, the more we look down, so that the ground and its horizon stay in the picture. */
  function alongside({ r, high }, tall, middle = 0, across = 0) {
    const far = high + 0.95,
      rise = 1 - Math.exp(-high / 6),
      dip = Math.acos(r / (r + high)),
      pitch = Math.min(dip + Math.atan(lerp(-0.04, 0.3, rise) / 1.1), 78 * RAD),
      down = pitch + Math.atan(lerp(0.07, 0, rise) / 1.1), // the way from the eye to the middle of whoever jumps
      off = lerp(5.5, 8.5, rise);
    return { F: 1.1 * tall, middle: [across, middle], pitch, eye: [0, far + off * Math.sin(down), off * Math.cos(down)], k: high };
  }

  /** One world, in a part of the picture that is `w` pixels wide and begins at `x`. `middle` is the point in it that the camera looks at. */
  function paint(f, { key, r, high, pose }, { x, w, F, middle: [across, up], eye, pitch, k }) {
    const { h } = f.px,
      look = LOOKS[key],
      dawn = f.leap * f.exposure,
      fine = 1 / F,
      [c, s] = [Math.cos(pitch), Math.sin(pitch)],
      own = {
        ...f,
        px: { ...f.px, w, x },
        view: { ...f.view, uView: pitch ? [[1, 0, 0], [0, c, -s], [0, s, c]] : IDENTITY, uLens: [(2 * F) / w, (2 * F) / h], uShift: [(2 * across) / w - 1, (2 * up) / h - 1], uAspect: w / h }, // prettier-ignore
        right: [1, 0, 0],
        up: [0, c, -s],
        fwd: [0, -s, -c],
      },
      set = () => {
        gl.viewport(x, 0, w, h);
        gl.scissor(x, 0, w, h);
      };
    set();
    if (look.haze) ground.sky(own, look, { dawn, fade: smooth(0, 0.5, dawn) });
    if (SKIES[key]) drawSky(own, SKIES[key], { dawn, wide: w / 2 / F, F });
    const bones = stand(poseOf(pose), 0.75, high),
      fade = smooth(0, 0.3, dawn);
    let left = 1; // how much there is of the made-up ground
    if (SPOTS[key] && k / r > GIVES_WAY[0]) {
      const { turn, middle } = layDown(key),
        real = small.drawAt(own, key, { size: 1000, turn, at: wide => sub(mul(middle, wide), eye), color: mix(look.color, look.other, 0.5), sun: SUN, light: mul(look.light, dawn), fill: mul(look.fill, dawn), fade });
      left -= real * smooth(...GIVES_WAY, k / r);
      set();
    }
    if (left > 0) ground.draw(own, { eye, pitch, low: -up / F, wide: Math.max(across, w - across) / F, fine, r, look, body: { bones, at: [0, high + 0.85, 0], wide: 1.1 }, dawn, fade: left * fade });
    man.draw(own, { bones, high, eye, sun: SUN, light: mul(look.light, dawn), fill: mul(look.fill, dawn), ground: look.color.map((v, i) => v * look.light[i] * 0.8 * dawn), fine, fade });
  }

  /** The planet over a moon, or the moon over another. All of them are near the plane in which the Sun is, and so their poles stand square to that. */
  function drawSky(f, { key, r, far, high }, { dawn, wide, F }) {
    const side = Math.min(9, wide * DEG * 0.5) * RAD,
      way = unit([Math.sin(side) * Math.cos(high * RAD), Math.sin(high * RAD), -Math.cos(side) * Math.cos(high * RAD)]),
      pole = unit(cross(way, SUN)),
      toUs = mul(way, -1),
      x = unit(spin(sub(toUs, mul(pole, dot(toUs, pole))), pole, 0.6)),
      y = cross(pole, x),
      turn = [0, 1, 2].map(i => [x[i], y[i], pole[i]]),
      size = Math.asin(r / far),
      ball = { at: mul(way, 1e3), radius: 1e3 * Math.sin(size), turn, sun: SUN, fade: smooth(0, 0.6, dawn) };
    if (key === 'earth') {
      const maps = studio.earthMaps();
      if (maps) globe.earth(f, ball, { ...maps, moon: [0, 0, 0], near: {} });
      return;
    }
    const look = LOOK[key],
      worn = studio.wear(key, Math.tan(size) * F);
    if (!worn) return;
    const ringMap = key === 'saturn' ? studio.mapOf('ring') : null;
    globe.planet(f, { ...ball, flat: look.flat, long: look.long }, { ...look, ...worn, glow: 0.0015, ringMap });
    if (ringMap) globe.rings(f, { ...ball, flat: look.flat }, ringMap);
  }
  return layer;
}
/** How large a planet looks from a moon, in degrees from one edge to the other. */
export const wideFrom = key => (SKIES[key] ? 2 * Math.asin(SKIES[key].r / SKIES[key].far) * DEG : 0);
export const skyOf = key => (SKIES[key] ? (BODIES[SKIES[key].key]?.name ?? 'Earth') : null);
