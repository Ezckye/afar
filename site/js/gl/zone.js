// Where water could stay liquid around a star: a soft ring in the plane of its planets, warm on the inside and cold on the outside.
import { program } from './core.js';
import { LENS, BEHIND } from './shared.js';

const V = `${LENS} uniform vec3 uMiddle, uX, uY; uniform float uReach; out vec2 vP; out vec3 vAt;
void main() { vP = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uReach; vAt = uMiddle + uX * vP.x + uY * vP.y; gl_Position = lens(vAt); }`;
const F = `${BEHIND}
in vec2 vP; in vec3 vAt; uniform vec2 uZone; uniform float uFade; out vec4 color;
void main() {
  float r = length(vP), wide = uZone.y - uZone.x, t = (r - uZone.x) / wide; if (t < -.35 || t > 1.35 || hidden(vAt)) discard;
  vec3 c = mix(vec3(1., .46, .12), vec3(.16, .95, .42), smoothstep(-.12, .34, t)); c = mix(c, vec3(.18, .55, 1.), smoothstep(.62, 1.1, t));
  float a = smoothstep(-.35, .10, t) * smoothstep(1.35, .86, t) * mix(.75, 1., smoothstep(.5, 0., abs(t - .5))); a *= uFade; color = vec4(c * a, a * .35);
}`;

export function zone(gl) {
  const p = program(gl, V, F);
  /** `middle` is measured from the eye, `x` and `y` are the plane's axes, and `from` and `to` the edges of the ring, all in drawing units. */
  return (f, { middle, x, y, from, to, fade }) => {
    p.use({ ...f.view, uBall: f.hide, uMiddle: middle, uX: x, uY: y, uReach: to + (to - from) * 0.4, uZone: [from, to], uFade: fade });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
