// The shadow of the Earth, seen from the side. In space nobody can see a shadow, because there is nothing for the light to fall on. So here is a sheet of fine dust, standing upright through
// the middle of the Earth and the visitor's city, with sunlight streaming along it. Where the Earth is in the way, it stays dark. The dust is made up. How far the light gets is not: the
// air bends some of it around the Earth, and red gets the farthest. See ../umbra.js.
import { EARTH_R } from '../astro.js';
import { RAD, unit } from '../math.js';
import { slowed } from '../umbra.js';
import { facing } from './ball.js';
import { program } from './core.js';
import { BEHIND, FILM, LENS } from './shared.js';

const SHEET_V = `
uniform mat3 uView; uniform vec2 uLens, uShift; out vec3 vRay;
void main() { vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vRay = transpose(uView) * vec3((p - uShift) / uLens, -1.); gl_Position = vec4(p, 0., 1.); }`;
/** All lengths are in radii of the Earth. */
const SHEET_F = `${BEHIND}
in vec3 vRay; out vec4 color;
uniform vec3 uEarth, uAcross, uSun, uSide, uMid; uniform float uRadius, uWide, uCell, uTime, uFade, uHalf;
const float KM = 6378.137, BENT = .0098902;
float hash(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
/** Specks of light on their way, each with a tail behind it. One lane for each of them. */
float specks(float across, float along, float cell, float seed) {
  float x = across / cell, lane = floor(x), off = fract(x) - .5, one = hash(lane + seed), two = hash(lane * 1.7 + seed + 9.), long_ = cell * mix(26., 60., two);
  float at = fract(along / long_ + one * 7. - uTime * mix(.10, .22, one)), wide = fwidth(x);
  return pow(at, 9.) * smoothstep(1., .985, at) * exp(-off * off * 60. / (1. + 400. * wide * wide)) * (.4 + .6 * two) * smoothstep(.7, .2, wide);
}
void main() {
  float lean = dot(vRay, uAcross); if (abs(lean) < 1e-4) discard;
  float t = dot(uEarth, uAcross) / lean; if (t <= 0.) discard;
  vec3 at = vRay * t; if (hidden(at)) discard;
  vec3 q = (at - uEarth) / uRadius; float r = length(q); if (r < 1.) discard;
  float far = length(q - uMid) / uWide, fall = exp(-far * far * 1.1) * smoothstep(1., 1. + .05 * uWide, r); if (fall < .004) discard;
  // How far the middle of the Sun stands over the edge of the Earth from here, and how much of the light that the air has bent gets here.
  float over = acos(clamp(-dot(q, uSun) / r, -1., 1.)) - asin(1. / r), bent = BENT * (1. + sqrt(1. - exp(-1.273 * (r - 1.) * KM / 8.)));
  float red = clamp((over + uHalf + bent) / bent, 0., 1.), direct = smoothstep(-uHalf, uHalf, over);
  float along = -dot(q, uSun), across = dot(q, uSide);
  float dots = specks(across, along, uCell, 0.) + .7 * specks(across + 3.3, along, uCell * 1.9, 40.);
  vec3 gold = vec3(1., .80, .47), ember = mix(vec3(.95, .10, .03), vec3(1., .42, .12), red);
  vec3 c = gold * direct * (.075 + .62 * dots) + ember * (1. - direct) * red * red * (.10 + .55 * dots);
  c += vec3(.10, .17, .36) * .15 * (1. - direct) * (1. - red) * smoothstep(0., .5, along) * smoothstep(1., 1.5, r); // the night itself
  color = vec4(c * fall * uFade, 0.);
}`;

/**
 * The Sun as it comes up behind the Earth, for somebody out in space. The air bends its light around the edge, so its first rays come from a place where it isn't: a thin red line along the
 * edge of the world. For every pixel, this follows a few rays back through the air, and looks whether they end on the Sun. The same sums as in rayPast() in ../umbra.js.
 */
const DAWN_V = `${LENS}
uniform vec3 uTo, uX, uY; uniform float uWide; out vec3 vRay;
void main() { vec2 q = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uWide; vRay = uTo + uX * q.x + uY * q.y; gl_Position = lens(vRay * 100.); }`;
const DAWN_F = `${FILM}
in vec3 vRay; out vec4 color;
uniform vec3 uTo, uDown; uniform float uHalf, uFar, uHigh, uFade;
const float KM = ${EARTH_R}, BENT = .0098902, THIN = 8., LIFT = 1.786; const vec3 TAKEN = vec3(.0564, .136, .2663) * 38.;
float passing(float x) { float z = max(0., x - LIFT); for (int i = 0; i < 3; i++) { float more = LIFT * exp(-z / THIN); z -= (z + more - x) / (1. - more / THIN); } return max(0., z); }
void main() {
  vec3 ray = normalize(vRay), aside = cross(ray, uDown); float ahead = dot(ray, uDown), pass = length(aside), lowest = uFar * pass - KM, wide = max(fwidth(lowest), 1e-4), top = lowest + wide * .5; if (ahead > 0. && top < LIFT) discard;
  vec3 toward = normalize(uDown - ray * ahead); float blur = fwidth(length(ray - uTo)) * .7; vec3 sum = vec3(0.);
  float from = ahead > 0. ? max(LIFT, lowest - wide * .5) : uHigh, span = ahead > 0. ? top - from : 0.;
  for (int i = 0; i < 14; i++) {
    float u = (float(i) + .5) / 14., z = ahead > 0. ? passing(from + span * u * u) : uHigh, share = ahead > 0. ? sqrt(1. - exp(-1.273 * max(uHigh - z, 0.) / THIN)) : 0.;
    float thin = exp(-z / THIN) * (1. + share), bent = BENT * thin; vec3 back = ray * cos(bent) + toward * sin(bent);
    sum += exp(-TAKEN * thin - 1.52 * thin * exp(-z / 1.5)) * smoothstep(uHalf + blur, uHalf - blur, length(back - uTo)) * 2. * u / 14. * (ahead > 0. ? span / wide : 1.);
  }
  color = vec4(film(sum * vec3(1., .95, .88) * 9000.) * uFade * step(1e-7, sum.r), 0.);
}`;

export function shadows(gl) {
  const sheet = program(gl, SHEET_V, SHEET_F),
    dawn = program(gl, DAWN_V, DAWN_F);
  return {
    /** `to` is the way to the middle of the Sun, `half` half of its width in radians, `down` the way to the middle of the Earth, and `high` how many km up we are. */
    sunrise(f, { to, half, down, high, fade }) {
      const { uX, uY } = facing(to, f.right);
      dawn.use({ ...f.view, uTo: to, uX, uY, uWide: Math.tan(1.7 * RAD), uDown: unit(down), uHalf: half, uFar: (EARTH_R + high) * slowed(high), uHigh: high, uFade: fade });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** `at` and `radius` are the Earth's, `across` is square to the sheet, `sun` and `side` lie in it, and `mid` is the middle of what we look at, in radii from the middle of the Earth. */
    sheet(f, { at, radius, across, sun, side, mid, wide, cell, half, fade }) {
      sheet.use({ ...f.view, uEarth: at, uRadius: radius, uAcross: across, uSun: sun, uSide: side, uMid: mid, uWide: wide, uCell: cell, uHalf: half, uFade: fade, uBall: f.hide });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
