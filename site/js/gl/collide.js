// Two galaxies that meet: a hundred thousand stars, each moved on its own by the graphics card, just as in collide.js. They are gathered in a picture that
// can count far, once coarse for what is soft, and then developed like a photograph, with the dust taking away light.
import { HALF, STEPS, starsOf } from '../collide.js';
import { clamp, sub } from '../math.js';
import { program } from './core.js';
import { LENS } from './shared.js';

/** How many steps one call takes at most, and how many there are in one picture at most, so that nothing ever stands still. */
const AT_ONCE = 32,
  IN_ONE = 256;

const MOVE = `
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aBy; out vec4 vAt, vBy;
uniform vec2 uPull[${STEPS + 1}]; uniform vec3 uMiddle[${2 * AT_ONCE + 2}]; uniform float uStep; uniform int uCount;
vec3 toward(vec3 to, int g) {
  float r = length(to) + 1e-6, far = r + ${HALF.toFixed(2)}, x = min(${STEPS}. * r / far, ${STEPS - 1}.999), k = floor(x); int i = int(k);
  return to * mix(uPull[i][g], uPull[i + 1][g], x - k) / (far * far * r);
}
vec3 pull(vec3 p, int k) { return toward(uMiddle[2 * k] - p, 0) + toward(uMiddle[2 * k + 1] - p, 1); }
void main() {
  vec3 p = aAt.xyz, v = aBy.xyz + pull(p, 0) * uStep * .5;
  for (int k = 1; k <= uCount; k++) { p += v * uStep; v += pull(p, k) * uStep * (k == uCount ? .5 : 1.); }
  vAt = vec4(p, aAt.w); vBy = vec4(v, aBy.w);
}`;

/** What all stars have in common on their way to the screen. */
const STAR = `${LENS}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aBy; layout(location=2) in vec4 aLook;
uniform mat3 uAxes; uniform vec3 uFrom, uMid[2], uGo[2], uAside[2], uX[2], uY[2]; uniform float uUnit, uLong, uLater, uFine, uNear; uniform vec4 uDisk[2]; // how far it reaches, where its arms are, how strong they are, and where they were when the two came closest
float seen; int host, kind; vec3 at; vec2 flat_; float r;
/** Where it is on the screen, and how much of its own way it still goes: 1 is undisturbed. */
float place() {
  host = aLook.y > 7.5 ? 1 : 0; kind = int(aLook.y) - 8 * host; at = aAt.xyz + aBy.xyz * uLater + uAside[host]; vec3 off = at - uMid[host], by = aBy.xyz - uGo[host];
  r = length(off); flat_ = vec2(dot(off, uX[host]), dot(off, uY[host])); vec4 d = uDisk[host];
  float side = dot(off, by) / (r * length(by) + 1e-6); return exp(-9. * side * side) * smoothstep(1.7, 1.05, r / d.x);
}
float wave(float a, float x, float at_, float ahead) { return 2.3 * pow(clamp(.5 + .42 * (cos(2. * (a - at_) + 6.4 * log(x + .06) - ahead) + .35 * cos(5. * a - 2. * at_ + 11. * log(x + .1) + aLook.z)), 0., 1.), 2.6); }
/** How much light there is where two arms go around, from 0 to 2 or so. In a calm disk they stand still while the stars go through them, and else they go with the stars. */
float arms(float calm, float ahead) {
  vec4 d = uDisk[host]; return mix(wave(aAt.w, aLook.x, d.w, ahead), wave(atan(flat_.y, flat_.x), length(flat_) / d.x, d.y, ahead), calm);
}`;
const SOFT = `${STAR}
uniform float uSize, uYoung; out vec4 vC;
void main() {
  float calm = place(), wave = arms(calm, kind == 3 ? .55 : 0.), out_ = aLook.x, wide = uDisk[host].x * (kind == 2 ? .02 + .1 * out_ : kind == 3 ? .008 + .022 * out_ : kind == 1 ? .007 + .024 * out_ : .012 + .04 * out_) * (1. + .5 * smoothstep(.9, 2.6, r / uDisk[host].x));
  vec3 p = at * uAxes * uUnit + uFrom; float px = max(uLong * wide * uUnit / max(length(p), 1e-9), .8), s = px * length(p) / (uLong * uUnit);
  vec3 hue = kind == 0 ? mix(vec3(1., .74, .47), vec3(1., .86, .7), smoothstep(.05, .6, out_)) : kind == 1 ? mix(vec3(.5, .72, 1.), vec3(.36, .6, 1.), aLook.z) : vec3(1., .74, .46);
  float lit = aLook.w / (6.2832 * s * s) * (kind == 2 ? 1. : mix(1., wave, uDisk[host].z * (kind == 0 ? .3 : 1.)));
  if (kind == 1 || kind == 3) lit *= uYoung;
  if (uNear > 0.) lit *= smoothstep(.2, 1., length(p) / (uUnit * uNear)); // among the stars, those right next to us would be a wall of light
  vC = kind == 3 ? vec4(0., 0., 0., lit * .55) : vec4(hue * lit, 0.); gl_Position = lens(p); gl_PointSize = px * 6.;
  if (dot(vC, vec4(1.)) < 1e-6 || gl_Position.w <= 0.) gl_Position = vec4(2., 2., 0., 1.);
}`;
const SPOT = `in vec4 vC; out vec4 color; void main() { vec2 p = gl_PointCoord * 6. - 3.; color = vC * max(exp(-.5 * dot(p, p)) - .0111, 0.); }`;

