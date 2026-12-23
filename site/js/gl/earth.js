// Earth from outside: land, sea, clouds, towns at night, and the air around it all.
//
// The air is worked out rather than painted. Sunlight is scattered by air on its way to us, blue far more than red, so the edge of
// the day is blue, the edge of the night is orange, and distant ground turns pale. See `airlight`.
import { program } from './core.js';
import { BALL, BALL_V, ballSetUp } from './ball.js';
import { NOISE_MAP } from './shared.js';

const EARTH = `${BALL}${NOISE_MAP}
uniform sampler2D uMap, uClouds, uNight, uSea; uniform float uCloudy, uAir; uniform vec3 uMoon;
/** How much red, green and blue light air scatters on a path straight up, and how much ozone swallows. */
const vec3 AIR = vec3(.0464, .108, .265), OZONE = vec3(.010, .028, .0013);
const float SUNLIGHT = 1.9;

/**
 * How much air a path crosses on its way out to space, where straight up from the ground is 1. It starts h up, counted in the 8 km
 * over which air thins to a third, and leans so that c is the cosine of its angle from straight up. This is Christian Schueler's
 * approximation of the Chapman function.
 */
float airmass(float h, float c) {
  float r = 1. / uAir + h, k = sqrt(1.5708 * r);
  if (c >= 0.) return k / ((k - 1.) * c + 1.) * exp(-h);
  float low = r * sqrt(max(0., 1. - c * c)); return 2. * sqrt(1.5708 * low) * exp(min(1. / uAir - low, 50.)) - k / ((1. - k) * c + 1.) * exp(-h);
}
vec3 through(float h, float c) { return exp(-(AIR + OZONE + .015) * max(0., airmass(h, c))); }

/** The light air adds along our line of sight, whether that ends on the ground or passes by. A few samples, spread where the air is. */
vec3 airlight(bool ends) {
  float seen = dot(ball, toEye), turn = dot(toEye, uSun), high = max(0., past - 1.); vec3 sum = vec3(0.); int count = ends ? 4 : 6;
  for (int i = 0; i < count; i++) {
    float share = (float(i) + .5) / float(count), s, weight;
    if (ends) { float h = -log(share) * uAir; s = sqrt(seen * seen + 2. * h + h * h) - seen; weight = (1. + h) / (s + seen) / float(count); }
    else { float z = share - .5; s = sqrt(uAir) * z * (2.35 + 5.2 * z * z); weight = sqrt(2. * PI / uAir) * exp(-high / uAir) / float(count); } // spread like a bell
    vec3 p = (ends ? ball : across) + toEye * s; float r = length(p), h = max(0., r - 1.) / uAir; p /= r;
    // Light that was scattered on its way is not all lost: much of it still gets here. That keeps dusk blue instead of brown.
    sum += exp(-(AIR + OZONE) * (max(0., airmass(h, dot(p, uSun))) * .55 + max(0., airmass(h, dot(p, toEye))))) * weight;
  }
  float haze = .4375 / (4. * pow(1.5625 + 1.5 * turn, 1.5));                                                             // dust throws light forward
  return sum * (AIR * .1875 * (1. + turn * turn) * 1.35 + (ends ? .002 : .012) * haze);
}

/** In satellite photos cloud is what is bright and gray. There are none where the noon Sun is lower than 10 degrees, so fade out before that. */
vec2 cloudAt(vec2 at, float noon) {
  vec3 s = textureGrad(uClouds, at, stepX * .7, stepY * .7).rgb; float low = min(s.r, min(s.g, s.b)), high = max(s.r, max(s.g, s.b));
  return vec2(smoothstep(.30, .86, low) * (1. - smoothstep(.10, .30, high - low)) * smoothstep(.19, .34, noon) * uCloudy, low);
}

vec3 surface(vec3 up, vec3 b) {
  vec3 land = read(uMap).rgb, sunny = transpose(uTurn) * uSun; float sun = dot(up, uSun), seen = max(dot(up, toEye), .02);
  float sea = read(uSea).r * (1. - smoothstep(.20, .45, land.g)), noon = 1.5708 - abs(asin(clamp(b.z, -1., 1.)) - asin(clamp(sunny.z, -1., 1.)));
  // The cloud above, and the cloud a little closer to the Sun: that one shades the ground here, and its own far side.
  vec2 cloud = cloudAt(mapAt, noon); vec3 ahead = normalize(b + (sunny - b * sun) * min(.0024 / max(sun, .1), .016));
  float shade = cloudAt(vec2(.5 + atan(ahead.y, ahead.x) / (2. * PI), .5 - asin(clamp(ahead.z, -1., 1.)) / PI), noon).x;

  float slope = max(0., dot(uTurn * leaning(b), uSun)) * smoothstep(-.03, .05, sun); vec3 sunlight = pow(through(0., sun), vec3(.8)), sky = vec3(.045, .075, .12) * smoothstep(-.12, .30, sun);
  vec3 ground = linear(land) + vec3(.001, .006, .020) * sea, c = ground * (slope * sunlight * (1. - shade * .62) + sky);
  // Sunlight thrown back by waves. Their slopes are spread around level, so the bright patch is wide and soft, and wind ruffles it.
  vec3 half_ = normalize(uSun + toEye); float level = max(dot(up, half_), .05), tilt = (1. - level * level) / (level * level);
  float rough = mix(.004, .036, noise(b * 11.) * .5 + noise(b * 31. + 7.) * .3 + noise(b * 90. + 3.) * .2);
  float glint = (.02 + .98 * pow(1. - max(0., dot(half_, toEye)), 5.)) * exp(-tilt / rough) / (rough * 4. * seen * pow(level, 4.));
  c += min(glint, 1.2) * sea * (1. - shade * .8) * sunlight * smoothstep(0., .08, sun);
  // Clouds are high enough to catch the Sun a little before the ground does, and a little after.
  float puff = clamp(1. + (cloud.x - shade) * 1.3 * (1. - .55 * max(sun, 0.)), .5, 1.6);
  vec3 white = mix(vec3(.62, .65, .70), vec3(.88), smoothstep(.45, .95, cloud.y)) * (max(0., sun * .97 + .03) * through(.9, sun) * puff + sky * 1.4);
  // Straight down, cameras are set to see through the haze. Toward the edge nothing can.
  float veil = mix(.22, 1., pow(1. - seen, 1.6)); c = mix(c, white, cloud.x) * pow(through(0., seen), vec3(veil)) + airlight(true) * veil;

  vec3 night = read(uNight).rgb; float dark = 1. - smoothstep(-.12, .04, sun), city = pow(max(0., night.r - .20) / .80, 1.35);
  vec3 late = (vec3(1., .60, .24) * city * 1.8 + linear(night) * vec3(.26, .36, .60) * .45) * (1. - cloud.x * .8);
  late += mix(ground * vec3(1.0, 1.3, 2.0), vec3(.60, .74, 1.), cloud.x) * max(0., dot(up, uMoon)) * .07;                     // moonlight
  return c * SUNLIGHT + late * dark;
}

void main() {
  meet(1.); vec3 up = upward(), b = transpose(uTurn) * up; findOnMap(b); if (past - 1. > uAir * 8. && past > 1.022) discard;
  vec3 c = edge > 0. ? film(surface(up, b)) * edge : vec3(0.);
  if (edge < 1.) {
    float glow = uAir > .0013 ? 0. : exp(-pow((past - 1.0145) / .0028, 2.)) * .010;                                       // close up: air glows faintly by itself, 95 km high
    c += film(airlight(false) * SUNLIGHT + vec3(.35, 1., .45) * glow) * (1. - edge);
  }
  color = vec4(c * uFade, edge * uFade);
}`;

export function earthDrawer(gl) {
  const earth = program(gl, BALL_V, EARTH);
  /** `moon` points at the Moon, and is as long as its light is strong. */
  return (f, ball, { map, clouds, night, sea, relief, moon }) => {
    // Seen from far away the air would be thinner than a pixel. Never draw it quite that thin.
    const pixels = f.pixels(ball.radius / f.scale, Math.hypot(...ball.at) / f.scale) * f.px.ratio,
      air = Math.min(0.012, Math.max(0.00125, 1.4 / pixels));
    earth.use({
      ...ballSetUp(f, ball, 1 + Math.max(0.024, air * 8)),
      uMap: map,
      uClouds: clouds ?? map,
      uCloudy: clouds ? 1 : 0,
      uNight: night,
      uSea: sea,
      uRelief: relief,
      uSteep: 0.25,
      uMoon: moon,
      uAir: air,
      uNoise: gl.noise,
    });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
