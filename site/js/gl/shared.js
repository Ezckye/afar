// Shader pieces that more than one program uses.

export const NOISE = `
uint mixup(uint x) { x = x * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return (x >> 22u) ^ x; }
/** Number k of thing i, always the same: 0 to 1. */
float rnd(uint i, uint k) { return float(mixup(i * 7919u + k * 104729u + 13u) >> 8u) / 16777216.0; }
float hash1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
  float a = mix(mix(hash1(i + o.xxx), hash1(i + o.yxx), f.x), mix(hash1(i + o.xyx), hash1(i + o.yyx), f.x), f.y);
  float b = mix(mix(hash1(i + o.xxy), hash1(i + o.yxy), f.x), mix(hash1(i + o.xyy), hash1(i + o.yyy), f.x), f.y);
  return mix(a, b, f.z);
}`;

/** The same smooth noise, read from a small picture instead of worked out. Much faster where every pixel needs it. */
export const NOISE_MAP = `
uniform sampler2D uNoise;
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec2 two = textureLod(uNoise, (i.xy + vec2(37., 17.) * i.z + f.xy + .5) / 256., 0.).rg; return mix(two.x, two.y, f.z);
}`;

/** How a point lands on the screen. Points are measured from the eye. uShift slides the picture clear of the card. */
export const LENS = `
uniform mat3 uView; uniform vec2 uLens, uShift;
vec4 lens(vec3 p) { vec3 c = uView * p; return vec4(c.xy * uLens - uShift * c.z, 0., -c.z); }`;

/** Hides whatever is behind a ball. uBall is its centre (from the eye) and radius. */
export const BEHIND = `
uniform vec4 uBall[2];
bool hidden(vec3 p) {
  float d = length(p); vec3 u = p / d;
  for (int i = 0; i < 2; i++) {
    float r = uBall[i].w; if (r <= 0.) continue;
    float t = dot(uBall[i].xyz, u); if (t > 0. && t < d && dot(uBall[i].xyz, uBall[i].xyz) - t * t < r * r) return true;
  }
  return false;
}`;

/**
 * The air above someone standing on Earth, by where the Sun is: day blue, the bands of dusk, then night.
 * uZenith is straight up, then how much air is in the way (0 out in space).
 */
