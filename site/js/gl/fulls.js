// Many full Moons next to each other on one round picture, each turned, tilted and shaded as it stood over a city in its own night. Also a single one of them, and two of them in halves next to each other. The sums are in ../fulls.js.
import { program } from './core.js';
import { FILM, LENS } from './shared.js';
import { SOFT } from './ball.js';

/**
 * Sixteen numbers for each Moon. aAt: its place on the picture, half its width, and which one it is. aTurn: how it is turned, as `l`, `b` and `c` of lookAt() in radians, and how much of the sky was behind clouds. aDark: where the shadow of the Earth
 * is. aSun: where the light comes from, how much longer to expose, and what the shadow does: nothing (0), it only makes a part of it a little darker (1), or some of it goes dark (2).
 */
const V = `${LENS}
in vec4 aAt, aTurn, aDark, aSun; out vec2 vQ; flat out vec3 vX, vY, vZ; flat out vec4 vDark, vSun, vHow; flat out vec3 vCut;
uniform float uStep, uNow, uCount, uAhead, uSoft, uRest, uOne, uVeil, uDim, uOnly, uLit, uShown, uPixels, uCut, uSide;
void main() {
  float n = aAt.w, later = step(uNow + .5, n), come = clamp(((later > 0. ? uAhead : uCount) + 1. - n) / uSoft, 0., 1.); come *= 2. - come;
  float mine = uOnly < 0. ? step(1.5, aSun.w) : 1. - step(.5, abs(n - uOnly)), one = 1. - step(.5, abs(n - uOne)), size = aAt.z * mix(.35, 1., come), pixels = size * uPixels;
  // How bright it is, whether it is a real Moon or only the outline of one that is still to come, and how much of it the clouds hide. From close by they don't hide it.
  vHow = vec4(come * mix(uRest, 1., one) * mix(1. - uDim, 1., mine), later > 0. ? uLit * (1. - step(.5, abs(n - uShown))) : 1., aTurn.w * uVeil * (1. - smoothstep(24., 64., pixels)), pixels);
  vec3 s = sin(aTurn.xyz), k = cos(aTurn.xyz), east = vec3(-s.x, k.x, 0.), north = vec3(-s.y * k.x, -s.y * s.x, k.y);
  vX = east * k.z - north * s.z; vY = east * s.z + north * k.z; vZ = vec3(k.y * k.x, k.y * s.x, s.y); vDark = aDark; vSun = vec4(aSun.xyz, min(aSun.w, 1.));
  vCut = vec3(size, uCut, mine * uSide);
  vQ = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * (1.04 + 2. / max(pixels, 1.) + .2 * vHow.z);
  vec2 at = aAt.xy + vQ * size; gl_Position = vHow.x > .002 ? lens(vec3(1., -at.x * uStep, at.y * uStep)) : vec4(0., 0., 2., 1.);
}`;

