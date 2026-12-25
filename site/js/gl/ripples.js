// A gravitational wave on its way through the Earth. Straight strings run along its way, and rings stand across it. The wave pushes both aside, more the farther
// they are from the middle, and so it does with the Earth: that is drawn as always on a sheet of its own first, and then put back bent.
import { program } from './core.js';
import { LENS } from './shared.js';
import { facing } from './ball.js';
import { len } from '../math.js';

/**
 * Lengths are counted in radii of the Earth here, along two axes across the way of the wave and one along it, which are the rows of uWay. The wave comes as
 * a table: both of its parts, how strong it is, and how long one turn of it is. uTable has when that begins (in seconds), how many numbers there are for each
 * second, how many in a row, and how many in all. uNow is how long ago the strongest moment went through the middle of the Earth.
 */
const WAVE = `
uniform sampler2D uWave; uniform vec4 uTable; uniform float uNow, uMuch; uniform mat3 uWay;
const float SLOW = .02125197; // seconds that light needs for one radius of the Earth
vec4 waveAt(float s) {
  float i = clamp((uNow - s * SLOW - uTable.x) * uTable.y, 0., uTable.w - 1.01), a = floor(i); int k = int(a), n = int(uTable.z + .5);
  return mix(texelFetch(uWave, ivec2(k % n, k / n), 0), texelFetch(uWave, ivec2((k + 1) % n, (k + 1) / n), 0), i - a);
}
/** Where a point across the way goes, and where one has come from. */
vec2 bent(vec2 p, vec2 h) { h *= uMuch; return p + vec2(h.x * p.x + h.y * p.y, h.y * p.x - h.x * p.y); }
vec2 straight(vec2 p, vec2 h) { h *= uMuch; return vec2((1. - h.x) * p.x - h.y * p.y, (1. + h.x) * p.y - h.y * p.x) / (1. - dot(h, h)); }`;

const STRING_V = `${LENS}${WAVE}
/** A string: where it runs across the way, and how bright it is. A ring: how far along, how wide, how bright, and 1. */
layout(location=0) in vec4 aLine;
uniform vec3 uAt, uFwd; uniform float uRadius, uReach, uSteps, uWidth; uniform vec2 uSizePx; out float vAcross, vStrong, vDeep, vBright, vIn;
vec3 on(float t, out float strong, out float in_) {
  vec3 p; if (aLine.w > .5) { float a = t * 6.28318531; p = vec3(aLine.y * cos(a), aLine.y * sin(a), aLine.x); } else p = vec3(aLine.xy, mix(-uReach, uReach, t));
  vec4 h = waveAt(p.z); strong = h.z; in_ = 1. - smoothstep(.985, 1.005, length(p)); p.xy = bent(p.xy, h.xy); return uAt + p * uWay * uRadius;
}
void main() {
  float t = float(gl_VertexID >> 1) / uSteps, side = float(gl_VertexID & 1) * 2. - 1., other, inside; vec3 p = on(t, vStrong, vIn);
  vec4 c = lens(p), a = lens(on(t - .5 / uSteps, other, inside)), b = lens(on(t + .5 / uSteps, other, inside));
  vec2 d = (b.xy / b.w - a.xy / a.w) * uSizePx; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.); float wide = uWidth * .5 + .75;
  c.xy += vec2(-d.y, d.x) * side * wide / (uSizePx * .5) * c.w; gl_Position = c;
  vAcross = side * wide; vDeep = dot(p - uAt, uFwd) / uRadius; float from = abs(aLine.w > .5 ? aLine.x : mix(-uReach, uReach, t)) / uReach; vBright = aLine.z * (1. - smoothstep(.72, 1., from));
}`;
const STRING_F = `in float vAcross, vStrong, vDeep, vBright, vIn; out vec4 color; uniform vec3 uCalm, uMoved; uniform float uWidth, uFade, uSide, uInside, uQuiet, uBack;
void main() {
  if (vDeep * uSide > 0.) discard; float s = sqrt(vStrong), a = uFade * vBright * mix(uQuiet, 1., s) * (1. - smoothstep(uWidth * .5 - .6, uWidth * .5 + .7, abs(vAcross)));
  a *= mix(1., uBack, smoothstep(-1.4, 1.4, vDeep)) * mix(1., uInside, vIn); if (a < .003) discard; color = vec4(mix(uCalm, uMoved, s) * a, a * .85);
}`;

const BENT_V = `${LENS} uniform vec3 uAt, uX, uY; uniform float uRadius, uWide; out vec3 vRay;
void main() { vec2 q = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uWide; vRay = uAt + (uX * q.x + uY * q.y) * uRadius; gl_Position = lens(vRay); }`;
/**
 * The way of our line of sight through the bent Earth, step by step until it is inside. Then find where that ground is as long as nothing bends it, and take its
 * color from the sheet. Light falls on the new slopes as it would. Turns of the wave that are shorter than a few steps are left out.
 */
