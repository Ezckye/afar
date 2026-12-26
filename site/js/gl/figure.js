// Somebody who jumps: a white figure without a face, 1.70 meters tall, with a phone held to the chest. It is made of round bones, and a ray of light
// can be worked out against each of them, so it is smooth from any distance and throws a real shadow.
import { program } from './core.js';
import { FILM, LENS } from './shared.js';
import { sub } from '../math.js';

/** How many bones there are, and what their list is called on the graphics card: two entries for each, a spot and how thick it is there. */
export const COUNT = 21;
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

/** Where a ray meets a bone. */
export const MEETS = `
/** Where a ray meets a bone: how far away, and which way the skin faces there. Along its side a bone is a cone, and round at both ends. */
vec4 meets(vec3 o, vec3 v, vec4 a, vec4 b) {
  vec3 oa = o - a.xyz, e = b.xyz - a.xyz; float l = max(length(e), 1e-5); e /= l;
  float k = clamp((a.w - b.w) / l, -.95, .95), c = 1. - k * k, ve = dot(v, e), oe = dot(oa, e), ov = dot(oa, v), A = c * (1. - ve * ve) - k * k * ve * ve, B = c * (ov - oe * ve) + k * ve * (a.w - k * oe), C = c * (dot(oa, oa) - oe * oe) - (a.w - k * oe) * (a.w - k * oe), h = B * B - A * C;
  vec4 best = vec4(1e9);
  if (h > 0. && A > 1e-6) { float t = (-B - sqrt(h)) / A, z = oe + t * ve, r = sqrt(max(0., dot(oa + t * v, oa + t * v) - z * z)), y = z - k * r / sqrt(c); if (y > 0. && y < l && t > 0.) best = vec4(t, normalize(oa + t * v - e * y)); }
  for (int i = 0; i < 2; i++) { vec4 q = i == 0 ? a : b; vec3 p = o - q.xyz; float m = dot(p, v), g = m * m - dot(p, p) + q.w * q.w; if (g > 0.) { float t = -m - sqrt(g); if (t > 0. && t < best.x) best = vec4(t, (p + t * v) / q.w); } }
  return best;
}`;

const V = `${LENS}
uniform vec3 uMiddle; uniform vec2 uWide; out vec3 vWay;
void main() { vec2 c = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vWay = uMiddle + vec3(c * uWide, 0.); gl_Position = lens(vWay); }`;
const F = `${FILM}${BONES}${MEETS}
in vec3 vWay; out vec4 color; uniform vec3 uEye, uSun, uSunlight, uFill, uGround, uUp; uniform float uFine, uFade, uHigh, uDusk; uniform vec4 uVisor; // which way the glass of a helmet looks, and how much there is of it
vec3 lit(vec3 p, vec3 N, vec3 v, int bone) {
  // What is close by takes away some of the light that comes from all around.
  float open = 1.; for (int i = 0; i < ${COUNT}; i++) { if (i == bone) continue; vec4 a = ${BODY}[i * 2], b = ${BODY}[i * 2 + 1]; vec3 q = p + N * .055, d = b.xyz - a.xyz; float s = clamp(dot(q - a.xyz, d) / max(dot(d, d), 1e-9), 0., 1.); open *= 1. - .55 * (1. - smoothstep(0., .07, length(q - a.xyz - d * s) - mix(a.w, b.w, s))); }
  float sun = max(dot(N, uSun), 0.) * smoothstep(-.05, .05, dot(p, uUp) - uDusk); if (sun > 0.) sun *= 1. - shadowed(p + N * .012, uSun, .006);
  // The ground gives back some light from below, as long as it is near.
  float top = dot(N, uUp), below = (.5 - .5 * top) / (1. + uHigh * .25); bool phone = bone >= ${COUNT - 2};
  vec3 c = uSunlight * sun + uFill * open * (.75 + .25 * top) + uGround * below * open; vec3 skin = phone ? vec3(.035, .04, .05) : vec3(.80, .79, .77);
  float glass = bone == 0 ? uVisor.w * smoothstep(.52, .56, dot(N, uVisor.xyz) - .22 * abs(dot(N, uUp))) : 0.;
  vec3 half_ = normalize(uSun - v); vec3 plain = c * skin + uSunlight * sun * (phone ? .5 : .05) * pow(max(dot(N, half_), 0.), phone ? 60. : 24.);
  if (glass <= 0.) return plain;
  // Its gold shows what is around: dark space above, and the bright ground below.
  vec3 back = reflect(v, N); float low = dot(back, uUp); return mix(plain, vec3(.95, .62, .24) * (uFill * smoothstep(.15, -.5, low) * 1.6 + vec3(.012)) + uSunlight * 2.5 * pow(max(dot(back, uSun), 0.), 90.), glass);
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

export function figures(gl) {
  let paint;
  const ready = () => (paint ??= program(gl, V, F));
  return {
    ready,
    /** Draw one: its `bones` where they are, `high` above the ground, seen from `eye`, in the light of that world. `fine` is how wide a pixel is one meter away, and `up` leads away from the ground. `visor` is about a helmet: which way its glass looks, and from 0 to 1 how much there is of it. When the Sun goes down, the shadow of the ground climbs up to `dusk`, along `up` from the origin. */
    draw(f, { bones, high, eye, sun, light, fill, ground, fine, up = [0, 1, 0], visor = [0, 0, 1, 0], dusk = -1e6, fade = 1 }) {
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
        uUp: up,
        uVisor: visor,
        uFine: fine,
        uHigh: high,
        uDusk: dusk,
        uFade: fade,
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
