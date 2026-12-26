// The Sun as it looks from the ground, and what happens when the Moon slides in front of it.
//
// Everything is measured in the Sun's radius. The Sun is half a million times as bright as the corona around it, so what we see is a
// matter of exposure: one that shows the Sun's edge leaves the corona black, and the corona only comes out once the Sun is all covered.
// Its inner part is the latest photograph of the real one, in ultraviolet, shown in the pearly white that eyes see during an eclipse.
//
// In sunless.js the Sun itself goes dark, from the middle outward. That looks like a Moon that grows in front of it, and its corona goes out behind the last light.
import { program } from './core.js';
import { BALL_V, facing } from './ball.js';
import { NOISE_MAP } from './shared.js';
import { dot, mul, sub, smooth } from '../math.js';

const REACH = 16;
const F = `${NOISE_MAP}
in vec2 vQ; out vec4 color;
uniform sampler2D uHot, uCool; uniform vec2 uMoonAt, uNorth, uBead; uniform float uMoonWide, uLeft, uLook, uFade, uStop, uDark, uEcho; uniform vec3 uTint;
const float PI = 3.14159265;
float light(vec3 c) { return dot(c, vec3(.3, .5, .2)); }
/** Mountains and valleys along the Moon's edge. The last sunlight comes through the valleys, as beads. */
float rough(vec2 d) { vec3 p = vec3(d, 0.); return ((noise(p * 6. + 3.) - .5) * .9 + (noise(p * 19. + 11.) - .5) * .7 + (noise(p * 64. + 23.) - .5) * .4) * .0032; }
/** The photograph of the Sun, by how far right and north of its middle we look. */
vec2 photoAt(vec2 p) { return vec2(.5) + vec2(p.x, -p.y) * uLook; }

void main() {
  float r = length(vQ), fine = max(length(vec2(dFdx(vQ.x), dFdy(vQ.y))), 1e-5); vec2 way = vQ / max(r, 1e-4), q = vQ - uMoonAt; float far = length(q);
  float open = clamp((far - uMoonWide - rough(q / max(far, 1e-4))) / fine + .5, 0., 1.), disc = clamp((1. - r) / fine + .5, 0., 1.) * open;
  vec3 c = vec3(0.);
  // The Sun itself. Its edge is dimmer and yellower, which only shows in a short exposure.
  float deep = sqrt(max(0., 1. - r * r)); vec3 face = mix(vec3(1.), vec3(1., .90, .70) * mix(vec3(.62, .50, .34), vec3(1.), pow(deep, .8)), uStop); c += face * disc;
  // It is too bright for any eye or lens, so light spills around it: from all of it, or from the last bead.
  float whole = uMoonWide < 1. ? 1. : smoothstep(.02, .35, uLeft), d = mix(length(vQ - uBead), max(max(0., r - 1.), uMoonWide - far), whole), power = min(1.6, pow(uLeft / 4e-4, .4)) * (1. - .9 * uStop);
  vec3 gem = 2. * vec3(1., .97, .90) * exp(-d / (.014 + .20 * power)) + power * (.70 * vec3(1., .95, .86) * exp(-d * 2.) + .18 * exp(-d * .6)), day = vec3(.3 * exp(-d * 5.) + .26 * exp(-d * 2.) + .10 * exp(-d * .5));
  c += mix(gem * step(1e-7, uLeft), day * min(power, 1.), whole);

  if (uDark > 0. && open > 0.) {
    vec2 p = mat2(uNorth.y, uNorth.x, -uNorth.x, uNorth.y) * vQ, n = p / max(r, 1e-4); float a = atan(n.y, n.x);
    // How bright each direction is, from the photograph just outside the edge. That decides where the long streamers go.
    float ring = 0., mean = 0.; for (int i = 0; i < 5; i++) { float s = a + (float(i) - 2.) * .035 * r; ring += light(textureLod(uCool, photoAt(vec2(cos(s), sin(s)) * 1.09), 2.).rgb); }
    for (int i = 0; i < 12; i++) { float s = float(i) * PI / 6.; mean += light(textureLod(uCool, photoAt(vec2(cos(s), sin(s)) * 1.09), 4.).rgb); }
    float lean = clamp(ring / 5. / max(mean / 12., .02), .35, 2.2), up = max(0., r - 1.);
    // The corona is combed outward by the solar wind: rays, broad ones and fine ones, that hardly change along the way. The broad ones
    // draw together into long points.
    float bend = (noise(vec3(n * 2.6, r * .35)) - .5) * .10 * min(up, 1.5), b = a + bend; vec2 m = vec2(cos(b), sin(b));
    float broad = noise(vec3(m * 2.7 + 7., r * .16)), rays = noise(vec3(m * 9., r * .3 + 3.)), hair = noise(vec3(m * 40., r * .45)), silk = noise(vec3(m * 120., r * .6 + 9.));
    float points = pow(clamp(.25 + .95 * broad + .35 * (rays - .5), .05, 1.4) * mix(.75, 1.1, clamp(lean - .4, 0., 1.)), 1. + 1.6 * min(up, 1.8));
    float streams = mix(mix(.8, 1.12, clamp(lean * .6, 0., 1.)), .22 + 1.9 * points, smoothstep(.0, 1.1, up)) * (1. + .46 * (hair - .5) * smoothstep(.02, .5, up) + .26 * (silk - .5) * smoothstep(.02, .3, up));
    // Baumbach's formula for its brightness, in millionths of the Sun's, squeezed the way eyes do.
    float z = r / max(uEcho, 1e-4), kept = uEcho > 0. ? clamp(.63662 * (atan(z) + (z - 1. / z) / ((z + 1. / z) * (z + 1. / z))), 0., 1.) : 1.; // see coronaLeft in sunless.js
    float x = max(r, 1.), glow = 0.0532 * pow(x, -2.5) + 1.425 * pow(x, -7.) + 2.565 * pow(x, -17.); glow = 1.22 * pow(glow / 2.6 * kept, .36) * streams * smoothstep(${REACH}., 3., r);
    // Close to the edge the photograph itself has the loops and arches.
    float close = light(textureLod(uCool, photoAt(p), 0.).rgb), about = light(textureLod(uCool, photoAt(p), 3.).rgb); glow *= 1. + clamp((close - about) / max(about, .12), -.35, .7) * smoothstep(1.24, 1.08, r) * smoothstep(.04, .2, about) * .8;
    vec3 halo = vec3(1., .985, .96) * glow * .92;
    // Prominences: hydrogen that stands over the edge, pink to the eye. And under it, for a few seconds, the thin pink layer they rise from.
    vec3 hot = textureLod(uHot, photoAt(p), 0.).rgb; float flame = smoothstep(.12, .55, hot.g) * smoothstep(1.30, 1.16, r) * smoothstep(.995, 1.003, r) + .9 * exp(-max(0., r - 1.) / .0035) * smoothstep(.997, 1., r);
    halo += vec3(1., .22, .42) * min(flame, 1.) * kept; c += halo * uDark * open * (1. - disc);
  }
  color = vec4(min(c, vec3(1.)) * uTint * uFade, 0.); // light only: the air in front of the Moon is as bright as next to it
}`;

