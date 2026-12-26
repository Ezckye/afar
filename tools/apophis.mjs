// How Apophis will have turned when it passes the Earth on April 13, 2029, from the angles that astronomers found. Run it, and it prints what site/js/aboard.js begins with.
//
//   node tools/apophis.mjs
//
// Ďurech and others published two solutions in 2026, https://arxiv.org/html/2604.24566v1, Table 2, for two different days in the winter of 2012/13. Taken on to the
// same day they have to agree, and that is how test/aboard.test.js knows that we read their angles the way they meant them.
import { pathToFileURL } from 'node:url';
import { after, later, rowsOf } from '../site/js/tumble.js';
import { RAD, TAU, cross } from '../site/js/math.js';

/** Where the axis of the whole motion points, in degrees along the ecliptic and from it, the three angles, how hard it is to turn, how long both turns take, in hours, and the day. */
export const SOLUTIONS = {
  A: { axis: [246.8, -87.2], angles: [133, 19.9, 21], heavy: [0.607, 0.9724, 1], sways: 27.3743, rolls: 262.168, day: 2456300.555 },
  'A*': { axis: [248.5, -83.2], angles: [154, 27.6, 193], heavy: [0.586, 0.9735, 1], sways: 27.37412, rolls: 262.152, day: 2456284.676 },
};
/** Their days are counted in even time. By our clocks, these moments come 69 seconds earlier. */
export const momentOf = day => (day - 2440587.5) * 864e5 - 69184;
const TILT = 23.4392911 * RAD;

const around = (axis, angle) => [Math.cos(angle / 2), 0, 0, 0].map((v, i) => (i === axis + 1 ? Math.sin(angle / 2) : v));
/** A turn that leads from three axes, as columns, to those of the sky. */
function turnFrom(x, y, z) {
  const [a, b, c] = [x[0], y[1], z[2]],
    w = Math.sqrt(Math.max(0, 1 + a + b + c)) / 2,
    side = (v, sign) => Math.sqrt(Math.max(0, v)) * 0.5 * (sign < 0 ? -1 : 1);
  return [w, side(1 + a - b - c, y[2] - z[1]), side(1 - a + b - c, z[0] - x[2]), side(1 - a - b + c, x[1] - y[0])];
}
/** From the axes in which they measure their angles to those of the sky: z is the axis of the motion, and x lies on the way from it to the south of the ecliptic. */
function frameOf([lon, lat]) {
  const [l, b] = [lon * RAD, lat * RAD],
    z = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)],
    x = [Math.sin(b) * Math.cos(l), Math.sin(b) * Math.sin(l), -Math.cos(b)],
    sky = ([u, v, w]) => [u, v * Math.cos(TILT) - w * Math.sin(TILT), v * Math.sin(TILT) + w * Math.cos(TILT)];
  return turnFrom(sky(x), sky(cross(z, x)), sky(z));
}

/** How it lies and spins on the first day of a solution, for a motion of a given strength and a given second angle. */
function begin({ axis, angles, heavy }, much, tilt) {
  const [sway, , roll] = angles.map(a => a * RAD),
    t = tilt * RAD;
  return {
    own: after(after(around(2, sway), around(0, t)), around(2, roll)),
    spin: [(Math.sin(t) * Math.sin(roll) * much) / heavy[0], (Math.sin(t) * Math.cos(roll) * much) / heavy[1], (Math.cos(t) * much) / heavy[2]],
    frame: frameOf(axis),
  };
}
/** How long both turns take, in hours, measured over five of the long ones. */
function periodsOf(solution, much, tilt, step = 0.05) {
  const { own, spin } = begin(solution, much, tilt),
    marks = [];
  let state = [own, spin],
    [sway, roll] = [0, 0],
    last = null;
  for (let t = step; marks.length < 6; t += step) {
    state = later(solution.heavy, state, step);
    const m = rowsOf(state[0]),
      now = [Math.atan2(m[0][2], -m[1][2]), Math.atan2(m[2][0], m[2][1])];
    if (last) {
      const [a, b] = now.map((v, i) => v - last[i] - TAU * Math.round((v - last[i]) / TAU)),
        [from, to] = [roll, roll + b].map(v => Math.floor(v / TAU));
      if (from !== to) {
        const share = (Math.max(from, to) * TAU - roll) / b;
        marks.push([t - step + share * step, sway + share * a]);
      }
      sway += a;
      roll += b;
    }
    last = now;
  }
  const [a, b] = [marks[0], marks.at(-1)],
    hours = b[0] - a[0];
  return [(TAU * hours) / Math.abs(b[1] - a[1]), hours / 5];
}
/** The strength and the second angle that give exactly the two periods. The published angle is rounded, and over 16 years that would add up. */
export function refine(solution) {
  let [much, tilt] = [0.2041, solution.angles[1]];
  for (let i = 0; i < 8; i++) {
    const wanted = [solution.sways, solution.rolls],
      here = periodsOf(solution, much, tilt),
      off = here.map((v, k) => v - wanted[k]);
    if (Math.hypot(...off) < 2e-6) break;
    const [a, b] = [periodsOf(solution, much + 1e-5, tilt).map((v, k) => (v - here[k]) / 1e-5), periodsOf(solution, much, tilt + 0.01).map((v, k) => (v - here[k]) / 0.01)],
      det = a[0] * b[1] - b[0] * a[1];
    much -= (off[0] * b[1] - off[1] * b[0]) / det;
    tilt -= (a[0] * off[1] - a[1] * off[0]) / det;
  }
  return { much, tilt };
}
/** Its turn and its spin on another day, if nothing pulls at it on the way. */
export function takeOn(solution, day, { much, tilt } = refine(solution), step = 0.05) {
  const { own, spin, frame } = begin(solution, much, tilt),
    hours = (day - solution.day) * 24,
    n = Math.max(1, Math.round(Math.abs(hours) / step));
  let state = [own, spin];
  for (let i = 0; i < n; i++) state = later(solution.heavy, state, hours / n);
  return [after(frame, state[0]), state[1]];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const day = 2462239; // noon on April 12, 2029, in even time, 34 hours before it is closest
  for (const [name, solution] of Object.entries(SOLUTIONS)) {
    const fine = refine(solution),
      [turn, spin] = takeOn(solution, day, fine);
    console.log(name, JSON.stringify({ at: momentOf(day), heavy: solution.heavy, turn: turn.map(v => +v.toFixed(5)), spin: spin.map(v => +v.toFixed(6)) }), `the second angle is ${fine.tilt.toFixed(2)}, published ${solution.angles[1]}`);
  }
}
