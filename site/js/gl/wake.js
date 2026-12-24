// The paths that worlds leave behind when their Sun moves on: the same lap around it again and again, each one a little farther back.
import { program } from './core.js';
import { LENS } from './shared.js';

const V = `${LENS}
layout(location=0) in vec4 aFrom; layout(location=1) in vec4 aTo; layout(location=2) in vec2 aCorner;
uniform vec3 uBack, uEye; uniform vec2 uAt, uSizePx; uniform float uUnit, uWidth; out vec3 vAt; out float vAcross, vLap; flat out float vHalf;
/** A point of the lap: where it is around the Sun, in AU, and how much of the lap came after it. Counted from the lap that we are at, because numbers this large lose their last digits. */
vec3 on(vec4 p) { return (p.xyz + uBack * ((float(gl_InstanceID) - uAt.x) + (p.w - uAt.y)) - uEye) * uUnit; }
void main() {
  vec4 a = lens(on(aFrom)), b = lens(on(aTo)); float e = 1e-4;
  gl_Position = vec4(2., 2., 0., 1.); vAt = vec3(0.); vAcross = 0.; vLap = 0.; vHalf = uWidth * .5; if (a.w < e && b.w < e) return;
  float ta = 0., tb = 1.; if (a.w < e) ta = (e - a.w) / (b.w - a.w); if (b.w < e) tb = (e - a.w) / (b.w - a.w); vec4 A = mix(a, b, ta), B = mix(a, b, tb);
  vec2 pa = A.xy / A.w * uSizePx * .5, pb = B.xy / B.w * uSizePx * .5, d = pb - pa; float l = length(d), wide = vHalf + .75; d = l > 1e-4 ? d / l : vec2(1., 0.);
  vec2 p = (aCorner.x < .5 ? pa : pb) + vec2(-d.y, d.x) * aCorner.y * wide; float t = mix(ta, tb, aCorner.x);
  vAt = mix(on(aFrom), on(aTo), t); vLap = float(gl_InstanceID) + mix(aFrom.w, aTo.w, t); vAcross = aCorner.y * wide; gl_Position = vec4(p / (uSizePx * .5), 0., 1.);
}`;
const F = `in vec3 vAt; in float vAcross, vLap; flat in float vHalf; out vec4 color;
uniform vec3 uColor; uniform float uFade, uLaps, uReach, uBefore;
void main() {
  // Far away the laps lie so close together that they would add up to a solid bar.
  float near = 1. / (1. + pow(length(vAt) / uReach, 1.6)), a = uFade * mix(.05, 1., near) * (1. - smoothstep(vHalf - .6, vHalf + .7, abs(vAcross))) * (vLap > uLaps ? uBefore : 1.);
  if (a < .004) discard; color = vec4(uColor * a, a * .8);
}`;

export function wakes(gl) {
  const line = program(gl, V, F);
  return {
    /** `points` are those of one lap, four numbers each. See lapOf in wake.js. */
    make(points) {
      const n = points.length / 4 - 1,
        list = new Float32Array(n * 60),
        vao = gl.createVertexArray();
      for (let i = 0; i < n; i++)
        [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]].forEach((corner, k) => {
          list.set(points.subarray(i * 4, i * 4 + 8), (i * 6 + k) * 10);
          list.set(corner, (i * 6 + k) * 10 + 8);
        });
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW);
      [[4, 0], [4, 16], [2, 32]].forEach(([size, from], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, from);
      });
      gl.bindVertexArray(null);
      return { vao, n: n * 6 };
    },
    /**
     * `back` is how far the Sun was back one lap ago, in AU, and `at` how many laps ago the moment is that we are at: the whole ones and the rest. `eye` is
     * where we are, in AU from where the Sun was at that moment. `laps` is how many of them to draw brightly, and `before` how much is left of what lies beyond.
     */
    draw(f, lap, { back, at, eye, laps, more = 0, before = 0.2, color, width = 1.4, fade = 1, reach }) {
      const unit = 1 / Math.max(1e-6, reach);
      line.use({ ...f.view, uBack: back, uAt: at, uEye: eye, uUnit: unit, uReach: 1, uSizePx: [f.px.w, f.px.h], uWidth: width * f.px.ratio, uLaps: laps, uBefore: before, uColor: color, uFade: fade });
      gl.bindVertexArray(lap.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, lap.n, Math.max(1, Math.ceil(laps + more)));
    },
  };
}
