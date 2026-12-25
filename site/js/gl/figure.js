// Somebody who jumps: a white figure without a face, 1.70 meters tall, with a phone held to the chest. It is made of round bones, and a ray of light
// can be worked out against each of them, so it is smooth from any distance and throws a real shadow.
import { program } from './core.js';
import { FILM, LENS } from './shared.js';
import { add, dot, len, lerp, mix, mul, sub, unit } from '../math.js';

/** How many bones there are, and what their list is called on the graphics card: two entries for each, a spot and how thick it is there. */
const COUNT = 21;
export const BODY = 'uBone';
export const BONES = `
uniform vec4 ${BODY}[${COUNT * 2}];
/** How near the way from \`p\` toward \`to\` comes to a bone: how far away it is there, how far along the way, and how thick the bone is. */
vec3 passing(vec3 p, vec3 to, vec4 a, vec4 b) {
  vec3 d = b.xyz - a.xyz, w = p - a.xyz; float dd = max(dot(d, d), 1e-9), dl = dot(d, to), wl = dot(w, to), wd = dot(w, d), den = dd - dl * dl;
  float s = den > 1e-7 ? clamp((wd - wl * dl) / den, 0., 1.) : 0., t = max(s * dl - wl, 0.); s = clamp((wd + t * dl) / dd, 0., 1.); t = max(s * dl - wl, 0.);
  return vec3(length(w + t * to - s * d), t, mix(a.w, b.w, s));
}
/** How much of the Sun stands behind the body, seen from \`p\`. The Sun is a disc, so the edge of a shadow gets softer with the distance. */
float shadowed(vec3 p, vec3 sun, float soft) {
  float most = 0.; for (int i = 0; i < ${COUNT}; i++) { vec3 n = passing(p, sun, ${BODY}[i * 2], ${BODY}[i * 2 + 1]); float e = soft + .0047 * n.y; most = max(most, 1. - smoothstep(-e, e, n.x - n.z)); } return most;
}`;

const V = `${LENS}
uniform vec3 uMiddle; uniform vec2 uWide; out vec3 vWay;
void main() { vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vWay = uMiddle + vec3(c * uWide, 0.); gl_Position = lens(vWay); }`;
const F = `${FILM}${BONES}
in vec3 vWay; out vec4 color; uniform vec3 uEye, uSun, uSunlight, uFill, uGround; uniform float uFine, uFade, uHigh;
/** Where a ray meets a bone: how far away, and which way the skin faces there. Along its side a bone is a cone, and round at both ends. */
vec4 meets(vec3 o, vec3 v, vec4 a, vec4 b) {
  vec3 oa = o - a.xyz, e = b.xyz - a.xyz; float l = max(length(e), 1e-5); e /= l;
  float k = clamp((a.w - b.w) / l, -.95, .95), c = 1. - k * k, ve = dot(v, e), oe = dot(oa, e), ov = dot(oa, v), A = c * (1. - ve * ve) - k * k * ve * ve, B = c * (ov - oe * ve) + k * ve * (a.w - k * oe), C = c * (dot(oa, oa) - oe * oe) - (a.w - k * oe) * (a.w - k * oe), h = B * B - A * C;
  vec4 best = vec4(1e9);
  if (h > 0. && A > 1e-6) { float t = (-B - sqrt(h)) / A, z = oe + t * ve, r = sqrt(max(0., dot(oa + t * v, oa + t * v) - z * z)), y = z - k * r / sqrt(c); if (y > 0. && y < l && t > 0.) best = vec4(t, normalize(oa + t * v - e * y)); }
  for (int i = 0; i < 2; i++) { vec4 q = i == 0 ? a : b; vec3 p = o - q.xyz; float m = dot(p, v), g = m * m - dot(p, p) + q.w * q.w; if (g > 0.) { float t = -m - sqrt(g); if (t > 0. && t < best.x) best = vec4(t, (p + t * v) / q.w); } }
  return best;
}
vec3 lit(vec3 p, vec3 N, vec3 v, int bone) {
  // What is close by takes away some of the light that comes from all around.
  float open = 1.; for (int i = 0; i < ${COUNT}; i++) { if (i == bone) continue; vec4 a = ${BODY}[i * 2], b = ${BODY}[i * 2 + 1]; vec3 q = p + N * .055, d = b.xyz - a.xyz; float s = clamp(dot(q - a.xyz, d) / max(dot(d, d), 1e-9), 0., 1.); open *= 1. - .55 * (1. - smoothstep(0., .07, length(q - a.xyz - d * s) - mix(a.w, b.w, s))); }
  float sun = max(dot(N, uSun), 0.); if (sun > 0.) sun *= 1. - shadowed(p + N * .012, uSun, .006);
  // The ground gives back some light from below, as long as it is near.
  float below = (.5 - .5 * N.y) / (1. + uHigh * .25); bool phone = bone >= ${COUNT - 2};
  vec3 c = uSunlight * sun + uFill * open * (.75 + .25 * N.y) + uGround * below * open; vec3 skin = phone ? vec3(.035, .04, .05) : vec3(.80, .79, .77);
  vec3 half_ = normalize(uSun - v); return c * skin + uSunlight * sun * (phone ? .5 : .05) * pow(max(dot(N, half_), 0.), phone ? 60. : 24.);
}
void main() {
  vec3 v = normalize(vWay); vec4 near = vec4(1e9), next = near; float cover = 0., behind = 0.; int which = -1, other = -1;
  for (int i = 0; i < ${COUNT}; i++) {
    vec4 a = ${BODY}[i * 2], b = ${BODY}[i * 2 + 1]; vec3 n = passing(uEye, v, a, b); float c = clamp((n.z - n.x) / (n.y * uFine) + .5, 0., 1.); if (c <= 0.) continue;
    vec4 m = meets(uEye, v, a, b); if (m.x > 1e8) { vec3 p = uEye + v * n.y, d = b.xyz - a.xyz; m = vec4(n.y, normalize(p - a.xyz - d * clamp(dot(p - a.xyz, d) / max(dot(d, d), 1e-9), 0., 1.))); }
    if (m.x < near.x) { next = near; behind = cover; other = which; near = m; cover = c; which = i; } else if (m.x < next.x) { next = m; behind = c; other = i; }
  }
  if (which < 0) discard;
  vec4 sum = vec4(lit(uEye + v * near.x, near.yzw, v, which), 1.) * cover; if (cover < 1. && other >= 0) sum += vec4(lit(uEye + v * next.x, next.yzw, v, other), 1.) * behind * (1. - cover);
  color = vec4(film(sum.rgb / sum.a), 1.) * sum.a * uFade;
}`;

