// A rocket up close: its hull, the fire below it, the smoke it leaves, and the pad that it stood on. All of it is measured in meters from the eye,
// along the axes of the sky. It goes on a sheet with depth (see sheet.js), and the ground around the pad right onto the picture.
import { program } from './core.js';
import { FILM, LENS, NOISE_MAP } from './shared.js';
import { sheetOf } from './sheet.js';
import { STRIDE } from '../clay.js';

/** What turns a distance into the depth of the sheet. See `depths`. */
const DEEP = 'uniform vec2 uDeep;';
/** What surrounds the rocket: the Sun, the sky above it, the ground below it, and the fire next to it. */
const LIGHT = `
uniform vec3 uSun, uSunlight, uUp, uAbove, uBelow, uFire, uFirelight, uLamps;
/** The light of the fire at a place, as if it all came from one spot. */
vec3 glowAt(vec3 p, vec3 n, float wrap) { vec3 to = uFire - p; float d2 = dot(to, to); return uFirelight * max(0., (dot(n, to) / sqrt(d2 + 1e-3) + wrap) / (1. + wrap)) / (d2 + 60.); }
/** For someone on the ground, whose way up is uHome: how much light gets through the air from there. What is missing, the sky behind it fills up. */
uniform vec3 uHome;
vec4 veiled(vec3 c, vec3 p) {
  if (dot(uHome, uHome) < .5) return vec4(c, 1.); float far = length(p) * .001, km = max(.001, dot(p, uHome) * .001 + far * far / 12756.);
  vec3 left = exp(-vec3(.0571, .1208, .2250) * far * (1. - exp(-km / 8.)) / km); return vec4(c * left, dot(left, vec3(.3333)));
}`;

