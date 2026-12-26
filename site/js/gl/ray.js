// A photo on its way: first a thread of dots that fly one after the other, then the same thread with its lines laid out flat, and at both ends the photo as it leaves and as it comes in.
import { program, texture } from './core.js';
import { LENS } from './shared.js';

const SIDE = 800;

/**
 * `vDots` is how many dots flew ahead of a point of the ray, counted from number `uBase`, and where that point is across it, from -1 to 1. `vThread` is how many times as wide as the thread the ray is there, and how far
 * it is laid out, from 0 to 1.
 */
const RAY = {
  vertex: `layout(location=0) in vec3 aAt; layout(location=1) in vec3 aAcross; layout(location=2) in vec2 aDots; layout(location=3) in vec2 aThread; ${LENS}
out vec3 vAt; out vec2 vDots, vThread;
void main() { vAt = aAt + aAcross * aDots.y; vDots = aDots; vThread = aThread; gl_Position = lens(vAt); }`,
  fragment: `in vec3 vAt; in vec2 vDots, vThread; out vec4 color;
uniform sampler2D uPhoto; uniform vec4 uHides; uniform vec3 uWay, uTint; uniform float uBase, uStep, uFade, uFlat, uBeads, uBits, uGlow;
float grayAt(float n, float lod) { float i = clamp(floor(n), 0., ${SIDE * SIDE}. - 1.), row = floor(i / ${SIDE}.); return textureLod(uPhoto, vec2(i - row * ${SIDE}. + .5, row + .5) / ${SIDE}., lod).r; }
void main() {
  float d = vDots.x, n = uBase + d, x = vDots.y, wide = max(fwidth(d), 1e-6), u = x * .5 + .5, line = n / ${SIDE}. - u;
  vec2 at = vec2(u, line / ${SIDE}.), ax = dFdx(at), ay = dFdy(at);
  float thick = fwidth(line), edge = fwidth(x);
  // Nothing gets through the Earth. What is behind it can't be seen, and what has flown on beyond it lies in its shade.
  vec3 c = uHides.xyz, v = normalize(vAt), q = vAt - c; float r = uHides.w, on = dot(q, uWay), far = length(q - uWay * on), soft = max(fwidth(far), r * .012);
  float t = dot(c, v), off = dot(c, c) - t * t, shade = r > 0. && on > 0. ? smoothstep(r - soft, r + soft, far) : 1.;
  if (n < 0. || n > ${SIDE * SIDE}. || (r > 0. && t > 0. && off < r * r && length(vAt) > t - sqrt(r * r - off))) discard;
  // As they really fly: one dot after the other, with a gap between them for as long as one can make them out, and within each dot its eight bits.
  float one = grayAt(uBase + floor(d), log2(max(max(wide, uStep), 1.))), part = fract(d), gap = 0., bit = 1.;
  if (wide < .3) {
    gap = uBeads * (1. - smoothstep(.6, 2., min(part, 1. - part) / wide)) * smoothstep(.3, .12, wide);
    if (uBits > 0. && wide < .05) {
      float b = part * 8., place = floor(b), byte = floor(one * 255. + .5), side = min(fract(b), 1. - fract(b)) / (wide * 8.);
      float set = mod(floor(byte / exp2(7. - place)), 2.);
      bit = mix(1., mix(.34, 1.06, set) * mix(.8, 1., smoothstep(.4, 1.6, side)), uBits * smoothstep(.05, .02, wide));
    }
  }
  float y = x * vThread.x, body = mix(exp(-y * y * 9.) + .22 * exp(-y * y * 2.2) * smoothstep(1., .5, abs(y)), smoothstep(1., .62, abs(x)), uFlat);
  float shine = (.2 + .8 * one) * bit * (1. - .8 * gap) * body;
  vec4 thread = vec4(uTint * shine * uGlow, shine * .55 * uFlat);
  // And laid out flat, line under line. Up close every line has an edge.
  float row = floor(line), here = step(0., line) * step(line, ${SIDE}.);
  float light = textureGrad(uPhoto, vec2(u, mix((row + .5) / ${SIDE}., at.y, smoothstep(.25, .7, thick))), ax, ay).r;
  float rim = min(line - row, 1. - line + row) / max(thick, 1e-6);
  light *= 1. - .42 * (1. - smoothstep(.4, 1.5, rim)) * smoothstep(.26, .1, thick);
  float cut = smoothstep(1., 1. - 1.5 * edge, abs(x)) * here;
  vec4 sheet = vec4(vec3(light) * mix(uTint, vec3(1.), .86), 1.) * cut;
  color = mix(thread, sheet, vThread.y) * uFade * shade;
}`,
};

