// Clouds near the ground, from below, from within and from above. Each line of sight is followed through the layer in which they float, with long steps through clear air and short ones where there is
// cloud, and there it is worked out how much sunlight gets that far. How high they are and how much of the sky they cover comes from the weather of the day. Where each one is, is made up.
import { program } from './core.js';
import { FILM } from './shared.js';
import { ACROSS, MIDDLE, SIZES, SPREAD } from '../cloud.js';

/** How many dots across the map of them is, and a block of what they are made of, heaps on heaps. */
const SIDE = 1024,
  BLOCK = 64;
const V = 'out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }';
/** The same as cloudAt() in ../cloud.js. */
const MAP_F = `
in vec2 vAt; out vec4 color; uniform sampler2D uNoise;
float dots(vec2 at, float n, float more) {
  vec2 p = at * n, i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); vec4 v;
  for (int k = 0; k < 4; k++) { vec2 q = mod(i + vec2(k & 1, k >> 1), n) + more; v[k] = texelFetch(uNoise, ivec2(q), 0).r; } return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}
void main() {
  float n = ${SIZES.map(([n, much, from]) => `dots(vAt, ${n}., ${from}.) * float(${much})`).join(' + ')};
  color = vec4(1. / (1. + exp(-1.702 * (n - ${MIDDLE}) / ${SPREAD})), 0., 0., 1.);
}`;
const BLOCK_F = `
in vec2 vAt; out vec4 color; uniform float uAt;
vec3 dice(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float heaps(vec3 p, float n) {
  p *= n; vec3 i = floor(p), f = p - i; float near = 9.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 o = vec3(x, y, z), d = o + dice(mod(i + o, n) + n) - f; near = min(near, dot(d, d)); } return 1. - min(1., sqrt(near));
}
void main() { vec3 p = vec3(vAt, uAt); color = vec4(heaps(p, 4.) * .55 + heaps(p, 8.) * .29 + heaps(p, 16.) * .16, 0., 0., 1.); }`;

/** Where there are clouds, for a painter of the ground as well: \`g\` is a spot over the ground in meters. More than 0 is under a cloud, and the more, the farther in. */
export const COVER = `
uniform sampler2D uCover; uniform vec4 uCloudy; // how much of the sky they cover, from 0 to 1, how wide the map of them is, in meters, and by how much the wind has moved them
float cloudOver(vec2 g, float blur) { return textureLod(uCover, (g + uCloudy.zw) / uCloudy.y, blur).r - (1. - uCloudy.x); }`;

