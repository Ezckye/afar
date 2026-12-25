// Points and lines: stars, satellites, signals, orbits, glows.
import { program } from './core.js';
import { LENS, BEHIND, BLUER } from './shared.js';
import { SHOWN } from '../holes.js';

const STAR_V = `${LENS}${BEHIND}
layout(location=0) in vec3 aDir; layout(location=1) in vec4 aLook; layout(location=2) in float aFar; layout(location=3) in vec3 aWay;
uniform float uPx, uZoom, uFade, uTwinkle, uTime, uYears; uniform vec3 uEye; uniform vec2 uFaint, uLight; uniform vec4 uSkip; uniform float uLeast; out vec3 vC; out float vCore;
// The way to the middle of a black hole, and which picture of each star to draw: 0 if there is no hole, 1 for the star itself, and 2 for the one whose light went
// around the far side. uBent is what starsThrough has found, and uFall the energy and the speed of whoever looks. See holes.js.
uniform vec4 uHole, uMate; uniform sampler2D uBent; uniform vec2 uFall; ${BLUER}
void main() {
  // aFar is how far it is from the Sun, in light-years, if we know that. Then it moves and brightens as we fly past, and wanders off with the years.
  vec3 to = aFar > 0. ? aDir * aFar + aWay * uYears - uEye : aDir; float away = length(to), seen = aLook.w; vec3 dir = to / away;
  if (aFar > 0.) { // up to uFaint.x away, faint ones are lifted toward the brightness uFaint.y
    seen += 2.17147 * log(away / aFar); if (uFaint.x > 0.) seen = min(seen, mix(uFaint.y + (seen - uFaint.y) * .3, seen, smoothstep(.4, 1., away / uFaint.x)));
  }
  // Some light is on its way out from the Sun, and has come uLight.x light-years. It wakes the stars that it gets to, and the others wait in the dark.
  vec3 hue = aLook.rgb;
  if (uHole.w > 0.) {
    if (uMate.w < 1. && dot(dir, uMate.xyz) > uMate.w) seen += 60.; // behind the star next to the hole
    float along = dot(dir, uHole.xyz); vec3 x = dir - uHole.xyz * along; float n = max(length(x), 1e-6), turn = atan(n, -along); x /= n; if (uHole.w > 1.5) { turn = 6.2831853 - turn; x = -x; }
    float at = turn * ${(SHOWN / 2 / Math.PI).toFixed(5)} - .5; int i = int(clamp(floor(at), 0., ${(SHOWN - 2).toFixed(1)})); vec2 bent = mix(texelFetch(uBent, ivec2(i, 0), 0).rg, texelFetch(uBent, ivec2(i + 1, 0), 0).rg, clamp(at - float(i), 0., 1.));
    vec3 more = bluer(1. / max(uFall.x - uFall.y * cos(bent.x), .05)); dir = uHole.xyz * cos(bent.x) + x * sin(bent.x); seen -= 1.0857 * log(clamp(bent.y, 1e-6, 90.) * more.g); hue *= more / more.g;
  }
  float past = uLight.x - aFar, reached = uLight.y > 0. && aFar > 0. ? step(0., past) : 1., fresh = uLight.y > 0. ? reached * exp(-max(past, 0.) / uLight.y) : 0.;
  if (uLight.y > 0.) seen += mix(.8, -1.6, reached) - fresh * 2.4;
  hue *= 1. - smoothstep(uLeast - .3, uLeast + .3, seen); // fainter ones are left out, whatever lens there is
  // Every step of brightness is two and a half times the light. Faint stars get dimmer, bright ones get bigger.
  float mag = max(seen - uZoom, -2.2), light = pow(10., -.4 * (mag - 4.5)), core = clamp(.70 * pow(light, .19), .80, 3.), reach = clamp(2.5 * pow(light, .47), core * 1.7 + .5, 30.);
  float shimmer = 1. - uTwinkle * .35 * (.5 + .5 * sin(uTime * (5. + 6. * fract(aDir.x * 71.)) + aDir.y * 900.));
  vC = mix(vec3(dot(hue, vec3(.33))), hue, 1.25) * min(1., pow(light, .56) * 1.1) * uFade * shimmer * mix(.6, 1., reached); vCore = core / reach;
  vec4 p = lens(dir); gl_Position = hidden(dir * 1e6) || max(vC.r, max(vC.g, vC.b)) < .012 || any(equal(uSkip, vec4(gl_VertexID))) ? vec4(2., 2., 0., 1.) : p; gl_PointSize = 2. * reach * uPx;
}`;
/** How many numbers each star has: direction, color, brightness, distance, and how it moves. */
const WIDE = 11,
  MOST = 160, // that drawMoving can take at once
  NOBODY = [-1, -1, -1, -1],
  ALL = 1e3, // however faint
  NO_LIGHT = [0, 0],
  NO_HOLE = [0, 0, 1, 0];
