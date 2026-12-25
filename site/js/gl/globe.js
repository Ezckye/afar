// The Sun, the planets and the Moon, wearing real pictures and lit by the real Sun. Earth has a file of its own.
import { program } from './core.js';
import { BALL, BALL_V, ballSetUp, facing } from './ball.js';
import { earthDrawer } from './earth.js';
import { daystar } from './daystar.js';
import { shakes } from './shake.js';
import { AIR, LENS, NOISE_MAP } from './shared.js';
import { dot, unit, mul, clamp } from '../math.js';
import { MAP } from '../rings.js';

/** A cut through Saturn's rings, which reach from 1.24 to 2.27 times its radius. The picture of them has some room on both sides. `soft` is how much of that one pixel covers. */
const RINGS = `
uniform sampler2D uRingMap;
vec4 ringAt(float r, float soft) { return textureLod(uRingMap, vec2((r - ${MAP[0]}) / ${MAP[1] - MAP[0]}, .5), log2(max(soft / ${MAP[1] - MAP[0]} * float(textureSize(uRingMap, 0).x), 1.))); }`;

const PLANET = `${BALL}${RINGS}
uniform sampler2D uMap, uSheet; uniform float uVivid, uGrazing, uRinged, uGlow, uCloudy, uGrit; uniform vec3 uGain, uHaze, uFalloff, uShine; uniform vec4 uShineFrom, uVeil; uniform float uAired;
/**
 * Air bends some sunlight into the Earth's shadow. It has crossed the air of every place where the Sun is just rising or setting, so it is
 * red, and there is less of it deeper in.
 */
vec3 duskLight() { return inside > 0. ? vec3(2.2e-3, 1.0e-3, .85e-3) * exp(-inside * vec3(2.4, 4.6, 5.6)) * uAired : vec3(0.); }
void main() {
  meet(1.); vec3 spot = unrounded(ball), b = transpose(uTurn) * (uLong.w == 0. ? ball : normalize(spot)); findOnMap(b); vec3 up = upward(); if (edge <= 0.) discard;
  vec3 c = linear(readEven(uMap, mapAt, vec2(.8)).rgb); c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, uVivid) * uGain; float sun = dot(up, uSun), seen = max(dot(up, toEye), 0.); vec3 day;
  if (uCloudy > 0.) day = pow(vec3(max(sun, 1e-4)), uFalloff) * pow(vec3(max(seen, .06)), uFalloff - 1.) * smoothstep(-.03, .10, sun); // deep clouds grow dim toward the edge, and blue light does so least
  else {
    // Close up, photographs show finer ground than we have measured. What is light and dark in them is mostly slopes in low sunlight, so
    // turn it back into slopes, and let the Sun light those from wherever it is now. (See closeup.js.) Right under the Sun slopes hardly
    // show, so there we let the photograph be.
    float grit = 0., from = 0.; if (uGrit > 0.) { vec4 s = texelFetch(uSheet, ivec2(gl_FragCoord.xy), 0); if (s.a > 0.) { grit = s.r * 2. - s.a; from = s.g / s.a * 2. - 1.; } }
    c *= max(.1, 1. + grit * mix(1., mix(.25, .85, smoothstep(.3, .9, sun)), abs(from)));
    // Dusty ground sends light back the way it came, so a full Moon looks flat rather than round. Low sunlight picks out every slope.
    vec3 n = uSteep > 0. ? uTurn * leaning(b, grit * from * uGrit) : up; float s = max(0., dot(n, uSun)), v = max(.05, dot(n, toEye));
    day = vec3(mix(s, 2. * s / (s + v), uGrazing) * smoothstep(-.03, .035, sun));
  }
  float left = sunlit(spot); day *= left + duskLight();
  if (uRinged > 0.) { // the rings throw their shadow on the ball, and light up its night a little
    float down = dot(uSun, uPole), t = -dot(spot, uPole) / down, r = length(spot + uSun * t);
    float soft = fwidth(r), under = step(0., t) * smoothstep(1.24 - soft, 1.24 + soft, r) * (1. - smoothstep(2.27 - soft, 2.27 + soft, r));
    if (under > 0.) day *= mix(1., pow(1. - min(ringAt(r, soft).a, .99), 1. / max(abs(down), .1)), under);
    day += vec3(1., .92, .80) * .035 * smoothstep(-.1, .5, dot(up, uPole) * sign(down) + .25) * (1. - smoothstep(-.3, .1, sun));
  }
  vec3 late = uShine * clamp((dot(up, uShineFrom.xyz) + uShineFrom.w) / (1. + uShineFrom.w), 0., 1.) + uGlow; c *= day + late; // a planet lights the night of its moons
  if (uVeil.a > 0.) { // a haze too deep to see through, more so toward the edge
    vec3 thick = uVeil.rgb * (pow(max(sun, 1e-4), .92) * pow(max(seen, .06), -.08) * smoothstep(-.08, .16, sun) * left + late); c = mix(c, thick, 1. - pow(1. - uVeil.a, 1. / max(seen, .12)));
  }
  c += uHaze * pow(1. - seen, 3.5) * max(0., sun + .12) * left;
  color = vec4(film(c), 1.) * edge * uFade;
}`;

