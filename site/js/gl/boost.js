// The sky ahead of a ship that is almost as fast as light. Every pixel looks up what is there on maps of the sky from home, and then in which light: straight ahead, heat and
// even microwaves swing so fast by now that eyes see them. See ../boost.js.
import { program } from './core.js';
import { MILKY_WAY } from './backdrop.js';
import { FILM } from './shared.js';
import { BEST, ROWS, THICK } from '../boost.js';

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;

/**
 * uTo is the way the ship goes, as the camera has it, and uAhead the same in the sky. uPush is how many times as fast light from straight ahead swings, and one over that.
 * uTone is what the eye does with all this light: one over how bright it is on average, how much of the difference between bright and dark is left, and how bright the average looks.
 */
const F = `
in vec2 vAt; out vec4 color;
uniform mat3 uView; uniform vec2 uLens, uShift; ${MILKY_WAY} ${FILM}
uniform vec3 uTo, uAhead, uTone; uniform vec2 uPush, uFrom, uAbove, uMoon; uniform float uDot, uLine, uFade, uMix, uDim, uPhoto, uWide;
uniform vec4 uRings, uShown; uniform sampler2D uDust, uTable, uDisc;
/** Like film(), but what is very bright turns white, as it does for eyes that are dazzled. */
vec3 screen(vec3 c) {
  c = max(c, 0.); float top = max(c.r, max(c.g, c.b)), grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  vec3 each = 1. - exp(-1.2 * c), together = c * (1. - exp(-1.2 * top)) / max(top, 1e-5);
  return pow(mix(together, each, .35 + .33 * smoothstep(.5, 2.5, top)), vec3(1. / 2.2)) + grain / 255.;
}
vec4 look(float row, float at) { return textureLod(uTable, vec2(((at - uFrom.x) / uFrom.y * (uWide - 1.) + .5) / uWide, (row + .5) / ${ROWS.length}.), 0.); }
void main() {
  vec3 p = vec3((vAt - uShift) / uLens, -1.); p = normalize(p);
  float along = dot(p, uTo); vec3 x = p - uTo * along; float n = length(x); x = n > 0. ? x / n : vec3(1., 0., 0.);
  // The tangent of half the angle from straight ahead: here, and on a map from home. Speed does nothing but multiply it.
  float here = n / max(1. + along, 1e-6), t = uPush.x * here, tt = t * t, at = log((uPush.x + uPush.y * tt) / (1. + tt)), by = exp(at);
  vec3 d = (uAhead * (1. - tt) + transpose(uView) * x * 2. * t) / (1. + tt), g = GALAXY * d;
  float b = asin(clamp(g.z, -1., 1.)), l = atan(g.y, g.x) / (2. * PI), fine = uDot * by, texel = float(textureSize(uDust, 0).x) / (2. * PI) * fine;
  float dust = pow(10., textureLod(uDust, vec2(.5 - l, .5 - b / PI), max(0., log2(max(texel, 1e-4)) - .2)).r * 4.6 - 2.4) * mix(uAbove.y, uAbove.x, smoothstep(-.06, .06, g.z));
  // Where light is squeezed twice or more, the photo of the Milky Way no longer shows what one sees: dust gets clear. From there on, the stars behind it are drawn.
  float past = smoothstep(.1, .6, at), thick = ${THICK.toFixed(4)} * pow(by, -1.6) * dust;
  vec3 photo = milkyWay(d, fine * (1. + 40. * past)), c = vec3(0.); vec4 one;
  one = look(0., at); c += one.rgb * exp(one.a) * dust;
  one = look(1., at); c += one.rgb * exp(one.a);
  one = look(2., at); c += one.rgb * exp(one.a);
  one = look(4., at); c += linear(photo * smoothstep(0., .16, max(photo.r, max(photo.g, photo.b)))) * one.rgb * exp(min(one.a, 20.)) * uPhoto * (1. - past);
  if (past > 0.) { one = look(3., at); c += one.rgb * exp(one.a + textureLod(uDisc, vec2(.5 - l, .5 - .5 * sign(b) * sqrt(abs(b) / (.5 * PI))), 0.).r) * (thick < 1e-3 ? 1. : (1. - exp(-thick)) / thick) * past; }
  float bright = max(dot(c, vec3(.2126, .7152, .0722)), 1e-30);
  c = mix(photo * uDim, screen(c / bright * uTone.z * pow(bright * uTone.x, uTone.y)), uMix);
  // The disc of the Big Bang is so bright that it shines past its edge.
  float edge = sqrt(max(uPush.x / 330. - 1., 0.)); if (edge > 0.) c += (1. - c) * vec3(1., .55, .24) * .3 * smoothstep(.8, 2.4, edge) * exp(-4. * max(t / edge - 1., 0.));
  // Circles: where the light is squeezed so many times, and a dashed one that is as wide as the full Moon. Like the words over the picture they are white and throw a shadow.
  vec4 off = abs(at - uRings) / max(fwidth(at), 1e-7) / uLine, on = (1. - smoothstep(.45, 1., off)) * uShown, dark = (1. - smoothstep(.5, 4., off)) * uShown;
  float far = abs(2. * atan(here) - uMoon.x) / uDot / uLine, dash = smoothstep(.2, .23, abs(fract(atan(x.y, x.x) * 7.639) - .5)) * uMoon.y,
    moon = (1. - smoothstep(.45, 1., far)) * dash, under = (1. - smoothstep(.5, 4., far)) * dash;
  c *= 1. - .5 * max(max(dark.x, dark.y), max(max(dark.z, dark.w), under)); c = mix(c, vec3(1.), max(max(on.x, on.y), max(max(on.z, on.w), moon)));
  color = vec4(c, 1.) * uFade;
}`;

