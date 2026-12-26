// What every ball shares: the square it is drawn on, where our line of sight meets it, and how to read a map of it.
//
// Each ball is a single square facing us. For every pixel we work out exactly where the line of sight meets the surface, so the
// edge is perfectly smooth however close we get.
import { LENS, FILM } from './shared.js';
import { cross, unit, mul, len, dot, add } from '../math.js';

/** vQ is measured in radii from the middle of the square, which is uOff away from the middle of the ball. uFrom runs from the eye to that, also in radii. */
export const BALL_V = `${LENS}
uniform vec3 uFrom, uX, uY, uOff; uniform float uRadius, uReach; out vec2 vQ;
void main() { vQ = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uReach; gl_Position = lens((uFrom + uOff + uX * vQ.x + uY * vQ.y) * uRadius); }`;

export const SOFT = `
/** Up close every dot of a map covers a few pixels. This draws curves between them (a cubic B-spline), because straight lines show as steps. */
vec4 readSoft(sampler2D map, vec2 at, vec2 dots) {
  vec2 p = at * dots - .5, f = fract(p), n = 1. - f; p -= f;
  vec2 a = n * n * n / 6., d = f * f * f / 6., b = 2. / 3. - f * f * (1. - f / 2.), low = a + b, high = 1. - low;
  vec2 from = (p - .5 + b / low) / dots, to = (p + 1.5 + d / high) / dots; // each look-up blends two dots by itself
  return (textureLod(map, from, 0.) * low.x + textureLod(map, vec2(to.x, from.y), 0.) * high.x) * low.y + (textureLod(map, vec2(from.x, to.y), 0.) * low.x + textureLod(map, to, 0.) * high.x) * high.y;
}`;
export const BALL = `
in vec2 vQ; out vec4 color;
uniform vec3 uX, uY, uZ, uOff, uFrom, uSun, uPole; uniform vec4 uLong; uniform mat3 uTurn; uniform float uFlat, uFade;
const float PI = 3.14159265;
vec3 toEye, across, ball; float past, edge;
/** Spinning planets are a little flat, and small moons are long as well. This stretches one until it is round, which makes the rest easy. */
vec3 rounded(vec3 v) { return v + uPole * (dot(v, uPole) * uFlat) + uLong.xyz * (dot(v, uLong.xyz) * uLong.w); }
vec3 unrounded(vec3 v) { return v - uPole * (dot(v, uPole) * uFlat / (1. + uFlat)) - uLong.xyz * (dot(v, uLong.xyz) * uLong.w / (1. + uLong.w)); }
/**
 * Look for a ball \`size\` times as big as this one. Afterwards \`past\` is how far from its middle the line of sight passes, in radii,
 * \`across\` is that nearest point, \`ball\` is where the line meets the surface (once rounded), and \`edge\` fades the rim over one pixel.
 */
void meet(float size) {
  vec3 o = uOff + uX * vQ.x + uY * vQ.y; toEye = -normalize(uFrom + o);
  vec3 p = rounded(o) / size, along = normalize(rounded(uFrom + o));
  across = p - along * dot(p, along); past = length(across); edge = clamp((1. - past) / max(fwidth(past), 1e-7) + .5, 0., 1.);
  ball = across - along * sqrt(max(0., 1. - past * past));
}
/** Straight up from the surface there. */
vec3 upward() { return normalize(rounded(ball)); }

/** A slice can be cut out of a ball, like one from an orange. These two point into the gap, square to its sides, or are zero. */
uniform vec3 uGap[2];
/** 1 where the ball is still there and 0 in the gap, with a soft edge one pixel wide. */
float whole(vec3 at) {
  if (dot(uGap[0], uGap[0]) == 0.) return 1.;
  float deep = min(dot(at, uGap[0]), dot(at, uGap[1])); return clamp(.5 - deep / max(fwidth(deep), 1e-6), 0., 1.);
}

/**
 * Whatever stands between here and the Sun: balls, each with its middle and radius counted in radii of this one. uSunWide is how wide the
 * Sun looks, as a slope, and one over how far away it is.
 */
uniform vec4 uShade[4], uShadePole; uniform vec2 uSunWide;
float inside; // how deep in a full shadow that is, from 0 at its edge to 1 in the middle
/** How much of the Sun can be seen from a point of this ball. */
float sunlit(vec3 at) {
  float left = 1.; vec3 sun = normalize(uSun - at * uSunWide.y); sun = normalize(sun + uShadePole.xyz * dot(sun, uShadePole.xyz) * uShadePole.w); inside = 0.;
  for (int i = 0; i < 4; i++) {
    float r = uShade[i].w; if (r <= 0.) continue;
    vec3 to = uShade[i].xyz - at; to += uShadePole.xyz * dot(to, uShadePole.xyz) * uShadePole.w; float ahead = dot(to, sun); if (ahead <= 0.) continue;
    float off = length(to - sun * ahead) / ahead, wide = r / ahead, full = wide - uSunWide.x; // all as slopes
    left *= 1. - min(1., wide * wide / (uSunWide.x * uSunWide.x)) * (1. - smoothstep(abs(full), wide + uSunWide.x, off));
    if (full > 0.) inside = max(inside, 1. - off / full);
  }
  return left;
}

vec2 mapAt, stepX, stepY; float slim;
/** Find a direction on a map of the whole ball. The two ends of the map meet at longitude 180, and that jump must not count as detail. */
void findOnMap(vec3 b) {
  mapAt = vec2(.5 + atan(b.y, b.x) / (2. * PI), .5 - asin(clamp(b.z, -1., 1.)) / PI); slim = 1. / max(length(b.xy), .004);
  stepX = dFdx(mapAt); stepY = dFdy(mapAt); stepX.x -= round(stepX.x); stepY.x -= round(stepY.x);
}
vec4 read(sampler2D map) { return textureGrad(map, mapAt, stepX * .8, stepY * .8); }
${SOFT}
/**
 * For the maps of tools/make-worlds.py. Toward the poles their dots cover thinner and thinner slivers of ground (\`slim\` is how many fit in
 * a square) but hold no more detail across than down, so we can look as closely as the ground allows. Blending a few of them hides
 * what compression did to each, which would look combed.
 */
vec4 readEven(sampler2D map, vec2 at, vec2 part) {
  vec2 across = stepX * part * vec2(1. / slim, 1.), down = stepY * part * vec2(1. / slim, 1.);
  if (slim < 3.) {
    vec2 dots = vec2(textureSize(map, 0)); float large = max(length(across * dots), length(down * dots)); // how many dots of the map a pixel covers
    vec4 plain = textureGrad(map, at, across, down); return large < .7 ? mix(readSoft(map, at, dots), plain, smoothstep(.35, .7, large)) : plain;
  }
  vec4 sum = vec4(0.); float wide = (slim - 3.) / float(textureSize(map, 0).x);
  for (float i = -3.5; i < 4.; i++) sum += textureGrad(map, at + vec2(wide * i / 8., 0.), across, down);
  return sum / 8.;
}

uniform sampler2D uRelief; uniform float uSteep;
/** Which way is up once the ground leans. The picture has two halves: how it climbs toward the east, and toward the north. */
vec3 leaning(vec3 b, float moreEast) {
  vec2 part = vec2(1., .5); float rim = max(1. / float(textureSize(uRelief, 0).y), .7 * max(abs(stepX.y), abs(stepY.y))); // stay clear of the other half
  vec2 at = vec2(mapAt.x, clamp(mapAt.y, rim, 1. - rim) * .5), climb = vec2(readEven(uRelief, at, part).r, readEven(uRelief, at + vec2(0., .5), part).r) - 128. / 255.; climb.x += moreEast;
  vec3 east = normalize(vec3(-b.y, b.x + 1e-5, 0.)); return normalize(b - (east * climb.x + cross(b, east) * climb.y) * 2. * uSteep);
}

${FILM}`;

