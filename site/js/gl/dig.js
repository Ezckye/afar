// The Moon with a piece of its ground in relief, and words dug into it. Hills stand in front of each other, and everything throws a shadow.
//
// The other worlds are smooth balls that only look rough. Here the line of sight goes down step by step until it meets the ground, and from there another line
// goes toward the Sun, past every hill in between. From far away a pixel covers a lot of ground, light and dark. For that the light on the whole piece is
// worked out beforehand, whenever the Sun has moved, and averaged.
import { program } from './core.js';
import { BALL, BALL_V, ballSetUp } from './ball.js';
import { clamp, dot, mul, unit } from '../math.js';

/**
 * What both programs know about the ground. Places are counted in radii of the Moon, on a flat map that touches it in the middle of the piece, as if seen from
 * very far above. uUp points to that middle, and uEast and uNorth along the map.
 */
const GROUND = `
uniform sampler2D uGround, uWords; uniform vec3 uUp, uEast, uNorth; uniform vec4 uPiece, uBox; uniform vec2 uHigh, uKm;
const float WIDE = .00465; // half as wide as the Sun looks, as a slope
vec2 onMap(vec3 b) { return vec2(dot(b, uEast), dot(b, uNorth)); }
/** 1 on the piece that we have heights for, and 0 off it, with a wide seam. */
float within(vec2 p) { if (uPiece.x <= 0.) return 0.; vec2 q = abs(p / uPiece.xy); return 1. - smoothstep(.84, .99, max(q.x, q.y)); }
/** The real ground, in km over the middle height of the piece, and what the digging did to it: how much that added, and how much of it is fresh. \`lod\` is for each of the two. */
float hills(vec2 p, float lod) { return textureLod(uGround, p / uPiece.xy * vec2(.5, -.5) + .5, lod).r; }
vec2 dug(vec2 p, float lod) { vec2 w = (p - uBox.xy) / uBox.zw; return max(abs(w.x), abs(w.y)) < 1. ? textureLod(uWords, w * vec2(.5, -.5) + .5, lod).rg : vec2(0.); }
/** How much ground to average over, as steps of the smaller copies of the two. */
vec2 lods(float wide) { return log2(max(vec2(wide) * uPiece.zw, 1.)); }
/** How high the ground is in the direction b, in radii. */
float highAt(vec3 b, float wide) {
  if (dot(b, uUp) <= 0.) return 0.; vec2 p = onMap(b), lod = lods(wide); float there = within(p);
  return ((there > 0. ? hills(p, lod.x) * there : 0.) + dug(p, lod.y).x) * uKm.x;
}
/** Which way is up from the ground there. \`plain\` is what the map of all slopes says, for where the piece ends. Climbing to the east on the map means climbing along the ball. */
vec3 leaningAt(vec3 up, vec3 plain, float wide) {
  if (dot(up, uUp) <= 0.) return plain; vec2 p = onMap(up), lod = lods(wide), o = vec2(1., 0.), slope = vec2(0.); float there = within(p);
  if (there > 0.) { float d = exp2(lod.x) / uPiece.z; slope += there * vec2(hills(p + d * o.xy, lod.x) - hills(p - d * o.xy, lod.x), hills(p + d * o.yx, lod.x) - hills(p - d * o.yx, lod.x)) / (2. * d); }
  float e = exp2(lod.y) / uPiece.w; slope += vec2(dug(p + e * o.xy, lod.y).x - dug(p - e * o.xy, lod.y).x, dug(p + e * o.yx, lod.y).x - dug(p - e * o.yx, lod.y).x) / (2. * e);
  slope *= uKm.x; return normalize(mix(plain, up, there) - (uEast - up * dot(up, uEast)) * slope.x - (uNorth - up * dot(up, uNorth)) * slope.y);
}
/** How much of the Sun shows over the hills from a point, from 0 to 1. The Moon is a ball, so far ahead the ground falls away. */
float sunFrom(vec3 p, vec3 sun, float wide, int steps) {
  float least = 1., s = uKm.x * .3; if (dot(normalize(p), sun) < -.12) return 0.;
  for (int i = 0; i < steps; i++) {
    vec3 q = p + sun * s; float r = length(q); if (r - 1. > uHigh.x) break;
    float gap = r - 1. - highAt(q / r, max(wide, s * .012)); least = min(least, gap / s); if (least < -WIDE) return 0.;
    s += max(gap * 1.35, s * .045 + uKm.x * .22);
  }
  return smoothstep(-WIDE, WIDE, least);
}`;