/** The stars one by one: aPlace is where they are, in light-years from the Sun, and aLook how bright they look from there and how hot they are. */
const STAR_V = `
layout(location=0) in vec3 aPlace; layout(location=1) in vec2 aLook;
uniform mat3 uView; uniform vec2 uLens, uShift, uPush; uniform vec3 uTo, uAhead, uShip; uniform float uPx, uZoom, uFade; out vec3 vC; out float vCore;
/** The color of something so hot, the same as elsewhere on this page. See starColor in stars.js. */
vec3 hue(float kelvin) {
  float y = kelvin / 4600., red = ((2. - 2.32 * y + sqrt(1.1664 * y * y + 4.)) / (2. * y)) / .92, t = clamp((red + .3) / 1.9, 0., 1.);
  return t < .35 ? mix(vec3(.72, .84, 1.), vec3(1., .97, .88), t / .35) : mix(vec3(1., .97, .88), vec3(1., .74, .42), (t - .35) / .65);
}
void main() {
  vec3 to = aPlace - uShip; float away = length(to), seen = aLook.x + 2.17147 * log(away / length(aPlace)); to /= away;
  float along = dot(to, uAhead); vec3 x = to - uAhead * along; float n = length(x); x = n > 0. ? uView * (x / n) : vec3(1., 0., 0.);
  float home = n / max(1. + along, 1e-6), t = home * uPush.y, by = (uPush.x + uPush.y * home * home) / (1. + home * home);
  // Hot things look hotter ahead, and smaller.
  float warm = ${(14388 / BEST).toFixed(0)}. / aLook.y; seen -= 1.0857 * (log(exp(min(warm, 40.)) - 1.) - log(exp(min(warm / by, 40.)) - 1.) - 2. * log(by));
  vec3 p = (uTo * (1. - t * t) + x * 2. * t) / (1. + t * t), c = hue(aLook.y * by);
  float mag = max(seen - uZoom, -2.2), light = pow(10., -.4 * (mag - 4.5)), core = clamp(.70 * pow(light, .19), .80, 3.), reach = clamp(2.5 * pow(light, .47), core * 1.7 + .5, 30.);
  vC = mix(vec3(dot(c, vec3(.33))), c, 1.25) * min(1., pow(light, .56) * 1.1) * uFade; vCore = core / reach;
  gl_Position = max(vC.r, max(vC.g, vC.b)) < .012 ? vec4(2., 2., 0., 1.) : vec4(p.xy * uLens - uShift * p.z, 0., -p.z); gl_PointSize = 2. * reach * uPx;
}`;
const STAR_F = `in vec3 vC; in float vCore; out vec4 color;
void main() {
  float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard;
  float disc = exp(-pow(r / vCore, 2.) * 1.6), glow = pow(1. - r, 3.2) * .40 * (1. - vCore); vec3 c = mix(vC, vec3(max(vC.r, max(vC.g, vC.b))), disc * .55);
  color = vec4(c * disc + vC * glow, 0.);
}`;

export function ahead(gl) {
  const sky = program(gl, V, F),
    star = program(gl, STAR_V, STAR_F);
  return {
    sky(u) {
      sky.use(u);
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Five numbers a star: three for its place, then how bright it is and how hot. */
    keep(data) {
      const vao = gl.createVertexArray(),
        b = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      for (const [i, n, at] of [
        [0, 3, 0],
        [1, 2, 12],
      ]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 20, at);
      }
      gl.bindVertexArray(null);
      return { vao, b, n: data.length / 5 };
    },
    stars(field, u) {
      star.use(u);
      gl.bindVertexArray(field.vao);
      gl.drawArrays(gl.POINTS, 0, field.n);
    },
  };
}
