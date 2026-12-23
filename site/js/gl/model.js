// Spacecraft up close. Each is drawn at its true size, with sunlight, the shadows it throws on itself, light from the planet below, and
// that planet mirrored in whatever is shiny.
//
// Everything else on the page is painted from back to front, without depth. A spacecraft has too many parts for that, so it gets a
// picture of its own, with depth, and that is laid over the rest.
import { program, texture } from './core.js';
import { LENS, FILM } from './shared.js';
import { openModel, shapeOf, STRIDE } from '../model.js';
import { add, mul, cross, unit, len, dot, clamp, apply, transpose, times } from '../math.js';

/** The most joints a craft can have, and the first is the craft itself. Each takes three rows of four. */
const JOINTS = 16;
const STRAIGHT = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const PLACE = `
layout(location=0) in vec3 aAt; layout(location=1) in vec2 aMore; layout(location=2) in vec2 aFold; layout(location=3) in vec2 aSpot;
uniform mat3 uTurn; uniform float uWide; uniform vec4 uJoints[${JOINTS * 3}];
vec3 unfold(vec2 e) { vec3 v = vec3(e, 1. - abs(e.x) - abs(e.y)); float t = max(-v.z, 0.); v.xy += mix(vec2(t), vec2(-t), greaterThanEqual(v.xy, vec2(0.))); return normalize(v); }
/** Where a corner is, or with 0. at the end which way it faces: moved by its joint, then turned the way the craft is. */
vec3 moved(vec4 p) { int j = int(aMore.x + .5) * 3; return uTurn * vec3(dot(uJoints[j], p), dot(uJoints[j + 1], p), dot(uJoints[j + 2], p)); }`;

const CRAFT_V = `${LENS}${PLACE}
uniform vec3 uAt, uSun; uniform vec4 uSpot; uniform vec2 uDeep; uniform mat3 uShadeTurn; uniform vec4 uShadeAt; uniform float uShadeFine;
out vec3 vAt, vUp, vShade, vOwn; out vec2 vSpot; out float vOpen;
void main() {
  vOwn = aAt * uWide; vec3 p = moved(vec4(vOwn, 1.)); vUp = moved(vec4(unfold(aFold), 0.)); vAt = uAt + p;
  // A thin sheet has two sides, and it is the one in the sun that must not lie in its own shadow.
  vec3 sunny = normalize(vUp) * (dot(vUp, uSun) < 0. ? -1. : 1.); vShade = uShadeTurn * (p + sunny * uShadeFine * 1.6 - uShadeAt.xyz) / uShadeAt.w * .5 + .5; vSpot = uSpot.xy + (aSpot * .5 + .5) * uSpot.zw; vOpen = aMore.y / 255.;
  gl_Position = lens(vAt); gl_Position.z = uDeep.x * gl_Position.w + uDeep.y;
}`;

