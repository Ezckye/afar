// Balls: the Sun, the planets and the Moon, wearing real pictures and lit by the real Sun.
//
// Each one is a single square facing us. For every pixel we work out exactly where the line of sight meets the ball, so its edge
// is perfectly smooth however close we get.
import { program } from './core.js';
import { LENS, BEHIND, NOISE_MAP } from './shared.js';
import { cross, unit, mul, len, dot, add } from '../math.js';

const V = `${LENS}
uniform vec3 uCentre, uX, uY; uniform float uRadius, uReach; out vec2 vQ;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vQ = q * uReach; gl_Position = lens(uCentre + (uX * vQ.x + uY * vQ.y) * uRadius); }`;

/** vQ is measured in radii from the middle. uNear is 1 / distance, also in radii. */
const HIT = `
in vec2 vQ; out vec4 color;
uniform vec3 uX, uY, uZ, uSun; uniform mat3 uTurn; uniform float uNear, uFade;
const float PI = 3.14159265;
/** The direction out of the ball where we are looking, or zero if we miss it. edge fades the rim over one pixel. */
vec3 surface(float size, out float edge) {
  vec2 q = vQ / size; float near = uNear * size, r2 = dot(q, q), k = near * near, x = 1. - r2 + r2 * k;
  float rim = 1. / sqrt(max(1. - k, 1e-4)), r = sqrt(r2); edge = clamp((rim - r) / max(fwidth(r), 1e-6) + .5, 0., 1.);
  float z = (r2 * near + sqrt(max(x, 0.))) / (1. + r2 * k), t = 1. - z * near;
  return normalize(uX * q.x * t + uY * q.y * t + uZ * z);
}
/** Look up a map of the whole ball. Choosing the sharpness ourselves avoids a seam where the map's two ends meet. */
vec4 wrap(sampler2D map, vec3 n, float sharp) {
  vec3 b = transpose(uTurn) * n; vec2 at = vec2(.5 + atan(b.y, b.x) / (2. * PI), .5 - asin(clamp(b.z, -1., 1.)) / PI);
  float texel = float(textureSize(map, 0).x) / (2. * PI) * length(fwidth(b)); return textureLod(map, at, max(0., log2(max(texel, 1e-4)) - sharp));
}
vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 film(vec3 c) { return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }`;

const PLANET = `${HIT}
uniform sampler2D uMap, uRingMap; uniform float uGain, uHaze, uGlow; uniform vec3 uHazeColor, uPole; uniform float uRinged;
void main() {
  float edge; vec3 n = surface(1., edge); if (edge <= 0.) discard;
  vec3 c = linear(wrap(uMap, n, .4).rgb) * uGain; float sun = dot(n, uSun), up = max(0., dot(n, uZ));
  float day = smoothstep(-.02 - uHaze * .12, .06 + uHaze * .1, sun) * (.12 + .88 * max(0., sun)); // haze softens the line between day and night
  if (uRinged > 0.) { // the rings throw their shadow on the ball
    float down = dot(uSun, uPole), t = -dot(n, uPole) / down; vec3 p = n + uSun * t; float r = length(p);
    if (t > 0. && r > 1.24 && r < 2.27) day *= 1. - texture(uRingMap, vec2((r - 1.24) / 1.03, .5)).a * .82;
  }
  c = c * (day * 1.25 + uGlow); c += uHazeColor * uHaze * pow(1. - up, 3.) * max(0., sun + .15);
  color = vec4(film(c), 1.) * edge * uFade;
}`;

