// Planets of other stars. Nobody has seen the face of one, so these are made up from what is known: how large each is, how hot, and how much
// light it gets. Worlds of bare rock or ice borrow a map from our own (see scene/exo.js), and the rest are painted here.
import { program } from './core.js';
import { BALL, BALL_V, ballSetUp } from './ball.js';
import { NOISE_MAP } from './shared.js';

/** Clouds all the way down, land and sea under a sky, or molten rock. */
export const CLOUDS = 0,
  LIVING = 1,
  LAVA = 2;

const SURFACE = `${BALL}${NOISE_MAP}
uniform int uKind; uniform vec3 uSeed, uPaint[4], uLamp, uHaze, uEmber[2], uFalloff; uniform vec4 uStyle; uniform float uTime, uLocked, uSpots, uThick, uDusk;
const mat3 TILT = mat3(.00, .80, .60, -.80, .36, -.48, -.60, -.48, .64);
/** How much of something this fine is left when a pixel covers this much of it. */
float shows(float wide) { return smoothstep(.9, .25, wide); }
/** Rough at every scale, around 0. \`wide\` is how much of the ball a pixel covers, and \`size\` how fine the first layer is. */
float rough(vec3 p, int count, float wide) {
  float sum = 0., weight = .5, size = 1.;
  for (int i = 0; i < count; i++) { float there = shows(wide * size); if (there <= 0.) break; sum += (noise(p) - .5) * weight * there; p = TILT * p * 2.03 + 7.3; size *= 2.03; weight *= .52; }
  return sum;
}
vec3 stir(vec3 p) { return vec3(noise(p), noise(p.yzx + 17.3), noise(p.zxy + 41.7)) - .5; }
vec3 three(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec3 turned(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1. - cos(a)); }

/** A planet that is clouds all the way down, combed into bands by its spin. Afterwards \`cover\` is how thick they are there. */
float cover;
vec3 clouds(vec3 b, float wide) {
  float t = uTime * .012, spot = 0., ring = 0.;
  // Storms: whatever is near one is wound around it.
  for (int i = 0; i < 6; i++) {
    if (float(i) >= uSpots) break; vec3 r = three(uSeed + float(i) * 3.7); float high = (r.x < .5 ? -1. : 1.) * mix(.16, .62, r.y), a = r.z * 6.283, large = i == 0 ? .17 : mix(.05, .10, r.y);
    vec3 at = vec3(cos(a) * sqrt(1. - high * high), sin(a) * sqrt(1. - high * high), high), d = b - at; d.z *= 1.7; float off = length(d) / large; if (off > 3.) continue;
    b = turned(b, at, 3.4 * exp(-off * off * .9) * sign(high)); spot += smoothstep(1., .55, off) * (i == 0 ? 1. : .55); ring += smoothstep(.34, 0., abs(off - 1.12)) * .7;
  }
  vec3 p = vec3(b.xy * 2.1, b.z * 5.4) + uSeed, w = stir(p + t) + stir(p * 2.7 - t * 1.7) * .45, v = stir(vec3(b.xy * 9. + w.xy * 1.9, b.z * 27. + w.z * 2.2) + uSeed + t * 3.);
  float polar = smoothstep(.72, .95, abs(b.z)), wild = uStyle.z, y = b.z + w.z * .055 * wild + v.z * .016 * wild;
  float band = noise(vec3(uSeed.x, uSeed.y, y * uStyle.x)) * .6 + noise(vec3(uSeed.z, 3., y * uStyle.x * 2.3)) * .4, belt = smoothstep(.30, .66, band); // 0 in the dark belts, 1 in the bright zones
  float fine = rough(vec3(b.xy * 13. + v.xy * 2.3 * wild + w.xy * 3., y * 62. + v.z * 2.4 * wild) + uSeed, 5, wide * 40.), curl = rough(b * 9. + v * 1.6 + uSeed, 6, wide * 9.);
  float mist = noise(vec3(uSeed.y, y * uStyle.x * 1.3, 9.));
  belt = mix(belt, .42 + curl * 1.3, polar * .8);
  vec3 c = mix(uPaint[0], uPaint[1], clamp(belt + fine * uStyle.y * 1.5 + curl * uStyle.y * mix(1.5, .5, belt), 0., 1.)); c = mix(c, uPaint[2], smoothstep(.52, .82, mist + fine * .5) * .75);
  c = mix(c, uPaint[3], clamp(spot, 0., 1.) * (.8 + fine)); c = mix(c, uPaint[1], clamp(ring, 0., 1.) * .5 * uStyle.y);
  c *= 1. + (fine * 1.1 + curl * .8) * uStyle.y * (1. - .5 * uStyle.w); cover = clamp(belt + curl * .8, 0., 1.);
  return c;
}

/** Cells that crowd each other: how far we are from the edge between the two nearest ones, and a number that belongs to this one. */
vec2 plates(vec3 p) {
  vec3 i = floor(p), f = p - i; float a = 9., b = 9., own = 0.;
  for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec3 o = vec3(x, y, z), r = three(i + o + uSeed), d = o + r - f; float l = dot(d, d);
    if (l < a) { b = a; a = l; own = r.x; } else if (l < b) b = l;
  }
  return vec2(sqrt(b) - sqrt(a), own);
}
vec3 ember; // light of its own
/** So close to its star that the rock is molten: a sea of it under the star, and a dark crust with glowing cracks around that. */
vec3 lava(vec3 b, float wide) {
  float t = uTime * .02; vec3 w = stir(b * 2.3 + uSeed) + stir(b * 6.1 + uSeed) * .5, v = stir(b * 15. + w * 2. + uSeed) * .5;
  float under = uLocked > 0. ? b.x : .25, ground = rough(b * 4. + w * 1.1 + uSeed, 8, wide * 4.), high = rough(b * 1.7 + w * .8 + uSeed + 4., 4, wide * 2.), sea = smoothstep(.40, .66, under + high * 1.3 + ground * .35);
  // Cracks run where two kinds of ground meet, some wide and most as thin as a hair, and there are more of them where it is hotter.
  float a = abs(rough(b * 3.1 + w * 1.7 + v * .35, 5, wide * 3.)), c = abs(rough(b * 8.3 + w * 2.6 + v * 1.1 + 9., 5, wide * 8.)), d = abs(rough(b * 21. + w * 4. + v * 2.4 + 5., 4, wide * 21.)), heat = clamp(.34 + .62 * under + high * .8, .04, 1.);
  float crack = exp(-a * mix(90., 34., heat)) + exp(-c * mix(120., 46., heat)) * .7 * smoothstep(-.12, .16, high + under * .2) + exp(-d * mix(170., 70., heat)) * .5 * smoothstep(.45, .95, heat + ground * .5);
  vec2 drift = plates(b * 9. + w * 2.4 + v * 1.6 + vec3(t, 0., t * .6)); float raft = smoothstep(.02, .20, drift.x) * smoothstep(.30, .72, drift.y * .55 + noise(b * 5. + w * 1.5 + uSeed - t) * .6 + (1. - heat) * .5), flow = .55 + 1.9 * abs(rough(b * 6. + w * 3. + v * 2. + vec3(0., t, 0.), 6, wide * 6.));
  ember = mix(uEmber[0], uEmber[1], smoothstep(.1, 1., heat)) * mix(crack * mix(.35, 1., heat), flow * mix(1., .10, raft), sea) + uEmber[0] * .03 * heat;
  return mix(uPaint[0], uPaint[1], clamp(.42 + ground * 2.2, 0., 1.)) * mix(1., .4, sea);
}

float height(vec3 b, float wide) { vec3 p = b * uStyle.x + uSeed, w = stir(p * 1.2); return rough(p + w * .9, 9, wide * uStyle.x) + rough(p * 3.1 + 11., 3, wide * uStyle.x * 3.) * .22; }
/** What clouds there would be: a deck of them under the star that never moves on, or belts of weather on a world that turns. */
float weather(vec3 b, float wide, int count) {
  float t = uTime * .006; vec3 w = stir(b * 1.9 + uSeed + t) * 1.5; w += stir(b * 4.6 + w + t * 2.) * .55; float n = rough(b * vec3(2.6, 2.6, 4.2) + w * 1.25 + uSeed + 3., count, wide * 3.);
  float more = uLocked > 0. ? mix(-.13, .19, smoothstep(.15, .93, b.x)) - .05 * smoothstep(.2, -.5, b.x) : .07 * cos(b.z * 11.) - .02;
  return smoothstep(-.02, .24, n + more + uStyle.w);
}
/** A guess at a kinder world: land, sea and ice under a sky of clouds. */
vec3 living(vec3 b, vec3 up, float wide, out vec3 lean, out float wet, out float white) {
  float h = height(b, wide), shore = uStyle.y, warm = uLocked > 0. ? b.x : 1.05 - 1.45 * abs(b.z), step_ = max(wide * 1.5, .0012);
  vec3 east = normalize(cross(vec3(0., 0., 1.), b) + vec3(1e-5, 0., 0.)), north = cross(b, east); float land = smoothstep(-.004, .004, h - shore);
  lean = b - (east * (height(normalize(b + east * step_), wide) - h) + north * (height(normalize(b + north * step_), wide) - h)) / step_ * .055 * land; lean = normalize(lean);
  float edge_ = warm + rough(b * 5. + uSeed + 9., 6, wide * 5.) * .55 + (h - shore) * -.35 * land, ice = smoothstep(uStyle.z + .03, uStyle.z - .03, edge_), dry = noise(b * 3.4 + uSeed + 20.) + rough(b * 14. + uSeed, 4, wide * 14.) * .8;
  vec3 rock = mix(uPaint[0], uPaint[1], smoothstep(.3, .72, dry)); rock = mix(rock, uPaint[1] * 1.25, smoothstep(.10, .34, h - shore));
  vec3 sea = mix(uPaint[2], uPaint[2] * 2.4 + vec3(.0, .035, .035), smoothstep(.09, .0, shore - h)), floe = mix(vec3(.60, .70, .80), vec3(.88, .92, .95), smoothstep(-.1, .16, rough(b * 12. + uSeed, 5, wide * 12.)));
  floe *= 1. - .35 * smoothstep(.05, 0., plates(b * 13. + stir(b * 9.) * .8).x) * (1. - land);
  wet = (1. - land) * (1. - ice); white = weather(b, wide, 7); return mix(mix(sea, rock, land), floe, ice);
}

void main() {
  meet(1.); vec3 up = upward(), b = transpose(uTurn) * ball; float sun = dot(up, uSun), seen = clamp(dot(up, toEye), 0., 1.), wide = length(fwidth(b)) * .7; vec3 c = vec3(0.); ember = vec3(0.);
  if (past > 1. + uThick * 9. + .01) discard;
  if (edge > 0.) {
    float left = sunlit(unrounded(ball));
    if (uKind == ${CLOUDS}) {
      vec3 day = pow(vec3(max(sun, 1e-4)), uFalloff) * pow(vec3(max(seen, .06)), uFalloff - 1.) * smoothstep(-.03, .10, sun); c = clouds(b, wide) * day * left;
      if (uEmber[0].r + uEmber[1].r > 0.) { // so hot that it glows. The wind carries the hottest spot a little to the east of where the star is overhead
        float under = uLocked > 0. ? dot(b, vec3(.94, .34, 0.)) : .2; ember = mix(uEmber[0], uEmber[1], smoothstep(-.35, .95, under)) * mix(1.25, .35, cover) * mix(.55, 1., seen);
      }
    } else if (uKind == ${LAVA}) c = lava(b, wide) * max(0., sun) * mix(.55, 1., seen) * smoothstep(-.02, .05, sun) * left;
    else {
      vec3 lean; float wet, white; vec3 ground = living(b, up, wide, lean, wet, white), way = transpose(uTurn) * uSun; float low = max(0., dot(uTurn * lean, uSun)) * smoothstep(-.02, .06, sun);
      float shade = weather(normalize(b + (way - b * dot(way, b)) * .012), wide, 5); vec3 dusk = mix(vec3(1.), exp(-uHaze * uDusk / max(sun + .08, .05)), step(0., uDusk));
      vec3 half_ = normalize(uSun + toEye); float mirror = pow(max(dot(up, half_), 0.), 260.) * 2.6 + pow(max(dot(up, half_), 0.), 34.) * .20, veil = mix(.10, 1., pow(1. - seen, 1.8));
      c = ground * low * (1. - .55 * shade) + mirror * wet * (1. - shade) * smoothstep(0., .1, sun) * vec3(1., .95, .86);
      float puff = clamp(1. + (white - shade) * 1.5, .55, 1.5); c = mix(c, vec3(.92, .93, .95) * (max(0., sun) * .95 + .03 * smoothstep(-.1, .1, sun)) * puff, white * .94);
      c = c * mix(vec3(1.), dusk, .8) * (1. - veil * .35) + uHaze * veil * smoothstep(-.16, .5, sun) * .62; c *= left;
    }
    if (uKind != ${LIVING}) c += uHaze * pow(1. - seen, 3.2) * max(0., sun + .14) * left;
    c = c * uLamp + ember; c *= edge;
  }
  // The rim of its air against the dark, where the star shines through it.
  if (uThick > 0. && edge < 1.) { float high = max(0., past - 1.), lit = smoothstep(-.12, .55, dot(normalize(across), uSun)); c += (uHaze * uLamp * lit * 1.1 + uEmber[0] * .25) * exp(-high / uThick) * (1. - edge); }
  color = vec4(film(c), edge) * uFade;
}`;

export function aliens(gl) {
  const planet = program(gl, BALL_V, SURFACE);
  /** `look` is what lookOfPlanet in scene/aliens.js worked out for it. */
  return (f, ball, { kind, seed, paint, style, lamp, haze, thick = 0, ember = [0, 0, 0, 0, 0, 0], falloff = [0.95, 0.93, 0.9], spots = 0, locked = false, dusk = 0, flat = 0 }) => {
    planet.use({
      ...ballSetUp(f, { ...ball, flat }, 1.02 + thick * 9),
      uNoise: gl.noise,
      uKind: kind,
      uSeed: seed,
      uPaint: paint.flat(),
      uStyle: style,
      uLamp: lamp,
      uHaze: haze,
      uThick: thick,
      uEmber: ember,
      uFalloff: falloff,
      uSpots: spots,
      uLocked: locked ? 1 : 0,
      uDusk: dusk,
    });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
