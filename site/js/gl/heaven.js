// The night sky of another place, for someone who stands on the ground there. What is far away, our whole Galaxy above all, is painted once into a chart of the
// sky, and again only when we have moved. Then there is the light of a star cluster, whose stars are too many to tell apart. How an eye sees that, or a camera, and
// the air in front of it all, are worked out for each pixel.
import { program, texture } from './core.js';
import { AIR } from './shared.js';
import { MILKY_WAY } from './backdrop.js';
import { THROUGH } from './milkyway.js';

/** How many other galaxies there can be, and how many balls of light make up a cluster. */
export const SPOTS = 8,
  BALLS = 5;
/** Both are brightness 1 where the sky is as bright as at a good place on the Earth: 21 for each square second of arc. */
const CHART = `
uniform mat3 uChart; uniform float uRim; // across it, up along it, and the way to its middle, and how far from there it goes, in radians
vec2 onChart(vec3 d) { vec3 c = uChart * d; float far = length(c.xy); return far < 1e-7 ? vec2(0.) : c.xy / far * atan(far, c.z) / uRim; }
vec3 offChart(vec2 p) { float r = length(p), off = min(r * uRim, 3.14159265); return transpose(uChart) * vec3(p * (r < 1e-7 ? 0. : sin(off) / r), cos(off)); }`;
const CHART_V = `uniform vec4 uBox; out vec2 vAt; void main() { vAt = mix(uBox.xy, uBox.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1)); gl_Position = vec4(vAt, 0., 1.); }`;
const CHART_F = `in vec2 vAt; out vec4 color; ${CHART} ${THROUGH}
uniform mat3 uGalaxy; uniform vec3 uFrom; uniform float uFine, uSteps, uGain;
void main() {
  color = vec4(0.); if (length(vAt) * uRim > 3.1416) return;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec4 seen = through(uFrom, uGalaxy * offChart(vAt), uFine, uSteps, grain);
  if (seen.a >= 0.) color = vec4(seen.rgb * uGain, 1.);
}`;

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const F = `in vec2 vAt; out vec4 color;
uniform mat3 uView; uniform vec2 uLens, uShift; ${CHART} ${MILKY_WAY} ${AIR}
uniform sampler2D uFar; uniform float uFarther; // the chart, and how much of it to show
uniform vec4 uHome; // how much there is of the sky at home, in the photo of it, and how bright that is
uniform vec4 uEyes; // how much light is let in, how much of it goes unnoticed, how colorful faint light looks, and how far a camera has taken over from the eye
uniform vec4 uSpot[${SPOTS}], uLong[${SPOTS}]; uniform float uBright[${SPOTS}]; // other galaxies: the way there and how wide, along their long side and how flat, how bright in the middle
uniform vec4 uHeart; uniform vec3 uHue; uniform vec2 uBalls[${BALLS}]; // the way to the middle of a cluster, and how far that is. How wide each ball of its light is, and how much light it has
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
/** All that shines along a line of sight that begins inside or outside of those balls. */
float glow(vec3 d) {
  float ahead = dot(d, uHeart.xyz) * uHeart.w, sum = 0., past = max(0., uHeart.w * uHeart.w - ahead * ahead);
  for (int i = 0; i < ${BALLS}; i++) { if (uBalls[i].y <= 0.) continue; float q = uBalls[i].x * uBalls[i].x + past, v = ahead / sqrt(q + ahead * ahead); sum += uBalls[i].y * (.6666667 + v - v * v * v / 3.) / (q * q); }
  return sum;
}
vec3 others(vec3 d) {
  vec3 light = vec3(0.);
  for (int i = 0; i < ${SPOTS}; i++) {
    if (uBright[i] <= 0. || dot(d, uSpot[i].xyz) < 0.) continue;
    vec3 off = cross(uSpot[i].xyz, d); float along = dot(off, cross(uSpot[i].xyz, uLong[i].xyz)), across = dot(off, uLong[i].xyz) / uLong[i].w, r = sqrt(along * along + across * across) / uSpot[i].w;
    light += uBright[i] * vec3(1., .9, .78) * (exp(-r) + 6. * exp(-r * r * 40.));
  }
  return light;
}
/** So much light as an eye that is used to the dark sees it, on a screen. It is the curve that the photo of the sky at home follows. */
vec3 seen(vec3 light) {
  light *= uEyes.x; float y = dot(light, vec3(.25, .65, .10)), v = 1. - exp(-mix(.32, .25, uEyes.w) * pow(max(0., y - uEyes.y), mix(.8, .54, uEyes.w))); if (v <= 0.) return vec3(0.);
  vec3 hue = mix(mix(vec3(1.), light / max(y, 1e-6), uEyes.z), vec3(1., .96, .88), smoothstep(.5, 1., v) * .8); hue /= max(1., max(hue.r, max(hue.g, hue.b)) * v); return hue * v;
}
void main() {
  vec3 d = normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)), light = uHue * glow(d) + others(d);
  if (uFarther > 0.) { vec2 at = onChart(d); if (max(abs(at.x), abs(at.y)) < 1.) light += texture(uFar, at * .5 + .5).rgb * uFarther; }
  vec3 c = seen(light) * uHome.z; if (uHome.x > 0.) c += milkyWay(d, length(fwidth(d))) * uHome.y * uHome.x;
  c = mix(c, c * .8 + air(d), uZenith.w);
  color = vec4(c + (grain(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

export function heavens(gl) {
  let chart = null,
    all = null,
    dark = null, // for when there is no chart
    can = null; // what kind of picture this graphics card can paint into, one that counts far if it can
  const kinds = () => {
    if (can) return can;
    const far = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    return (can = far ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV]);
  };
  return {
    /** A square to paint a chart on. */
    sheet(size) {
      const map = gl.createTexture(),
        frame = gl.createFramebuffer(),
        [internal, format, type] = kinds();
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, size, size, 0, format, type, null);
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { size, map, frame };
    },
    drop(sheet) {
      gl.deleteTexture(sheet.map);
      gl.deleteFramebuffer(sheet.frame);
    },
    /** Paint a strip of it, from one height to another, each from 0 to 1. `u` says what there is to see: see scene/elsewhere.js. */
    paint({ size, frame }, u, from = 0, to = 1) {
      chart ??= program(gl, CHART_V, CHART_F);
      const [low, high] = [from, to].map(y => Math.round(y * size));
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, size, size);
      gl.disable(gl.BLEND);
      chart.use({ ...u, uFine: (2 * u.uRim) / size, uBox: [-1, (low / size) * 2 - 1, 1, (high / size) * 2 - 1] });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    /** The whole sky, with the air in front of it. `home` is what the photo of the sky at home needs, from the backdrop. */
    draw(f, home, u) {
      all ??= program(gl, V, F);
      dark ??= texture(gl, { data: new Uint8Array(4), width: 1, height: 1 }, { mip: false, format: [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE] });
      gl.viewport(0, 0, f.px.w, f.px.h);
      all.use({ ...f.view, ...home, uSun: f.sun, uZenith: [...f.zenith, f.ground], ...f.air, ...u, uFar: u.uFar ?? dark });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
  };
}
