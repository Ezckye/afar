// Black holes from close by. How one bends light depends on nothing but how many of its own radii we are away, so they all look alike, and only the
// scale differs. That is why every one of them is the same size here, and stands not much more than a light-year from the Sun, in its true direction.
import { LAST_ORBIT, edgeOf, followLight, starsThrough, seenAt, hovering, falling } from '../holes.js';
import { hole as painter } from '../gl/hole.js';
import { LY } from '../stars.js';
import { UPS, anglesOf } from '../camera.js';
import { DEG, RAD, TAU, add, angle, clamp, cross, dot, fromSky, len, lerp, mul, smooth, sub, unit } from '../math.js';
import { lineBatch, stepsAt } from './frame.js';
import { WAVES, glowOf } from './light.js';

/** The radius of the horizon and the way from the Sun, in km of this picture. */
export const SIZE = 1e4;
const AWAY = 1.6 * LY,
  /** How long gas takes for a round at the last orbit, in seconds of this picture. */
  ROUND = 9,
  /** How soon red, green and blue are full in the colors that radio pictures are shown in. */
  RADIO = [4, 1.1, 0.25],
  /** How far the eye closes as somebody comes close to such a cloud and then falls through it, so that it doesn't get all white. */
  squint = r => lerp(0.05, 1, smooth(0.8, 12, r)) * lerp(0.25, 1, smooth(0.03, 0.6, r)),
  NONE = [0, 0, 1, 1];

/** The axes of a hole, for the camera and the gas: z is what the gas goes around, and x is on our side. `lean` is how far z is from pointing at us, and `pa` which way it leans in our sky, from north by way of east. */
export function axesOf({ ra, dec, lean = 70, pa = 0 }) {
  const dir = fromSky(ra, dec),
    toUs = mul(dir, -1),
    east = unit(cross([0, 0, 1], dir)),
    north = cross(dir, east),
    side = add(mul(north, Math.cos(pa * RAD)), mul(east, Math.sin(pa * RAD))),
    z = add(mul(toUs, Math.cos(lean * RAD)), mul(side, Math.sin(lean * RAD))),
    x = unit(sub(toUs, mul(z, dot(toUs, z))));
  return { x, y: cross(z, x), z };
}

/** From where we look at it as the Earth does, with north at the top. */
export const homeOf = ({ ra, dec }) => anglesOf(UPS.earth, mul(fromSky(ra, dec), -1));

