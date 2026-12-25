// A photo of the night sky, laid over the sky at the very place that it shows, and its stars one by one, each cut out of it with its own light.
// What the photo has at a star and the same photo without stars doesn't, is the star.
import { program } from './core.js';
import { LENS } from './shared.js';
import { lookingAt } from '../plate.js';

/** The photo is bent over the sky in so many pieces, or a wide one would lie beside its stars. */
const ACROSS = 48,
  DOWN = 36;

const PAPER = {
  vertex: `layout(location=0) in vec3 aDir; layout(location=1) in vec2 aAt; ${LENS} out vec2 vAt; void main() { gl_Position = lens(aDir); vAt = aAt; }`,
  fragment: `in vec2 vAt; uniform sampler2D uPhoto, uPlate; uniform float uFade, uBare, uLight, uLift, uRatio; uniform vec2 uCut; out vec4 color;
void main() {
  vec3 bare = texture(uPlate, vAt).rgb, whole = bare + max(texture(uPhoto, vAt).rgb - bare, 0.) * uLift;
  // To the right of the line it is taken off. A soft shadow along the line makes it a sheet of paper.
  float past = (uCut.x - gl_FragCoord.x) / uRatio, on = uCut.y > 0. ? clamp(past + .5, 0., 1.) : 1.;
  color = (vec4(mix(whole, bare, uBare) * uLight, 1.) * on + vec4(0., 0., 0., .55 * exp(min(past, 0.) / 6.)) * (1. - on)) * uFade;
}`,
};

const GRAINS = {
  vertex: `layout(location=0) in vec2 aCorner; layout(location=1) in vec4 aStar; layout(location=2) in vec3 aWay; layout(location=3) in vec3 aPatch; layout(location=4) in float aOut;
uniform vec3 uEye; uniform vec4 uTurn; uniform vec2 uPixel, uSize; uniform float uYears, uFilm, uBig;
${LENS}
out vec2 vAt; out vec2 vCorner; out float vLight;
void main() {
  // Where the star is by then, seen from where we are by then. One whose distance nobody knows stays where it is.
  vec3 p = aStar.w > 0. ? aStar.xyz * aStar.w + aWay * uYears - uEye : aStar.xyz; float d = length(p);
  float near = aStar.w > 0. ? aStar.w / max(d, .01) : 1.;
  vec4 c = lens(p / d); float grow = clamp(pow(near, .55), .55, 7.);
  // In the film of its light it flares up as it sets out.
  float since = uFilm - aOut, lit = uFilm < 0. ? 1. : since < 0. ? 0. : smoothstep(0., .25, since) * (1. + 2.2 * exp(-since * 2.6)), flare = uFilm < 0. ? 0. : step(0., since) * exp(-since * 2.2);
  vLight = clamp(near * near, .012, 5.) * lit;
  float size = aPatch.z * uBig * grow * (1. + .9 * flare);
  gl_Position = c; gl_Position.xy += mat2(uTurn) * aCorner * size * uPixel * c.w;
  if (c.w <= 0.) gl_Position = vec4(2., 2., 2., 1.);
  vAt = aPatch.xy + vec2(aCorner.x, -aCorner.y) * aPatch.z / uSize; vCorner = aCorner;
}`,
  fragment: `in vec2 vAt, vCorner; in float vLight; uniform sampler2D uPhoto, uPlate; uniform float uFade, uLift; out vec4 color;
void main() {
  vec3 light = max(texture(uPhoto, vAt).rgb - texture(uPlate, vAt).rgb, 0.) * uLift;
  color = vec4(light * vLight * uFade * step(dot(vCorner, vCorner), 1.), 0.);
}`,
};

/** Nothing around the photo, for as long as nobody knows what is there. */
const DARK = {
  vertex: 'void main() { gl_Position = vec4(vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1., 0., 1.); }',
  fragment: 'uniform float uFade; out vec4 color; void main() { color = vec4(vec3(0.), uFade); }',
};

/** What a mark is a mark of. */
export const WORLD = 0,
  HOLE = 1,
  GALAXY = 2,
  LOOK = 3,
  QUASAR = 4,
  FOUND = 5,
  CRAFT = 6,
  NOTHING = 7; // just a name
