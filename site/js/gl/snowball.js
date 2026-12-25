// A snowball. It would be far too small to see from out there, so it always has the same size on the picture. It is packed by hand, so it is not quite round,
// and light goes some way into it, so its dark side is blue and never black.
import { program } from './core.js';
import { FILM, LENS, NOISE_MAP } from './shared.js';

const BALL_V = `${LENS}
uniform vec3 uAt, uRight, uUp; uniform float uR, uWide; out vec2 vQ;
void main() { vQ = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uWide; gl_Position = lens(uAt + (uRight * vQ.x + uUp * vQ.y) * uR); }`;
const BALL_F = `${NOISE_MAP}${FILM}
in vec2 vQ; out vec4 color;
uniform vec3 uRight, uUp, uSun; uniform mat3 uAxes; uniform float uLit, uFade;
/** How far out the snow goes in a direction, in radii. */
float lumps(vec3 d) { return .93 + .13 * noise(d * 2.1 + 3.) + .05 * noise(d * 5.3 + 9.) + .02 * noise(d * 13. + 5.); }
void main() {
  float r = length(vQ), px = fwidth(r); vec3 back = cross(uRight, uUp), flat_ = uRight * vQ.x + uUp * vQ.y;
  // Its edge is where the snow ends in that direction, and the light comes from where it leans.
  float rim = lumps(uAxes * (flat_ / max(r, 1e-4))), in_ = clamp((rim - r) / max(px, 1e-5) + .5, 0., 1.);
  vec3 n = normalize(flat_ + back * sqrt(max(rim * rim - r * r, 0.)));
  vec3 own = uAxes * n; float e = .09, h = lumps(own);
  vec3 slope = vec3(lumps(own + vec3(e, 0., 0.)), lumps(own + vec3(0., e, 0.)), lumps(own + vec3(0., 0., e))) - h; slope -= own * dot(own, slope);
  vec3 m = normalize(n - transpose(uAxes) * slope * 4.2);
  float day = clamp((dot(m, uSun) + .22) / 1.22, 0., 1.) * uLit, grain = noise(own * 34.) * noise(own * 71. + 7.);
  vec3 snow = vec3(.93, .96, 1.) * day * 1.55 + vec3(.15, .215, .335) * (.75 + .4 * dot(m, back)) + vec3(1.) * smoothstep(.55, .8, grain) * day * .5;
  // Over white clouds it would be lost without some shade around it.
  float shade = .42 * (1. - smoothstep(rim, rim + 1.15, r)) * (1. - in_);
  float a = (in_ + shade) * uFade; if (a < .003) discard;
  color = vec4(film(snow) * in_ * uFade, a);
}`;

export function snowball(gl) {
  const ball = program(gl, BALL_V, BALL_F);
  return {
    /** `at` and `r` are in drawing units, `sun` points to the light, `lit` says how much of that gets there, and `axes` holds its own, as rows. */
    draw(f, { at, r, sun, lit, axes, fade }) {
      ball.use({ ...f.view, uNoise: gl.noise, uAt: at, uRight: f.right, uUp: f.up, uR: r, uWide: 2.3, uSun: sun, uLit: lit, uAxes: axes, uFade: fade });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