export function daystar(gl) {
  const p = program(gl, BALL_V, F);
  /**
   * `at` is the way to the Sun and `radius` how large to draw it. `moon` says where the Moon is: { dir, size, wide }, and `left` how much of
   * the Sun it leaves. `north` is the Sun's own north pole, and `stop` how far the lens has been stopped down, from 0 to 1. `echo` is how
   * far out the corona has gone dark, if the Sun has.
   */
  return (f, { at, radius, fade }, { hot, cool, look }, { moon, left, north, stop, tint, echo = 0 }) => {
    const { uX, uY, uZ } = facing(at, f.right),
      flat = v => [dot(v, uX), dot(v, uY)],
      gap = flat(mul(sub(moon.dir, at), 1 / moon.wide)),
      off = Math.hypot(...gap),
      sliver = Math.min(2, Math.max(0, 1 + off - moon.size)), // how thick the crescent is
      ring = smooth(0, Math.max(1 - moon.size, 0) + 0.02, off),
      pole = flat(north),
      tall = Math.hypot(...pole);
    p.use({
      ...f.view,
      uFrom: mul(at, 1 / radius),
      uX,
      uY,
      uZ,
      uRadius: radius,
      uReach: REACH,
      uHot: hot,
      uCool: cool,
      uNoise: gl.noise,
      uLook: look,
      uMoonAt: gap,
      uMoonWide: moon.size,
      uBead: gap.map(v => (-v / (off || 1)) * (1 - sliver / 2) * ring),
      uNorth: pole.map(v => v / tall),
      uLeft: left,
      uDark: smooth(0.006, 0.0003, left),
      uStop: stop,
      uEcho: echo,
      uTint: tint,
      uFade: fade,
    });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
