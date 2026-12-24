// Small worlds up close, in their real shapes: sunlight on them, the shadows they throw on themselves and on each other, and the maps that
// were made from photos of them.
//
// What is finer than the photos is made up: boulders and little craters, smaller and smaller the closer we come. They are faint, and
// never larger than what a photo would have shown.
import { program, texture } from './core.js';
import { FILM, LENS } from './shared.js';
import { sheetOf } from './sheet.js';
import { onCard, offCard } from './model.js';
import { openModel, shapeOf } from '../model.js';
import { add, apply, cross, dot, len, mul, transpose, unit } from '../math.js';

/** Pixels across the picture with all shadows, and the places in it: a large one with small ones beside it, or many that get smaller. */
const SHADE = 2048,
  FEW = [[0, 0, 1536], ...[0, 1, 2, 3].map(i => [1536, i * 512, 512])],
  MANY = [[0, 0, 1024], [1024, 0, 1024], [0, 1024, 1024], ...Array.from({ length: 16 }, (_, i) => [1024 + (i % 4) * 256, 1024 + (i >> 2) * 256, 256])]; // prettier-ignore
/** How many stones or pits there are across the block that we make them from. */
const CELLS = 7;
/** How bright our maps are on average. The same number is in tools/make-small.mjs. */
const LIGHTEST = 0.35;

