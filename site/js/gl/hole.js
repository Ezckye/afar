// A black hole and what is around it. Where light goes was worked out before, for whoever is looking (see ../holes.js), so every pixel only has to
// look up its own ray: which part of the sky it comes from, and where it has passed through the gas on its way.
import { program } from './core.js';
import { BLUER, FILM, NOISE_MAP } from './shared.js';
import { MILKY_WAY } from './backdrop.js';
import { AROUND, RAYS, STEPS, SHOWN, LAST_ORBIT } from '../holes.js';

/** Draws on the part of the screen that uBox covers: its middle, and half its size. */
const V = `uniform vec4 uBox; out vec2 vAt;
void main() { vAt = uBox.xy + (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uBox.zw; gl_Position = vec4(vAt, 0., 1.); }`;
const f1 = x => x.toFixed(6);
const RAY = `
in vec2 vAt; out vec4 color;
uniform mat3 uView; uniform vec2 uLens, uShift;
uniform vec3 uDown;                     // the way to the middle of the hole
uniform vec3 uWho;                      // the one who looks: how far from the middle, their energy, and how fast they fall. See hovering and falling in holes.js
uniform float uEdge, uFade;             // how large the dark circle looks
uniform sampler2D uPath, uEnds;         // what followLight has found
const float RAYS = ${f1(RAYS)}, STEPS = ${f1(STEPS)}, AROUND = ${f1(AROUND)}, HALF_TURN = 3.14159265, LAST = ${f1(LAST_ORBIT)};
struct Ray { float off, row, end, begin, energy, spin; vec3 side; };
vec3 look(vec2 at) { return normalize(transpose(uView) * vec3((at - uShift) / uLens, -1.)); }
/** The ray that comes from \`off\` the middle, on this side of it. */
Ray rayAt(float off, vec3 side) {
  Ray r; r.off = off; r.side = side; float past = off - uEdge, half1 = RAYS * .5;
  float s = max(pow(abs(past) / (past < 0. ? uEdge : HALF_TURN - uEdge), 1. / 3.), 1e-4), row = (sign(past) * s * .5 + .5) * RAYS - .5;
  r.row = past < 0. ? clamp(row, 0., half1 - 1.) : clamp(row, half1, RAYS - 1.);                       // never a mix of light that falls in and light that gets away
  // How far around the middle it gets. Close to the edge that grows with the logarithm of how close.
  float i = past < 0. ? min(floor(r.row), half1 - 2.) : min(floor(r.row), RAYS - 2.), a = log(abs((i + .5) / RAYS * 2. - 1.)), b = log(abs((i + 1.5) / RAYS * 2. - 1.));
  vec2 ends = mix(texelFetch(uEnds, ivec2(int(i), 0), 0).rg, texelFetch(uEnds, ivec2(int(i) + 1, 0), 0).rg, (log(s) - a) / (b - a)); r.end = max(ends.x, 1e-4); r.begin = ends.y;
  r.energy = uWho.y - uWho.z * cos(off); r.spin = sin(off) * uWho.x; return r;                         // of its light, out in space
}
Ray rayOf(vec3 d) { float along = dot(d, uDown); vec3 x = d - uDown * along; float n = length(x); return rayAt(atan(n, along), x / max(n, 1e-6)); }
/** 1 over how far from the middle a ray is after this share of its way. */
float pathOf(Ray r, float share) { return textureLod(uPath, vec2((share * (STEPS - 1.) + .5) / STEPS, (r.row + .5) / RAYS), 0.).r; }
vec3 placeOf(Ray r, float turn) { return r.side * sin(turn) - uDown * cos(turn); }
`;

/** The sky behind it, and the dark circle. */
const SKY_F = `${RAY} ${NOISE_MAP} ${MILKY_WAY} ${BLUER}
uniform float uDim, uPixel, uCalm; uniform vec4 uMate; uniform vec3 uMateHue;
void main() {
  Ray r = rayOf(look(vAt)); vec3 from = placeOf(r, r.end); float fine = min(length(fwidth(from)), .5);
  vec3 more = bluer(1. / max(r.energy, .05)) * uCalm, c = milkyWay(from, fine) * uDim;
  if (uMate.w < 1.) { // the star next to it, darker toward its edge
    float off = acos(clamp(dot(from, uMate.xyz), -1., 1.)), wide = acos(uMate.w), in1 = 1. - smoothstep(wide - fine, wide + fine, off), depth = sqrt(max(0., 1. - pow(min(off / wide, 1.), 2.)));
    float spots = wide > .05 && in1 > 0. ? noise(from * 9.) * .5 + noise(from * 23. + 3.) * .3 + noise(from * 61. + 8.) * .2 : .5;
    c = mix(c + uMateHue * .30 * exp(-max(off - wide, 0.) / max(wide * .2, .012)), uMateHue * mix(.3, 1.08, depth) * mix(.45, 1.55, spots), in1);
  }
  vec3 lit = c * more, spare = max(1. - 1. / more, 0.); float top = max(lit.r, max(lit.g, lit.b));       // what is much brighter levels off, and keeps most of its color
  c = mix(lit / (1. + lit * spare), lit / (1. + top * spare), .7);
  color = vec4(c * smoothstep(-uPixel, uPixel, r.off - uEdge) * step(0., r.energy), 1.) * uFade;
}`;