const BENT_F = `in vec3 vRay; out vec4 color;${LENS}${WAVE}
uniform sampler2D uSheet; uniform vec3 uAt, uSun; uniform float uRadius, uSteps;
vec2 q; vec4 h;
float shown(float turn) { float step_ = 2. * (1.05 + uMuch) / uSteps; return smoothstep(2.5 * step_, 6. * step_, turn); }
float outside(vec3 p) { h = waveAt(p.z); h.xy *= shown(h.w); q = straight(p.xy, h.xy); return dot(q, q) + p.z * p.z - 1.; }
void main() {
  vec3 o = uWay * -uAt / uRadius, d = normalize(uWay * vRay); float mid = -dot(o, d), miss = dot(o, o) - mid * mid, big = 1.05 + uMuch; if (miss > big * big) discard;
  float w = sqrt(big * big - miss), t = max(mid - w, 0.), last = t, least = 1e9, near = mid; bool hit = false; float step_ = 2. * (1.05 + uMuch) / uSteps, count = 2. * w / step_ + 1.;
  for (float i = 0.; i <= count; i++) { float v = outside(o + d * t); if (v < least) { least = v; near = t; } if (v <= 0.) { hit = true; break; } last = t; t += step_; }
  if (hit) for (int i = 0; i < 7; i++) { float m = (last + t) * .5; if (outside(o + d * m) <= 0.) t = m; else last = m; } else t = near;
  vec3 p = o + d * t; outside(p); vec3 was = vec3(q, p.z), eye = normalize(o); float far = length(o), rim = 1. / far + .012, light = 1.;
  if (hit) {
    was = normalize(was);
    // Some ground comes into view that the sheet doesn't have, from just behind the edge. The edge will do for it.
    float up = dot(was, eye); if (up < rim) was = eye * rim + normalize(was - eye * up) * sqrt(1. - rim * rim);
    vec2 slope = (waveAt(p.z + .01).xy - waveAt(p.z - .01).xy) * 50. * uMuch * shown(h.w), m = vec2(slope.x * q.x + slope.y * q.y, slope.y * q.x - slope.x * q.y), g = straight(q, h.xy);
    vec3 n = normalize(vec3(g, p.z - dot(g, m))); light = mix(1., clamp((max(dot(n, uSun), 0.) + .16) / (max(dot(vec3(q, p.z), uSun), 0.) + .16), .4, 1.7), .75);
  }
  vec4 c = lens(uAt + was * uWay * uRadius); color = texture(uSheet, c.xy / c.w * .5 + .5); color.rgb *= light;
}`;

export function ripples(gl) {
  const line = program(gl, STRING_V, STRING_F),
    earth = program(gl, BENT_V, BENT_F),
    wave = gl.createTexture();
  let table = null, // the wave that is in there
    sheet = null;
  function sheetFor(w, h) {
    if (sheet?.w === w && sheet.h === h) return sheet;
    if (sheet) gl.deleteTexture(sheet.map);
    sheet = { w, h, map: gl.createTexture(), frame: sheet?.frame ?? gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, sheet.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [key, value] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet.map, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return sheet;
  }
  const uniforms = ({ now, much, way }) => ({
    uWave: wave,
    uTable: [table.t0, 1 / table.step, table.across, table.across * table.down],
    uNow: now,
    uMuch: much,
    uWay: way,
  });
  return {
    /** Take another wave: see tableOf in ripples.js. */
    load(next) {
      if (table === next) return;
      table = next;
      gl.bindTexture(gl.TEXTURE_2D, wave);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, next.across, next.down, 0, gl.RGBA, gl.FLOAT, next.data);
      for (const key of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${key}`], gl.NEAREST); // tables of such numbers can't be blended by themselves
    },
    /** Lines that are drawn together: four numbers each, as in STRING_V. */
    make(lines) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 1);
      gl.bindVertexArray(null);
      return { vao, n: lines.length / 4 };
    },
    /**
     * `at` is the middle of the Earth and `radius` its size, `reach` how far the strings go both ways, in radii, and `steps` in how many pieces. `side` is 1 for what
     * is in front of the middle of the Earth, and -1 for what is behind it. `inside` is how much shows of what runs through the Earth, `quiet` of what doesn't move yet, and `back` of the far side.
     */
    lines(f, { vao, n }, state, { at, radius, reach, steps, side, width = 1.1, fade = 1, calm = [0.55, 0.7, 1], moved = [1, 1, 1], inside = 1, quiet = 0.3, back = 0.4 }) {
      line.use({
        ...f.view,
        ...uniforms(state),
        uAt: at,
        uFwd: f.fwd,
        uRadius: radius,
        uReach: reach,
        uSteps: steps,
        uWidth: width * f.px.ratio,
        uSizePx: [f.px.w, f.px.h],
        uCalm: calm,
        uMoved: moved,
        uFade: fade,
        uSide: side,
        uInside: inside,
        uQuiet: quiet,
        uBack: back,
      });
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (steps + 1), n);
    },
    /** Draw the Earth with `paint` first, and then bent by the wave. `sun` points at the Sun, along the same axes as the wave. */
    earth(f, { at, radius }, state, { sun, steps }, paint) {
      const { w, h } = f.px,
        to = sheetFor(w, h),
        big = 1.06 + state.much,
        near = (big * radius) / len(at),
        { uX, uY } = facing(at, f.right);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      paint();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      earth.use({ ...f.view, ...uniforms(state), uSheet: to.map, uAt: at, uX, uY, uRadius: radius, uWide: big / Math.sqrt(Math.max(1 - near * near, 0.02)), uSun: sun, uSteps: steps });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** The sheet is as large as the screen, so don't keep it when nobody looks. */
    free() {
      if (sheet) {
        gl.deleteTexture(sheet.map);
        gl.deleteFramebuffer(sheet.frame);
      }
      sheet = null;
    },
  };
}
