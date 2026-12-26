// The ground under somebody's feet, seen from the side: a plain, or the round back of a little world, with stones and pits on it. It goes on from a
// grain of sand to the horizon, and looks right from a few steps away as well as from a kilometer.
//
// Nobody has a map that is this fine, so all of the relief is made up. How large the world is, and with that how near its horizon is, is real.
import { program } from './core.js';
import { FILM, LENS, NOISE_MAP } from './shared.js';
import { BODY, BONES } from './figure.js';
import { COVER } from './clouds.js';
import { dot, unit } from '../math.js';

/** Lines of the grid, from the horizon to the lower edge of the picture, and points along each of them. */
const ROWS = 256,
  COLS = 57;
/** The picture that all of the relief comes from, over and over in every size: how many pixels across it is, and how many stones or pits. */
const TILE = 512,
  CELLS = 9,
  /** Each size is so many times as large as the one before. */
  STEP = 2.7;
/** The Sun shines from the left, over our shoulder. The shadows are part of that picture, so it stands there on every world. */
export const SUNLIGHT = unit([-0.74, 0.47, 0.5]);
const STRAIGHT = [[1, 0], [0, 1]]; // prettier-ignore
/** The picture lies turned on the ground, or the rows in which it repeats would lead straight to the horizon. */
const [COS, SIN] = [Math.cos(0.54), Math.sin(0.54)];

const FULL_V = 'out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }';
/** Stones and pits: how the ground leans, and how high it is, next to how far apart they are. */
const SHAPE_F = `
in vec2 vAt; out vec4 color; uniform vec2 uRough;
const float CELLS = ${CELLS}.;
vec3 hash3(vec2 p, float n) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + n * .1377); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
void main() {
  vec2 p = vAt * CELLS, i = floor(p), f = p - i, lean = vec2(0.); float high = 0., stone = 0.; vec2 side = vec2(0.);
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int n = 0; n < 2; n++) {
    vec2 o = vec2(x, y), cell = mod(i + o, CELLS); vec3 h = hash3(cell + 3.7, float(n)), g = hash3(cell + 11.3, float(n) + 5.); vec2 d = f - o - .1 - h.xy * .8; float far = length(d);
    if (n == 0 && uRough.y > 0.) {
      // A pit: a bowl with a low rim around it. Most are old and worn, shallow and without an edge.
      float r = mix(.1, .72, g.x * g.x * g.x), q = far / r, new = g.y * g.y; if (q < 1.7) {
        float in_ = max(1. - q * q, 0.), rim = exp(-(q - 1.) * (q - 1.) / .07), deep = mix(.16, .42, new);
        high += uRough.y * r * (.1 * new * rim - deep * mix(in_ * in_, in_, new)); lean += uRough.y * d / max(far, 1e-4) * (.1 * new * rim * -2. * (q - 1.) / .07 + (q < 1. ? deep * q * mix(4. * in_, 2., new) : 0.)); }
    }
    // A stone: flat faces that lean outward, at random. Where two stones meet, the higher one is on top.
    vec3 s = hash3(cell + 23.1, float(n) + 9.); float r = mix(.05, .5, s.x * s.x * s.x * s.x) * (n == 0 ? 1. : .55), top = r * mix(.45, .8, s.y); if (far > r * 1.5) continue; vec2 way = vec2(0.);
    for (int k = 0; k < 8; k++) { vec3 e = hash3(cell + 41.7, float(k) * 1.7 + float(n) * 13.); float a = (float(k) + e.x * .8) * .7854, steep = mix(.9, 2.6, e.y); vec2 to = vec2(cos(a), sin(a)); float here = r * mix(.55, 1.05, e.z) * steep - dot(d, to) * steep; if (here < top) { top = here; way = -to * steep; } }
    if (top > stone) { stone = top; side = way; }
  }
  if (stone > 0.) { high += stone * uRough.x; lean = mix(lean, side, min(uRough.x, 1.)); }
  color = vec4(lean / 6. + .5, clamp(high + .45, 0., 1.), 1.);
}`;
/** The same with the shadows that it throws on itself. */
const SHADE_F = `
in vec2 vAt; out vec4 color; uniform sampler2D uShape; uniform vec3 uSun;
void main() {
  vec4 here = textureLod(uShape, vAt, 0.); vec2 way = normalize(uSun.xz); float rise = uSun.y / length(uSun.xz), lit = 1.;
  for (int i = 1; i <= 30; i++) { float off = float(i) * .035; lit = min(lit, smoothstep(-.035, .012, here.z + off * rise - textureLod(uShape, vAt + way * off / ${CELLS}., 0.).z)); }
  color = vec4(here.xyz, lit);
}`;

