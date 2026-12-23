// Where we are looking from. Three kinds of view: around something ("world"), outward at the sky ("sky"),
// and standing on the ground looking up ("ground").
import {
  RAD,
  DEG,
  add,
  mul,
  dot,
  cross,
  unit,
  len,
  mix,
  lerp,
  clamp,
  slerp,
  fromSky,
  apply,
  spin,
  angle,
} from './math.js';
import { ECLIPTIC_UP, earth, earthTurn, ground, compass } from './astro.js';

export const UPS = { earth: [0, 0, 1], sun: ECLIPTIC_UP };

/**
 * Pull distant things closer so the whole solar system fits on one screen. With k = 1 distances are true. With a smaller k they
 * are squeezed, more so the farther out they are. Earth never moves, whatever k is.
 */
export const squash = (p, k, ms) => (k === 1 ? p : mul(p, (Math.max(len(p), 1) / len(earth(ms))) ** (k - 1)));

/** Two axes to measure angles from, given which way is up. */
const frame = up => {
  const x = unit(cross([0, 1, 0.0001], up));
  return { x, y: cross(up, x), z: up };
};
const around = (up, lon, lat) => {
  const f = frame(up),
    c = Math.cos(lat * RAD);
  const flat = add(mul(f.x, c * Math.cos(lon * RAD)), mul(f.y, c * Math.sin(lon * RAD)));
  return add(flat, mul(f.z, Math.sin(lat * RAD)));
};
export const anglesOf = (up, dir) => {
  const f = frame(up);
  return {
    lon: Math.atan2(dot(dir, f.y), dot(dir, f.x)) * DEG,
    lat: Math.asin(clamp(dot(dir, f.z), -1, 1)) * DEG,
  };
};

/** Someone standing at a place: where they are, and which way east, north and up are, against the stars. */
export function standing(place, ms) {
  const turn = earthTurn(ms),
    c = compass(place.lat, place.lon);
  const east = apply(turn, c.east),
    north = apply(turn, c.north),
    up = apply(turn, c.up);
  return {
    site: add(earth(ms), apply(turn, ground(place.lat, place.lon, 0.03))),
    east,
    north,
    up,
    /** Compass bearing and height above the horizon, in degrees, to a direction. */
    toward(az, alt) {
      const c = Math.cos(alt * RAD);
      const flat = add(mul(north, Math.cos(az * RAD) * c), mul(east, Math.sin(az * RAD) * c));
      return add(flat, mul(up, Math.sin(alt * RAD)));
    },
    /** And back again. */
    bearing(dir) {
      const az = (Math.atan2(dot(dir, east), dot(dir, north)) * DEG + 360) % 360;
      return { az, alt: Math.asin(clamp(dot(dir, up), -1, 1)) * DEG };
    },
  };
}

/**
 * `aside` says how far to slide the picture clear of the card, from 0 (not at all) to 1 (to the middle of what is left).
 * `roll` leans the camera, in degrees, so that horizons and orbits cut across the picture.
 */
const BLANK = {
  world: {
    mode: 'world',
    focus: 'earth',
    dist: 30000,
    lon: 0,
    lat: 20,
    up: 'earth',
    fov: 42,
    k: 0.42,
    aside: 0.4,
  },
  sky: { mode: 'sky', ra: 0, dec: 0, fov: 60, aside: 1 },
  ground: { mode: 'ground', az: 180, alt: 24, fov: 62, aside: 1 },
};
const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Blend sizes the way zooming feels: by ratio, not by difference. */
const blend = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));

