// The Milky Way from outside: three pictures of it as seen from above (tools/make-milkyway.py), given a thickness, and looked through along each line of sight.
import { program } from './core.js';

/** Lengths here are in kiloparsecs, thousands of 3.26 light-years. The pictures reach this far from the middle. */
export const REACH = 17.5;

const V = `uniform vec4 uBox; out vec2 vAt; void main() { vAt = mix(uBox.xy, uBox.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1)); gl_Position = vec4(vAt, 0., 1.); }`;
/**
 * Looks through all of it from a place `o`, measured from its middle, in a direction `d`: how much light comes from there, and in the fourth number how much of what
 * lies behind it is lost in the dust. Less than 0 where there is nothing to look through. A pixel is `fine` radians wide.
 */
export const THROUGH = `uniform sampler2D uYoung, uOld, uDust;
const float REACH = ${REACH}, TOP = 2.6, WIDE = 16.8, TEXEL = REACH * 2. / 2048.;
float asinh_(float x) { return sign(x) * log(abs(x) + sqrt(x * x + 1.)); }
vec4 through(vec3 o, vec3 d, float fine, float steps, float grain) {
  // Where the line of sight comes into the drum that holds all of it, and where it leaves again
  float dz = abs(d.z) < 1e-3 ? (d.z < 0. ? -1e-3 : 1e-3) : d.z, a = dot(d.xy, d.xy), b = dot(o.xy, d.xy), c = dot(o.xy, o.xy) - WIDE * WIDE, h = b * b - a * c;
  if (h <= 0.) return vec4(-1.);
  h = sqrt(h); vec2 side = vec2(-b - h, -b + h) / max(a, 1e-6), lid = (vec2(-TOP, TOP) * sign(dz) - o.z) / dz;
  float from = max(max(side.x, lid.x), 0.), to = min(side.y, lid.y); if (to <= from) return vec4(-1.);
  // Most of it lies close to one plane, so that is where most of the steps are
  float mid = -o.z / dz, thin = .16 / abs(dz), u = asinh_((from - mid) / thin), v = asinh_((to - mid) / thin), each = (v - u) / steps; vec3 light = vec3(0.), left = vec3(1.);
  for (float i = 0.; i < steps; i++) {
    float s = u + (i + grain) * each, t = mid + thin * sinh(s), ds = thin * cosh(s) * each; vec3 p = o + d * t; float r = length(p.xy);
    vec2 at = vec2(.5 - .5 * p.x / REACH, .5 - .5 * p.y / REACH); float lod = max(0., log2(max(fine * t, ds * .4 * length(d.xy)) / TEXEL));
    vec3 young = textureLod(uYoung, at, lod).rgb; float old = textureLod(uOld, at, max(0., lod - 1.)).r, dust = textureLod(uDust, at, lod).r;
    float thin = exp(-r / 4.5) / (1. + exp((r - 13.8) / .8)) * smoothstep(WIDE, 13., r); young *= young * 14. * thin; old *= old * 6. * thin; dust *= dust * 20. * thin;
    float flare = 1. + .035 * r, ho = .27 * flare, hy = .085 * flare, z = p.z, so = 1. / cosh(min(z / ho, 9.)), sy = 1. / cosh(min(z / hy, 9.));
    // The bulge around the bar, thicker than everything else
    float ball = 0.; if (r < 5.5) { vec2 bar = pow(abs(vec2(p.x * .5 - p.y * .8660254, p.x * .8660254 + p.y * .5)) / vec2(1.5, .85), vec2(2.4)); ball = 27. * exp(-4. * sqrt(sqrt(pow(bar.x + bar.y, .8333) + z * z / .8464) + .02)); }
    vec3 hue = mix(vec3(1., .86, .68), vec3(1., .72, .42), exp(-r / 4.));
    vec3 lit = young * sy * sy / (2. * hy) + hue * old * so * so / (2. * ho) + vec3(1., .74, .45) * ball;
    vec3 lost = vec3(.72, 1., 1.42) * dust * exp(-abs(z) / .11) / .22 * ds, gone = exp(-lost);
    light += left * lit * ds * (1. - gone) / max(lost, 1e-5); left *= gone;
  }
  return vec4(light, 1. - dot(left, vec3(1. / 3.)));
}`;
const F = `in vec2 vAt; uniform mat3 uView, uAxes; uniform vec2 uLens, uShift; uniform vec3 uFrom; uniform float uPixel, uGain, uFade, uSteps; out vec4 color; ${THROUGH}
void main() {
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec4 seen = through(uFrom, uAxes * normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)), uPixel, uSteps, grain); if (seen.a < 0.) discard;
  vec3 light = seen.rgb * uGain; light *= light / (light + .055); // a deeper black, as in photographs
  float top = max(light.r, max(light.g, light.b)); light = mix(1. - exp(-1.1 * light), light * (1. - exp(-1.1 * top)) / max(top, 1e-5), .42);
  color = vec4(pow(light, vec3(1. / 2.2)) + (grain - .5) / 255., seen.a) * uFade;
}`;

export function milkyway(gl) {
  let p = null;
  return {
    /** `box` is the part of the picture that it covers, from corner to corner, each from -1 to 1. */
    draw(view, box, u) {
      p ??= program(gl, V, F);
      p.use({ ...view, ...u, uBox: box });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
  };
}