const HILLS = `
uniform sampler2D uTile; uniform float uLargest, uRound, uSeed, uOpen; uniform mat2 uLies; // how the ground lies under the picture. It stays where it is when the camera turns
uniform vec2 uSlope; uniform vec3 uBends; // a ground that isn't a ball around the feet, but leans and bends more to one side than to the other. See LAND in aboard.js
const float CELLS = ${CELLS}., STEP = ${STEP}, GRASS = .085; const mat2 TURN = mat2(${COS}, ${SIN}, ${-SIN}, ${COS});
/** Where on the ground that is, as if it were rolled out flat around the feet. */
vec2 flat_(vec3 at) { float off = length(at.xz); if (off < uRound * .02) return at.xz; float a = atan(off, uRound + at.y); return at.xz * (a * uRound / off); }
/** How much there is of what is so many meters apart, at a spot so far from the feet. Whoever jumps stands on a flat place, and the camera needs a free view: toward us, or if it goes around, within so many meters. */
float share(float cell, vec2 g) {
  float r = length(g), free = uOpen > 0. ? mix(.22, 1., smoothstep(uOpen, uOpen * 1.8, r)) : g.y > 0. ? mix(1., .22, smoothstep(0., .3 * r, g.y)) : 1.;
  return smoothstep(.7, 2.4, r * free / cell) * (1. - .86 * smoothstep(uLargest * .5, uLargest * 2.5, cell));
}
vec2 spot(vec2 g, float large, float k) { return TURN * (uLies * g) * large + fract((k + uSeed) * vec2(.371, .713)); }`;

const GROUND_V = `${LENS}${HILLS}
uniform vec4 uRow[${ROWS / 4}], uEdge[${ROWS / 4}]; uniform vec3 uFoot, uBelow, uAhead, uTop;
out vec3 vAt, vEye, vUp;
void main() {
  int row = gl_VertexID / ${COLS}, col = gl_VertexID % ${COLS}, after = min(row + 1, ${ROWS - 1}); float d = uRow[row >> 2][row & 3], wide = uEdge[row >> 2][row & 3], x = wide * (float(col) / ${COLS - 1}. * 2. - 1.);
  float s = min(d * d + x * x, uRound * uRound), drop = s / (uRound + sqrt(uRound * uRound - s));
  vec3 p = uBelow + uAhead * d + vec3(x, 0., 0.) - uTop * drop, up = normalize(uTop * (uRound - drop) + uAhead * d + vec3(x, 0., 0.));
  vAt = p - uFoot;
  if (uBends.x > 0.) {
    vec2 q = uLies * vAt.xz, bent = vec2(dot(uBends.xy, q), dot(uBends.yz, q)), lean = (uSlope - bent) * uLies;
    vAt.y = dot(uSlope - .5 * bent, q); p = vAt + uFoot; up = normalize(vec3(-lean.x, 1., -lean.y));
  }
  vUp = up; vec2 g = flat_(vAt); float grid = max(abs(d - uRow[after >> 2][after & 3]), 2. * wide / ${COLS - 1}.);
  // Hills and stones that are large enough for this grid. What is finer is only light and shadow.
  float top = -log(CELLS * 2. * grid) / log(STEP), f = fract(top), rise = 0.;
  for (int i = 0; i < 5; i++) { float k = floor(top) - float(i), large = pow(STEP, k), cell = 1. / (CELLS * large); rise += (i == 0 ? f : i == 4 ? 1. - f : 1.) * share(cell, g) * cell * (textureLod(uTile, spot(g, large, k), max(0., log2(grid * large * ${TILE}.) - .5)).z - .45); }
  vEye = p + up * rise; gl_Position = lens(vEye);
}`;