/** `where(focus, ms, k)` finds a thing to look at. `place()` is where the visitor is. */
export function makeCamera(where, place) {
  let view = BLANK.world,
    from = null, // the pose we are flying from, if we are
    began = 0,
    span = 0,
    glide = [0, 0],
    zoomed = -Infinity; // when it last moved closer or farther by enough to notice

  /** What a view means at a moment, in numbers that can be blended with another view's. */
  function poseOf(v, ms) {
    if (v.mode === 'sky') {
      const fwd = fromSky(v.ra, clamp(v.dec, -89.99, 89.99));
      return {
        base: earth(ms),
        back: mul(fwd, 24000),
        dist: 24000,
        fwd,
        up: UPS.earth,
        fov: v.fov,
        k: 1,
        sky: 1,
        ground: 0,
        aside: v.aside,
        roll: 0,
      };
    }
    if (v.mode === 'ground') {
      const s = standing(place(), ms);
      return {
        base: s.site,
        back: mul(s.up, 2),
        dist: 2,
        fwd: s.toward(v.az, v.alt),
        up: s.up,
        fov: v.fov,
        k: 1,
        sky: 1,
        ground: 1,
        aside: v.aside,
        roll: 0,
      };
    }
    const out = around(UPS[v.up], v.lon, v.lat);
    return {
      base: where(v.focus, ms, v.k),
      back: mul(out, v.dist),
      dist: v.dist,
      fwd: mul(out, -1),
      up: UPS[v.up],
      fov: v.fov,
      k: v.k,
      sky: 0,
      ground: 0,
      aside: v.aside,
      roll: v.roll,
    };
  }
  function finish(p) {
    const flat = unit(cross(p.fwd, p.up)),
      right = p.roll ? spin(flat, p.fwd, p.roll * RAD) : flat;
    return { ...p, eye: add(p.base, p.back), right, up: cross(right, p.fwd) };
  }

  const camera = {
    get view() {
      return view;
    },
    get moving() {
      return !!from || Math.abs(glide[0]) + Math.abs(glide[1]) > 0.01;
    },
    get flying() {
      return !!from;
    },
    /** Is the view changing size? That is a bad moment for new names to turn up. */
    rushing: (now = performance.now()) => !!from || now - zoomed < 160,
    /** Fly somewhere. Anything left out stays as it is. */
    go(next, { seconds = 2.4, now = performance.now(), ms } = {}) {
      const start = camera.pose(ms, now),
        mode = next.mode ?? view.mode;
      view = mode === view.mode ? { ...view, ...next } : { ...BLANK[mode], ...next };
      glide = [0, 0];
      from = seconds > 0 ? start : null;
      began = now;
      span = seconds * 1000;
    },
    pose(ms, now = performance.now()) {
      const b = poseOf(view, ms);
      if (!from) return finish(b);
      const x = clamp((now - began) / span);
      if (x >= 1) {
        from = null;
        return finish(b);
      }
      const a = from,
        t = ease(x),
        dist = blend(a.dist, b.dist, t);
      // Moving between two worlds: pull back first, then slide across, so the old one never jumps.
      const gap = Math.abs(b.dist - a.dist) / Math.max(a.dist, b.dist),
        slide = gap > 0.6 ? clamp((dist - a.dist) / (b.dist - a.dist)) : t;
      let turn = t,
        fov = blend(a.fov, b.fov, t),
        settle = t;
      const apart = angle(a.fwd, b.fwd) * DEG;
      if (b.sky && !b.ground && apart > Math.max(a.fov, b.fov) * 0.4) {
        // Somewhere else in the sky: pull back, turn to it, then dive in. Otherwise we would race over empty sky at full zoom.
        const wide = Math.max(a.fov, b.fov, Math.min(apart * 0.7, 75));
        turn = ease(clamp(x / 0.6));
        settle = ease(clamp(x / 0.55));
        fov = x < 0.3 ? blend(a.fov, wide, ease(x / 0.3)) : blend(wide, b.fov, ease((x - 0.3) / 0.7));
      }
      return finish({
        base: mix(a.base, b.base, slide),
        back: mul(slerp(unit(a.back), unit(b.back), t), dist),
        dist,
        fwd: slerp(a.fwd, b.fwd, turn),
        up: slerp(a.up, b.up, turn),
        fov,
        k: lerp(a.k, b.k, t),
        sky: lerp(a.sky, b.sky, settle),
        ground: lerp(a.ground, b.ground, settle),
        aside: lerp(a.aside, b.aside, t),
        roll: lerp(a.roll, b.roll, t),
      });
    },
    /** Follow a finger or the mouse, in pixels. h is the height of the picture. */
    drag(dx, dy, h) {
      if (from) return;
      const s = view.fov / h;
      if (view.mode === 'sky') {
        const c = Math.max(0.02, Math.cos(view.dec * RAD));
        view = {
          ...view,
          ra: (view.ra + (dx * s) / c + 360) % 360,
          dec: clamp(view.dec + dy * s, -89.9, 89.9),
        };
      } else if (view.mode === 'ground') {
        const c = Math.max(0.15, Math.cos(view.alt * RAD));
        view = { ...view, az: (view.az - (dx * s) / c + 360) % 360, alt: clamp(view.alt + dy * s, -12, 89) };
      } else {
        // A leaning camera still follows the finger.
        const c = Math.cos(view.roll * RAD),
          s = Math.sin(view.roll * RAD);
        view = {
          ...view,
          lon: view.lon - (dx * c - dy * s) * 0.28,
          lat: clamp(view.lat + (dy * c + dx * s) * 0.28, -88, 88),
        };
      }
      glide = [dx, dy];
    },
    still() {
      glide = [0, 0];
    },
    /** Zoom by a factor. `at` is the pixel, from the middle, that should stay put. */
    zoom(factor, limits, at) {
      if (from) return;
      if (Math.abs(Math.log(factor)) > 0.004) zoomed = performance.now();
      if (view.mode === 'world') {
        view = { ...view, dist: clamp(view.dist * factor, limits.dist[0], limits.dist[1]) };
        return;
      }
      const fov = clamp(view.fov * factor, limits.fov[0], limits.fov[1]);
      if (at && view.mode === 'sky') {
        const s = (view.fov - fov) / at.h,
          c = Math.max(0.02, Math.cos(view.dec * RAD));
        view = {
          ...view,
          ra: (view.ra - (at.x * s) / c + 360) % 360,
          dec: clamp(view.dec - at.y * s, -89.9, 89.9),
        };
      }
      view = { ...view, fov };
    },
    /** Let a drag glide to a stop. */
    step(dt, h, held) {
      if (held || from) return;
      const f = Math.exp(-dt * 4.2),
        g = glide;
      if (Math.abs(g[0]) + Math.abs(g[1]) <= 0.05) {
        glide = [0, 0];
        return;
      }
      camera.drag(g[0] * dt * 54, g[1] * dt * 54, h);
      glide = [g[0] * f, g[1] * f];
    },
  };
  return camera;
}