/** Where stars are being born: small and bright, blue ones and a few red clouds of hydrogen. */
const KNOTS = `${STAR}
uniform float uGain, uYoung; out vec4 vC;
void main() {
  float calm = place(), wave = arms(calm, .1), d2 = uDisk[host].x; vec3 p = at * uAxes * uUnit + uFrom; float away = length(p), px = uLong * uDisk[host].x * (.0045 + .006 * fract(aLook.z * 57.)) * uUnit / away, size = clamp(px, 1.1 * uFine, 14. * uFine);
  float lit = aLook.w * uGain * uYoung * uYoung / (d2 * d2) * pow(fract(aLook.z * 31.), 5.) * 6. * mix(.8, wave * wave, uDisk[host].z) * min(1., px * px / (size * size) * 6.);
  if (uNear > 0.) lit *= smoothstep(.2, 1., away / (uUnit * uNear));
  vec3 hue = fract(aLook.z * 113.) > .74 ? vec3(1., .42, .5) : mix(vec3(.6, .76, 1.), vec3(.85, .92, 1.), fract(aLook.z * 7.));
  vC = vec4(hue * lit, 0.); gl_Position = lens(p); gl_PointSize = size * 3.; if (lit < .004 || gl_Position.w <= 0.) gl_Position = vec4(2., 2., 0., 1.);
}`;
const POINT = `in vec4 vC; out vec4 color; void main() { vec2 p = gl_PointCoord * 2. - 1.; color = min(vC, 1.2) * max(exp(-4.5 * dot(p, p)) - .011, 0.); }`;

const ALL = `out vec2 vAt; void main() { vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }`;
/** Dust lies among the stars, so half of their light comes from before it. It takes more of the blue than of the red. */
const DEVELOP = `in vec2 vAt; uniform sampler2D uLight; uniform vec2 uSize; uniform float uGain, uFade; out vec4 color;
vec4 at(vec2 p) { return textureLod(uLight, p, 0.); }
vec4 even(vec2 uv) { // smooth between the coarse pixels
  vec2 p = uv * uSize - .5, i = floor(p), f = p - i, a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), c = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (-.5 + .5 * f), bc = b + c, m = (i + .5 + c / bc) / uSize, l = (i - .5) / uSize, h = (i + 2.5) / uSize;
  return max(at(m) * bc.x * bc.y + at(vec2(l.x, m.y)) * a.x * bc.y + at(vec2(h.x, m.y)) * d.x * bc.y + at(vec2(m.x, l.y)) * bc.x * a.y + at(vec2(m.x, h.y)) * bc.x * d.y, 0.);
}
void main() {
  vec4 x = even(vAt); vec3 t = x.a * vec3(.75, 1., 1.35) + 1e-4, light = x.rgb * (1. - exp(-t)) / t * uGain; float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), much = dot(light, vec3(.3, .55, .15));
  if (much + x.a < 2e-5) discard;
  float shown = log(1. + 9. * much) / log(1. + 9. * 3.2); vec3 c = light / max(much, 1e-6) * shown; float most = max(c.r, max(c.g, c.b)); c = mix(c, vec3(shown), smoothstep(.8, 1.7, most)); c /= pow(1. + pow(max(c.r, max(c.g, c.b)), 4.), .25);
  color = vec4((pow(c, vec3(.82)) + (grain - .5) / 255.) * uFade, (1. - exp(-x.a * .9)) * uFade);
}`;