const DIG = `${BALL}${GROUND}
uniform sampler2D uMap, uLight; uniform float uVivid, uGrazing, uGlow, uAired, uPixel; uniform vec3 uGain, uShine; uniform vec4 uShineFrom; uniform vec2 uSteps, uFresh;
vec3 duskLight() { return inside > 0. ? vec3(2.2e-3, 1.0e-3, .85e-3) * exp(-inside * vec3(2.4, 4.6, 5.6)) * uAired : vec3(0.); }
void main() {
  // Everything is counted from the point of the line of sight that is closest to the middle of the Moon.
  vec3 o = uOff + uX * vQ.x + uY * vQ.y; toEye = -normalize(uFrom + o); vec3 along = -toEye, mid = o - along * dot(o, along); past = length(mid);
  float cover = clamp((1. - past) / max(fwidth(past), 1e-7) + .5, 0., 1.), eye = -dot(uFrom, along), top = 1. + uHigh.x, low = 1. + uHigh.y;
  // Where it would meet a smooth ball, and how much of it a pixel covers there.
  float s = -sqrt(max(0., 1. - past * past));
  if (uHigh.x > 0. && past < top && uPixel * (s - eye) * max(uPiece.z, uPiece.w) < 6.) {
    // Only over the piece, between the highest and the lowest of its ground. Everywhere else it is a smooth ball.
    vec2 at = onMap(mid), go = onMap(along), size = uPiece.x > 0. ? uPiece.xy : uBox.zw, a = (-size - at) / go, b = (size - at) / go;
    float over = sqrt(top * top - past * past), from = max(-over, max(min(a.x, b.x), min(a.y, b.y))), end = min(past < low ? -sqrt(low * low - past * past) : over, min(max(a.x, b.x), max(a.y, b.y)));
    if (from < end && (past > 1. || s > from)) {
      // Go down in steps, never so far that a slope could hide in between, and not much finer than the pixels.
      float t = from, least = 1e9, step_ = past > low ? (end - from) / uSteps.x : 0.; bool met = false;
      for (int i = 0; i < int(uSteps.x) + 8 && t < end; i++) {
        vec3 q = mid + along * t; float r = length(q); vec3 up = q / r; float px = uPixel * (t - eye), gap = r - 1. - highAt(up, px), down = -dot(along, up);
        if (gap < px * .2 && gap > -px) { met = true; break; }
        least = min(least, gap / px); float d = gap / max(down + .75 * sqrt(max(0., 1. - down * down)), .04); t += d < 0. ? d : max(d, step_);
      }
      if (met || (past < low && t < end)) { s = t; cover = 1.; } else if (past > 1.) { cover = max(cover, clamp(1. - least, 0., 1.)); s = min(s, 0.); } // a pixel that hardly missed a hill is half covered by it
    }
  }
  if (cover <= 0.) discard;
  vec3 spot = mid + along * s, up = normalize(spot), b = transpose(uTurn) * up; findOnMap(b);
  vec3 c = linear(readEven(uMap, mapAt, vec2(.8)).rgb); float gray = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(gray), c, uVivid) * uGain;
  float seen = max(dot(up, toEye), .05), wide = uPixel * (s - eye) / sqrt(seen), high = dot(up, uSun), front = dot(up, uUp); vec2 p = onMap(up), m = p / uKm.y;
  float there = front > 0. ? within(p) : 0., fresh = front > 0. ? dug(p, lods(wide).y).y : 0., light = 0.;
  vec3 plain = there < 1. ? uTurn * leaning(b, 0.) : up; // takes a while to look up, and on the piece its own heights know better
  // Close by we want the light on this very spot. From afar, the average over all the spots that a pixel covers.
  float far = front > 0. ? smoothstep(.9, 1.8, wide * max(uPiece.z, uPiece.w * .5)) * (1. - smoothstep(.93, .99, max(abs(m.x), abs(m.y)))) : 0.;
  if (far < 1.) {
    vec3 lean = leaningAt(up, plain, wide); float falls = max(0., dot(lean, uSun)), open = falls > 0. ? sunFrom(spot * (1. + 2e-6), uSun, wide, int(uSteps.y)) : 0.;
    light = mix(falls, 2. * falls / (falls + max(.05, dot(lean, toEye))), uGrazing) * open * mix(smoothstep(-.03, .035, high), 1., there);
  }
  if (far > 0.) {
    vec4 l = textureLod(uLight, m * .5 + .5, log2(max(wide / uKm.y * .5 * float(textureSize(uLight, 0).x), 1.))); float falls = l.r / max(l.g, 1e-3);
    light = mix(light, mix(falls, 2. * falls / (falls + seen), uGrazing) * l.g, far);
  }
  c *= mix(1., mix(uFresh.x, uFresh.y, smoothstep(.02, .14, gray)), fresh); // what lay below has not been out in the open yet, and is lighter
  c *= light * (sunlit(up) + duskLight()) + uShine * clamp((dot(up, uShineFrom.xyz) + uShineFrom.w) / (1. + uShineFrom.w), 0., 1.) + uGlow;
  color = vec4(film(c), 1.) * cover * uFade;
}`;

