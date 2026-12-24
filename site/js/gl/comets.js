// Comets. One from close by has a head, a tail of dust and a tail of gas. The dust is drawn as bands, each of what came off in the same days:
// where they lie is worked out for every size of grain (see comets.js). They are laid over each other on a sheet of their own that keeps the
// faintest light, and only then put into the picture, the way a long exposure would show them. From farther off, a comet is one small streak.
import { program } from './core.js';
import { BEHIND, LENS, NOISE } from './shared.js';
import { BANDS, GRAINS } from '../comets.js';

const DUST_V = `${LENS}${BEHIND}
uniform sampler2D uDust;                       // how far the dust is from the head, in millions of km, and its part of the light: a column for each size, a row for each day
uniform vec3 uAt, uSunward; uniform float uMega; // the head, from the eye; the way to the Sun, in millions of km; how long a million km is in the picture
uniform vec2 uSizePx; uniform float uLit, uSoft; out float vGlow, vAcross;
vec4 grain(int i, int j) { return texelFetch(uDust, ivec2(clamp(i, 0, ${GRAINS - 1}), clamp(j, 0, ${BANDS - 1})), 0); }
vec4 at(int i, int j) { return lens(uAt + grain(i, j).xyz * uMega); }
vec2 px(vec4 c) { return c.xy / c.w * uSizePx * .5; }
void main() {
  int j = gl_InstanceID, i = gl_VertexID >> 1; float side = float(gl_VertexID & 1) * 2. - 1.; vec4 here = grain(i, j);
  gl_Position = vec4(2., 2., 0., 1.); vGlow = -30.; vAcross = 0.;
  vec4 c = at(i, j), a = at(i - 1, j), b = at(i + 1, j), o = at(i, j + 1), n = at(i, j - 1); if (min(min(c.w, min(a.w, b.w)), min(o.w, n.w)) < 1e-6) return;
  vec2 p = px(c), way = px(b) - px(a); float run = length(way); vec2 along = run > 1e-3 ? way / run : vec2(1., 0.), across = vec2(-along.y, along.x);
  float mega = uSizePx.y * .5 * uLens.y / c.w * uMega;                                             // how many pixels a million km is there
  float apart = abs(dot(px(o) - px(n), across)) * (j == 0 || j == ${BANDS - 1} ? 1. : .5), lies = run * (i == 0 || i == ${GRAINS - 1} ? 1. : .5);
  // The dust left the head a little to every side. That keeps the tail from being as thin as paper when we see it from its edge.
  float loose = .0125 * sqrt(length(here.xyz) * sqrt(length(uSunward)) ) * mega, wide = sqrt(apart * apart * .5 + loose * loose + uSoft * uSoft);
  vGlow = hidden(uAt + here.xyz * uMega) ? -30. : log(max(1e-13, uLit * here.w * mega * mega / (max(lies, .4 * uSoft) * wide * 2.5066)));
  vAcross = side * 2.6; gl_Position = vec4((p + across * side * wide * 2.6) / (uSizePx * .5), 0., 1.);
}`;
const DUST_F = `in float vGlow, vAcross; uniform vec3 uColor; out vec4 light;
void main() { light = vec4(uColor * exp(vGlow - vAcross * vAcross * .5), 0.); }`;

/** The tail of gas: straight, blue, and full of streaks that the wind from the Sun drags along. */
const GAS_V = `${LENS}${BEHIND}
uniform vec3 uAt, uTail; uniform vec2 uSizePx; uniform float uOpen, uNarrow, uLeast; out vec2 vWhere; out float vShow;
void main() {
  float s = float(gl_VertexID >> 1) / 24., side = float(gl_VertexID & 1) * 2. - 1.; s *= s;
  gl_Position = vec4(2., 2., 0., 1.); vWhere = vec2(0.); vShow = 0.;
  vec3 p = uAt + uTail * s; vec4 c = lens(p), a = lens(uAt + uTail * max(0., s - .02)), b = lens(uAt + uTail * (s + .02)); if (min(c.w, min(a.w, b.w)) < 1e-6) return;
  vec2 way = (b.xy / b.w - a.xy / a.w) * uSizePx; float run = length(way); vec2 along = run > 1e-4 ? way / run : vec2(1., 0.);
  float wide = max(uLeast, length(uTail) * (uNarrow + uOpen * s) * uLens.y * uSizePx.y * .5 / c.w);
  vWhere = vec2(s, side); vShow = hidden(p) ? 0. : 1.; gl_Position = vec4((c.xy / c.w * uSizePx * .5 + vec2(-along.y, along.x) * side * wide) / (uSizePx * .5), 0., 1.);
}`;
const GAS_F = `${NOISE}
in vec2 vWhere; in float vShow; uniform vec3 uColor; uniform float uLit, uFlow, uSeed; out vec4 light;
void main() {
  float s = vWhere.x, x = vWhere.y, t = s * 7. - uFlow, y = x + ((noise(vec3(t * .55, uSeed, 3.)) - .5) * .5 + (noise(vec3(t * 2.3, uSeed, 7.)) - .5) * .13) * smoothstep(0., .5, s);
  // Rays leave the head side by side, and fold together farther out. Knots of gas travel along them.
  float broad = noise(vec3(y * 4., t * .22, uSeed + 4.)), rays = noise(vec3(y * 13., t * .16, uSeed + 9.)), fine = noise(vec3(y * 37., t * .22, uSeed));
  float bundle = .25 + 1.1 * broad * broad + .9 * pow(rays, 3.) + .5 * pow(fine, 3.), knots = .45 + 1.1 * noise(vec3(y * 3., t * 1.9, uSeed + 5.));
  float body = exp(-y * y * 6.), core = exp(-y * y * 70.) * exp(-s * 5.) * 1.4;
  light = vec4(uColor * uLit * vShow * (body * bundle * knots + core) * exp(-s * 2.6) * (1. - smoothstep(.6, 1., s)) * (1. - smoothstep(.7, 1., abs(x))), 0.);
}`;

