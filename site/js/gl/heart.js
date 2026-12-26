// Pulsars: all of them as dots that flash, and one from close by, with its beam, which winds up into a spiral because light needs time to get away.
import { program } from './core.js';
import { LENS } from './shared.js';

const DOTS_V = `${LENS}
layout(location=0) in vec3 aAt; layout(location=1) in float aLight; uniform vec3 uEye, uHue; uniform float uPx, uFade; out vec4 vC;
void main() { gl_Position = lens(aAt - uEye); float grow = 2.2 + 5. * aLight; gl_PointSize = grow * uPx; vC = vec4(uHue, clamp(aLight * 1.6, 0., 1.) * uFade); if (aLight <= .004) gl_Position = vec4(2., 2., 0., 1.); }`;
const DOTS_F = `in vec4 vC; out vec4 color; void main() { vec2 p = gl_PointCoord * 2. - 1.; float a = exp(-3.6 * dot(p, p)) - .027; if (a <= 0.) discard; color = vec4(mix(vC.rgb, vec3(1.), a * a * .7) * a * vC.a, 0.); }`;

const WHOLE = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
/** Places are in kilometers from the middle of the star, along its own axes: the third is the one that it turns around. */
const STAR = `in vec2 vAt; out vec4 color; uniform mat3 uView, uAxes; uniform vec2 uLens, uShift;
uniform vec3 uEye; uniform float uAway, uTurn, uApart, uLean, uWide, uFine, uFade, uR, uSeen; // how far we are, how far it has turned, from one beat to the next, how its beam leans, how wide that is, and a pixel, in radians
const float PI = 3.14159265;
float hill(float x) { return exp(-x * x); }
/** The beam close to the star is a straight cone. How much of it a line of sight goes through. */
float beam(vec3 o, vec3 d, vec3 m) {
  float b = dot(d, m), sine = max(1. - b * b, 1e-4), od = dot(o, d), om = dot(o, m), r = (om - b * od) / sine, k = b * r - od; if (r < uR || k < 0.) return 0.;
  float off = length(o + d * k - m * r), w = uR * .05 + (r - uR * .9) * uWide; return hill(off / w) * min(4., 9. * uWide * uAway / (r + uAway * .12)) * .3 * (1. - smoothstep(uApart * .02, uApart * .06, r)) / sqrt(sine);
}
/** Farther out it is wound up. It lies on a cone around the axis, so look where the line of sight meets that. */
float wound(vec3 o, vec3 d, float side, float turn) {
  float c = side * cos(uLean), a = d.z * d.z - c * c, b = o.z * d.z - c * c * dot(o, d), e = o.z * o.z - c * c * dot(o, o), h = b * b - a * e, sum = 0.; if (h < 0.) return 0.;
  h = sqrt(h); float s = sin(uLean), w = uWide / s / (2. * PI);
  for (int i = 0; i < 2; i++) {
    float k = (-b + (i == 0 ? h : -h)) / a; vec3 p = o + d * k; if (k <= 0. || p.z * c < 0.) continue;
    float r = length(p), q = atan(p.y, p.x) / (2. * PI) + r / uApart - turn; vec3 n = normalize(vec3(p.xy / max(length(p.xy), 1e-6) * c, -s * side));
    float slant = max(abs(dot(n, d)), .06), foot = uFine * k / slant, blur = foot / uApart + foot / (6.3 * r * s + 1e-6), wide = sqrt(w * w + blur * blur * .3); q -= round(q);
    float g = mix(hill(q / wide) * w / wide, w * 1.77, smoothstep(.35, .9, blur)); sum += g * min(1.6, .55 * pow(uAway / r, .8)) * smoothstep(uApart * .02, uApart * .06, r) / (.4 + slant);
  }
  return sum;
}
void main() {
  vec3 d = uAxes * normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)), o = uEye; float t = uTurn * 2. * PI; vec3 m = vec3(sin(uLean) * cos(t), sin(uLean) * sin(t), cos(uLean));
  float od = dot(o, d), b = length(o - d * od), size = uSeen, edge = uFine * uAway; vec3 light = vec3(0.); float cover = 0.;
  if (od < 0. && b < size + edge) {
    // Its gravity bends the light, so that one sees more than half of it
    float up = sqrt(max(0., 1. - min(1., b / size) * min(1., b / size))), around = 1. - (1. - up) / (1. - .3446); vec3 to = -d, side = (o - d * od) / max(b, 1e-5), n = around * to + sqrt(max(0., 1. - around * around)) * side;
    float c = dot(n, m), warm = pow(4. * c * c / (1. + 3. * c * c), .25), spot = hill(acos(min(abs(c), 1.)) / .13);
    cover = 1. - smoothstep(size - edge, size + edge, b); light = (vec3(.36, .52, .86) * (.32 + .68 * warm) * (.5 + .5 * up) + vec3(.9, .95, 1.) * spot) * cover;
  }
  light += vec3(.35, .5, .9) * .5 * exp(-max(0., b - size) / (size * .55)) * (1. - cover) * step(od, 0.) * (1. - cover);
  float ours = beam(o, d, m) + wound(o, d, 1., uTurn), other = beam(o, d, -m) + wound(o, d, -1., uTurn + .5);
  vec3 glow = vec3(.62, .8, 1.) * (ours + .4 * other); light = light + glow * (1. - cover * .55); light = 1. - exp(-1.5 * light);
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); color = vec4(light + (grain - .5) / 255., cover) * uFade;
}`;

export function pulsars(gl) {
  let dark = null,
    dots = null,
    star = null,
    vao = null,
    lights = null,
    many = 0;
  return {
    /** Darken whatever was there before. */
    shade(fade) {
      dark ??= program(gl, WHOLE, 'in vec2 vAt; out vec4 color; uniform float uFade; void main() { color = vec4(0., 0., 0., uFade); }');
      dark.use({ uFade: fade });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
    /** Remember where they are: three numbers for each. */
    keep(places) {
      vao ??= gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, places, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, (lights = gl.createBuffer()));
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      many = places.length / 3;
    },
    /** `light` says for each of them how bright it is right now. */
    dots(view, light, u) {
      dots ??= program(gl, DOTS_V, DOTS_F);
      gl.bindBuffer(gl.ARRAY_BUFFER, lights);
      gl.bufferData(gl.ARRAY_BUFFER, light, gl.DYNAMIC_DRAW);
      dots.use({ ...view, ...u });
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.POINTS, 0, many);
      gl.bindVertexArray(null);
    },
    star(view, u) {
      star ??= program(gl, WHOLE, STAR);
      star.use({ ...view, ...u });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    },
  };
}