const CRAFT_F = `${FILM}
in vec3 vAt, vUp, vShade, vOwn; in vec2 vSpot; in float vOpen; out vec4 color;
uniform vec3 uColor, uHas, uSun, uSunlight, uAround[9]; uniform vec4 uStuff; uniform vec2 uShadeSoft; uniform float uFade, uCut;
uniform sampler2D uPaint, uBumps, uGloss; uniform sampler2DShadow uShade;
/** The world it is close to: its middle counted in its own radii, its colors, and which way it is turned. */
uniform vec3 uWorldAt, uWorldTint; uniform mat3 uWorldTurn; uniform float uWorld, uMapped, uCloudy; uniform sampler2D uMap, uClouds;
/** With no world near, shiny things show the stars instead, and give back uSheen of the soft light. */
uniform sampler2D uSky; uniform float uStars, uSheen;
/** Our own light. It sits right next to the lens, so its shadows are always hidden behind what throws them. */
uniform float uTorch;
const float PI = 3.14159265;

vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
/** Foil never lies flat. It breaks into small facets that each lean their own way. */
vec3 crumpled(vec3 p) {
  vec3 i = floor(p), f = p - i, lean = vec3(0.); float near = 9.;
  for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
    vec3 o = vec3(x, y, z), h = hash3(i + o), d = o + h * .9 - f; float far = dot(d, d); if (far < near) { near = far; lean = hash3(h * 97. + i + o) - .5; }
  }
  return lean;
}

/** What there is to see from the craft in a direction: the world below it or the Milky Way, blurred as much as the surface is rough. */
vec3 around(vec3 r, float rough) {
  if (uStars > 0.) return linear(textureLod(uSky, vec2(.5 - atan(r.y, r.x) / (2. * PI), .5 - asin(clamp(r.z, -1., 1.)) / PI), .5 + rough * 9.).rgb) * uStars;
  if (uWorld <= 0.) return vec3(0.);
  float along = dot(uWorldAt, r), past = sqrt(max(0., dot(uWorldAt, uWorldAt) - along * along)), soft = .004 + rough * .9 * length(uWorldAt);
  float there = smoothstep(1. + soft, 1. - soft, past) * smoothstep(-.3 * rough - .001, .3 * rough + .001, along); if (there <= 0.) return vec3(0.);
  vec3 p = normalize(r * (along - sqrt(max(0., 1. - past * past))) - uWorldAt); float sun = dot(p, uSun), day = max(0., mix(sun, sun * .5 + .5, rough * .35)), haze = smoothstep(.75, 1., past);
  vec3 ground = uWorldTint;
  if (uMapped > 0.) {
    vec3 b = transpose(uWorldTurn) * p; vec2 at = vec2(.5 + atan(b.y, b.x) / (2. * PI), .5 - asin(clamp(b.z, -1., 1.)) / PI); float lod = 2. + rough * 7.;
    ground = linear(textureLod(uMap, at, lod).rgb) * 1.1 + vec3(.01, .02, .05); vec3 c = textureLod(uClouds, at, lod).rgb; ground = mix(ground, vec3(.8), smoothstep(.3, .9, min(c.r, min(c.g, c.b))) * uCloudy);
    ground = mix(ground, vec3(.30, .48, .80), .25 + .5 * haze);
  }
  return ground * day * 1.9 * there;
}
/** The same from all sides at once, for surfaces that scatter light. */
vec3 bathed(vec3 n) {
  return max(vec3(0.), uAround[0] + uAround[1] * n.y + uAround[2] * n.z + uAround[3] * n.x + uAround[4] * (n.x * n.y) + uAround[5] * (n.y * n.z) + uAround[6] * (3. * n.z * n.z - 1.) + uAround[7] * (n.x * n.z) + uAround[8] * (n.x * n.x - n.y * n.y));
}
float inSun() {
  if (abs(vShade.x - .5) > .5 || abs(vShade.y - .5) > .5) return 1.;
  float sum = 0.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) sum += texture(uShade, vec3(vShade.xy + vec2(x, y) * uShadeSoft.x, vShade.z - uShadeSoft.y)); return sum / 9.;
}

void main() {
  vec4 paint = uHas.x > 0. ? texture(uPaint, vSpot) : vec4(1.);
  float solid = 1.; if (uCut > 0.) { solid = clamp((paint.a - .5) / max(fwidth(paint.a), .001) + .5, 0., 1.); if (solid <= 0.) discard; }
  vec3 V = normalize(-vAt), across = dFdx(vAt), down = dFdy(vAt), face = normalize(cross(across, down)); if (dot(face, V) < 0.) face = -face;
  vec3 N = normalize(vUp); if (dot(N, face) < 0.) N = -N;                                               // thin sheets have two sides
  if (uHas.y > 0.) {
    vec3 t = texture(uBumps, vSpot).xyz * 2. - 1.; vec2 a = dFdx(vSpot), b = dFdy(vSpot); vec3 q = cross(down, N), r = cross(N, across), T = q * a.x + r * b.x, B = q * a.y + r * b.y;
    float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); N = normalize(T * m * t.x - B * m * t.y + N * max(t.z, .2));
  }
  float rough = uStuff.x, metal = uStuff.y; if (uHas.z > 0.) { vec3 g = texture(uGloss, vSpot).rgb; rough *= g.g; metal *= g.b; }
  if (uStuff.z > 0.) {
    float fine = length(fwidth(vOwn)) * uStuff.w, shown = 1. - smoothstep(.25, .9, fine); vec3 lean = crumpled(vOwn * uStuff.w) + .45 * crumpled(vOwn * uStuff.w * 2.7 + 5.);
    N = normalize(N + lean * uStuff.z * mix(.35, 1., shown)); rough = sqrt(rough * rough + (1. - shown) * uStuff.z * uStuff.z * .18);
  }
  if (dot(N, V) < .02) N = normalize(N + V * (.02 - dot(N, V)));
  rough = clamp(rough, .06, 1.); vec3 base = linear(paint.rgb) * uColor, bare = mix(vec3(.04), base, metal), dull = base * (1. - metal);
  float seen = max(dot(N, V), .02), high = dot(N, uSun), lit = high > 0. ? inSun() * smoothstep(-.05, .1, dot(face, uSun)) : 0.;
  vec3 H = normalize(uSun + V); float a2 = pow(rough, 4.), nh = max(dot(N, H), 0.), k = nh * nh * (a2 - 1.) + 1., spread = a2 / (k * k), g = rough * rough * .5;
  vec3 fresnel = bare + (1. - bare) * pow(1. - max(dot(V, H), 0.), 5.);
  vec3 c = uSunlight * lit * max(high, 0.) * (dull * (1. - fresnel) + fresnel * min(spread / (4. * (seen * (1. - g) + g) * (max(high, 0.) * (1. - g) + g)), 24.));
  // Light from everywhere else. Only as much of it gets in as this spot can see of the sky.
  vec3 R = reflect(-V, N); vec2 split = vec2(-1.04, 1.04) * (min(pow(1. - rough, 2.), exp2(-9.28 * seen)) * (1. - rough) + (rough * -.0275 + .0425)) + vec2(rough * -.572 + 1.04, rough * .022 - .04);
  float shy = clamp(pow(seen + vOpen, exp2(-16. * rough - 1.)) - 1. + vOpen, 0., 1.);
  c += dull * bathed(N) * vOpen + (around(R, rough) + bathed(R) * uSheen) * (bare * split.x + split.y) * shy;
  c += uTorch * seen * (dull + bare * pow(seen, 2. / (rough * rough + .02)));
  color = vec4(film(c), 1.) * solid;
}`;

