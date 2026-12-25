// Auroras, for someone who stands below them. Each line of sight is followed upward through the layer where they shine, some 40 steps of it. Curtains of light are thin sheets
// along the magnetic field, so what is looked for is where the line of sight goes through one. There it is the brighter the more it runs along the sheet, and that is what gives
// curtains their bright folds and, right along the field, the crown of rays. Nothing of this is painted by hand but the way the curtains wind.
import { program, texture } from './core.js';
import { BALL, BALL_V, ballSetUp } from './ball.js';
import { NOISE_MAP } from './shared.js';

/** How high each kind of light shines, the same from below and from space: green, red, violet, and the pink hem that only the strongest curtains have. */
const GLOWS = `
vec4 glows(float h, float tall) {
  float x = 108. + (h - 108.) / tall;
  float green = smoothstep(95., 109., h) * (exp(-max(0., x - 109.) / 17.) * .80 + .20 * exp(-max(0., x - 109.) / 62.));
  float red = smoothstep(165., 275., h) * exp(-max(0., x - 250.) / 105.);
  float violet = smoothstep(94., 104., h) * (exp(-max(0., x - 104.) / 14.) * .55 + .34 * exp(-max(0., x - 104.) / 125.));
  float hem = smoothstep(88., 94., h) * smoothstep(104., 97., h);
  return vec4(green, vec2(red, violet) * smoothstep(640., 400., h), hem);
}
/** How much light there is so many shells in from where it begins. */
float within(float s) { return smoothstep(-.5, 1.2, s) * smoothstep(uBand.y, uBand.y * .55, s) * mix(1., .55, smoothstep(5., 12., s)); }`;

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const F = `in vec2 vAt; out vec4 color; ${NOISE_MAP}
uniform mat3 uView; uniform vec2 uLens, uShift; uniform vec4 uZenith;
uniform vec3 uPole, uOver, uAlong; // the way that the poles of the field lie, from the middle of the Earth over that side, to the equator under us, and along the curtains
uniform vec4 uBand; // the first shell with light, how many there are, how far apart the curtains are, and by how much shells there are off from those of a bar magnet
uniform vec3 uHues; // how much green, red and violet
uniform vec4 uSee; // how bright, how much more a camera gathers than an eye, how fine the rays are drawn, and how large a pixel is, in radians
uniform float uTime, uSteps, uArc; // the last one is how far the light goes on to both sides
const float R = 6371., LOW = 88., HIGH = 640., KM = 111.2;

/**
 * Where a curtain is: this is a whole number on each. \`a\` runs along them and \`s\` across, both with 111 km to 1. They wind in large bends, and in smaller
 * ones on top of those, as far as the steps are close enough together to find them (\`small\`).
 */
float sheets(float a, float s, float small) {
  float t = uTime, b = a + .55 * sin(s * .9 + a * .23 + t * .021) + .20 * sin(s * 2.3 - a * .71 - t * .05);
  float bend = 1.15 * sin(a * .155 + 1.7 * sin(a * .061 - t * .007) + t * .013) + .62 * sin(b * .57 - t * .031 + 1.3 * sin(b * .19 + s * .31)) + .30 * sin(b * 1.53 + s * .9 + t * .083) + small * (.115 * sin(b * 3.9 - s * 1.7 - t * .19) + .035 * small * sin(b * 9.7 + s * 3.1 + t * .43));
  return (s + bend * (uArc < 99. ? .45 : 1.)) / uBand.z;
}
/** How much of a sheet lies below a value, for sheets this thick: it goes up by one at each. */
float below(float g, float thick) { float f = fract(g + .5) - .5; return floor(g + .5) + smoothstep(-thick, thick, f); }
${GLOWS}
/** A single arc is one of the curtains by itself, and doesn't go far to either side. */
float ends(float a) { return smoothstep(uArc, uArc * .5, abs(a)); }
float far(float up, float h) { float b = R * up; return sqrt(b * b + h * (2. * R + h)) - b; }
/**
 * Look up along a line of sight. Between the middles of two steps the way across the curtains is taken as a parabola that goes on smoothly in the next one, so nothing shows of
 * where one step ends. For a parabola it can be said outright where it enters a sheet and where it leaves it, also if it only grazes one: that is where folds are brightest.
 */
void main() {
  vec3 d = normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)); float up = dot(d, uZenith.xyz);
  color = vec4(0.); if (up < -.07) return;
  vec3 light = vec3(0.), G = light, A = light, T = light, S = light; // of the last three steps: across the curtains, along them, how far away, and on which shell
  for (float i = 0.; i <= uSteps; i++) {
    float h = LOW + (HIGH - LOW) * pow(i / uSteps, 1.75), t = far(max(up, 0.), h);
    vec3 p = uZenith.xyz * R + d * t; float r = R + h, n = dot(p, uPole) / r, s = degrees(acos(sqrt(clamp((1. - n * n) * R / r, 0., 1.)))) + uBand.w - uBand.x, a = degrees(atan(dot(p, uAlong), dot(p, uOver))) * .72;
    G = vec3(G.yz, sheets(a, s, clamp(1.6 - (t - T.z) / 22., 0., 1.))); A = vec3(A.yz, a); T = vec3(T.yz, t); S = vec3(S.yz, s);
    if (i < 2. || max(S.x, S.z) < -.5 || min(S.x, S.z) > uBand.y) continue;
    vec2 thick = max(vec2(.010), .5 * vec2(T.x + T.y, T.y + T.z) * uSee.w * .9 / (KM * uBand.z)); // how thick a sheet is drawn at both ends, at least as thick as a pixel
    float g0 = .5 * (G.x + G.y), g1 = .5 * (G.y + G.z), m = G.y - G.x, c = .5 * (G.z - G.y - m), turn = m * (m + 2. * c) < 0. ? -.5 * m / c : 1., gt = g0 + turn * (m + turn * c), l0 = T.y - T.x, l1 = T.z - T.y;
    for (int part = 0; part < 2; part++) {
      if (part == 1 && turn == 1.) break; // it doesn't turn back in this one
      float from = part == 0 ? g0 : gt, to = part == 0 ? gt : g1, u0 = part == 0 ? 0. : turn, u1 = part == 0 ? turn : 1.;
      vec2 w = mix(thick.xx, thick.yy, vec2(u0, u1)); float many = abs(below(to, w.y) - below(from, w.x)); if (many < 1e-5) continue;
      float level = floor(.5 * (from + to) + .5), wide = max(w.x, w.y), low = min(from, to), high = max(from, to), ga = from, gb = to, ua = u0, ub = u1;
      if (high - low < 1.) { // where it enters the sheet, and where it leaves it
        ga = clamp(level - wide, low, high); gb = clamp(level + wide, low, high);
        vec2 q = sqrt(max(vec2(0.), m * m + 4. * c * (vec2(ga, gb) - g0))) * (m < 0. ? -1. : 1.);
        vec2 u = part == 0 ? 2. * (vec2(ga, gb) - g0) / (m + q + (m < 0. ? -1e-7 : 1e-7)) : (-m - q) / (2. * c);
        ua = clamp(u.x, u0, u1); ub = clamp(u.y, u0, u1);
      }
      float u = .5 * (ua + ub), x = clamp((.5 * (ga + gb) - level) / wide * .5 + .5, 0., 1.), dense = abs(gb - ga) > 2e-3 ? many / abs(gb - ga) : 3. * x * (1. - x) / wide;
      float hh = LOW + (HIGH - LOW) * pow((i - 1.5 + u) / uSteps, 1.75), aa = A.y + (u - .5) * (u < .5 ? A.y - A.x : A.z - A.y), ss = S.y + (u - .5) * (u < .5 ? S.y - S.x : S.z - S.y), id = mod(level * 7.31, 64.);
      float some = uArc < 99. ? 1. - step(.5, abs(level - 1.)) : (pow(noise(vec3(aa * .26 + id, uTime * .035, id)), 2.4) * 3.4 + .06) * within(ss), big = noise(vec3(aa * 3.3 + id * 1.7, uTime * .11, id + 9.)), fine = noise(vec3(aa * 15. + id - uTime * .21, uTime * .37, id + 23.));
      float rays = mix(1., (.25 + 1.7 * big * big) * (.35 + 1.3 * fine), uSee.z * smoothstep(.05, .008, wide)), tall = .55 + 1.1 * big + .35 * fine;
      vec4 g4 = glows(hh, tall); float lit = dense * abs(ub - ua) * mix(l0, l1, u) / (KM * uBand.z) * some * rays * ends(aa);
      light += min(lit, 9.) * (g4.x * uHues.x * vec3(.16, 1., .30) + g4.y * uHues.y * .62 * vec3(1., .040, .060) + g4.z * uHues.z * .55 * vec3(.38, .16, 1.) + g4.w * .4 * vec3(1., .25, .50));
    }
    // The glow between and above them, that has no shape of its own
    float ha = LOW + (HIGH - LOW) * pow((i - 1.) / uSteps, 1.75), drift = noise(vec3(A.y * .22 + 5., S.y * .30 - uTime * .010, uTime * .024)), stripe = noise(vec3(A.y * 1.1, uTime * .03, 77.)), veil = within(S.y) * ends(A.y) * .5 * (T.z - T.x) / 260.;
    light += veil * (uHues.y * .55 * smoothstep(170., 300., ha) * exp(-max(0., ha - 300.) / 95.) * drift * drift * 1.9 * (.55 + .9 * stripe) * vec3(.95, .05, .09) + uHues.x * smoothstep(96., 112., ha) * exp(-max(0., ha - 112.) / 22.) * .22 * drift * vec3(.16, .85, .30));
  }
  // The air in front of it takes away more of the blue than of the red
  float air = 1. / max(.03, sin(radians(degrees(asin(clamp(up, 0., 1.))) + 1.5))); light *= exp(-vec3(.070, .115, .26) * (air - 1.)) * smoothstep(-.07, .0, up);
  light *= uSee.x; float y = dot(light, vec3(.30, .62, .08));
  // In weak light an eye sees hardly any color, and in this much of it never all. A camera gathers more, until all of it shows
  vec3 eyes = mix(vec3(y * .9 + light.g * .1), light, .68 * smoothstep(.0, .45, y)) * .62, seen = mix(eyes, light * 1.25, uSee.y);
  color = vec4(seen, 1.);
}`;

