// The ground under somebody's feet, seen from the side: a plain, or the round back of a little world, with stones and pits on it. It goes on from a
// grain of sand to the horizon, and looks right from a few steps away as well as from a kilometer.
//
// Nobody has a map that is this fine, so all of the relief is made up. How large the world is, and with that how near its horizon is, is real.
import { program } from './core.js';
import { FILM, LENS, NOISE_MAP } from './shared.js';
import { BODY, BONES } from './figure.js';
import { unit } from '../math.js';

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
uniform sampler2D uTile; uniform float uLargest, uRound, uSeed;
const float CELLS = ${CELLS}., STEP = ${STEP}, GRASS = .085; const mat2 TURN = mat2(${COS}, ${SIN}, ${-SIN}, ${COS});
/** Where on the ground that is, as if it were rolled out flat around the feet. */
vec2 flat_(vec3 at) { float off = length(at.xz); if (off < uRound * .02) return at.xz; float a = atan(off, uRound + at.y); return at.xz * (a * uRound / off); }
/** How much there is of what is so many meters apart, at a spot so far from the feet. Whoever jumps stands on a flat place, and the camera needs a free view. */
float share(float cell, vec2 g) {
  float r = length(g), free = g.y > 0. ? mix(1., .22, smoothstep(0., .3 * r, g.y)) : 1.;
  return smoothstep(.7, 2.4, r * free / cell) * (1. - .86 * smoothstep(uLargest * .5, uLargest * 2.5, cell));
}
vec2 spot(vec2 g, float large, float k) { return TURN * g * large + fract((k + uSeed) * vec2(.371, .713)); }`;

const GROUND_V = `${LENS}${HILLS}
uniform vec4 uRow[${ROWS / 4}], uEdge[${ROWS / 4}]; uniform vec3 uFoot, uBelow, uAhead, uTop;
out vec3 vAt, vEye, vUp;
void main() {
  int row = gl_VertexID / ${COLS}, col = gl_VertexID % ${COLS}, after = min(row + 1, ${ROWS - 1}); float d = uRow[row >> 2][row & 3], wide = uEdge[row >> 2][row & 3], x = wide * (float(col) / ${COLS - 1}. * 2. - 1.);
  float s = min(d * d + x * x, uRound * uRound), drop = s / (uRound + sqrt(uRound * uRound - s));
  vec3 p = uBelow + uAhead * d + vec3(x, 0., 0.) - uTop * drop, up = normalize(uTop * (uRound - drop) + uAhead * d + vec3(x, 0., 0.));
  vAt = p - uFoot; vUp = up; vec2 g = flat_(vAt); float grid = max(abs(d - uRow[after >> 2][after & 3]), 2. * wide / ${COLS - 1}.);
  // Hills and stones that are large enough for this grid. What is finer is only light and shadow.
  float top = -log(CELLS * 2. * grid) / log(STEP), f = fract(top), rise = 0.;
  for (int i = 0; i < 5; i++) { float k = floor(top) - float(i), large = pow(STEP, k), cell = 1. / (CELLS * large); rise += (i == 0 ? f : i == 4 ? 1. - f : 1.) * share(cell, g) * cell * (textureLod(uTile, spot(g, large, k), max(0., log2(grid * large * ${TILE}.) - .5)).z - .45); }
  vEye = p + up * rise; gl_Position = lens(vEye);
}`;

const GROUND_F = `${FILM}${NOISE_MAP}${HILLS}${BONES}
in vec3 vAt, vEye, vUp; out vec4 color;
uniform vec3 uSun, uSunlight, uFill, uColor, uOther, uHaze, uAim; uniform float uDusty, uFar, uFade, uDawn, uGrass, uFine; uniform vec4 uCast; uniform int uLevels;
void main() {
  vec3 V = normalize(-vEye), up = normalize(vUp); vec2 g = flat_(vAt), gx = TURN * dFdx(g), gy = TURN * dFdy(g), lean = vec2(0.);
  // The smallest stones are a few pixels apart, the next ones twice as far, and so on.
  float pixel = dot(vEye, uAim) * uFine, least = -log(CELLS * 3. * pixel) / log(STEP), base = floor(least), f = least - base, high = 0., lit = 1.;
  for (int i = 0; i < uLevels; i++) {
    float k = base - float(i), large = pow(STEP, k), w = (i == 0 ? f : i == uLevels - 1 ? 1. - f : 1.) * share(1. / (CELLS * large), g); if (w <= .01) continue;
    vec4 t = textureGrad(uTile, spot(g, large, k), gx * large, gy * large); lean += (t.xy - .5) * 6. * w; high += (t.z - .45) * w; lit *= mix(1., t.w, w);
  }
  lean = lean * TURN; // and back to the ground
  if (uGrass > 0.) lit = mix(1., lit, .4);
  vec3 tx = normalize(vec3(1., 0., 0.) - up * up.x), tz = normalize(vec3(0., 0., 1.) - up * up.z), N = normalize(up - tx * lean.x - tz * lean.y); if (dot(N, V) < .02) N = normalize(N + V * (.02 - dot(N, V)));
  // The shadow of whoever jumps. It slides away from the feet as they rise.
  if (uCast.w > 0. && length(cross(vAt - uCast.xyz, uSun)) < uCast.w) lit *= 1. - shadowed(vAt, uSun, pixel);
  float sun = max(dot(N, uSun), 0.), seen = max(dot(N, V), .02), dust = uDusty * .68, bright = dust * 2. * sun / (sun + seen + .01) + (1. - dust) * sun * 1.25;
  // No ground is of one color all over.
  vec3 q = vec3(g, 1.) * pow(STEP, base) * CELLS; float n = mod(base, 16.) * 7. + uSeed, spots = mix(noise(q * .11 + n), noise(q * .11 * STEP + n + 7.), f) * .5 + mix(noise(q * .015 + n + 3.), noise(q * .015 * STEP + n + 10.), f) * .5;
  vec3 c = mix(uColor, uOther, smoothstep(.25, .75, spots)) * clamp(1. + high * .6, .6, 1.4);
  if (uGrass > 0.) {
    // Blades stand up, so from the side we see them one behind the other. Go through them from the near side until we meet one: the lower down, the darker.
    vec2 way = normalize(vEye.xz), p; float reach = GRASS * length(vEye.xz) / max(-vEye.y, .1), near = uGrass * smoothstep(.4, 2.5, GRASS / pixel), size = pow(STEP, base) * CELLS * 1.7, deep = .62, tint = .5;
    if (near > 0.) for (int i = 0; i < 10; i++) { float t = 1. - (float(i) + .5) / 10.; p = g - way * reach * t; if (smoothstep(.2, .8, mix(noise(vec3(p * size, 2.)), noise(vec3(p * size * STEP, 8.)), f)) > t) { deep = t; tint = noise(vec3(p * size * .6, 5.)); break; } }
    c *= mix(vec3(.92), (.3 + 1.05 * deep) * mix(vec3(.72, .95, .8), vec3(1.5, 1.2, .85), tint), near);
    // And a few daisies.
    p = (g - way * reach * .9) * 13.; vec2 at = fract(p) - .5; float petal = 1. - smoothstep(.17, .28, length(at)); if (petal > 0. && textureLod(uNoise, (floor(p) + .5) / 256., 0.).r > .985) c = mix(c, length(at) < .075 ? vec3(.75, .5, .04) : vec3(.8, .8, .78), petal * uGrass * smoothstep(1.2, 3., GRASS / pixel));
  }
  c *= uSunlight * bright * lit + uFill * clamp(1. + high, .4, 1.3) * (.55 + .45 * dot(N, up));
  if (uFar > 0.) c = mix(uHaze, c, exp(-length(vEye) / uFar));
  color = vec4(film(c * uDawn), 1.) * uFade;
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

export function floors(gl) {
  let ground, air, grid, rich;
  const rows = new Float32Array(ROWS),
    edges = new Float32Array(ROWS),
    tiles = new Map();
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
  /** The relief of a ground with so many stones and pits. Made once for each. */
  function tileOf(rough) {
    const key = rough.join();
    if (tiles.has(key)) return tiles.get(key);
    const make = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, Math.log2(TILE) + 1, gl.RGBA8, TILE, TILE);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (gl.slant) gl.texParameterf(gl.TEXTURE_2D, gl.slant.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(rich ? 4 : 2, gl.mostSlant));
        return t;
      },
      shape = make(),
      tile = make(),
      buffer = gl.createFramebuffer(),
      box = gl.getParameter(gl.VIEWPORT),
      cut = gl.isEnabled(gl.SCISSOR_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(gl.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, TILE, TILE);
    for (const [to, paint, more] of [
      [shape, SHAPE_F, { uRough: rough }],
      [tile, SHADE_F, { uShape: shape, uSun: [COS * SUNLIGHT[0] - SIN * SUNLIGHT[2], SUNLIGHT[1], SIN * SUNLIGHT[0] + COS * SUNLIGHT[2]] }],
    ]) {
      const p = program(gl, FULL_V, paint);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
      p.use(more);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.deleteProgram(p.p);
      gl.bindTexture(gl.TEXTURE_2D, to);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.deleteTexture(shape);
    gl.deleteFramebuffer(buffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.BLEND);
    if (cut) gl.enable(gl.SCISSOR_TEST);
    gl.viewport(...box);
    tiles.set(key, tile);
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
     * is how large the world is, `look` how it looks, and `body` whose shadow falls on it: { bones, at, wide }. `dawn` is how much light there is.
     */
    draw(f, { eye, pitch = 0, low, wide, fine, r, look, body, dawn = 1, fade = 1 }) {
      ready();
      const tile = tileOf(look.rough);
      gl.bindVertexArray(grid.vao);
      ground.use({
        ...f.view,
        ...layOut({ r, up: eye[1], back: eye[2], low: low * 1.12, wide, pitch }, rows, edges),
        uAim: [0, -Math.sin(pitch), -Math.cos(pitch)],
        uFoot: [-eye[0], -eye[1], -eye[2]],
        uRow: rows,
        uEdge: edges,
        uRound: r,
        uSeed: look.seed ?? 0,
        uTile: tile,
        uNoise: gl.noise,
        uLargest: look.largest,
        uFine: fine,
        uSun: SUNLIGHT,
        uSunlight: look.light,
        uFill: look.fill,
        uColor: look.color,
        uOther: look.other,
        uDusty: look.dusty,
        uHaze: look.haze ?? [0, 0, 0],
        uFar: look.far ?? 0,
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
  };
}