const GROUND_F = `${FILM}${NOISE_MAP}${HILLS}${BONES}
in vec3 vAt, vEye, vUp; out vec4 color;
uniform vec3 uSun, uSunlight, uFill, uColor, uOther, uHaze, uAim; uniform float uDusty, uFar, uMelt, uFade, uDawn, uGrass, uFine; uniform vec4 uCast; uniform int uLevels;
void main() {
  vec3 V = normalize(-vEye), up = normalize(vUp); vec2 g = flat_(vAt), gx = TURN * (uLies * dFdx(g)), gy = TURN * (uLies * dFdy(g)), lean = vec2(0.);
  // The smallest stones are a few pixels apart, the next ones twice as far, and so on.
  float pixel = dot(vEye, uAim) * uFine, least = -log(CELLS * 3. * pixel) / log(STEP), base = floor(least), f = least - base, high = 0., lit = 1.;
  for (int i = 0; i < uLevels; i++) {
    float k = base - float(i), large = pow(STEP, k), w = (i == 0 ? f : i == uLevels - 1 ? 1. - f : 1.) * share(1. / (CELLS * large), g); if (w <= .01) continue;
    vec4 t = textureGrad(uTile, spot(g, large, k), gx * large, gy * large); lean += (t.xy - .5) * 6. * w; high += (t.z - .45) * w; lit *= mix(1., t.w, w);
  }
  lean = lean * TURN * uLies; // and back to the picture
  if (uGrass > 0.) lit = mix(1., lit, .4);
  g = uLies * g;
  vec3 tx = normalize(vec3(1., 0., 0.) - up * up.x), tz = normalize(vec3(0., 0., 1.) - up * up.z), N = normalize(up - tx * lean.x - tz * lean.y); if (dot(N, V) < .02) N = normalize(N + V * (.02 - dot(N, V)));
  // The shadow of whoever jumps. It slides away from the feet as they rise.
  if (uCast.w > 0. && length(cross(vAt - uCast.xyz, uSun)) < uCast.w) lit *= 1. - shadowed(vAt, uSun, pixel);
  float sun = max(dot(N, uSun), 0.), seen = max(dot(N, V), .02), dust = uDusty * .68, bright = dust * 2. * sun / (sun + seen + .01) + (1. - dust) * sun * 1.25;
  // No ground is of one color all over.
  vec3 q = vec3(g, 1.) * pow(STEP, base) * CELLS; float n = mod(base, 16.) * 7. + uSeed, spots = mix(noise(q * .11 + n), noise(q * .11 * STEP + n + 7.), f) * .5 + mix(noise(q * .015 + n + 3.), noise(q * .015 * STEP + n + 10.), f) * .5;
  vec3 c = mix(uColor, uOther, smoothstep(.25, .75, spots)) * clamp(1. + high * .6, .6, 1.4);
  if (uGrass > 0.) {
    // Blades stand up, so from the side we see them one behind the other. Go through them from the near side until we meet one: the lower down, the darker.
    vec2 way = uLies * normalize(vEye.xz), p; float reach = GRASS * length(vEye.xz) / max(-vEye.y, .1), near = uGrass * smoothstep(.4, 2.5, GRASS / pixel), size = pow(STEP, base) * CELLS * 1.7, deep = .62, tint = .5;
    if (near > 0.) for (int i = 0; i < 10; i++) { float t = 1. - (float(i) + .5) / 10.; p = g - way * reach * t; if (smoothstep(.2, .8, mix(noise(vec3(p * size, 2.)), noise(vec3(p * size * STEP, 8.)), f)) > t) { deep = t; tint = noise(vec3(p * size * .6, 5.)); break; } }
    c *= mix(vec3(.92), (.3 + 1.05 * deep) * mix(vec3(.72, .95, .8), vec3(1.5, 1.2, .85), tint), near);
    // And a few daisies.
    p = (g - way * reach * .9) * 13.; vec2 at = fract(p) - .5; float petal = 1. - smoothstep(.17, .28, length(at)); if (petal > 0. && textureLod(uNoise, (floor(p) + .5) / 256., 0.).r > .985) c = mix(c, length(at) < .075 ? vec3(.75, .5, .04) : vec3(.8, .8, .78), petal * uGrass * smoothstep(1.2, 3., GRASS / pixel));
  }
  c *= uSunlight * bright * lit + uFill * clamp(1. + high, .4, 1.3) * (.55 + .45 * dot(N, up));
  if (uFar > 0.) c = mix(uHaze, c, exp(-length(vEye) / uFar));
  color = vec4(film(c * uDawn), 1.) * uFade * (uMelt > 0. ? exp(-dot(g, g) / (uMelt * uMelt)) : 1.); // and somewhere out there, what is behind it begins to show through
}`;

