// Works out where satellites are, away from the page so the picture never stutters.
import { json2satrec, sgp4 } from './vendor/satellite.js';
import { elementsOf } from './orbits.js';
import { MakeTime, GeoVector, Body } from './vendor/astronomy.js';
import { ground, compass, earthTurn, dayTurn, EARTH_R } from './astro.js';
import { DEG, dot, sub, len, apply, transpose, times, unit, clamp } from './math.js';

let sats = [];
const MIN = 60e3;

function load(d) {
  sats = d.name.map((_, i) => {
    const orbit = elementsOf(d, i);
    try {
      return Object.assign(json2satrec(orbit), { at: orbit.at });
    } catch {
      return null; // an orbit the library can't read
    }
  });
}
const state = (s, ms) => {
  const r = s && sgp4(s, (ms - s.at) / MIN);
  return r && r.position && Number.isFinite(r.position.x) ? r : null;
};
const pos = r => [r.position.x, r.position.y, r.position.z];

function snapshot(ms, place) {
  const out = new Float32Array(sats.length * 6);
  let above = 0;
  const m = place && times(transpose(earthTurn(ms)), dayTurn(ms)),
    site = place && ground(place.lat, place.lon),
    up = place && compass(place.lat, place.lon).up;
  for (let i = 0; i < sats.length; i++) {
    const r = state(sats[i], ms);
    if (!r) continue;
    const p = r.position,
      v = r.velocity,
      o = i * 6;
    out[o] = p.x;
    out[o + 1] = p.y;
    out[o + 2] = p.z;
    out[o + 3] = v.x;
    out[o + 4] = v.y;
    out[o + 5] = v.z;
    if (place && dot(sub(apply(m, pos(r)), site), up) > 0) above++;
  }
  return { out, above };
}

/** One orbit as a loop of points, for drawing the path of a chosen satellite. */
function loop(i, ms) {
  const s = sats[i];
  if (!s) return null;
  const period = ((2 * Math.PI) / s.no) * MIN,
    n = 180,
    a = new Float32Array((n + 1) * 3);
  for (let k = 0; k <= n; k++) {
    const r = state(s, ms + (period * k) / n);
    if (!r) return null;
    a.set(pos(r), k * 3);
  }
  return { path: a, period };
}

/** The direction of the Sun, in the axes of the day. */
const sunOfDay = ms => {
  const t = MakeTime(new Date(ms)),
    v = GeoVector(Body.Sun, t, true);
  return unit(apply(transpose(dayTurn(ms)), [v.x, v.y, v.z]));
};
/** Is a satellite in sunlight, or in Earth's shadow? */
export const lit = (p, sun) => {
  const d = dot(p, sun);
  return d > 0 || Math.sqrt(Math.max(0, dot(p, p) - d * d)) > EARTH_R;
};

/** When a satellite can be seen with the naked eye: it is up, it is lit by the Sun, and the ground is dark. */
function passes(i, place, from, days, everything = false) {
  const s = sats[i],
    found = [];
  if (!s) return found;
  const site = ground(place.lat, place.lon),
    { up, east, north } = compass(place.lat, place.lon);
  const at = ms => {
    const r = state(s, ms);
    if (!r) return null;
    const p = pos(r),
      v = sub(apply(times(transpose(earthTurn(ms)), dayTurn(ms)), p), site),
      l = len(v);
    return {
      ms,
      el: Math.asin(clamp(dot(v, up) / l, -1, 1)) * DEG,
      az: (Math.atan2(dot(v, east), dot(v, north)) * DEG + 360) % 360,
      km: l,
      p,
    };
  };
  const day = ms => {
    const v = apply(times(transpose(earthTurn(ms)), dayTurn(ms)), sunOfDay(ms));
    return Math.asin(clamp(dot(v, up), -1, 1)) * DEG;
  };
  const end = from + days * 864e5;
  let ms = from - 12 * MIN;
  while (ms < end && found.length < 12) {
    const a = at(ms);
    if (!a) return found;
    if (a.el < 0) {
      ms += a.el < -40 ? 6 * MIN : a.el < -15 ? 2 * MIN : 20e3;
      continue;
    }
    // It is up. Walk the whole pass in ten-second steps and keep the part that can be seen.
    let t = ms;
    while (t > ms - 12 * MIN && at(t - 10e3)?.el > 0) t -= 10e3;
    const track = [];
    let q;
    while ((q = at(t)) && q.el > 0) {
      const sun = sunOfDay(t);
      track.push({ ...q, lit: lit(q.p, sun), sun: day(t) });
      t += 10e3;
      if (track.length > 900) break;
    }
    const seen = everything ? track : track.filter(x => x.el >= 10 && x.lit && x.sun < -5);
    if (seen.length >= 6 && seen.at(-1).ms > from) {
      const top = seen.reduce((m, x) => (x.el > m.el ? x : m)),
        f = ({ ms, el, az, km }) => ({ ms, el, az, km });
      found.push({
        start: f(seen[0]),
        top: f(top),
        end: f(seen.at(-1)),
        fades: !everything && track.at(-1) !== seen.at(-1) && seen.at(-1).el > 12,
        path: track.map(x => [x.ms, x.az, x.el, x.ms >= seen[0].ms && x.ms <= seen.at(-1).ms]),
      });
    }
    ms = t + 15 * MIN;
  }
  return found;
}

if (typeof self !== 'undefined' && typeof WorkerGlobalScope !== 'undefined')
  self.onmessage = ({ data: m }) => {
    let r = null,
      move = [];
    if (m.do === 'load') {
      load(m.data);
      r = sats.length;
    } else if (m.do === 'at') {
      const s = snapshot(m.ms, m.place);
      r = { ms: m.ms, states: s.out, above: s.above };
      move = [s.out.buffer];
    } else if (m.do === 'loop') r = loop(m.i, m.ms);
    else if (m.do === 'passes') r = passes(m.i, m.place, m.from, m.days, m.everything);
    self.postMessage({ id: m.id, r }, move);
  };
const where = (i, ms) => {
  const r = state(sats[i], ms);
  return r && pos(r);
};
export { load, state, where, passes, snapshot };