const HULL_V = `${LENS}${DEEP}
in vec3 aAt, aFace; in vec4 aPaint; uniform vec3 uAt; uniform mat3 uTurn; out vec3 vP, vN, vOwn; out vec4 vPaint;
void main() { vP = uAt + uTurn * aAt; vN = uTurn * aFace; vOwn = aAt; vPaint = vec4(aPaint.rgb, aPaint.a * 255.); gl_Position = lens(vP); gl_Position.z = uDeep.x * gl_Position.w + uDeep.y; }`;
const HULL_F = `${NOISE_MAP}${FILM}${LIGHT}
in vec3 vP, vN, vOwn; in vec4 vPaint; out vec4 color;
uniform mat3 uTurn; uniform vec4 uCans[7]; uniform vec2 uEnds[7]; uniform int uCanCount; uniform float uSoot, uLong, uGain, uSpace; uniform vec3 uHot;
/** Rockets that stand side by side throw shadows on each other. uCans has the axis and the radius of each, and uEnds from where to where it goes. */
float shaded(vec3 p, vec3 s) {
  float left = 1.; float flat2 = dot(s.xy, s.xy); if (flat2 < 1e-4) return 1.;
  for (int i = 0; i < uCanCount; i++) {
    vec2 o = p.xy - uCans[i].xy; float r = uCans[i].z; if (dot(o, o) < r * r * 1.12) continue; // it is part of that one
    float t = -dot(o, s.xy) / flat2; if (t < 0.) continue;
    float z = p.z + s.z * t, away = length(o + s.xy * t), soft = .02 + .01 * t; if (z < uEnds[i].x || z > uEnds[i].y) continue;
    left *= smoothstep(r - soft, r + soft, away);
  }
  return left;
}
/** What a mirror would show in a direction: ground, sky, and the bright line between them. */
vec3 mirrored(vec3 d) { float up = dot(d, uUp); vec3 sky = uAbove * (1.3 + 1.5 * exp(-max(up, 0.) * 5.)) * mix(1., .25, uSpace), ground = uBelow * (.75 + .5 * exp(min(up, 0.) * 6.)); return mix(ground, sky, smoothstep(-.03, .03, up)); }
/** Sunlight thrown back by a surface that is this rough, less the color. */
float gloss(vec3 n, vec3 v, vec3 l, float rough) { vec3 h = normalize(l + v); float a = rough * rough, c = max(dot(n, h), 0.), k = c * c * (a * a - 1.) + 1., g = max(dot(l, h), .1); return a * a / (4. * k * k * g * g * (rough + .5) + 1e-5); }
void main() {
  vec3 v = normalize(-vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n; int kind = int(vPaint.a + .5); vec3 paint = linear(vPaint.rgb), own = transpose(uTurn) * n; float around = atan(vOwn.y, vOwn.x), fine = length(fwidth(vOwn));
  float rough = .42, metal = 0., shine = .04, grime = noise(vOwn * vec3(.9, .9, .22)) * .6 + noise(vOwn * vec3(3.1, 3.1, .5)) * .4;
  if (kind == 0) { paint *= .93 + .10 * grime; float ring = abs(fract(vOwn.z / 4.6 + .5) - .5) * 4.6; paint *= 1. - .16 * smoothstep(.05 + fine, .0, ring) * step(fine, .4); }
  else if (kind == 1) { rough = .34; paint *= .85 + .3 * grime; }
  else if (kind == 2) { // plates of steel, each rolled a little differently, and the seams between them
    float row = floor(vOwn.z / 1.83), seam = abs(fract(vOwn.z / 1.83 + .5) - .5) * 1.83, plate = floor(around * 1.6 + mod(row, 2.) * .5); metal = 1.; rough = .24 + .1 * noise(vec3(row * 3.7, plate * 5.1, 2.)) + .1 * grime;
    paint *= (.80 + .16 * noise(vec3(row * 7.3, plate, 8.))) * (1. - .25 * smoothstep(.05 + fine, 0., seam) * step(fine, .6)); n = normalize(n + uTurn * (vec3(noise(vOwn * .8 + 3.), noise(vOwn * .8 + 13.), 0.) - .5) * .05);
  } else if (kind == 3) { float bumps = noise(vOwn * 1.4) * .5 + noise(vOwn * 5.) * .5; paint *= .74 + .5 * bumps; rough = .8; shine = .02; }
  else if (kind == 4) { // hexagons, fitted by hand
    vec2 at = vec2(around * 4.5, vOwn.z) / .3, w = vec2(1.732, 1.), a = mod(at, w) - w * .5, b = mod(at + w * .5, w) - w * .5, g = dot(a, a) < dot(b, b) ? a : b, id = at - g; float near = smoothstep(.16, .04, fine);
    float gap = max(abs(g.y), abs(g.x) * .866 + abs(g.y) * .5); paint *= mix(1., (.8 + .5 * noise(vec3(id * 1.7, 4.))) * (1. - .55 * smoothstep(.40, .49, gap)), near); rough = .5; }
  else if (kind == 5) { metal = .75; rough = .38; paint *= .8 + .4 * grime; }
  else if (kind == 6) { metal = 1.; rough = .22; vec3 q = vOwn * 5.; n = normalize(n + uTurn * (vec3(noise(q), noise(q + 20.), noise(q + 40.)) - .5) * .8 * smoothstep(.25, .05, fine)); rough = mix(.5, .22, smoothstep(.25, .05, fine)); }
  else if (kind == 7) { rough = .16; vec2 cell = abs(fract(vec2(dot(vOwn.xy, vec2(.7, 1.)), vOwn.z) * 3.2) - .5); paint = mix(paint, vec3(.30, .32, .36), .5 * smoothstep(.44, .5, max(cell.x, cell.y)) * smoothstep(.3, .08, fine)); }
  if (uSoot > 0. && kind < 3) { // it has flown before, and came down through its own smoke
    float streak = noise(vec3(cos(around), sin(around), vOwn.z * .02) * vec3(5., 5., 1.)) * .55 + noise(vec3(cos(around) * 14., sin(around) * 14., vOwn.z * .06)) * .45, low = smoothstep(.98, .25, vOwn.z / uLong + (streak - .5) * .55);
    paint = mix(paint, paint * vec3(.34, .31, .285), clamp(low * uSoot * (.55 + .6 * streak), 0., .86)); rough = mix(rough, .75, low * uSoot); }
  vec3 toSun = transpose(uTurn) * uSun; float lit = max(dot(n, uSun), 0.) * shaded(vOwn, toSun), up = dot(n, uUp) * .5 + .5, side = pow(1. - max(dot(n, v), 0.), 5.);
  vec3 soft = mix(uBelow, uAbove, smoothstep(0., 1., up)) + uLamps * (.42 + .58 * max(dot(n, normalize(v - uUp * .35)), 0.)), glow = glowAt(vP, n, .12);
  vec3 plain = paint * (1. - metal) * (lit * uSunlight + soft + glow), f0 = mix(vec3(shine), paint, metal), bounce = f0 + (1. - f0) * side * (1. - rough) * mix(1., .4, metal);
  vec3 c = plain + bounce * (mirrored(reflect(-v, n)) * mix(1., .55, rough) + uLamps * .25 + glow * .7) + lit * uSunlight * (f0 + (1. - f0) * pow(1. - max(dot(normalize(uSun + v), v), 0.), 5.)) * min(gloss(n, v, uSun, rough), 9.);
  if (kind == 5 && uHot.x > 0.) { float u = clamp((vOwn.z - uHot.y) / uHot.z, 0., 1.); c += (vec3(1., .17, .022) * .62 * exp(-pow((u - .14) / .24, 2.)) + vec3(.6, .045, .004) * .2 * smoothstep(1., .1, u)) * uHot.x * (.75 + .5 * grime); } // the engine of an upper stage glows with heat
  color = veiled(film(c * uGain), vP);
}`;