const STAR_F = `in vec3 vC; in float vCore; out vec4 color;
void main() {
  float r = length(gl_PointCoord * 2. - 1.); if (r > 1.) discard;
  float disc = exp(-pow(r / vCore, 2.) * 1.6), glow = pow(1. - r, 3.2) * .40 * (1. - vCore); vec3 c = mix(vC, vec3(max(vC.r, max(vC.g, vC.b))), disc * .55);
  color = vec4(c * disc + vC * glow, 0.);
}`;

const SAT_V = `${LENS}${BEHIND}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aV; layout(location=2) in vec3 aQ; layout(location=3) in vec3 aW; layout(location=4) in vec4 aLook; layout(location=5) in float aBorn;
uniform mat3 uTurn; uniform vec3 uCentre, uSun; uniform float uT, uStep, uPx, uFade, uSize, uScale, uEarth, uDark; uniform float uShow[9], uBold; uniform vec2 uYears; out vec3 vC; out float vA;
void main() {
  gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vA = 0.; vC = aLook.rgb; int kind = int(aLook.a + .5);
  float show = uShow[kind], age = uYears.x - aBorn; if (show <= 0. || age < 0. || dot(aP, aP) < 1.) return;
  float t = uT, u = t * t, w = u * t; vec3 p = aP * (2. * w - 3. * u + 1.) + aV * uStep * (w - 2. * u + t) + aQ * (3. * u - 2. * w) + aW * uStep * (w - u);
  vec3 at = uCentre + uTurn * p; if (hidden(at)) return;
  vec3 out1 = uTurn * p; float along = dot(out1, uSun), shade = along < 0. && length(out1 - uSun * along) < uEarth ? uDark : 1.; // is it in Earth's shadow?
  gl_Position = lens(at); float near = clamp(9000. * uScale / length(at), .35, 2.); gl_PointSize = (kind == 8 ? 6. : kind == 0 ? 4.2 : mix(1.7 + near * uSize, 5.5, uBold)) * uPx;
  vC *= mix(vec3(.62, .72, 1.), vec3(1.), shade); vA = uFade * show * shade * (kind == 8 || kind == 0 ? 1. : mix(mix(.55, .95, near * .5), 1., uBold));
  float fresh = uYears.y > 0. ? exp(-age / uYears.y) : 0.; if (fresh > .01) { vC = mix(vC, vec3(1.), fresh); vA = mix(vA, uFade * show, fresh); gl_PointSize *= 1. + 1.6 * fresh; } // just launched
}`;
const SAT_F = `in vec3 vC; in float vA; out vec4 color; void main() { float r = length(gl_PointCoord - .5) * 2., a = (1. - smoothstep(.55, 1., r)) * vA; if (a < .01) discard; color = vec4(vC * a, a * .5); }`;

const LINE_V = `${LENS}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aColor; layout(location=3) in vec4 aStyle;
uniform vec2 uSizePx; out vec4 vC; out vec4 vAt; out float vS, vAcross; flat out vec2 vStyle;
void main() {
  vec4 a = lens(aA.xyz), b = lens(aB.xyz); float e = 1e-3, end = float(gl_VertexID >> 1), side = float(gl_VertexID & 1) * 2. - 1.;
  gl_Position = vec4(2., 2., 0., 1.); vC = aColor; vAt = vec4(0., 0., 0., 1.); vS = 0.; vAcross = side; vStyle = aStyle.yz; if (a.w < e && b.w < e) return;
  float ta = 0., tb = 1.; if (a.w < e) ta = (e - a.w) / (b.w - a.w); if (b.w < e) tb = (e - a.w) / (b.w - a.w); vec4 A = mix(a, b, ta), B = mix(a, b, tb);
  vec2 pa = A.xy / A.w * uSizePx * .5, pb = B.xy / B.w * uSizePx * .5, d = pb - pa; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.);
  float t = mix(ta, tb, end), wide = aStyle.x * .5 + .75; vec2 p = (end < .5 ? pa : pb) + vec2(-d.y, d.x) * side * wide;
  vS = mix(aA.w, aB.w, t); vAt = vec4(mix(aA.xyz, aB.xyz, t), 1.) / (end < .5 ? A.w : B.w); vAcross = side * wide; vC = aColor; gl_Position = vec4(p / (uSizePx * .5), 0., 1.);
}`;
// Style x is width; y is what kind of line; z is its half width, for soft edges.
const LINE_F = `${BEHIND}
in vec4 vC; in vec4 vAt; in float vS, vAcross; flat in vec2 vStyle; out vec4 color;
void main() {
  if (hidden(vAt.xyz / vAt.w)) discard; float a = vC.a * (1. - smoothstep(vStyle.y - .6, vStyle.y + .7, abs(vAcross))); vec3 c = vC.rgb;
  if (vStyle.x > 1.5) a *= step(fract(vS), .55);                                             // dashes
  else if (vStyle.x > .5) { float f = fract(vS); a *= .20 + .80 * smoothstep(.55, .97, f) * (1. - smoothstep(.985, 1., f)); c = mix(c, vec3(1.), smoothstep(.90, .99, f) * .6); } // a signal, brightest at its head
  if (a < .004) discard; color = vec4(c * a, a);
}`;