const EARTH = `${HIT}
uniform sampler2D uMap, uClouds, uNight; uniform float uCloudy; uniform vec3 uMoon;
/** In satellite photos cloud is what is bright and gray. There are no photos where the noon Sun is lower than 10 degrees, so fade out before that. */
float cloudAt(vec3 n) {
  vec3 s = wrap(uClouds, n, .3).rgb; float low = min(s.r, min(s.g, s.b)), high = max(s.r, max(s.g, s.b)), noon = 1.5708 - abs(asin(clamp((transpose(uTurn) * n).z, -1., 1.)) - asin(clamp((transpose(uTurn) * uSun).z, -1., 1.)));
  return smoothstep(.30, .86, low) * (1. - smoothstep(.10, .30, high - low)) * smoothstep(.19, .34, noon) * uCloudy;
}
void main() {
  float edge; vec3 n = surface(1., edge); vec2 q = vQ; float r = length(q), rim = 1. / sqrt(max(1. - uNear * uNear, 1e-4));
  vec3 c = vec3(0.); float solid = 0.;
  if (edge > 0.) {
    vec3 land = wrap(uMap, n, .4).rgb; float sea = smoothstep(.0, .09, land.b - land.r) * (1. - smoothstep(.35, .5, land.g)), cloud = cloudAt(n), sun = dot(n, uSun), up = max(0., dot(n, uZ));
    vec3 ground = linear(land) * mix(1.55, 1.9, sea) + vec3(.0, .004, .012) * sea; float day = smoothstep(-.10, .14, sun), lit = day * (.06 + .94 * max(0., sun));
    float glint = pow(max(0., dot(reflect(-uSun, n), uZ)), 42.) * sea * (1. - cloud) * .55;
    vec3 white = mix(vec3(.86, .90, .97), vec3(1.), cloud); c = mix(ground, white * .92, cloud) * lit * 1.28 + vec3(1., .86, .66) * glint * day;
    c *= mix(vec3(1., .52, .26), vec3(1.), smoothstep(-.02, .26, sun));                             // low sun is red here too
    vec3 night = wrap(uNight, n, .3).rgb; float dark = 1. - smoothstep(-.12, .04, sun), city = pow(max(0., night.r - .20) / .80, 1.35);
    c += (vec3(1., .60, .24) * city * 1.7 + linear(night) * vec3(.30, .42, .70) * .55) * dark * (1. - cloud * .8) + mix(ground * vec3(.62, .80, 1.25), vec3(.60, .74, 1.), cloud) * max(0., dot(n, uMoon)) * dark * .075; // cities and moonlight
    float thick = pow(1. - up, 2.6); c = mix(c, vec3(.18, .42, .95) * (.10 + 1.1 * max(0., sun + .10)), clamp(thick * .82, 0., 1.) * smoothstep(-.22, .10, sun)); // air, seen edge on
    solid = edge;
  }
  // A thin shell of blue air outside the edge, on the side facing the Sun.
  float high = (r / rim - 1.) / .024; vec3 out1 = normalize(uX * q.x + uY * q.y); float side = smoothstep(-.42, .45, dot(out1, uSun) + dot(uZ, uSun) * .35);
  float halo = high > 0. ? exp(-high * 1.5) * side * smoothstep(6., 3., high) : 0.; vec3 shell = mix(vec3(.16, .42, 1.), vec3(.55, .78, 1.), exp(-high * 2.4)) * halo * .95;
  color = vec4((film(c) * solid + film(shell) * (1. - solid)) * uFade, solid * uFade);
}`;