/** Fire: a cloud of glowing gas that a ray of sight goes through. It is worked out along the axes of the rocket, with z in the direction the gas goes. */
const FIRE_V = `${LENS}
uniform vec3 uAt; uniform mat3 uAxes; uniform float uFar, uNear, uWidest, uDeepAt; out vec3 vRay;
const int EDGE[36] = int[](0,2,1, 1,2,3, 4,5,6, 5,7,6, 0,1,4, 1,5,4, 2,6,3, 3,6,7, 0,4,2, 2,4,6, 1,3,5, 3,7,5);
void main() { int k = EDGE[gl_VertexID]; vec3 q = vec3(k & 1, (k >> 1) & 1, k >> 2) * 2. - 1.; vRay = uAt + transpose(uAxes) * vec3(q.xy * uWidest, mix(uNear, uFar, q.z * .5 + .5)); gl_Position = lens(vRay); gl_Position.z = uDeepAt * gl_Position.w; }`;
const FIRE_F = `${NOISE_MAP}${FILM}
in vec3 vRay; out vec4 color; uniform mat3 uAxes; uniform vec3 uEye, uHeart, uBody, uRim; uniform sampler2D uNest;
uniform float uWide, uLong, uSpread, uPower, uTime, uThick, uShock, uJet, uGain, uFar, uSteps, uFloor;
/** How wide the gas has spread after going this far. */
float spread(float z) { return uWide * (1. + .22 * smoothstep(0., uWide * 3., z)) + max(z, 0.) * uSpread / (1. + z * uSpread / (uWide * 26.)); }
void main() {
  vec3 d = normalize(uAxes * vRay), e = uEye; float t0 = 0., t1 = 1e6;
  // Only between the nozzles and the end of it, and not below the ground.
  float a = (0. - e.z) / d.z, b = (uFar - e.z) / d.z; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b));
  float most = spread(uFar) * 1.5, A = dot(d.xy, d.xy), B = dot(e.xy, d.xy), C = dot(e.xy, e.xy) - most * most, D = B * B - A * C; if (D <= 0. || A < 1e-7) { if (C > 0.) discard; } else { D = sqrt(D); t0 = max(t0, (-B - D) / A); t1 = min(t1, (-B + D) / A); }
  if (t1 <= t0) discard;
  // Take more looks close to the axis, where the gas is brightest.
  float slope = max(sqrt(A), .06), mid = -B / max(A, 1e-6), past = length(e.xy + d.xy * mid), where = clamp(e.z + d.z * clamp(mid, t0, t1), 0., uFar), near = max(past, spread(where) * .34), f0 = atan((t0 - mid) * slope / near), f1 = atan((t1 - mid) * slope / near);
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), through = 1.; vec3 sum = vec3(0.); int count = int(uSteps);
  for (int i = 0; i < count; i++) {
    float u = tan(mix(f0, f1, (float(i) + dither) / uSteps)), t = mid + u * near / slope, dt = near * (1. + u * u) / slope * (f1 - f0) / uSteps; vec3 p = e + d * t; if (p.z > uFloor) continue;
    float w = spread(p.z), r = length(p.xy) / w, far = p.z / uLong, gone = log(1. + max(p.z, 0.) * uSpread / uWide) / uSpread, thin = pow(uWide / w, 1.7); if (r > 1.6) continue; // gone counts in its own width, which grows
    float blur = clamp(p.z / (uWide * 5.), 0., 1.), jets = textureLod(uNest, p.xy / w * .4167 + .5, 1. + 4.6 * sqrt(blur)).r;
    float churn = noise(vec3(p.xy * 1.5 / w + 7., gone * .52 - uTime * 17.)) * .6 + noise(vec3(p.xy * 3.6 / w, gone * 1.25 - uTime * 39.)) * .4;
    float body = exp(-2. * r * r) * mix(jets * 2.3, 1.05, smoothstep(.0, .85, blur)), rough = smoothstep(.0, 9., p.z / uWide), dense = max(0., body + (churn - .5) * (.34 + .55 * rough) * smoothstep(0., 1.5, p.z / uWide) - .05 - .10 * rough) * smoothstep(1.6, 1.2, r);
    float along = exp(-pow(far, 1.55) * 2.1), heat = dense * along;
    float beat = uShock > 0. ? pow(.5 + .5 * cos(6.2832 * (p.z / (uJet * 2.6) - .38)), 5.) * exp(-p.z / (uJet * 9.)) * exp(-9. * r * r) : 0.;
    vec3 glow = mix(uRim, uBody, smoothstep(.05, .42, heat)); glow = mix(glow, uHeart, smoothstep(.38, 1.05, heat)); glow = glow * heat + uHeart * beat * uShock;
    float block = uThick * dense * mix(.35, 1., along) * thin / uWide, keep = exp(-block * dt); sum += through * glow * thin * dt / uWide; through *= keep;
  }
  color = vec4(film(sum * uPower * uGain), (1. - through) * min(uPower, 1.));
}`;

/** High up nothing holds the gas together. It goes out to all sides, as a wide fan that is thin enough to look through. */
const FAN_V = `${LENS}
out vec3 vRay;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vRay = transpose(uView) * vec3((q - uShift) / uLens, -1.); gl_Position = vec4(q, .9999, 1.); }`;
const FAN_F = `${NOISE_MAP}${FILM}
in vec3 vRay; out vec4 color; uniform mat3 uAxes; uniform vec3 uEye, uTint, uInner; uniform float uSize, uWider, uOpen, uTime, uGain;
void main() {
  vec3 d = normalize(uAxes * vRay), e = uEye; float mid = -dot(e, d); vec3 close = e + d * mid; float past = max(length(close), uSize * .35), f0 = atan(-mid / past), f1 = 1.5607; vec3 sum = vec3(0.);
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int i = 0; i < 14; i++) {
    float u = tan(mix(f0, f1, (float(i) + dither) / 14.)); vec3 p = close + d * u * past; float far = length(p); vec3 q = p / far; float wide = acos(clamp(q.z, -1., 1.)) / uOpen;
    float shape = exp(-wide * wide * 1.4) + .35 * exp(-wide * wide * 5.), edge = far / uWider, streak = .7 + .6 * noise(vec3(q.xy * 5., log(far + 1.) * 2.2 - uTime * 3.));
    float rim = smoothstep(1.15, .75, edge) * (1. + 1.6 * smoothstep(.45, .95, edge)); sum += (uTint * rim + uInner * exp(-far / (uSize * 14.))) * shape * streak;
  }
  color = vec4(film(sum * uSize * (f1 - f0) / 14. / past * uGain), 0.);
}`;