export function encounters(gl) {
  let move = null,
    soft,
    knots,
    develop,
    sheet = null; // the picture that counts far, or false if this graphics card can't draw into one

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
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const [what, how] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, what, how);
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
    /**
     * Two galaxies and their way around each other, with so many stars: { go, draw, free }. `galaxies` as for starsOf in collide.js, `way` from wayOf. Until
     * the step `first` they are so far apart that each just goes on turning.
     */
    make(galaxies, way, n, first = 0) {
      const begin = way.from + first * way.step,
        stars = starsOf(galaxies, way.at(begin), n, way.closest.t - begin),
        // Until today and after it they pull in different ways, see farther() in collide.js.
        [pull, later] = ['table', 'later'].map(which => Float32Array.from({ length: 2 * STEPS + 2 }, (_, i) => galaxies[i % 2][which][i >> 1])),
        look = gl.createBuffer(),
        sides = [0, 1].map(() => ({ buffer: gl.createBuffer(), vao: gl.createVertexArray(), into: gl.createTransformFeedback() })),
        middles = new Float32Array(6 * AT_ONCE + 6);
      let now = 0,
        step = first;
      gl.bindBuffer(gl.ARRAY_BUFFER, look);
      gl.bufferData(gl.ARRAY_BUFFER, stars.look, gl.STATIC_DRAW);
      const both = new Float32Array(8 * n);
      for (let i = 0; i < n; i++) {
        both.set(stars.place.subarray(4 * i, 4 * i + 4), 8 * i);
        both.set(stars.speed.subarray(4 * i, 4 * i + 4), 8 * i + 4);
      }
      for (const { buffer, vao, into } of sides) {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, both, gl.DYNAMIC_COPY);
        for (const [slot, at] of [
          [0, 0],
          [1, 16],
        ]) {
          gl.enableVertexAttribArray(slot);
          gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, at);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, look);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, into);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffer);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      }
      return {
        n,
        parts: stars.parts,
        get step() {
          return step;
        },
        /** Bring the stars to a step, or nearer to it, if it is far. Returns whether they are there. */
        go(wanted) {
          const to = clamp(wanted, first, way.n);
          move ??= program(gl, MOVE, 'out vec4 color; void main() { color = vec4(0.); }', ['vAt', 'vBy']);
          let left = IN_ONE;
          if (to === step) return true;
          if (to === first) {
            // Back to the very beginning, so that small errors don't add up.
            gl.bindBuffer(gl.ARRAY_BUFFER, sides[now].buffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, both);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            step = first;
            return true;
          }
          gl.enable(gl.RASTERIZER_DISCARD);
          while (to !== step && left > 0) {
            const back = to < step ? -1 : 1,
              today = (way.today - step) * back,
              count = Math.min(AT_ONCE, Math.abs(to - step), today > 0 ? today : Infinity),
              on = back > 0 ? step >= way.today : step > way.today;
            for (let k = 0; k <= count; k++) way.step6(step + k * back, middles, 6 * k);
            move.use({ uPull: on ? later : pull, uMiddle: middles, uStep: way.step * back, uCount: count });
            gl.bindVertexArray(sides[now].vao);
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, sides[1 - now].into);
            gl.beginTransformFeedback(gl.POINTS);
            gl.drawArrays(gl.POINTS, 0, n);
            gl.endTransformFeedback();
            gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
            now = 1 - now;
            step += count * back;
            left -= count;
          }
          gl.disable(gl.RASTERIZER_DISCARD);
          gl.bindVertexArray(null);
          return to === step;
        },
        /**
         * `look` has uAxes (from their directions to those of the sky), uFrom (the point that they circle around, from the eye), uUnit (how long a unit is),
         * uDisk, uX and uY as in STAR above, `gain` and `t`, the time that is wanted. Only a part of a step is made up by going straight on.
         */
        draw(f, { t, gain = 1, fade = 1, coarse = 3, ...u }) {
          const [a, b] = way.at(t),
            early = t < begin,
            [a0, b0] = way.at(early ? begin : t),
            { w, h } = f.px,
            few = [Math.ceil(w / coarse), Math.ceil(h / coarse)],
            on = sheetFor(...few),
            rest = t - (way.from + step * way.step),
            all = {
              ...{ uYoung: 1, ...f.view, ...u, uMid: [...a.at, ...b.at], uGo: [...a0.by, ...b0.by], uFine: f.px.ratio },
              uAside: [...sub(a.at, a0.at), ...sub(b.at, b0.at)],
              uLater: Math.abs(rest) <= 1.5 * way.step ? rest : 0,
            };
          gl.bindVertexArray(sides[now].vao);
          gl.blendFunc(gl.ONE, gl.ONE);
          if (on) {
            soft ??= program(gl, SOFT, SPOT);
            develop ??= program(gl, ALL, DEVELOP);
            gl.bindFramebuffer(gl.FRAMEBUFFER, on.frame);
            gl.viewport(0, 0, ...few);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            soft.use({ ...all, uLong: (f.zoom * few[1]) / 2 });
            gl.drawArrays(gl.POINTS, 0, stars.parts.knots);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.viewport(0, 0, w, h);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            develop.use({ uLight: on.map, uSize: few, uGain: gain, uFade: fade });
            gl.bindVertexArray(gl.empty);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            gl.bindVertexArray(sides[now].vao);
            gl.blendFunc(gl.ONE, gl.ONE);
          }
          knots ??= program(gl, KNOTS, POINT);
          knots.use({ ...all, uLong: (f.zoom * h) / 2, uGain: gain * fade * n * 0.0016 });
          gl.drawArrays(gl.POINTS, stars.parts.knots, n - stars.parts.knots);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.bindVertexArray(null);
        },
        /** Where the stars are, for the tests. */
        read() {
          const got = new Float32Array(8 * n);
          gl.bindBuffer(gl.ARRAY_BUFFER, sides[now].buffer);
          gl.getBufferSubData(gl.ARRAY_BUFFER, 0, got);
          gl.bindBuffer(gl.ARRAY_BUFFER, null);
          return got;
        },
        free() {
          for (const { buffer, vao, into } of sides) {
            gl.deleteBuffer(buffer);
            gl.deleteVertexArray(vao);
            gl.deleteTransformFeedback(into);
          }
          gl.deleteBuffer(look);
        },
      };
    },
  };
}