/** The photo itself, upright before us. `uDots` of its dots are here. With `uLeaves` it is the other way around: those have left. */
const PRINT = {
  vertex: `uniform vec4 uBox; uniform vec2 uPage; uniform float uRim; out vec2 vAt;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = uBox.xy + mix(vec2(-uRim), uBox.zw + uRim, c); vAt = (p - uBox.xy) / uBox.zw; gl_Position = vec4(p.x / uPage.x * 2. - 1., 1. - p.y / uPage.y * 2., 0., 1.); }`,
  fragment: `in vec2 vAt; out vec4 color;
uniform sampler2D uPhoto; uniform vec4 uBox; uniform float uDots, uLeaves, uFade, uHand, uRim;
void main() {
  vec2 px = fwidth(vAt), out2 = max(max(-vAt, vAt - 1.), 0.) * uBox.zw; float away = length(out2);
  float inside = step(away, 0.), light = texture(uPhoto, vAt).r;
  float line = floor(uDots / ${SIDE}.), along = (uDots - line * ${SIDE}.) / ${SIDE}., rows = vAt.y * ${SIDE}. - line;
  // How much of this pixel is above the line that is being written, and how much is on it and written already
  float tall = px.y * ${SIDE}., before = clamp(.5 - rows / tall, 0., 1.), on = clamp(1. - abs(rows - .5) / max(tall, 1.), 0., 1.) * step(vAt.x, along);
  float done = max(before, on), there = mix(done, 1. - done, uLeaves);
  vec4 dark = vec4(vec3(.035), .72), whole = vec4(vec3(light), 1.);
  color = mix(mix(dark, vec4(vec3(light) * .16 + .02, .8), uLeaves), whole, there) * inside;
  // Where it is being written
  float busy = uHand * step(.5, uDots) * step(uDots, ${SIDE * SIDE}. - .5);
  vec2 hand = (vAt - vec2(along, (line + .5) / ${SIDE}.)) * uBox.zw;
  float glow = busy * (exp(-hand.y * hand.y / 1.6) * smoothstep(1.5, 0., max(hand.x, 0.)) * .55 * step(vAt.x, along + px.x) + exp(-dot(hand, hand) / 9.)) * step(-1.5 / uBox.z, vAt.x);
  color += vec4(vec3(1., .71, .18) * glow, glow * .5);
  float frame = smoothstep(1.6, .7, abs(away - .8)) * (1. - inside);
  color = mix(color, vec4(vec3(.62), 1.) * .62, frame) + vec4(0., 0., 0., .5 * exp(-away / 9.)) * (1. - inside) * (1. - frame);
  color *= uFade;
}`,
};

export function rays(gl) {
  let ray = null,
    print = null,
    set = null,
    points = null,
    order = null,
    shape = '';
  const layer = {
    /** A photo for the graphics card: a gray value for each of its dots. */
    load: gray => texture(gl, { data: gray, width: SIDE, height: SIDE }, { format: [gl.R8, gl.RED, gl.UNSIGNED_BYTE] }),
    drop: t => t && gl.deleteTexture(t),
    /**
     * The ray: `rungs` of points across it, `wide` in each, and for each point its middle (from the eye, in drawing units), how far it reaches to the right, how many dots flew ahead of it, where it is across, how many
     * times as wide as the thread it is there, and how far it is laid out. `step` is how many dots go by from one picture to the next.
     */
    draw(f, { data, rungs, wide, base = 0, photo, hides, way, tint, fade, step = 0, flat = 0, beads = 1, bits = 0, glow = 1 }) {
      if (rungs < 2) return;
      if (!ray) {
        ray = program(gl, RAY.vertex, RAY.fragment);
        set = gl.createVertexArray();
        points = gl.createBuffer();
        order = gl.createBuffer();
        gl.bindVertexArray(set);
        gl.bindBuffer(gl.ARRAY_BUFFER, points);
        [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 2, 32]].forEach(([at, n, from]) => (gl.enableVertexAttribArray(at), gl.vertexAttribPointer(at, n, gl.FLOAT, false, 40, from))); // prettier-ignore
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
      }
      gl.bindVertexArray(set);
      if (shape !== `${rungs}/${wide}`) {
        const list = [];
        for (let i = 0; i < rungs - 1; i++) for (let j = 0; j < wide - 1; j++) list.push(...[0, 1, wide, wide, 1, wide + 1].map(k => i * wide + j + k));
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STREAM_DRAW);
        shape = `${rungs}/${wide}`;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
      ray.use({ ...f.view, uPhoto: photo, uBase: base, uHides: hides ?? [0, 0, 0, 0], uWay: way, uTint: tint, uFade: fade, uStep: step, uFlat: flat, uBeads: beads, uBits: bits, uGlow: glow });
      gl.drawElements(gl.TRIANGLES, (rungs - 1) * (wide - 1) * 6, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
    },
    /** The photo upright, `size` CSS pixels wide, with its upper left corner at `x`, `y`. */
    print(f, { x, y, size, photo, dots, leaves = 0, fade = 1, hand = 1 }) {
      print ??= program(gl, PRINT.vertex, PRINT.fragment);
      const { w, h, ratio } = f.px;
      print.use({ uBox: [x, y, size, size], uPage: [w / ratio, h / ratio], uRim: 24, uPhoto: photo, uDots: dots, uLeaves: leaves, uFade: fade, uHand: hand });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
  };
  return layer;
}