/**
 * The same from far away, high above the ground. There the gas spreads as far as what is left of the air lets it, which makes a bowl that is open
 * at the back, with the rocket just inside its nose. It shines in the sunlight, except for what is still in the shadow of the Earth. All of this is in
 * km, along the axes of the fire. uNose is how far the nose of the bowl is ahead of the engines, uLong how far back one can see it, and uFrom the
 * way from the middle of the Earth. uInner is the light of the fire itself.
 */
const BELL_F = `${NOISE_MAP}${FILM}
in vec3 vRay; out vec4 color; uniform mat3 uAxes; uniform vec3 uEye, uTint, uInner, uFrom, uSunny; uniform float uNose, uLong, uTime;
/** The sunlight at a point. Near the edge of the shadow it has crossed a lot of air, and is red. */
vec3 sunAt(vec3 p) {
  vec3 q = uFrom + p; float s = dot(q, uSunny), high = s > 0. ? 1e3 : sqrt(max(dot(q, q) - s * s, 0.)) - 6378.;
  return mix(vec3(1., .46, .20), vec3(1.), smoothstep(8., 75., high)) * smoothstep(5., 40., high);
}
void main() {
  // Inside the bowl, r² < 4 n (z + n). Count from the point of the ray that is closest to the engines, because that keeps the numbers small.
  vec3 d = normalize(uAxes * vRay), o = uEye - d * dot(uEye, d); float mid = -dot(uEye, d), n = uNose, a = max(dot(d.xy, d.xy), 1e-6), b = dot(o.xy, d.xy) - 2. * n * d.z, k = b * b - a * (dot(o.xy, o.xy) - 4. * n * (o.z + n));
  if (k <= 0.) discard;
  k = sqrt(k); float from = max((-b - k) / a, -mid), to = (-b + k) / a, back = (uLong * 6. - o.z) / d.z; if (d.z > 1e-4) to = min(to, back); if (d.z < -1e-4) from = max(from, back);
  if (to <= from) discard;
  // It is densest near its axis, so look there more closely.
  float mean = -dot(o.xy, d.xy) / a, wide = max(sqrt(4. * n * max(o.z + d.z * mean + n, n * .3)) * .9, length(o.xy + d.xy * mean)), f0 = atan((from - mean) / wide), f1 = atan((to - mean) / wide);
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 sum = vec3(0.);
  for (int i = 0; i < 30; i++) {
    float u = tan(mix(f0, f1, (float(i) + .35 + .3 * dither) / 30.)); vec3 p = o + d * (mean + u * wide); float behind = max(p.z + n, n * .01), r = dot(p.xy, p.xy) / (4. * n * behind);
    float gas = .20 + 1.7 * smoothstep(.42, .88, r) * smoothstep(1., .90, r) + 1.3 * exp(-r * 11.), swirl = .55 + .9 * noise(vec3(p.xy / sqrt(4. * n * behind) * 2.6 + 7., log(behind / n + .2) * 1.7 - uTime * .22));
    sum += (uTint * sunAt(p) + uInner / (1. + dot(p, p) / (9. * n * n))) * gas * swirl * n / (behind + n * .5) * exp(-max(p.z, 0.) / uLong) * smoothstep(6., 2.5, p.z / uLong) * (1. + u * u);
  }
  color = vec4(film(sum * wide * (f1 - f0) / 30. / n), 0.);
}`;

/** The fire of a rocket so far away that it is only a short bright line, and white where it leaves the engines. */
const STREAK_V = `${LENS}
uniform vec3 uAt, uAlong, uSide; uniform float uLong, uWide, uDeepAt; out vec2 vQ;
void main() { vQ = vec2(float(gl_VertexID & 1) * 2. - 1., mix(-.3, 1., float(gl_VertexID >> 1))); gl_Position = lens(uAt + uAlong * vQ.y * uLong + uSide * vQ.x * uWide); gl_Position.z = uDeepAt * gl_Position.w; }`;
const STREAK_F = `${FILM}
in vec2 vQ; out vec4 color; uniform vec3 uHeart, uBody;
void main() {
  float y = max(vQ.y, 0.), x = vQ.x / mix(.34, .60, sqrt(y)); vec3 c = uHeart * exp(-x * x * 4.5 - y * 6.) + uBody * exp(-x * x * 1.9 - y * 2.4) * smoothstep(1., .55, y);
  color = vec4(max(film(c * smoothstep(-.3, .02, vQ.y) * smoothstep(1., .7, abs(vQ.x))), 0.), 0.);
}`;