/** Is the Earth in the way, on a look from one point to another? */
const BURIED = `
bool buried(vec3 from, vec3 to, vec4 globe) {
  if (globe.w <= 0.) return false;
  vec3 way = to - from, o = from - globe.xyz; float far = length(way), high = length(o), b = dot(o, way / far), h = b * b - (high - globe.w) * (high + globe.w); if (h <= 0.) return false;
  float t = -b - sqrt(h); return t > 0. && t < far;
}`;
const PLACE = `
layout(location=0) in vec3 aAt; layout(location=1) in vec2 aMore; layout(location=2) in vec2 aFold;
vec3 unfold(vec2 e) { vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = max(-v.z, 0.); v.xy += mix(vec2(t), vec2(-t), greaterThanEqual(v.xy, vec2(0.))); return normalize(v); }`;
// All of the light is worked out in the axes of the world itself, counted in uWide, the farthest that any of its three axes goes out.
const WORLD_V = `${LENS}${PLACE}
uniform mat3 uTurn; uniform vec3 uAt; uniform vec2 uDeep; uniform float uWide;
out vec3 vOwn, vUp; out float vOpen;
void main() {
  vOwn = aAt; vUp = unfold(aFold); vOpen = aMore.y / 255.;
  gl_Position = lens(uAt + uTurn * aAt * uWide); gl_Position.z = uDeep.x * gl_Position.w + uDeep.y;
}`;
const WORLD_F = `${FILM}
precision highp sampler2DArray; precision highp sampler3D;
in vec3 vOwn, vUp; in float vOpen; out vec4 color;
uniform vec3 uEye, uSun, uColor, uSunlight, uFill; uniform float uDusty, uTorch, uLayer; uniform vec2 uRough, uBlur; uniform vec4 uGlobe;
uniform sampler2D uMap; uniform sampler2DArray uMaps; uniform sampler2DShadow uShade; uniform sampler3D uStones, uPits;
/** The planet that a moon goes around: which way it is, how much of its light arrives, and how much of the sky it fills. */
uniform vec3 uPlanet, uPlanetshine; uniform float uPlanetWide;
/** Others that could stand in front of the Sun: where they are, and how large. */
uniform vec4 uOther[2];
uniform int uLevels; uniform bool uShadows;
/** Its shadows on itself: first those close to what the camera looks at, and then all of them. For each, the spot it is around and how far it reaches, and its place in the picture. */
uniform mat3 uShadeTurn; uniform float uShadeDeep; uniform vec3 uShadeArea[2], uShadeCell[2];
const float PI = 3.14159265, CELLS = ${CELLS}.;

float inSun(vec3 up, vec3 rough) {
  for (int i = 0; i < 2; i++) {
    vec3 area = uShadeArea[i], cell = uShadeCell[i]; if (area.z <= 0.) continue;
    // Step off the ground by a few of its pixels, or it would lie in its own shadow, and by a part of a triangle, or we would see those. On
    // rough ground, the edge of a shadow is ragged.
    float fine = 2. * area.z / (cell.z * ${SHADE}.); vec3 p = uShadeTurn * (vOwn + up * (fine * 1.7 + uBlur.x * .1) + rough); vec2 at = (p.xy - area.xy) / area.z * .5 + .5; if (abs(at.x - .5) > .495 || abs(at.y - .5) > .495) continue;
    float soft = 1.1 / ${SHADE}., sum = 0.; vec2 low = cell.xy + 1.5 / ${SHADE}., high = cell.xy + cell.z - 1.5 / ${SHADE}.; at = cell.xy + at * cell.z;
    for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) sum += texture(uShade, vec3(clamp(at + vec2(x, y) * soft, low, high), (p.z - fine * .4) / uShadeDeep * .5 + .5)); return sum / 9.;
  }
  return 1.;
}
/** What the map shows here: longitude 0 is in its middle, north at the top. Around the back, where its two ends meet, it goes on. */
float mapped(vec3 p) {
  vec2 at = vec2(atan(p.y, p.x) / (2. * PI) + .5, .5 - asin(clamp(p.z / length(p), -1., 1.)) / PI), dx = dFdx(at), dy = dFdy(at);
  float back = fract(at.x + .5), bx = dFdx(back), by = dFdy(back); if (abs(bx) + abs(by) < abs(dx.x) + abs(dy.x)) { dx.x = bx; dy.x = by; }
  return (uLayer < 0. ? textureGrad(uMap, at, dx, dy).r : textureGrad(uMaps, vec3(at, uLayer), dx, dy).r);
}
const mat3 LEAN = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6);
/** Stones and pits at a spot: how the ground leans, and how high it is, next to how far apart they are. */
vec4 relief(vec3 at) {
  vec4 r = vec4(0.); if (uRough.x > .02) { vec4 a = texture(uStones, at, -.8); r += vec4((a.xyz - .5) * 4., a.w * .6) * uRough.x; } if (uRough.y > .02) { vec4 b = texture(uPits, at, -.8); r += vec4((b.xyz - .5) * 4., b.w - .5) * uRough.y; } return r;
}

${BURIED}
void main() {
  if (buried(uEye, vOwn, uGlobe)) discard;
  vec3 V = normalize(uEye - vOwn), up = normalize(vUp), N = up, face = normalize(cross(dFdx(vOwn), dFdy(vOwn))); if (dot(face, up) < 0.) face = -face;
  float paint = uLayer < -1.5 ? 1. : pow(pow(mapped(vOwn), 2.2) / ${LIGHTEST}, 1.35);
  // Stones and pits: four sizes at a time, the smallest of them two or three pixels across. The next ones fade in as we come closer. They
  // begin where the shape has no more to show, and where the photos end as well, they get stronger.
  float fine = max(length(dFdx(vOwn)), length(dFdy(vOwn))), least = log2(1. / (CELLS * 2.6 * fine)); vec2 most = log2(1. / (CELLS * uBlur)); vec3 lean = vec3(0.), ragged = vec3(0.); float high = 0., shade = 1.;
  float over = dot(up, uSun); vec3 toward = uSun - up * over; float flat_ = length(toward); toward /= max(flat_, 1e-3); // the way to the Sun along the ground
  if (uRough.x + uRough.y > 0.) for (int i = 0; i < uLevels; i++) {
    float k = floor(least) - float(i), w = (i == 0 ? smoothstep(0., 1., least - k) : 1.) * smoothstep(-1., .6, k - most.x) * mix(.5, 1., smoothstep(-1., .6, k - most.y)); if (w <= 0.) break;
    bool odd = mod(k, 2.) >= .5; float large = exp2(k); vec3 at = (odd ? LEAN * vOwn : vOwn) * large + fract(k * vec3(.37, .71, .13)), way = odd ? LEAN * toward : toward; vec4 r = relief(at);
    lean += (odd ? r.xyz * LEAN : r.xyz) * w; high += w * (r.w - .2 * uRough.x); ragged += (r.xyz - up * dot(r.xyz, up)) * w * .16 / (large * CELLS);
    // What stands between here and the Sun? Two looks along the ground are enough for a shadow.
    if (uShadows && flat_ > .2 && over > -.05) for (int j = 0; j < 2; j++) { float off = j == 0 ? .3 : .75; shade = min(shade, 1. - w * smoothstep(0., .16, relief(at + way * off / CELLS).w - r.w - off * max(over, 0.) / flat_)); }
  }
  N = normalize(N - (lean - N * dot(lean, N)) * .95); if (dot(N, V) < .02) N = normalize(N + V * (.02 - dot(N, V)));
  float sun = dot(N, uSun), seen = max(dot(N, V), .02), lit = sun > 0. ? inSun(up, ragged) * smoothstep(-.35, 0., dot(face, uSun)) * shade : 0.;
  for (int i = 0; i < 2; i++) if (uOther[i].w > 0. && lit > 0.) { vec3 c = uOther[i].xyz - vOwn; float along = dot(c, uSun); if (along > 0.) lit *= smoothstep(.97, 1.03, length(c - uSun * along) / uOther[i].w); }
  // Dust gives back light toward where it came from, so a dusty world looks flat, like the full Moon. Ice and rock do so less.
  float in_ = max(sun, 0.), dust = uDusty * .68, bright = dust * 2. * in_ / (in_ + seen + .01) + (1. - dust) * in_ * 1.25;
  float open = vOpen * clamp(1. + high * .7, .35, 1.3), facing = dot(N, uPlanet);
  vec3 c = uSunlight * lit * bright + uFill * open * (.6 + .4 * dot(N, V)) + uPlanetshine * open * pow(clamp((facing + uPlanetWide) / (1. + uPlanetWide), 0., 1.), 1.5) + uTorch * seen * open;
  color = vec4(film(c * uColor * paint * clamp(1. + high * .22, .7, 1.25)), 1.);
}`;
/** The shadow of one that stands on the Earth: every corner of it, moved away from the Sun until it touches the ground. */
const CAST_V = `${LENS}${PLACE}
uniform mat3 uTurn; uniform vec3 uAt, uSun; uniform vec2 uDeep; uniform float uWide; uniform vec4 uGlobe; out vec3 vAt;
void main() {
  vec3 p = uAt + uTurn * aAt * uWide, c = p - uGlobe.xyz; float b = dot(c, uSun), far = length(c);
  vAt = p - uSun * (b - sqrt(max(b * b - (far - uGlobe.w) * (far + uGlobe.w), 0.))); gl_Position = lens(vAt); gl_Position.z = uDeep.x * gl_Position.w + uDeep.y;
}`;
const CAST_F = `
in vec3 vAt; out vec4 color; uniform vec4 uGlobe; uniform float uDark;
${BURIED}
void main() { if (buried(vec3(0.), vAt * .997, uGlobe)) discard; color = vec4(0., 0., 0., uDark); }`;
const SHADE_V = `${PLACE}
uniform mat3 uShadeTurn; uniform vec3 uArea; uniform float uShadeDeep;
void main() { vec3 p = uShadeTurn * aAt; gl_Position = vec4((p.xy - uArea.xy) / uArea.z, p.z / uShadeDeep, 1.); }`;
const SHADE_F = 'void main() {}';