/**
 * Fields as far as one can see, for whoever looks down from so high that grass is only a color, and from so low that a map of the whole Earth is a blur: each a little lighter or darker than the land
 * around, with hedges and lanes between them, here and there a wood, a village and a river. They leave the land its own color, and only say how much of its light each spot gives back.
 */
const FIELDS_F = `${NOISE_MAP}${COVER}
in vec3 vAt, vEye, vUp; out vec4 color; uniform mat2 uLies; uniform vec3 uSun, uAim; uniform float uRound, uFine, uFade, uFar, uUnder; // the last one is how high the clouds are whose shade falls on the fields, or 0
float dice(vec2 p) { vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float woods(vec2 g) { return noise(vec3(g / 420., 3.)) * .62 + noise(vec3(g / 130., 9.)) * .26 + noise(vec3(g / 38., 14.)) * .12; }
/** So many meters one dot of the picture covers there. What is smaller than that must not flicker, so it goes over into what it looks like on average. */
vec3 fields(vec2 g, float pixel, vec2 sunny) {
  // A grid whose lines bend a little. Each of its squares is cut into strips, this way or that. We stand in the middle of one.
  const float WIDE = 340.; vec2 q = g / WIDE + .5 + (vec2(noise(vec3(g / 900., 1.)), noise(vec3(g / 900., 6.))) - vec2(noise(vec3(0., 0., 1.)), noise(vec3(0., 0., 6.)))) * .9, i = floor(q), f = q - i; bool ours = i == vec2(0.);
  float n = floor(2. + 3.2 * dice(i + 3.1)); if (dice(i + 7.3) > .5) f = f.yx; if (ours) n = 1.; float strip = floor(f.x * n), x = fract(f.x * n), edge = min(min(x, 1. - x) / n, min(f.y, 1. - f.y)) * WIDE;
  float kind = dice(i * 1.7 + strip * 5.3 + 11.), shade = .82 + .36 * dice(i * 2.3 + strip * 3.1 + 29.);
  vec3 c = ours ? vec3(.085, .125, .03) : kind < .34 ? vec3(.052, .098, .022) : kind < .56 ? vec3(.085, .13, .03) : kind < .70 ? vec3(.21, .165, .075) : kind < .84 ? vec3(.115, .078, .045) : kind < .93 ? vec3(.030, .062, .018) : vec3(.27, .22, .03); c *= shade;
  // Rows run along each field, and nothing grows quite evenly.
  if (!ours) c *= 1. + .13 * sin((f.x * WIDE + strip * 1.7) * 1.9) * smoothstep(1.4, .4, pixel); c *= .82 + .36 * noise(vec3(g / 23., 2.));
  // Hedges and lanes.
  float hedge = 3.2 + 2.6 * noise(vec3(g / 9., 5.)); c = mix(c, vec3(.020, .041, .012), smoothstep(hedge + pixel, max(0., hedge - pixel), edge) * step(.22, dice(i * 3.1 + strip)) * min(1., 7. / pixel));
  float lane = smoothstep(2.4 + pixel, max(0., 2.4 - pixel), abs(min(f.y, 1. - f.y) * WIDE - 1.)) * step(.55, dice(i + 41.9)) * min(1., 4. / pixel); c = mix(c, vec3(.24, .215, .18), lane * .8);
  // Trees stand up: on the side away from the Sun their shade falls on the ground.
  float far = smoothstep(190., 330., length(g)), trees = smoothstep(.60, .60 + max(.012, pixel / 900.), woods(g)) * far, shade_ = smoothstep(.60, .63, woods(g + sunny * 14.)) * far * (1. - trees);
  c *= 1. - .55 * shade_; c = mix(c, vec3(.016, .034, .011) * (.55 + mix(1.1 * noise(vec3(g / 7., 8.)), .55, smoothstep(3., 9., pixel))), trees);
  // A village here and there: a house for each square of a small grid, with one side of its roof in the light.
  float town = smoothstep(.655, .70, noise(vec3(g / 780., 21.)) * .8 + noise(vec3(g / 210., 23.)) * .2) * far * (1. - trees);
  if (town > .01) {
    vec2 k = floor(g / 27.), m = (g / 27. - k - .5) * 27. + (vec2(dice(k + 5.), dice(k + 9.)) - .5) * 7.; float w = dice(k + 17.) * 3.14, cw = cos(w), sw = sin(w); m = vec2(m.x * cw + m.y * sw, m.y * cw - m.x * sw);
    float house = smoothstep(pixel * .7, -pixel * .7, max(abs(m.x) - 4.6, abs(m.y) - 6.8)) * step(dice(k + 2.), town * .85) * min(1., 9. / pixel), side = sign(m.x) * dot(vec2(cw, sw), sunny); vec3 roof = dice(k + 31.) < .55 ? vec3(.26, .10, .06) : dice(k + 37.) < .5 ? vec3(.13, .13, .14) : vec3(.36, .33, .29);
    c = mix(mix(c, vec3(.15, .15, .145), town * .35), roof * (1. + .45 * side), house);
  }
  // The river takes its color from the sky.
  float bend = g.y + 640. + 230. * sin(g.x / 610.) + 90. * sin(g.x / 233. + 1.3), wide = 17. + 6. * sin(g.x / 170.); return mix(c, vec3(.075, .115, .16), smoothstep(wide + pixel, wide - pixel, abs(bend)) * min(1., 40. / pixel));
}
void main() {
  float off = length(vAt.xz), a = atan(off, uRound + vAt.y); vec2 g = uLies * (off < uRound * .02 ? vAt.xz : vAt.xz * (a * uRound / off)); float seen = max(dot(normalize(-vEye), normalize(vUp)), .08);
  vec3 c = fields(g, dot(vEye, uAim) * uFine / seen, uLies * normalize(uSun.xz + 1e-5)) / vec3(.088, .092, .034); c = mix(c, vec3(dot(c, vec3(.3, .6, .1))), .35);
  float far = length(vEye); c = mix(vec3(1.), c, uFade * exp(-far / uFar));
  if (uUnder > 0.) c *= 1. - .62 * uFade * exp(-far / (uFar * 6.)) * smoothstep(0., .22, cloudOver(g + uLies * uSun.xz / max(uSun.y, .1) * uUnder, 1.));
  color = vec4(.5 * pow(c, vec3(1. / 2.2)), 1.);
}`;