/** Smoke is made of soft balls. Each instance: where it is, how large, how dense, a number of its own, how much it glows, and how dark it is. */
const PUFF_V = `${LENS}${DEEP}
in vec4 aBall, aLook; out vec2 vQ; out vec3 vP; flat out vec4 vLook; flat out float vSize; uniform vec3 uRight, uTop;
void main() { vQ = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * 1.25; vec3 p = aBall.xyz + (uRight * vQ.x + uTop * vQ.y) * aBall.w; vP = p; vLook = aLook; vSize = aBall.w; gl_Position = lens(p); gl_Position.z = uDeep.x * gl_Position.w + uDeep.y; }`;
const PUFF_F = `${NOISE_MAP}${FILM}${LIGHT}
in vec2 vQ; in vec3 vP; flat in vec4 vLook; flat in float vSize; out vec4 color; uniform vec3 uRight, uTop, uAhead, uSmoke; uniform float uGain, uTime;
void main() {
  float r2 = dot(vQ, vQ); if (r2 > 1.55) discard; vec3 at = vec3(vQ, vLook.y * 71.); float big = noise(at * vec3(1.6, 1.6, 1.)), mid = noise(at * vec3(3.7, 3.7, 1.) + 11.), small = noise(at * vec3(8.6, 8.6, 1.) + 29.);
  float lumps = big * .5 + mid * .32 + small * .18, r = sqrt(r2) + (lumps - .5) * .95, body = smoothstep(1., .28, r), alpha = 1. - exp(-body * vLook.x * 2.6); if (alpha < .004) discard;
  // Which way its surface faces: outward, and out of every lump.
  vec3 n = normalize(uRight * (vQ.x + (big - .5) * 1.1 + (mid - .5) * .8) + uTop * (vQ.y + (noise(at * vec3(1.6, 1.6, 1.) + 5.) - .5) * 1.1 + (noise(at * vec3(3.7, 3.7, 1.) + 16.) - .5) * .8) - uAhead * sqrt(max(.05, 1. - min(r2, .95))));
  float facing = dot(n, uSun), lit = pow(clamp(facing * .55 + .5, 0., 1.), 1.4), behind = pow(max(dot(normalize(vP), uSun), 0.), 6.);
  vec3 sun = uSunlight * (lit * (.62 + .38 * smoothstep(.2, .8, lumps)) + behind * (1. - body) * .9), sky = mix(uBelow, uAbove, smoothstep(-.7, .8, dot(n, uUp))) * (.72 + .5 * lumps);
  vec3 white = mix(uSmoke, vec3(.18, .165, .15), vLook.w), c = white * (sun * .82 + sky + uLamps * .5) + white * glowAt(vP, n, .8) + vLook.z * vec3(1., .50, .16) * (.5 + lumps) * body;
  color = veiled(film(c * uGain), vP) * alpha;
}`;

/** The smoke behind it is a long ribbon that always faces us, shaded like a tube. Its lumps stay where they are in the air, and grow as it spreads. */
const TRAIL_V = `${LENS}${DEEP}
in vec4 aBall, aSide, aMore; out vec3 vP, vSide, vSun; out vec4 vMore; out float vU;
void main() { vU = aSide.w; vSide = aSide.xyz; vSun = 1.9 * exp(-vec3(.0571, .1208, .2250) * min(aMore.w, 400.)); vP = aBall.xyz + aSide.xyz * (aSide.w * aBall.w); vMore = vec4(aBall.w, aMore.xyz); gl_Position = lens(vP); gl_Position.z = uDeep.x * gl_Position.w + uDeep.y; }`;
const TRAIL_F = `${NOISE_MAP}${FILM}${LIGHT}
in vec3 vP, vSide, vSun; in vec4 vMore; in float vU; out vec4 color; uniform vec3 uSmoke; uniform float uGain;
vec3 lumps(vec3 q) { float a = noise(q * 1.3), b = noise(q * 2.9 + 11.), c = noise(q * 6.7 + 29.); return vec3(a, b, a * .5 + b * .32 + c * .18); }
void main() {
  float wide = vMore.x, octave = log2(max(wide, .1)), low = floor(octave); vec3 q = vec3(vU * wide, vMore.y, 3.) / exp2(low), two = mix(lumps(q), lumps(q * .5), octave - low);
  float r = abs(vU) + (two.z - .5) * 1.05, body = smoothstep(1., .22, r), alpha = 1. - exp(-body * vMore.z * 2.4); if (alpha < .004) discard;
  vec3 back = normalize(-vP), side = normalize(vSide), out_ = normalize(back - side * dot(back, side)), n = normalize(side * (vU + (two.x - .5) * 1.3) + out_ * sqrt(max(.05, 1. - min(vU * vU, .95))) + (two.y - .5) * cross(side, out_) * 1.4);
  float lit = pow(clamp(dot(n, uSun) * .55 + .5, 0., 1.), 1.4), behind = pow(max(dot(-back, uSun), 0.), 6.);
  vec3 c = uSmoke * (vSun * (lit * (.62 + .38 * smoothstep(.2, .8, two.z)) + behind * (1. - body) * .9) * .82 + mix(uBelow, uAbove, smoothstep(-.7, .8, dot(n, uUp))) * (.72 + .5 * two.z) + glowAt(vP, n, .8)) + vMore.w * vec3(1., .50, .16) * (.5 + two.z) * body;
  color = veiled(film(c * uGain), vP) * alpha;
}`;

