// Somebody made of glass who stands on an Earth made of glass, and what flies through both. The ground gives way to the far side of the Earth, as it looks from below, with
// the glowing core in front of it and the Sun behind it all.
import { program } from './core.js';
import { AIR, FILM, LENS } from './shared.js';
import { BODY, BONES, COUNT, MEETS } from './figure.js';

const ALL_V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const EARTH_F = `in vec2 vAt; out vec4 color; ${FILM}${AIR}
uniform mat3 uView, uTurn; uniform vec2 uLens, uShift; uniform sampler2D uMap, uNight; uniform float uFade, uShine, uWide; uniform vec3 uFeet;
const float PI = 3.14159265, CORE = .54622, HEART = .19173; // how far from the middle the liquid core and the solid one reach, next to the ground
void main() {
  vec3 d = normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)); float down = -dot(d, uZenith.xyz), apart = acos(clamp(dot(d, uSun), -1., 1.)), pixel = fwidth(apart);
  // The Sun in the light of its neutrinos: only its middle shines
  vec3 sun = uShine * (vec3(1., .93, .78) * (9. * (1. - smoothstep(.0040, .0062 + pixel, apart)) + 1.6 * exp(-apart / .011)) + vec3(1., .70, .30) * (.55 * exp(-apart / .045) + .13 * exp(-apart / .17)));
  float edge = smoothstep(-pixel, pixel, down); if (edge <= 0.) { vec3 c = film(sun); color = vec4(c, max(c.r, max(c.g, c.b)) * .5) * uFade; return; }
  // Where this line of sight comes out on the other side, what it goes through on the way, and how close to the middle
  down = max(down, 0.); vec3 far = uTurn * (uZenith.xyz + d * 2. * down); float past = 1. - down * down, core = 2. * sqrt(max(0., CORE * CORE - past)), heart = 2. * sqrt(max(0., HEART * HEART - past)), rock = 2. * down - core;
  vec2 at = vec2(.5 + atan(far.y, far.x) / (2. * PI), .5 - asin(clamp(far.z, -1., 1.)) / PI); float lod = max(0., log2(length(fwidth(far)) * uWide / (2. * PI)));
  float day = dot(uZenith.xyz + d * 2. * down, uSun); vec3 land = linear(textureLod(uMap, at, lod).rgb), late = textureLod(uNight, at, lod).rgb;
  vec3 c = land * (max(day, 0.) * 2.6 + .06) * smoothstep(-.1, .1, day) + vec3(1., .66, .30) * pow(max(0., late.r - .2) / .8, 1.4) * 1.6 * (1. - smoothstep(-.12, .02, day)) + vec3(.02, .05, .11) * smoothstep(-.12, .3, day);
  c *= exp(-vec3(.50, .66, .84) * rock - vec3(1.1, 1.9, 2.7) * (core - heart) - vec3(.9, 1.3, 1.9) * heart);
  // The deeper, the hotter: rock glows faintly around the core, and iron more, the more of it there is
  float deep = sqrt(past), fine = max(fwidth(deep), .0012); c += vec3(.10, .021, .005) * exp(-max(0., deep - CORE) * 8.) * (1. - .75 * smoothstep(0., .3, core)) + vec3(.40, .095, .014) * pow(core / (2. * CORE), 1.6) + vec3(.62, .36, .15) * pow(heart / (2. * HEART), 1.1);
  // Both cores have an edge, as a ball of glass has
  c += vec3(.42, .16, .05) * exp(-abs(deep - CORE) / (.006 + fine)) * step(deep, CORE + fine) + vec3(.60, .36, .17) * exp(-abs(deep - HEART) / (.005 + fine)) * step(deep, HEART + fine);
  vec3 up = d + 2. * down * uZenith.xyz; float back = .03 + .97 * pow(1. - down, 5.); // what the glass throws back of the sky
  c = mix(film(c + sun), air(up), back * .8); 
  // Rings on the glass around the feet
  vec3 spot = d * (dot(uFeet, uZenith.xyz) / min(-down, -1e-4)) - uFeet; float r = length(spot), thin = fwidth(r); vec3 ring = vec3(.62, 1.25, 2.5), off = abs(r - ring) / max(thin, 1e-5);
  c += vec3(.8, .88, 1.) * dot(vec3(.42, .22, .12), 1. - smoothstep(.4, 1.4, off)) * (1. - smoothstep(.1, .5, thin)); color = vec4(c, 1.) * edge * uFade;
}`;