/** The air over a ground, from the horizon to overhead. */
const AIR_F = `${FILM}${NOISE_MAP}
in vec2 vAt; out vec4 color; uniform vec3 uHaze, uHigh; uniform vec2 uLens, uShift; uniform float uFade, uClouds, uDrift, uDawn;
void main() {
  vec2 at = (vAt * 2. - 1. - uShift) / uLens; float h = max(at.y, 0.) / length(vec3(at, 1.)); vec3 c = mix(uHigh, uHaze, exp(-h * 4.2));
  // Clouds lie flat, so they get smaller toward the horizon. Where they are thick, less light comes through.
  if (uClouds > 0. && at.y > 0.) { vec2 p = vec2(at.x, 1.) / (at.y + .17) * 1.25 + vec2(uDrift, 0.); float n = 0., big = 1., w = .5; for (int i = 0; i < 7; i++) { n += w * noise(vec3(p * big, float(i) * 3. + 1.)); big *= 2.07; w *= .52; } c = mix(c, mix(vec3(1.25), vec3(.8, .85, .95), smoothstep(.58, .82, n)), smoothstep(.49, .66, n) * uClouds * smoothstep(.015, .13, at.y)); }
  color = vec4(film(c * uDawn), 1.) * uFade;
}`;

/**
 * Where the lines of the grid go, for a world of radius `r` and a camera that is `up` meters above the feet and `back` meters away from them. It looks
 * ahead and `pitch` down, and `low` is the slope at which it sees the lower edge of the picture. Up to the horizon the lines are spread over the picture
 * as evenly as can be. What lies beyond it only shows where hills stand up. Gives back the way to the ground right below the camera, straight ahead
 * along it, and straight up from it, and fills `rows`, how far ahead each line is, from the farthest to the nearest, and `edges`, how far it goes to
 * both sides for a picture that is `wide`.
 */
