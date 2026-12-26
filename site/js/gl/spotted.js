// Where whoever could have found us would have to be: the strip in the sky from which the Earth passes in front of the Sun, with the spot opposite to the Sun in it, then the disc in space that all of it is part of, with the light of the
// crossings in it like the groove of a record, and what one sees there through a large telescope. The sums are in ../spotted.js.
import { program } from './core.js';
import { FILM, NOISE_MAP } from './shared.js';

const WHOLE_PICTURE = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`,
  RAY = `in vec2 vAt; out vec4 color; uniform mat3 uView; uniform vec2 uLens, uShift;
vec3 ray() { return normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)); }`;

/** `uSwept` is which part of the whole way around the spot has gone since the film began, and `uHit` how long ago it came to a star, in seconds, or -1. Heights in the strip are counted in halves of its width. */
const STRIP = `${RAY}
uniform vec3 uPole, uSpot, uAhead, uColor; uniform vec4 uZenith; uniform float uHalf, uSwept, uBand, uRing, uHit, uTrail;
void main() {
  vec3 d = ray(); float y = asin(clamp(dot(d, uPole), -1., 1.)) / uHalf, dot1 = max(fwidth(y), 1e-4), off = abs(y);
  float along = atan(dot(d, uAhead), dot(d, uSpot)) / 6.2831853, ago = fract(-along), swept = step(ago, uSwept); // how much of a turn ago it was here
  float inside = 1. - smoothstep(1. - .5 * dot1, 1. + .5 * dot1, off), edge = 1. - smoothstep(.55, 1.45, abs(off - 1.) / dot1), wide = smoothstep(2.2, 1., dot1);
  float light = uBand * mix(.35, 1., wide) * (inside * mix(.055, .12, swept) + edge * mix(.22, .4, swept) * wide);
  light += uTrail * inside * swept * .5 * exp(-ago * 26.);
  // The spot itself, with a line around it. When it comes to a star, a ring runs outward.
  float far = atan(length(cross(uSpot, d)), dot(uSpot, d)) / uHalf, r = abs(far - 1.) / dot1, ring = (1. - smoothstep(.7, 1.9, r)) * 1.1 + .16 * exp(-max(far - 1., 0.) * 1.4) * step(1., far) + .13 * step(far, 1.);
  if (uHit >= 0.) {
    float t = uHit, go = 1. + 7.5 * (1. - exp(-t * 2.2));
    ring += (1. - smoothstep(.8, 2.2, abs(far - go) / dot1)) * exp(-t * 2.4) * step(1.01, go) + .55 * exp(-t * 3.) * step(far, 1.);
  }
  light += uRing * ring;
  float high = dot(d, uZenith.xyz); light *= mix(1., smoothstep(-.005, .12, high), uZenith.w); // not much of it gets through the air close to the horizon
  if (light < .002) discard;
  color = vec4(uColor * light, light * .25);
}`;

/** `uEye` is where we are, in light-years from the Sun, and along the axes of the disc, `uNow` how far around the Earth is, in turns, `uReach` how far out the disc is drawn, and `uGrown` how far the light has come. */
const DISC = `${RAY}
uniform mat3 uAxes; uniform vec3 uEye, uColor, uOwn; uniform float uNow, uReach, uGrown, uFade, uLines, uBorn, uGloss;
void main() {
  vec3 d = uAxes * ray(); float t = -uEye.z / d.z; if (t <= 0.) discard;
  vec2 p = uEye.xy + d.xy * t, px = dFdx(p), py = dFdy(p); float r = length(p); if (r > uReach * 1.02) discard;
  // Which turn of the spiral it is, and how many of them go into one dot. The angle jumps back after each round, so its slope is worked out and not measured.
  float turn = atan(p.y, p.x) / 6.2831853, x = r - uNow + turn, q = max(r, 1e-4);
  vec2 slope = vec2(dot(p, px), dot(p, py)) / q + vec2(p.x * px.y - p.y * px.x, p.x * py.y - p.y * py.x) / (q * q * 6.2831853);
  float fine = max(length(slope), 1e-5), near = abs(fract(x + .5) - .5) / fine, some = smoothstep(.28, .55, fine);
  // Farther away, they run into one another. The disc gets darker then, or it would be nothing but bright, and it fades away to the outside, because it has no edge.
  float line = mix(1. - smoothstep(.45, 1.35, near), .62, some) * mix(1., .30, smoothstep(.06, .5, fine)), grown = smoothstep(uGrown, uGrown - max(1.5 * fine, .12), r), rim = 1. - smoothstep(.55, 1., r / uReach);
  // Two bright wedges that go around with whoever looks, as on every record: its lines throw light back only across them.
  vec3 out1 = vec3(p / q, 0.), way = normalize(vec3(-out1.y, out1.x, 0.)), h = normalize(-d + normalize(vec3(.35, -.5, .8)));
  float along = dot(h, way), gloss = pow(max(0., 1. - along * along), 26.) * uGloss * smoothstep(.0, 4., r);
  float light = uLines * line * (.8 + 1.5 * gloss);
  vec3 c = uColor * (light + .02 + .05 * gloss) * grown;
  float own = uBorn > 0. ? step(uBorn - 1., r) * step(r, uBorn) : 0.;
  if (own > 0.) { float l = (1. - smoothstep(1.1, 2.3, near)) + .35 * exp(-near * .32); c = mix(c, uOwn * 1.25, clamp(l, 0., 1.) * uLines * grown); }
  float body = (.42 + .4 * line * uLines) * grown;
  color = vec4(c, clamp(body, 0., .85)) * uFade * rim;
}`;

/**
 * What a telescope would have to be able to show: `uIris` is the middle of its picture, its radius in dots, and how far it is open. `uMid` is which part of the Sun is in the middle, in halves of its width, and `uUnit` how many dots those are.
 * The Earth and the Moon are given as place and size, in the same way.
 */
const LOOK = `out vec2 vPx; uniform vec4 uIris; uniform vec2 uPage;
void main() { vPx = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * (uIris.z + 60.); vec2 p = uIris.xy + vPx; gl_Position = vec4(p.x / uPage.x * 2. - 1., 1. - p.y / uPage.y * 2., 0., 1.); }`;
const LOOK_F = `in vec2 vPx; out vec4 color; ${NOISE_MAP}${FILM}
uniform vec4 uIris; uniform vec3 uEarth, uMoon; uniform vec2 uMid; uniform float uUnit, uFade, uTime, uRatio;
float ball(vec2 s, vec3 b, float dot1) { return b.z > 0. ? smoothstep(b.z - .7 * dot1, b.z + .7 * dot1, length(s - b.xy)) : 1.; }
void main() {
  float far = length(vPx), r = uIris.z * uIris.w, inside = 1. - smoothstep(r - 1., r + 1., far); vec2 s = uMid + vec2(vPx.x, -vPx.y) / uUnit; float dot1 = 1. / uUnit, out1 = length(s);
  float level = sqrt(max(0., 1. - out1 * out1)), on = 1. - smoothstep(1. - .8 * dot1, 1. + .8 * dot1, out1);
  vec3 light = vec3(1.62, 1.42, 1.12) * (1. - vec3(.48, .60, .76) * (1. - level));
  // Its boiling surface: cells of gas as wide as a large country, once one is close enough to make them out.
  vec3 at = vec3(s, level); float cell = 330., seen = smoothstep(1.4, 4.5, uUnit / cell), grain = 0.;
  if (seen > 0.) { vec3 q = at * cell + vec3(0., 0., uTime * .05); float a = noise(q), b = noise(q * 2.1 + 7.); grain = smoothstep(.22, .62, a * .7 + b * .3) - .55; }
  float mottle = (noise(at * 26. + 3.) - .5) * .045 + (noise(at * 9.) - .5) * .05;
  light *= 1. + mottle + grain * .3 * seen;
  vec3 c = light * on * ball(s, uEarth, dot1) * ball(s, uMoon, dot1) + vec3(.5, .36, .2) * .05 * exp(-max(out1 - 1., 0.) * 15.) * (1. - on); // and a little of its light, thrown about on the way in
  float rim = 1. - smoothstep(.6 * uRatio, 1.5 * uRatio, abs(far - r)), shade = (1. - inside) * .5 * exp(-max(far - r, 0.) / (16. * uRatio));
  vec4 look = vec4(film(c * .92), 1.) * inside; look = mix(look, vec4(.86, .9, .97, 1.) * .8, rim * step(2., r)); look.a = max(look.a, shade * step(2., r));
  color = look * uFade;
}`;

export function spots(gl) {
  let strip = null,
    disc = null,
    look = null;
  const all = () => {
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return {
    /** The strip along the sky, and the spot in it. `ahead` is the way in which that moves on. */
    strip(f, { pole, spot, ahead, half, swept = 0, band = 1, ring = 1, trail = 0, hit = -1, color }) {
      strip ??= program(gl, WHOLE_PICTURE, STRIP);
      strip.use({ ...f.view, uPole: pole, uSpot: spot, uAhead: ahead, uHalf: half, uSwept: swept, uBand: band, uRing: ring, uTrail: trail, uHit: hit, uColor: color, uZenith: [...f.zenith, f.ground] });
      all();
    },
    /** The disc around the Sun, from outside. `axes` are those of ../spotted.js, as rows, and `born` how many light-years out the turn of the visitor's own first year is, or 0. */
    disc(f, { axes, eye, now, reach, grown = reach, fade, lines = 1, gloss = 1, born = 0, color, own }) {
      disc ??= program(gl, WHOLE_PICTURE, DISC);
      disc.use({ ...f.view, uAxes: axes, uEye: eye, uNow: now, uReach: reach, uGrown: grown, uFade: fade, uLines: lines, uGloss: gloss, uBorn: born, uColor: color, uOwn: own });
      all();
    },
    /** The Sun through a telescope, somewhere on the picture: all lengths in CSS pixels. */
    look(f, { x, y, r, open, mid, unit, earth, moon, fade }) {
      look ??= program(gl, LOOK, LOOK_F);
      const { ratio, w, h } = f.px;
      look.use({ uIris: [x * ratio, y * ratio, r * ratio, open], uPage: [w, h], uMid: mid, uUnit: unit * ratio, uEarth: earth, uMoon: moon, uFade: fade, uTime: f.view.uTime, uRatio: ratio, uNoise: gl.noise });
      all();
    },
  };
}
