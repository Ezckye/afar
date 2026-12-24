// Other suns. Nobody has seen the surface of more than a few, so these are made up from what is known: how hot a star is, and how large.
import { program } from './core.js';
import { BALL, BALL_V, ballSetUp } from './ball.js';
import { NOISE_MAP } from './shared.js';

const SURFACE = `${BALL}${NOISE_MAP}
uniform vec3 uHue, uLimb, uLaw; uniform vec4 uUpward; uniform float uTime, uCells, uRough, uSpots, uBands, uPower, uHalo, uWild, uSoft, uFlames;
vec3 three(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
/** Cells that crowd each other: how deep inside one we are, from 0 in the lanes between them to 1. */
float crowd(vec3 p, float t) {
  vec3 i = floor(p), f = p - i; float a = 9., b = 9.;
  for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    vec3 o = vec3(x, y, z), d = o + .5 + .42 * sin(6.2831853 * three(i + o) + t) - f; float r = dot(d, d);
    if (r < a) { b = a; a = r; } else if (r < b) b = r;
  }
  a = sqrt(a); return smoothstep(0., .5, sqrt(b) - a) * .55 + smoothstep(.85, .1, a) * .45;
}
/** How much of something this fine is left when a pixel covers this much of it. */
float shows(float wide) { return smoothstep(1.1, .3, wide); }
vec3 stir(vec3 p, float t) { return (vec3(noise(p + t), noise(p + 17. - t), noise(p + 31.)) - .5); }
/** Hot gas rises in the middle of a cell, cools, and sinks in the dark lanes around it. */
float boil(vec3 b, float wide, float t) {
  vec3 p = b * uCells; p += stir(p * .7, t) * 1.5 + stir(p * 2.1, t) * .5; float sum = 0.;
  float large = shows(wide * uCells); if (large > 0.) sum += (crowd(p, t * 3.) - .6) * large;
  float small = shows(wide * uCells * 2.6) * uWild; if (small > 0.) sum += (crowd(p * 2.6 + 5., t * 5.) - .6) * .5 * small;
  return sum + (noise(b * uCells * .28 + 7. - t * .4) - .5) * mix(.7, 1.6, uSoft);
}
void main() {
  meet(1.); float t = uTime * .02, off = max(0., past - 1.); vec3 c = vec3(0.); vec2 way = normalize(vQ + 1e-5);
  // The glow: light that is thrown about in the lens. It lies over the star as well.
  float ragged = uWild > 0. ? mix(1., .5 + noise(vec3(way * 2.2, t)) * (.5 + noise(vec3(way * 7., 40. + t))), uWild) : 1.;
  vec3 halo = uHue * uHalo * (exp(-off * 17.) * mix(.30, .10, uSoft) + exp(-off * 5.) * .07 * ragged + exp(-off * 1.7) * .007) * smoothstep(5., 2., off);
  if (edge > 0.) {
    vec3 b = transpose(uTurn) * ball; float seen = clamp(dot(upward(), toEye), uUpward.w > 0. ? .12 : .001, 1.), heat = 1. - uFlat * 1.1 * (1. - b.z * b.z), wide = length(fwidth(b)) * .7; // a fast spin throws the waist out, and cools it
    if (uRough > 0.) heat += uRough * boil(b, wide, t);
    if (uSpots > 0.) { // where magnetic knots keep the heat down, in groups, mostly in two belts
      float belt = exp(-pow((abs(b.z) - .30) / .24, 2.)), group = smoothstep(.56 - .14 * uSpots, .80, noise(b * 3.1 + 3.) * (.62 + .46 * belt) + .12 * uSpots);
      float n = noise(b * 15. + 11.) * .52 + noise(b * 36. + 5.) * .29 + noise(b * 84.) * .19, deep = n + group * .34;
      heat *= 1. - .09 * smoothstep(.76, .81, deep) * group - .20 * smoothstep(.84, .90, deep) * group;
      heat += .03 * smoothstep(.52, .70, deep) * (1. - smoothstep(.72, .78, deep)) * group * (1. - seen); // and bright patches around them, near the edge
    }
    if (uBands > 0.) { // no fire below, only warm clouds that a fast spin has drawn out into bands
      float high = b.z + (noise(b * 5. + t) - .5) * .07 + (noise(b * 13. - t) - .5) * .035, streak = noise(vec3(b.xy * 4., high * 44.)) - .5;
      heat += uBands * ((noise(vec3(4., 9., high * 8.)) - .5) * .9 + (noise(vec3(1., 5., high * 21.)) - .5) * .5 + streak * .35 + smoothstep(.62, .8, noise(vec3(b.xy * 3.2, high * 9.) + 20.)) * .3);
    }
    // Toward the edge we look less deep into a star, where it is cooler: darker, and redder.
    c = uHue * uPower * pow(vec3(max(heat, .05)), uLaw) * pow(vec3(seen), uLimb);
    if (uSoft > 0.) c *= smoothstep(0., uSoft * (.12 + .5 * noise(b * 3.4 + t)), 1. - past);
  }
  if (uUpward.w <= 0.) c *= edge;
  if (uFlames > 0. && off < .3) { // thin gas above the surface, red with hydrogen
    float high = noise(vec3(way * 6., t * 1.3)) * noise(vec3(way * 15., 9. - t)), tall = .008 + .30 * pow(high, 3.);
    float wisp = smoothstep(.30, .75, noise(vec3(way * 38., off * 46. - t * 5.)) * .6 + noise(vec3(way * 90., off * 80. - t * 8.)) * .4);
    c += vec3(1., .10, .035) * uFlames * (1. - edge) * (smoothstep(.010, 0., off) * .22 + smoothstep(tall, tall * .35, off) * wisp * smoothstep(.02, .09, tall));
  }
  c += halo;
  if (uUpward.w > 0.) { // through the air of the Earth: the lower, the more of it, which leaves yellow and then red
    float high = degrees(asin(clamp(dot(-toEye, uUpward.xyz), -1., 1.))); c *= exp(-vec3(.026, .099, .242) * (1. / max(.03, sin(radians(max(high, 0.) + 1.5))) - 1.));
  }
  c = pow(1. - exp(-1.35 * c), vec3(1. / 2.2)); // too much light turns white, as it does in a camera
  if (uUpward.w > 0.) c *= edge; // only now, or its edge is as jagged as the picture is coarse
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  color = vec4(c + grain / 255., edge) * uFade;
}`;

export function suns(gl) {
  const sun = program(gl, BALL_V, SURFACE);
  return {
    /** `look` is what scene/among.js worked out for this star. `upward` is the way up for someone who sees it from the ground, and 1. */
    draw(f, ball, { hue, law, limb, cells, rough, spots, bands, power, halo, wild, soft, flames }, upward = [0, 0, 1, 0]) {
      sun.use({ ...ballSetUp(f, ball, 6), uNoise: gl.noise, uHue: hue, uLaw: law, uLimb: limb, uCells: cells, uRough: rough, uSpots: spots, uBands: bands, uPower: power, uHalo: halo, uWild: wild, uSoft: soft, uFlames: flames, uUpward: upward });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