export function layOut({ r, up, back, low, wide, pitch = 0 }, rows, edges) {
  const far = Math.hypot(r + up, back),
    above = (2 * r * up + up * up + back * back) / (far + r), // how high the camera is over the ground right below it
    top = [0, (r + up) / far, back / far],
    ahead = [0, back / far, -(r + up) / far],
    below = top.map(x => -x * above),
    [cos, sin] = [Math.cos(pitch), Math.sin(pitch)],
    drop = d => (d * d) / (r + Math.sqrt(Math.max(r * r - d * d, 0))),
    /** The middle of a line: how far above the middle of the picture it is, and how far ahead. */
    seen = d => {
      const [y, z] = [1, 2].map(k => below[k] + ahead[k] * d - top[k] * drop(d));
      return [y * cos - z * sin, -z * cos - y * sin];
    },
    depth = d => seen(d)[1],
    /** Its slope in the picture. The horizon is where that is highest. */
    slope = d => {
      const [y, z] = seen(d);
      return z > 1e-6 * above ? y / z : -Infinity;
    },
    edge = r * Math.sqrt(Math.max(0, 1 - (r / far) ** 2)),
    BEYOND = 24;
  // The nearest line is at the lower edge of the picture, or on the near side of a ball that floats in it.
  let [near, end] = [-edge, edge];
  for (let i = 0; i < 50; i++) {
    const mid = (near + end) / 2;
    if (slope(mid) < low) near = mid;
    else end = mid;
  }
  // Even steps on the picture, but never more than a few percent of the way. Both count, so both are added up.
  const from = Math.max(slope(near), low),
    high = slope(edge),
    N = 600,
    list = [[0, near]];
  let sum = 0,
    last = near;
  for (let i = 1; i <= N; i++) {
    const d = near + ((edge - near) * (Math.exp((i / N) * 9) - 1)) / (Math.exp(9) - 1);
    sum += Math.max(0, slope(d) - Math.max(slope(last), from)) / Math.max(1e-9, high - from) + 0.09 * Math.log(Math.max(depth(d), 1e-9) / Math.max(depth(last), 1e-9));
    list.push([sum, d]);
    last = d;
  }
  const out = [];
  for (let i = 0, j = 0; i < ROWS - BEYOND; i++) {
    const at = (sum * i) / (ROWS - BEYOND - 1);
    while (j < N - 1 && list[j + 1][0] < at) j++;
    const [[a, da], [b, db]] = [list[j], list[j + 1]];
    out.push(da + (db - da) * Math.min(1, Math.max(0, (at - a) / Math.max(1e-12, b - a))));
  }
  const beyond = Math.min(edge * 5, r * 0.95);
  for (let i = 1; i <= BEYOND; i++) out.push(edge < beyond ? edge * (beyond / edge) ** (i / BEYOND) : edge + ((r - edge) * i * 0.99) / BEYOND);
  out.reverse().forEach((d, i) => {
    rows[i] = d;
    edges[i] = Math.min(Math.max(depth(d), 0) * wide * 1.1, Math.sqrt(Math.max(0, Math.max(edge, d) ** 2 - d * d)) * 0.9999 + 1e-6 * r);
  });
  return { uBelow: below, uAhead: ahead, uTop: top };
}

