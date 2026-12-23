// Signs that lie flat on the ground: a ring where an earthquake was, and the like. They keep about the same size on the screen.
import { program } from './core.js';
import { LENS } from './shared.js';

const PIN_V = `${LENS}
layout(location=0) in vec4 aUp; layout(location=1) in vec4 aColor; layout(location=2) in vec4 aHow;
uniform vec3 uCentre, uPole; uniform float uRadius; out vec2 vP; out vec4 vC; flat out vec3 vHow;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vP = q; vC = aColor; vHow = aHow.xyz;
  vec3 up = aUp.xyz, east = normalize(cross(uPole, up)), north = cross(up, east), at = uCentre + up * uRadius; float facing = -dot(normalize(at), up);
  vec3 p = at + (east * q.x + north * q.y) * aUp.w; p = uCentre + normalize(p - uCentre) * uRadius * 1.0012;
  vC.a *= smoothstep(.01, .16, facing); gl_Position = facing <= .01 ? vec4(2., 2., 0., 1.) : lens(p);
}`;
/** aHow is what kind of sign it is, how fresh (0 to 1), and how far its pulse has spread (0 to 1). */
const PIN_F = `in vec2 vP; in vec4 vC; flat in vec3 vHow; out vec4 color;
float ring(float r, float at, float wide, float soft) { return 1. - smoothstep(wide, wide + soft, abs(r - at)); }
void main() {
  float r = length(vP), soft = fwidth(r) * 1.2, a = ring(r, .40, .016, soft) + (1. - smoothstep(0., .40, r)) * .34 * step(r, .40) + (1. - smoothstep(.05, .05 + soft, r));
  if (vHow.y > 0.) a += ring(r, .40 + .58 * vHow.z, .012, soft * 1.4) * vHow.y * (1. - vHow.z) * (1. - vHow.z);
  a = min(a, 1.) * vC.a; if (a < .004) discard; color = vec4(vC.rgb * a, a * .8);
}`;

export function pins(gl) {
  const pin = program(gl, PIN_V, PIN_F),
    vao = gl.createVertexArray(),
    buffer = gl.createBuffer();
  let room = 0;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  /** `list` has 12 numbers for each sign: the way up there and half its width, its color, and what aHow says. `at` and `radius` are the ball's. */
  return (f, { at, radius, pole }, list) => {
    if (!list.length) return;
    const d = new Float32Array(list);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (d.length > room) {
      room = d.length * 2;
      gl.bufferData(gl.ARRAY_BUFFER, room * 4, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    pin.use({ ...f.view, uCentre: at, uRadius: radius, uPole: pole });
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, d.length / 12);
  };
}
