// What every ball shares: the square it is drawn on, where our line of sight meets it, and how to read a map of it.
//
// Each ball is a single square facing us. For every pixel we work out exactly where the line of sight meets the surface, so the
// edge is perfectly smooth however close we get.
import { LENS } from './shared.js';
import { cross, unit, mul, len, dot, add } from '../math.js';

/** vQ is measured in radii from the middle. uFrom runs from the eye to the middle, also in radii. */
export const BALL_V = `${LENS}
uniform vec3 uFrom, uX, uY; uniform float uRadius, uReach; out vec2 vQ;
void main() { vQ = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uReach; gl_Position = lens((uFrom + uX * vQ.x + uY * vQ.y) * uRadius); }`;

export const BALL = `
in vec2 vQ; out vec4 color;
uniform vec3 uX, uY, uZ, uFrom, uSun, uPole; uniform mat3 uTurn; uniform float uFlat, uFade;
const float PI = 3.14159265;
vec3 toEye, across, ball; float past, edge;
/** Spinning planets are a little flat. This stretches one along its axis until it is round, which makes the rest easy. */
vec3 rounded(vec3 v) { return v + uPole * (dot(v, uPole) * uFlat); }
/**
 * Look for a ball \`size\` times as big as this one. Afterwards \`past\` is how far from its middle the line of sight passes, in radii,
 * \`across\` is that nearest point, \`ball\` is where the line meets the surface (once rounded), and \`edge\` fades the rim over one pixel.
 */
void meet(float size) {
  vec3 o = uX * vQ.x + uY * vQ.y; toEye = -normalize(uFrom + o);
  vec3 p = rounded(o) / size, along = normalize(rounded(uFrom + o));
  across = p - along * dot(p, along); past = length(across); edge = clamp((1. - past) / max(fwidth(past), 1e-7) + .5, 0., 1.);
  ball = across - along * sqrt(max(0., 1. - past * past));
}
/** Straight up from the surface there. */
vec3 upward() { return normalize(rounded(ball)); }

vec2 mapAt, stepX, stepY; float slim;
/** Find a direction on a map of the whole ball. The two ends of the map meet at longitude 180, and that jump must not count as detail. */
void findOnMap(vec3 b) {
  mapAt = vec2(.5 + atan(b.y, b.x) / (2. * PI), .5 - asin(clamp(b.z, -1., 1.)) / PI); slim = 1. / max(length(b.xy), .004);
  stepX = dFdx(mapAt); stepY = dFdy(mapAt); stepX.x -= round(stepX.x); stepY.x -= round(stepY.x);
}
vec4 read(sampler2D map) { return textureGrad(map, mapAt, stepX * .8, stepY * .8); }
/**
 * For the maps of tools/make-worlds.py. Toward the poles their dots cover thinner and thinner slivers of ground (\`slim\` is how many fit in
 * a square) but hold no more detail across than down, so we can look as closely as the ground allows. Blending a few of them hides
 * what compression did to each, which would look combed.
 */
vec4 readEven(sampler2D map, vec2 at, vec2 part) {
  vec2 across = stepX * part * vec2(1. / slim, 1.), down = stepY * part * vec2(1. / slim, 1.); if (slim < 3.) return textureGrad(map, at, across, down);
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

vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
/** From light to screen, the way film does it: bright things level off instead of turning flat white. A little grain hides the steps. */
vec3 film(vec3 c) {
  c = max(c, 0.); float top = max(c.r, max(c.g, c.b)), grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  vec3 each = 1. - exp(-1.2 * c), together = c * (1. - exp(-1.2 * top)) / max(top, 1e-5); // leveling each color by itself would bleach them
  return pow(mix(each, together, .65), vec3(1. / 2.2)) + grain / 255.;
}`;

/** The square a ball is drawn on: two axes across our line of sight, and one back toward us. */
function facing(centre, right) {
  const z = unit(mul(centre, -1)),
    x = unit(add(right, mul(z, -dot(right, z))));
  return { uX: x, uY: cross(z, x), uZ: z };
}

/** What every ball needs. `at` and `radius` are in drawing units, measured from the eye. `reach` is how far around it we draw. */
export function ballSetUp(f, { at, radius, turn, sun, fade, flat = 0 }, reach) {
  const near = radius / len(at),
    // From close by we see less than half of the ball, and need a wider square to cover it.
    rim = r => r / Math.sqrt(Math.max(1 - (near * r) ** 2, 1e-4));
  return {
    ...f.view,
    ...facing(at, f.right),
    uFrom: mul(at, 1 / radius),
    uRadius: radius,
    uReach: rim(reach),
    uTurn: turn,
    uPole: turn.map(row => row[2]),
    uFlat: flat / (1 - flat),
    uSun: sun,
    uFade: fade,
  };
}
