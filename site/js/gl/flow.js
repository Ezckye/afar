// Solar wind and eruptions, as moving light. Positions are worked out on the graphics card from each streak's number and the time.
import { program } from './core.js';
import { NOISE, NOISE_MAP, LENS } from './shared.js';
import { SUN_R } from '../astro.js';
import { windAxes } from '../storm.js';

/** Distances can be squeezed so the whole solar system fits on a screen. Earth stays where it is (uOne); farther out, everything is pulled in. */
const SQUASH = `uniform float uK, uOne; vec3 squash(vec3 p) { float r = max(length(p), 1.); return p * pow(r / uOne, uK - 1.); }`;

/** Each streak is a short run of the path its gas follows, bright at the front and fading behind. */
const PAIRS = 4;
const WIND_V = `
${NOISE}${LENS}${SQUASH}
uniform sampler2D uWind; uniform vec3 uEye, uAx, uAy, uAz; uniform vec2 uSizePx; uniform float uDays, uTurn, uFade, uScale, uPx;
out vec3 vColor; out float vAcross;
const float PI = 3.14159265, SPIN = ${(windAxes.turn * 86400).toFixed(8)}; // turns of the Sun, radians a day
/** Speed and density of the wind leaving one longitude of the Sun. */
vec2 gust(float a) {
  float x = fract(a / (2. * PI)) * 360.; int i = int(x);
  return mix(texelFetch(uWind, ivec2(i, 0), 0).rg, texelFetch(uWind, ivec2((i + 1) % 360, 0), 0).rg, fract(x));
}
vec3 spot(float r, float lon, float lat) { return squash((uAx * cos(lon) * cos(lat) + uAy * sin(lon) * cos(lat) + uAz * sin(lat)) * r); }
void main() {
  uint id = uint(gl_InstanceID); int group = int(id % 5u); float most = group < 2 ? 4.4 : group == 2 ? 11. : group == 3 ? 36. : 120.;
  gl_Position = vec4(2., 2., 0., 1.); vColor = vec3(0.); vAcross = 0.;
  float cycle = fract(rnd(id, 1u) + uDays / most), age = cycle * most, lon = rnd(id, 2u) * 2. * PI;      // days since this gas left the Sun
  float q = rnd(id, 3u) + rnd(id, 4u) + rnd(id, 5u) - 1.5, lat = q * .34;
  vec2 g = gust(lon - uTurn + SPIN * age); float speed = g.x, r = speed * age * 86400.;                    // where on the Sun it came from decides its speed
  if (r < ${(SUN_R * 3).toFixed(0)}.) return;
  // Walk back along the spiral that wind from one spot on the turning Sun draws.
  float along = float(gl_VertexID >> 1) / ${PAIRS - 1}., side = float(gl_VertexID & 1) * 2. - 1., bend = SPIN / (speed * 86400.), length1 = r * (.035 + .05 * rnd(id, 6u)) * (.7 + speed / 900.);
  float r0 = r - length1 * (1. - along), r1 = r0 + length1 * .05;
  vec3 a = (spot(r0, lon + bend * (r - r0), lat) - uEye) * uScale, b = (spot(r1, lon + bend * (r - r1), lat) - uEye) * uScale;
  vec4 pa = lens(a), pb = lens(b); if (pa.w <= 1e-4 || pb.w <= 1e-4) return;
  vec2 way = normalize((pb.xy / pb.w - pa.xy / pa.w) * uSizePx + 1e-6); float wide = (.55 + .45 * rnd(id, 7u)) * uPx; vAcross = side;
  gl_Position = vec4(pa.xy / pa.w + vec2(-way.y, way.x) * side * (wide + .7) / uSizePx * 2., 0., 1.);
  float fast = smoothstep(340., 640., speed), thick = clamp(g.y / 12., .25, 1.3), near = smoothstep(.02, .10, length(a) / (length(spot(r, lon, lat)) * uScale + 1e-6));
  vec3 c = mix(vec3(.10, .34, 1.), vec3(.62, .76, 1.), smoothstep(280., 440., speed)); c = mix(c, vec3(1., .68, .28), fast);
  vColor = c * uFade * (.16 + .26 * fast + .16 * thick) * along * along * smoothstep(0., .08, cycle) * (1. - smoothstep(.70, 1., cycle)) * exp(-q * q * 1.8) * near;
}`;
const WIND_F = `in vec3 vColor; in float vAcross; out vec4 color; void main() { color = vec4(vColor * (1. - vAcross * vAcross), 0.); }`;