const F = `precision highp sampler3D; ${FILM}${COVER}
in vec2 vAt; out vec4 color;
uniform sampler3D uHeaps; uniform mat3 uView; uniform vec2 uLens, uShift, uSlab, uOver; uniform mat2 uLies; // the slab goes from so many meters above the ground up to so many
uniform float uHigh, uFar, uFine, uFlat; uniform int uSteps; uniform vec3 uSun, uSunlight, uSky, uBelow, uHaze;
const float R = 6371e3, THICK = .024;
/** How far it is along the way until it is so high up: the first time, or the second. \`b\` is how steeply the way goes up, and the ground bends away below it. Less than 0 if never. */
float upTo(float b, float y, bool second) {
  float a = (1. - b * b) / (2. * R), c = uHigh - y, d = b * b - 4. * a * c; if (d < 0.) return -1.; d = sqrt(d);
  float near = b < 0. ? (-b + d) / (2. * a) : 2. * c / (-b - d), far = b < 0. ? 2. * c / (-b + d) : (-b - d) / (2. * a), low = min(near, far), high = max(near, far);
  return second || low < 0. ? high : low;
}
/** How high a cloud towers over a spot that is so far in, as a share of the layer. */
float towers(float in_) { return mix(.20 + .80 * smoothstep(0., .42, in_), .70 + .30 * in_, uFlat); }
/** How much cloud there is, from 0 to 1, without the heaps: flat at the base, and round at the top and the sides. */
float bulk(float in_, float up) { float top = towers(in_); return smoothstep(0., .06, up) * smoothstep(top, top * .45, up) * smoothstep(0., mix(.26, .02, uFlat), in_); }
void main() {
  vec3 v = normalize(transpose(uView) * vec3((vAt * 2. - 1. - uShift) / uLens, -1.)); float b = v.y, from, to; bool falls = b < 0. && upTo(b, 0., false) >= 0.; color = vec4(0.);
  if (uHigh < uSlab.x) { if (falls) return; from = upTo(b, uSlab.x, true); to = upTo(b, uSlab.y, true); }
  else if (uHigh > uSlab.y) { if (b >= 0.) return; from = upTo(b, uSlab.y, false); if (from < 0.) return; to = upTo(b, uSlab.x, false); if (to < 0.) to = upTo(b, uSlab.y, true); }
  else { from = 0.; float down = b < 0. ? upTo(b, uSlab.x, false) : -1.; to = down >= 0. ? down : upTo(b, uSlab.y, true); }
  to = min(to, uFar * 3.5); if (to <= from) return;
  vec2 way = uLies * v.xz, sunny = uLies * uSun.xz; float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), left = 1., turn = dot(v, uSun), deep_ = uSlab.y - uSlab.x, wide = uCloudy.y / ${ACROSS}.; vec3 light = vec3(0.); float mist = 0.;
  // Light goes on through a cloud mostly the way it came, so its edges shine when the Sun is behind them.
  float ahead = .16 / pow(1.36 - 1.2 * turn, 1.5) + .86, t = from + grain * (14. + from * uFine * 2.);
  for (int i = 0; i < uSteps && t < to; i++) {
    float h = uHigh + t * b + t * t * (1. - b * b) / (2. * R), up = (h - uSlab.x) / deep_, dot_ = t * uFine, short_ = 14. + dot_ * 2.2; vec2 g = uOver + way * t; float in_ = cloudOver(g, log2(max(1., dot_ * ${SIDE}. / uCloudy.y))), much = in_ > 0. && up > 0. ? bulk(in_, up) : 0.;
    if (much <= 0.) { t += max(short_, .55 * max(-in_ * wide * .55, (up - towers(max(in_, 0.) + .06)) * deep_)); continue; } // nothing here: how far away is the next one at least?
    vec3 p = vec3(g, h * 1.15); float fine = log2(max(1., dot_ * ${BLOCK}. / 820.)), heaps = smoothstep(.30, .82, textureLod(uHeaps, p / 1150., fine - .5).r) * .56 + smoothstep(.30, .82, textureLod(uHeaps, p / 310. + .37, fine + 1.4).r) * .29 + smoothstep(.30, .82, textureLod(uHeaps, p / 88. + .71, fine + 3.2).r) * .15;
    much = clamp((much - (1. - heaps) * mix(1.05, .5, uFlat)) / .22, 0., 1.);
    if (much <= .01) { t += short_; continue; }
    float deep = 0.; for (int s = 0; s < 3; s++) { float off = s == 0 ? 40. : s == 1 ? 130. : 340., q = up + uSun.y * off / deep_, there = cloudOver(g + sunny * off, 0.); deep += (there > 0. && q < 1. ? bulk(there, q) : 0.) * (s == 0 ? 60. : s == 1 ? 130. : 260.); }
    float sun = exp(-THICK * deep * .5) * .66 + exp(-THICK * deep * .10) * .34; vec3 c = uSunlight * sun * ahead * (.8 + .2 * much) + mix(uBelow, uSky, smoothstep(0., .7, up)) * mix(.5, 1.1, heaps);
    float gone = left * (1. - exp(-THICK * much * short_)); light += c * gone; mist += t * gone; left -= gone; if (left < .012) break; t += short_ * (1. + .8 * (1. - left));
  }
  float all = 1. - left; if (all < .004) return; light /= all; mist /= all;
  // Far away there is more air in front of them than cloud.
  float clear = exp(-mist / uFar); color = vec4(film(mix(uHaze, light, clear)), 1.) * min(1., all * 1.02) * smoothstep(.03, .30, clear);
}`;
/** On the way to the screen, the dots melt into each other, and so do the steps. */
const SHOW = `in vec2 vAt; out vec4 color; uniform sampler2D uSheet; uniform vec2 uDot; uniform float uFade;
void main() { vec4 sum = texture(uSheet, vAt) * .25; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; sum += (texture(uSheet, vAt + o * uDot * .9) + texture(uSheet, vAt + vec2(o.x + o.y, o.y - o.x) * uDot * .62)) * .09375; } color = sum * uFade; }`;