/** Gas that goes around it. What is farther in goes around faster, which would wind up any pattern for good. So each one only lasts a while, and then the next takes over. */
const GAS = `
uniform vec3 uAxis, uEast; uniform vec4 uGas; uniform float uRounds, uPixel, uLight; // uGas: where the gas begins and ends, how thick it is, and how many rounds a pattern lasts
float fbm(vec3 p) { return noise(p) * .5 + noise(p * 2.03 + 7.) * .26 + noise(p * 4.1 + 3.) * .15 + noise(p * 8.3 + 11.) * .09; }
float gas(float r, vec3 p, float bands) {
  float at = atan(dot(p, cross(uAxis, uEast)), dot(p, uEast)), pace = pow(LAST / max(r, 1.2), 1.5), sum = 0., all = 0.;
  for (int j = 0; j < 2; j++) {
    float n = uRounds / uGas.w + float(j) * .5, age = fract(n), w = 1. - abs(2. * age - 1.), a = at - 6.2831853 * pace * (age - .5) * uGas.w; if (w < .02) continue;
    vec3 q = vec3(cos(a) * 1.7, sin(a) * 1.7, log(r) * bands) + floor(n) * vec3(17., 5., 31.) + float(j) * 40.;
    sum += w * ((bands > 5. ? fbm(q) : noise(q) * .66 + noise(q * 2.1 + 5.) * .34) - .5); all += w * w;
  }
  return .5 + sum / sqrt(all);
}`;

/** A thin disk that glows with its own heat. */
const DISK_F = `${RAY} ${NOISE_MAP} ${FILM} ${GAS}
uniform sampler2D uGlow;
float heat(float r) { return pow(r / 4.083333, -.75) * pow(max(0., 1. - sqrt(LAST / r)) * 7., .25); }
vec4 diskOn(Ray r) {
  float a = dot(-uDown, uAxis), b = dot(r.side, uAxis), first = atan(-a, b); if (first < 0.) first += HALF_TURN;
  vec4 c = vec4(0.); if (r.off < uEdge && uWho.x < 1.) return c;
  for (int k = 0; k < 3; k++) {
    float turn = first + float(k) * HALF_TURN; if (turn > r.end) break;
    float u = pathOf(r, turn / r.end); if (u < 1. / uGas.y || u > 1. / uGas.x) continue;
    vec3 p = placeOf(r, turn); float dist = 1. / u, dense = gas(dist, p, 15.);
    // How much its own speed and the climb out of here change its light. The side that comes toward us is brighter and bluer.
    float spin = -r.spin * dot(cross(-uDown, r.side), uAxis), shift = sqrt(1. - 1.5 * u) / max(r.energy - sqrt(.5 * u * u * u) * spin, .02), warm = heat(dist) * shift;
    float ends = smoothstep(uGas.x, uGas.x + .35, dist) * (1. - smoothstep(uGas.y * .45, uGas.y, dist)), clump = smoothstep(.22, .8, dense), alpha = clamp(ends * mix(.62, 1.15, clump) * uGas.z, 0., 1.);
    vec3 light = textureLod(uGlow, vec2(clamp(warm, 0., 4.) * .25, .5), 0.).rgb * uLight * mix(.35, 1.75, clump);
    c += (1. - c.a) * vec4(film(light), 1.) * alpha;
  }
  return c;
}
void main() {
  Ray r = rayOf(look(vAt)); float past = abs(r.off - uEdge), wide = fwidth(r.off);
  // Every time that light goes around, it makes a ring much thinner than the last, and soon thinner than a pixel. So cut the pixels there into slices.
  int slices = past < wide * 2. ? 14 : past < wide * 12. ? 5 : 1; color = vec4(0.);
  for (int i = 0; i < slices; i++) color += diskOn(rayAt(max(r.off + wide * ((float(i) + .5) / float(slices) - .5), 1e-5), r.side)) / float(slices);
  color *= uFade;
}`;

