// The lamps of towns at night, seen from low above. The map of the world's lights has one dot for every kilometre or more, so up close a city would be a blur. Here its light is broken up into
// single lamps along streets: as many as the map has light for, and no more. Where each of them stands is made up.
//
// The streets are a grid on the ground, laid over and over again at twice the size, so that there are always lamps a few pixels apart, however high we are: from a plane every street has
// its own, and from space they are whole blocks. Nothing here is a list of lamps. Each pixel works out which of them it is on.
import { EARTH_R } from '../astro.js';
import { DEG, RAD, apply, cross, dot, len, mul, smooth, transpose, unit } from '../math.js';

/** Goes after BALL and NOISE_MAP. */
export const LAMPS = `
uniform float uLamps, uLampHigh, uLampPixel; uniform vec2 uLampFrom; uniform vec3 uLampUp, uLampX, uLampY; // see lampsSetUp
vec4 four(vec2 cell, float seed) {
  uvec2 c = uvec2(ivec2(cell) + 65536); uint a = c.x * 747796405u + c.y * 2891336453u + uint(seed) * 277803737u; a = (a ^ (a >> 15u)) * 2246822519u; a = (a ^ (a >> 13u)) * 3266489917u; a ^= a >> 16u;
  uint b = a * 747796405u + 2891336453u; b = (b ^ (b >> 16u)) * 277803737u; b ^= b >> 15u; return vec4(a & 65535u, a >> 16u, b & 65535u, b >> 16u) / 65535.;
}
/** The light of the lamps in one pixel. The map says how much there is around there, and lean is the cosine of the angle at which we look down on the ground. */
vec3 lampsHere(float lean, float much) {
  const float KM = ${EARTH_R}, LEAST = .03, APART = 8., DOT = 1.9;
  float c = dot(toEye, uLampUp), high = uLampHigh * (2. + uLampHigh), down = (1. + uLampHigh) * c, s = KM * high / (down + sqrt(max(0., down * down - high))); // stays exact close to the ground
  vec2 way = -vec2(dot(toEye, uLampX), dot(toEye, uLampY)), at = uLampFrom + way * s, ahead = normalize(way + 1e-6);
  float wide = s * uLampPixel, foot = wide * pow(1. / lean, .6), size = max(0., log2(foot * 3.2 / LEAST)), first = floor(size), part = size - first; // how many km of ground a pixel covers, across and along
  at += (vec2(noise(vec3(at / 13., 3.)), noise(vec3(at / 13., 7.))) - .5) * 3.4; // no city is that straight
  vec2 quarter = floor(at / 9. + (vec2(noise(vec3(at / 5., 11.)), noise(vec3(at / 5., 13.))) - .5) * .5); float lie = four(quarter, 99.).x * 1.5708; vec2 turned = at - quarter * 9., v = vec2(cos(lie), sin(lie));
  turned = vec2(dot(turned, v), dot(turned, vec2(-v.y, v.x))) + quarter * 72.; vec2 aheadThere = vec2(dot(ahead, v), dot(ahead, vec2(-v.y, v.x))); // each quarter has its streets run another way
  vec3 sum = vec3(0.); float dense = clamp(much * 2.4, .05, 1.); // toward the edge of a town there are fewer of them, and out in the country one here and there
  for (int i = 0; i < 4; i++) {
    float cell = LEAST * exp2(first + float(i)), share = i == 0 ? 1. - part : i == 3 ? part : 1.; bool small = cell < .6; vec2 p = (small ? turned : at) / cell, one = floor(p), f = p - one, to = small ? aheadThere : ahead;
    vec4 r = four(one, first + float(i)); vec2 street = step(mod(one, APART), vec2(.5)); float on = max(street.x, street.y);
    if (r.x > mix(.10, .94, on) * dense) continue;
    vec2 off = (f - mix(mix(vec2(.25), vec2(.75), r.yz), vec2(.5), street)) * cell; float along = dot(off, to) * lean / wide, across_ = dot(off, vec2(-to.y, to.x)) / wide;
    float tall = cell * lean / wide, broad_ = cell / wide, power = tall * broad_ / (min(DOT, tall) * min(DOT, broad_)) * (.25 + 1.9 * r.w * r.w) * 2.;
    vec3 tint = r.z < .55 ? vec3(1.10, .56, .20) : r.z < .85 ? vec3(1., .72, .42) : vec3(.72, .82, 1.);
    sum += tint * share * power * exp(-(along * along + across_ * across_) / (DOT * DOT * .318));
  }
  return sum / 3. * much / dense;
}`;

/** The streets are laid out from a point on the ground not far from below us, and stay as they are until that is this far away (in radians). */
const FAR = 0.05;
let from = null;
/** What the shader needs: where we are over that ground, in km, as exactly as it takes to stand a few hundred metres above it. */
export function lampsSetUp(f, { at, radius, turn }) {
  const eye = mul(apply(transpose(turn), at), -1 / radius), // from the middle of the Earth, in radii and in axes that turn with it
    high = len(eye) - 1,
    strong = smooth(0.12, 0.05, high);
  if (!strong) return { uLamps: 0 };
  const below = unit(eye);
  if (!from || dot(from.up, below) < Math.cos(FAR)) {
    const lat = (Math.round(Math.asin(below[2]) * DEG * 2) / 2) * RAD,
      lon = (Math.round(Math.atan2(below[1], below[0]) * DEG * 2) / 2) * RAD,
      up = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)],
      east = unit(cross([0, 0, 1], up));
    from = { up, east, north: cross(up, east) };
  }
  return {
    uLamps: strong,
    uLampHigh: high,
    uLampPixel: 2 / (f.zoom * f.px.h),
    uLampFrom: [dot(eye, from.east) * EARTH_R, dot(eye, from.north) * EARTH_R],
    uLampUp: apply(turn, below),
    uLampX: apply(turn, from.east),
    uLampY: apply(turn, from.north),
  };
}