const SUN = `${HIT}
uniform sampler2D uHot, uCool; uniform mat3 uFace; uniform float uLook, uTime;
// The photograph shows the side facing Earth. uFace turns a direction into (toward Earth, right, up) as the camera saw it.
vec2 photoAt(vec3 f) { return vec2(.5) + vec2(f.y, -f.z) * uLook; }
void main() {
  float edge; vec3 n = surface(1., edge); float r = length(vQ), rim = 1. / sqrt(max(1. - uNear * uNear, 1e-4)); vec3 c = vec3(0.); float solid = 0.;
  if (edge > 0.) {
    vec3 f = uFace * (transpose(uTurn) * n); float seen = smoothstep(.02, .30, f.x), lod = max(0., log2(length(fwidth(photoAt(f))) * float(textureSize(uHot, 0).x)) - .3);
    vec2 at = photoAt(f.x < 0. ? vec3(-f.x, f.yz) : f);                                              // nobody photographed the far side, so borrow the near one, dimmed
    vec3 hot = linear(textureLod(uHot, at, lod).rgb); float cool = dot(textureLod(uCool, at, lod).rgb, vec3(.33));
    c = hot * mix(.40, 1.75, smoothstep(.04, .55, cool)) * vec3(1.25, 1.02, .85) * mix(.62, 1., seen); solid = edge;
  }
  // Outside the edge: the real corona when we look from Earth's side, and a plain glow from anywhere else.
  vec3 o = uFace * (transpose(uTurn) * (uX * vQ.x + uY * vQ.y)); float fromHere = smoothstep(.80, .97, (uFace * (transpose(uTurn) * uZ)).x), past = max(0., r / rim - 1.);
  vec3 real = linear(texture(uHot, photoAt(o)).rgb) * 1.5 + linear(texture(uCool, photoAt(o)).rgb) * .5; real *= smoothstep(.60, .46, max(abs(o.y), abs(o.z)) * uLook * 1.02);
  vec3 plain = vec3(1., .34, .08) * exp(-past * 5.5) * .42 + vec3(1., .62, .30) * exp(-past * 1.7) * .085; plain *= smoothstep(2.4, 1.2, past);
  vec3 halo = max(real * fromHere, plain * mix(1., .55, fromHere));
  color = vec4((film(c) * solid + film(halo) * (1. - solid)) * uFade, solid * uFade);
}`;

const AURORA = `${HIT}${NOISE_MAP}
uniform sampler2D uGrid; uniform float uSize, uHigh, uTime;
/** The map has one value per degree. Blend between neighbors ourselves, because it has to join up at longitude 0. */
float cell(ivec2 a) { return texelFetch(uGrid, ivec2((a.x + 360) % 360, clamp(a.y, 0, 180)), 0).r; }
float chanceAt(vec2 at) {
  vec2 p = at - .5, i = floor(p), f = p - i; ivec2 a = ivec2(i);
  return mix(mix(cell(a), cell(a + ivec2(1, 0)), f.x), mix(cell(a + ivec2(0, 1)), cell(a + ivec2(1, 1)), f.x), f.y) * 2.55;
}
void main() {
  float edge; vec3 n = surface(uSize, edge); if (edge <= 0.) discard; vec3 b = transpose(uTurn) * n;
  float lon = degrees(atan(b.y, b.x)), lat = degrees(asin(clamp(b.z, -1., 1.))), chance = chanceAt(vec2(mod(lon + 360., 360.), lat + 90.)); if (chance < .02) discard;
  // Curtains: thin folds that run along the oval and wave slowly.
  float fold = noise(vec3(b.xy * 46., uTime * .10)) * .6 + noise(vec3(b.xy * 130. + 9., uTime * .22)) * .4, curtain = smoothstep(.34, .86, fold);
  vec3 c = mix(vec3(.22, 1., .42), vec3(.85, .16, .40), smoothstep(.35, 1., uHigh)); float power = chance * (.22 + 1.1 * curtain) * mix(1., .30, uHigh) * (.75 + .9 * (1. - max(0., dot(n, uZ))));
  color = vec4(c * power * edge * uFade * .34, 0.); // light only, so it adds to whatever is behind it
}`;

const RING_V = `${LENS}
uniform vec3 uCentre, uAcross, uAlong; uniform float uRadius; out vec2 vP; out vec3 vAt;
void main() { vP = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * 2.3; vAt = uCentre + (uAcross * vP.x + uAlong * vP.y) * uRadius; gl_Position = lens(vAt); }`;
const RING_F = `${BEHIND}
in vec2 vP; in vec3 vAt; out vec4 color; uniform sampler2D uRingMap; uniform vec3 uAcross, uAlong, uSun; uniform float uFade;
void main() {
  float r = length(vP), soft = fwidth(r); if (r < 1.24 - soft || r > 2.27 + soft || hidden(vAt)) discard;
  vec4 t = texture(uRingMap, vec2((r - 1.24) / 1.03, .5)); vec3 p = uAcross * vP.x + uAlong * vP.y; float t0 = dot(p, uSun);
  float dark = t0 < 0. ? 1. - smoothstep(.97, 1.01, length(p - uSun * t0)) : 0.;                      // the ball's shadow falls across them
  float a = t.a * smoothstep(1.24 - soft, 1.24 + soft, r) * (1. - smoothstep(2.27 - soft, 2.27 + soft, r)) * uFade;
  color = vec4(t.rgb * vec3(1.9, 1.75, 1.5) * (1. - dark * .93) * a, a);
}`;

