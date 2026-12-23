// The Sun's weather: the solar wind as it really blew past Earth, and eruptions on their way out.
import { AU, SUN_R, DAY, earth } from './astro.js';
import { unit, sub, mul, dot, cross, add, len, angle, RAD, TAU, clamp } from './math.js';

const SUN_NORTH = (() => {
  const ra = 286.13 * RAD,
    dec = 63.87 * RAD;
  return [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
})();
export const R0 = 21.5 * SUN_R; // NASA times eruptions from 21.5 solar radii
const TURN = TAU / (25.38 * 86400); // the Sun's spin against the stars, radians per second

/** Axes for solar latitude and longitude, where longitude 0 faces Earth. */
export function sunAxes(ms) {
  const e = unit(earth(ms)),
    z = SUN_NORTH,
    x = unit(sub(e, mul(z, dot(e, z))));
  return { x, y: cross(z, x), z };
}
export function sunDirection(lat, lon, ms) {
  const a = sunAxes(ms),
    c = Math.cos(lat * RAD);
  return add(
    add(mul(a.x, c * Math.cos(lon * RAD)), mul(a.y, c * Math.sin(lon * RAD))),
    mul(a.z, Math.sin(lat * RAD)),
  );
}

/** How far out the nose is after s seconds. The wind drags fast eruptions down and slow ones along (the drag-based model of Vršnak et al., 2013). */
export function noseAt(s, v0, wind, drag) {
  const d = v0 - wind,
    k = drag * Math.abs(d);
  return R0 + wind * s + (k * s < 1e-9 ? d * s : (Math.sign(d) * Math.log(1 + k * s)) / drag);
}
export function speedAt(s, v0, wind, drag) {
  const d = v0 - wind;
  return wind + d / (1 + drag * Math.abs(d) * s);
}

/** An eruption is a cone with a rounded front. How far the front has reached at an angle off its axis, compared with the nose. */
export function frontShape(off, half) {
  const t = Math.tan(Math.min(half, 80) * RAD),
    s = Math.sin(Math.min(off, half) * RAD);
  return (Math.cos(Math.min(off, half) * RAD) + Math.sqrt(Math.max(0, t * t - s * s))) / (1 + t);
}

const DRAG = 0.2e-7; // per km, the published typical value
export function makeStorm(s, wind = 400) {
  const dir = sunDirection(s.lat, s.lon, s.t0);
  let drag = DRAG,
    w = wind;
  const when = s.shock ?? s.earth ?? null, // when it reached Earth, or is expected to
    target = when ? earth(when) : null;
  const off = target ? angle(dir, target) / RAD : angle(dir, earth(s.t0 + 3 * DAY)) / RAD,
    shape = frontShape(off, s.half);
  if (when) {
    // Tune the drag so our front reaches Earth when it really did, or when NASA's full simulation says it will. If drag alone cannot do it, shift the wind as well.
    const secs = (when - s.t0) / 1000,
      goal = len(target) / shape,
      mean = (goal - R0) / secs;
    if (Math.sign(s.v - w) !== Math.sign(mean - w) || Math.abs(mean - w) > Math.abs(s.v - w))
      w = clamp(mean + (mean - s.v) * 0.5, 200, 900);
    let lo = 1e-10,
      hi = 1e-5;
    for (let i = 0; i < 60; i++) {
      drag = Math.sqrt(lo * hi);
      const r = noseAt(secs, s.v, w, drag);
      if (r > goal === s.v > w) lo = drag;
      else hi = drag;
    }
  }
  // When several eruptions merge, no single drag fits. Ease the leftover difference in along the way.
  const miss = when ? len(target) / shape / noseAt((when - s.t0) / 1000, s.v, w, drag) - 1 : 0;
  const nose = ms =>
    ms <= s.t0
      ? R0 * clamp(1 - (((s.t0 - ms) / 1000) * s.v) / R0)
      : noseAt((ms - s.t0) / 1000, s.v, w, drag) * (1 + miss * clamp((ms - s.t0) / (when - s.t0 || 1)));
  return {
    dir,
    off,
    drag,
    wind: w,
    nose,
    speed: ms => speedAt(Math.max(0, ms - s.t0) / 1000, s.v, w, drag),
    reach: (ms, a = off) => nose(ms) * frontShape(a, s.half),
    done: s.t0 + 7 * DAY,
  };
}

/**
 * Wrap the measured wind back around the Sun. Each gust that passed Earth left some spot on the Sun days earlier, and that spot
 * keeps blowing as the Sun turns. Returns the speed for each degree of the Sun, filled from the last 27 days.
 */
export function windMap(series, now) {
  const speed = new Float32Array(360),
    density = new Float32Array(360),
    count = new Uint16Array(360);
  for (const [t, v, d] of series) {
    if (!v || t > now || t < now - 27.3 * DAY) continue;
    const left = t - (AU / v) * 1000,
      a = sunLongitude(unit(earth(t))),
      i = ((Math.round((a - (TURN * left) / 1000) / RAD) % 360) + 360) % 360;
    // Fast wind catches up with slow, so several readings can share a source. Their average fits the measurements best.
    count[i]++;
    speed[i] += (v - speed[i]) / count[i];
    density[i] += ((d || 5) - density[i]) / count[i];
  }
  // Fill the gaps from the nearest measured neighbors, then soften the joins.
  const have = [...speed.keys()].filter(i => speed[i]);
  if (!have.length) return { speed: speed.fill(400), density: density.fill(5), covered: 0 };
  const fill = a =>
    a.map((x, i) => {
      if (speed[i]) return x;
      let best = have[0],
        bd = 999;
      for (const j of have) {
        const d = Math.min(Math.abs(i - j), 360 - Math.abs(i - j));
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
      return a[best];
    });
  const soften = a =>
    a.map((_, i) => {
      let s = 0,
        w = 0;
      for (let k = -4; k <= 4; k++) {
        const q = Math.exp((-k * k) / 8);
        s += a[(i + k + 360) % 360] * q;
        w += q;
      }
      return s / w;
    });
  return { speed: soften(fill(speed)), density: soften(fill(density)), covered: have.length };
}
const PX = unit(cross([0, 0, 1], SUN_NORTH)),
  PY = cross(SUN_NORTH, PX);
/** Longitude around the Sun's axis against the stars, in radians. */
export const sunLongitude = u => Math.atan2(dot(u, PY), dot(u, PX));
export const windAxes = { x: PX, y: PY, z: SUN_NORTH, turn: TURN };
