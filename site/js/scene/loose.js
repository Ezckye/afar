// You, after gravity has let go of you: from beside you, all the way up. Where you are is worked out in ../loose.js, app/loose.js says what is shown, and the globe behind you is the one that
// everybody sees. What stands on it is made up: the meadow you leave, and the fields around it. No map of the whole Earth is that fine.
import { floors } from '../gl/floor.js';
import { figures } from '../gl/figure.js';
import { clouds } from '../gl/clouds.js';
import { poseOf } from '../pose.js';
import { sunlightAt } from './ascent.js';
import { drawLadder } from './ladder.js';
import { shadeAt } from '../cloud.js';
import { highIn } from '../loose.js';
import { dipAt } from '../umbra.js';
import { EARTH_R, bodyTurn, compass, earth, moon } from '../astro.js';
import { DEG, RAD, add, apply, clamp, cross, dot, lerp, mul, smooth, spin, sub, unit } from '../math.js';

/** Is that something that this page looks at? */
export const isLoose = key => /^loose:/.test(key);
/** So far from you the camera stays, in km. */
export const NEAR = 0.0062;
/** The middle of you, in meters above your feet. */
const MIDDLE = 0.92;
/** Close to the ground, the globe is seen from a little higher than we are, in km, or a graphics card would count too coarsely for it. */
const raised = high => 0.06 * Math.exp(-high / 0.2);
/** Between these heights, in km, you put on a spacesuit: from 19 km on, water boils at the warmth of a body. */
const SUIT = [17.5, 19];
/** The meadow, as on the page about jumping, and how far one can tell it from the land around, in meters. */
const MEADOW = { seed: 1, rough: [0.25, 0], largest: 0.3, color: [0.05, 0.1, 0.018], other: [0.1, 0.14, 0.035], dusty: 0.2, grass: 1, melt: 150 };

/** The same where there is nothing but snow. */
const SNOW = { seed: 9, rough: [0.3, 0.05], largest: 0.22, color: [0.42, 0.455, 0.51], other: [0.5, 0.53, 0.575], dusty: 0.15, melt: 150 };
/** Is that in Antarctica? Nobody grows anything there. */
const snowy = ({ lat }) => lat < -62;

/** The light of the Moon where the eye is, brightened as a camera does it at night: { way, light }, or null if it isn't up. */
function moonlight(f, up) {
  const at = moon(f.ms),
    way = unit(sub(at, f.eye)),
    climbs = dot(way, up);
  if (climbs < 0) return null;
  const phase = Math.acos(clamp(dot(way, unit(at)), -1, 1)) * DEG, // 0 when it is full
    much = 0.45 * 10 ** (-0.4 * (0.026 * phase + 4e-9 * phase ** 4)) * smooth(0, 0.2, climbs);
  return { way, light: [0.82, 0.93, 1.12].map(v => v * much) };
}
/** How far the camera looks down on you at a height, in degrees, if it sees 42 of them. So the edge of the world is always a little below you, and once the Earth is a ball, all of that. */
export function downAt(high) {
  const wide = 90 - dipAt(high),
    below = wide + 5 + 6 * smooth(9, 3, wide) - 5.5 * smooth(9, 22, wide) * smooth(60, 35, wide);
  return Math.max(1, 90 - below);
}
/** Light with less of its color, as a camera shows it that has been set for this light. */
const pale = (c, much) => c.map(v => lerp(v, (c[0] + c[1] + c[2]) / 3, much));