/** An eruption is a bubble with a rounded front. We see its walls best where we look along them. */
const STORM_V = `
${NOISE}${LENS}${SQUASH}
layout(location=0) in vec2 aAt; uniform vec3 uEye, uAxis; uniform float uNose, uHalf, uScale, uSeed; out vec3 vRel, vShape; out float vOff;
void main() {
  float off = uHalf * aAt.x, round1 = aAt.y * 6.2831853, t = tan(uHalf), s = sin(off), shape = (cos(off) + sqrt(max(0., t * t - s * s))) / (1. + t);
  vec3 a = normalize(abs(uAxis.z) > .9 ? cross(uAxis, vec3(1., 0., 0.)) : cross(uAxis, vec3(0., 0., 1.))), b = cross(uAxis, a);
  vec3 dir = uAxis * cos(off) + (a * cos(round1) + b * sin(round1)) * s; float ruffle = 1. + (noise(vec3(dir * 5. + uSeed)) - .5) * .13 + (noise(vec3(dir * 16. + uSeed)) - .5) * .035;
  vShape = dir; vOff = aAt.x; vRel = (squash(dir * uNose * shape * ruffle) - uEye) * uScale; gl_Position = lens(vRel);
}`;
const STORM_F = `
${NOISE_MAP}
in vec3 vRel, vShape; in float vOff; out vec4 color; uniform vec3 uAxis; uniform float uFade, uSeed, uHeat, uInner, uGrey;
void main() {
  vec3 n = normalize(cross(dFdx(vRel), dFdy(vRel))); float rim = 1. - abs(dot(n, normalize(vRel)));
  vec3 p = vShape * 9. + uSeed * 3.; float wisps = noise(vec3(p.xy, p.z + uInner * 5.)) * .55 + noise(p * 3.1) * .30 + noise(p * 8.) * .15;
  float threads = pow(1. - abs(noise(p * 1.7 + wisps * 2.) * 2. - 1.), 5.);                                // bright lines where folds of gas pile up
  float light = (.030 + 1.05 * pow(rim, 2.6)) * (.35 + 1.15 * wisps * wisps) + threads * .11 * (.3 + rim); light *= 1. - smoothstep(.80, 1., vOff);
  vec3 c = mix(vec3(1., .16, .07), vec3(1., .55, .20), smoothstep(.25, .95, rim * wisps * 1.7)); c = mix(c, vec3(1., .90, .74), uHeat * smoothstep(.55, 1.1, rim * wisps * 2.));
  c = mix(c, vec3(.50, .56, .80), uGrey); color = vec4(c * light * uFade * mix(1., .42, uInner), 0.);
}`;

export function flows(gl) {
  const wind = program(gl, WIND_V, WIND_F),
    storm = program(gl, STORM_V, STORM_F),
    map = gl.createTexture();
  // A sheet of small triangles, bent into the shape of the bubble by the vertex shader.
  const rings = 48,
    spokes = 128,
    points = new Float32Array((rings + 1) * (spokes + 1) * 2),
    faces = [];
  for (let i = 0, o = 0; i <= rings; i++)
    for (let j = 0; j <= spokes; j++) points.set([i / rings, j / spokes], 2 * o++);
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < spokes; j++) {
      const a = i * (spokes + 1) + j,
        b = a + spokes + 1;
      faces.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const sheet = gl.createVertexArray();
  gl.bindVertexArray(sheet);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  return {
    /** Speed and density of the wind for every degree around the Sun. */
    setWind({ speed, density }) {
      const d = new Float32Array(720);
      for (let i = 0; i < 360; i++) d.set([speed[i], density[i]], i * 2);
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 360, 1, 0, gl.RG, gl.FLOAT, d);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    },
    wind(f, { days, turn, fade, count }) {
      if (fade <= 0) return;
      wind.use({
        ...f.view,
        uEye: f.eye,
        uScale: f.scale,
        uK: f.k,
        uOne: f.one,
        uDays: days,
        uTurn: turn,
        uFade: fade,
        uWind: map,
        uSizePx: [f.px.w, f.px.h],
        uPx: f.px.ratio,
        uAx: windAxes.x,
        uAy: windAxes.y,
        uAz: windAxes.z,
      });
      gl.bindVertexArray(gl.empty);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, PAIRS * 2, Math.round(count));
    },
    eruption(f, { axis, nose, half, fade, seed, heat, grey }) {
      if (fade <= 0) return;
      gl.bindVertexArray(sheet);
      // Three skins, one inside another, give it depth. The faint ones in the background make do with one.
      const skins = [
        [0.84, 1],
        [0.93, 0.55],
        [1, 0],
      ];
      for (const [size, inner] of skins.slice(grey ? 2 : 0)) {
        storm.use({
          ...f.view,
          uEye: f.eye,
          uScale: f.scale,
          uK: f.k,
          uOne: f.one,
          uAxis: axis,
          uNose: nose * size,
          uHalf: half,
          uFade: fade,
          uSeed: seed + inner,
          uHeat: heat,
          uInner: inner,
          uGrey: grey,
          uNoise: gl.noise,
        });
        gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
      }
    },
  };
}
