// How somebody stands, crouches, flies or lies on their back: a figure of round bones, 1.70 meters tall. See gl/figure.js and gl/ghost.js, which paint it.
import { add, dot, len, lerp, mix, mul, sub, unit } from './math.js';

const SHIN = 0.4,
  THIGH = 0.42,
  ANKLE = 0.08,
  HIP = 0.95 * 0.1,
  SPINE = 0.5,
  SHOULDER = 0.18,
  UPPER = 0.28,
  LOWER = 0.25;
/** The joint between two bones that go from one spot to another, bent toward `side`. */
function joint(from, to, first, second, side) {
  const way = sub(to, from),
    far = Math.min(len(way), (first + second) * 0.999),
    along = unit(way),
    a = (first ** 2 - second ** 2 + far ** 2) / (2 * far),
    out = unit(sub(side, mul(along, dot(side, along))));
  return add(from, add(mul(along, a), mul(out, Math.sqrt(Math.max(0, first ** 2 - a ** 2)))));
}
/**
 * All the bones, two spots with how thick it is there for each, in meters from the ground right below the figure, looking toward z. `crouch` is how
 * deep it goes down before and after the jump, `air` whether the feet hang free, `loose` whether the arms are spread, and `idle` whether they hang
 * down, all from 0 to 1. Whoever stands there like that has put the phone away.
 */
export function poseOf({ crouch = 0, air = 0, loose = 0, sway = 0, idle = 0 }) {
  const hip = [0, ANKLE + SHIN + THIGH - 0.012 - 0.33 * crouch - 0.03 * air * loose, -0.17 * crouch - 0.02 * air],
    lean = 0.72 * crouch + 0.06 * air - 0.1 * loose,
    up = [0, Math.cos(lean), Math.sin(lean)],
    front = [0, -Math.sin(lean), Math.cos(lean)],
    on = (x, y, z) => add(hip, add([x, 0, 0], add(mul(up, y), mul(front, z)))),
    out = [];
  const bone = (a, ra, b, rb) => out.push(...a, ra, ...b, rb),
    nod = 0.35 * crouch;
  // Head and neck, then the trunk from the shoulders down.
  const neck = on(0, SPINE + 0.045, 0.004),
    tilt = lean * 0.35 + nod * 0.2,
    headUp = [0, Math.cos(tilt), Math.sin(tilt)],
    headFront = [0, -Math.sin(tilt), Math.cos(tilt)],
    at = (y, z) => add(neck, add(mul(headUp, y), mul(headFront, z)));
  bone(at(0.168, 0.004), 0.097, at(0.098, 0.022), 0.076);
  bone(neck, 0.06, at(0.07, 0.008), 0.05);
  bone(on(-SHOULDER + 0.035, SPINE - 0.02, 0), 0.06, on(SHOULDER - 0.035, SPINE - 0.02, 0), 0.06);
  for (const s of [-1, 1]) bone(on(s * 0.06, SPINE - 0.09, 0.004), 0.1, on(s * 0.034, 0.17, 0.004), 0.094);
  bone(on(0, SPINE - 0.1, 0.014), 0.108, on(0, 0.08, 0.006), 0.1);
  bone(on(-0.05, 0.03, -0.006), 0.104, on(0.05, 0.03, -0.006), 0.104);
  for (const s of [-1, 1]) {
    // Legs. On the ground the feet stay where they are, and in the air they hang.
    const top = on(s * HIP, 0, 0),
      wide = s * lerp(0.115, 0.13, loose),
      hang = add(hip, [wide, -(SHIN + THIGH) * lerp(0.985, 0.94, loose), lerp(0.02, -0.12 + 0.05 * s, loose)]),
      ankle = mix([wide, ANKLE, 0], hang, air),
      knee = joint(top, ankle, THIGH, SHIN, [s * 0.22, 0, 1]),
      dip = 0.95 * air,
      toes = [s * 0.18 * 0.16, -Math.sin(dip) * 0.16 - 0.035 * (1 - air), Math.cos(dip) * 0.16];
    bone(top, 0.086, knee, 0.056);
    bone(knee, 0.056, ankle, 0.036);
    bone(add(ankle, [0, -0.032 * (1 - air), -0.03]), 0.04, add(ankle, toes), 0.03);
    // Arms: both hands hold the phone to the chest, or they are spread like those of somebody who floats.
    const shoulder = on(s * SHOULDER, SPINE - 0.02, 0),
      held = on(s * 0.062, 0.285, 0.17),
      free = add(shoulder, [s * (0.44 + 0.03 * Math.sin(sway + s)), 0.1 + 0.05 * Math.sin(sway * 1.3 + s * 2), 0.14]),
      hand = mix(mix(held, free, loose), on(s * 0.275, SPINE - 0.525, 0.035), idle),
      elbow = joint(shoulder, hand, UPPER, LOWER, [s * 0.75, -1, -0.35]);
    bone(shoulder, 0.05, elbow, 0.039);
    bone(elbow, 0.039, hand, 0.029);
    bone(hand, 0.036, add(hand, mix(mix([-s * 0.012, 0.062, 0.018], [s * 0.07, 0.015, 0.02], loose), [s * 0.004, -0.085, 0.014], idle)), 0.026);
  }
  // The phone. A loose hand holds it as well.
  const away = on(0, 0.2, 0.004),
    phone = mix(on(0, 0.31, 0.185), add(add(on(SHOULDER, SPINE - 0.02, 0), [0.44 + 0.03 * Math.sin(sway + 1) + 0.075, 0.11 + 0.05 * Math.sin(sway * 1.3 + 2), 0.16]), [0, 0, 0]), loose);
  for (const s of [-1, 1]) bone(mix(add(phone, add(mul(up, -0.05), [s * 0.02, 0, 0])), away, idle), 0.018, mix(add(phone, add(mul(up, 0.07), [s * 0.02, 0, 0])), away, idle), 0.018);
  return out;
}
/** With a spacesuit on: everything is thicker, the head is in a helmet, and there is a pack on the back. With `boxed`, that one is dark and has corners, and there is no phone, because its two bones are needed there. */
export function suited(flat, much, boxed = false) {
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
  if (boxed) {
    const [x, y, z] = flat.slice(5 * 8, 5 * 8 + 3); // where the trunk begins, between the shoulders
    [-1, 1].forEach((s, k) => out.splice((19 + k) * 8, 8, x + s * 0.105, y + 0.02, z - 0.215, 0.125, x + s * 0.105, y - 0.31, z - 0.2, 0.125));
  }
  return out;
}
/** The same, turned around where it stands, and so high above the ground. */
export function stand(bones, turn, high) {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    out = new Float32Array(bones.length);
  for (let i = 0; i < bones.length; i += 4) {
    const [x, y, z, r] = bones.slice(i, i + 4);
    out.set([x * c + z * s, y + high, z * c - x * s, r], i);
  }
  return out;
}
/** Where a spot of somebody who stands goes when they lie down on their back, with the middle of the body where the feet were and the head toward -z. `share` is how far down they are, from 0 to 1. */
export function lying([x, y, z], share = 1) {
  const a = (share * Math.PI) / 2,
    c = share === 1 ? 0 : Math.cos(a),
    s = Math.sin(a);
  return [x, y * c + z * s + 0.125 * share, z * c - y * s + 0.85 * share];
}
/** The same with all the bones. */
export function lie(bones, share = 1) {
  const out = new Float32Array(bones.length);
  for (let i = 0; i < bones.length; i += 4) out.set([...lying(bones.slice(i, i + 3), share), bones[i + 3]], i);
  return out;
}