const GLOW_V = `${LENS} uniform vec3 uCentre; uniform float uRadius, uWide; out vec2 vP; void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; float d = length(uCentre); vec3 f = uCentre / d, r = normalize(cross(f, abs(f.z) > .95 ? vec3(1., 0., 0.) : vec3(0., 0., 1.))), u = cross(r, f);
  float rim = uRadius * d / sqrt(max(d * d - uRadius * uRadius, d * d * .02)); vP = q * uWide; gl_Position = lens(uCentre + (r * q.x + u * q.y) * rim * uWide); }`;
const GLOW_F = `in vec2 vP; uniform vec3 uColor; uniform float uPower, uWide, uFade; out vec4 color; void main() { float r = length(vP); float a = r < 1. ? pow(r, 14.) * .30 : pow(max(0., 1. - (r - 1.) / (uWide - 1.)), uPower); a *= uFade; color = vec4(uColor * a, a * .55); }`;

export function marks(gl) {
  const star = program(gl, STAR_V, STAR_F),
    sat = program(gl, SAT_V, SAT_F),
    line = program(gl, LINE_V, LINE_F),
    glow = program(gl, GLOW_V, GLOW_F);
  const lineBuffer = gl.createBuffer(),
    lineVao = gl.createVertexArray();
  let room = 0,
    moving = null;
  gl.bindVertexArray(lineVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  const buffer = (data, layout) => {
    const vao = gl.createVertexArray(),
      b = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = layout.reduce((s, n) => s + n, 0) * 4;
    let at = 0;
    layout.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at);
      at += n * 4;
    });
    gl.bindVertexArray(null);
    return { vao, b };
  };
  return {
    /** `data` has 11 numbers a star. `was` is what they replace, if anything. */
    stars(data, was) {
      if (was) {
        gl.deleteVertexArray(was.vao);
        gl.deleteBuffer(was.b);
      }
      return { ...buffer(data, [3, 4, 1, 3]), n: data.length / WIDE };
    },
    /** A few stars whose places change, like planets. Same numbers per star: direction, color, brightness. */
    drawMoving(view, data, u) {
      moving ??= buffer(new Float32Array(7 * MOST), [3, 4]);
      gl.bindBuffer(gl.ARRAY_BUFFER, moving.b);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(data));
      star.use({ ...view, uSkip: NOBODY, uLight: NO_LIGHT, uHole: NO_HOLE, uLeast: ALL, ...u });
      gl.bindVertexArray(moving.vao);
      gl.drawArrays(gl.POINTS, 0, data.length / 7);
    },
    /** `uEye` is where we are, in light-years from the Sun, and `uSkip` up to four stars to leave out. Those fainter than `uLeast` go out. For `uLight` see the shader. */
    drawStars(view, o, u) {
      star.use({ ...view, uSkip: NOBODY, uLight: NO_LIGHT, uHole: NO_HOLE, uLeast: ALL, ...u });
      gl.bindVertexArray(o.vao);
      gl.drawArrays(gl.POINTS, 0, o.n);
    },
    /** Two moments per satellite, blended in between, plus its color and kind, and the year it was launched. */
    swarm(n, looks, born) {
      const vao = gl.createVertexArray(),
        a = gl.createBuffer(),
        b = gl.createBuffer(),
        c = gl.createBuffer(),
        d = gl.createBuffer();
      gl.bindVertexArray(vao);
      for (const [buf, at] of [
        [a, 0],
        [b, 2],
      ]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, n * 24, gl.DYNAMIC_DRAW);
        for (let i = 0; i < 2; i++) {
          gl.enableVertexAttribArray(at + i);
          gl.vertexAttribPointer(at + i, 3, gl.FLOAT, false, 24, i * 12);
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, c);
      gl.bufferData(gl.ARRAY_BUFFER, looks, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, d);
      gl.bufferData(gl.ARRAY_BUFFER, born, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(5);
      gl.vertexAttribPointer(5, 1, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      return {
        n,
        vao,
        set(first, second) {
          gl.bindBuffer(gl.ARRAY_BUFFER, a);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, first);
          gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, second);
        },
        drop() {
          gl.deleteVertexArray(vao);
          for (const buf of [a, b, c, d]) gl.deleteBuffer(buf);
        },
      };
    },
    drawSwarm(view, o, u) {
      sat.use({ ...view, ...u });
      gl.bindVertexArray(o.vao);
      gl.drawArrays(gl.POINTS, 0, o.n);
    },
    /** list is a flat array: 16 numbers a segment (from + position along, to + position along, color, style). */
    drawLines(f, list) {
      const n = list.length / 16;
      if (!n) return;
      const d = new Float32Array(list);
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
      if (d.length > room) {
        room = d.length * 2;
        gl.bufferData(gl.ARRAY_BUFFER, room * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
      line.use({ ...f.view, uSizePx: [f.px.w, f.px.h], uBall: f.hide });
      gl.bindVertexArray(lineVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
    glow(view, u) {
      glow.use({ ...view, ...u });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
