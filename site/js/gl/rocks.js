// Every asteroid that is known, a dot each. The graphics card moves all of them along their paths, with the same sums as js/rocks.js.
import { program } from './core.js';
import { LENS, NOISE } from './shared.js';
import { ECLIPTIC_UP } from '../astro.js';
import { GROUPS, HELD, JUPITER, LEAST, PACE, PATH, STEP, foundDay } from '../rocks.js';

const real = x => (Number.isInteger(x) ? `${x}.` : String(x));

const V = `${LENS}${NOISE}
layout(location=0) in uvec3 aPath;
const float TURN = 6.2831853071796;
float nearest(float angle) { return angle - TURN * round(angle / TURN); }
uniform vec3 uEye; // where we are, from the Sun. All lengths are in distances from the Earth to the Sun
uniform float uDays, uJupiter, uRound, uUntil, uFlash, uSpark, uSize, uStand, uLight[${GROUPS.length}]; uniform vec3 uColor[${GROUPS.length}];
uniform vec4 uWindow; uniform bool uWho; flat out vec4 vC; flat out float vSoft;
void main() {
  gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vC = vec4(0.); vSoft = 0.;
  uint x = aPath.x, y = aPath.y, z = aPath.z, n = uint(gl_VertexID); int group = int(y & 7u);
  float code = float(z & 4095u), age = uUntil - (code < 1500. ? code * ${real(foundDay(1))} : ${real(foundDay(1500))} + (code - 1500.) * 10.);
  if (age < 0. || uLight[group] <= 0.) return;
  // Each lies somewhere within its step, or millions of them would show the grid that they are kept on.
  float a = ${real(LEAST)} * exp((float(x >> 14u) + rnd(n, 0u) - .5) * ${STEP}), long_ = 1. - (float(z >> 22u) + rnd(n, 4u)) / 1024., tilt = (float((z >> 12u) & 1023u) + rnd(n, 5u)) / 1024.;
  float mean = (float(x & 16383u) + rnd(n, 1u)) / 16384. * TURN, pace = ${PACE} / (a * sqrt(a));
  float node = (float(y >> 20u) + rnd(n, 2u)) / 4096. * TURN, peri = (float((y >> 8u) & 4095u) + rnd(n, 3u)) / 4096. * TURN;
  if (group > 1 && group < 5) { // those that Jupiter holds in step swing around where it wants them. See meanAt
    bool camp = group > 2; float held = camp ? ${real(HELD[3][0] * JUPITER)} : ${real(HELD[2][0] * JUPITER)}, swing = camp ? ${real(HELD[3][1])} : ${real(HELD[2][1])};
    float off = camp ? nearest(mean + node + peri - uJupiter - (group == 3 ? 1. : -1.) * TURN / 6.) : -.5 * nearest(3. * uJupiter - 2. * mean - 3. * (node + peri));
    mean += held * uDays + off * (cos(swing * uDays) - 1.) + (pace - held) / swing * sin(swing * uDays);
  } else mean += pace * uDays;
  float e = (1. - long_ * long_) * (1. - uRound), i = tilt * tilt * TURN * .5 * (1. - uRound);
  // How far around it is, by Kepler's equation. Paths that are nearly round need fewer rounds of getting closer.
  float m = nearest(mean), E = m + .85 * e * sign(m); int rounds = e < .35 ? 2 : 4;
  for (int k = 0; k < rounds; k++) { float s = e * sin(E), g = 1. - e * cos(E), f = E - s - m; E -= f / (g - .5 * f * s / g); }
  float cn = cos(node), sn = sin(node), cp = cos(peri), sp = sin(peri), ci = cos(i), si = sin(i), u = a * (cos(E) - e), v = a * sqrt(1. - e * e) * sin(E);
  vec3 p = vec3(cn * cp - sn * sp * ci, sn * cp + cn * sp * ci, sp * si) * u + vec3(-cn * sp - sn * cp * ci, -sn * sp + cn * cp * ci, cp * si) * v;
  vec3 to = vec3(p.x, p.y * ${ECLIPTIC_UP[2]} + p.z * ${ECLIPTIC_UP[1]}, -p.y * ${ECLIPTIC_UP[1]} + p.z * ${ECLIPTIC_UP[2]}) - uEye; float away = length(to);
  vec4 at = lens(to); at.xy = (at.xy - uWindow.xy * at.w) / uWindow.zw; gl_Position = at;
  float big = 1. - min(1., float((y >> 4u) & 15u) / 6.), fresh = uFlash > 0. ? exp(-age / uFlash) : 0., near = clamp(uStand / away, .6, 2.4);
  gl_PointSize = uSize * near * (1. + 1.1 * big * big + uSpark * fresh); vSoft = smoothstep(2., 3.4, gl_PointSize);
  if (uWho) { gl_PointSize = 3.; n += 1u; vC = vec4(float(n & 255u), float((n >> 8u) & 255u), float(n >> 16u), 255.) / 255.; return; }
  float light = min(1., uLight[group] * near * (1. + 5. * big * big)); // and one that we are about to pass makes way
  vC = vec4(mix(uColor[group], vec3(1., .97, .84), .8 * fresh), mix(light, 1., fresh) * smoothstep(.002, .02, away / uStand));
}`;
const F = `flat in vec4 vC; flat in float vSoft; uniform bool uWho; out vec4 color;
void main() {
  if (uWho) { color = vC; return; }
  float r = length(gl_PointCoord * 2. - 1.); color = vec4(vC.rgb * vC.a * mix(1., 1. - smoothstep(.45, 1., r), vSoft), 0.);
}`;