const SHADE_V = `${PLACE}
uniform mat3 uShadeTurn; uniform vec4 uShadeAt; uniform float uShadeDeep;
void main() { vec3 p = uShadeTurn * (moved(vec4(aAt * uWide, 1.)) - uShadeAt.xyz); gl_Position = vec4(p.xy / uShadeAt.w, p.z / uShadeDeep, 1.); }`;
const SHADE_F = 'void main() {}';

// One dot, to ask the graphics card if there is anything of the craft in front of it.
const SPY_V = `${LENS}
uniform vec3 uAt; uniform vec2 uDeep;
void main() { gl_Position = lens(uAt); gl_Position.z = uDeep.x * gl_Position.w + uDeep.y; gl_PointSize = 3.; }`;
const SPY_F = 'out vec4 color; void main() { color = vec4(1.); }';

const LAY_V = 'out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }';
/** Lays the craft over the rest of the picture. If the Sun is in view, that goes on as well: a disc behind the craft, and its glare over everything. */
const LAY_F = `
in vec2 vAt; out vec4 color;
uniform sampler2D uSheet; uniform float uFade, uSunWide, uPower, uBig, uFine, uWorld; uniform mat3 uView; uniform vec2 uLens, uShift; uniform vec3 uSun, uTint, uWorldAt, uAir;
void main() {
  color = texture(uSheet, vAt) * uFade; vec3 s = uView * uSun; if (s.z > .3) return;
  vec3 ray = normalize(vec3((vAt * 2. - 1. - uShift) / uLens, -1.)); float off = atan(length(cross(ray, s)), dot(ray, s)), disc = clamp((uSunWide - off) / uFine + .5, 0., 1.);
  if (disc > 0. && color.a < 1.) {
    vec3 through = vec3(1.);
    if (uWorld > 0.) { vec3 w = uView * uWorldAt; float along = dot(w, ray), past = sqrt(max(0., dot(w, w) - along * along)); if (along > 0.) through = past < 1. ? vec3(0.) : exp(-uAir * exp((1. - past) * 796.)); }
    color.rgb += through * disc * (1. - color.a) * uFade;
  }
  if (uPower <= 0.) return;
  // Glare is made in the lens, so its size goes by the picture. The blades of the shutter draw it out into a star.
  float e = max(0., off - uSunWide) * uLens.y, big = sqrt(uPower) * uBig; vec2 way = ray.xy + s.xy / s.z * ray.z * -1.; float a = atan(way.y, way.x);
  float star = pow(abs(cos(a * 7. + .4)), 30.) * (.55 + .45 * cos(a * 5. + 2.)) + .5 * pow(abs(cos(a * 9. + 1.3)), 60.) * (.5 + .5 * cos(a * 4.));
  float glare = 1.1 * exp(-e / (.018 * big + .002)) + .42 * exp(-e / (.07 * big + .002)) + .13 * exp(-e / .32) * big + .5 * max(star, 0.) * exp(-e / (.12 * big + .002));
  color.rgb += uTint * glare * uPower * uFade;
}`;
/** Points spread over the face of the Sun, to find out how much of it the craft leaves free. */
const FACE = [[0, 0], ...[0, 1, 2, 3, 4, 5].map(i => [Math.cos((i * Math.PI) / 3) * 0.75, Math.sin((i * Math.PI) / 3) * 0.75])];