/** The light on the whole piece, seen from above: how much of it falls on the ground, and how much of the Sun shows there. */
const LIGHT_V = `out vec2 vQ; void main() { vQ = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vQ, 0., 1.); }`;
const LIGHT = `${BALL}${GROUND}
void main() {
  vec2 p = vQ * uKm.y; float far = 1. - dot(p, p); vec3 up = normalize(uEast * p.x + uNorth * p.y + uUp * sqrt(max(far, 0.))), b = transpose(uTurn) * up;
  findOnMap(b); vec3 plain = uTurn * leaning(b, 0.); if (far <= 0.) { color = vec4(0.); return; }
  float falls = max(0., dot(leaningAt(up, plain, 0.), uSun)), open = falls > 0. ? sunFrom(up * (1. + highAt(up, 0.) + 2e-6), uSun, 0., 44) * mix(smoothstep(-.03, .035, dot(up, uSun)), 1., within(p)) : 0.;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; // hides the steps between so few shades
  color = vec4(falls * open + grain / 1023., open, 0., 1.);
}`;

/** How many dots the light on the whole piece has, each way. */
const SHEETS = [512, 1024, 1536];
/** How far apart two directions are. */
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function digger(gl) {
  const dig = program(gl, BALL_V, DIG),
    lighting = program(gl, LIGHT_V, LIGHT),
    none = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, none);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let ground = null, // { map, half: [x, y] in radii, top, low in km, dots per radius }
    words = null, // { map, box, top, low, dots per radius }
    sheet = null; // the light on all of it: { map, frame, w, ground, words, sun, next, other }

  /** A picture of heights, with one number a dot or two, and all its smaller copies. */
  function upload(map, levels, [internal, format]) {
    gl.bindTexture(gl.TEXTURE_2D, map);
    levels.forEach(({ w, h, data }, i) => gl.texImage2D(gl.TEXTURE_2D, i, internal, w, h, 0, format, gl.FLOAT, data));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, levels.length - 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** What both programs want to know. */
  function common(ball, km) {
    const { frame } = api,
      apply = v => ball.turn.map(row => dot(row, v)),
      reach = words && !ground ? Math.max(words.box[2], words.box[3]) * 1.02 : ground ? Math.max(...ground.half) : 1;
    return {
      uGround: ground?.map ?? none,
      uWords: words?.map ?? none,
      uUp: apply(frame.up),
      uEast: apply(frame.east),
      uNorth: apply(frame.north),
      uPiece: [...(ground?.half ?? [0, 0]), ground?.dots ?? 0, words?.dots ?? 0],
      uBox: words?.box ?? [0, 0, 1e-9, 1e-9],
      uHigh: [((ground?.top ?? 0) + (words?.top ?? 0)) * km, ((ground?.low ?? 0) + (words?.low ?? 0)) * km],
      uKm: [km, reach],
    };
  }

  /** A picture for the light, with room for all its smaller copies. */
  function blank(w) {
    const map = gl.createTexture(),
      frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(w)) + 1, gl.RGB10_A2, w, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { map, frame };
  }
  /** How much ground the pixels of the picture cover: no less than the first of the two, and no more than the second. In radii. */
  function covered(f, ball, pixel) {
    const at = mul(ball.at, 1 / ball.radius),
      [w, h] = [f.px.w / f.px.ratio, f.px.h / f.px.ratio],
      corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => {
        const dir = f.ray(x, y),
          along = dot(dir, at),
          inside = along ** 2 - dot(at, at) + 1;
        return along > 0 && inside > 0 ? (along - Math.sqrt(inside)) / Math.max(inside, 0.0025) ** 0.25 : Infinity; // or it looks past the Moon
      });
    return [pixel * (Math.hypot(...at) - 1), pixel * Math.max(...corners)];
  }
  /**
   * Work out the light on the whole piece, for a picture whose pixels cover so much ground. That is a lot of work, so none of it is done if every pixel is small
   * enough to look at its own spot, and from far away a smaller sheet will do. In a film the Sun moves all the time. Then a new sheet is painted next to the one
   * in use, a quarter with every picture: nobody sees whether the light over there is a tenth of a second old, but everybody would see the picture halt.
   */
  function lightUp(ball, given, relief, [least, most]) {
    const dots = Math.max(ground?.dots ?? 0, (words?.dots ?? 0) / 2);
    if (most * dots < 0.9) return;
    const sun = [0, 1, 2].map(i => ball.turn.reduce((sum, row, j) => sum + row[i] * ball.sun[j], 0)),
      w = SHEETS.find(n => n > (3.2 * given.uKm[1]) / least) ?? SHEETS.at(-1),
      same = sheet && sheet.ground === ground && sheet.words === words && sheet.w === w,
      moved = same ? apart(sheet.sun, sun) : 2,
      all = moved > 0.06; // what there is would be wrong
    if (moved < 1e-4 && !sheet.next) return;
    if (sheet?.w !== w) {
      for (const { map, frame } of [sheet, sheet?.other].filter(Boolean)) {
        gl.deleteTexture(map);
        gl.deleteFramebuffer(frame);
      }
      sheet = { ...blank(w), w };
    }
    const next = (!all && sheet.next) || (sheet.next = { sun, row: 0 }),
      into = all ? sheet : (sheet.other ??= blank(w)),
      rows = all ? w : w / 4,
      before = gl.getParameter(gl.VIEWPORT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.frame);
    gl.viewport(0, 0, w, w);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, next.row, w, rows);
    gl.disable(gl.BLEND);
    lighting.use({ ...given, uSun: ball.turn.map(row => dot(row, next.sun)), uTurn: ball.turn, uRelief: relief.map, uSteep: relief.steep });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(...before);
    next.row += rows;
    if (next.row < w) return;
    gl.bindTexture(gl.TEXTURE_2D, into.map);
    gl.generateMipmap(gl.TEXTURE_2D);
    const { map, frame } = sheet;
    sheet = { ...into, w, ground, words, sun: next.sun, next: null, other: all ? sheet.other : { map, frame } };
  }

  const api = {
    /** Where the middle of the piece is, in the Moon's own axes, and which way east and north are there. */
    frame: { up: [1, 0, 0], east: [0, 1, 0], north: [0, 0, 1] },
    /** A piece of real ground: its heights and slopes, large and small, and half its size in radii of the Moon. Null for none. */
    lay(piece) {
      if (ground) gl.deleteTexture(ground.map);
      ground = piece && { map: gl.createTexture(), half: piece.half, top: piece.top, low: piece.low, dots: piece.levels[0].w / (2 * piece.half[0]) };
      if (ground) upload(ground.map, piece.levels, [gl.R16F, gl.RED]);
    },
    /** What is dug into it. `box` is where that is: its middle and half its size, in radii. */
    write(text) {
      if (words) gl.deleteTexture(words.map);
      words = text && { map: gl.createTexture(), box: text.box, top: text.top, low: text.low, dots: text.levels[0].w / (2 * text.box[2]) };
      if (words) upload(words.map, text.levels, [gl.RG16F, gl.RG]);
    },
    /** `fresh` is how much lighter the ground from below is than a dark plain and than the bright hills. */
    moon(f, ball, { map, relief, steep, gain, vivid, glow, shine, aired, fresh }, km) {
      const given = common(ball, km),
        { quality = 1 } = f,
        px = (2 * Math.tan((f.fov * Math.PI) / 360)) / f.px.h;
      if (ground || words) lightUp(ball, given, { map: relief ?? map, steep: relief ? steep : 0 }, covered(f, ball, px));
      dig.use({
        ...ballSetUp(f, ball, 1.01),
        ...given,
        uMap: map,
        uRelief: relief ?? map,
        uSteep: relief ? steep : 0,
        uLight: sheet?.map ?? none,
        uPixel: px,
        uSteps: [Math.round(20 + 28 * quality), Math.round(20 + 32 * quality)],
        uFresh: fresh,
        uGain: gain,
        uVivid: vivid,
        uGrazing: grazing((Math.acos(clamp(dot(ball.sun, unit(mul(ball.at, -1))), -1, 1)) * 180) / Math.PI),
        uGlow: glow,
        uShine: shine?.color ?? [0, 0, 0],
        uShineFrom: shine ? [...shine.from, shine.wide] : [0, 0, 1, 0],
        uAired: aired,
      });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
  return api;
}
const grazing = degrees => clamp(1 - 0.019 * degrees + 2.42e-4 * degrees ** 2 - 1.46e-6 * degrees ** 3);