/**
 * The head. The gas glows green in a ball around it. The dust flies toward the Sun like water from a fountain, is turned back by its light, and
 * so has a round front with an open end behind.
 */
const HEAD_V = `${LENS}${BEHIND}
uniform vec3 uAt; uniform vec2 uSizePx; uniform float uWide; out vec2 vP;
void main() {
  vP = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; gl_Position = vec4(2., 2., 0., 1.); vec4 c = lens(uAt); if (c.w < 1e-6 || hidden(uAt)) return;
  gl_Position = vec4(c.xy / c.w + vP * uWide / (uSizePx * .5), 0., 1.);
}`;
const HEAD_F = `in vec2 vP; uniform vec2 uFront; uniform vec3 uGas, uDustColor; uniform float uGreen, uPale, uCore; out vec4 light;
void main() {
  float r = length(vP); if (r > 1.) discard; float edge = (1. - r) * (1. - r), shell = max(0., r + dot(vP, uFront) * .8) / .30;
  float dust = .012 / (r * r + .0008) * exp(-shell * shell) * edge, gas = .016 / (r + .012) * exp(-r * 3.2) * edge, core = 6. * exp(-r * r / (uCore * uCore));
  light = vec4(uDustColor * dust * uPale + uGas * gas * uGreen + vec3(1., .97, .9) * core * max(uPale, uGreen), 0.);
}`;

/** From the sheet into the picture: ten times as much light is only a step brighter, so that the end of the tail and the head can both be seen. */
const SHOW_V = `out vec2 vAt; void main() { vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }`;
const SHOW_F = `in vec2 vAt; uniform sampler2D uSheet; uniform float uFade, uDeep; out vec4 color;
void main() {
  vec3 c = texture(uSheet, vAt).rgb; float top = max(c.r, max(c.g, c.b)); if (top < 1e-5) discard;
  float seen = log(1. + uDeep * top) / log(1. + uDeep), over = clamp((seen - .55) / .45, 0., 1.); vec3 hue = mix(c / top, vec3(1.), over * over * .85);
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  color = vec4(max(vec3(0.), hue * min(1., seen) * uFade + grain / 255.), 0.);
}`;

/** Many of them at once: a dot, and a streak away from the Sun that gets wider and fainter. */
const MANY_V = `${LENS}${BEHIND}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aTail; layout(location=2) in vec4 aLook; // from the eye, and how wide its dot is in pixels; the way and length of its tail; its color
uniform vec2 uSizePx; out vec2 vP; out vec4 vC; flat out float vLong;
void main() {
  gl_Position = vec4(2., 2., 0., 1.); vP = vec2(0.); vC = vec4(0.); vLong = 0.; if (aLook.a < .004) return; vec4 c = lens(aAt.xyz), t = lens(aAt.xyz + aTail.xyz); if (min(c.w, t.w) < 1e-6 || hidden(aAt.xyz)) return;
  vec2 p = c.xy / c.w * uSizePx * .5, way = t.xy / t.w * uSizePx * .5 - p; float run = length(way), r = aAt.w; vec2 along = run > 1e-3 ? way / run : vec2(1., 0.);
  vP = vec2(float(gl_VertexID >> 1) * (run + 2. * r) - r, (float(gl_VertexID & 1) * 2. - 1.) * (r + run * .10)); vLong = run; vC = vec4(aLook.rgb, aLook.a); vP /= r;
  gl_Position = vec4((p + (along * vP.x + vec2(-along.y, along.x) * vP.y) * r) / (uSizePx * .5), 0., 1.); vLong /= r;
}`;
const MANY_F = `in vec2 vP; in vec4 vC; flat in float vLong; uniform vec3 uTailColor; out vec4 color;
void main() {
  float r = length(vP), solid = 1. - smoothstep(.24, .34, r), glow = pow(max(0., 1. - r), 2.2) * .55;
  float s = clamp(vP.x / max(vLong, .01), 0., 1.), wide = .20 + vLong * .055 * s, tail = vP.x > 0. ? exp(-vP.y * vP.y / (wide * wide)) * pow(1. - s, 1.4) * .95 * smoothstep(.3, 1.6, vLong) : 0.;
  color = vec4((vC.rgb * (solid + glow) + mix(vC.rgb, uTailColor, .7) * tail * (1. - solid)) * vC.a, solid * vC.a);
}`;
/** How many of them there can be. */
export const MOST = 2048;