/** The ground around the pad. Up close a photograph with 30 meters a dot is only a blur, so give it grain, a pad of concrete, and what shadow and fire do there. */
const YARD_V = `${LENS}
uniform vec3 uAt, uEast, uNorth; uniform float uReach; out vec2 vM; out vec3 vP;
void main() { vM = (vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.) * uReach; vP = uAt + uEast * vM.x + uNorth * vM.y; gl_Position = lens(vP); }`;
const GRAIN_F = `${NOISE_MAP}
in vec2 vM; in vec3 vP; out vec4 color; uniform float uReach, uFade;
void main() {
  float far = length(vP), fine = length(fwidth(vM)), sum = 0., size = 46., weight = .20; vec2 q = vM + (vec2(noise(vec3(vM / 31., 1.)), noise(vec3(vM / 31., 9.))) - .5) * 14.;
  for (int i = 0; i < 6; i++) { sum += (noise(vec3(q / size, float(i) * 7.)) - .5) * weight * smoothstep(1.1, .35, fine / size); size *= .41; }
  color = vec4(vec3(.5 + sum * uFade * smoothstep(uReach, uReach * .4, length(vM))), 1.);
}`;
const PAD_F = `${NOISE_MAP}${FILM}${LIGHT}
in vec2 vM; in vec3 vP; out vec4 color; uniform vec4 uTall; uniform vec3 uFoot, uAlong; uniform vec2 uWay; uniform vec3 uEast, uNorth, uShip; uniform float uPad, uFade, uGain, uReach, uTime;
/** How much of the Sun a tall round thing hides there. uTall has its radius, its length, and how far its foot is above the ground. */
float hides(vec3 p) {
  vec3 o = p - uFoot; float b = dot(uSun, uAlong), d = dot(uSun, o), e = dot(uAlong, o), k = 1. - b * b; if (k < 1e-4) return 1.;
  float s = (b * e - d) / k, t = (e - b * d) / k; if (s < 0.) return 1.; t = clamp(t, 0., uTall.y); s = dot(uAlong * t - o, uSun); float away = length(o + uSun * s - uAlong * t), soft = .05 + max(s, 0.) * .0047;
  return smoothstep(uTall.x - soft, uTall.x + soft, away);
}
void main() {
  float r = length(vM), fine = length(fwidth(vM)), along = dot(vM, uWay), across = dot(vM, vec2(-uWay.y, uWay.x)); vec3 up = uUp; float shadow = hides(vP), cover = 0.; vec3 c = vec3(0.);
  float patches = noise(vec3(vM * .11, 3.)) * .5 + noise(vec3(vM * .43, 5.)) * .3 + noise(vec3(vM * 2.1, 8.)) * .2;
  vec3 light = max(dot(up, uSun), 0.) * uSunlight * shadow + uAbove, fire = glowAt(vP, up, .1);
  if (uShip.x < 1.) {
    float apron = smoothstep(fine, -fine, r - uPad), road = smoothstep(fine, -fine, abs(across) - 4.2) * step(0., -along) * smoothstep(uPad * 7., uPad * 5., -along), ditch = smoothstep(fine, -fine, max(abs(along) - uPad * .62, abs(across) - uPad * .085)) * smoothstep(-fine, fine, abs(along) - uPad * .12);
    vec2 slab = abs(fract(vec2(along, across) / 7.5) - .5) * 7.5; float joint = smoothstep(.10 + fine, .02, 3.75 - max(slab.x, slab.y)) * smoothstep(.7, .15, fine);
    vec3 stone = vec3(.33, .32, .30) * (.72 + .55 * patches) * (1. - .28 * joint) * mix(1., .55, exp(-r / (uPad * .20))) * mix(1., .30, ditch); cover = max(apron, road * .8); c = mix(vec3(.13, .13, .135) * (.8 + .4 * patches), stone, apron) * (light + fire);
  } else { // the sea around a ship, wherever the photograph puts the coast
    vec3 v = normalize(-vP), w = vec3(noise(vec3(vM * .16, uTime * .3)), noise(vec3(vM * .16 + 40., uTime * .3)), 0.) - .5 + (vec3(noise(vec3(vM * .8, uTime * .7)), noise(vec3(vM * .8 + 40., uTime * .7)), 0.) - .5) * .6 * smoothstep(1.2, .3, fine);
    vec3 n = normalize(up + (uEast * w.x + uNorth * w.y) * .34 * smoothstep(9., 1., fine)), back = reflect(-v, n); float bright = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.), hull = length(max(abs(vec2(along, across)) - uShip.xy, 0.));
    c = vec3(.012, .036, .052) * light + uAbove * mix(1.7, .9, max(dot(back, up), 0.)) * bright + uSunlight * shadow * (pow(max(dot(back, uSun), 0.), 180.) * 2.4 + pow(max(dot(back, uSun), 0.), 18.) * .05) + uFirelight * pow(max(dot(back, normalize(uFire - vP)), 0.), 26.) * bright * 3. / (dot(uFire - vP, uFire - vP) + 900.);
    c *= 1. - .55 * exp(-hull / 5.); cover = smoothstep(uReach, uReach * .45, r);
  }
  // On bare ground only the shadow shows, and the light of the fire.
  float dark = (1. - shadow) * .62 * smoothstep(.02, .12, dot(up, uSun)); vec3 shine = film(vec3(.16, .15, .12) * fire * uGain);
  color = vec4(film(c * uGain) * cover + shine * (1. - cover), max(cover, dark * (1. - cover))) * uFade;
}`;