const MARKS = {
  // A ring needs room. The last number of a star with planets is how far away the next one is that comes before it: where they stand close together, only
  // some of them are rings, and the others are dots, the fainter the closer. When somebody comes closer, the dots open.
  vertex: `layout(location=0) in vec3 aDir; layout(location=1) in vec4 aKind; uniform float uRatio, uZoom, uSpread; ${LENS} flat out vec4 vKind; flat out float vOpen; out float vWide;
void main() {
  gl_Position = lens(aDir); vKind = aKind; float room = aKind.w * uSpread, ring = 22. * uZoom; vOpen = smoothstep(.6, .95, room / ring);
  float size = aKind.x == 0. ? mix(3.6, ring, vOpen) : uZoom * (aKind.x == 1. ? 26. : aKind.x == 2. ? 5. + 7. * aKind.y : aKind.x == 3. ? 11. : aKind.x == 5. ? 20. : aKind.x == 6. ? 13. : 6.);
  if (aKind.x == 0.) vKind.w = clamp(room / 5., .16, 1.);
  vWide = size * uRatio; gl_PointSize = vWide;
}`,
  fragment: `flat in vec4 vKind; flat in float vOpen; in float vWide; uniform vec2 uCut; uniform float uFade, uTime, uRatio; out vec4 color;
void main() {
  vec2 p = (gl_PointCoord * 2. - 1.) * vec2(1., -1.); float r = length(p), px = 2. / vWide, a = 0.; vec3 c = vec3(1.);
  if (vKind.x == 0.) {
    // A star with planets: a ring with as many small worlds on it as are known, up to five.
    a = .5 * (1. - smoothstep(0., px * 1.2, abs(r - .66) - px * .15));
    for (float i = 0.; i < vKind.y; i++) { float t = uTime * (.55 - .07 * i) + vKind.z * 6.2832 + i * 6.2832 / vKind.y; a = max(a, 1. - smoothstep(0., px * 1.2, length(p - .66 * vec2(cos(t), sin(t))) - .15)); }
    a = mix(vKind.w * .8 * (1. - smoothstep(.4, 1., r)), a, vOpen); c = vec3(1., .86, .62);
  } else if (vKind.x == 1.) {
    a = 1. - smoothstep(0., px * 1.2, r - .62); c = vec3(smoothstep(.5 - px, .5 + px, r)) * vec3(1., .72, .5);
  } else if (vKind.x == 2.) {
    float t = vKind.z * 3.1416; vec2 q = mat2(cos(t), -sin(t), sin(t), cos(t)) * p; q.y /= .3 + .7 * vKind.w; a = .8 * (1. - smoothstep(0., 1., length(q))); c = vec3(.72, .84, 1.);
  } else if (vKind.x == 3.) {
    float e = max(abs(p.x), abs(p.y)); a = .8 * (1. - smoothstep(0., px * 1.2, abs(e - .74) - px * .3)); c = vKind.y > .5 ? vec3(1., .8, .45) : vec3(.62, .86, 1.);
  } else if (vKind.x == 5.) {
    // A dot was found: a ring closes around it, and stays.
    float t = uTime - vKind.y; a = smoothstep(0., .12, t) * (1. - smoothstep(0., px * 1.2, abs(r - mix(.95, .55, smoothstep(0., .5, t))) - px * .15)) * mix(1., .55, smoothstep(.3, 1.2, t));
  } else if (vKind.x == 6.) {
    float e = abs(p.x) + abs(p.y); a = 1. - smoothstep(0., px * 1.4, e - .86);
  } else { a = .7 * (1. - smoothstep(.2, 1., r)); c = vec3(1., .55, .75); }
  color = vec4(c, 1.) * a * uFade * smoothstep(-2., 26., (gl_FragCoord.x - uCut.x) / uRatio);
}`,
};

