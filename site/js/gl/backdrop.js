// What is behind everything: the Milky Way from a map of nearly two billion stars and, for someone on the ground, the air above them.
import { program } from './core.js';
import { AIR } from './shared.js';

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const F = `
in vec2 vAt; out vec4 color;
uniform mat3 uView; uniform vec2 uLens, uShift; uniform sampler2D uSky; uniform float uDim, uFade; ${AIR}
const float PI = 3.14159265;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 d = normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.));
  vec2 at = vec2(.5 - atan(d.y, d.x) / (2. * PI), .5 - asin(clamp(d.z, -1., 1.)) / PI);              // the map is as seen from inside, so east is left
  float texel = float(textureSize(uSky, 0).x) / (2. * PI) * length(fwidth(d));
  vec3 c = textureLod(uSky, at, max(0., log2(max(texel, 1e-4)) - .3)).rgb * uDim;
  if (uZenith.w > 0.) c = mix(c, c * (1. - dayness()) * (1. - .85 * duskness()) * .8 + air(d), uZenith.w);
  color = vec4(c + (grain(gl_FragCoord.xy) - .5) / 255., 1.) * uFade;                                 // a trace of grain hides the steps in smooth gradients
}`;

export function backdrop(gl, sky) {
  const p = program(gl, V, F);
  return {
    map: sky,
    draw(f, { dim, fade, sun, zenith }) {
      p.use({ ...f.view, uSky: this.map, uDim: dim, uFade: fade, uSun: sun, uZenith: zenith });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