export function looseLayer(studio) {
  const { gl, draw } = studio;
  let ground = null,
    man = null,
    sky = null,
    many = 0, // looks so far, because a camera that flies away still asks where the last one was
    near = 1, // how far from you the camera is, in km
    rest = {};
  const layer = {
    /**
     * What there is to see, or null: { at, face, gone }. `at` is where you are, see placeAt() in ../loose.js, and `face` the way that the camera looks at first, in degrees from north. `gone` says for how
     * long you have been loose, in seconds of the film. `cloud` are the clouds, see gl/clouds.js, `ladder` says where the scale of heights stands, see drawLadder(), and `things` what is on it.
     */
    show: null,
    you: 'loose:you:0',
    /** How much there is to see of it, from 0 to 1. */
    on: 0,
    /** How much of the stars the blue sky hides. */
    glare: 0,
    get busy() {
      return layer.on > 0 && (layer.on < 1 || !layer.show || layer.calm === false);
    },
    /** East, north and up where you are, in the axes of the sky. */
    stand(ms) {
      const turn = bodyTurn('earth', ms),
        c = compass(layer.show.at.lat, layer.show.at.lon);
      return { east: apply(turn, c.east), north: apply(turn, c.north), up: apply(turn, c.up) };
    },
    where(key, ms) {
      if (rest[key]) return add(earth(ms), rest[key].at);
      if (!layer.show || key !== layer.you) return null;
      const { high } = layer.show.at;
      return add(earth(ms), mul(layer.stand(ms).up, EARTH_R + high + MIDDLE / 1e3 + raised(high)));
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
    /** The lowest angle, in degrees, from which the camera can look at you from so many km away without going into the meadow. */
    lowest(dist) {
      const free = layer.show.at.high + (MIDDLE - 0.3) / 1e3;
      return free >= dist ? -88 : -Math.asin(free / dist) * DEG;
    },
    /** Whoever goes away flies on from where this was. */
    leave(ms) {
      if (!layer.show) return;
      rest = { [layer.you]: { at: sub(layer.where(layer.you, ms), earth(ms)), axes: layer.axes(layer.you, ms) } };
      Object.assign(layer, { you: `loose:you:${++many}`, show: null });
    },
    prepare(f, view) {
      const here = !!layer.show && view.mode === 'world' && view.focus === layer.you,
        step = Math.min(1, (f.seconds - (layer.seconds ?? f.seconds)) / 0.6);
      if (here) near = view.dist;
      layer.on = f.calm ? +here : clamp(layer.on + step * (here ? 1 : -1));
      layer.seconds = f.seconds;
      layer.calm = f.calm;
      f.loose = layer.on * f.space;
      layer.glare = here ? 1.25 * smooth(-0.12, 0.05, dot(layer.stand(f.ms).up, unit(mul(earth(f.ms), -1)))) * smooth(75, 18, layer.show.at.high) : 0; // from 1.25 on, there are none
    },
    draw(f) {
      const { show } = layer;
      if (!show || f.loose < 0.01) return;
      ground ??= floors(gl);
      man ??= figures(gl);
      const { high, aside } = show.at,
        { east, north, up } = layer.stand(f.ms),
        // The picture as somebody sees it who stands upright: across, up, and back to us.
        across = unit(sub(f.right, mul(up, dot(f.right, up)))),
        back = cross(across, up),
        to = v => [dot(v, across), dot(v, up), dot(v, back)],
        off = to(sub(f.eye, layer.where(layer.you, f.ms))).map(x => x * 1e3),
        meters = high * 1e3,
        eye = [off[0], off[1] + MIDDLE + meters, off[2]],
        sun = unit(mul(f.eye, -1)),
        way = to(sun),
        { cloud } = show,
        // How the ground lies under that picture, and how far the wind has carried you over it.
        lies = [east, north].map(v => [dot(across, v), dot(back, v)]),
        gone = aside.map(x => x * 1e3),
        climbs = dot(sun, up),
        // What is left of the sunlight under the clouds, once they stand between you and the Sun.
        shade = cloud && climbs > 0.02 ? shadeAt(cloud, gone, [dot(sun, east), dot(sun, north)].map(x => x / Math.max(0.1, climbs)), meters) : 0,
        sunny = sunlightAt(high, climbs).map(v => v * (1 - 0.8 * shade)),
        moony = Math.max(...sunny) < 0.03 ? moonlight(f, up) : null,
        light = moony ? moony.light.map((v, i) => v * (1 - Math.max(...sunny) / 0.03) + sunny[i]) : sunny,
        lamp = moony ? to(moony.way) : way,
        day = smooth(-0.12, 0.3, climbs),
        thick = Math.exp(-high / 8),
        fill = [0.26, 0.34, 0.48].map((v, i) => v * day * lerp(0.28, 1, thick) + [0.05, 0.055, 0.07][i] * lerp(1.7, 1, thick)), // so that one can see you on the night side, too
        start = [0, 1].map(i => -(lies[0][i] * gone[0] + lies[1][i] * gone[1])),
        from = [eye[0] - start[0], eye[1], eye[2] - start[1]],
        pitch = -Math.asin(clamp(dot(f.fwd, up), -1, 1)),
        shift = f.view.uShift,
        fine = 2 / (f.zoom * f.px.h),
        bones = bonesOf(show, f, { east, north, up }),
        seen = {
          eye: from,
          pitch,
          low: (-1 - shift[1]) / f.zoom,
          wide: ((1 + Math.abs(shift[0])) * f.aspect) / f.zoom,
          fine,
          r: EARTH_R * 1e3,
          sun: way,
          lies,
        },
        own = { ...f, view: { ...f.view, uView: [f.right, f.up, mul(f.fwd, -1)].map(to) } },
        far = from[1],
        snow = snowy(show.at);
      if (cloud) sky ??= clouds(gl);
      if (far < 3e4 && !snow)
        ground.fields(own, {
          ...seen,
          far: 6e3 + 4 * far,
          shade: cloud && climbs > 0.02 && { high: (cloud.low + cloud.top) / 2, map: sky.over(cloud) },
          fade: f.loose * day * smooth(2.6e4, 6e3, far) * (0.35 + 0.65 * smooth(2, 60, far)),
        });
      if (far < 2.5e3) {
        const body = meters < 60 && { bones: placed(bones, to, start), at: [-start[0], meters + 0.85, -start[1]], wide: 1.3 };
        ground.draw(own, { ...seen, sun: lamp, look: { ...(snow ? SNOW : MEADOW), light, fill }, body, fade: f.loose * smooth(2.5e3, 700, far) });
      }
      if (cloud && far < 6e4)
        sky.draw(own, {
          ...cloud,
          high: far,
          over: gone.map((x, i) => x + lies[i][0] * off[0] + lies[i][1] * off[2]),
          lies,
          sun: lamp,
          light: pale(moony ? light : sunlightAt(cloud.top / 1e3, climbs), 0.6).map(v => v * 1.15),
          sky: [0.3, 0.42, 0.62].map(v => v * day + 0.01),
          below: [0.16, 0.17, 0.18].map(v => v * day + 0.006),
          haze: [0.46, 0.62, 0.86].map(v => v * day),
          far: 2.6e4 + 2.5 * far,
          fine,
          fade: f.loose * smooth(6e4, 2.6e4, far),
        });
      const inPicture = v => [dot(v, f.right), dot(v, f.up), -dot(v, f.fwd)];
      man.draw(
        { ...f, view: { ...f.view, uView: SAME } },
        {
          bones: placed(bones, inPicture),
          high: meters,
          eye: inPicture(mul(sub(f.eye, layer.where(layer.you, f.ms)), 1e3)),
          sun: inPicture(moony?.way ?? sun),
          light,
          fill,
          ground: (snow ? SNOW : MEADOW).color.map((v, i) => v * light[i] * 0.8 * (moony ? 1 : day)),
          fine,
          up: inPicture(up),
          visor: [...inPicture(bones.front), smooth(...SUIT, high)],
          fade: f.loose,
        },
      );
      if (show.ladder && high > 5e-4)
        drawLadder(f, draw, {
          at: high,
          things: show.things,
          ladder: show.ladder,
          fade: f.loose * smooth(8e-4, 2.4e-3, high),
          colorAt: h => (h < high ? [1, 0.78, 0.36, 1] : [1, 1, 1, 0.75]),
          act: h => show.goTo?.(h),
          low: 5e-4,
          say: highIn,
        });
    },
  };
  const SAME = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; // prettier-ignore
  /** With a spacesuit on: everything is thicker, the head is in a helmet, and there is a pack on the back. */
  function suited(flat, much) {
    if (!much) return flat;
    const out = flat.slice();
    for (let i = 0; i < out.length; i += 4) {
      const bone = i >> 3;
      if (bone < 19) out[i + 3] += much * (bone === 0 ? 0.062 : bone === 1 ? 0.05 : 0.026);
      if (bone === 5) {
        out[i + 2] -= much * 0.17;
        out[i + 3] += much * 0.02;
      }
    }
    return out;
  }
  /** Your bones, as [way from the middle of you, how thick], in the axes of the sky and in meters. You face the camera, a little to its side, and once you float you turn around slowly. */
  function bonesOf({ at, face, gone }, f, { east, north, up }) {
    const free = smooth(0, 5, gone),
      s = f.calm ? 0 : f.seconds,
      [a, b] = [face + 180 - 40, face].map(x => x * RAD),
      heading = x => add(mul(north, Math.cos(x)), mul(east, Math.sin(x))),
      // Nothing says any more which way is up, so further out you float the way that the camera does.
      across = cross(heading(b), up),
      lean = v => spin(v, across, -downAt(at.high) * RAD * 0.85),
      [front, top] = [heading(a), up].map(lean),
      side = cross(top, front),
      much = free * smooth(0.3, 9, at.high * 1e3),
      axes = [side, top, front].map(v => {
        let w = spin(v, side, much * (0.3 * Math.sin(s * 0.31) + 0.18));
        w = spin(w, front, much * 0.35 * Math.sin(s * 0.23 + 1));
        return spin(w, top, much * 0.5 * Math.sin(s * 0.17));
      }),
      flat = suited(poseOf({ air: free, loose: free, sway: s * 0.9 }), smooth(...SUIT, at.high)),
      out = [];
    for (let i = 0; i < flat.length; i += 4) {
      const [x, y, z, r] = flat.slice(i, i + 4);
      out.push([add(add(mul(axes[0], x), mul(axes[1], y - MIDDLE)), mul(axes[2], z)), r]);
    }
    return Object.assign(out, { front: axes[2] });
  }
  /** The same in other axes, for a painter: four numbers each. `start` moves the origin from the middle of you to a spot on the ground. */
  function placed(bones, to, start = null) {
    const out = new Float32Array(bones.length * 4),
      lift = start ? [-start[0], layer.show.at.high * 1e3 + MIDDLE, -start[1]] : [0, 0, 0];
    bones.forEach(([p, r], i) => out.set([...add(to(p), lift), r], i * 4));
    return out;
  }
  return layer;
}
