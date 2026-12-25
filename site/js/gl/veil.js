// The air between someone on the ground and something large in their sky. Close to the horizon we look through so much of it that a world up
// there turns yellow and then red at its foot. And the light of the air lies over all of it: what is dark up there is as bright as the sky next
// to it. Where the Sun shines on it, it is so bright itself that this hardly shows, except by day.
import { program } from './core.js';
import { BALL_V, facing } from './ball.js';
import { AIR } from './shared.js';
import { mul } from '../math.js';
import { MAP } from '../rings.js';

const F = `${AIR}
in vec2 vQ; out vec4 color; uniform vec3 uFrom, uX, uY, uPole; uniform vec4 uDark; uniform vec2 uRing; uniform float uFlat, uFade, uClear, uDay; uniform bool uDim; uniform sampler2D uRingMap;
/** Spinning planets are a little flat. This stretches one until it is round. */
vec3 rounded(vec3 v) { return v + uPole * (dot(v, uPole) * uFlat); }
float ringThere(vec3 ray, float edge) { // how much of the sky behind them the rings hide
  if (uRing.y == 0.) return 0.;
  float t = dot(uFrom, uPole) / dot(ray, uPole); vec3 p = ray * t - uFrom; float r = length(p), soft = max(fwidth(r), 1e-5);
  if (t <= 0. || (edge > 0. && t > length(uFrom))) return 0.;
  float thick = -log(1. - min(textureLod(uRingMap, vec2((r - ${MAP[0]}) / ${MAP[1] - MAP[0]}, .5), log2(max(soft / ${MAP[1] - MAP[0]} * float(textureSize(uRingMap, 0).x), 1.))).a, .992));
  return (1. - exp(-thick / max(abs(dot(ray, uPole)), .03))) * smoothstep(uRing.x - soft, uRing.x + soft, r) * (1. - smoothstep(uRing.y - soft, uRing.y + soft, r));
}
void main() {
  vec3 to = uFrom + uX * vQ.x + uY * vQ.y, ray = normalize(to), along = normalize(rounded(to)), p = rounded(uX * vQ.x + uY * vQ.y);
  float past = length(p - along * dot(p, along)), edge = clamp((1. - past) / max(fwidth(past), 1e-7) + .5, 0., 1.), ring = ringThere(ray, edge), there = max(edge, ring) * uFade; if (there <= 0.) discard;
  vec3 spot = p - along * (dot(p, along) + sqrt(max(0., 1. - past * past))); // where we look at it, from its middle
  float lit = smoothstep(-.02, .3, dot(normalize(rounded(spot)), uSun)), onRing = edge > 0. ? ring : 1.;
  if (uDark.w > 0.) lit *= smoothstep(uDark.w * .8, uDark.w * 1.15, length(cross(spot - uDark.xyz, uSun)));
  float own = 1. - uDay * (1. - lit) * (1. - onRing); // by day, nobody sees the faint light of the Earth on its dark side
  lit = mix(lit, .8 * (1. - uDay) * smoothstep(0., .12, -dot(uSun, uPole) * sign(dot(uFrom, uPole))), onRing); // rings are lit from one side, and by day hardly brighter than the sky
  float high = degrees(asin(clamp(dot(ray, uZenith.xyz), -1., 1.))), much = 1. / max(.03, sin(radians(max(high, 0.) + 1.5)));
  vec3 sky = min(air(ray), 1.), haze = sky * mix(1., uClear, lit), through = exp(-vec3(.012, .045, .11) * (much - 1.)) * (1. - haze) * own;
  // At the rim, only part of a pixel is covered. The sky in the rest of it is dimmed as well, so that has to be given back.
  color = uDim ? vec4(through, 1.) : vec4(haze * there + sky * (1. - there) * (1. - through), 0.);
}`;

export function veils(gl) {
  const p = program(gl, BALL_V, F);
  /**
   * `clear` is how much of the light of the air is left where the Sun shines on it, and `day` whether it is day, from 0 to 1. `dark` is what throws a shadow on it: where that is from its
   * middle, and how large, in its radii. `rings` is { map, from, to } for a world that has some. The Sun and all that the air needs to know are in `f`.
   */
  return (f, { at, radius, turn, flat = 0, fade, clear, day, dark }, rings) => {
    const { uX, uY } = facing(at, f.right),
      near = radius / Math.hypot(...at),
      reach = rings ? rings.to : 1.02,
      wide = reach / Math.sqrt(Math.max(1 - (near * reach) ** 2, 0.05)),
      u = {
        ...f.view,
        ...f.air,
        uFrom: mul(at, 1 / radius),
        uOff: [0, 0, 0],
        uX,
        uY,
        uRadius: radius,
        uReach: wide,
        uPole: turn.map(row => row[2]),
        uFlat: flat / (1 - flat),
        uRing: rings ? [rings.from, rings.to] : [0, 0],
        uRingMap: rings?.map ?? gl.noise,
        uFade: fade,
        uClear: clear,
        uDay: day,
        uDark: dark,
        uSun: f.sun,
        uZenith: [...f.zenith, 1],
      };
    gl.bindVertexArray(gl.empty);
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    p.use({ ...u, uDim: true });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.blendFunc(gl.ONE, gl.ONE);
    p.use({ ...u, uDim: false });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
}