/** A ground that leans may be farther below the camera than a ball would be. So high it would have to be over the feet to be as high over a ball, or the ground would end too early in the picture. */
function overBall([across, up, back], lies, { slope, bends: [c, d, e] }, r) {
  const [x, y] = lies.map(way => way[0] * across + way[1] * back),
    land = slope[0] * x + slope[1] * y - (c * x * x + 2 * d * x * y + e * y * y) / 2;
  return Math.max(up, Math.max(0.1, up - land) - (across * across + back * back) / (2 * r));
}

export function floors(gl) {
  let ground, air, land, grid, rich;
  const rows = new Float32Array(ROWS),
    edges = new Float32Array(ROWS),
    tiles = new Map(); // { shape, tile, lamp }
  function ready(big = true) {
    if (ground) return;
    ground = program(gl, GROUND_V, GROUND_F);
    air = program(gl, FULL_V, AIR_F);
    rich = big;
    // From the far lines to the near ones, so that a hill hides what is behind it.
    const list = [];
    for (let r = 0; r < ROWS - 1; r++)
      for (let c = 0; c < COLS - 1; c++) {
        const a = r * COLS + c;
        list.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS);
      }
    grid = { vao: gl.createVertexArray(), count: list.length };
    gl.bindVertexArray(grid.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW);
    gl.bindVertexArray(gl.empty);
  }
  /** The light on a ground can only have moved by so much, in radians, before its shadows are drawn again. */
  const MOVED = 0.009;
  let throws = null; // the painter of the shadows, kept where they move
  /**
   * The relief of a ground with so many stones and pits, and the shadows on it. Made once for each, unless there is a `lamp` that moves: that is the way to it, as [x, up, z] in the axes of the ground.
   */
  function tileOf(rough, lamp = null) {
    const key = `${rough.join()}${lamp ? ' moving' : ''}`,
      kept = tiles.get(key),
      sun = lamp ?? SUNLIGHT;
    if (kept && (!lamp || dot(kept.lamp, lamp) > Math.cos(MOVED))) return kept.tile;
    const make = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, Math.log2(TILE) + 1, gl.RGBA8, TILE, TILE);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (gl.slant) gl.texParameterf(gl.TEXTURE_2D, gl.slant.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(rich ? 4 : 2, gl.mostSlant));
        return t;
      },
      shape = kept?.shape ?? make(),
      tile = kept?.tile ?? make(),
      buffer = gl.createFramebuffer(),
      box = gl.getParameter(gl.VIEWPORT),
      cut = gl.isEnabled(gl.SCISSOR_TEST),
      paint = (to, p, more) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
        p.use(more);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindTexture(gl.TEXTURE_2D, to);
        gl.generateMipmap(gl.TEXTURE_2D);
      };
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(gl.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, TILE, TILE);
    if (!kept) {
      const p = program(gl, FULL_V, SHAPE_F);
      paint(shape, p, { uRough: rough });
      gl.deleteProgram(p.p);
    }
    const p = throws ?? program(gl, FULL_V, SHADE_F);
    paint(tile, p, { uShape: shape, uSun: [COS * sun[0] - SIN * sun[2], Math.max(sun[1], 0.05), SIN * sun[0] + COS * sun[2]] });
    if (lamp) throws = p;
    else {
      if (p !== throws) gl.deleteProgram(p.p);
      gl.deleteTexture(shape);
    }
    gl.deleteFramebuffer(buffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    if (cut) gl.enable(gl.SCISSOR_TEST);
    gl.viewport(...box);
    tiles.set(key, { shape: lamp ? shape : null, tile, lamp: sun });
    return tile;
  }
  return {
    ready,
    tileOf,
    /** The sky of a world with air: `haze` is its color at the horizon, and `high` overhead. */
    sky(f, { haze, high, clouds = 0 }, { dawn = 1, fade = 1 } = {}) {
      ready();
      gl.bindVertexArray(gl.empty);
      air.use({ ...f.view, uHaze: haze, uHigh: high, uClouds: clouds, uDrift: f.view.uTime * 0.0006, uNoise: gl.noise, uDawn: dawn, uFade: fade });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /**
     * The ground. The feet are at the origin, y is up and z points at us. `eye` is where the camera is, and it looks straight ahead, or so much down.
     * `low` and `wide` are the slopes at which it sees the lower edge of the picture and its sides, and `fine` is how wide a pixel is one meter away. `r`
     * is how large the world is, `look` how it looks, and `body` whose shadow falls on it: { bones, at, wide }. `dawn` is how much light there is, and `sun` where that comes from. `lies` turns
     * across and toward us into two ways that stay the same on the ground. If the light moves, `look.lamp` is the way to it, see tileOf(). `look.open` is about a flat place around the feet, see share(),
     * and `look.land` about a ground that isn't a ball: { slope, bends }. Then `r` only says how far away the horizon can be.
     */
    draw(f, { eye, pitch = 0, low, wide, fine, r, look, body, sun = SUNLIGHT, lies = STRAIGHT, dawn = 1, fade = 1 }) {
      ready();
      const tile = tileOf(look.rough, look.lamp);
      gl.bindVertexArray(grid.vao);
      ground.use({
        ...f.view,
        ...layOut({ r, up: look.land ? overBall(eye, lies, look.land, r) : eye[1], back: eye[2], low: low * 1.12, wide, pitch }, rows, edges),
        uAim: [0, -Math.sin(pitch), -Math.cos(pitch)],
        uFoot: [-eye[0], -eye[1], -eye[2]],
        uRow: rows,
        uEdge: edges,
        uRound: r,
        uSeed: look.seed ?? 0,
        uTile: tile,
        uNoise: gl.noise,
        uLargest: look.largest,
        uOpen: look.open ?? 0,
        uSlope: look.land?.slope ?? [0, 0],
        uBends: look.land?.bends ?? [0, 0, 0],
        uFine: fine,
        uSun: sun,
        uLies: lies,
        uSunlight: look.light,
        uFill: look.fill,
        uColor: look.color,
        uOther: look.other,
        uDusty: look.dusty,
        uHaze: look.haze ?? [0, 0, 0],
        uFar: look.far ?? 0,
        uMelt: look.melt ?? 0,
        uGrass: look.grass ?? 0,
        uDawn: dawn,
        uFade: fade,
        uLevels: rich ? 6 : 5,
        uCast: body ? [...body.at, body.wide] : [0, 0, 0, 0],
        ...(body ? { [BODY]: body.bones } : {}),
      });
      gl.drawElements(gl.TRIANGLES, grid.count, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(gl.empty);
    },
    /**
     * Fields on land that has been drawn already, seen in the same way. `far` is how many meters away one sees them well, and `fade` how much there is of them. `shade` is about the clouds over them:
     * how high they are, in meters, and what their painter knows of where they are, see over() in clouds.js.
     */
    fields(f, { eye, pitch = 0, low, wide, fine, r, sun, lies = STRAIGHT, far, shade = null, fade = 1 }) {
      ready();
      land ??= program(gl, GROUND_V, FIELDS_F);
      gl.bindVertexArray(grid.vao);
      land.use({
        ...f.view,
        ...layOut({ r, up: eye[1], back: eye[2], low: low * 1.12, wide, pitch }, rows, edges),
        uAim: [0, -Math.sin(pitch), -Math.cos(pitch)],
        uFoot: [-eye[0], -eye[1], -eye[2]],
        uRow: rows,
        uEdge: edges,
        uRound: r,
        uSeed: 0,
        uTile: tileOf([0, 0]), // the land is flat
        uNoise: gl.noise,
        uLargest: 0,
        uOpen: 0,
        uSlope: [0, 0],
        uBends: [0, 0, 0],
        uLies: lies,
        uFine: fine,
        uSun: sun,
        uFar: far,
        uFade: fade,
        uUnder: shade?.high ?? 0,
        uCover: gl.noise,
        ...shade?.map,
      });
      gl.blendFuncSeparate(gl.DST_COLOR, gl.SRC_COLOR, gl.ZERO, gl.ONE); // a half leaves the picture as it was
      gl.drawElements(gl.TRIANGLES, grid.count, gl.UNSIGNED_SHORT, 0);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(gl.empty);
    },
  };
}
