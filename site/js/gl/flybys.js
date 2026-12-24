// Asteroids on their way past the Earth: a trail for each, brightest where it is now, and the dots themselves.
import { program } from './core.js';
import { LENS, BEHIND } from './shared.js';

const TRAIL_V = `${LENS}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; // two points of a path, in km from the middle of the Earth, and in which hour it is there
layout(location=2) in vec3 aSpan;                             // when that path begins and ends, and whose it is
uniform vec3 uEye; uniform vec2 uSizePx; uniform float uScale, uNow, uWide, uFade, uSkip; out vec4 vAt; out vec2 vWhen; out float vAcross, vShow;
void main() {
  gl_Position = vec4(2., 2., 0., 1.); vAt = vec4(0., 0., 0., 1.); vWhen = vec2(0.); vAcross = vShow = 0.;
  float span = aSpan.y - aSpan.x, e = 1e-3;
  float show = uFade * smoothstep(0., .1, (uNow - aSpan.x) / span) * smoothstep(0., .1, (aSpan.y - uNow) / span); if (show < .004 || aSpan.z == uSkip) return;
  vec4 a = lens((aA.xyz - uEye) * uScale), b = lens((aB.xyz - uEye) * uScale); if (a.w < e && b.w < e) return;
  float ta = 0., tb = 1.; if (a.w < e) ta = (e - a.w) / (b.w - a.w); if (b.w < e) tb = (e - a.w) / (b.w - a.w); vec4 A = mix(a, b, ta), B = mix(a, b, tb);
  vec2 pa = A.xy / A.w * uSizePx * .5, pb = B.xy / B.w * uSizePx * .5, d = pb - pa; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.);
  float end = float(gl_VertexID >> 1), side = float(gl_VertexID & 1) * 2. - 1., t = mix(ta, tb, end), wide = uWide * .5 + .75, w = end < .5 ? A.w : B.w;
  vec2 p = (end < .5 ? pa : pb) + vec2(-d.y, d.x) * side * wide;
  vShow = show; vAcross = side * wide; vAt = vec4((mix(aA.xyz, aB.xyz, t) - uEye) * uScale, 1.) / w; vWhen = vec2(mix(aA.w, aB.w, t), 1.) / w; gl_Position = vec4(p / (uSizePx * .5), 0., 1.);
}`;
const TRAIL_F = `${BEHIND}
in vec4 vAt; in vec2 vWhen; in float vAcross, vShow; uniform float uNow, uLasts, uWide; uniform vec3 uColor; out vec4 color;
void main() {
  if (hidden(vAt.xyz / vAt.w)) discard; float since = uNow - vWhen.x / vWhen.y; // hours since it was here
  float a = (since < 0. ? .10 : .10 + .80 * exp(-since / uLasts)) * vShow * (1. - smoothstep(uWide * .5 - .6, uWide * .5 + .7, abs(vAcross)));
  if (a < .004) discard; color = vec4(uColor * a, a);
}`;

const DOT_V = `${LENS}${BEHIND}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aLook; uniform float uPx; out vec4 vC; out float vFlash;
void main() {
  gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vC = vec4(0.); vFlash = 0.; if (aLook.a < .004 || hidden(aAt.xyz)) return;
  gl_Position = lens(aAt.xyz); gl_PointSize = abs(aAt.w) * uPx; vC = aLook; vFlash = step(aAt.w, 0.);
}`;
// A dot takes up the middle third, and its glow the rest. A flash is all glow.
const DOT_F = `in vec4 vC; in float vFlash; out vec4 color;
void main() {
  float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard; float solid, glow;
  if (vFlash > .5) { solid = exp(-r * r * 90.); glow = pow(1. - r, 4.) * .9 + .25 * exp(-r * r * 14.); }
  else { solid = 1. - smoothstep(.26, .36, r); glow = pow(1. - r, 2.4) * .5; }
  color = vec4(mix(vC.rgb, vec3(1.), solid * vFlash) * min(1., solid + glow) * vC.a, solid * vC.a);
}`;

/** How many dots there can be. */
const MOST = 256;

export function flybys(gl) {
  const trail = program(gl, TRAIL_V, TRAIL_F),
    dot = program(gl, DOT_V, DOT_F),
    lines = gl.createVertexArray(),
    lineBuffer = gl.createBuffer(),
    dots = gl.createVertexArray(),
    dotBuffer = gl.createBuffer();
  let n = 0;
  gl.bindVertexArray(lines);
  gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
  for (const [i, count, at] of [
    [0, 4, 0],
    [1, 4, 16],
    [2, 3, 32],
  ]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, count, gl.FLOAT, false, 44, at);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(dots);
  gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, MOST * 32, gl.DYNAMIC_DRAW);
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
  }
  gl.bindVertexArray(null);
  return {
    /** Eleven numbers for each piece of a path: from where and when to where and when, when the whole path begins and ends, and whose it is. */
    set(data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      n = data.length / 11;
    },
    /** `eye` is where we are, in km from the middle of the Earth, `now` the hour, and `lasts` how many hours a trail stays bright. */
    trails(f, { eye, now, lasts, color, fade, skip = -1 }) {
      if (!n || fade < 0.004) return;
      trail.use({
        ...f.view,
        uBall: f.hide,
        uEye: eye,
        uSizePx: [f.px.w, f.px.h],
        uScale: f.scale,
        uNow: now,
        uLasts: lasts,
        uWide: 1.5 * f.px.ratio,
        uColor: color,
        uFade: fade,
        uSkip: skip,
      });
      gl.bindVertexArray(lines);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
    /** Eight numbers for each: where it is, from the eye, how wide it is with its glow, in CSS pixels, and its color. Less than zero wide is a flash. */
    dots(f, list) {
      const count = Math.min(MOST, list.length / 8);
      if (!count) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, dotBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list), 0, count * 8);
      dot.use({ ...f.view, uBall: f.hide, uPx: f.px.ratio });
      gl.bindVertexArray(dots);
      gl.drawArrays(gl.POINTS, 0, count);
    },
  };
}