/** Pixels across the shadow picture. */
const SHADE = 2048;
/** How long an answer about what can be seen is good for, in milliseconds. */
const FRESH = 120;

export function models(gl) {
  let craft, shade, lay, spy, sheet, dark,
    cast = null, // the shadow picture as it was last made
    asking = null, // questions about what can be seen that the graphics card has yet to answer
    askedAt = 0,
    free = 0; // how much of the Sun the craft leaves free, a little behind the truth, as eyes are
  const seen = new Map();
  /** The programs take a moment to build, so only do that once somebody sets off for a craft. */
  function ready() {
    craft ??= program(gl, CRAFT_V, CRAFT_F);
    shade ??= program(gl, SHADE_V, SHADE_F);
    lay ??= program(gl, LAY_V, LAY_F);
    spy ??= program(gl, SPY_V, SPY_F);
  }
  const plain = color => texture(gl, { data: new Uint8Array(color), width: 1, height: 1 }, { mip: false, format: [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE] });
  let white;

  /** A picture as large as the screen, with depth. Its edges are smoothed, and `plain` holds the result. */
  function makeSheet(w, h) {
    if (sheet?.w === w && sheet.h === h) return;
    if (sheet) {
      gl.deleteTexture(sheet.plain);
      for (const b of [sheet.paint, sheet.depth]) gl.deleteRenderbuffer(b);
      for (const b of [sheet.rough, sheet.smooth]) gl.deleteFramebuffer(b);
    }
    const buffer = kind => {
        const b = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, b);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(w * h > 3.2e6 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)), kind, w, h);
        return b;
      },
      paint = buffer(gl.RGBA8),
      depth = buffer(gl.DEPTH_COMPONENT24),
      rough = gl.createFramebuffer(),
      smooth = gl.createFramebuffer(),
      flat = gl.createTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER, rough);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, paint);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindTexture(gl.TEXTURE_2D, flat);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, flat, 0);
    sheet = { w, h, paint, depth, rough, smooth, plain: flat };
  }
  function makeDark() {
    if (dark) return;
    const map = gl.createTexture(),
      buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
    dark = { map, buffer };
  }

  /**
   * Draw the shadows that a craft throws on itself, as seen from the Sun, unless they are still the same. All of this is in the axes of
   * the craft. `look` is what the camera looks at, and `reach` how far around that the shadows go: the closer we are, the sharper.
   */
  function throwShadows(model, joints, sun, look, reach) {
    const same =
      cast?.shape === model.shape &&
      Math.abs(cast.reach / reach - 1) < 0.02 &&
      len(add(cast.look, mul(look, -1))) < reach * 0.01 &&
      dot(cast.sun, sun) > 0.9999998 && // a twentieth of a degree
      cast.joints.every((v, i) => Math.abs(v - joints[i]) < 0.0015 * (i % 4 === 3 ? 10 : 1));
    if (same) return cast;
    const x = unit(cross(Math.abs(sun[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], sun));
    cast = { shape: model.shape, joints: joints.slice(), sun, look, reach, deep: model.radius * 1.05 + len(look), turn: [x, cross(sun, x), mul(sun, -1)] };
    gl.bindFramebuffer(gl.FRAMEBUFFER, dark.buffer);
    gl.viewport(0, 0, SHADE, SHADE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    shade.use({ uTurn: STRAIGHT, uWide: model.wide, uJoints: joints, uShadeTurn: cast.turn, uShadeAt: [...look, reach], uShadeDeep: cast.deep });
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 2);
    gl.drawElements(gl.TRIANGLES, model.shape.triangles * 3, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    return cast;
  }
  /** Where to look for the Sun behind the craft: points on its face, all of them farther away than the craft. */
  function facePoints(f, { sun, wide }, end) {
    const ahead = dot(sun, f.fwd);
    if (ahead < 0.05) return [];
    return FACE.map(([x, y], i) => {
      const dir = unit(add(sun, add(mul(f.right, x * wide), mul(f.up, y * wide)))),
        at = mul(dir, (end * 0.999) / dot(dir, f.fwd));
      return { key: 'sun' + i, at, on: f.screen(at) };
    }).filter(p => p.on);
  }
  /** Ask which of these points can be seen past the craft: { key, at }. The answers come a few frames later, in `seen`. */
  function askAbout(points, shared) {
    if (asking) {
      if (asking.some(([, q]) => !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))) return;
      for (const [key, q] of asking) {
        seen.set(key, !!gl.getQueryParameter(q, gl.QUERY_RESULT));
        gl.deleteQuery(q);
      }
      asking = null;
    }
    if (!points.length || performance.now() - askedAt < FRESH) return;
    askedAt = performance.now();
    gl.colorMask(false, false, false, false);
    gl.depthMask(false);
    asking = points.map(({ key, at }) => {
      const q = gl.createQuery();
      spy.use({ ...shared, uAt: at });
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, q);
      gl.drawArrays(gl.POINTS, 0, 1);
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      return [key, q];
    });
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
  }

  return {
    ready,
    /** What we know about the points that were asked about: true if one can be seen, false if not, nothing if we have yet to hear. */
    seen,
    /**
     * Put a model on the graphics card, from a file that may still be on its way. `smaller` halves its pictures, for phones. Gives the
     * model back as soon as there is a rough shape to show. The rest follows by itself: `step` is called whenever it looks better than
     * before, and `whole` is done once all of it is here.
     */
    async load(file, { smaller, step }) {
      const { head, piece } = await openModel(file),
        model = { ...head, shape: null, parts: head.parts.map(p => ({ ...p, maps: null })) };
      const take = async which => {
        const { at, ...size } = head.shapes[which],
          { corners, index } = await shapeOf(size, await piece(at)),
          vao = gl.createVertexArray(),
          buffers = [gl.createBuffer(), gl.createBuffer()];
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
        gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
        for (const [slot, count, type, even, from] of [
          [0, 3, gl.SHORT, true, 0],
          [1, 2, gl.UNSIGNED_BYTE, false, 6],
          [2, 2, gl.BYTE, true, 8],
          [3, 2, gl.SHORT, true, 12],
        ]) {
          gl.enableVertexAttribArray(slot);
          gl.vertexAttribPointer(slot, count, type, even, STRIDE, from);
        }
        gl.bindVertexArray(null);
        const old = model.shape;
        model.shape = { which, vao, buffers, triangles: size.triangles };
        if (!old) return;
        gl.deleteVertexArray(old.vao);
        for (const b of old.buffers) gl.deleteBuffer(b);
      };
      const picture = async at => {
        const blob = new Blob([await piece(at)], { type: 'image/webp' }),
          // Colors under clear spots must stay as they are, or the edges of holes turn dark.
          how = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' },
          image = await createImageBitmap(blob, how);
        if (!smaller || image.width < 512) return painted(image);
        return painted(await createImageBitmap(image, { ...how, resizeWidth: image.width / 2, resizeHeight: image.height / 2, resizeQuality: 'medium' }));
      };
      await take(0);
      model.whole = (async () => {
        await take(1);
        step();
        for (const part of model.parts) {
          const [paint, bumps, gloss] = await Promise.all([part.paint, part.bumps, part.gloss].map(at => at && picture(at)));
          part.maps = { paint, bumps, gloss };
          step();
        }
      })();
      return model;
    },

    /**
     * Draw a craft. All lengths are in meters. `at` is its middle, from the eye, and `turn` its axes (rows of a matrix from its own to
     * those of the sky). `joints` holds three rows of four for each joint. `sun` points at the Sun, and `light` is how much of its light
     * arrives. `around` is the light from everywhere else, and `world` what is close by: { at, tint, turn, map, clouds }. `look` is what
     * the camera looks at, from the middle of the craft: { at, dist }. `points` are places to find out if they can be seen. `glare` is the
     * Sun itself: how `wide` it looks, half of it, in radians, its `color` and `power` once it has come through the air, and how `big` it
     * shines. `stars` is a `map` of the sky for shiny things to mirror, and its `power`, if there is no world near. `sheen` is how much of
     * the light around it they give back, and `torch` a light of our own, next to the lens. Gives back how much of the Sun shines into
     * the lens, from 0 to 1.
     */
    draw(f, model, { at, turn, joints, sun, light, around, world, look, points = [], glare, stars, sheen = 1, torch = 0, fade = 1 }) {
      ready();
      white ??= plain([255, 255, 255, 255]);
      const { w, h } = f.px,
        { radius, wide } = model,
        far = dot(at, f.fwd),
        near = Math.max(radius * 0.004, far - radius * 1.02),
        end = Math.max(near * 2, far + radius * 1.02),
        back = transpose(turn); // from the axes of the sky to those of the craft
      makeDark();
      makeSheet(w, h);
      gl.bindVertexArray(model.shape.vao);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      // Shadows only reach as far as what is in view, so that they are sharp up close.
      const shadows = throwShadows(model, joints, apply(back, sun), apply(back, look.at), Math.min(radius * 1.02, look.dist * 1.1)),
        shadeTurn = times(shadows.turn, back);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.rough);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const shared = {
        ...f.view,
        uTurn: turn,
        uWide: wide,
        uJoints: joints,
        uAt: at,
        uDeep: [(end + near) / (end - near), (-2 * end * near) / (end - near)],
        uShadeTurn: [shadeTurn[0], shadeTurn[1], mul(shadeTurn[2], shadows.reach / shadows.deep)],
        uShadeAt: [...apply(turn, shadows.look), shadows.reach],
        uShadeFine: (2 * shadows.reach) / SHADE,
        uShadeSoft: [1.1 / SHADE, 0.0006],
        uSun: sun,
        uSunlight: light,
        uAround: around,
        uWorld: world ? 1 : 0,
        uWorldAt: world?.at ?? [0, 0, 0],
        uWorldTint: world?.tint ?? [0, 0, 0],
        uWorldTurn: world?.turn ?? turn,
        uMapped: world?.map ? 1 : 0,
        uCloudy: world?.clouds ? 1 : 0,
        uStars: stars?.map ? stars.power : 0,
        uSheen: sheen,
        uTorch: torch,
      };
      for (const { maps, before, spans, uv, cut, foil = 0, crumple = 14, ...look } of model.parts) {
        const [first, count] = spans[model.shape.which],
          { color, rough, metal } = maps || !before ? look : { color: before.slice(0, 3), rough: before[3], metal: before[4] };
        if (!count) continue;
        craft.use({
          ...shared,
          uMap: world?.map ?? white,
          uClouds: world?.clouds ?? white,
          uShade: dark.map,
          uSky: stars?.map ?? white,
          uPaint: maps?.paint ?? white,
          uBumps: maps?.bumps ?? white,
          uGloss: maps?.gloss ?? white,
          uHas: [maps?.paint, maps?.bumps, maps?.gloss].map(m => (m ? 1 : 0)),
          uColor: color,
          uStuff: [rough, metal, foil, crumple],
          uSpot: uv ?? [0, 0, 1, 1],
          uCut: cut && maps ? 1 : 0,
        });
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(gl.empty);
      const face = facePoints(f, { sun, wide: glare.wide }, end);
      askAbout([...points, ...face], { ...f.view, uDeep: shared.uDeep });
      free += ((face.length ? face.filter(p => seen.get(p.key) ?? true).length / face.length : 1) - free) * 0.3;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sheet.rough);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sheet.smooth);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      lay.use({
        ...f.view,
        uSheet: sheet.plain,
        uFade: fade,
        uSun: sun,
        uSunWide: glare.wide,
        uTint: glare.color,
        uPower: glare.power * free,
        uBig: glare.big ?? 1,
        uFine: (2 * Math.tan(Math.atan(1 / f.zoom))) / h,
        uWorld: shared.uWorld,
        uWorldAt: shared.uWorldAt,
        uAir: world?.air ?? [0, 0, 0],
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return glare.power * free * (f.screen(sun) ? 1 : 0.3);
    },
  };

  function painted(image) {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const t = texture(gl, image, { wrap: true });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    image.close();
    return t;
  }
}