/** A bright light spreads in the lens. */
const GLOW_F = `
in vec2 vQ; out vec4 color; uniform vec3 uTint;
void main() { float r = length(vQ), grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; vec3 c = uTint * (exp(-r * r * 7.) * .55 + exp(-r * 4.2) * .45) * smoothstep(1., .7, r); color = vec4(max(c + step(.001, c) * grain / 255., 0.), 0.); }`;
const GLOW_V = `${LENS}
uniform vec3 uAt, uRight, uTop; uniform float uSize, uDeepAt; out vec2 vQ;
void main() { vQ = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = lens(uAt + (uRight * vQ.x + uTop * vQ.y) * uSize); gl_Position.z = uDeepAt * gl_Position.w; }`;

/** The numbers that put a distance into the depth of the sheet. */
export const depths = (near, far) => [(far + near) / (far - near), (-2 * far * near) / (far - near)];

export function rocketry(gl) {
  const sheet = sheetOf(gl);
  let hull, fire, fan, bell, streak, puff, trail, grain, pad, glow, ball, ribbon, look;
  const box = () => {
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 36);
  };
  const square = () => {
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  return {
    sheet,
    /** The programs take a moment to build, so only do that once somebody needs them. */
    ready() {
      if (hull) return;
      sheet.ready();
      hull = program(gl, HULL_V, HULL_F);
      fire = program(gl, FIRE_V, FIRE_F);
      fan = program(gl, FAN_V, FAN_F);
      bell = program(gl, FAN_V, BELL_F);
      streak = program(gl, STREAK_V, STREAK_F);
      puff = program(gl, PUFF_V, PUFF_F);
      trail = program(gl, TRAIL_V, TRAIL_F);
      grain = program(gl, YARD_V, GRAIN_F);
      pad = program(gl, YARD_V, PAD_F);
      glow = program(gl, GLOW_V, GLOW_F);
      const list = (p, names, each) => {
        const buffer = gl.createBuffer(),
          vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        names.forEach((name, i) => {
          gl.enableVertexAttribArray(p.at(name));
          gl.vertexAttribPointer(p.at(name), 4, gl.FLOAT, false, names.length * 16, i * 16);
          gl.vertexAttribDivisor(p.at(name), each);
        });
        gl.bindVertexArray(null);
        return { buffer, vao };
      };
      ball = list(puff, ['aBall', 'aLook'], 1);
      ribbon = list(trail, ['aBall', 'aSide', 'aMore'], 0);
    },
    /** Take over the shape of a piece: see clay.js. */
    shape(mesh) {
      const vao = gl.createVertexArray(),
        corners = gl.createBuffer(),
        index = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.corners, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
      for (const [name, n, type, even, at] of [['aAt', 3, gl.FLOAT, false, 0], ['aFace', 3, gl.BYTE, true, 12], ['aPaint', 4, gl.UNSIGNED_BYTE, true, 16]]) {
        gl.enableVertexAttribArray(hull.at(name));
        gl.vertexAttribPointer(hull.at(name), n, type, even, STRIDE, at);
      }
      gl.bindVertexArray(null);
      return { vao, corners, index, count: mesh.index.length };
    },
    drop({ vao, corners, index }) {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(corners);
      gl.deleteBuffer(index);
    },
    /** Where the nozzles are, as a small picture, for the fire right below them. `spots` go from -1 to 1. */
    nest(spots) {
      const n = 64,
        data = new Uint8Array(n * n);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          let most = 0;
          for (const s of spots) {
            const far = Math.hypot(((x + 0.5) / n - 0.5) * 2.4 - s.x, ((y + 0.5) / n - 0.5) * 2.4 - s.y) / s.r;
            most = Math.max(most, Math.min(1, Math.max(0, (1.12 - far) * 4)));
          }
          data[y * n + x] = Math.round(most * 255);
        }
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    },
    dropNest: t => gl.deleteTexture(t),

    /** The ground around the pad, onto the picture itself. Or the sea around a `ship`, of which it has half the length and half the width. */
    yard(f, light, { at, east, north, reach, fade, pad: wide, tall, foot, along, way, ship }) {
      const place = { ...f.view, uAt: at, uEast: east, uNorth: north, uReach: reach, uFade: fade, uNoise: gl.noise };
      if (fade <= 0) return;
      gl.enable(gl.BLEND);
      if (!ship) {
        gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR);
        grain.use(place);
        square();
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      pad.use({ ...place, ...light, ...(!ship && { uReach: Math.max(wide * 8, tall[1] * 6) }), uPad: wide, uTall: [...tall, 0, 0], uFoot: foot, uAlong: along, uWay: way, uShip: ship ?? [0, 0, 0] });
      square();
    },
    /** Start a sheet. From now on, everything goes there until it is laid over the picture. */
    open(f, { near, far }) {
      look = { ...f.view, uDeep: depths(near, far) };
      look.deepAt = d => look.uDeep[0] + look.uDeep[1] / Math.max(d, near * 1.01);
      sheet.open(f.px.w, f.px.h);
    },
    /** Pieces of the rocket, or of the tower: { shape, at, turn, cans, soot, long, hot }. */
    hulls(pieces, light) {
      for (const { shape, at, turn, cans = [], soot = 0, long = 1, hot = [0, 0, 1] } of pieces) {
        const list = cans.slice(0, 7);
        hull.use({
          ...look,
          ...light,
          uNoise: gl.noise,
          uAt: at,
          uTurn: turn,
          uCans: new Float32Array(28).map((_, i) => list[i >> 2]?.can[i & 3] ?? 0),
          uEnds: new Float32Array(14).map((_, i) => list[i >> 1]?.ends[i & 1] ?? 0),
          uCanCount: list.length,
          uSoot: soot,
          uLong: long,
          uHot: hot,
        });
        gl.bindVertexArray(shape.vao);
        gl.drawElements(gl.TRIANGLES, shape.count, gl.UNSIGNED_INT, 0);
      }
    },
    /** From here on things are laid over each other instead of hiding each other. Solid ones still hide them. */
    soften() {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
    },
    fire(f, { at, axes, wide, long, spread, power, nest, deep, floor = 1e9, heart, body, rim, thick, shock, jet, steps, gain }) {
      const far = long * 1.55,
        widest = (wide * 1.1 + (far * spread) / (1 + (far * spread) / (wide * 26))) * 1.52;
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      fire.use({
        ...look,
        uAt: at,
        uAxes: axes,
        uNear: -wide * 0.05,
        uFar: far,
        uWidest: widest,
        uDeepAt: look.deepAt(deep),
        uEye: axes.map(a => -(a[0] * at[0] + a[1] * at[1] + a[2] * at[2])),
        uHeart: heart,
        uBody: body,
        uRim: rim,
        uNest: nest,
        uNoise: gl.noise,
        uWide: wide,
        uLong: long,
        uSpread: spread,
        uPower: power,
        uTime: f.view.uTime % 64,
        uThick: thick,
        uShock: shock,
        uJet: jet,
        uGain: gain,
        uSteps: steps,
        uFloor: floor,
      });
      box();
      gl.disable(gl.CULL_FACE);
    },
    fan(f, { at, axes, size, wider, open, tint, inner, gain }) {
      gl.disable(gl.DEPTH_TEST);
      fan.use({ ...look, uAxes: axes, uEye: axes.map(a => -(a[0] * at[0] + a[1] * at[1] + a[2] * at[2])), uNoise: gl.noise, uSize: size, uWider: wider, uOpen: open, uTint: tint, uInner: inner, uTime: f.view.uTime % 64, uGain: gain });
      square();
      gl.enable(gl.DEPTH_TEST);
    },
    /** The gas high above the ground, as seen from below. `at` is where it comes out, in meters from the eye, and `from` that place from the middle of the Earth, in km. */
    bell(f, { at, axes, nose, long, tint, inner, from, sun }) {
      const along = v => axes.map(a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]);
      gl.disable(gl.DEPTH_TEST);
      bell.use({ ...look, uAxes: axes, uEye: along(at).map(v => -v / 1000), uFrom: along(from), uSunny: along(sun), uNoise: gl.noise, uNose: nose, uLong: long, uTint: tint, uInner: inner, uTime: f.view.uTime % 512 });
      square();
      gl.enable(gl.DEPTH_TEST);
    },
    /** Fire that is hardly larger than a dot, from `at` along `along`. */
    streak(f, { at, along, side, long, wide, heart, body, deep }) {
      streak.use({ ...look, uAt: at, uAlong: along, uSide: side, uLong: long, uWide: wide, uHeart: heart, uBody: body, uDeepAt: look.deepAt(deep) });
      square();
    },
    /** `list` has eight numbers for each ball of smoke, the farthest first. */
    puffs(f, light, list, count, smoke) {
      if (!count) return;
      puff.use({ ...look, ...light, uRight: f.right, uTop: f.up, uAhead: f.fwd, uNoise: gl.noise, uSmoke: smoke });
      gl.bindVertexArray(ball.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, ball.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, list.subarray(0, count * 8), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
    /** `list` has twelve numbers for each corner, two corners for every place along it: the place and how wide it is, which way its edge is, and [along, dense, glowing, how much air the sunlight crosses to get there]. */
    trail(f, light, list, corners, smoke) {
      if (corners < 4) return;
      trail.use({ ...look, ...light, uNoise: gl.noise, uSmoke: smoke });
      gl.bindVertexArray(ribbon.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, ribbon.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, list.subarray(0, corners * 12), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, corners);
    },
    /** Light that spreads in the lens around something bright. */
    glow(f, { at, size, tint, deep }) {
      glow.use({ ...look, uAt: at, uRight: f.right, uTop: f.up, uSize: size, uTint: tint, uDeepAt: look.deepAt(deep) });
      square();
    },
    close(f, options) {
      gl.depthMask(true);
      gl.bindVertexArray(null);
      sheet.lay(f, options);
    },
  };
}
