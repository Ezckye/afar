// Earth from outside: land, sea, clouds, towns at night, and the air around it all.
//
// The air is worked out rather than painted. Sunlight is scattered by air on its way to us, blue far more than red, so the edge of
// the day is blue, the edge of the night is orange, and distant ground turns pale. See `airlight`.
import { program } from './core.js';
import { BALL, BALL_V, ballSetUp } from './ball.js';
import { LENS, NOISE_MAP } from './shared.js';
import { LAMPS, lampsSetUp } from './lamps.js';
import { THICKNESS } from './rings.js';
import { RAD, clamp, dot, lerp, mul, smooth, sub } from '../math.js';

const EARTH = `${BALL}${NOISE_MAP}${LENS}${THICKNESS}${LAMPS}
uniform float uRinged; uniform sampler2D uRingGlow; // whether it has rings, from 0 to 1, and how much light they throw on its night side: see scene/rings.js
uniform sampler2D uMap, uClouds, uAfter, uNight, uSea; uniform float uCloudy, uShare, uAir, uWithin, uHigh, uLow, uSlant, uLit; uniform vec3 uMoon; // uLit is 0 if there is no sunlight anywhere in view
/** Finer maps of what is in view, as big as the screen, and which of them there are. (See closeup.js.) */
uniform sampler2D uLandSheet, uCloudSheet, uNightSheet; uniform vec3 uSheets;
vec4 onSheet(sampler2D sheet, float there) { return there > 0. ? texelFetch(sheet, ivec2(gl_FragCoord.xy), 0) : vec4(0.); }
/** How much red, green and blue light air scatters on a path straight up, and how much ozone swallows. */
const vec3 AIR = vec3(.0464, .108, .265), OZONE = vec3(.010, .028, .0013);
const float SUNLIGHT = 1.9;

/**
 * How much air a path crosses on its way out to space, where straight up from the ground is 1. It starts h up, counted in the 8 km
 * over which air thins to a third, and leans so that c is the cosine of its angle from straight up. This is Christian Schueler's
 * approximation of the Chapman function.
 */
float airmass(float h, float c, float round_) {
  float r = round_ + h, k = sqrt(1.5708 * r);
  if (c >= 0.) return k / ((k - 1.) * c + 1.) * exp(-h);
  float low = r * sqrt(max(0., 1. - c * c)); return 2. * sqrt(1.5708 * low) * exp(min(round_ - low, 50.)) - k / ((1. - k) * c + 1.) * exp(-h);
}
float airmass(float h, float c) { return airmass(h, c, 1. / uAir); }
vec3 through(float h, float c) { return exp(-(AIR + OZONE + .015) * max(0., airmass(h, c))); }
/** From the ground up to us, all but the air that is above us. seen is the cosine of the angle from straight up, down there. */
float beyond() { return uHigh > 12. ? 0. : airmass(uHigh, max(0., dot(normalize(-uFrom), toEye))); }
vec3 upTo(float seen) { return exp(-(AIR + OZONE + .015) * max(0., airmass(0., seen) - beyond())); }

/** The light air adds along our line of sight, whether that ends on the ground or passes by. A few samples, spread where the air is. */
vec3 airlight(bool ends) {
  float seen = dot(ball, toEye), turn = dot(toEye, uSun), high = max(0., past - 1.), above = exp(-uHigh), rest = ends ? beyond() : 0.; vec3 sum = vec3(0.); int count = ends ? 4 : 6;
  for (int i = 0; i < count; i++) {
    float share = (float(i) + .5) / float(count), s, weight;
    if (ends) { float h = -log(mix(above, 1., share)) * uAir; s = sqrt(seen * seen + 2. * h + h * h) - seen; weight = (1. + h) / (s + seen) / float(count) * (1. - above); } // none of the air above us
    else { float z = share - .5; s = sqrt(uAir) * z * (2.35 + 5.2 * z * z); weight = sqrt(2. * PI / uAir) * exp(-high / uAir) / float(count); } // spread like a bell
    vec3 p = (ends ? ball : across) + toEye * s; float r = length(p), h = max(0., r - 1.) / uAir; p /= r;
    // Light that was scattered on its way is not all lost: much of it still gets here. That keeps dusk blue instead of brown.
    sum += exp(-(AIR + OZONE) * (max(0., airmass(h, dot(p, uSun), uSlant)) * .55 + max(0., airmass(h, dot(p, toEye)) - rest))) * weight;
  }
  float haze = .4375 / (4. * pow(1.5625 + 1.5 * turn, 1.5));                                                             // dust throws light forward
  return sum * (AIR * .1875 * (1. + turn * turn) * 1.35 + (ends ? .002 : .012) * haze);
}

/** The same for somebody within the air who looks past the ground: from here out into space, with most of the samples close by, where blue comes from. */
vec3 airAhead() {
  vec3 eye = -uFrom, sum = vec3(0.); float far = length(eye), ahead = dot(eye, toEye), top = (ahead > 0. ? past : far) + 5. * uAir, way = ahead + sqrt(max(0., top * top - past * past)), turn = dot(toEye, uSun), before = airmass(uHigh, abs(ahead) / far);
  for (int i = 0; i < 12; i++) {
    float share = (float(i) + .5) / 12.; vec3 p = eye - toEye * way * pow(share, 1.7); float r = length(p), h = max(0., r - 1.) / uAir; p /= r;
    float c = dot(p, toEye), lost = ahead > 0. ? airmass(h, c) - before : before - airmass(h, -c); // only the air between here and there
    sum += exp(-(AIR * .36 + OZONE) * max(0., airmass(h, dot(p, uSun))) - (AIR * .75 + OZONE) * max(0., lost) - h) * pow(share, .7); // light that is scattered more than once still gets here
  }
  return sum * way * 1.7 / 12. / uAir * (AIR * .1875 * (1. + turn * turn) * 1.35 + .012 * .4375 / (4. * pow(1.5625 + 1.5 * turn, 1.5)));
}

/**
 * In satellite photos cloud is what is bright and gray. There are none where the noon Sun is lower than 10 degrees, so fade out before
 * that. While one day gives way to the next, uShare says how much of uAfter shows. The finer maps have that done already.
 */
vec2 cloudAt(vec2 at, vec4 finer, float noon) {
  vec3 s = textureGrad(uClouds, at, stepX * .7, stepY * .7).rgb; if (uShare > 0.) s = mix(s, textureGrad(uAfter, at, stepX * .7, stepY * .7).rgb, uShare); s = s * (1. - finer.a) + finer.rgb; float low = min(s.r, min(s.g, s.b)), high = max(s.r, max(s.g, s.b));
  return vec2(smoothstep(.30, .86, low) * (1. - smoothstep(.10, .30, high - low)) * smoothstep(.19, .34, noon) * uCloudy, low);
}

/** How steep the waves are: .03 is a usual breeze. Wind ruffles the sea unevenly, in patches and long streaks. \`fine\` is how much of the ball a pixel covers. */
float waves(vec3 b, float fine) {
  vec3 p = (b + (vec3(noise(b * 21.), noise(b * 21. + 40.), noise(b * 21. + 80.)) - .5) * .04) * vec3(.55, .55, 1.); float sum = 0., size = 9., weight = .42;
  for (int i = 0; i < 7; i++) { sum += (noise(p * size + float(i) * 9.) - .5) * weight * (1. - smoothstep(.2, .5, fine * size)); size *= 2.7; weight *= 1.02; }
  return .012 * pow(5., clamp(.5 + sum, 0., 1.));
}

/**
 * How much of the Sun shows from the ground there. The Moon's shadow is so narrow that it matters that the Earth is a little flat: maps are
 * drawn for that, though we draw it round.
 */
float left;
float moonPast(vec3 b) { return sunlit(uTurn * (b * vec3(1., 1., .99330562)) / sqrt(1. - .00669438 * b.z * b.z)); }

/** What rings over the equator leave of the Sun there. \`out_\` is how far out the way to the Sun crosses their plane, if it does. */
float ringsPast(vec3 b, vec3 sunny, float out_, float soft) {
  vec3 white; return b.z * sunny.z < 0. && out_ < 4. ? mix(1., exp(-ringThick(out_, soft + .006, white) / max(abs(sunny.z), .004)), uRinged) : 1.;
}

vec3 surface(vec3 up, vec3 b) {
  vec4 finer = onSheet(uLandSheet, uSheets.x); vec3 broad = read(uMap).rgb, land = broad * (1. - finer.a) + finer.rgb, sunny = transpose(uTurn) * uSun; float sun = dot(up, uSun), seen = max(dot(up, toEye), .02);
  float water = read(uSea).r, sea = mix(water * (1. - smoothstep(.20, .45, land.g)), smoothstep(.08, .55, water) * (1. - smoothstep(.07, .14, land.g - land.b * .3)), finer.a), noon = 1.5708 - abs(asin(clamp(b.z, -1., 1.)) - asin(clamp(sunny.z, -1., 1.)));
  // The cloud above, and the cloud a little closer to the Sun: that one shades the ground here, and its own far side.
  vec2 cloud = cloudAt(mapAt, onSheet(uCloudSheet, uSheets.y), noon); vec3 ground = linear(land) + vec3(.001, .006, .020) * sea, c = vec3(0.);
  if (uLit > 0.) {
    vec3 ahead = normalize(b + (sunny - b * sun) * min(.0024 / max(sun, .1), .016));
    vec4 over = vec4(0.); if (uSheets.y > 0.) { vec4 p = lens(uFrom + uTurn * ahead); over = texture(uCloudSheet, p.xy / p.w * .5 + .5); }
    float shade = cloudAt(vec2(.5 + atan(ahead.y, ahead.x) / (2. * PI), .5 - asin(clamp(ahead.z, -1., 1.)) / PI), over, noon).x;

    float slope = max(0., dot(uTurn * leaning(b, 0.), uSun)) * smoothstep(-.03, .05, sun); vec3 sunlight = pow(through(0., sun), vec3(.8)) * left, sky = vec3(.045, .075, .12) * smoothstep(-.12, .30, sun) * left;
    c = ground * (slope * sunlight * (1. - shade * .62) + sky);
    // Sunlight thrown back by waves. Most are close to level and a few are steep, so there is a bright middle and a wide glow around it.
    vec3 half_ = normalize(uSun + toEye); float level = max(dot(up, half_), .05), tilt = (1. - level * level) / (level * level), fine = length(fwidth(b));
    if (sea > .01 && tilt < .5 && sun > 0.) {
      float rough = waves(b, fine), glint = (.02 + .98 * pow(1. - max(0., dot(half_, toEye)), 5.)) * pow(1. + tilt / rough, -2.) * smoothstep(.5, .3, tilt) / (rough * 4. * seen * pow(level, 4.));
      c += min(glint, 2.) * sea * (1. - shade * .8) * mix(sunlight, vec3(dot(sunlight, vec3(.33))), .4) * smoothstep(0., .08, sun);
    }
    // Clouds are high enough to catch the Sun a little before the ground does, and a little after.
    float puff = clamp(1. + (cloud.x - shade) * 1.3 * (1. - .55 * max(sun, 0.)), .5, 1.6);
    vec3 white = mix(vec3(.62, .65, .70), vec3(.88), smoothstep(.45, .95, cloud.y)) * (max(0., sun * .97 + .03) * through(.9, sun) * puff * left + sky * 1.4);
    // Straight down, cameras are set to see through the haze, and from low above to the sides as well. Toward the edge nothing can.
    float veil = mix(.22, 1., pow(1. - seen, 1.6 + 3.4 * uLow)); c = mix(c, white, cloud.x) * pow(upTo(seen), vec3(veil)) + airlight(true) * veil * left;
  }

  finer = onSheet(uNightSheet, uSheets.z); vec3 night = read(uNight).rgb * (1. - finer.a) + finer.rgb; float dark = 1. - smoothstep(-.12, .04, sun), city = pow(max(0., night.r - .20) / .80, 1.35);
  // From low above, that map is a blur. What the lamps light up is the ground, so it shows by them as it does by day. And there are the lamps themselves.
  vec3 lamps = vec3(1., .60, .24) * city * 1.8;
  if (uLow > 0.) lamps *= mix(1., .3 * pow((dot(land, vec3(.33)) + .04) / (dot(broad, vec3(.33)) + .04), 2.), uLow);
  if (uLamps > 0. && city > .002) lamps = mix(lamps, lamps * mix(.10, .012, uLow) + lampsHere(seen, city) * mix(1.4, .7, uLow), uLamps);
  float drowned = 1. - .8 * uLamps * uLow * smoothstep(0., .3, city); // between the lamps of a city, there is no moonlight to be seen
  vec3 late = (lamps + drowned * linear(mix(night, min(night, vec3(.24)), uLamps)) * vec3(.26, .36, .60) * .45) * (1. - cloud.x * .8);
  late += mix(ground * vec3(1.0, 1.3, 2.0), vec3(.60, .74, 1.), cloud.x) * max(0., dot(up, uMoon)) * .07 * drowned; // moonlight
  if (uRinged > 0.) {
    float shine = texture(uRingGlow, vec2(atan(b.y * sunny.x - b.x * sunny.y, dot(b.xy, sunny.xy)) / (2. * PI) + .5, asin(clamp(b.z, -1., 1.)) / PI + .5)).r; // their light on it
    late += mix(ground * vec3(1.2, 1.15, 1.), vec3(.80, .78, .70), cloud.x) * pow(shine, 2.4) * .30 * uRinged;
  }
  return c * SUNLIGHT + late * dark * upTo(seen) / upTo(1.); // toward the edge there is more air in the way, and lamps turn red
}

/** Half of how far our line of sight runs through a ball of that size, from where we are. We may be in it. */
float within(float r) {
  float half_ = sqrt(max(0., r * r - past * past)), gone = dot(uFrom, toEye); return length(uFrom) < r ? (half_ - gone) * .5 : gone < 0. ? half_ : 0.;
}

/** Low over the ground, eyes get used to how bright it is there: much for forests, little for sand. */
float used() {
  vec3 below = transpose(uTurn) * normalize(-uFrom), around = linear(textureLod(uMap, vec2(.5 + atan(below.y, below.x) / (2. * PI), .5 - asin(clamp(below.z, -1., 1.)) / PI), 5.).rgb);
  return clamp(.17 / (dot(around, vec3(.3, .6, .1)) + .05), .9, 2.3);
}

void main() {
  meet(1.); if (uWithin > 0. && dot(uFrom, toEye) > 0.) edge = 0.; // the ground is behind us
  vec3 up = upward(), b = transpose(uTurn) * up; findOnMap(b); if (past - 1. > uAir * 8. && past > 1.022) discard;
  left = uShade[0].w > 0. ? moonPast(b) : 1.;
  if (uRinged > 0.) { vec3 sunny = transpose(uTurn) * uSun; float out_ = length(b.xy - sunny.xy * (b.z / sunny.z)); left *= ringsPast(b, sunny, out_, fwidth(out_)); }
  float gain = uLow > 0. ? mix(1., used(), uLow) : 1.; vec3 c = edge > 0. ? film(surface(up, b) * gain) * edge : vec3(0.);
  if (edge < 1.) {
    float glow = 0.; // close up, on the night side: a thin layer of air 95 km high glows faintly by itself
    if (uAir < .0013) { for (int i = 0; i < 3; i++) { float low = 1.0132 + float(i) * .0006; glow += within(low + .0016) - within(low); } glow *= glow * smoothstep(.10, -.22, dot(normalize(across), uSun)); }
    vec3 light = uLit > 0. && uWithin < 1. && !(uWithin > 0. && dot(uFrom, toEye) > 0.) ? airlight(false) : vec3(0.); if (uLit > 0. && uWithin > 0.) light = mix(light, airAhead(), uWithin);
    c += film(light * SUNLIGHT * left * gain + vec3(.42, 1., .40) * glow * .45) * (1. - edge);
  }
  float there = whole(edge > 0. ? ball : normalize(across)); color = vec4(c * uFade, edge * uFade) * there;
}`;