// --- How it stands, crouches and flies ---------------------------------------------------------------------------------------------------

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
 * deep it goes down before and after the jump, `air` whether the feet hang free, and `loose` whether the arms are spread, all from 0 to 1.
 */
export function poseOf({ crouch = 0, air = 0, loose = 0, sway = 0 }) {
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
      hand = mix(held, free, loose),
      elbow = joint(shoulder, hand, UPPER, LOWER, [s * 0.75, -1, -0.35]);
    bone(shoulder, 0.05, elbow, 0.039);
    bone(elbow, 0.039, hand, 0.029);
    bone(hand, 0.036, add(hand, mix([-s * 0.012, 0.062, 0.018], [s * 0.07, 0.015, 0.02], loose)), 0.026);
  }
  // The phone. A loose hand holds it as well.
  const phone = mix(on(0, 0.31, 0.185), add(add(on(SHOULDER, SPINE - 0.02, 0), [0.44 + 0.03 * Math.sin(sway + 1) + 0.075, 0.11 + 0.05 * Math.sin(sway * 1.3 + 2), 0.16]), [0, 0, 0]), loose);
  for (const s of [-1, 1]) bone(add(phone, add(mul(up, -0.05), [s * 0.02, 0, 0])), 0.018, add(phone, add(mul(up, 0.07), [s * 0.02, 0, 0])), 0.018);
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

export function figures(gl) {
  let paint;
  const ready = () => (paint ??= program(gl, V, F));
  return {
    ready,
    /** Draw one: its `bones` where they are, `high` above the ground, seen from `eye`, in the light of that world. `fine` is how wide a pixel is one meter away. */
    draw(f, { bones, high, eye, sun, light, fill, ground, fine, fade = 1 }) {
      ready();
      // As small a piece of the picture as will do.
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < bones.length; i += 4) {
        const near = (eye[2] - bones[i + 2]) / eye[2], // what is in front of the feet looks a little larger
          r = bones[i + 3] / near + 2 * fine * eye[2],
          x = (bones[i] - eye[0]) / near + eye[0],
          y = (bones[i + 1] - eye[1]) / near + eye[1];
        box[0] = Math.min(box[0], x - r);
        box[1] = Math.min(box[1], y - r);
        box[2] = Math.max(box[2], x + r);
        box[3] = Math.max(box[3], y + r);
      }
      gl.bindVertexArray(gl.empty);
      paint.use({
        ...f.view,
        uMiddle: sub([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2, 0], eye),
        uWide: [(box[2] - box[0]) / 2, (box[3] - box[1]) / 2],
        uEye: eye,
        [BODY]: bones,
        uSun: sun,
        uSunlight: light,
        uFill: fill,
        uGround: ground,
        uFine: fine,
        uHigh: high,
        uFade: fade,
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
