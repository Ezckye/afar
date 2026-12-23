// The seams of the Earth's crust: lines on the ground that hardly ever change, so they stay on the graphics card.
import { program } from './core.js';
import { LENS } from './shared.js';

const SEAM_V = `${LENS}
layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in vec3 aHow;
uniform mat3 uTurn; uniform vec3 uCentre, uColor[3]; uniform float uRadius, uPx, uChosen; uniform vec2 uSizePx; out vec4 vC; out float vAcross; flat out float vHalf;
/** Where a point of the ground is, as seen from here, and how squarely we face it. */
vec4 stand(vec3 up) { vec3 way = uTurn * up, at = uCentre + way * uRadius * 1.0006; return vec4(at, -dot(normalize(at), way)); }
void main() {
  vec4 p = stand(aA), q = stand(aB), a = lens(p.xyz), b = lens(q.xyz); gl_Position = vec4(2., 2., 0., 1.); vC = vec4(0.); vAcross = 0.; vHalf = 1.; if (p.w < .02 || q.w < .02 || a.w < 1e-3 || b.w < 1e-3) return;
  bool mine = aHow.y == uChosen || aHow.z == uChosen; float side = float(gl_VertexID & 1) * 2. - 1., wide = mine ? 2.6 : 1.5;
  vec2 from = a.xy / a.w * uSizePx * .5, to = b.xy / b.w * uSizePx * .5, along = to - from; float l = length(along); along = l > 1e-4 ? along / l : vec2(1., 0.);
  vHalf = wide * uPx * .5; vAcross = side * (vHalf + 1.); bool end = gl_VertexID > 1;
  vC = vec4(uColor[int(aHow.x + .5)], (mine ? .95 : uChosen < 0. ? .62 : .34) * smoothstep(.02, .24, end ? q.w : p.w));
  gl_Position = vec4(((end ? to : from) + vec2(-along.y, along.x) * vAcross) / (uSizePx * .5), 0., 1.);
}`;
const SEAM_F = `in vec4 vC; in float vAcross; flat in float vHalf; uniform float uFade; out vec4 color;
void main() { float a = vC.a * uFade * (1. - smoothstep(vHalf - .6, vHalf + .7, abs(vAcross))); if (a < .004) discard; color = vec4(vC.rgb * a, a); }`;

export function seams(gl) {
  const seam = program(gl, SEAM_V, SEAM_F),
    vao = gl.createVertexArray();
  let n = 0;
  return {
    /** `list` has 9 numbers for each piece: both ends, as directions from the middle, what kind it is, and the numbers of the two plates. */
    set(list) {
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
      n = list.length / 9;
    },
    /** `colors` has one for each kind, and `chosen` is the number of a plate whose edges stand out, or -1. */
    draw(f, { at, radius, turn }, { colors, chosen, fade }) {
      if (!n) return;
      seam.use({ ...f.view, uTurn: turn, uCentre: at, uRadius: radius, uColor: colors.flat(), uPx: f.px.ratio, uSizePx: [f.px.w, f.px.h], uChosen: chosen, uFade: fade });
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
  };
}
