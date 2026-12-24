// The ground from which someone watches a rocket leave: hills far behind the pad, the land that it stands on, and what lies between there and our feet,
// which is water, grass, steppe or sand. The shape of all this is made up. It is measured in meters from the eye, along the axes of the sky.
import { program } from './core.js';
import { AIR, FILM, NOISE_MAP } from './shared.js';

const SHORE_V = `
uniform mat3 uView; uniform vec2 uLens, uShift; out vec3 vRay;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vRay = transpose(uView) * vec3((q - uShift) / uLens, -1.); gl_Position = vec4(q, 0., 1.); }`;

const SHORE_F = `${NOISE_MAP}${FILM}${AIR}
in vec3 vRay; out vec4 color;
uniform vec3 uEast, uNorth, uSunlight, uSky, uFire, uFirelight, uLampAt[3], uLamplight; uniform int uOver;
uniform float uToPad, uFar, uHigh, uHills, uSeed, uPx, uTime, uFront, uFade;
const int SEA = 0, GRASS = 1, STEPPE = 2, SAND = 3, TREES = 4;
/** The light of the sky in a direction, as light and not as it shows on the screen. The way back from film. */
vec3 skyAt(vec3 d) { return -log(1. - min(linear(air(d) / uLit.z), vec3(.985))) / 1.2; }
/** Noise along a line, and whether something of that size can still be told apart. */
float along(float x, float k) { return noise(vec3(x, uSeed * 1.7 + k * 5.3, k)); }
float fine(float size, float dot_) { return smoothstep(.9, .25, dot_ / size); }
/** How far up the hills behind the pad reach, and the bushes and trees around it, in radians. x is in meters, at the distance of the pad. */
float ridge(float a) {
  float h = along(a * 2.6, 1.) * .62 + along(a * 7.1, 2.) * .30 + along(a * 19., 3.) * .13 + along(a * 53., 4.) * .055 * fine(.02, uPx) + along(a * 170., 5.) * .02 * fine(.006, uPx) + along(a * 600., 6.) * .007 * fine(.0017, uPx);
  return uHills * max(.12, h * 1.7 - .35);
}
float bushes(float x, float tall) {
  float dots = uPx * uFar, open = .25 + .75 * smoothstep(130., 330., abs(x + 40. * (along(x / 90., 7.) - .5)));
  return tall * open * (.30 + .55 * along(x / 74., 8.) + .30 * (along(x / 15., 9.) - .5) * fine(15., dots) + .26 * (along(x / 4.6, 10.) - .5) * fine(4.6, dots) + .16 * (along(x / 1.7, 11.) - .5) * fine(1.7, dots));
}
/** The light of something small on the water: the share of the ripples that lean just so. Whatever is too small to be seen by itself is in "rest". */
vec3 glitter(vec3 d, vec3 n, vec3 to, vec3 light, float rest, float down) {
  vec3 h = normalize(to - d); float c = max(dot(h, n), .05), lean = (1. - c * c) / (c * c), f = .02 + .98 * pow(1. - max(dot(h, to), 0.), 5.);
  return light * f * exp(-lean / (2. * rest)) / (25.13 * rest * max(down, .30 * sqrt(rest)) * c * c * c * c);
}
vec3 fireAt(vec3 p, vec3 n, float wrap) { vec3 to = uFire - p; float d2 = dot(to, to); return uFirelight * max(0., (dot(n, to) / sqrt(d2) + wrap) / (1. + wrap)) / (d2 + 1e3); }

vec3 water(vec3 d, vec3 ahead, float far, float down) {
  vec3 up = uZenith.xyz; vec2 at = vec2(dot(ahead, uEast), dot(ahead, uNorth)) * far, tilt = vec2(0.); float deep = far * far / uHigh * uPx, rest = .0010;
  float gust = noise(vec3(at / 260. + uTime * .004, 3.)) * .6 + noise(vec3(at / 71. + uTime * .011, 5.)) * .4;
  for (int i = 0; i < 4; i++) {
    float size = i == 0 ? 33. : i == 1 ? 8.1 : i == 2 ? 2.1 : .55, steep = (i == 0 ? .030 : i == 1 ? .052 : i == 2 ? .075 : .080) * (.55 + .9 * gust), see = smoothstep(.9, .2, deep / size);
    vec3 q = vec3(at / size + float(i) * 11.3, uTime * (i == 0 ? .11 : i == 1 ? .24 : i == 2 ? .5 : 1.)); q.xy += uTime * vec2(.03, .021) * float(i + 1);
    tilt += (vec2(noise(q), noise(q + vec3(41., 17., 5.))) * 2. - 1.) * steep * 1.7 * see; rest += steep * steep * .42 * (1. - see * see);
  }
  vec3 n = normalize(up - uEast * tilt.x - uNorth * tilt.y); float facing = dot(-d, n); if (facing < .02) { n = normalize(n - d * (.02 - facing)); facing = .02; }
  float rough = sqrt(rest), f = .02 + .98 * pow(1. - min(facing + .62 * rough, 1.), 5.); vec3 back = reflect(d, n), flat_ = back - up * dot(back, up);
  vec3 sky = skyAt(normalize(flat_ + up * (abs(dot(back, up)) + 1.15 * rough))), p = ahead * far - up * uHigh;
  sky *= mix(.5, 1., smoothstep(.0, .0035, uHigh / far - uHigh / uFar)); // the land behind it is dark, and so is its image
  vec3 c = sky * f + vec3(.010, .034, .044) * (uSunlight * max(dot(up, uSun), 0.) * .5 + uSky * 1.6) * (1. - f);
  if (dot(up, uSun) > -.01) c += glitter(d, n, uSun, uSunlight * .75, rest + .0004, down);
  if (uMoon.w > 0.) c += glitter(d, n, uMoon.xyz, vec3(.0042, .0046, .0052) * uMoon.w, rest + .0004, down);
  vec3 to = uFire - p; float d2 = dot(to, to); if (uFirelight.r > 0.) c += glitter(d, n, to / sqrt(d2), uFirelight * .2 / (d2 + 1e3), rest + .0006, down);
  if (uLamplight.r > 0.) for (int i = 0; i < 3; i++) { to = uLampAt[i] - p; d2 = dot(to, to); c += glitter(d, n, to / sqrt(d2), uLamplight / (d2 + 1e3), rest + .0002, down); }
  return c;
}
/** Dry ground: its color, and how that differs from place to place. */
vec3 soil(vec2 at, float far, int kind) {
  float dots = far * uPx, deep = dots * min(far / uHigh, 24.), a = noise(vec3(at / 390., 2.)), b = noise(vec3(at / 58., 4.)), c = noise(vec3(at / 9.3, 6.)) - .5, e = noise(vec3(at / 1.7, 8.)) - .5, g = noise(vec3(at / .31, 9.)) - .5;
  float mixed = clamp(a * .55 + b * .45 + c * .5 * fine(9.3, deep) + e * .5 * fine(1.7, deep) + g * .45 * fine(.31, deep), 0., 1.);
  return kind == SAND ? mix(vec3(.21, .155, .095), vec3(.40, .32, .215), mixed) : kind == STEPPE ? mix(vec3(.095, .078, .040), vec3(.25, .205, .115), mixed) : mix(vec3(.022, .036, .012), vec3(.105, .118, .046), mixed);
}
void main() {
  vec3 d = normalize(vRay), up = uZenith.xyz; float high = dot(d, up), e = asin(clamp(high, -1., 1.)); if (e > .15) discard;
  vec3 ahead = normalize(d - up * high); float a = atan(dot(ahead, uEast), dot(ahead, uNorth)) - uToPad; a -= 6.2831853 * floor(a / 6.2831853 + .5);
  // The Earth curves away, so the ground at the pad is a little lower than it would be on a plain.
  float foot = -(uHigh / uFar + uFar / 12.76e6), x = a * uFar, tall = uOver == SEA ? 8. : uOver == TREES ? 15. : uOver == GRASS ? 5. : uOver == STEPPE ? .9 : 1.8, soft = uPx * .8;
  vec3 haze = skyAt(normalize(ahead + up * .012)), light = uSunlight * max(dot(up, uSun), 0.) + uSky * 1.5, leaves = uOver == SAND ? vec3(.20, .155, .10) : uOver == STEPPE ? vec3(.12, .10, .055) : vec3(.022, .036, .014);
  if (uFront < .5) { // what the pad stands in front of
    float hills = ridge(a), wood = foot + bushes(x + 700., tall * 1.15) / uFar; if (e > max(hills, wood) + soft) discard;
    vec3 far = mix(leaves * 1.7 * light, haze, mix(.80, .52, smoothstep(.015, .08, uHills))), lit = vec3(.034, .029, .017) * fireAt(ahead * uFar, -ahead, .5) * (.7 + 3. * along(x / 9., 14.) * along(x / 31., 15.)), near = mix(leaves * light + lit / (1. + 3. * max(lit.r, lit.g)), haze, 1. - exp(-uFar / 27e3));
    float over = smoothstep(wood + soft, wood - soft, e), there = max(over, smoothstep(hills + soft, hills - soft, e)); color = vec4(film(mix(far, near, over)) * uLit.z, 1.) * there * uFade; return;
  }
  float edge = foot + (uOver == SEA ? .00012 : bushes(x, tall * .55) / uFar); if (e > edge + soft) discard;
  float down = max(-high, 1e-5), far = min(uHigh / down, uFar), brim = uOver == SEA ? 34. + 26. * along(a * 5., 12.) + 5. * along(a * 47., 13.) : 1e9; vec2 at = vec2(dot(ahead, uEast), dot(ahead, uNorth)) * far; vec3 p = ahead * far - up * uHigh, c;
  float wet = smoothstep(brim * 1.02, brim * .985, far); // 0 on the water, 1 on the beach
  if (uOver == SEA && wet < 1.) c = water(d, ahead, far, down);
  if (wet > 0.) {
    int kind = uOver == SEA ? SAND : uOver == TREES ? GRASS : uOver; vec3 ground = soil(at, far, kind); if (uOver == SEA) ground *= mix(.34, .8, smoothstep(.98, .72, far / brim));
    vec3 dry = ground * (light + fireAt(p, up, .12)); if (e > foot) dry = leaves * light; dry = mix(dry, haze, 1. - exp(-far / 27e3)); c = uOver == SEA ? mix(c, dry, wet) : dry;
  }
  color = vec4(film(c) * uLit.z, 1.) * smoothstep(edge + soft, edge - soft, e) * uFade;
}`;

export function shoreline(gl) {
  let shore;
  return (f, u) => {
    shore ??= program(gl, SHORE_V, SHORE_F); // it takes a moment to build, so only do that once somebody needs it
    gl.bindVertexArray(gl.empty);
    shore.use({ ...f.view, uNoise: gl.noise, uPx: (2 * Math.tan(Math.atan(1 / f.zoom))) / f.px.h, ...u });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
