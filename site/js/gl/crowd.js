// Hundreds of thousands of galaxies, a dot each. Where many of them lie on top of each other there is far more light than a screen can show, and
// where there are few of them hardly any. So they are gathered first, in a picture that can count that far, and then developed like a photograph.
import { program } from './core.js';
import { LENS } from './shared.js';

const V = `${LENS}
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aLook; // where, and four numbers from 0 to 1: color, light, how crowded it is there, and size
uniform vec3 uFar, uNear; // where we are, in two parts, a round number and the rest, because a graphics card can't count finely that far out
uniform float uWide, uGain, uLeast, uFloor, uPx, uLong, uBold; uniform vec4 uSlab, uPick, uFlat, uGone, uLine; uniform float uLit; uniform vec2 uInside; uniform bool uPlain; out vec3 vC;
void main() {
  vec3 to = (aAt - uFar) - uNear; float away = max(length(to), 1e-9), k = uWide / away, light = .01 * pow(1600., aLook.y);
  // Those with many neighbors are brighter than they are, which is what makes the walls stand out from the voids
  float seen = sqrt(clamp(light, uFloor, 4.)) * mix(1., .28 + 2.3 * pow(aLook.z, 1.7), uBold), close = max(min(k * k, 7.), uLeast);
  // Only a slice of them, or more light for those in the place that is open: a ball, or a flat one
  float part = uInside.x > 0. ? mix(uInside.y, 1., 1. - smoothstep(uInside.x * .75, uInside.x, abs(dot(aAt, uSlab.xyz) - uSlab.w))) : 1.;
  float wide = aLook.w > 0. ? 1e-5 * pow(2e5, aLook.w) * .5 / away * uLong : 0., b = uGain * seen * close * part * (1. - smoothstep(1.2, 4.5, wide / uPx));
  if (uLit > 0.) { vec3 off = aAt - uPick.xyz; off += uFlat.xyz * dot(off, uFlat.xyz) * (uFlat.w - 1.); b *= mix(1., mix(.32, 1.9, 1. - smoothstep(.85, 1.15, length(off) / uPick.w)), uLit); }
  gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vC = vec3(0.);
  if (b < min(2e-4, uGain * .004) || distance(aAt, uGone.xyz) < uGone.w || length(cross(aAt, uLine.xyz)) < uLine.w * dot(aAt, uLine.xyz)) return;
  float grow = 1. + .55 * log2(1. + min(b, 12.)); gl_Position = lens(to); gl_PointSize = min(2.1 * grow, 9.) * uPx;
  vec3 hue = aLook.x < .5 ? mix(vec3(.3, .66, 1.), vec3(.92, .95, .98), aLook.x / .5) : mix(vec3(.92, .95, .98), vec3(1., .68, .3), (aLook.x - .5) / .5);
  vC = hue * b * (uPlain ? .4 : 1.) / (grow * grow) * (uPx > 1.4 ? 1. : 1.35);
}`;
const F = `in vec3 vC; out vec4 color; void main() { vec2 p = gl_PointCoord * 2. - 1.; color = vec4(vC * max(0., exp(-3.4 * dot(p, p)) - .033) * 1.9, 0.); }`;

/** Light spreads a little in every lens. Around bright places that makes a glow, taken here from smaller and smaller copies of the picture. */
const ALL = `out vec2 vAt; void main() { vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }`;
const DEVELOP = `in vec2 vAt; uniform sampler2D uLight; uniform vec2 uSize; uniform float uFade, uHue; out vec4 color;
vec3 soft(float level) { vec2 s = exp2(level) / uSize * .75; return .25 * (textureLod(uLight, vAt + s, level).rgb + textureLod(uLight, vAt - s, level).rgb + textureLod(uLight, vAt + vec2(s.x, -s.y), level).rgb + textureLod(uLight, vAt + vec2(-s.x, s.y), level).rgb); }
void main() {
  vec3 x = textureLod(uLight, vAt, 0.).rgb * .85 + soft(1.) * .34 + soft(2.) * .24 + soft(3.) * .16 + soft(4.4) * .1; x *= mix(.3, 1., smoothstep(0., .5, max(x.r, max(x.g, x.b)))); float top = max(x.r, max(x.g, x.b));
  if (top < 1e-4) discard;
  vec3 c = mix(1. - exp(-x), x * (1. - exp(-top)) / top, .6), gray = vec3(dot(c, vec3(.3, .55, .15))); c = max(vec3(0.), mix(gray, c, uHue)); float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  color = vec4((pow(c, vec3(1. / 1.75)) + (grain - .5) / 255.) * uFade, 0.);
}`;

export function crowd(gl) {
  let p = null,
    q = null,
    sheet = null; // the picture that counts far, or false if this graphics card can't draw into one
  /** Make one of the size of the screen. */
  function sheetFor(w, h) {
    if (sheet === false) return null;
    if (sheet?.w === w && sheet.h === h) return sheet;
    if (sheet) {
      gl.deleteTexture(sheet.map);
      gl.deleteFramebuffer(sheet.frame);
    }
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return (sheet = false) || null;
    sheet = { w, h, map: gl.createTexture(), frame: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, sheet.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), gl.RGBA16F, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet.map, 0);
    const whole = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (whole) return sheet;
    gl.deleteTexture(sheet.map);
    gl.deleteFramebuffer(sheet.frame);
    return (sheet = false) || null;
  }
  return {
    /** Keep these dots: three numbers each for the place, and four bytes for how they look. */
    keep(place, look) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      for (const [slot, data, size, kind, share] of [
        [0, place, 3, gl.FLOAT, false],
        [1, look, 4, gl.UNSIGNED_BYTE, true],
      ]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, kind, share, 0, 0);
      }
      gl.bindVertexArray(null);
      return { vao, n: look.length / 4 };
    },
    /** `sets` are [dots, uniforms of their own]. */
    draw(f, sets, u, fade) {
      p ??= program(gl, V, F);
      const { w, h } = f.px,
        on = sheetFor(w, h);
      if (on) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, on.frame);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      for (const [dots, own] of sets) {
        p.use({ ...f.view, ...u, uPlain: !on, ...own });
        gl.bindVertexArray(dots.vao);
        gl.drawArrays(gl.POINTS, 0, dots.n);
      }
      if (on) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, on.map);
        gl.generateMipmap(gl.TEXTURE_2D);
        q ??= program(gl, ALL, DEVELOP);
        q.use({ uLight: on.map, uSize: [w, h], uFade: fade, uHue: u.uHue });
        gl.bindVertexArray(gl.empty);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(null);
    },
  };
}