export function clouds(gl) {
  let look = null,
    show = null,
    sheet = null,
    made = null;
  /** The map and the block, made once. */
  function make() {
    if (made) return made;
    const frame = gl.createFramebuffer(),
      cover = gl.createTexture(),
      heaps = gl.createTexture(),
      a = program(gl, V, MAP_F),
      b = program(gl, V, BLOCK_F);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(gl.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.bindTexture(gl.TEXTURE_2D, cover);
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(SIDE) + 1, gl.RGB10_A2, SIDE, SIDE);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cover, 0);
    gl.viewport(0, 0, SIDE, SIDE);
    a.use({ uNoise: gl.noise });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindTexture(gl.TEXTURE_2D, cover);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_3D, heaps);
    gl.texStorage3D(gl.TEXTURE_3D, Math.log2(BLOCK) + 1, gl.R8, BLOCK, BLOCK, BLOCK);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.viewport(0, 0, BLOCK, BLOCK);
    for (let i = 0; i < BLOCK; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, heaps, 0, i);
      b.use({ uAt: (i + 0.5) / BLOCK });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindTexture(gl.TEXTURE_3D, heaps);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.enable(gl.BLEND);
    for (const p of [a, b]) gl.deleteProgram(p.p);
    return (made = { cover, heaps });
  }
  /** They are soft, so half as many dots will do each way. */
  function sheetFor(w, h) {
    if (sheet?.w === w && sheet.h === h) return sheet;
    if (sheet) gl.deleteTexture(sheet.map);
    sheet = { w, h, map: gl.createTexture(), frame: sheet?.frame ?? gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, sheet.map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet.map, 0);
    return sheet;
  }
  return {
    /** What a painter of the ground needs to know, see COVER above. */
    over: ({ cover, wide, moved }) => ({ uCover: make().cover, uCloudy: [cover, wide * ACROSS, ...moved] }),
    /**
     * `low` and `top` are how high the layer begins and ends above the ground, `high` how high the eye is, both in meters, and `over` where that is over the ground. `cover` is how much of the sky they
     * take up, from 0 to 1, `wide` how large each is, and `moved` how far the wind has carried them. `lies` turns across and toward us into the two ways that `over` is counted in.
     */
    draw(f, { low, top, high, over, cover, wide, moved, lies, sun, light, sky, below, haze, far, fine, fade = 1 }) {
      const { cover: map, heaps } = make();
      look ??= program(gl, V, F);
      show ??= program(gl, V, SHOW);
      const { w, h } = f.px,
        on = sheetFor(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, on.frame);
      gl.viewport(0, 0, on.w, on.h);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(gl.empty);
      look.use({
        ...f.view,
        uCover: map,
        uHeaps: heaps,
        uSlab: [low, top],
        uHigh: high,
        uOver: over,
        uCloudy: [cover, wide * ACROSS, ...moved],
        uFlat: Math.min(1, Math.max(0, (cover - 0.7) / 0.25)),
        uLies: lies,
        uFine: fine * 2,
        uSteps: Math.round(72 * Math.min(1.5, Math.max(0.6, f.quality))),
        uFar: far,
        uSun: sun,
        uSunlight: light,
        uSky: sky,
        uBelow: below,
        uHaze: haze,
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      show.use({ uSheet: on.map, uDot: [1 / on.w, 1 / on.h], uFade: fade });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