const GROW_V = 'void main() { gl_Position = vec4(vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 4. - 1., 0., 1.); }';
/** One slice of a block of stones, or of pits, that repeats on all sides: how the ground leans, and how high it is. */
const GROW_F = `
uniform float uSlice, uSize, uPits; out vec4 color;
const float PI = 3.14159265;
const float CELLS = ${CELLS}.;
vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973) + .17); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
void main() {
  vec3 p = vec3(gl_FragCoord.xy, uSlice + .5) / uSize * CELLS, i = floor(p), f = p - i, lean = vec3(0.); float high = 0.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) for (int n = 0; n < 2; n++) {
    vec3 o = vec3(x, y, z), cell = mod(i + o, CELLS) + float(n) * 41.3, h = hash3(cell + 3.7), g = hash3(cell * 1.7 + 11.3), d = f - o - .1 - h * .8;
    if (uPits < .5) {
      // A stone: a ball with flat sides cut off it at random. Where two meet, the higher one is on top.
      float r = mix(.13, .8, g.x * g.x * g.x), far = length(d) / r; if (far > 1.) continue;
      float q = far * far; vec3 side = d / (r * max(far, 1e-3));
      for (int k = 0; k < 9; k++) { vec3 e = hash3(cell + float(k) * 7.31 + 1.9); float a = e.x * 2. * PI, c = e.y * 2. - 1.; vec3 way = vec3(sqrt(1. - c * c) * vec2(cos(a), sin(a)), c); float to = dot(d, way) / (r * (.42 + .4 * e.z)); if (to > q) { q = to; side = way; } }
      float top = r * .8 * (1. - q * q); if (top > high) { high = top; lean = -side * 1.7 * mix(.35, 1., q); }
    } else if (n < 1) {
      // A pit: a bowl with a low rim around it. Most are old and worn, shallow and without an edge.
      float r = mix(.09, .64, g.x * g.x * g.x), q = length(d) / r, new = g.y * g.y * g.y; if (q > 1.7) continue; vec3 out_ = d / max(length(d), 1e-4);
      float in_ = max(1. - q * q, 0.), rim = exp(-(q - 1.) * (q - 1.) / .07), deep = mix(.2, .45, new);
      high += r * (.09 * new * rim - deep * mix(in_ * in_, in_, new)); lean += out_ * (.09 * new * rim * -2. * (q - 1.) / .07 + (q < 1. ? deep * q * mix(4. * in_, 2., new) : 0.));
    }
  }
  color = vec4(clamp(lean * .25 + .5, 0., 1.), uPits < .5 ? clamp(high * 1.5, 0., 1.) : clamp(high + .5, 0., 1.));
}`;