export function earthDrawer(gl) {
  const earth = program(gl, BALL_V, EARTH);
  /** `after` are the clouds of the next day, if that is coming in, as far as `share` says. `moon` points at the Moon, and is as long as its light is strong. `near` has sheets of finer ground, clouds and town lights, and `rings` those around it, if it has any. */
  return (f, ball, { map, clouds, after, share = 0, night, sea, relief, moon, near = {}, rings = null }) => {
    // Seen from far away the air would be thinner than a pixel. Never draw it quite that thin.
    const pixels = f.pixels(ball.radius / f.scale, Math.hypot(...ball.at) / f.scale) * f.px.ratio,
      air = Math.min(0.012, Math.max(0.00125, 1.4 / pixels)),
      high = Math.hypot(...ball.at) / ball.radius - 1,
      within = smooth(0.024, 0.014, high),
      sunny = Math.asin(clamp(-dot(ball.at, ball.sun) / Math.hypot(...ball.at), -1, 1)) + Math.acos(Math.min(1, 1 / (1 + high))); // how high the Sun stands at the farthest place we see
    earth.use({
      ...ballSetUp(f, ball, 1 + Math.max(0.024, air * 8)),
      ...lampsSetUp(f, ball),
      // From within the air, there is some of it on every side.
      ...(within && { uX: f.right, uY: f.up, uOff: sub(f.fwd, mul(ball.at, 1 / ball.radius)), uReach: 5 }),
      uWithin: within,
      uHigh: Math.min(high / air, 60),
      uMap: map,
      uClouds: clouds ?? map,
      uAfter: after ?? clouds ?? map,
      uShare: share,
      uCloudy: clouds ? smooth(lerp(0.006, 0.035, f.outward ?? 0), lerp(0.016, 0.13, f.outward ?? 0), high) : 0, // from 100 km down to 40 we sink through them, and then the ground is clear. Coming from the ground, one should see one's city for longer
      uLow: smooth(0.012, 0.003, high), // without all that white, eyes get used to the ground
      uNight: night,
      uSea: sea,
      uRelief: relief,
      uSteep: 0.25,
      uMoon: moon,
      uAir: air,
      uLit: sunny > -25 * RAD || air > 0.0013 ? 1 : 0,
      uSlant: lerp(1 / air, 800, f.lift ?? 0), // air that is drawn too thick would catch the Sun all around the night
      uNoise: gl.noise,
      uLandSheet: near.land ?? map,
      uCloudSheet: near.clouds ?? map,
      uNightSheet: near.night ?? map,
      uSheets: [near.land, near.clouds, near.night].map(sheet => (sheet ? 1 : 0)),
      uRinged: rings?.grown ?? 0,
      uRock: rings?.rock ?? 0,
      uRingMap: rings?.map ?? map,
      uRingGlow: rings?.glow ?? map,
    });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
