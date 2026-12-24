// A galaxy from its photo (see portraits.js): looked through along each line of sight, layer by layer.
import { dot, smooth, unit } from '../math.js';
import { program } from './core.js';
import { BALL, OUT, SQUASH } from '../portraits.js';

/** What both of these need: how far from the middle of the ball a line passes, how much of its light that gives, and how much of that comes from before the disk. */
const SHARED = `
uniform sampler2D uBall; uniform vec3 uHome; const float SQUASH = ${SQUASH}, BALL = ${BALL}, OUT = ${OUT.toFixed(2)};
vec4 ball(vec3 o, vec3 d) {
  vec3 oo = vec3(o.xy, o.z / SQUASH), dd = vec3(d.xy, d.z / SQUASH), hh = vec3(uHome.xy, uHome.z / SQUASH); float l2 = dot(dd, dd), t0 = -dot(oo, dd) / l2, s = length(oo + dd * t0);
  vec3 light = texture(uBall, vec2(clamp(s / BALL, 0., 1.) * 63. / 64. + .5 / 64., .5)).rgb; float cross_ = -(o.z + d.z * t0) * d.z / (d.z * d.z + 4e-4), l = cross_ * sqrt(l2);
  return vec4(light * light * step(s, BALL) * sqrt(dot(hh, hh) / l2), .5 + .5 * l / sqrt(l * l + s * s + .0016));
}
/** The dust that is everywhere, and does not stand out in the photo. */
uniform float uDusty; float haze(float r) { return uDusty * exp(-r / .55) * smoothstep(1.2, .8, r); }`;

const FLAT = `out vec2 vAt; void main() { vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }`;
/** Sorts the light of the photo into that of the disk, and dust. The red, green and blue of the result are light, and the fourth is dust, both as roots. */
const SORT = `in vec2 vAt; uniform sampler2D uPhoto, uDisk; uniform vec3 uSky; uniform vec2 uAt; uniform vec4 uBack; out vec4 color; ${SHARED}
void main() {
  vec2 q = vAt - uAt, p = vec2(q.x * uBack.x + q.y * uBack.y, q.x * uBack.z + q.y * uBack.w); float r = length(p);
  vec3 seen = max(texture(uPhoto, vAt).rgb - uSky, 0.) / (1. - uSky); seen *= seen;
  vec4 disk = texture(uDisk, p / OUT * .5 + .5); vec3 calm = disk.rgb * disk.rgb; vec4 b = ball(vec3(p, 0.) + uHome * 9., -uHome);
  const vec3 W = vec3(.3, .55, .15); float dark = clamp(dot(seen, W) / max(dot(calm + b.rgb, W), 1e-4), .03, 1.), base = haze(r);
  float dust = min(mix(4., .7, smoothstep(.3, .75, r)), base - 1.6 * log(min(1., dark * 1.13)) * disk.a * smoothstep(1.2, .9, r) * smoothstep(.002, .02, dot(calm + b.rgb, W))); // a little darker than usual is only the grain of the photo, and far out it is dark where there are no stars
  vec3 gone = exp(-dust * vec3(.75, 1., 1.35));
  vec3 left = max(seen - b.rgb * (b.a + (1. - b.a) * gone), 0.), half_ = .5 + .5 * gone, old = min(left / half_, calm / (.5 + .5 * exp(-base)) * 1.12), a = max(dust * vec3(.75, 1., 1.35) * .5, 1e-3), out_ = (1. - exp(-a)) / a, young = max(left - old * half_, 0.) / (out_ * out_); // that much of it comes out of a layer of dust twice as thick
  young = min(young, calm * 7. + .012); // the stars of our own Galaxy, which stand before it, don't belong in there
  color = vec4(sqrt(mix(calm, old + young, disk.a)) / 1.5, sqrt(dust) / 2.);
}`;

