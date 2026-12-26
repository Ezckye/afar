// The ground under your feet: two lines of hills in silhouette, with a few lit windows. The hills are invented, and differ from place
// to place.
import { program } from './core.js';
import { NOISE, LENS, AIR } from './shared.js';
import { WITHIN } from './street.js';

const HILLS = `
uniform vec3 uEast, uNorth; uniform float uSeed;
/** How high the hills reach at a compass bearing, in radians. Layer 0 is far away, layer 1 is near. */
float hills(float a, float layer) {
  vec3 p = vec3(cos(a), sin(a), 0.);
  if (layer < .5) return .012 + .046 * noise(p * 2.6 + uSeed) + .012 * noise(p * 9. + uSeed * 1.7) + .003 * noise(p * 40. + uSeed);
  return -.030 + .040 * noise(p * 3.7 + uSeed + 17.) + .010 * noise(p * 13. + uSeed) + .0035 * noise(p * 70. + uSeed) + .0022 * noise(p * 230. + uSeed); // rough, as if there were trees on top
}
vec3 toward(float a, float h) { return (uNorth * cos(a) + uEast * sin(a)) * cos(h) + uZenith.xyz * sin(h); }`;

const LAND_V = `
${NOISE}${LENS}${AIR}${HILLS}
uniform float uGlass; out vec3 vColor, vTo; out float vDeep, vDown, vSoft;
void main() {
  float layer = float(gl_InstanceID), a = float(gl_VertexID >> 1) / 1400. * 6.2831853, top = hills(a, layer), foot = layer < .5 ? -.12 : -1.5707, all = top - foot; bool ridge = (gl_VertexID & 1) == 0;
  foot = mix(foot, top - .07, uGlass); // where the Earth is of glass, the ground opens from below the feet outward, until only the tops of the hills are left
  vec3 behind = air(toward(a, .03)); // far hills take on some of the light behind them
  vColor = layer < .5 ? behind * .34 : behind * .03 + vec3(.002, .003, .005) + vec3(.012, .016, .026) * uMoon.w; vDeep = ridge ? 0. : (top - foot) / all; vDown = ridge ? 0. : 1.; vSoft = 1. - min(.99, .07 / (top - foot));
  gl_Position = lens(vTo = toward(a, ridge ? top : foot));
}`;
/** Where there is a picture of a real place, uHole says how far it has taken over, from 0 to 1. See street.js. */
const LAND_F = `in vec3 vColor, vTo; in float vDeep, vDown, vSoft; uniform float uFade, uGlass, uHole; out vec4 color; ${WITHIN}
void main() { color = vec4(vColor * (1. - vDeep * .6), 1.) * uFade * (uGlass > 0. ? 1. - smoothstep(vSoft, 1., vDown) : 1.) * (uHole > 0. ? 1. - uHole * within(normalize(vTo)) : 1.); }`;

const LIGHTS_V = `
${NOISE}${LENS}${AIR}${HILLS}${WITHIN}
uniform float uPx, uTime, uHole, uLamps; out vec3 vColor;
void main() {
  uint id = uint(gl_VertexID); float village = floor(rnd(id, 2u) * 9.);
  float a = noise(vec3(village * 3.1, uSeed, 2.)) * 9. + village * .7 + (rnd(id, 3u) + rnd(id, 4u) + rnd(id, 5u) - 1.5) * .085;
  float h = hills(a, 1.) - .002 - pow(rnd(id, 6u), 1.6) * .030; vec3 to = toward(a, h); gl_Position = lens(to); gl_PointSize = (1.8 + 3.4 * pow(rnd(id, 7u), 5.)) * uPx;
  vColor = mix(vec3(1., .62, .22), vec3(1., .86, .62), rnd(id, 8u)) * (.35 + .65 * rnd(id, 9u)) * (1. - dayness() * uBlaze.z * (uLit.y > 0. ? smoothstep(.02, .22, uLit.x) : 1.)) * (.92 + .08 * sin(uTime * 3. + rnd(id, 10u) * 40.)) * smoothstep(0., .1, uLamps - rnd(id, 11u) * .9) * (uHole > 0. ? 1. - uHole * within(to) : 1.);
}`;
const LIGHTS_F = `in vec3 vColor; uniform float uFade; out vec4 color; void main() { float r = length(gl_PointCoord - .5) * 2.; color = vec4(vColor * smoothstep(1., .2, r) * uFade, 0.); }`;

/** Before that, the villages were dark. */
const ELECTRIC = Date.UTC(1890, 0, 1);

export function landscape(gl) {
  const land = program(gl, LAND_V, LAND_F),
    lights = program(gl, LIGHTS_V, LIGHTS_F);
  return (f, u) => {
    gl.bindVertexArray(gl.empty);
    land.use({ ...f.view, ...u });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2802, 2);
    if (f.ms < ELECTRIC) return;
    lights.use({ ...f.view, ...u, uPx: f.px.ratio, uLamps: f.sunless?.lamps ?? 1 }); // which of them are on, from 0 to 1
    gl.drawArrays(gl.POINTS, 0, 520);
  };
}