export function rocks(gl) {
  let p = null, // made when it is first needed
    vao = null,
    b = null;
  /** `parts` are runs of the file: [first, how many]. */
  function draw(view, parts, o) {
    p ??= program(gl, V, F);
    p.use({ ...view, ...o });
    gl.bindVertexArray(vao);
    for (const [first, n] of parts) if (n > 0) gl.drawArrays(gl.POINTS, first, n);
    gl.bindVertexArray(null);
  }
  const side = 48; // of the little picture that tells what is under the mouse, in pixels
  let little = null;
  return {
    /** Make room for so many. */
    open(count) {
      vao ??= gl.createVertexArray();
      b ??= gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, count * PATH, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribIPointer(0, 3, gl.UNSIGNED_INT, PATH, 0);
      gl.bindVertexArray(null);
    },
    /** Some more of them have arrived. */
    add(first, words) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferSubData(gl.ARRAY_BUFFER, first * PATH, words);
    },
    draw(f, parts, o) {
      gl.blendFunc(gl.ONE, gl.ONE); // where many of them lie on top of each other, it gets brighter
      draw(f.view, parts, { uWindow: [0, 0, 1, 1], uWho: false, ...o });
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    },
    /** The number of the one nearest to a point of the picture, at most `reach` pixels away. All in CSS pixels. Null if there is none. */
    pick(f, parts, o, x, y, reach) {
      if (!little) {
        little = { frame: gl.createFramebuffer(), picture: gl.createTexture(), dots: new Uint8Array(side * side * 4) };
        gl.bindTexture(gl.TEXTURE_2D, little.picture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, side, side);
        gl.bindFramebuffer(gl.FRAMEBUFFER, little.frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, little.picture, 0);
      }
      const [w, h] = [f.px.w / f.px.ratio, f.px.h / f.px.ratio];
      gl.bindFramebuffer(gl.FRAMEBUFFER, little.frame);
      gl.viewport(0, 0, side, side);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      draw(f.view, parts, { ...o, uWho: true, uWindow: [(2 * x) / w - 1, 1 - (2 * y) / h, side / w, side / h] });
      gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, little.dots);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, f.px.w, f.px.h);
      let best = null,
        least = reach;
      for (let j = 0; j < side; j++)
        for (let i = 0; i < side; i++) {
          const at = (j * side + i) * 4,
            n = little.dots[at] + little.dots[at + 1] * 256 + little.dots[at + 2] * 65536,
            off = Math.hypot(i + 0.5 - side / 2, j + 0.5 - side / 2);
          if (n && off < least) [best, least] = [n - 1, off];
        }
      return best;
    },
  };
}