export function comets(gl) {
  const dust = program(gl, DUST_V, DUST_F),
    gas = program(gl, GAS_V, GAS_F),
    head = program(gl, HEAD_V, HEAD_F),
    show = program(gl, SHOW_V, SHOW_F),
    many = program(gl, MANY_V, MANY_F),
    grid = gl.createTexture(),
    all = gl.createVertexArray(),
    buffer = gl.createBuffer(),
    // Nearly every computer can add up light in fractions. One that can't loses the faintest parts of the tail.
    deep = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  gl.bindTexture(gl.TEXTURE_2D, grid);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, GRAINS, BANDS, 0, gl.RGBA, gl.FLOAT, null);
  shape(gl.NEAREST);
  gl.bindVertexArray(all);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, MOST * 48, gl.DYNAMIC_DRAW);
  for (const i of [0, 1, 2]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  let sheet = null;

  function shape(filter) {
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, filter);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  }
  function strips(n, count) {
    gl.bindVertexArray(gl.empty);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, n, count);
  }
  /** Everything here is soft, so on a fine screen the sheet can have half as many pixels each way. */
  function sheetFor({ px }) {
    const part = px.ratio >= 1.5 ? 0.5 : 1,
      [w, h] = [Math.ceil(px.w * part), Math.ceil(px.h * part)];
    if (sheet?.w === w && sheet.h === h) return sheet;
    if (!sheet) sheet = { picture: gl.createTexture(), frame: gl.createFramebuffer() };
    Object.assign(sheet, { w, h, part, size: [px.w * part, px.h * part] });
    gl.bindTexture(gl.TEXTURE_2D, sheet.picture);
    if (deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    shape(gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet.picture, 0);
    return sheet;
  }
  return {
    /** Where the dust is and how it shines, as worked out by dustOf. */
    setDust(data) {
      gl.bindTexture(gl.TEXTURE_2D, grid);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRAINS, BANDS, gl.RGBA, gl.FLOAT, data);
    },
    /**
     * One comet with all it has. `at` is its head, from the eye, and `mega` how long a million km is in the picture. `sunward` is the way to the
     * Sun in millions of km, and `front` the same way in the picture. `dust` is how bright all of the dust is, and `gas` the other tail:
     * its way and length, how bright it is, and how far its streaks have moved. `wide` is the radius of the head in CSS pixels.
     */
    draw(f, { at, mega, sunward, front, dust: lit, tail, gas: glow, flow = 0, seed = 0, wide, core = 1.5, green, pale, fade = 1, depth = 300, hide = f.hide }) {
      const s = sheetFor(f),
        soft = f.px.ratio * s.part,
        eye = { ...f.view, uBall: hide, uAt: at, uSizePx: s.size };
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.frame);
      gl.viewport(0, 0, s.w, s.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (lit > 0) {
        dust.use({ ...eye, uDust: grid, uSunward: sunward, uMega: mega, uLit: lit, uSoft: 1.1 * soft, uColor: [1, 0.87, 0.68] });
        strips(GRAINS * 2, BANDS);
      }
      if (glow > 0) {
        gas.use({ ...eye, uTail: tail, uNarrow: 0.004, uOpen: 0.075, uLeast: 2.5 * soft, uLit: glow, uFlow: flow, uSeed: seed, uColor: [0.3, 0.52, 1] });
        strips(50, 1);
      }
      head.use({ ...eye, uWide: wide * soft, uFront: front, uGreen: green, uPale: pale, uCore: core / wide, uGas: [0.3, 1, 0.58], uDustColor: [1, 0.9, 0.74] });
      strips(4, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, f.px.w, f.px.h);
      gl.clearColor(0, 0, 0, 1);
      show.use({ uSheet: s.picture, uFade: fade, uDeep: depth });
      strips(4, 1);
    },
    /** Twelve numbers for each: where it is, from the eye, how wide its dot is in pixels, the way and the length of its tail, one more, and its color. */
    many(f, data, count, color) {
      if (!count) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, Math.min(MOST, count) * 12);
      many.use({ ...f.view, uBall: f.hide, uSizePx: [f.px.w, f.px.h], uTailColor: color });
      gl.bindVertexArray(all);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(MOST, count));
    },
    /** Lets go of the sheet when no comet is close by. */
    tidy() {
      if (!sheet) return;
      gl.deleteTexture(sheet.picture);
      gl.deleteFramebuffer(sheet.frame);
      sheet = null;
    },
  };
}