const SUN = `${BALL}
uniform sampler2D uHot, uCool; uniform mat3 uFace; uniform float uLook, uTime;
// The photograph shows the side facing Earth. uFace turns a direction into (toward Earth, right, up) as the camera saw it.
vec3 plainly(vec3 c) { return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
vec2 photoAt(vec3 f) { return vec2(.5) + vec2(f.y, -f.z) * uLook; }
void main() {
  meet(1.); vec3 c = vec3(0.); float solid = 0.;
  if (edge > 0.) {
    vec3 f = uFace * (transpose(uTurn) * ball); float seen = smoothstep(.02, .30, f.x), lod = max(0., log2(length(fwidth(photoAt(f))) * float(textureSize(uHot, 0).x)) - .3);
    vec2 at = photoAt(f.x < 0. ? vec3(-f.x, f.yz) : f);                                              // nobody photographed the far side, so borrow the near one, dimmed
    vec3 hot = linear(textureLod(uHot, at, lod).rgb); float cool = dot(textureLod(uCool, at, lod).rgb, vec3(.33));
    c = hot * mix(.40, 1.75, smoothstep(.04, .55, cool)) * vec3(1.25, 1.02, .85) * mix(.62, 1., seen); solid = edge;
  }
  // Outside the edge: the real corona when we look from Earth's side, and a plain glow from anywhere else.
  vec3 o = uFace * (transpose(uTurn) * (uX * vQ.x + uY * vQ.y)); float fromHere = smoothstep(.80, .97, (uFace * (transpose(uTurn) * uZ)).x), out_ = max(0., past - 1.);
  vec3 real = linear(texture(uHot, photoAt(o)).rgb) * 1.5 + linear(texture(uCool, photoAt(o)).rgb) * .5; real *= smoothstep(.60, .46, max(abs(o.y), abs(o.z)) * uLook * 1.02);
  vec3 plain = vec3(1., .34, .08) * exp(-out_ * 5.5) * .42 + vec3(1., .62, .30) * exp(-out_ * 1.7) * .085; plain *= smoothstep(2.4, 1.2, out_);
  vec3 halo = max(real * fromHere, plain * mix(1., .55, fromHere));
  color = vec4((plainly(c) * solid + plainly(halo) * (1. - solid)) * uFade, solid * uFade);
}`;

const AURORA = `${BALL}${NOISE_MAP}
uniform sampler2D uGrid; uniform float uSize, uHigh, uTime;
/** The map has one value per degree. Blend between neighbors ourselves, because it has to join up at longitude 0. */
float cell(ivec2 a) { return texelFetch(uGrid, ivec2((a.x + 360) % 360, clamp(a.y, 0, 180)), 0).r; }
float chanceAt(vec2 at) {
  vec2 p = at - .5, i = floor(p), f = p - i; ivec2 a = ivec2(i);
  return mix(mix(cell(a), cell(a + ivec2(1, 0)), f.x), mix(cell(a + ivec2(0, 1)), cell(a + ivec2(1, 1)), f.x), f.y) * 2.55;
}
void main() {
  meet(uSize); if (edge <= 0.) discard; vec3 b = transpose(uTurn) * ball;
  float lon = degrees(atan(b.y, b.x)), lat = degrees(asin(clamp(b.z, -1., 1.))), chance = chanceAt(vec2(mod(lon + 360., 360.), lat + 90.)); if (chance < .02) discard;
  // Curtains: thin folds that run along the oval and wave slowly.
  float fold = noise(vec3(b.xy * 46., uTime * .10)) * .6 + noise(vec3(b.xy * 130. + 9., uTime * .22)) * .4, curtain = smoothstep(.34, .86, fold);
  vec3 c = mix(vec3(.22, 1., .42), vec3(.85, .16, .40), smoothstep(.35, 1., uHigh)); float power = chance * (.22 + 1.1 * curtain) * mix(1., .30, uHigh) * (.75 + .9 * (1. - max(0., dot(ball, toEye))));
  color = vec4(c * power * edge * uFade * .34, 0.); // light only, so it adds to whatever is behind it
}`;

