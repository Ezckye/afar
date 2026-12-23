// Earthquake waves: rings that run over the Earth, and the Earth cut open to watch them cross it.
//
// Both read the tables of inside.js, which say when each wave gets to every depth and direction. What we draw is how long ago that was.
import { program, texture, fill } from './core.js';
import { BALL, BALL_V, ballSetUp } from './ball.js';
import { NOISE_MAP } from './shared.js';
import { DEPTHS, ANGLES, CORE, INNER_CORE } from '../inside.js';
import { add, cross, mul } from '../math.js';

/** Waves as they go by: first the front, and then a few more, each weaker than the last. Real ones are far shorter than these. */
const WAVES = `
uniform float uSince; // seconds since the earthquake
const vec3 PUSH = vec3(.55, .78, 1.), SHEAR = vec3(1., .66, .16), SLOW = vec3(1., .30, .13);
float train(float late, float wave) { float crest = .5 + .5 * cos(late / wave * 6.2831853); return smoothstep(-2.5, 1.5, late) * exp(-max(late, 0.) / wave * .75) * crest * mix(crest, 1., .35); }`;

const GROUND = `${BALL}${WAVES}
uniform vec3 uAxis; uniform sampler2D uPush, uShear;
void main() {
  meet(1.); if (edge <= 0.) discard;
  float turn = atan(length(cross(ball, uAxis)), dot(ball, uAxis)), at = (turn / PI * ${ANGLES - 1}. + .5) / ${ANGLES}.; // around the Earth from the earthquake
  vec4 p = texture(uPush, vec2(at, 1.)), s = texture(uShear, vec2(at, 1.)); float wide = fwidth(turn);
  float push = train(uSince - p.x, 70.) * p.y, shear = train(uSince - s.x, 110.) * s.y, slow = 0.;
  // The slow ones spread out on their way, long waves ahead of short ones. Where they come together again they grow, and then they go on.
  for (int i = 0; i < 2; i++) {
    float way = i == 0 ? turn : 2. * PI - turn, late = uSince - way * 6371. / 3.7, spread = 90. + way * 95., wave = 105. + 22. * way;
    slow += exp(-late * late / (spread * spread)) * (.5 + .5 * cos(late / wave * 6.2831853 - way * 1.5)) * min(2.2, .85 / sqrt(max(sin(turn), .03))) * smoothstep(.02, .10, uSince / 6371.);
  }
  vec3 c = PUSH * push * .75 + SHEAR * shear * .85 + SLOW * slow * .80; float a = clamp(push * .4 + shear * .55 + slow * .65, 0., .85);
  // Where it struck, the ground glows for a while.
  float spot = exp(-turn * turn / .0009) * exp(-uSince / 420.) * step(0., uSince); c += vec3(1., .82, .6) * spot * 1.5; a = max(a, spot * .6);
  float rim = smoothstep(.02, .22, dot(ball, toEye)); color = vec4(c, a) * edge * rim * whole(ball) * uFade;
}`;