/** The ground is as dusty as in globe.js, and what gets into the shadow of the Earth is lit by the same red light. */
const F = `in vec2 vQ; flat in vec3 vX, vY, vZ; flat in vec4 vDark, vSun, vHow; flat in vec3 vCut; out vec4 color;
uniform sampler2D uMap; uniform vec3 uGain; uniform float uVivid, uFade; const float PI = 3.14159265; ${SOFT}${FILM}
void main() {
  float r = length(vQ), dot1 = max(fwidth(r), 1e-6), veil = vHow.z, side = vQ.x * vCut.x - vCut.y, wide = max(fwidth(side), 1e-7);
  vec3 up = vec3(vQ, sqrt(max(0., 1. - r * r))), b = vX * up.x + vY * up.y + vZ * up.z; // the far side never shows, and with it the seam of the map
  vec2 at = vec2(.5 + atan(b.y, b.x) / (2. * PI), .5 - asin(clamp(b.z, -1., 1.)) / PI), part = vec2(.8 + 9. * veil), across = dFdx(at) * part, down = dFdy(at) * part, dots = vec2(textureSize(uMap, 0));
  float large = max(length(across * dots), length(down * dots));
  vec4 plain = textureGrad(uMap, at, across, down); if (large < .7) plain = mix(readSoft(uMap, at, dots), plain, smoothstep(.35, .7, large));
  vec3 c = linear(plain.rgb); c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, uVivid) * uGain;
  vec3 sun = vec3(vSun.xy, sqrt(max(0., 1. - dot(vSun.xy, vSun.xy)))); float s = max(dot(up, sun), 0.), deg = degrees(acos(clamp(sun.z, -1., 1.)));
  float even = clamp(1. - .019 * deg + 2.42e-4 * deg * deg - 1.46e-6 * deg * deg * deg, 0., 1.), day = mix(s, 2. * s / max(s + up.z, 1e-4), even) * smoothstep(-.03, .035, dot(up, sun));
  vec3 light = vec3(day);
  if (vSun.w > 0. && vDark.w > 0.) {
    float off = distance(vQ, vDark.xy), left = smoothstep(vDark.z, vDark.w, off), deep = 1. - off / max(vDark.z, 1e-3);
    vec3 dusk = deep > 0. ? vec3(2.2e-3, 1.0e-3, .85e-3) * exp(-deep * vec3(2.4, 4.6, 5.6)) : vec3(0.);
    light = mix(light, light * (left + dusk) * vSun.z, vSun.w);
  }
  float edge = mix(clamp((1. - r) / dot1 + .5, 0., 1.), 1. - smoothstep(.5, 1.2, r), veil);
  vec4 moon = vec4(film(c * light * mix(1., .16, veil)), 1.) * edge;
  float line = 1. - smoothstep(.7, 1.6, abs(r - 1. + .9 * dot1) / dot1); vec4 still = vec4(vec3(.62, .68, .78) * (.5 * line + .045 * edge), .5 * edge); // one that is still to come
  color = mix(still, moon, vHow.y) * vHow.x * uFade;
  if (vCut.z != 0.) color *= clamp(side / wide * vCut.z + .5 - 1.4, 0., 1.);
}`;

const EACH = 16;
/** The numbers for one of them, at its place, and shown as `look`. `hidden` is how much of the sky was behind clouds, and `gone` whether some of it went dark. */
export const numbersFor = ({ x, y, r, n }, look, { hidden = 0, gone = false } = {}) => [x, y, r, n, ...[look.l, look.b, look.c].map(d => (d * Math.PI) / 180), hidden, ...(look.dark ?? [0, 0, 0, 0]), ...look.sun, look.light ?? 1, gone ? 2 : look.dark ? 1 : 0];

/** Nothing but black, over whatever has been there before. */
const SHADE = `out vec4 color; uniform float uFade; void main() { color = vec4(0., 0., 0., uFade); }`,
  EVERYWHERE = `void main() { gl_Position = vec4(vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1., 0., 1.); }`;

export function fullMoons(gl) {
  let paint = null,
    black = null;
  const store = () => {
    const vao = gl.createVertexArray(),
      buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    ['aAt', 'aTurn', 'aDark', 'aSun'].forEach((name, i) => {
      const slot = paint.at(name);
      if (slot < 0) return;
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, EACH * 4, i * 16);
      gl.vertexAttribDivisor(slot, 1);
    });
    gl.bindVertexArray(null);
    return { vao, buffer, many: 0 };
  };
  let all = null,
    some = null;
  const put = (into, data, how) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, into.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, how);
    into.many = data.length / EACH;
  };
  function draw(f, from, u) {
    paint.use({ ...f.view, ...u });
    gl.bindVertexArray(from.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, from.many);
    gl.bindVertexArray(null);
  }
  const ready = () => {
    paint ??= program(gl, V, F);
    all ??= store();
    some ??= store();
  };
  /** For a Moon that is simply there. */
  const PLAIN = { uNow: 1e9, uCount: 1e9, uAhead: 0, uSoft: 1, uRest: 1, uOne: 0, uVeil: 0, uDim: 0, uOnly: 0, uLit: 0, uShown: 0, uCut: 0, uSide: 0 };
  return {
    /** Let that much of what is there go dark. */
    shade(fade) {
      black ??= program(gl, EVERYWHERE, SHADE);
      black.use({ uFade: fade });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Keep the numbers of all of them, see numbersFor(). */
    keep(list) {
      ready();
      put(all, new Float32Array(list.flat()), gl.STATIC_DRAW);
    },
    /** Draw those. `u` says how, see the uniforms. */
    all: (f, u) => all && draw(f, all, { ...PLAIN, ...u }),
    /** Draw only this one. */
    one(f, numbers, u) {
      ready();
      put(some, new Float32Array(numbers), gl.DYNAMIC_DRAW);
      draw(f, some, { ...PLAIN, ...u });
    },
  };
}