/** The square a ball is drawn on: two axes across our line of sight, and one back toward us. */
export function facing(centre, right) {
  const z = unit(mul(centre, -1)),
    x = unit(add(right, mul(z, -dot(right, z))));
  return { uX: x, uY: cross(z, x), uZ: z };
}

const OPEN = { uShade: new Float32Array(16), uShadePole: [0, 0, 1, 0], uSunWide: [1, 0] }, // nothing between it and the Sun
  WHOLE = new Float32Array(6);
/**
 * What every ball needs. `at` and `radius` are in drawing units, measured from the eye. `flat` is how much of its height its spin takes
 * off, and `long` how much longer it is toward longitude 0 than across. `shade` is what stands in its light (see shadow.js), `gap` the slice
 * that is cut out of it (see shake.js), and `reach` how far around it we draw.
 */
export function ballSetUp(f, { at, radius, turn, sun, fade, flat = 0, long = 0, shade = OPEN, gap }, reach) {
  const near = (radius * (1 + long)) / len(at),
    // From close by we see less than half of the ball, and need a wider square to cover it.
    rim = r => r / Math.sqrt(Math.max(1 - ((near * r) / (1 + long)) ** 2, 1e-4));
  return {
    ...f.view,
    ...facing(at, f.right),
    uFrom: mul(at, 1 / radius),
    uRadius: radius,
    uReach: rim(reach * (1 + long)),
    uOff: [0, 0, 0],
    uTurn: turn,
    uPole: turn.map(row => row[2]),
    uFlat: flat / (1 - flat),
    uLong: [...turn.map(row => row[0]), 1 / (1 + long) - 1],
    uSun: sun,
    uFade: fade,
    uGap: gap ? [...gap.sides[0], ...gap.sides[1]] : WHOLE,
    ...shade,
  };
}