/** The way it is put on the picture: larger, and with a little grain so that no steps show. */
const PUT = `in vec2 vAt; out vec4 color; uniform sampler2D uLight; uniform float uFade;
void main() {
  vec3 c = texture(uLight, vAt * .5 + .5).rgb; c *= pow(max(c.r, max(c.g, c.b)) + 1e-5, .28); float top = max(c.r, max(c.g, c.b)), grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  vec3 each = 1.4 * c / (1. + 1.4 * c), together = c * 1.4 / (1. + 1.4 * top);
  color = vec4((pow(mix(each, together, .6), vec3(.72)) + grain / 255. * step(1e-4, top)) * uFade, 0.);
}`;

/** From space: one of the shells of air that shine, `uHigh` km up. On which line of the field each spot lies comes from a map, see tools/make-shells.mjs. */
const AROUND = `${BALL}${NOISE_MAP}
uniform sampler2D uLines; uniform vec4 uBand; uniform vec3 uHues; uniform float uSize, uHigh, uThick, uTime;
${GLOWS}
float cell(ivec2 a) { return texelFetch(uLines, clamp(a, ivec2(0), ivec2(36)), 0).r; }
void main() {
  meet(uSize); if (edge <= 0.) discard; vec3 b = transpose(uTurn) * ball; float sun = dot(ball, uSun), night = smoothstep(.16, -.14, sun) * mix(.45, 1., smoothstep(.0, -.7, sun)); if (night <= 0.) discard;
  vec2 p = vec2(degrees(atan(b.y, b.x)) + 180., degrees(asin(clamp(b.z, -1., 1.))) + 90.) / vec2(10., 5.), i = floor(p), q = p - i; ivec2 a = ivec2(i);
  float lat = mix(mix(cell(a), cell(a + ivec2(1, 0)), q.x), mix(cell(a + ivec2(0, 1)), cell(a + ivec2(1, 1)), q.x), q.y);
  float s = degrees(acos(cos(radians(lat)) * sqrt(6371. / (6371. + uHigh)))) - uBand.x, lit = within(s); if (lit <= 0.) discard;
  // Seen from up here, the curtains are thin arcs that run along the shells, fold, and break off. A faint glow fills what is between them
  float bend = noise(vec3(b.xy * 2.7, b.z * 2.7 + uTime * .012)) * 6. + noise(b * 9. + uTime * .025) * 3.4 + noise(b * 24. - uTime * .04) * 1.3 + noise(b * 60. - uTime * .06) * .4;
  float side = b.z > 0. ? 3. : 60., arcs = pow(noise(vec3((s + bend) * .80, uTime * .02, side)), 5.) * 9. + pow(noise(vec3((s + bend) * 2.1, uTime * .05, side + 17.)), 5.) * 4.;
  float some = noise(b * 6. + vec3(9., uTime * .03, 0.)), along = .05 + 3. * some * some * some, rays = .6 + .8 * noise(b * 90. - uTime * .1); vec4 g = glows(uHigh, 1.4);
  // The electrons that come down farthest from the pole are the slowest. They stay high up, where the air shines red
  vec3 c = g.x * uHues.x * mix(.35, 1., smoothstep(.03, .25, s / uBand.y)) * vec3(.13, 1., .30) + g.y * uHues.y * .62 * vec3(1., .035, .070) + g.z * uHues.z * .55 * vec3(.38, .16, 1.);
  c *= lit * (.07 + arcs * along * rays) * uThick * 1.5 / max(.30, dot(ball, toEye)) * night * edge * uFade;
  float most = max(c.r, max(c.g, c.b)); color = vec4(c * (1. - exp(-most)) / max(most, 1e-4), 0.);
}`;
/** How high those shells are, in km, and how much of the air each of them stands for, next to 100 km. */
const SHELLS = Array.from({ length: 12 }, (_, i) => 104 * 1.145 ** i).map(high => [high, high * 0.00135]);