const BODY_V = `uniform mat3 uView; uniform vec2 uLens, uShift; uniform vec4 uBox; out vec3 vWay;
void main() { vec3 c = vec3(mix(uBox.xy, uBox.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1)), -1.); vWay = transpose(uView) * c; gl_Position = vec4(c.xy * uLens + uShift, 0., 1.); }`;
const BODY_F = `${BONES}${MEETS}
in vec3 vWay; out vec4 color; uniform vec3 uEye, uBeam, uTint, uInner; uniform float uFine, uFade;
void main() {
  vec3 v = normalize(vWay), N = -v; float near = 1e9, cover = 0., deep = 0.;
  for (int i = 0; i < ${COUNT}; i++) {
    vec4 a = ${BODY}[i * 2], b = ${BODY}[i * 2 + 1]; vec3 n = passing(uEye, v, a, b); float c = clamp((n.z - n.x) / (n.y * uFine) + .5, 0., 1.); if (c <= 0.) continue;
    cover = max(cover, c); deep = max(deep, 2. * sqrt(max(0., n.z * n.z - n.x * n.x)));
    vec4 m = meets(uEye, v, a, b); if (m.x > 1e8) { vec3 p = uEye + v * n.y, d = b.xyz - a.xyz; m = vec4(n.y, normalize(p - a.xyz - d * clamp(dot(p - a.xyz, d) / max(dot(d, d), 1e-9), 0., 1.))); }
    if (m.x < near) { near = m.x; N = m.yzw; }
  }
  if (cover <= 0.) discard;
  float rim = pow(1. - min(1., abs(dot(N, v))), 2.4), lit = .5 + .5 * dot(N, uBeam);
  vec3 c = vec3(.92, .95, 1.) * (.05 + .85 * rim) + uTint * (.10 + .55 * lit * lit) * (.35 + rim) + uInner * deep * 3.;
  color = vec4(c, .42 + .40 * rim) * cover * uFade;
}`;

/** Lines that shine: each from one spot to another, how bright at both ends, a color, and how wide. */
const LINE_V = `${LENS}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aLook; uniform vec2 uSizePx; uniform float uPx; out vec4 vC; out vec2 vAt; flat out float vHalf;
void main() {
  vec4 a = lens(aA.xyz), b = lens(aB.xyz); float e = .12, end = float(gl_VertexID >> 1), side = float(gl_VertexID & 1) * 2. - 1.; gl_Position = vec4(2., 2., 0., 1.); vC = vec4(0.); vAt = vec2(0.); vHalf = 0.; if (a.w < e && b.w < e) return;
  float ta = 0., tb = 1.; if (a.w < e) ta = (e - a.w) / (b.w - a.w); if (b.w < e) tb = (e - a.w) / (b.w - a.w); vec4 A = mix(a, b, ta), B = mix(a, b, tb);
  vec2 pa = A.xy / A.w * uSizePx * .5, pb = B.xy / B.w * uSizePx * .5, d = pb - pa; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.);
  float t = mix(ta, tb, end), w = end < .5 ? A.w : B.w, wide = aLook.w * clamp(2.6 / w, .35, 2.) * uPx, thin = min(1., wide / (.9 * uPx)), bright = mix(aA.w, aB.w, t) * thin * smoothstep(.12, .7, w); wide = max(wide, .9 * uPx) + .8;
  vec2 p = (end < .5 ? pa : pb) + (vec2(-d.y, d.x) * side + d * (end * 2. - 1.)) * wide; vC = vec4(aLook.rgb, bright); vHalf = l * .5 / wide; vAt = vec2((end * 2. - 1.) * (vHalf + 1.), side); gl_Position = vec4(p / (uSizePx * .5), 0., 1.);
}`;
/** Soft at the sides, and round at both ends */
const LINE_F = `in vec4 vC; in vec2 vAt; flat in float vHalf; out vec4 color; uniform float uFade, uCover; void main() { vec2 p = vec2(max(0., abs(vAt.x) - vHalf), vAt.y); float a = vC.a * uFade * (exp(-dot(p, p) * 4.) - .018); if (a <= 0.) discard; color = vec4(vC.rgb * a, a * uCover); }`;

