// Two ways to see the same thing, on both sides of a line: Hubble's photo as it builds up from single dots of light, and what somebody's eyes make of it right in front of it. See ../eyes.js.
import { program } from './core.js';
import { DARKEST, REAL } from '../eyes.js';

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;

/**
 * uOnto turns a point of the screen into one of the photo, from 0 to 1. uLine is where the photo ends and the view begins, in the screen's own dots.
 *
 * The photo: uCells is how many cells it is cut into, coarser and finer ones, uCount how many particles of light have fallen into one of each on average where it is white, and uFiner how much the
 * finer ones count. uBig has the full-size photo as far as it is here, laid out like the screen, and uCloser says whether there is one.
 *
 * The view: uSpan is how many degrees a dot of the map of brightness is, uVeil what is in the way of the cells for the day and of those for the night, uFalls what share of a glance has gone by, uDay
 * how bright it is to the first ones, and uHue in which color.
 */
const F = `
in vec2 vAt; out vec4 color;
uniform mat3 uOnto; uniform sampler2D uPhoto, uLight, uBig; uniform float uLine, uEdge, uFade, uSpan, uFalls, uDay, uFiner, uSharp, uCloser; uniform int uLevels;
uniform vec2 uVeil, uCount; uniform vec4 uCells; uniform vec3 uHue;
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 shown(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); }

// Three numbers from 0 to 1 that look like chance, but are always the same for the same cell (pcg3d, Jarzynski and Olano 2020).
vec3 luck(uvec3 v) {
  v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return (vec3(v >> 8u) + .5) / 16777216.;
}
// How many have fallen into a cell, if there should be so many on average. The luck of a cell stays the same, so that as time goes by, there are only ever more.
float fallen(float most, float u) {
  if (most > 12.) {
    float t = sqrt(-2. * log(min(u, 1. - u))), z = t - (2.515517 + .802853 * t + .010328 * t * t) / (1. + 1.432788 * t + .189269 * t * t + .001308 * t * t * t);
    z = u < .5 ? -z : z; return max(0., most + z * sqrt(most) + (z * z - 1.) / 6.);
  }
  float p = exp(-most), sum = p, n = 0.;
  for (int i = 1; i < 40 && u > sum; i++) { p *= most / float(i); sum += p; n = float(i); }
  return n;
}
vec3 caught(vec2 at, vec2 cells, float count, uint which) {
  vec2 cell = floor(at * cells); vec3 u = luck(uvec3(cell, which));
  vec3 mean = linear(textureLod(uPhoto, (cell + .5) / cells, max(0., log2(float(textureSize(uPhoto, 0).x) / cells.x))).rgb) * count;
  return (vec3(fallen(mean.r, u.r), fallen(mean.g, u.g), fallen(mean.b, u.b)) - mean) / max(count, 1.);
}
vec3 photo(vec2 at) {
  vec3 all = linear(textureLod(uPhoto, at, uSharp).rgb);
  if (uCloser > 0.) { vec4 big = texelFetch(uBig, ivec2(gl_FragCoord.xy), 0); all = mix(all, linear(big.rgb / max(big.a, .004)), big.a); }
  vec3 c = all * min(1., uCount.x) + caught(at, uCells.xy, uCount.x, 1u);
  if (uFiner > 0.) c = mix(c, all * min(1., uCount.y) + caught(at, uCells.zw, uCount.y, 2u), uFiner);
  return shown(c);
}

// The map at one of its levels, without the edges of its dots.
float light(vec2 at, int level) {
  vec2 n = vec2(textureSize(uLight, level)), p = at * n - .5, i = floor(p), f = p - i, g = 1. - f, w0 = g * g * g / 6., w1 = 2. / 3. - f * f + .5 * f * f * f, w3 = f * f * f / 6., b = 1. - w0 - w1, a = w0 + w1,
    s = (i - .5 + w1 / a) / n, t = (i + 1.5 + w3 / b) / n; float l = float(level);
  return (textureLod(uLight, s, l).r * a.x + textureLod(uLight, vec2(t.x, s.y), l).r * b.x) * a.y + (textureLod(uLight, vec2(s.x, t.y), l).r * a.x + textureLod(uLight, t, l).r * b.x) * b.y;
}
// By what share a patch of so many square degrees has to differ from what is around it: justSeen() in ../eyes.js, for the cells of the day and those of the night.
vec2 justSeen(float degrees, vec2 b) {
  vec2 q = inversesqrt(sqrt(b)), little = max(6.505e-4 * q - 8.461e-4, 1.772e-4 * q + 7.167e-5), large = max(7.633e-3 * q - 7.174e-3, 2.72e-3), l = log2(b) * .30103,
    p = mix(mix(vec2(.6), .8861 + .4 * l, step(.193, b)), 1.146 - .0885 * l, step(3.4, b));
  return ${REAL.toFixed(2)} * pow(pow(little * little * 3282.806 / degrees, p) + pow(large, p), 1. / p);
}
vec3 view(vec2 at) {
  vec2 cells = vec2(uDay, 1.) * uFalls, seen, around;
  float wide = light(at, uLevels - 1), most = clamp(log2(6.1 / uSpan), 0., float(uLevels - 1)); int k = int(most);
  seen = wide * cells;
  around = mix(light(at, k), light(at, min(k + 1, uLevels - 1)), fract(most)) * cells + uVeil;
  // From large to small: if what is on one level and not on the next stands out enough for a patch of that size, this is what is seen. Otherwise it stays with the blurred view. Adding up only those
  // parts that stand out would leave rings around everything bright.
  for (int i = uLevels - 2; i >= 0; i--) {
    float here = light(at, i), size = 1.5 * uSpan * exp2(float(i)); vec2 b = max(wide * cells + uVeil, ${DARKEST.toExponential(1)}), more = (here - wide) * cells,
      g = clamp(abs(more) / (b * justSeen(size * size, b)) - .6, 0., 1.);
    seen = mix(seen, here * cells, g * g * (3. - 2. * g)); wide = here;
  }
  // How many steps brighter than nothing it looks, each as large as can just be seen. The screen shows them in the same way: what is just seen there is just seen here.
  vec2 steps = seen / (around * justSeen(6., around));
  float y = .003 * max(steps.x, steps.y); y /= 1. + .6 * y;
  return shown(y * mix(vec3(.93, 1., 1.07), uHue / dot(uHue, vec3(.2126, .7152, .0722)), clamp((steps.x - 2.) / 25., 0., 1.)));
}
void main() {
  vec3 p = uOnto * vec3(vAt, 1.); vec2 at = p.xy / p.z, off = max(-at, at - 1.) / fwidth(at);
  float in1 = clamp(.5 - max(off.x, off.y), 0., 1.), x = gl_FragCoord.x - uLine; vec3 c = vec3(0.);
  if (in1 > 0.) c = (x < 0. ? photo(clamp(at, 0., 1.)) : view(clamp(at, 0., 1.))) * in1;
  // The line itself. It throws a little shadow, like the words.
  if (uEdge > 0.) { float far = abs(x) / uEdge, tall = 1. - smoothstep(-.5, 1.5, off.y); c = mix(c * (1. - .45 * exp(-far * .5) * tall), vec3(1.), (1. - smoothstep(.35, 1., far)) * tall); }
  color = vec4(c + (luck(uvec3(gl_FragCoord.xy, 3u)).x - .5) / 255., 1.) * uFade;
}`;

/** A picture of both sides. `keep` puts the map of brightness on the graphics card, with all its smaller copies (see smaller() in ../eyes.js). */
export function facing(gl) {
  const p = program(gl, V, F);
  return {
    keep(levels) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      levels.forEach(({ w, h, data }, i) => gl.texImage2D(gl.TEXTURE_2D, i, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, data));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, levels.length - 1);
      for (const way of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, way, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
      return t;
    },
    draw(values) {
      p.use(values);
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
