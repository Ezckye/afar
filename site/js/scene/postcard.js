// A photo on its way home from Voyager 1: the ray of radio that it is, from the first dot to the last, which of NASA's antennas hears it, and the photo itself as it leaves and as it comes in. Or how long that ray would be
// if others sent it. The sums are in ../postcard.js, and app/postcard.js says what is shown.
import { lineBatch } from './frame.js';
import { rays } from '../gl/ray.js';
import { DOT, DOTS, SENDERS, WHOLE, dotsAhead, laidAt, rayAt, stateAt, wideAt } from '../postcard.js';
import { C, DAY, EARTH_R, earth, earthTurn, ground, moon } from '../astro.js';
import { SITES } from '../dsn.js';
import { inWords } from '../film.js';
import { RAD, add, apply, clamp, cross, dot, len, lerp, mul, smooth, sub, unit } from '../math.js';

/** Is that something that this page looks at? */
export const isPost = key => /^post:/.test(key);
/** Nearer than that, in km, the craft is more than a dot of light. */
const CRAFT = 3;
/** Radio has no color. This is the one that signals from far away have on all of our maps. */
const GOLD = [1, 0.89, 0.66];
/** So wide is the part of the ray that we show next to the Earth, compared to that. In truth it is wider than the way from here to the Sun. */
const BROAD = 2.5;
/** So many points across the ray, and between them it is straight. */
const ACROSS = 9;
/** So long the light of a dot is spread out where the ray is broad, in seconds: whatever goes by faster must not flicker. */
const BLURS = 0.75;

