// The glare of a star in the sky. It is far too bright for any eye or lens, so some of its light is thrown about in there and spills over its edge. How
// far depends on the eye and not on the star, so around a small one it is wider than the star itself, and around a huge one only a rim.
import { program } from './core.js';
import { LENS } from './shared.js';
import { facing } from './ball.js';
import { SUN_R, AU } from '../astro.js';

const SUN = SUN_R / AU, // from the middle of our own Sun to its edge, in radians, to measure by
  REACH = 16 * SUN; // and how far the glare goes from the edge
const V = `${LENS}
uniform vec3 uTo, uX, uY; uniform float uWide; out vec3 vRay;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vRay = uTo + (uX * q.x + uY * q.y) * uWide; gl_Position = lens(vRay); }`;
const F = `
in vec3 vRay; out vec4 color; uniform vec3 uTo, uHue, uUpward; uniform float uHalf, uFade;
void main() {
  vec3 ray = normalize(vRay); float off = max(0., atan(length(cross(ray, uTo)), dot(ray, uTo)) - uHalf) / ${SUN.toFixed(7)};
  float light = (.30 * exp(-off * 5.) + .26 * exp(-off * 2.) + .10 * exp(-off * .5)) * smoothstep(${(REACH / SUN).toFixed(1)}, 4., off), high = degrees(asin(clamp(dot(ray, uUpward), -1., 1.)));
  color = vec4(uHue * exp(-vec3(.012, .045, .11) * (1. / max(.03, sin(radians(max(high, 0.) + 1.5))) - 1.)) * light * uFade, 0.);
}`;

export function blazes(gl) {
  const p = program(gl, V, F);
  /** `to` is the way to the middle of it, and `half` how far it is from there to its edge, in radians. */
  return (f, { to, half, hue, fade }) => {
    const { uX, uY } = facing(to, f.right);
    p.use({ ...f.view, uTo: to, uX, uY, uWide: Math.tan(Math.min(half + REACH, 1.35)), uHalf: half, uHue: hue, uUpward: f.zenith, uFade: fade });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