const RING_V = `${LENS}
uniform vec3 uFrom, uAcross, uAlong; uniform float uRadius; out vec2 vP;
void main() { vP = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * 2.3; gl_Position = lens((uFrom + uAcross * vP.x + uAlong * vP.y) * uRadius); }`;
/** Saturn's rings are a crowd of ice, not a sheet. How bright they are depends on how much of it the light has to cross. */
const RING_F = `${RINGS}
in vec2 vP; out vec4 color; uniform vec3 uFrom, uAcross, uAlong, uPole, uSun; uniform float uFade, uFlat;
vec3 rounded(vec3 v) { return v + uPole * (dot(v, uPole) * uFlat); }
void main() {
  float r = length(vP), soft = fwidth(r); if (r < 1.24 - soft || r > 2.27 + soft) discard;
  vec3 p = uAcross * vP.x + uAlong * vP.y, ray = normalize(uFrom + p), round_ = normalize(rounded(uFrom + p));
  float ahead = dot(p, round_); vec3 miss = p - round_ * ahead; float covered = ahead > 0. ? clamp((1. - length(miss)) / max(fwidth(length(miss)), 1e-6) + .5, 0., 1.) : 0.; if (covered >= 1.) discard; // behind the ball
  vec4 t = ringAt(r, soft); float thick = -log(1. - min(t.a, .992)), low = max(abs(dot(uSun, uPole)), .03), look = max(abs(dot(ray, uPole)), .03);
  float a = 1. - exp(-thick / look), light;
  if (dot(uSun, uPole) * dot(-ray, uPole) > 0.) light = low / (low + look) * (1. - exp(-thick * (1. / low + 1. / look))) * 2.; // we are on the sunny side
  else { float gap = low - look; light = abs(gap) < .004 ? thick / low * exp(-thick / low) : low / gap * (exp(-thick / low) - exp(-thick / look)); light *= 1.6 + 2.5 * pow(max(0., dot(ray, uSun)), 6.); } // light that came through, which ice throws mostly forward
  vec3 s = normalize(rounded(uSun)); float t0 = dot(p, s), far = length(p - s * t0), dark = t0 < 0. ? 1. - smoothstep(1. - max(fwidth(far), .004), 1. + max(fwidth(far), .004), far) : 0.; // the ball's shadow falls across them
  a *= smoothstep(1.24 - soft, 1.24 + soft, r) * (1. - smoothstep(2.27 - soft, 2.27 + soft, r)) * (1. - covered) * uFade;
  vec3 c = pow(t.rgb, vec3(2.2)) * vec3(1.08, 1., .86) * 2.4 * light / max(1. - exp(-thick / look), .02) * mix(1., .012, dark);
  color = vec4(pow(1. - exp(-1.2 * c), vec3(1. / 2.2)) * a, a);
}`;

/** The air between the Moon and someone on the ground. It shines as brightly in front of the Moon as next to it, and by day it drowns out half of it. */
const HAZE = `
in vec2 vQ; out vec4 color; uniform vec3 uFrom, uX, uY; uniform float uFade; ${AIR}
void main() {
  float r = length(vQ), edge = clamp((1. - r) / max(fwidth(r), 1e-6) + .5, 0., 1.), dim = dayness() * uBlaze.z * .5 * edge;
  color = vec4(air(normalize(uFrom + uX * vQ.x + uY * vQ.y)) * (1. - (1. - edge) * (1. - dim)), dim) * uFade; // so that the dark part of the Moon is just as bright as the sky
}`;