/**
 * The light that falls on a craft from the world below it, as nine numbers for each color (spherical harmonics, after Ramamoorthi and
 * Hanrahan, 2001). `at` is the middle of that world in its own radii, `tint` how much light it throws back, and `fill` a little light from
 * nowhere, so that the dark side can be made out. Where that world is far away, a `lamp` can shine too: { from, color }.
 */
export function bathe({ at, tint, sun, fill, lamp }) {
  const sums = Array.from({ length: 9 }, () => [0, 0, 0]),
    n = 420;
  /** How brightly the world shines from a direction. */
  const glow = d => {
    if (!at) return 0;
    const along = dot(at, d),
      under = 1 - dot(at, at) + along * along;
    if (along <= 0 || under <= 0) return 0;
    const p = add(mul(d, along - Math.sqrt(under)), mul(at, -1));
    return 1.9 * clamp(dot(p, sun) + 0.02);
  };
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * i + 1) / n,
      s = Math.sqrt(1 - z * z),
      d = [s * Math.cos(i * 2.399963), s * Math.sin(i * 2.399963), z],
      shine = lamp ? Math.max(0, dot(d, lamp.from)) ** 2 : 0,
      glows = glow(d),
      light = [0, 1, 2].map(c => (glows && tint[c] * glows) + (shine && lamp.color[c] * shine));
    if (!light[1]) continue;
    [0.282095, 0.488603 * d[1], 0.488603 * d[2], 0.488603 * d[0], 1.092548 * d[0] * d[1], 1.092548 * d[1] * d[2], 0.315392 * (3 * z * z - 1), 1.092548 * d[0] * z, 0.546274 * (d[0] ** 2 - d[1] ** 2)].forEach((y, k) =>
      light.forEach((v, c) => (sums[k][c] += (y * v * 4 * Math.PI) / n)),
    );
  }
  // Folded with the cosine that light falls in with, and with the constants that the shader leaves out.
  const by = [0.282095, 0.488603 * (2 / 3), 0.488603 * (2 / 3), 0.488603 * (2 / 3), 1.092548 / 4, 1.092548 / 4, 0.315392 / 4, 1.092548 / 4, 0.546274 / 4];
  return new Float32Array(sums.flatMap((rgb, k) => rgb.map((v, c) => v * by[k] + (k ? 0 : fill[c]))));
}
