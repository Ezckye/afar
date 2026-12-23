// The map of all known planets of other stars: a dot for each star that has some, colored by how the first of them was found. They light up
// in the year in which that was.
import { program } from './core.js';
import { LENS, BEHIND } from './shared.js';

const V = `${LENS}${BEHIND}
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aLook; layout(location=2) in float aYear;
uniform vec3 uEye; uniform float uPx, uFade, uYear, uWide, uFlash, uBold; uniform int uSkip; out vec4 vC; out float vFresh;
void main() {
  gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vC = vec4(0.); vFresh = 0.; float age = uYear - aYear; if (age < 0. || gl_VertexID == uSkip) return;
  vec3 to = aAt - uEye; float away = length(to), near = clamp(uWide / away, .3, 2.6); vec3 dir = to / away; if (hidden(dir * 1e6)) return;
  vFresh = uFlash > 0. ? exp(-age / uFlash) : 0.;
  float size = (1.75 + 1.35 * near + .34 * aLook.w) * (1. + 1.5 * vFresh) * uBold;
  // Those that are far behind are fainter, and one that we are about to pass makes way.
  vC = vec4(mix(aLook.rgb, vec3(1.), .6 * vFresh), uFade * mix(.42, .95, smoothstep(.35, 1.2, near)) * smoothstep(.004, .02, away / uWide)); gl_Position = lens(dir); gl_PointSize = 2. * size * uPx;
}`;
const F = `in vec4 vC; in float vFresh; out vec4 color;
void main() {
  float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard;
  float dot_ = 1. - smoothstep(.40, .56, r), glow = pow(1. - r, 2.) * mix(.30, .8, vFresh), a = (dot_ + glow * (1. - dot_)) * vC.a; color = vec4(vC.rgb * a, dot_ * vC.a * .85);
}`;

export function finds(gl) {
  const p = program(gl, V, F);
  let vao = null,
    b = null,
    n = 0;
  return {
    /** Eight numbers for each star: where it is, in light-years from the Sun, a color, how many planets it has, and the year. */
    set(data) {
      vao ??= gl.createVertexArray();
      b ??= gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [i, count, at] of [
        [0, 3, 0],
        [1, 4, 12],
        [2, 1, 28],
      ]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, count, gl.FLOAT, false, 32, at);
      }
      gl.bindVertexArray(null);
      n = data.length / 8;
    },
    /**
     * `wide` is how much of space we look at, in light-years, `year` how far the map has come, and `flash` how many years a new one stays bright.
     * If there are only a few, `bold` makes them larger.
     */
    draw(f, { eye, year, wide, fade, flash = 0, bold = 1, skip = -1 }) {
      if (!n) return;
      p.use({ ...f.view, uBall: f.hide, uEye: eye, uYear: year, uWide: wide, uFade: fade, uFlash: flash, uBold: bold, uSkip: skip, uPx: f.px.ratio });
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.POINTS, 0, n);
    },
  };
}