/** A thick cloud of thin, very hot gas, as radio telescopes see it. It hides nothing, so its light adds up along the way. */
const CLOUD_F = `${RAY} ${NOISE_MAP} ${FILM} ${GAS}
uniform vec3 uHue;
const float PARTS = 40.;
/** How much of it arrives on one ray. */
float cloudOn(Ray r, float grain) {
  if (r.energy <= 0.) return 0.;                                                                       // from inside the horizon. There is nothing that glows
  float lean = r.spin / r.energy, spin = -lean * dot(cross(-uDown, r.side), uAxis), sum = 0., from = clamp(r.begin / r.end, 0., 1.);
  float before = pathOf(r, from), part = (1. - from) / PARTS;
  for (float i = 0.; i < PARTS; i++) {
    float share = from + (i + grain) * part, u = pathOf(r, share), way = u - before; before = u; if (u < 1. / uGas.y || u > .98) continue;
    float dist = 1. / u, turn = share * r.end, room = 1. - u; vec3 p = placeOf(r, turn); float high = dot(p, uAxis);
    float dense = exp(-high * high / (2. * uGas.x * uGas.x)) * pow(dist, -5.) * (1. - smoothstep(uGas.y * .5, uGas.y, dist)) * (1. - smoothstep(.85, .98, u)); if (dense < 1e-5) continue;
    // Out to the last orbit it goes around. From there it falls in, and keeps the energy and the turn that it had.
    float pace, round1, fall = 0.;
    if (dist > LAST) { pace = 1. / sqrt(1. - 1.5 * u); round1 = pace * sqrt(.5 * u * u * u); }
    else { pace = .9428090 / room; round1 = 1.7320508 * u * u; fall = -sqrt(max(.8888889 - room * (1. + 3. * u * u), 0.)); }
    float out1 = sign(way) * sqrt(max(1. - room * lean * lean * u * u, 0.)) / room, shift = 1. / max(r.energy * (pace - round1 * spin - fall * out1), .05);
    float knot = max(gas(dist, p, 4.) * 1.5 - .25, 0.); sum += dense * (.12 + 2.2 * knot * knot) * shift * shift * shift * dist * dist * r.end * part / max(lean, 1e-3);
  }
  return sum;
}
void main() {
  Ray r = rayOf(look(vAt)); float past = abs(r.off - uEdge), wide = fwidth(r.off); color = vec4(0.);
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sum = 0.;
  int slices = past < wide * 1.5 ? 5 : 1;
  for (int i = 0; i < slices; i++) sum += cloudOn(rayAt(max(r.off + wide * ((float(i) + .5) / float(slices) - .5), 1e-5), r.side), grain) / float(slices);
  // In the colors that radio pictures are shown in: from red by way of orange and yellow to nearly white.
  float glow = pow(sum * uLight, 1.25); glow /= 1. + glow / 9.; color = vec4(1. - exp(-glow * uHue) + (grain - .5) / 255., 0.) * uFade;
}`;

export function hole(gl) {
  const sky = program(gl, V, SKY_F),
    disk = program(gl, V, DISK_F),
    cloud = program(gl, V, CLOUD_F);
  const table = (w, h, internal, format, filter) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return {
      t,
      set(data) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, gl.FLOAT, data);
      },
    };
  };
  // Every graphics card can blend numbers of 16 bits. Angles need all 32.
  const path = table(STEPS, RAYS, gl.R16F, gl.RED, gl.LINEAR),
    ends = table(RAYS, 1, gl.RG32F, gl.RG, gl.NEAREST),
    stars = table(SHOWN, 1, gl.RG32F, gl.RG, gl.NEAREST),
    glow = table(256, 1, gl.RGBA16F, gl.RGBA, gl.LINEAR);
  const pairs = new Float32Array(RAYS * 2);
  const draw = (p, view, u) => {
    p.use({ ...view, uPath: path.t, uEnds: ends.t, uGlow: glow.t, uNoise: gl.noise, uBox: [0, 0, 1, 1], ...u });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return {
    /** What followLight and starsThrough have found for the one who looks. */
    setLight(light, places) {
      path.set(light.path);
      for (let i = 0; i < RAYS; i++) pairs.set([light.ends[i], light.begins[i]], i * 2);
      ends.set(pairs);
      stars.set(places);
    },
    /** The colors of the gas, from cold to four times as hot as its hottest place: 256 times red, green, blue and 1. */
    setGlow: data => glow.set(data),
    /** Where the stars show up, for the shader that draws them. */
    get stars() {
      return stars.t;
    },
    drawSky: (view, u) => draw(sky, view, u),
    drawDisk: (view, u) => draw(disk, view, u),
    drawCloud: (view, u) => draw(cloud, view, u),
  };
}