export function smallWorlds(gl) {
  const sheet = sheetOf(gl);
  let world, shade, cast, dark, stones, pits, none, noMaps, rich;
  /** The programs, and all that every world needs. That takes a moment, so only do it once somebody sets off for one. `big` is for computers that can take it. */
  function ready(big = true) {
    if (world) return;
    world = program(gl, WORLD_V, WORLD_F);
    shade = program(gl, SHADE_V, SHADE_F);
    cast = program(gl, CAST_V, CAST_F);
    sheet.ready();
    none = texture(gl, { data: new Uint8Array([255]), width: 1, height: 1 }, { mip: false, format: [gl.R8, gl.RED, gl.UNSIGNED_BYTE] });
    noMaps = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, noMaps);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R8, 1, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    dark = { map: gl.createTexture(), buffer: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, dark.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dark.buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dark.map, 0);
    rich = big;
    const grow = program(gl, GROW_V, GROW_F),
      size = big ? 128 : 96;
    [stones, pits] = [0, 1].map(kind => block(grow, size, kind));
    gl.deleteProgram(grow.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Fill a block with stones or pits, slice by slice. */
  function block(grow, size, kind) {
    const t = gl.createTexture(),
      buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texStorage3D(gl.TEXTURE_3D, Math.log2(size) | 0, gl.RGBA8, size, size, size);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(gl.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, size, size);
    for (let i = 0; i < size; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i);
      grow.use({ uSlice: i, uSize: size, uPits: kind });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.BLEND);
    gl.deleteFramebuffer(buffer);
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, side, gl.REPEAT);
    return t;
  }

  const pictureOf = async bytes => createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  return {
    ready,
    /**
     * Put a world on the graphics card, from a file that may still be on its way. Gives it back as soon as there is a `rough` shape to show. The
     * rest follows by itself: `step` is called whenever it looks better than before, and `whole` is done once all of it is here.
     */
    async load(file, { smaller, step }) {
      const { head, piece } = await openModel(file),
        w = { ...head, shape: null, map: null };
      const take = async which => {
          const { at, ...size } = head.shapes[which],
            shape = await shapeOf(size, await piece(at)),
            old = w.shape;
          w.rough ??= shape;
          w.shape = { ...onCard(gl, shape), first: 0, count: size.triangles * 3 };
          if (old) offCard(gl, old);
        },
        wear = async at => {
          const image = await pictureOf(await piece(at)),
            old = w.map;
          w.map = texture(gl, image, { wrap: true, gray: true });
          w.across = image.width;
          image.close();
          if (old) gl.deleteTexture(old);
        };
      await take(0);
      w.whole = (async () => {
        await take(1);
        step();
        if (head.map) await wear(head.map);
        step();
        if (head.fine && !smaller) await wear(head.fine);
        step();
      })();
      return w;
    },
    /** Take it off again. */
    drop(w) {
      if (w.shape) offCard(gl, w.shape);
      if (w.map) gl.deleteTexture(w.map);
    },
    /** All of them at once, as rough shapes with small maps: { shape, maps }. */
    async loadRow(file) {
      const { head, piece } = await openModel(file),
        { at, ...size } = head.shape,
        row = { shape: onCard(gl, await shapeOf(size, await piece(at))), maps: null };
      row.whole = (async () => {
        const blob = new Blob([await piece(head.maps)], { type: 'image/webp' }),
          { width: w, height } = await createImageBitmap(blob),
          h = w / 2,
          maps = gl.createTexture(),
          cells = await Promise.all(Array.from({ length: height / h }, (_, i) => createImageBitmap(blob, 0, i * h, w, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })));
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, maps);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(w) + 1, gl.R8, w, h, cells.length);
        cells.forEach((cell, i) => {
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RED, gl.UNSIGNED_BYTE, cell);
          cell.close();
        });
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (gl.slant) gl.texParameterf(gl.TEXTURE_2D_ARRAY, gl.slant.TEXTURE_MAX_ANISOTROPY_EXT, gl.mostSlant);
        Object.assign(row, { maps, across: w });
      })();
      return row;
    },

    /**
     * Draw some of them, on one sheet. For each: its `shape`, `at`, where its middle is in drawing units, from the eye, `wide`, how large it is
     * in the same units, and `reach`, how far out it goes for each unit of that. `turn` holds its axes, as rows from its own to those of the sky.
     * `color` is how it looks in full sunlight, `dusty` how flat, `rough` how many stones and pits it has where the photos end, and `map` its
     * map, `across` so many pixels, or `layer` the one in the row. `shine` is the light of its planet: { from, color, wide }, `others` those that
     * could throw a shadow on it: { at, r }. `look` is what the camera looks at, if that is close: { at, dist }, both as `at` and `wide` are.
     * The first ones get the sharpest shadows. The `sun` points at the Sun, `light` is how much of its light arrives, `fill` a little light from
     * nowhere, and `torch` one of our own. If it stands on the Earth, `globe` says where that is: { at, r, dark }, and how dark shadows are there.
     */
    draw(f, list, { sun, light, fill, torch, glare, world: behind, maps, globe, fade = 1 }) {
      ready();
      const { w, h } = f.px,
        cells = [...(list.length > 3 ? MANY : FEW)];
      let [near, end] = [Infinity, 0];
      for (const o of list) {
        const r = o.wide * o.reach,
          far = dot(o.at, f.fwd);
        near = Math.min(near, Math.max(r * 0.0008, far - r * 1.02));
        end = Math.max(end, far + r * 1.02);
      }
      end = Math.max(end, near * 2);
      if (globe) [near, end] = [Math.min(near, (len(globe.at) - globe.r) * 0.6), end * 8]; // the shadow comes closer, and goes farther
      // Shadows first, all in one picture. Each is as sharp as can be: they only reach as far as what is in view.
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dark.buffer);
      gl.viewport(0, 0, SHADE, SHADE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      for (const o of list) {
        const back = transpose(o.turn),
          own = (o.own = apply(back, sun)),
          x = unit(cross(Math.abs(own[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], own)),
          turn = [x, cross(own, x), mul(own, -1)],
          deep = o.reach * 1.05,
          spots = [];
        if (o.look) {
          const [a, b] = apply(turn, mul(apply(back, add(o.look.at, mul(o.at, -1))), 1 / o.wide)),
            near = (o.look.dist / o.wide) * 1.3;
          if (near < o.reach * 0.7) spots.push([a, b, near]);
        }
        spots.push([0, 0, o.reach * 1.02]);
        o.eye = mul(apply(back, o.at), -1 / o.wide);
        o.shade = { uShadeTurn: turn, uShadeDeep: deep, uShadeArea: new Float32Array(6), uShadeCell: new Float32Array(6) };
        gl.bindVertexArray(o.shape.vao);
        spots.forEach((area, i) => {
          const cell = cells.shift();
          if (!cell) return;
          const [left, low, size] = cell;
          o.shade.uShadeArea.set(area, i * 3);
          o.shade.uShadeCell.set([left / SHADE, low / SHADE, size / SHADE], i * 3);
          gl.viewport(left, low, size, size);
          gl.scissor(left, low, size, size);
          shade.use({ uShadeTurn: turn, uShadeDeep: deep, uArea: area });
          gl.drawElements(gl.TRIANGLES, o.shape.count, gl.UNSIGNED_INT, o.shape.first * 4);
        });
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      sheet.open(w, h);
      const deep = [(end + near) / (end - near), (-2 * end * near) / (end - near)];
      if (globe?.dark > 0)
        for (const o of list) {
          gl.bindVertexArray(o.shape.vao);
          cast.use({ ...f.view, uTurn: o.turn, uAt: o.at, uWide: o.wide, uDeep: deep, uSun: sun, uGlobe: [...globe.at, globe.r], uDark: globe.dark });
          gl.drawElements(gl.TRIANGLES, o.shape.count, gl.UNSIGNED_INT, o.shape.first * 4);
        }
      for (const o of list) {
        const own = v => apply(transpose(o.turn), v),
          others = [0, 1].flatMap(i => (o.others?.[i] ? [...mul(own(add(o.others[i].at, mul(o.at, -1))), 1 / o.wide), o.others[i].r / o.wide] : [0, 0, 0, 0])),
          mapped = o.map ? -1 : maps && o.layer !== undefined ? o.layer : -2;
        gl.bindVertexArray(o.shape.vao);
        world.use({
          ...f.view,
          uTurn: o.turn,
          uAt: o.at,
          uWide: o.wide,
          uDeep: deep,
          uGlobe: globe ? [...mul(own(add(globe.at, mul(o.at, -1))), 1 / o.wide), globe.r / o.wide] : [0, 0, 0, 0],
          ...o.shade,
          uEye: o.eye,
          uSun: o.own,
          uSunlight: light,
          uFill: fill,
          uTorch: torch,
          uColor: o.color,
          uDusty: o.dusty,
          uRough: o.rough,
          uLayer: mapped,
          uBlur: [9 / Math.sqrt(o.shape.count / 3), mapped === -2 ? 1 : 14 / (mapped < 0 ? o.across : maps.across)],
          uMap: o.map ?? none,
          uMaps: maps?.maps ?? noMaps,
          uShade: dark.map,
          uLevels: rich ? 4 : 2,
          uShadows: rich,
          uStones: stones,
          uPits: pits,
          uPlanet: o.shine ? own(o.shine.from) : [0, 0, 1],
          uPlanetshine: o.shine?.color ?? [0, 0, 0],
          uPlanetWide: o.shine?.wide ?? 0,
          uOther: others,
        });
        gl.drawElements(gl.TRIANGLES, o.shape.count, gl.UNSIGNED_INT, o.shape.first * 4);
      }
      gl.bindVertexArray(gl.empty);
      sheet.lay(f, { sun, glare, world: behind, fade });
    },
  };
}