export function printPainter(gl) {
  const paper = program(gl, PAPER.vertex, PAPER.fragment),
    grains = program(gl, GRAINS.vertex, GRAINS.fragment),
    marks = program(gl, MARKS.vertex, MARKS.fragment),
    dark = program(gl, DARK.vertex, DARK.fragment);
  const picture = (source, w, h) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const list = (stride, parts, each) => {
    const vao = gl.createVertexArray(),
      buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let at = 0;
    for (const [place, size] of parts) {
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride * 4, at * 4);
      if (each) gl.vertexAttribDivisor(place, 1);
      at += size;
    }
    return { vao, buffer };
  };
  const sheet = new Uint16Array(ACROSS * DOWN * 6);
  for (let y = 0, n = 0; y < DOWN; y++)
    for (let x = 0; x < ACROSS; x++) {
      const a = y * (ACROSS + 1) + x,
        b = a + ACROSS + 1;
      sheet.set([a, a + 1, b, a + 1, b + 1, b], n);
      n += 6;
    }
  const corner = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corner);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.of(-1, -1, 1, -1, -1, 1, 1, 1), gl.STATIC_DRAW);

  return {
    /** Put a photo on the graphics card: { rgba, w, h }. Its place in the sky and its stars come later. */
    open({ rgba, w, h }) {
      const bent = list(5, [[0, 3], [1, 2]]),
        index = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sheet, gl.STATIC_DRAW);
      const stars = list(11, [[1, 4], [2, 3], [3, 3], [4, 1]], true);
      gl.bindBuffer(gl.ARRAY_BUFFER, corner);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      const photo = picture(new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.length), w, h);
      return { w, h, photo, plate: photo, bent, index, stars, many: 0, marks: list(7, [[0, 3], [1, 4]]), marked: 0, rings: list(7, [[0, 3], [1, 4]]), ringed: 0 };
    },
    /** Lay it where it belongs. `pose` as plate.js gives it. */
    lay(p, pose) {
      const data = new Float32Array((ACROSS + 1) * (DOWN + 1) * 5);
      let n = 0;
      for (let y = 0; y <= DOWN; y++)
        for (let x = 0; x <= ACROSS; x++, n += 5) data.set([...lookingAt(pose, (x / ACROSS) * p.w, (y / DOWN) * p.h), x / ACROSS, y / DOWN], n);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.bent.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    },
    /**
     * Its stars, and the photo without them. Eleven numbers a star: the way to it, how many light-years it is away (0 if nobody knows), how it
     * moves in a year, where its dot is in the photo and how far that reaches, in pixels, and when in the film its light sets out.
     */
    lift(p, plate, data) {
      if (p.plate !== p.photo) gl.deleteTexture(p.plate);
      p.plate = picture(new Uint8Array(plate.buffer, plate.byteOffset, plate.length), p.w, p.h);
      p.many = data.length / 11;
      gl.bindBuffer(gl.ARRAY_BUFFER, p.stars.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    },
    /** What the photo doesn't show. Seven numbers each: the way to it, what it is, and three more that depend on that. */
    mark(p, data) {
      p.marked = data.length / 7;
      gl.bindBuffer(gl.ARRAY_BUFFER, p.marks.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    },
    /** Cover up all that has been drawn so far. */
    dark(fade) {
      dark.use({ uFade: fade });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /**
     * `cut` is where the line is, in pixels of the screen from the left, or null. `bare` is 1 for the photo without its stars. `lift` is how much brighter
     * they are: in a photo that is shown small, a dot of two pixels would drown in the dark around it.
     */
    paper(view, p, { fade = 1, bare = 0, light = 1, lift = 1, cut = null, ratio = 1 }) {
      if (fade <= 0) return;
      paper.use({ ...view, uPhoto: p.photo, uPlate: p.plate, uFade: fade, uBare: bare, uLight: light, uLift: lift, uRatio: ratio, uCut: [cut ?? 0, cut === null ? 0 : 1] });
      gl.bindVertexArray(p.bent.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.index);
      gl.drawElements(gl.TRIANGLES, sheet.length, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
    },
    /** `eye` is where we are, in light-years from the Sun, `film` how far the film of their light is, or -1, and `big` how many of the screen's pixels one of the photo's is. */
    grains(view, p, { fade = 1, lift = 1, eye = [0, 0, 0], years = 0, film = -1, big, turn, px }) {
      if (fade <= 0 || !p.many) return;
      const c = Math.cos(turn),
        s = Math.sin(turn);
      grains.use({ ...view, uPhoto: p.photo, uPlate: p.plate, uFade: fade, uLift: lift, uEye: eye, uYears: years, uFilm: film, uBig: big, uTurn: [c, s, -s, c], uPixel: [2 / px.w, 2 / px.h], uSize: [p.w, p.h] });
      gl.bindVertexArray(p.stars.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.many);
      gl.bindVertexArray(null);
    },
    /** `spread` is how many CSS pixels there are to a radian. */
    marks(view, p, { fade = 1, cut = 0, zoom = 1, spread = 1000, ratio = 1, seconds = 0 }) {
      if (fade <= 0 || !p.marked) return;
      marks.use({ ...view, uFade: fade, uCut: [cut, 1], uZoom: zoom, uSpread: spread, uRatio: ratio, uTime: seconds });
      gl.bindVertexArray(p.marks.vao);
      gl.drawArrays(gl.POINTS, 0, p.marked);
      gl.bindVertexArray(null);
    },
    /** Rings around the dots that were found, given as the ways to them, each a little after the one before. */
    ring(p, dirs, apart) {
      p.ringed = dirs.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, p.rings.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dirs.flatMap((d, i) => [...d, FOUND, i * apart, 0, 0])), gl.STATIC_DRAW);
    },
    rings(view, p, { fade = 1, since, ratio = 1 }) {
      if (fade <= 0 || !p.ringed) return;
      marks.use({ ...view, uFade: fade, uCut: [-1e6, 1], uZoom: 1, uSpread: 1, uRatio: ratio, uTime: since });
      gl.bindVertexArray(p.rings.vao);
      gl.drawArrays(gl.POINTS, 0, p.ringed);
      gl.bindVertexArray(null);
    },
    close(p) {
      for (const t of new Set([p.photo, p.plate])) gl.deleteTexture(t);
      for (const { vao, buffer } of [p.bent, p.stars, p.marks, p.rings]) {
        gl.deleteVertexArray(vao);
        gl.deleteBuffer(buffer);
      }
      gl.deleteBuffer(p.index);
    },
  };
}