export function northern(gl) {
  const all = program(gl, V, F),
    put = program(gl, V, PUT);
  let sheet = null,
    around = null;
  /** A picture to draw on first, in fewer pixels: all of it is soft. */
  function sized(w, h) {
    if (sheet?.w === w && sheet.h === h) return sheet;
    if (sheet) {
      gl.deleteTexture(sheet.map);
      gl.deleteFramebuffer(sheet.frame);
    }
    const far = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'),
      map = gl.createTexture(),
      frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, far ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, far ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return (sheet = { w, h, map, frame });
  }
  return {
    draw(f, { fade, less, ...u }) {
      const { w, h, map, frame } = sized(Math.ceil(f.px.w / less), Math.ceil(f.px.h / less));
      gl.bindVertexArray(gl.empty);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      all.use({ ...f.view, uNoise: gl.noise, uZenith: [...f.zenith, 1], ...u });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, f.px.w, f.px.h);
      put.use({ uLight: map, uFade: fade });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** The map that says on which line each place lies. */
    lines(rows) {
      const map = texture(gl, { data: new Float32Array(rows.flat()), width: rows[0].length, height: rows.length }, { mip: false, format: [gl.R32F, gl.RED, gl.FLOAT] });
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); // no phone can blend numbers like these by itself
      return map;
    },
    /** All around the Earth, from space. `ball` is where that is: see ball.js. */
    drawAround(f, ball, u) {
      around ??= program(gl, BALL_V, AROUND);
      gl.bindVertexArray(gl.empty);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); // so that many shells one behind the other don't end up white
      for (const [high, thick] of SHELLS) {
        const size = 1 + high / 6371;
        around.use({ ...ballSetUp(f, ball, size * 1.01), uNoise: gl.noise, uSize: size, uHigh: high, uThick: thick, ...u });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    },
  };
}
