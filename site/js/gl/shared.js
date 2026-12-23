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
float sunHeight() { return degrees(asin(clamp(dot(uSun, uZenith.xyz), -1., 1.))); }
float dayness() { return smoothstep(-6., 4., sunHeight()); }
float duskness() { return smoothstep(-17., -6., sunHeight()) * (1. - smoothstep(2., 12., sunHeight())); }
/** Light the air adds in a direction, from d straight ahead. */
vec3 air(vec3 d) {
  float h = max(0., dot(d, uZenith.xyz));
  vec3 flatSun = normalize(uSun - uZenith.xyz * dot(uSun, uZenith.xyz) + 1e-5), flatD = normalize(d - uZenith.xyz * dot(d, uZenith.xyz) + 1e-5);
  float toward = .5 + .5 * dot(flatSun, flatD), low = exp(-h * 6.);
  vec3 night = vec3(.010, .014, .026) + vec3(.050, .056, .068) * low + vec3(.22, .145, .080) * exp(-h * 10.5); // the last is light from towns
  // Around sunset the light nearest the horizon has crossed the most air, so only orange and red are left of it.
  float glow = pow(toward, 3.);
  vec3 dusk = mix(vec3(.018, .040, .110), vec3(.060, .130, .300), toward);
  dusk = mix(dusk, vec3(.42, .30, .34), low * .55 * (.25 + .75 * toward));
  dusk = mix(dusk, vec3(1., .42, .12), exp(-h * 13.) * glow * .95);
  vec3 day = mix(vec3(.10, .28, .66), vec3(.62, .78, .92), exp(-h * 4.)) + vec3(1., .85, .6) * pow(max(0., dot(d, uSun)), 60.) * .6;
  return mix(mix(night, dusk, duskness()), day, dayness());
}`;