/** How much a dusty world shines evenly rather than like a chalk ball, by the angle between the Sun and us (McEwen 1996). */
const grazing = degrees => clamp(1 - 0.019 * degrees + 2.42e-4 * degrees ** 2 - 1.46e-6 * degrees ** 3);

export function globes(gl) {
  const planet = program(gl, BALL_V, PLANET),
    sun = program(gl, BALL_V, SUN),
    aurora = program(gl, BALL_V, AURORA),
    ring = program(gl, RING_V, RING_F),
    haze = program(gl, BALL_V, HAZE),
    grid = gl.createTexture();
  let haveAurora = false;

  const square = () => {
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return {
    earth: earthDrawer(gl),
    daystar: daystar(gl),
    shake: shakes(gl),
    /**
     * `falloff` says how a cloudy world dims toward its edge, in red, green and blue. Worlds without it are bare ground, and `steep`
     * is how much their slopes are drawn. `gain` is how long we expose for, in red, green and blue, and `vivid` how much of the map's
     * own color to use. `glow` is how much light the night side gets, and `shine` what a planet nearby adds to it: { color, from, wide }.
     * `veil` is the color of a haze that hides the ground, and `veiled` how well it does. `near` is a sheet of finer ground. `aired` is 1 if
     * the world that shades this one has air, which lets some red light through.
     */
    planet(f, ball, { map, relief, steep = 0, gain = [1, 1, 1], vivid = 1, falloff, haze = [0, 0, 0], ringMap, glow, near, shine, veil, veiled, aired = 0 }) {
      planet.use({
        ...ballSetUp(f, ball, 1.01),
        uMap: map,
        uRelief: relief ?? map,
        uSteep: relief ? steep : 0,
        uRingMap: ringMap ?? map,
        uRinged: ringMap ? 1 : 0,
        uSheet: near ?? map,
        uGrit: near ? 0.55 : 0, // how steep the ground is where its photographs are twice as light
        uGain: gain,
        uVivid: vivid,
        uCloudy: falloff ? 1 : 0,
        uFalloff: falloff ?? [1, 1, 1],
        uGrazing: grazing((Math.acos(clamp(dot(ball.sun, unit(mul(ball.at, -1))), -1, 1)) * 180) / Math.PI),
        uHaze: haze,
        uGlow: glow,
        uShine: shine?.color ?? [0, 0, 0],
        uShineFrom: shine ? [...shine.from, shine.wide] : [0, 0, 1, 0],
        uVeil: veil ? [...veil, veiled] : [0, 0, 0, 0],
        uAired: aired,
      });
      square();
    },
    /** The air in front of something in the sky, for someone on the ground. */
    haze(f, { at, radius, fade }) {
      const { uX, uY } = facing(at, f.right);
      haze.use({ ...f.view, ...f.air, uFrom: mul(at, 1 / radius), uX, uY, uRadius: radius, uReach: 1.1, uFade: fade * f.ground, uSun: f.sun, uZenith: [...f.zenith, 1] });
      square();
    },
    sun(f, ball, { hot, cool, face, look }) {
      sun.use({ ...ballSetUp(f, ball, 3.4), uHot: hot, uCool: cool, uFace: face, uLook: look });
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
      if (!haveAurora || Math.hypot(...ball.at) < ball.radius * 1.05) return; // from below it would take another way to draw it
      const shells = 7;
      for (let i = 0; i < shells; i++) {
        const high = i / (shells - 1),
          size = 1.016 + 0.032 * high;
        aurora.use({ ...ballSetUp(f, ball, size * 1.01), uGrid: grid, uNoise: gl.noise, uSize: size, uHigh: high });
        square();
      }
    },
    rings(f, { at, radius, turn, sun: toSun, fade, flat = 0 }, map) {
      const column = i => turn.map(row => row[i]);
      ring.use({
        ...f.view,
        uFrom: mul(at, 1 / radius),
        uRadius: radius,
        uAcross: column(0),
        uAlong: column(1),
        uPole: column(2),
        uFlat: flat / (1 - flat),
        uSun: toSun,
        uFade: fade,
        uRingMap: map,
      });
      square();
    },
  };
}