export function glass(gl) {
  let earth = null,
    body = null,
    line = null,
    vao = null,
    buffer = null,
    room = 0;
  return {
    /** The ground gives way. `maps` are the Earth's by day and by night, `turn` leads from the axes of the stars to those of the map, `shine` is how bright the Sun looks, and `feet` the way to where somebody stands on it, in meters. */
    earth(f, { maps, turn, shine, wide, feet, fade }) {
      earth ??= program(gl, ALL_V, EARTH_F);
      gl.bindVertexArray(gl.empty);
      earth.use({ ...f.view, uSun: f.sun, uZenith: [...f.zenith, 1], ...f.air, uTurn: turn, uMap: maps.map, uNight: maps.night, uShine: shine, uWide: wide, uFeet: feet, uFade: fade });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Somebody, seen from `eye`. `view` has the axes of the camera on the stage, `beam` is where the light comes from, `tint` its color and `inner` what glows inside. */
    body(f, { bones, view, eye, beam, tint, inner, fade }) {
      body ??= program(gl, BODY_V, BODY_F);
      const box = [Infinity, Infinity, -Infinity, -Infinity],
        [right, up, back] = view;
      for (let i = 0; i < bones.length; i += 4) {
        const p = [bones[i] - eye[0], bones[i + 1] - eye[1], bones[i + 2] - eye[2]],
          far = Math.max(0.05, -(p[0] * back[0] + p[1] * back[1] + p[2] * back[2]) - bones[i + 3]),
          x = p[0] * right[0] + p[1] * right[1] + p[2] * right[2],
          y = p[0] * up[0] + p[1] * up[1] + p[2] * up[2],
          r = bones[i + 3] * 1.15 + 0.01;
        box[0] = Math.min(box[0], (x - r) / far, (x - r) / (far + 2 * r));
        box[1] = Math.min(box[1], (y - r) / far, (y - r) / (far + 2 * r));
        box[2] = Math.max(box[2], (x + r) / far, (x + r) / (far + 2 * r));
        box[3] = Math.max(box[3], (y + r) / far, (y + r) / (far + 2 * r));
      }
      gl.bindVertexArray(gl.empty);
      body.use({ ...f.view, uView: view, uBox: box, uEye: eye, [BODY]: bones, uBeam: beam, uTint: tint, uInner: inner, uFine: 2 / f.zoom / f.px.h, uFade: fade });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** `n` lines, twelve numbers each: a spot and how bright, another spot and how bright, then the color and how wide it is, in pixels, a few meters away. */
    lines(f, { data, n, view, fade, cover = 0.35 }) {
      if (!n) return;
      line ??= program(gl, LINE_V, LINE_F);
      if (!vao) {
        vao = gl.createVertexArray();
        buffer = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (let i = 0; i < 3; i++) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
          gl.vertexAttribDivisor(i, 1);
        }
      }
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (data.length > room) gl.bufferData(gl.ARRAY_BUFFER, (room = data.length) * 4, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 12);
      line.use({ ...f.view, uView: view, uSizePx: [f.px.w, f.px.h], uPx: f.px.ratio, uFade: fade, uCover: cover });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.bindVertexArray(null);
    },
  };
}
