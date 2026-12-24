// Galaxies that we come close to. A disk is a picture of its kind (tools/make-spirals.py), laid flat into space the way the real one lies, with a ball of old
// stars in its middle. Seen from the side it is a thin band with a dark line of dust. And an elliptical one is a soft ball, flattened as it is.
import { program } from './core.js';
import { LENS } from './shared.js';

const V = `${LENS}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aUp; layout(location=2) in vec4 aLong; layout(location=3) in vec4 aHow;
flat out vec3 vMid, vUp, vLong, vSide; flat out vec4 vHow; flat out float vR, vFlat, vTile; out vec3 vRay;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec3 at = aAt.xyz, fwd = normalize(at), a = normalize(cross(fwd, abs(fwd.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), b = cross(a, fwd);
  float d = length(at), r = aAt.w * 1.3, wide = r * (d > r * 1.01 ? d / sqrt(d * d - r * r) : 8.); // as wide as the ball around it looks from here
  vRay = at + (a * c.x + b * c.y) * wide; gl_Position = lens(vRay); vMid = at; vR = aAt.w; vUp = aUp.xyz; vLong = aLong.xyz; vSide = cross(vUp, vLong); vFlat = aUp.w; vTile = aLong.w; vHow = aHow;
}`;
/** aHow: how much light it gives, how much dust and how many young stars it has, which way its arms are turned (below 0: and wound the other way), and how much it is there. */
const F = `flat in vec3 vMid, vUp, vLong, vSide; flat in vec4 vHow; flat in float vR, vFlat, vTile; in vec3 vRay; uniform sampler2D uSheet; uniform float uPixel, uGain; out vec4 color;
void main() {
  vec3 d = normalize(vRay), o = -vMid / vR; float up = dot(d, vUp), high = dot(o, vUp); vec3 light = vec3(0.);
  float px = uPixel * length(vMid) / vR; // how much of its radius a pixel covers
  // The ball in the middle, or all of it: how close the line of sight comes to the middle, in a space where the ball is round
  float q = vTile < 0. ? vFlat : .62; vec3 oo = o + vUp * high * (1. / q - 1.), dd = d + vUp * up * (1. / q - 1.); float b2 = max(0., dot(oo, oo) - pow(dot(oo, dd), 2.) / dot(dd, dd)), near = sqrt(b2 + px * px * .3);
  if (vTile < 0.) light = vec3(1., .77, .49) * (vHow.y > .5 ? .5 * exp(-3.2 * near * near) : 5.2 * exp(-6.4 * pow(near + .004, .44)) * smoothstep(1.25, .7, near)); // a dwarf has no bright middle
  else {
    float t = -high / (abs(up) < 1e-4 ? 1e-4 : up), slant = abs(up), flat_ = smoothstep(.05, .3, slant);
    if (t > 0. && flat_ > 0.) {
      vec3 p = o + d * t; float c = cos(vHow.z), s = sin(vHow.z); vec2 at = vec2(dot(p, vLong), dot(p, vSide) * sign(vHow.z)); at = vec2(at.x * c - at.y * s, at.x * s + at.y * c);
      if (abs(at.x) < 1.24 && abs(at.y) < 1.24) {
        vec2 cell = vec2(mod(vTile, 4.), floor(vTile / 4.)); float lod = log2(max(px * 512. / 2.5 / sqrt(max(slant, .12)), 1e-3));
        vec3 c3 = textureLod(uSheet, (cell + clamp(at / 2.5 + .5, .004, .996)) / vec2(4., 2.), clamp(lod - .4, 0., 6.)).rgb; light += c3 * c3 * 1.6 * flat_ * min(1.8, 1. / sqrt(slant));
      }
    }
    if (flat_ < 1.) { // from the side
      vec3 c = o - d * dot(o, d); float z = dot(c, vUp), x = length(c - vUp * z), thick = .05 + px; float edge = 1. / cosh(min(abs(z) / thick, 9.));
      float dust = exp(-1.7 * vHow.y * exp(-pow(z / (.016 + px * .6), 2.)) * smoothstep(1., .5, x)); light += mix(vec3(1., .84, .64), vec3(.8, .88, 1.), smoothstep(.2, .9, x) * vHow.y) * edge * edge * 1.5 * exp(-x / .34) * smoothstep(1.1, .8, x) * dust * (1. - flat_) * .05 / thick;
    }
    light += vec3(1., .78, .5) * vFlat * 2.6 * exp(-6.5 * sqrt(near / max(vFlat, .05) * .32 + .003)) * (1. - .5 * flat_) * smoothstep(1.1, .5, near);
  }
  light *= vHow.x * uGain; float top = max(light.r, max(light.g, light.b)); vec3 c = mix(1. - exp(-light), light * (1. - exp(-top)) / max(top, 1e-5), .5);
  color = vec4(pow(c, vec3(1. / 2.1)) * vHow.w, 0.);
}`;
/** Numbers for each of them. */
export const EACH = 16;

export function spirals(gl) {
  let p = null,
    vao = null,
    b = null,
    room = 0;
  return {
    /** `list` holds EACH numbers for each, as in the first lines of the shader. The farthest come first. */
    draw(f, list, u) {
      const n = list.length / EACH;
      if (!n) return;
      p ??= program(gl, V, F);
      if (!vao) {
        vao = gl.createVertexArray();
        b = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        for (let k = 0; k < 4; k++) {
          gl.enableVertexAttribArray(k);
          gl.vertexAttribPointer(k, 4, gl.FLOAT, false, EACH * 4, k * 16);
          gl.vertexAttribDivisor(k, 1);
        }
      }
      p.use({ ...f.view, ...u });
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      if (n > room) gl.bufferData(gl.ARRAY_BUFFER, (room = Math.ceil(n * 1.5)) * EACH * 4, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list));
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(null);
    },
  };
}