export function holeLayer(studio, sky) {
  let paint = null, // the shaders, made when they are first needed
    light = null, // where light goes for whoever is looking now
    stars = null,
    who = null,
    warm = null, // what the colors of the gas were worked out for
    was = 0,
    settled = true,
    shown = { gas: 1, line: 0 };
  const axes = new Map(),
    axesHere = h => axes.get(h.key) ?? axes.set(h.key, axesOf(h)).get(h.key),
    placeOf = h => mul(fromSky(h.ra, h.dec), AWAY),
    keyOf = name => name.slice(5).split('/')[0];

  const layer = {
    /** All of them, by their keys. See about/holes.js. */
    all: new Map(),
    /** The one that we are at, or were last. */
    here: null,
    /** Show the gas around it, and the line where the last orbit is. */
    gas: true,
    line: false,
    /** Somebody who falls in: how far from the middle they are and where they let go, in radii, and in which direction from it. Null if nobody does. */
    faller: null,
    /** How dark it has become, from 0 to 1, where nobody knows what comes next. */
    dark: 0,

    /** Let somebody go from so many radii away. The angles count as they do for the camera. */
    release(hole, lon, lat, from) {
      layer.here = hole;
      const { x, y, z } = axesHere(hole),
        flat = add(mul(x, Math.cos(lon * RAD)), mul(y, Math.sin(lon * RAD)));
      layer.faller = { r: from, from, out: add(mul(flat, Math.cos(lat * RAD)), mul(z, Math.sin(lat * RAD))) };
    },
    /** Where the camera looks: at a hole, or, for somebody who falls into it, at a point right in front of their eyes. */
    where(name) {
      const h = layer.all.get(keyOf(name));
      if (!h) return null;
      return name.endsWith('/in') && layer.faller ? add(placeOf(h), mul(layer.faller.out, layer.faller.r * SIZE)) : placeOf(h);
    },
    axes(name) {
      const h = name.startsWith('hole:') && layer.all.get(keyOf(name));
      return h ? axesHere(h) : null;
    },
    /**
     * Close to a hole there is nothing but dark ahead. So the camera looks up from its middle there, by so many radians, first to the edge of the dark and
     * at last to what is left of the sky, a circle overhead. And it sees more at once: so many degrees.
     */
    nearOf(name, dist) {
      const r = Math.max(dist / SIZE, 1.02);
      if (!name.startsWith('hole:') || name.endsWith('/in') || r > 9) return null;
      const near = smooth(9, 3, r),
        edge = edgeOf(hovering(r)),
        { drawingBufferWidth: w, drawingBufferHeight: h } = studio.gl;
      return { up: lerp(near * edge, Math.PI, 0.85 * smooth(1.6, 1.06, r)), fov: near * Math.min(118, 2 * DEG * Math.atan(0.9 * Math.max(1, h / w))) };
    },
    /** How near and how far the camera may go, in km. */
    reach: () => [1.06 * SIZE, 600 * SIZE],
    get busy() {
      return !settled || (!!layer.here && was - (layer.seen ?? -1) < 1);
    },

    prepare(f, view) {
      const dt = clamp(f.seconds - was, 0, 0.1),
        toward = (from, to) => (f.calm || Math.abs(to - from) < 0.002 ? to : ((settled = false), from + (to - from) * (1 - Math.exp(-dt * 3.2))));
      was = f.seconds;
      settled = true;
      f.hole = 0;
      if (view.mode === 'world' && view.focus.startsWith('hole:')) layer.here = layer.all.get(keyOf(view.focus)) ?? layer.here;
      const h = layer.here;
      if (!h) return;
      const { faller } = layer,
        off = mul(sub(faller ? add(placeOf(h), mul(faller.out, faller.r * SIZE)) : f.eye, placeOf(h)), 1 / SIZE),
        r = len(off);
      f.hole = smooth(6000, 1800, r);
      shown = { gas: toward(shown.gas, layer.gas && h.gas ? 1 : 0), line: toward(shown.line, layer.line ? 1 : 0) };
      if (!f.hole) return;
      layer.seen = f.seconds;
      paint ??= painter(studio.gl);
      const now = faller ? falling(r, faller.from) : hovering(Math.max(r, 1.02));
      if (!who || Math.abs(now.r / who.r - 1) > 1e-5 || Math.abs(now.speed - who.speed) > 1e-5) {
        light = followLight(now, light?.path, light?.ends, light?.begins);
        stars = starsThrough(light, stars ?? undefined);
        paint.setLight(light, stars);
        who = now;
      }
      f.hollow = { r, down: mul(off, -1 / r), axes: axesHere(h) };
    },

    draw(f) {
      const h = layer.here,
        { r, down, axes: own } = f.hollow,
        u = { uDown: down, uWho: [who.r, who.energy, who.speed], uEdge: light.edge, uFade: f.hole, uPixel: 2 / f.zoom / f.px.h },
        near = smooth(3000, 60, r),
        lit = 1 - layer.dark,
        dim = lerp(0.24, h.gas?.radio ? lerp(0.5, 0.2, smooth(0.05, 1.2, r)) : 0.62, near) * f.exposure ** 1.6 * lit;
      const mate = mateOf(h, own);
      mate.uMateHue = mul(mate.uMateHue, f.exposure * lit);
      paint.drawSky(f.view, { ...u, ...studio.backdrop.maps(), uDim: dim, uCalm: 1, ...mate });
      for (const twin of [1, 2])
        sky.drawStars(f, { uHole: [...down, twin], uBent: paint.stars, uFall: [who.energy, who.speed], uMate: mate.uMate, uFade: 0.85 * f.hole * (h.gas?.radio ? 0.6 : 1) * lit, uZoom: near * 0.6 - (1 - f.exposure) * 5 });
      if (shown.gas > 0 && h.gas) drawGas(f, h, { ...u, uFade: f.hole * shown.gas * f.exposure * lit }, own);
      if (shown.line > 0) drawLine(f, own);
      nameParts(f, h, own);
    },

    /** Where something shows up that is so many radii from the middle in the direction `out`: which way to look. `twin` is for its image from around the far side. */
    toward(f, out, dist, twin = false) {
      const { down } = f.hollow,
        up = mul(down, -1),
        turn = angle(up, out),
        off = sub(out, mul(up, dot(out, up))),
        side = len(off) > 1e-4 ? unit(off) : f.up, // what is right behind it shows up all around
        a = seenAt(light, twin ? TAU - turn : turn, dist);
      return add(mul(down, Math.cos(a)), mul(side, Math.sin(a) * (twin ? -1 : 1)));
    },
  };

  /** The star next to it: which way, how wide it looks, and its light. */
  function mateOf({ mate }, own) {
    if (!mate) return { uMate: NONE, uMateHue: [0, 0, 0] };
    const { at, wide, kelvin } = mate,
      dir = add(mul(own.x, Math.cos(at * RAD)), mul(own.y, Math.sin(at * RAD)));
    return { uMate: [...dir, Math.cos(wide * RAD)], uMateHue: mul(glowOf(kelvin), wide > 3 ? 0.36 : 1.5) }; // next to the gas, even a blue giant is dim
  }

  function drawGas(f, { gas }, u, own) {
    const box = boxOf(f, gas.to);
    if (!box) return;
    if (!gas.radio && warm !== gas.kelvin) paint.setGlow(glowTable((warm = gas.kelvin)));
    const all = { ...u, uBox: box, uAxis: own.z, uEast: own.x, uGas: [gas.radio ? (gas.thick ?? 0.3) : LAST_ORBIT, gas.to, 1, 3], uRounds: 40 + (f.calm ? 0 : f.seconds / ROUND), uLight: gas.radio ? (gas.light ?? 55) * squint(f.hollow.r) * lerp(1, 3.2, dot(own.z, f.hollow.down) ** 2) : (gas.light ?? 1), uHue: RADIO }; // from above, no side of it is much brighter than the other
    if (gas.radio) paint.drawCloud(f.view, { ...all, uParts: stepsAt(f, 18, 28, 40, 72) });
    else paint.drawDisk(f.view, all);
  }
  /** The part of the screen that everything within so many radii can be seen in: its middle and half its size. Null if it is not in the picture. */
  function boxOf(f, dist) {
    const { r, down } = f.hollow,
      wide = (dist + 3) / r;
    if (wide > 0.7) return [0, 0, 1, 1];
    const a = Math.asin(wide) * 1.06,
      e = unit(cross(down, Math.abs(down[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
      n = cross(e, down),
      [sx, sy] = f.view.uLens;
    let [x0, y0, x1, y1] = [1, 1, -1, -1];
    for (let t = 0; t < TAU; t += TAU / 24) {
      const d = add(mul(down, Math.cos(a)), mul(add(mul(e, Math.cos(t)), mul(n, Math.sin(t))), Math.sin(a) * 1.02)),
        z = dot(d, f.fwd);
      if (z < 0.1) return dot(down, f.fwd) > -0.5 ? [0, 0, 1, 1] : null;
      const x = (dot(d, f.right) / z) * sx + f.view.uShift[0],
        y = (dot(d, f.up) / z) * sy + f.view.uShift[1];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    [x0, y0, x1, y1] = [x0, y0, x1, y1].map(v => clamp(v, -1, 1));
    return x1 > x0 && y1 > y0 ? [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2] : null;
  }
  /** The light of the gas from cold to four times as hot as its hottest place, as bright as that is by itself. White is what glows at 6,600 kelvin. */
  function glowTable(kelvin) {
    const planck = (nm, k) => 1 / (Math.exp(1.4388e7 / nm / k) - 1),
      white = WAVES.map(nm => planck(549, 6600) / planck(nm, 6600)),
      whole = planck(549, kelvin),
      data = new Float32Array(1024);
    for (let i = 0; i < 256; i++) data.set([...WAVES.map((nm, j) => (planck(nm, (kelvin * (i + 0.5)) / 64) / whole) * white[j]), 1], i * 4);
    return data;
  }

  /** The last orbit that things can stay on, as light brings it to us. */
  function drawLine(f, own) {
    const lines = lineBatch(f.px.ratio),
      points = Array.from({ length: 181 }, (_, i) => {
        const t = (i / 180) * TAU;
        return layer.toward(f, add(mul(own.x, Math.cos(t)), mul(own.y, Math.sin(t))), LAST_ORBIT);
      });
    lines.path(points, [1, 1, 1, 0.75 * shown.line * f.hole], { width: 1.3, kind: 2 });
    studio.draw.drawLines(f, lines.list);
  }

  /** What there is to see, with a word on it. */
  function nameParts(f, h, own) {
    const { r, down } = f.hollow;
    if (r > 90 || (r < 4 && r > 1.3) || layer.faller) return;
    const fade = f.hole * smooth(90, 60, r) * (r < 1.3 ? smooth(1.3, 1.2, r) : smooth(4, 6, r)) * f.exposure,
      out = mul(down, -1),
      up = Math.sign(dot(out, own.z)) || 1, // the side of the disk that we are on
      flat = unit(sub(out, mul(own.z, dot(out, own.z)))),
      left = cross(own.z, flat),
      put = (id, dir, text, more = {}) => {
        const at = dot(dir, f.fwd) > 0 && f.screen(dir);
        if (at) f.label({ id: `hole-${id}`, ...at, text, kind: 'part', rank: 20, fade, act: { holepart: id }, ...more });
      },
      above = unit(sub(mul(own.z, up), mul(out, dot(out, mul(own.z, up)))));
    if (r < 1.3) return put('window', out, 'The whole sky', { rank: 30 });
    put('shadow', add(down, mul(f.right, -0.45 * light.edge)), 'The shadow', { rank: 30 });
    put('ring', add(mul(down, Math.cos(light.edge)), mul(unit(sub(left, mul(above, 0.9))), Math.sin(light.edge))), 'The ring of light');
    if (h.mate) put('mate', layer.toward(f, add(mul(own.x, Math.cos(h.mate.at * RAD)), mul(own.y, Math.sin(h.mate.at * RAD))), 1e4), 'The star next to it');
    if (h.gas && shown.gas > 0.5) {
      if (!h.gas.radio) put('far', layer.toward(f, mul(flat, -1), 6), 'The far side, bent into view');
      put('coming', layer.toward(f, mul(left, -1), h.gas.radio ? 3.5 : 7), 'Comes toward us');
      put('leaving', layer.toward(f, left, h.gas.radio ? 3.5 : 7), 'Goes away from us');
    }
  }
  return layer;
}