/** The square a ball is drawn on: two axes across our line of sight, and one back toward us. */
function facing(centre, right) {
  const z = unit(mul(centre, -1)),
    x = unit(add(right, mul(z, -dot(right, z))));
  return { uX: x, uY: cross(z, x), uZ: z };
}

export function globes(gl) {
  const planet = program(gl, V, PLANET),
    earth = program(gl, V, EARTH),
    sun = program(gl, V, SUN),
    aurora = program(gl, V, AURORA),
    ring = program(gl, RING_V, RING_F),
    grid = gl.createTexture();
  let haveAurora = false;

  const square = () => {
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  /** What every ball needs. `at` and `radius` are in drawing units, measured from the eye. */
  function setUp(f, { at, radius, turn, sun: toSun, fade }, reach) {
    const near = radius / len(at),
      rim = 1 / Math.sqrt(Math.max(1 - near * near, 1e-4));
    return {
      ...f.view,
      ...facing(at, f.right),
      uCentre: at,
      uRadius: radius,
      uReach: rim * reach,
      uNear: near,
      uTurn: turn,
      uSun: toSun,
      uFade: fade,
    };
  }
  return {
    /** `glow` is how much light the night side gets. */
    planet(f, ball, { map, gain = 1, haze = 0, hazeColor = [0, 0, 0], ringMap = null, glow }) {
      const pole = ball.turn.map(row => row[2]);
      planet.use({
        ...setUp(f, ball, 1.01),
        uMap: map,
        uRingMap: ringMap ?? map,
        uRinged: ringMap ? 1 : 0,
        uPole: pole,
        uGain: gain,
        uHaze: haze,
        uGlow: glow,
        uHazeColor: hazeColor,
      });
      square();
    },
    /** `moon` points at the Moon, and is as long as its light is strong. */
    earth(f, ball, { map, clouds, night, moon }) {
      earth.use({
        ...setUp(f, ball, 1.09),
        uMap: map,
        uClouds: clouds ?? map,
        uCloudy: clouds ? 1 : 0,
        uNight: night,
        uMoon: moon,
      });
      square();
    },
    sun(f, ball, { hot, cool, face, look }) {
      sun.use({ ...setUp(f, ball, 3.4), uHot: hot, uCool: cool, uFace: face, uLook: look });
      square();
    },
    /** Chance of aurora for every degree of the globe, from NOAA. */
    setAurora(data) {
      gl.bindTexture(gl.TEXTURE_2D, grid);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 360, 181, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      haveAurora = true;
    },
    /** Several thin shells, from 100 to 300 km up, stand in for the height of the curtains. */
    aurora(f, ball) {
      if (!haveAurora) return;
      const shells = 7;
      for (let i = 0; i < shells; i++) {
        const high = i / (shells - 1),
          size = 1.016 + 0.032 * high;
        aurora.use({ ...setUp(f, ball, size * 1.01), uGrid: grid, uNoise: gl.noise, uSize: size, uHigh: high });
        square();
      }
    },
    rings(f, { at, radius, turn, sun: toSun, fade }, map) {
      const column = i => turn.map(row => row[i]);
      ring.use({
        ...f.view,
        uCentre: at,
        uAcross: column(0),
        uAlong: column(1),
        uRadius: radius,
        uSun: toSun,
        uFade: fade,
        uRingMap: map,
        uBall: new Float32Array([...at, radius, 0, 0, 0, 0]),
      });
      square();
    },
  };
}
