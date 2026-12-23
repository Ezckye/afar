// Fires, as glowing dots on the ground. There are thousands, and they only change once a day, so they stay on the graphics card.
import { program } from './core.js';
import { LENS } from './shared.js';

const EMBER_V = `${LENS}
layout(location=0) in vec4 aFire; uniform mat3 uTurn; uniform vec3 uCentre; uniform float uRadius, uPx, uPerSlope, uFade; uniform vec2 uSizePx; out vec2 vP; out vec3 vC;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vP = q; vC = vec3(0.); gl_Position = vec4(2., 2., 0., 1.);
  vec3 way = uTurn * aFire.xyz, at = uCentre + way * uRadius * 1.0008; float facing = -dot(normalize(at), way); if (facing < .02) return;
  vec4 p = lens(at); if (p.w < 1e-3) return;
  // From far away each is a dot that says how much heat there is. Close up it grows to about as wide as the cell that it stands for.
  float hot = clamp(log2(1. + aFire.w) / 11., 0., 1.), size = max(1.5 + 4.6 * hot, .0014 * uRadius / length(at) * uPerSlope * (.5 + .7 * hot)) * uPx;
  vC = mix(vec3(1., .24, .05), vec3(1., .72, .28), hot * hot) * (.30 + .75 * hot) * uFade * smoothstep(.02, .2, facing);
  gl_Position = vec4(p.xy / p.w + q * size / (uSizePx * .5), 0., 1.);
}`;
const EMBER_F = `in vec2 vP; in vec3 vC; out vec4 color;
void main() { float r = length(vP), a = exp(-r * r * 3.2) - .04; if (a <= 0.) discard; color = vec4(vC * a, a * .25 * vC.r); } // light, that hides little of the ground`;

export function embers(gl) {
  const ember = program(gl, EMBER_V, EMBER_F),
    vao = gl.createVertexArray();
  let n = 0;
  return {
    /** `list` has four numbers for each: its direction from the middle of the Earth, and its heat in megawatts. */
    set(list) {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
      gl.vertexAttribDivisor(0, 1);
      gl.bindVertexArray(null);
      n = list.length / 4;
    },
    draw(f, { at, radius, turn }, fade) {
      if (!n) return;
      ember.use({ ...f.view, uTurn: turn, uCentre: at, uRadius: radius, uPx: f.px.ratio, uPerSlope: (f.zoom * f.px.h) / 2 / f.px.ratio, uSizePx: [f.px.w, f.px.h], uFade: fade });
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
  };
}
