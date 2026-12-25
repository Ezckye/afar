// What an eye makes of a point of light that is far too bright for it, like a star that has exploded. The point itself stays a point. But some of its light is thrown about in the eye,
// so there is a veil around it, and thin needles of light that belong to the eye as well and not to the star.
import { program } from './core.js';
import { LENS } from './shared.js';
import { facing } from './ball.js';
import { RAD } from '../math.js';

/** How far the veil goes, in degrees. */
const REACH = 38;
const V = `${LENS}
uniform vec3 uTo, uX, uY; uniform float uWide; out vec3 vRay; out vec2 vAt;
void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vRay = uTo + (uX * vAt.x + uY * vAt.y) * uWide; gl_Position = lens(vRay); }`;
const F = `
in vec3 vRay; in vec2 vAt; out vec4 color; uniform vec3 uTo, uHue, uUpward; uniform float uPower, uFade, uTime, uReach, uDip;
float spin(float i) { return fract(sin(i * 91.17 + 4.3) * 4375.85); }
/** Needles all around, each with a length of its own. n of them go into a full turn. */
float needles(float turn, float n, float off, float sharp, float seed) {
  float x = turn * n, i = floor(x), f = fract(x) - .5, k = mod(i, n) + seed, far = mix(.25, 1., pow(spin(k), 2.2)) * (1. + .10 * sin(uTime * (2. + 3. * spin(k + 7.)) + k));
  return exp(-f * f * sharp) * exp(-off / (uDip * far)) * (.35 + .65 * spin(k + 31.));
}
void main() {
  vec3 ray = normalize(vRay); float off = degrees(atan(length(cross(ray, uTo)), dot(ray, uTo))); if (off > uReach) discard;
  // The veil: ten times the light at the eye, divided by the angle squared (Stiles and Holladay), next to how bright the sky is anyway. Then as the screen shows it.
  float veil = .045 * (pow(uPower / (off * off + 2e-4), .36) - pow(uPower / (uReach * uReach), .36)), turn = atan(vAt.y, vAt.x) / 6.2831853 + .5;
  float rays = needles(turn, 61., off, 26., 0.) + .7 * needles(turn, 113., off, 16., 300.);
  float light = max(veil, 0.) * (1. - smoothstep(uReach * .45, uReach, off)) + rays * .75 * smoothstep(0., .25, off / uDip);
  vec3 air = exp(-vec3(.012, .045, .11) * (1. / max(.03, sin(radians(max(degrees(asin(clamp(dot(uTo, uUpward), -1., 1.))), 0.) + 1.5))) - 1.)); // low over the ground it is redder
  color = vec4(mix(uHue, vec3(dot(uHue, vec3(.33))), .45 * exp(-off * 2.)) * air * light * uFade, 0.);
}`;

export function glares(gl) {
  const p = program(gl, V, F);
  /**
   * `to` is the way to the point, `power` ten times its light at the eye, in lux, over the brightness of the sky around it, `needle` how long the needles get, in degrees, and `seconds`
   * lets them quiver. `up` is away from the ground, for the air that the light comes through.
   */
  return (f, { to, power, needle, hue, fade, seconds, up = f.zenith }) => {
    const { uX, uY } = facing(to, f.right),
      reach = Math.min(REACH, Math.sqrt(power / 0.2));
    if (reach < 0.2 || fade <= 0) return;
    p.use({ ...f.view, uTo: to, uX, uY, uWide: Math.tan(reach * RAD), uReach: reach, uPower: power, uDip: Math.max(needle, 0.01), uHue: hue, uUpward: up, uFade: fade, uTime: seconds });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