export function postcardLayer(studio) {
  const { gl, draw } = studio;
  let ray = null,
    photo = { gray: null, map: null }, // the one that is on the graphics card
    many = 0,
    rest = {},
    since = 0,
    last = null, // what time it was in the last picture, and when that was drawn, for how fast the dots go by
    haste = 0,
    path = null; // of the Moon
  const layer = {
    /**
     * What there is to see, or null: { flight, t, pose, gray, print, named }. `t` is how many seconds ago the first dot has left, `pose` where the camera looks, see poseAt() in ../postcard.js, and `gray` the photo.
     * `print` is the photo upright before us, or null: { x, y, size, leaves, fade, hand }, and `named` which of the antennas get their names. With `out` it shows how long the photo is as a ray instead: `out` is how far we
     * have got among SENDERS, and `words` has a name for each of them.
     */
    show: null,
    focus: 'post:0',
    on: 0,
    get busy() {
      return layer.on > 0 && (layer.on < 1 || !layer.show || layer.runs);
    },
    where(key) {
      if (rest[key]) return rest[key].at;
      const { show } = layer;
      if (!show || key !== layer.focus) return null;
      const { from, to, dir, right, far } = rayAt(show.flight, show.t),
        { along, aside, lon } = show.pose;
      if (!along && !aside) return from;
      // Near the Earth, places are counted from there, or they would be off by some meters.
      return add(along > far / 2 ? add(to, mul(dir, along - far)) : add(from, mul(dir, along)), mul(add(mul(right, Math.cos(lon * RAD)), mul(dir, Math.sin(lon * RAD))), aside));
    },
    /** x leads back along the ray, to where the camera is, and z up from the photo. */
    axes(name) {
      if (rest[name]) return rest[name].axes;
      const { show } = layer;
      if (!show || name !== layer.focus) return null;
      const { dir, up } = rayAt(show.flight, show.t),
        x = mul(dir, -1);
      return { x, y: cross(up, x), z: up };
    },
    /** What is right in front of the camera, for whoever draws spacecraft from close up: Voyager 1, or nothing. */
    craft: view => (layer.show && view.mode === 'world' && view.focus === layer.focus && view.dist < CRAFT ? 'by/voyager1' : null),
    /** Whoever goes away flies on from where this was. */
    leave() {
      if (!layer.show) return;
      rest = { [layer.focus]: { at: layer.where(layer.focus), axes: layer.axes(layer.focus) } };
      Object.assign(layer, { focus: `post:${++many}`, show: null });
      last = null;
    },
    /** On the way there one may fly along inside of the ray, so it waits until we are there. */
    prepare(f, view, flying) {
      const here = !!layer.show && view.mode === 'world' && view.focus === layer.focus && (!flying || layer.on === 1),
        step = clamp((f.seconds - since) / 0.6);
      since = f.seconds;
      layer.on = f.calm ? +here : clamp(layer.on + step * (here ? 1 : -1));
      f.post = layer.on * f.space;
      if (layer.on > 0.4 && layer.show?.out !== undefined) f.covers = coversFor(f, layer.show);
    },
    draw(f) {
      const { show } = layer;
      if (!show || f.post < 0.01) return;
      ray ??= rays(gl);
      if (photo.gray !== show.gray) {
        ray.drop(photo.map);
        photo = { gray: show.gray, map: ray.load(show.gray) };
      }
      const now = rayAt(show.flight, show.t);
      if (show.out !== undefined) return drawSheets(f, show, now);
      if (now.front > now.tail) drawRay(f, show, now);
      nameEnds(f, show, now);
      nameSites(f, show);
      drawPrint(f, show);
    },
  };

  function drawRay(f, { flight, t, pose }, now) {
    const { from, to, dir, far, right, front, tail } = now,
      ahead = dotsAhead(flight, t, now),
      base = Math.floor(clamp(ahead(pose.along), 0, DOTS)), // the numbers of the dots are counted from there, or they would be too large for the graphics card
      laid = laidAt(t),
      wide = wideAt(t),
      ends = 0.16 * wide,
      home = 0.42 * wide,
      thread = f.radiusFor(2.6, 1), // so wide a thread has to be for 2.6 pixels, one drawing unit away
      nearEarth = smooth(9e6, 9e5, f.dist) * smooth(far * 0.5, far * 0.8, pose.along),
      beyond = nearEarth * Math.min(3.4 * f.dist, Math.max(0, C * (t - flight.trip))), // what the Earth doesn't stop flies on
      // More points where we are, and where the ray gets narrower
      list = new Set([tail, front + beyond]),
      put = s => s > tail && s < front + beyond && list.add(s);
    for (let i = 0; i <= 26; i++) {
      const s = f.dist * 0.02 * 1.75 ** i;
      put(pose.along + s);
      put(pose.along - s);
    }
    put(pose.along);
    if (laid > 0) for (let i = 1; i <= 12; i++) [ends * (i / 12), far - home * (i / 12)].forEach(put);
    const at = [...list].sort((a, b) => b - a),
      data = new Float32Array(at.length * ACROSS * 10);
    let n = 0;
    for (const s of at) {
      const p = f.rel(s > far / 2 ? add(to, mul(dir, s - far)) : add(from, mul(dir, s))),
        away = Math.max(1e-6, Math.abs(dot(p, f.fwd))),
        half = halfOf(s, t, far) * f.scale,
        // A thread turns its broad side to us, whichever way we look.
        facing = cross(dir, mul(p, -1)),
        square = len(facing) > 1e-9 ? unit(facing) : right,
        side = dot(square, right) < 0 ? mul(square, -1) : square,
        slim = Math.max(thread * away, nearEarth * BROAD * EARTH_R * f.scale),
        reach = Math.max(half, slim),
        across = unit(add(mul(right, laid), mul(side, 1 - laid))),
        flat = laid * smooth(1, 4, half / slim);
      for (let j = 0; j < ACROSS; j++) {
        data.set([...p, ...mul(across, reach), ahead(s) - base, (j / (ACROSS - 1)) * 2 - 1, reach / slim, flat], n);
        n += 10;
      }
    }
    // How many dots go by from one picture to the next. As soon as that is half a dot or more, one could not tell which way they fly. And next to the Earth the ray fills much of the picture, so it only shows each of them,
    // and the gaps between them, as long as no more than a few go by in a second.
    const step = last ? Math.abs(t - last.t) / DOT : 0,
      gone = last ? f.seconds - last.seconds : 0;
    if (gone > 0) haste += (Math.log1p(step / gone) - haste) * (1 - Math.exp(-gone / 0.15));
    last = { t, seconds: f.seconds };
    const pace = Math.expm1(haste);
    ray.draw(f, {
      data,
      rungs: at.length,
      wide: ACROSS,
      base,
      photo: photo.map,
      hides: nearEarth > 0 ? [...f.rel(earth(f.ms)), EARTH_R * f.scale] : null,
      way: dir,
      tint: GOLD,
      fade: f.post * smooth(0.0002, 0.02, f.dist),
      step: lerp(step, Math.max(step, pace * BLURS), nearEarth),
      flat: nearEarth,
      beads: lerp(smooth(0.5, 0.28, step), smooth(3, 1.5, pace), nearEarth),
      bits: nearEarth * smooth(1.4, 0.9, pace),
      glow: lerp(1, 0.62, nearEarth),
    });
  }
  /** How far there is something to see of number `i` of SENDERS: the next one comes up while we go farther out. */
  const comes = (i, out) => smooth(i - 0.72, i - 0.3, out);
  /** Tells whether a photo lies over a place on the picture: what is behind it needs no name. */
  function coversFor(f, { flight, t, out }) {
    const { to, dir, right, up } = rayAt(flight, t),
      home = f.rel(to);
    return ({ x, y }) => {
      const ray = f.ray(x, y),
        away = dot(home, up) / dot(ray, up),
        there = sub(mul(ray, away), home),
        [back, side] = [-dot(there, dir) / f.scale, dot(there, right) / f.scale];
      return away > 0 && SENDERS.some(({ begins, ends, long }, i) => back > begins && back < ends && Math.abs(side) < long / 2 && comes(i, out) > 0.3);
    };
  }
  /** The photo laid out flat as long as each of SENDERS makes it, one behind the other, and what to compare them with. */
  function drawSheets(f, { flight, out, words = {} }, { from, to, dir, right }) {
    drawMoonPath(f, to);
    const lines = lineBatch(f.px.ratio);
    const steps = 8,
      data = new Float32Array((steps + 1) * ACROSS * 10);
    SENDERS.forEach(({ key, begins, long }, i) => {
      const fade = f.post * comes(i, out),
        across = mul(right, 0.5 * long * f.scale),
        at = share => f.rel(sub(to, mul(dir, begins + long * share)));
      if (fade < 0.01) return;
      let n = 0;
      for (let row = 0; row <= steps; row++) {
        const p = at(row / steps);
        for (let j = 0; j < ACROSS; j++) {
          data.set([...p, ...across, (row / steps) * DOTS, (j / (ACROSS - 1)) * 2 - 1, 1, 1], n);
          n += 10;
        }
      }
      ray.draw(f, { data, rungs: steps + 1, wide: ACROSS, photo: photo.map, hides: [...f.rel(earth(f.ms)), EARTH_R * f.scale], way: dir, tint: GOLD, fade });
      // Who sends it stands next to it as soon as there is a larger one in front of us.
      const middle = at(0.5),
        size = 2 * f.pixels(0.5 * long * f.scale, len(middle)),
        shows = fade * smooth(9, 16, size) * smooth(i + 0.3, i + 0.6, out),
        side = shows > 0.05 && f.screen(add(middle, across));
      if (side && words[key]) f.label({ id: `post ${key}`, ...side, text: words[key], kind: 'star lit', rank: 20 - i, fade: shows, ours: true, sides: [''] });
      // The one that this is about gets a measure beside it.
      const told = f.post * smooth(0.42, 0.24, Math.abs(out - i));
      if (told < 0.01) return;
      const beside = (share, far) => add(at(share), mul(across, far)),
        ink = [1, 1, 1, 0.8 * told],
        half = f.screen(beside(0.5, 1.07)),
        foot = f.screen(beside(1, 1.07)),
        // Where the side has no room for its length, that goes to the foot of the measure. It must not lie over the photo.
        free = (f.px.w / f.px.ratio) * (1 - f.cover.right) - (f.cover.side ?? 0),
        tight = half && foot && half.x > free - 160,
        text = tight ? { x: Math.min(foot.x, free - 70), y: foot.y } : half;
      lines.add(beside(0, 1.07), beside(1, 1.07), ink, { width: 1.4 });
      for (const share of [0, 1]) lines.add(beside(share, 1.03), beside(share, 1.11), ink, { width: 1.4 });
      if (text) f.label({ id: `post long ${key}`, ...text, text: `${inWords(long)} km`, kind: 'mark long', rank: 26, fade: told, ours: true, sides: tight ? [' under', ''] : [''] });
    });
    draw.drawLines(f, lines.list);
    const craft = f.rel(from),
      there = f.post * smooth(SENDERS.length - 1.7, SENDERS.length - 1.3, out);
    if (there < 0.05 || !f.screen(craft)) return;
    f.label({ id: 'post craft', ...f.screen(craft), text: 'Voyager 1', kind: 'here', rank: 24, fade: there, ours: true, act: { craft: 'voyager1' }, sides: ['', ' flip'] });
  }
  /** Where the Moon goes in a month, around the Earth of today. */
  function drawMoonPath(f, home) {
    const fade = f.post * smooth(4e4, 2e5, f.dist) * smooth(4e7, 1.2e7, f.dist);
    if (fade < 0.01) return;
    path ??= Array.from({ length: 121 }, (_, i) => {
      const ms = f.ms + (i / 120 - 0.5) * 27.32 * DAY;
      return sub(moon(ms), earth(ms));
    });
    const lines = lineBatch(f.px.ratio);
    lines.path(path.map(p => f.rel(add(home, p))), [0.8, 0.8, 0.8, 0.6 * fade], { width: 1.2 });
    draw.drawLines(f, lines.list);
  }

  /** How far the photo reaches to either side of the ray, `s` km down the way. Laid out, it is as wide as it is long, and comes together where it leaves and where it gets in. */
  function halfOf(s, t, far) {
    const wide = wideAt(t);
    return 0.5 * wide * laidAt(t) * smooth(0, 0.16 * wide, s) * (s < far ? smooth(0, 0.42 * wide, far - s) : 0);
  }
  /** The names at both ends of the ray. The first dot is at the upper left of the photo, the last at the lower right. */
  function nameEnds(f, { t, flight, words = {} }, { from, to, dir, far, right, front, tail }) {
    const fade = f.post,
      seen = (id, p, text, more) => {
        const at = f.rel(p),
          on = !f.hidden(at) && f.screen(at);
        if (on && text && on.x > 9) f.label({ id: `post ${id}`, ...on, text, kind: 'here', rank: 20, fade, ours: true, sides: ['', ' flip', ' over'], ...more });
        return on;
      },
      big = f.dist > 0.6, // too far away to see more of the craft than a dot of light
      craft = big && f.rel(from);
    if (craft && f.screen(craft)) {
      draw.drawMoving(f.view, [...unit(craft), 1, 0.96, 0.86, -0.6], { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: fade * smooth(0.6, 2.5, f.dist), uTwinkle: 0, uBall: f.hide });
      seen('craft', from, 'Voyager 1', { act: { craft: 'voyager1' }, kind: 'craft', fade: fade * smooth(1, 6, f.dist) });
    }
    const out = f.radiusFor(1, 1) * f.dist, // a pixel, in km
      corner = (s, side) => add(s > far / 2 ? add(to, mul(dir, s - far)) : add(from, mul(dir, s)), mul(right, side * halfOf(s, t, far)));
    if (big && t < flight.trip - 0.3) seen('first', corner(front, -1), words.first, { fade: fade * smooth(24, 60, front / out), sides: laidAt(t) > 0.5 ? [' flip', ' over'] : ['', ' flip', ' over'] });
    if (t > WHOLE) seen('last', corner(tail, 1), words.last, { fade: fade * smooth(24, 60, tail / out) * smooth(30, 80, (far - tail) / out), sides: ['', ' under', ' flip'] });
  }
  /** The antennas that can hear it, on the Earth in front of us. */
  function nameSites(f, { named = [], t, flight }) {
    const near = f.post * smooth(3e5, 1.6e5, f.dist); // until then it says that this is the Earth, see worlds.js
    if (near < 0.05 || !named.length) return;
    const home = earth(f.ms),
      turn = earthTurn(f.ms);
    for (const { key, text } of named) {
      const site = SITES[key],
        p = f.rel(add(home, mul(apply(turn, ground(site.lat, site.lon)), 1.002))),
        middle = f.rel(home),
        faces = dot(sub(p, middle), p) < 0,
        on = faces && f.screen(p);
      if (on) f.label({ id: `post ${key}`, ...on, text: text ?? site.name, kind: 'site', rank: 22, fade: near, ours: true, sure: true, act: { site: key } });
    }
  }
  /** Where it is comes in shares of the picture's height. */
  function drawPrint(f, { flight, t, print }) {
    if (!print || print.fade < 0.01) return;
    const { left, here } = stateAt(flight, t),
      high = f.px.h / f.px.ratio;
    ray.print(f, { ...print, x: print.x * high, y: print.y * high, size: print.size * high, photo: photo.map, dots: print.leaves ? left : here, fade: print.fade * f.post, hand: print.hand ?? 1 });
  }
  return layer;
}