/** The two sides of the gap. Each is half of a flat cut right through the middle of the Earth, where the table can be seen as it is. */
const INSIDE = `${BALL}${NOISE_MAP}${WAVES}
uniform vec3 uAxis, uOut[2]; uniform float uDeep, uPixel, uTime; uniform sampler2D uPush, uShear;
/** How far in or out of a layer we are, with an edge a pixel wide. */
float past_(float r, float at, float soft) { return smoothstep(at - soft, at + soft, r); }
void main() {
  vec3 ray = normalize(uFrom + uX * vQ.x + uY * vQ.y), q = vec3(0.); float far = 1e9, face = 0., light = 1.;
  for (int i = 0; i < 2; i++) {
    float toward = dot(ray, uGap[i]); if (toward >= 0.) continue; // we see that side only from inside the gap
    float t = dot(uFrom, uGap[i]) / toward; vec3 p = ray * t - uFrom;
    if (t > 0. && t < far && dot(p, uOut[i]) >= 0. && dot(p, p) < 1.02) { far = t; q = p; face = -toward; light = i == 0 ? 1. : .66; }
  }
  if (far > 1e8) discard;
  float r = length(q), soft = far * uPixel, out_ = length(cross(q, uAxis)), turn = atan(out_, dot(q, uAxis)), rim = clamp((1. - r) / soft + 1., 0., 1.); if (rim <= 0.) discard;
  // Rock that glows with its own heat, iron that has melted, and iron squeezed solid. The colors are ours; the edges are where they are.
  vec3 way = q / max(r, .02); float bend = noise(q * 5.) - .5, fine = noise(q * 55. + bend * 6.) * .6 + noise(q * 140.) * .4;
  float rising = noise(way * 5.5 + r * 1.6 + bend * 1.4 + 7.), hot = smoothstep(.93, ${CORE.toFixed(4)}, r + (rising - .5) * .30); // hot rock comes up from the core in columns
  vec3 rock = mix(vec3(.026, .013, .010), mix(vec3(.082, .019, .010), vec3(.36, .062, .012), hot * hot), smoothstep(0., .45, hot)) * (.70 + .60 * fine);
  rock = mix(rock, vec3(.040, .027, .020) * (.62 + .76 * fine), past_(r, ${(1 - 410 / 6371).toFixed(4)}, soft * 3.));
  rock = mix(rock, vec3(.40, .36, .31), past_(r, ${(1 - 35 / 6371).toFixed(5)}, soft)); // the crust
  float swirl = 1. - abs(2. * noise(q * 8. + 2.6 * noise(q * 6. + uTime * .05) + vec3(0., 0., uTime * .03)) - 1.), depth_ = smoothstep(${CORE.toFixed(4)}, ${INNER_CORE.toFixed(4)}, r);
  vec3 iron = mix(vec3(.60, .135, .014), vec3(1.30, .52, .085), depth_) * (.62 + .62 * swirl), solid = vec3(2.1, 1.45, .70) * (.86 + .28 * fine);
  vec3 c = mix(mix(solid, iron, past_(r, ${INNER_CORE.toFixed(4)}, soft)), rock, past_(r, ${CORE.toFixed(4)}, soft));
  c *= mix(.16, 1., 1. - exp(-out_ * 6.5)) * mix(.60, 1., face) * light; // it gets darker toward the corner, and one side is in the shade
  // The waves.
  vec2 at = vec2((turn / PI * ${ANGLES - 1}. + .5) / ${ANGLES}., (r * ${DEPTHS - 1}. + .5) / ${DEPTHS}.); vec4 p = texture(uPush, at), s = texture(uShear, at);
  float push = train(uSince - p.x, 62.) * p.y + train(uSince - p.z, 62.) * p.w * .38, shear = train(uSince - s.x, 95.) * s.y + train(uSince - s.z, 95.) * s.w * .38, both = min(1., push + shear);
  c = c * (1. - .55 * both) + (PUSH * push * 1.25 + SHEAR * shear * 1.05) * mix(.55, 1., light);
  // Where it began.
  vec3 to = q - uAxis * (1. - uDeep); float near = length(to); c += vec3(1., .85, .62) * (exp(-near * near / .00035) * 2.4 + exp(-near * 26.) * .8) * exp(-max(uSince, 0.) / 300.) * step(-20., uSince);
  color = vec4(film(c), 1.) * rim * uFade;
}`;

export function shakes(gl) {
  const onGround = program(gl, BALL_V, GROUND),
    inside = program(gl, BALL_V, INSIDE),
    format = [gl.RGBA16F, gl.RGBA, gl.FLOAT],
    size = { width: ANGLES, height: DEPTHS },
    empty = () => texture(gl, { ...size, data: new Float32Array(DEPTHS * ANGLES * 4) }, { mip: false, format }),
    maps = [empty(), empty()];
  let known = null;
  /** Hand the tables to the graphics card. They change with how deep the earthquake was. */
  function use(tables) {
    if (known === tables) return;
    known = tables;
    [tables.p, tables.s].forEach(({ straight, bounced }, i) => {
      const data = new Float32Array(DEPTHS * ANGLES * 4);
      for (let j = 0; j < DEPTHS * ANGLES; j++) data.set([straight.time[j], straight.power[j], bounced.time[j], bounced.power[j]], j * 4);
      fill(gl, maps[i], { ...size, data }, { mip: false, format });
    });
  }
  const square = () => {
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return {
    use,
    /** Rings over the ground. `axis` points from the middle of the Earth to the earthquake, and `since` is how many seconds ago it was. */
    ground(f, ball, { axis, since }) {
      onGround.use({ ...ballSetUp(f, ball, 1.01), uAxis: axis, uSince: since, uPush: maps[0], uShear: maps[1] });
      square();
    },
    /** The sides of the gap. This goes before the Earth itself, which covers what lies outside of it. `deep` is in radii. */
    inside(f, ball, { axis, since, deep }) {
      const pixel = 2 / (f.zoom * f.px.h); // how wide one is at a distance of 1
      inside.use({
        ...ballSetUp(f, ball, 1.01),
        uAxis: axis,
        uOut: [...ball.gap.out[0], ...ball.gap.out[1]],
        uDeep: deep,
        uSince: since,
        uPixel: pixel,
        uPush: maps[0],
        uShear: maps[1],
        uNoise: gl.noise,
      });
      square();
    },
  };
}

/**
 * A gap in the Earth along an axis: `middle` points into it, square to the axis, and `half` is how far it opens to either side, in radians
 * and up to a quarter turn. `sides` point into it, square to each side, and `out` run along the sides, away from the axis.
 */
export function gapAlong(axis, middle, half) {
  const beside = cross(axis, middle),
    [s, c] = [Math.sin(half), Math.cos(half)],
    side = i => add(mul(middle, s), mul(beside, -c * i)),
    out = i => add(mul(middle, c), mul(beside, s * i));
  return { sides: [side(1), side(-1)], out: [out(1), out(-1)] };
}