export const AIR = `
uniform vec3 uSun; uniform vec4 uZenith;
/**
 * During an eclipse: how much daylight is left overhead and toward eight points of the compass, from the north by way of the east. uLit has
 * the first of these, whether there is an eclipse, and how much of all this light the lens lets in.
 */
uniform vec3 uLit, uNorthward; uniform float uAround[8];
uniform vec4 uMoon; // the way to the Moon, and how much it lights up the night, from 0 to 1
uniform float uTowns; // how much light there is from towns, from 0 to 1
uniform vec2 uInstead; // with another world in the Moon's place: how far its light turns the night into day, and how far it has the Sun behind it, both from 0 to 1
uniform vec3 uHues[9]; // the colors of the sky in the light of the Sun, or of a star in its place: see WAYS in suns.js
/** For such a star: the way to its middle, then how light it makes the day (1 as today, 0 not at all), how far it is from its middle to its edge in radians (0 for the Sun), and how far its days outshine the stars. */
uniform vec3 uDisc, uBlaze;
float lightToward(vec3 d) {
  float a = atan(dot(d, cross(uNorthward, uZenith.xyz)), dot(d, uNorthward)) / 6.2831853 * 8. + 8., i = floor(a), f = a - i; f = f * f * (3. - 2. * f); int k = int(i);
  return mix(uAround[k % 8], uAround[(k + 1) % 8], f);
}
/** Light from that star, as bright as it seems: dimmer, or so bright that it bleaches everything, as in a picture that was exposed for too long. */
vec3 seems(vec3 c) { if (uBlaze.y > 0.) c /= max(1., max(c.r, max(c.g, c.b))); return uBlaze.x > 1. ? 1. - pow(1. - min(c, 1.), vec3(uBlaze.x)) : c * uBlaze.x; }
float sunHeight() { return degrees(asin(clamp(dot(uSun, uZenith.xyz), -1., 1.))); }
float dayness() { return smoothstep(-6., 4., sunHeight()) * (1. - uInstead.y); }
float duskness() { return smoothstep(-17., -6., sunHeight()) * (1. - smoothstep(2., 12., sunHeight())) * (1. - uInstead.y); }
/** Light the air adds in a direction, from d straight ahead. */
vec3 air(vec3 d) {
  float h = max(0., dot(d, uZenith.xyz));
  vec3 flatSun = normalize(uSun - uZenith.xyz * dot(uSun, uZenith.xyz) + 1e-5), flatD = normalize(d - uZenith.xyz * dot(d, uZenith.xyz) + 1e-5);
  float toward = .5 + .5 * dot(flatSun, flatD), low = exp(-h * 6.);
  vec3 night = vec3(.010, .014, .026) + vec3(.050, .056, .068) * low + uTowns * vec3(.22, .145, .080) * exp(-h * 10.5);
  if (uMoon.w > 0.) night += uMoon.w * (vec3(.020, .033, .068) + vec3(.012, .014, .014) * low + vec3(.085, .100, .125) * pow(max(0., dot(d, uMoon.xyz)), 14.));
  // Around sunset the light nearest the horizon has crossed the most air, so only orange and red are left of it.
  float glow = pow(toward, 3.);
  vec3 dusk = mix(uHues[5], uHues[6], toward);
  dusk = mix(dusk, uHues[7], low * .55 * (.25 + .75 * toward));
  dusk = mix(dusk, uHues[8], exp(-h * 13.) * glow * .95);
  float golden = smoothstep(15., 1., sunHeight()); // the last hour before sunset, and the first after sunrise
  float around = uBlaze.y > 0. ? exp(-30. * pow(max(0., acos(clamp(dot(d, uDisc), -1., 1.)) - uBlaze.y), 2.)) : pow(max(0., dot(d, uSun)), 60.);
  vec3 day = mix(uHues[0], uHues[1], exp(-h * 4.));
  day = mix(day, uHues[2], exp(-h * 8.) * glow * golden * .8) + mix(uHues[3], uHues[4], golden) * around * .6;
  vec3 left = night * (1. - uBlaze.z); // what little light there is anyway
  vec3 c = mix(mix(night, seems(dusk) + left, duskness()), seems(day) + left, dayness());
  // Air is as blue in the light of a giant planet as it is in the Sun's. There is less of that light, but eyes get used to it.
  if (uInstead.x > 0.) c += uInstead.x * (1. - dayness()) * (mix(uHues[0], uHues[1], exp(-h * 4.)) + vec3(.30, .30, .26) * pow(max(0., dot(d, uMoon.xyz)), 6.));
  if (uLit.y > 0.) { // under the Moon's shadow it is dusk overhead, with the light of places outside it all around the horizon
    c = mix(vec3(.030, .046, .104) + vec3(.024, .026, .040) * low, c, uLit.x);
    c += (vec3(1., .60, .24) * exp(-h * 13.) * 1.9 + vec3(.56, .27, .25) * exp(-h * 5.5) * .55) * lightToward(d) * pow(1. - uLit.x, 2.5);
  }
  return c * uLit.z;
}`;

/** Light that arrives so many times as blue as it set out, from something about as hot as the Sun: how much more of its red, green and blue there is. */
export const BLUER = `
vec3 bluer(float shift) { const vec3 x = vec3(4.29, 4.76, 5.63); return (exp(x) - 1.) / (exp(x / clamp(shift, .1, 12.)) - 1.); }`;

/** From the colors of a picture to light, and from light to the screen. */
export const FILM = `
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
/** From light to screen, the way film does it: bright things level off instead of turning flat white. A little grain hides the steps. */
vec3 film(vec3 c) {
  c = max(c, 0.); float top = max(c.r, max(c.g, c.b)), grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  vec3 each = 1. - exp(-1.2 * c), together = c * (1. - exp(-1.2 * top)) / max(top, 1e-5); // leveling each color by itself would bleach them
  return pow(mix(each, together, .65), vec3(1. / 2.2)) + grain / 255.;
}`;