const V = `uniform vec4 uBox; out vec2 vAt; void main() { vAt = mix(uBox.xy, uBox.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1)); gl_Position = vec4(vAt, 0., 1.); }`;
const F = `in vec2 vAt; uniform mat3 uView, uAxes; uniform vec2 uLens, uShift, uAt, uAlong, uAcross; uniform vec3 uFrom; uniform sampler2D uSorted, uDisk;
uniform float uPixel, uGain, uFade, uSteps, uRound, uThick; out vec4 color; ${SHARED}
float asinh_(float x) { return sign(x) * log(abs(x) + sqrt(x * x + 1.)); }
void main() {
  vec3 o = uFrom, d = uAxes * normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)); const vec3 RED = vec3(.75, 1., 1.35);
  float dz = abs(d.z) < 1e-4 ? (d.z < 0. ? -1e-4 : 1e-4) : d.z, a = dot(d.xy, d.xy), b = dot(o.xy, d.xy), c = dot(o.xy, o.xy) - OUT * OUT * .9, h = b * b - a * c, ho = .032 * uThick, hd = .005 * uThick, top = ho * 5., lean = abs(uHome.z);
  vec4 round_ = ball(o, d); float t0 = -b / max(a, 1e-6); if (dot(o, d) > 0. && dot(o, o) > 1.) round_.rgb *= 0.;
  vec3 light = vec3(0.), left = vec3(1.); float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  if (h > 0.) {
    h = sqrt(h); vec2 side = vec2(-b - h, -b + h) / max(a, 1e-6), lid = (vec2(-top, top) * sign(dz) - o.z) / dz; float from = max(max(side.x, lid.x), 0.), to = min(side.y, lid.y);
    if (to > from) {
      float mid = -o.z / dz, thin = hd * 1.2 / abs(dz), flat_ = sqrt(a); vec2 ahead = flat_ > 1e-4 ? d.xy / flat_ : vec2(1., 0.), aside = vec2(-ahead.y, ahead.x); float u = asinh_((from - mid) / thin), v = asinh_((to - mid) / thin), each = (v - u) / uSteps;
      for (float i = 0.; i < uSteps; i++) {
        float s = u + (i + grain) * each, t = mid + thin * sinh(s), ds = thin * cosh(s) * each; vec3 p = o + d * t; float r = length(p.xy); vec2 at = uAt + uAlong * p.x + uAcross * p.y;
        vec4 calm = textureLod(uDisk, p.xy / OUT * .5 + .5, 0.); calm.rgb *= calm.rgb; float base = haze(r), fine = max(uRound, uPixel * t), blur = max(fine, ds * flat_ * .8); calm.rgb /= .5 + .5 * exp(-base);
        vec4 sharp = textureGrad(uSorted, at, (uAlong * ahead.x + uAcross * ahead.y) * blur, (uAlong * aside.x + uAcross * aside.y) * fine); vec2 e = min(at, 1. - at); float in_ = smoothstep(0., .06, min(e.x, e.y)); sharp.rgb = mix(calm.rgb, sharp.rgb * sharp.rgb * 2.25, in_); float dust = mix(base, sharp.a * sharp.a * 4., in_), end = smoothstep(OUT * .93, OUT * .7, r) * lean;
        vec3 old = min(sharp.rgb, calm.rgb * 1.12), young = sharp.rgb - old; float z = abs(p.z), so = 1. / cosh(min(z / ho, 9.)), sd = exp(-z / hd), sy = sd * sd / hd * ds;
        vec3 lit = (old * so * so / (2. * ho) * ds + young * sy) * end, lost = RED * dust * sd / (2. * hd) * ds * end, gone = exp(-lost);
        light += left * lit * (1. - gone) / max(lost, 1e-5); left *= gone;
      }
    }
  }
  light = round_.rgb * round_.a + light + left * round_.rgb * (1. - round_.a); light *= uGain;
  float most = max(light.r, max(light.g, light.b)); light *= 1. / pow(1. + pow(most, 3.), 1. / 3.); // nearly as it is, and softer toward white
  color = vec4(sqrt(light) + (grain - .5) / 255. * step(1e-5, most), 1. - dot(left, vec3(1. / 3.))) * uFade;
}`;

export function portraits(gl) {
  let sort = null,
    look = null;
  const small = (data, width, height) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  return {
    /** Get one ready: `photo` is its picture, w by h pixels, `read` what readPhoto said about it, and `frame` how it lies. */
    make(photo, w, h, read, frame, dusty) {
      sort ??= program(gl, FLAT, SORT);
      const disk = small(read.disk, Math.sqrt(read.disk.length / 4), Math.sqrt(read.disk.length / 4)),
        ball = small(read.ball, read.ball.length / 4, 1),
        sorted = gl.createTexture(),
        buffer = gl.createFramebuffer(),
        before = gl.getParameter(gl.VIEWPORT),
        [a, b] = frame.along,
        [c, d] = frame.across,
        whole = a * d - b * c;
      gl.bindTexture(gl.TEXTURE_2D, sorted);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sorted, 0);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      sort.use({ uPhoto: photo, uDisk: disk, uBall: ball, uSky: read.sky, uAt: frame.at, uBack: [d / whole, -c / whole, -b / whole, a / whole], uHome: frame.home, uDusty: dusty });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(buffer);
      gl.viewport(...before);
      gl.bindTexture(gl.TEXTURE_2D, sorted);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (gl.slant) gl.texParameterf(gl.TEXTURE_2D, gl.slant.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(6, gl.mostSlant));
      const u = { uSorted: sorted, uDisk: disk, uBall: ball, uAt: frame.at, uAlong: frame.along, uAcross: frame.across, uHome: frame.home, uDusty: dusty };
      return { u, coarse: 1 / Math.hypot(c * w, d * h), free: () => [sorted, disk, ball].forEach(t => gl.deleteTexture(t)) };
    },
    /**
     * `box` is the part of the picture that it covers, from corner to corner, each from -1 to 1. A photo shows less detail across a disk that leans than
     * along it. From our side that is as it should be, but from others every star cloud would look long, so there it is blurred until they are round.
     */
    draw(view, box, made, u) {
      look ??= program(gl, V, F);
      const cos = dot(unit(u.uFrom), made.u.uHome);
      look.use({ ...view, ...made.u, ...u, uBox: box, uRound: made.coarse * smooth(0.985, 0.85, cos) });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
  };
}
