// Signs that lie flat on the ground: a ring where an earthquake was, a storm that turns, a volcano, an iceberg, a rocket. They keep about the
// same size on the screen.
import { program } from './core.js';
import { LENS } from './shared.js';

/** What kind of sign it is, for aHow. */
export const QUAKE = 0,
  STORM = 1,
  VOLCANO = 2,
  ICE = 3,
  RING = 4, // a thin one, around something that can be seen by itself
  ROCKET = 5;

const PIN_V = `${LENS}
layout(location=0) in vec4 aUp; layout(location=1) in vec4 aColor; layout(location=2) in vec4 aHow;
uniform vec3 uCentre, uPole; uniform float uRadius; out vec2 vP; out vec4 vC; flat out vec4 vHow;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vP = q; vC = aColor; vHow = aHow;
  vec3 up = aUp.xyz, east = normalize(cross(uPole, up)), north = cross(up, east), at = uCentre + up * uRadius; float facing = -dot(normalize(at), up);
  vec3 p = at + (east * q.x + north * q.y) * aUp.w; p = uCentre + normalize(p - uCentre) * uRadius * 1.0012;
  vC.a *= smoothstep(.01, .16, facing); gl_Position = facing <= .01 ? vec4(2., 2., 0., 1.) : lens(p);
}`;
/**
 * aHow is what kind of sign it is, how fresh (0 to 1), how far its pulse has spread (0 to 1), and how far it has turned, in radians. A storm
 * south of the equator turns the other way, and so do its arms: its angle comes with a minus.
 */
const PIN_F = `in vec2 vP; in vec4 vC; flat in vec4 vHow; out vec4 color; const float PI = 3.14159265;
float ring(float r, float at, float wide, float soft) { return 1. - smoothstep(wide, wide + soft, abs(r - at)); }
/** An open eye, a thick ring around it, and two arms that trail behind. */
float storm(vec2 p, float turn, float soft) {
  if (turn < 0.) p.x = -p.x; float r = length(p), a = atan(p.y, p.x) + (r - .4) * 2.3 - abs(turn), off = abs(fract(a / PI) - .5) * PI * r, wide = .24 * (1. - smoothstep(.30, 1., r));
  float eye = smoothstep(.17 - soft, .17 + soft, r), body = 1. - smoothstep(.45 - soft, .45 + soft, r), arm = (1. - smoothstep(wide - soft, wide + soft, off)) * step(.3, r) * (1. - smoothstep(.94, .99, r));
  return max(body, arm) * eye;
}
/** A mountain with hollow sides and a flat top. */
float cone(vec2 p, float soft) {
  float high = (p.y + .55) / 1.1, wide = .13 + .67 * pow(clamp(1. - high, 0., 1.), 1.5);
  return smoothstep(-soft, soft, wide - abs(p.x)) * smoothstep(-soft, soft, p.y + .55) * (1. - smoothstep(-soft, soft, p.y - .5));
}
/** A slab with crooked sides, a little different each time. */
float slab(vec2 p, float turn, float soft) {
  p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p; float a = atan(p.y, p.x), d = max(abs(p.x + p.y * .18) * .86, abs(p.y - p.x * .12) * 1.25) + .05 * sin(a * 3. + turn * 7.) + .03 * sin(a * 7. + turn * 3.);
  return 1. - smoothstep(.72 - soft, .72 + soft, d);
}
/** A pointed nose, a straight body, and a fin on either side. */
float rocket(vec2 p, float soft) {
  float x = abs(p.x), nose = clamp((p.y - .08) / .84, 0., 1.), body = smoothstep(-soft, soft, .25 * sqrt(1. - nose * nose) - x) * smoothstep(-soft, soft, p.y + .56) * smoothstep(-soft, soft, .92 - p.y);
  float low = p.y + .74 - (x - .25) * -.55, fin = smoothstep(-soft, soft, .25 + (-.08 - p.y) * .58 - x) * smoothstep(-soft, soft, low) * smoothstep(-soft, soft, x - .2);
  return max(body, fin);
}
void main() {
  float r = length(vP), soft = fwidth(r) * 1.2, a, dark = 0.; int kind = int(vHow.x + .5); vec3 c = vC.rgb;
  if (kind == ${QUAKE}) {
    a = ring(r, .40, .016, soft) + (1. - smoothstep(0., .40, r)) * .34 * step(r, .40) + (1. - smoothstep(.05, .05 + soft, r));
    if (vHow.y > 0.) a += ring(r, .40 + .58 * vHow.z, .012, soft * 1.4) * vHow.y * (1. - vHow.z) * (1. - vHow.z);
  } else if (kind == ${RING}) a = ring(r, .8, .02, soft);
  else {
    vec2 p = vP * 1.25; // leaves room for the dark edge, which keeps a sign apart from the clouds behind it
    a = kind == ${STORM} ? storm(p, vHow.w, soft) : kind == ${VOLCANO} ? cone(p, soft) : kind == ${ROCKET} ? rocket(p, soft) : slab(p, vHow.w, soft);
    float wider = kind == ${STORM} ? storm(p * .93, vHow.w, soft + .13) : kind == ${VOLCANO} ? cone(p * .86, soft + .16) : kind == ${ROCKET} ? rocket(p * .84, soft + .14) : slab(p * .88, vHow.w, soft + .12); dark = wider * .62;
    if (vHow.y > 0.) { float glow = pow(max(0., 1. - length(vP - vec2(0., kind == ${VOLCANO} ? .32 : kind == ${ROCKET} ? -.52 : 0.))), 2.) * vHow.y * (.55 + .45 * sin(vHow.z * 2. * PI)); c = mix(c, vec3(1., .86, .55), a * glow * .8); color = vec4(vC.rgb * glow * .8 * vC.a, 0.); } else color = vec4(0.);
    a = min(a, 1.) * vC.a; dark *= vC.a; if (a + dark + color.r < .004) discard; color += vec4(c * a, a + dark * (1. - a)); return;
  }
  a = min(a, 1.) * vC.a; if (a < .004) discard; color = vec4(c * a, a * .8);
}`;

export function pins(gl) {
  const pin = program(gl, PIN_V, PIN_F),
    vao = gl.createVertexArray(),
    buffer = gl.createBuffer();
  let room = 0;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);
  /** `list` has 12 numbers for each sign: the way up there and half its width, its color, and what aHow says. `at` and `radius` are the ball's. */
  return (f, { at, radius, pole }, list) => {
    if (!list.length) return;
    const d = new Float32Array(list);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (d.length > room) {
      room = d.length * 2;
      gl.bufferData(gl.ARRAY_BUFFER, room * 4, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    pin.use({ ...f.view, uCentre: at, uRadius: radius, uPole: pole });
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, d.length / 12);
  };
}
