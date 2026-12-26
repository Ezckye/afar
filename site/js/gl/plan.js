// The ground from right above, from a hand's breadth to some kilometers up: a photo on the grass of a park, and the town around it. All of that is made up, because no map of the whole Earth is that fine. The higher up, the
// more it gives way to the map that is there.
import { program } from './core.js';
import { FILM, NOISE_MAP } from './shared.js';

const V = `void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;

/** How the town is laid out. All lengths are in meters. Each part of it has streets of its own that lean their own way, and a wide one runs around it. */
const TOWN = `
const float PART = 1400., LOW = 26., TALL = 122.;
float dice(vec2 p) { vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
// The part that a point is in: which one, how its streets lean, how large its blocks are, how far it is to the wide street around it and along that, and which way that street lies.
mat2 gLean; vec2 gWho, gBlock, gOver, gQ, gMid; float gRim, gRun;
void partOf(vec2 p) {
  vec2 i = floor(p / PART + .5), a = vec2(0.), b = vec2(1e5); float near = 1e12, next = 1e12; gWho = vec2(0.);
  for (int n = 0; n < 9; n++) {
    vec2 k = i + vec2(n % 3 - 1, n / 3 - 1), m = k == vec2(0.) ? vec2(0.) : (k + (vec2(dice(k + 40.3), dice(k + 47.9)) - .5) * .7) * PART; float d = dot(p - m, p - m);
    if (d < near) { next = near; b = a; near = d; a = m; gWho = k; } else if (d < next) { next = d; b = m; }
  }
  bool ours = gWho == vec2(0.); vec2 to = normalize(b - a); gRim = (next - near) * .5 / length(b - a); gRun = dot(p, vec2(-to.y, to.x));
  float way = ours ? .21 : (dice(gWho + 5.5) - .5) * 1.5; gLean = mat2(cos(way), sin(way), -sin(way), cos(way)); gOver = gLean * to; gQ = gLean * (p - a); gMid = a;
  gBlock = ours ? vec2(214., 148.) : vec2(150., 100.) + vec2(120., 70.) * vec2(dice(gWho + 8.1), dice(gWho + 2.9));
}
float rimAt(vec2 q) { return gRim - dot(q - gQ, gOver); }
/** Where the street after a block is, and half of its width: every third one is wide. */
vec2 line(vec2 n) { vec2 by = vec2(dice(vec2(n.x, gWho.x * 7. + gWho.y + .5)), dice(vec2(gWho.x + gWho.y * 5. + .5, n.y))) - .5; if (gWho == vec2(0.)) by *= step(vec2(.6), abs(n + .5)); return (n + .5 + .34 * by) * gBlock; }
vec2 halves(vec2 n) { return mix(vec2(6.5), vec2(12.5), step(abs(mod(n, 3.) - 1.), vec2(.1))); }
/** A block between streets: its number, its middle, half of its size, what is on it (< .34 rows of houses, < .6 houses around a yard, < .76 towers, < .84 halls, then only green), a number of its own, and how high its houses are. */
struct Block { vec2 i, mid, wide; float kind, own, high; };
Block blockOf(vec2 q) {
  Block b; b.i = floor(q / gBlock + .5); b.i += step(line(b.i), q) - 1. + step(line(b.i - 1.), q); vec2 lo = line(b.i - 1.) + halves(b.i - 1.), hi = line(b.i) - halves(b.i); b.mid = (lo + hi) * .5; b.wide = (hi - lo) * .5;
  b.kind = dice(b.i + gWho * 3.7 + 4.7); b.own = dice(b.i + gWho * 5.1 + 9.1); if (gWho == vec2(0.) && max(abs(b.i.x), abs(b.i.y)) < 1.5) b.kind = b.i == vec2(0.) ? 2. : b.kind * .6; // the park, and nothing tall next to it
  b.high = b.kind < .34 ? 16. + 8. * b.own : b.kind < .6 ? 17. + 8. * b.own : b.kind < .76 ? 13. : b.kind < .84 ? 9. + 5. * b.own : 0.; return b;
}
/** How far it is to the next wall of its houses. Less than 0 is inside. */
float walls(Block b, vec2 q) {
  if (b.high < 1.) return 9.; vec2 f = q - b.mid, w = b.wide - 6.; float d;
  if (b.kind < .34) { vec2 n = max(vec2(1.), floor(2. * w / vec2(58., 31.) + .4)), u = (f + w) / (2. * w) * n, k = clamp(floor(u), vec2(0.), n - 1.); d = box((u - k - .5) * 2. * w / n, vec2(w.x / n.x - 4.2, 6.2)); }
  else if (b.kind < .6) { float outer = box(f, w); d = max(outer, -(outer + 13.)); if (b.own > .35) d = min(d, max(outer, abs(f.x - (b.own - .65) * w.x) - 6.)); }
  else if (b.kind < .76) d = box(f, w * vec2(.96, .9));
  else { float u = f.x < 0. ? -1. : 1.; d = box(f - vec2(u * w.x * .5, 0.), vec2(w.x * .5 - 5., w.y * (.6 + .36 * dice(b.i + u)))); }
  return max(d, 22. - rimAt(q));
}
/** The highest point at which a ray is inside of a tower, or 0. It starts at height z, and goes on by d for each meter that it climbs. That tower: its middle, half of its size, how high it is, and a number of its own. */
struct Tower { vec2 mid, wide; float high, own; };
float towers(vec2 q, vec2 d, float z, out Tower which) {
  float best = 0.; d += 1e-5;
  for (int n = 0; n < 5; n++) {
    Block b = blockOf(q + d * (TALL - z) * float(n) * .25); if (b.kind < .6 || b.kind >= .76) continue;
    for (float u = -1.; u < 2.; u += 2.) {
      Tower t; t.own = dice(b.i + u * 3. + gWho + 6.); t.high = 50. + 70. * t.own; t.wide = vec2(12. + 5. * t.own, 12. + 5. * b.own); t.mid = b.mid + vec2(u * b.wide.x * .5, (dice(b.i + u) - .5) * b.wide.y * .5);
      if (rimAt(t.mid) < .9 * t.high) continue; vec2 o = t.mid - q, a = (o - t.wide) / d, c = (o + t.wide) / d, lo = min(a, c), hi = max(a, c); float to = min(min(hi.x, hi.y), t.high - z);
      if (max(max(lo.x, lo.y), 0.) < to && z + to > best) { best = z + to; which = t; }
    }
  }
  return best;
}`;

const F = `${FILM}${NOISE_MAP}${TOWN}
uniform sampler2D uLawn, uPhoto, uPaper, uUnder; uniform vec2 uSize, uLens, uShift, uWide, uBy; uniform vec3 uSheet, uSun, uLight, uFill, uAir; uniform vec3 uEye; uniform mat3 uLook; uniform float uDot, uFade, uOpen, uTime, uTown, uSnow; out vec4 color;
const float TILE = .5;
float wide1; // how much of the ground a dot of the picture covers, in meters
float over(float inside) { return clamp(.5 - inside / wide1, 0., 1.); } // how much of a dot of the picture something covers
float fine(float size) { return smoothstep(1., .35, wide1 / size); } // whether something of this size can still be told
vec2 toSun;
const mat2 ASKEW = mat2(.7986, .6018, -.6018, .7986), LEFT = mat2(.4540, .8910, -.8910, .4540);
/** Light and dark spots, always as fine as the picture can show, whatever the height. */
float grain(vec2 p) {
  float l = log2(wide1 * 2.4), k = floor(l), w = l - k; float a = noise(vec3((mod(k, 2.) < 1. ? ASKEW : LEFT) * p / exp2(k), 31. + k)), b = noise(vec3((mod(k, 2.) < 1. ? LEFT : ASKEW) * p / exp2(k + 1.), 32. + k)), c = noise(vec3((mod(k, 2.) < 1. ? ASKEW : LEFT) * p / exp2(k + 2.), 33. + k));
  return (a - .5) * (1. - w) + b - .5 + (c - .5) * w;
}
// --- The park ---
/** Two paths, by how far away their rims are, and a pond. */
float pathAt(float x) { return -16. + 13. * sin(x / 31.) + 5. * sin(x / 13. + 2.); }
float otherAt(float y) { return 34. + 15. * sin(y / 37. + 1.) + 4. * sin(y / 11.); }
float pathsTo(vec2 p) { return uTown < .5 ? 1e3 : min(abs(p.y - pathAt(p.x)) * .93, abs(p.x - otherAt(p.y)) * .9) - 1.6; }
float pondTo(vec2 p) { if (uTown < .5) return 1e3; vec2 o = p - vec2(-47., 33.); return length(o * vec2(.72, 1.)) - 15. - 6. * noise(vec3(o / 13., 4.)); }
/** Whether a tree stands there. */
bool grows(vec2 m, float d) {
  if (uSnow > .5) return false;
  if (uTown < .5) return length(m) > 13. && d < .7 * smoothstep(.44, .58, noise(vec3(m / 85., 3.)) * .7 + noise(vec3(m / 23., 9.)) * .3);
  vec2 q = gLean * (m - gMid); Block b = blockOf(q); vec2 e = b.wide - abs(q - b.mid); if (min(e.x, e.y) < 2.5 || rimAt(q) < 22.) return false;
  if (b.kind > 1.5) return d < .60 * smoothstep(12., 26., length(m)) && pathsTo(m) > 1.2 && pondTo(m) > 1.;
  return d < (b.kind < .6 ? .34 : b.kind < .84 ? .16 : b.kind < .93 ? .55 : .1);
}
/** The tree above a point: how high its crown is there, which way its leaves lean, and a number of its own. */
vec4 trees(vec2 p, float cell) {
  vec4 best = vec4(0.); vec2 i = floor(LEFT * p / cell);
  for (int n = 0; n < 9; n++) {
    vec2 k = i + vec2(n % 3 - 1, n / 3 - 1); float d = dice(k + 21.7); if (d > .7) continue; vec2 m = (k + .5 + (vec2(dice(k + 3.1), dice(k + 7.7)) - .5) * .8) * cell * LEFT, o = p - m; float r = cell * mix(.26, .52, dice(k + 11.3)), q = length(o) / r;
    if (q > 1.3) continue; q += (noise(vec3(o / (r * .30), d * 90.)) - .5) * .5 + (noise(vec3(o / (r * .11), d * 70.)) - .5) * .16; if (q >= 1. || !grows(m, d)) continue;
    float h = r * (1.1 + .9 * sqrt(1. - max(q, 0.) * max(q, 0.))); if (h > best.x) best = vec4(h, o / r, d);
  }
  return best;
}
vec3 leaves(vec2 p, vec4 t) {
  vec2 a = ASKEW * p, b = LEFT * p, s = normalize(uSun.xy + 1e-4); float bumps = (noise(vec3(a / 1.15, 4.)) - noise(vec3((a + ASKEW * s * .5) / 1.15, 4.))) * 1.1 * fine(1.2) + (noise(vec3(b / .46, 8.)) - noise(vec3((b + LEFT * s * .2) / .46, 8.))) * .8 * fine(.5) + grain(p) * .34, lit = dot(normalize(vec3(t.yz * 1.25, .72)), uSun) + bumps, d = fract(t.w * 13.7);
  vec3 c = d < .6 ? mix(vec3(.030, .055, .014), vec3(.055, .078, .018), d / .6) : d < .86 ? vec3(.075, .075, .020) : vec3(.125, .070, .016); return c * (uFill * 1.4 + uLight * max(lit, 0.) * 1.5);
}
/** Snow that the wind has combed, for places where nothing grows. A camera lets in much less light there, so it isn't as bright here as it is. */
vec3 snow(vec2 p) {
  vec2 u = ASKEW * p, s = ASKEW * normalize(uSun.xy + 1e-4); float bumps = 0., size = .07;
  for (int n = 0; n < 5; n++) { vec2 k = vec2(1., .3) / size; float w = 40. + float(n); bumps += (noise(vec3(u * k, w)) - noise(vec3((u + s * size * .4) * k, w))) * fine(size * 1.6) * (n < 1 ? .5 : .85); size *= 4.6; }
  vec3 c = vec3(.36, .385, .42) * (1. + .55 * clamp(bumps, -.7, .7) + .10 * (noise(vec3(u / 60., 8.)) - .5)); vec2 g = floor(p / .017), o = p - (g + .5 + (vec2(dice(g), dice(g + 4.)) - .5) * .8) * .017; return mix(c, vec3(1.2), over(length(o) - .0006) * step(.6, dice(g + 8.)) * fine(.003));
}
/** Grass, from single blades to the color of a lawn, with daisies and fallen leaves in it. */
vec3 lawn(vec2 p) {
  if (uSnow > .5) return snow(p);
  vec3 a = texture(uLawn, p / TILE).rgb, b = texture(uLawn, mat2(.8, .6, -.6, .8) * p / (TILE * 1.13) + .37).rgb, c = mix(a, b, smoothstep(.44, .56, noise(vec3(p / .19, 1.)))); c *= c;
  vec2 u = ASKEW * p, v = LEFT * p; float patchy = noise(vec3(u / 1.9, 3.)) * .32 + noise(vec3(v / 6.1, 5.)) * .34 + noise(vec3(u / 23., 7.)) * .34; c *= (.66 + .68 * patchy) * (1. + .42 * grain(p) * smoothstep(.001, .012, wide1));
  c = mix(c, vec3(dot(c, vec3(.4, .5, .1))) * vec3(1.18, 1.02, .50), .5 * smoothstep(.46, .80, noise(vec3(v / 3.1, 11.)) * .3 + noise(vec3(u / 8.7, 12.)) * .35 + noise(vec3(v / 31., 13.)) * .35)); c = mix(c, vec3(dot(c, vec3(.3, .6, .1))), .22 * smoothstep(.02, .6, wide1));
  if (wide1 < .02) { vec2 k = floor(p / .21), o = p - (k + .5 + (vec2(dice(k), dice(k + 9.)) - .5) * .7) * .21; float r = length(o), many = smoothstep(.56, .74, noise(vec3(p / 1.3, 17.))) * .5 * smoothstep(.16, .3, length(p)); if (dice(k + 5.) < many) { float way = atan(o.y, o.x); c *= 1. - .5 * over(length(o + toSun * .006) - .010); c = mix(c, vec3(.62, .62, .58), over(r - .0095 - .0022 * cos(way * 13.))); c = mix(c, vec3(.62, .38, .03), over(r - .0032)); } }
  if (wide1 < .12) { vec2 k = floor(p / .42), o = p - (k + .5 + (vec2(dice(k + 2.), dice(k + 6.)) - .5) * .7) * .42; float d = dice(k + 13.), turn = d * 90.; o = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * o; if (d < .05 + .55 * smoothstep(.45, .7, noise(vec3(p / 9., 21.))) && length(p) > .3) c = mix(c, (d < .2 ? vec3(.30, .12, .02) : d < .4 ? vec3(.34, .22, .03) : vec3(.16, .075, .025)) * (.7 + .6 * dice(k)), over(length(o * vec2(1., 1.5)) + .012 * sin(atan(o.y, o.x) * 5.) - .042)); }
  return c;
}
/** Somebody from above, on their feet, and their shade. */
void somebody(vec2 o, float d, inout vec3 c, inout float shade) {
  if (abs(o.x) > 5. || abs(o.y) > 9.) return; vec2 far = -toSun * 1.55; float t = clamp(dot(o, far) / dot(far, far), 0., 1.); shade *= 1. - .75 * over(length(o - far * t) - mix(.13, .19, t * t)); shade *= 1. - .75 * over(length(o + toSun * 1.68) - .13);
  float turn = d * 40.; o = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * o; vec3 coat = d < .3 ? vec3(.30, .035, .03) : d < .5 ? vec3(.03, .06, .17) : d < .7 ? vec3(.40, .38, .34) : d < .85 ? vec3(.36, .22, .03) : vec3(.05); c = mix(c, coat, over(length(o * vec2(1., 1.75)) - .27)); c = mix(c, d < .6 ? vec3(.03, .02, .015) : vec3(.12, .07, .03), over(length(o - vec2(0., .03)) - .115));
}
/** What is on the paths and on the lawn: people, lamps, benches, and a blanket near the photo. */
void life(vec2 p, inout vec3 c, inout float shade) {
  for (int n = 0; n < 2; n++) {
    bool first = n == 0; float along = first ? p.x : p.y, to = n == 0 ? 1. : -1., k = floor((along - to * 1.25 * uTime) / 8.5), d = dice(vec2(k, float(n) + 60.)), at = (k + .5 + (d - .5) * .5) * 8.5 + to * 1.25 * uTime;
    if (d < .42) { vec2 m = first ? vec2(at, pathAt(at)) : vec2(otherAt(at), at); somebody(p - m - vec2(d * 5. - 1., .7 - d * 3.), fract(d * 57.), c, shade); }
    k = floor(along / 23.); at = (k + .5) * 23.; vec2 m = (first ? vec2(at, pathAt(at) + 2.3) : vec2(otherAt(at) + 2.4, at)), o = p - m, far = -toSun * 4.2; float t = clamp(dot(o, far) / dot(far, far), 0., 1.);
    if (abs(at) > 15.) { shade *= 1. - .7 * over(length(o - far * t) - .05) * min(1., .16 / wide1); shade *= 1. - .7 * over(length(o - far) - .2); c = mix(c, vec3(.05), over(length(o) - .17)); o -= first ? vec2(6., .2) : vec2(.2, 6.); if (!first) o = o.yx; shade *= 1. - .6 * over(box(o + toSun * .3, vec2(.95, .3))); c = mix(c, vec3(.17, .10, .055) * (.75 + .5 * step(.5, fract(o.y / .15))), over(box(o, vec2(.92, .27)))); }
  }
  vec2 o = p - vec2(2.9, 1.7); o = mat2(.94, .34, -.34, .94) * o; if (abs(o.x) + abs(o.y) < 4.) { // the blanket of a picnic
    float d = box(o, vec2(1.05, .85)) - .03 * noise(vec3(p / .2, 3.)); shade *= 1. - .5 * over(d + dot(normalize(toSun + 1e-4), vec2(0.)) - .015); vec2 s = step(.5, fract(o / .28)); c = mix(c, mix(vec3(.50, .47, .41), vec3(.36, .045, .04), (s.x + s.y) * .5) * (.86 + .28 * noise(vec3(p / .23, 5.))), over(d));
    vec2 b = o - vec2(-.45, .3); c = mix(c, vec3(.21, .125, .05) * (.7 + .6 * step(.5, fract((b.x + b.y) / .05))), over(box(b, vec2(.24, .17)))); c = mix(c, vec3(.62), over(abs(length(o - vec2(.3, -.2)) - .1) - .025)); c = mix(c, vec3(.55, .53, .5), over(length(o - vec2(.3, -.2)) - .09)); c = mix(c, vec3(.42, .03, .02), over(length(o - vec2(.33, -.18)) - .035)); b = mat2(.8, .6, -.6, .8) * (o - vec2(.45, .42)); c = mix(c, vec3(.62, .61, .57), over(box(b, vec2(.14, .1)))); c = mix(c, vec3(.2), over(max(abs(b.x) - .004, abs(b.y) - .1)) * .6);
  }
}
// --- The town ---
/** A street: how far it is to its middle, how far along it one is, half of its width, on which side one is, a number of its own, and how far it is to the next crossing. */
vec3 street(vec3 c, float off, float run, float wide, float side, float own, float end) {
  float ink = min(1., .4 / wide1); c = vec3(.066, .067, .070) * (.86 + .28 * noise(vec3(run / 3., off / 2., own)));
  float dash = wide > 9. ? min(abs(off - .16), max(abs(off - 3.7), abs(mod(run, 9.) - 4.5) - 1.6)) : max(off, abs(mod(run, 8.) - 4.) - 1.8); c = mix(c, vec3(.40), over(dash - .08) * ink * step(4., end)); c = mix(c, vec3(.42), over(max(abs(mod(off, 1.3) - .65) - .33, abs(end - 1.2) - 2.2)) * min(1., .9 / wide1) * step(off, wide - .4));
  if (end < 1. || uTown < .5) return c;
  float lane = floor(off / 3.5), v = side * (10. + 3. * dice(vec2(lane, own))), s = (run + v * uTime) / 13., k = floor(s), d = dice(vec2(k, lane * 3. + own * 7. + side)); if ((lane + 1.) * 3.5 > wide + .8 || dice(vec2(k * 1.3 + side, lane + own * 5.)) > .4) return c;
  vec2 m = vec2((s - k - .5) * 13. + (dice(vec2(k, lane + side * 4.)) - .5) * 5., off - (lane + .5) * 3.5); float car = box(m, vec2(2.1, .85)) - .1; vec3 paint = d < .34 ? vec3(.52) : d < .58 ? vec3(.025) : d < .78 ? vec3(.22) : d < .87 ? vec3(.30, .025, .02) : d < .95 ? vec3(.025, .06, .19) : vec3(.5, .33, .03);
  paint = mix(paint, vec3(.025, .03, .04), step(.55, abs(m.x + .1)) * step(abs(m.x + .1), 1.25) * step(abs(m.y), .7) * fine(.8)); c = mix(c, vec3(.012), over(box(m, vec2(2.2, .95)) - .3) * .55); return mix(c, paint, over(car) * min(1., 2.6 / wide1));
}
/** Whether the Sun gets to a point at a height, from 0 to 1. Houses are in the way, not trees. */
float sunAt(vec2 q, float z) {
  vec2 d = gLean * toSun; float per = max(length(d), .05), up = z + 1. / per;
  if (z < LOW) for (int n = 0; n < 7; n++) { if (up > LOW) break; vec2 s = q + d * (up - z); Block b = blockOf(s); float w = walls(b, s); if (w < 0. && b.high > up) return 0.; up += (w < 0. ? 4. : max(w, 1.6)) / per; }
  Tower t; return towers(q, d, z, t) > z + .5 ? 0. : 1.;
}
/** Walls with windows. u and z are along it and up. */
vec3 front(vec3 c, float u, float z, vec3 glass) { vec2 g = fract(vec2(u / 3.3, z / 3.1)); return mix(c, glass, step(.22, g.x) * step(g.x, .80) * step(.30, g.y) * step(g.y, .82) * fine(2.4) + .32 * (1. - fine(2.4))); }
vec3 sunL; // the way to the Sun along the streets
vec3 lit(vec3 c, vec3 n, float shade) { return c * (uFill * (.62 + .38 * n.z) + uLight * max(dot(n, sunL), 0.) * shade * 1.35); }
/** A flat roof with what stands on it: boxes, hatches, a rim. */
vec3 flat_(vec3 c, vec2 q, float d) {
  vec2 k = floor(q / 6.3), m = q - (k + .5) * 6.3; c *= .86 + .28 * noise(vec3(ASKEW * q / 7., 6.)) + .10 * grain(q); float thing = dice(k + 31.) < .2 && d < -3.4 ? box(m, vec2(1. + 1.3 * dice(k), 1. + .5 * dice(k + 4.))) : 9.; c = mix(c, c * .4, over(box(m + gLean * toSun * .8, vec2(1.5, 1.2)) + (thing > 8. ? 99. : 0.)) * fine(2.)); c = mix(c, vec3(.36) * (.6 + .6 * dice(k + 8.)), over(thing) * min(1., 2.5 / wide1)); return mix(c, c * 1.45 + .03, over(abs(d + .45) - .28) * min(1., .7 / wide1));
}
vec3 roofOf(Block b, vec2 q, float d, float shade) {
  vec2 f = q - b.mid, w = b.wide - 6.; bool tiles = b.kind < .34 ? b.own < .62 : b.kind < .6 ? b.own < .72 : false; float tone = dice(b.i + gWho + 14.);
  if (!tiles) return lit(flat_(b.kind < .76 ? mix(vec3(.17, .17, .168), vec3(.29, .28, .26), tone) : tone < .22 ? vec3(.085, .125, .165) : vec3(.23, .235, .24), q, d), vec3(0., 0., 1.), shade);
  // Tiles on two sides that lean away from a ridge.
  vec3 c = tone < .5 ? vec3(.165, .082, .058) : tone < .75 ? vec3(.105, .10, .10) : vec3(.20, .115, .078); vec2 n;
  if (b.kind < .34) { float many = max(1., floor(2. * w.y / 31. + .4)), v = (f.y + w.y) / (2. * w.y) * many; n = vec2(0., sign(fract(v) - .5)); }
  else { vec2 in_ = w - abs(f); float wing = (b.own - .65) * w.x; if (min(in_.x, in_.y) > 13.) n = vec2(sign(f.x - wing), 0.); else if (in_.x < in_.y) n = vec2(sign(f.x) * sign(6.5 - in_.x), 0.); else n = vec2(0., sign(f.y) * sign(6.5 - in_.y)); }
  c *= .86 + .28 * noise(vec3(ASKEW * q / 2.6, 3.)) + .16 * grain(q); c *= 1. - .22 * step(.5, fract(dot(q, abs(n.yx)) / .5)) * fine(.5); vec2 k = floor(q / 7.1), m = q - (k + .5) * 7.1; c = mix(c, dice(k + 3.) < .22 ? vec3(.03, .04, .05) : c * .5, dice(k + 3.) < .34 ? over(box(m, vec2(.6, .5)) + (d > -1.6 ? 9. : 0.)) * min(1., 1.2 / wide1) : 0.); return lit(c, normalize(vec3(n * .62, 1.)), shade);
}
void main() {
  vec3 ray = uLook * vec3((gl_FragCoord.xy / uSize * 2. - 1. - uShift) / uLens, 1.); float far = uEye.z / max(-ray.z, .02); vec2 p = uEye.xy + ray.xy * far; wide1 = uDot * far; toSun = uSun.xy / max(uSun.z, .3); bool wide = uEye.z > 14.;
  partOf(p); vec2 q = gQ; sunL = vec3(gLean * uSun.xy, uSun.z);
  // The ground: lawn, paths, a pond.
  float shade = 1., z = 0.; vec3 c = lawn(p); Block b = blockOf(q); vec2 f = q - b.mid, side = vec2(f.x < 0. ? -1. : 1., f.y < 0. ? -1. : 1.), edge = b.wide - abs(f); float road = min(min(edge.x, edge.y), gRim - 17.); bool ours = b.kind > 1.5 || uTown < .5;
  if (ours && wide) {
    float way = pathsTo(p), shore = pondTo(p); c = mix(c, vec3(.27, .235, .18) * (.8 + .4 * noise(vec3(p / .35, 2.)) * fine(.4) + .2 * noise(vec3(p / 5., 2.))), over(way + .25 * (noise(vec3(p / .6, 6.)) - .5)));
    if (shore < 3.) { c = mix(c, vec3(.13, .12, .07), over(shore - 1.2) * .7); vec3 water = mix(vec3(.022, .040, .034), uAir * .24, .35 + .3 * noise(vec3((p + uTime * .5) / 9., 8.))) + .05 * smoothstep(.62, .95, noise(vec3(p / vec2(1.1, .42) + uTime * .4, 5.)) * .6 + noise(vec3(ASKEW * p / vec2(.9, .5) - uTime * .3, 9.)) * .4) * fine(1.2); c = mix(c, water, over(shore)); }
  }
  if (wide1 < .3 && uTown > .5) life(p, c, shade);
  if (uTown > .5 && !ours) {
    vec3 yard = b.kind < .6 || b.kind >= .84 ? c * .92 : vec3(.15, .145, .137) * (.85 + .3 * noise(vec3(ASKEW * q / 11., 3.)) + .10 * grain(q)); if (b.kind < .6) yard = mix(yard, vec3(.17, .163, .15) * (1. + .10 * grain(q)), smoothstep(.50, .53, noise(vec3(q / 9., 4.)))); c = yard;
    if (b.kind >= .93 && b.wide.x > 66. && b.wide.y > 40.) { // a sports field with its track
      float lane = length(vec2(max(abs(f.x) - 28., 0.), f.y)) - 22.; c = mix(c, vec3(.27, .075, .045), over(lane - 8.)); c = mix(c, vec3(.05, .115, .028) * (1. + .14 * sign(sin(f.x * .62))), over(lane)); c = mix(c, vec3(.6), over(abs(abs(lane - 4.) - 2.) - .12) * .6 * min(1., .5 / wide1)); c = mix(c, vec3(.7), over(min(abs(box(f, vec2(32., 18.))), max(abs(f.x), abs(f.y) - 18.)) - .15) * min(1., .5 / wide1));
    }
  }
  if (uTown > .5 && wide) {
    c = mix(c, vec3(.215, .207, .195) * (.9 + .2 * noise(vec3(q / 2., 3.))), over(road - 4.5) * (ours ? step(road, 2.6) : 1.)); vec3 stone = c; bool along = edge.x < edge.y; vec2 half_ = halves(b.i + (side - 1.) * .5);
    if (road < wide1) { if (gRim < 17. + wide1) c = street(c, gRim, gRun, 16., gOver.x + .3 * gOver.y < 0. ? -1. : 1., dot(gWho, vec2(1.)), 99.); else c = along ? street(c, half_.x + edge.x, q.y, half_.x, side.x, b.i.x + side.x * .5, edge.y) : street(c, half_.y + edge.y, q.x, half_.y, -side.y, 40. + b.i.y + side.y * .5, edge.x); c = mix(stone, c, over(road)); }
    c = mix(c, vec3(.28, .27, .255), over(abs(road - .2) - .15) * min(1., .5 / wide1));
  }
  // What stands on it. From right above, we see things lean away from the middle: the higher, the more.
  vec2 climb = (uEye.xy - p) / uEye.z, d = gLean * climb; float roof = 9.; Block r = b; vec2 top = q; bool wall = false; Tower t; float tall = 0.; vec3 it = vec3(0.);
  if (uTown > .5 && uEye.z > 150.) {
    r = blockOf(q + d * 17.); top = q + d * r.high; if (r.high > 1.) { roof = walls(r, top); if (roof > 0.) { z = r.high; for (int n = 0; n < 5; n++) { float w = walls(r, q + d * z); if (w < .12) { wall = true; break; } z -= max(w, .25) / max(length(d), 1e-4); if (z < 0.) break; } } }
    tall = towers(q, d, 0., t);
  }
  if (wide) {
    // Trees, and one's own row beside each street. Their crowns are some meters up.
    vec2 up = p + climb * 5.; vec4 tree = trees(up, 10.5);
    if (tree.x < .1 && uTown > .5 && road > -.8 && road < 6.5 && gRim > 21.) { bool a = edge.x < edge.y; float s = a ? q.y : q.x, k = floor(s / 9.), e = dice(vec2(k, a ? b.i.x * 5. + side.x : b.i.y * 9. + side.y * 2.)); vec2 o = vec2(s - (k + .5) * 9., road - 2.6); float w = 2. + 1.2 * e, l = length(o) / w + (noise(vec3(o / .8, e * 50.)) - .5) * .5; if (e > .25 && l < 1.) tree = vec4(5., transpose(gLean) * (a ? vec2(o.y * -side.x, o.x) : vec2(o.x, o.y * -side.y)) / w, e); }
    bool hidden = roof < 0. || wall || tall > 0.; vec2 on = roof < 0. ? top : q; float h = roof < 0. ? r.high : 0.;
    if (tree.x < .1 && !hidden && wide1 < 6.) { float apart = smoothstep(1.3, .6, wide1); shade *= 1. - .74 * step(.1, trees(p + toSun * (5. - 1.9 * apart), 10.5).x); if (apart > 0. && shade > .5) shade *= 1. - .74 * step(.1, trees(p + toSun * (5. + 2.2 * apart), 10.5).x); }
    float sun = uTown > .5 && tall == 0. && !wall ? sunAt(on, h) : 1.;
    c = c * (uFill + uLight * uSun.z * shade * sun * 1.35); if (tree.x > .1) c = leaves(up, tree) * mix(.42, 1., sun);
    vec3 plaster = mix(vec3(.38, .35, .30), vec3(.20, .17, .155), dice(r.i + 77.));
    if (wall) { vec2 s = q + d * z, e = vec2(.2, 0.); vec2 n = normalize(vec2(walls(r, s + e) - walls(r, s - e), walls(r, s + e.yx) - walls(r, s - e.yx)) + 1e-6); c = lit(front(plaster, dot(s, vec2(-n.y, n.x)), z, vec3(.05, .06, .075)), vec3(n, 0.), 1.); }
    if (roof < wide1) c = mix(c, roofOf(r, top, roof, sun), over(roof));
    if (tall > 0.) { vec2 s = q + d * tall, o = s - t.mid, w = abs(o) / t.wide; bool x = w.x > w.y; if (tall > t.high - .01) c = lit(flat_(mix(vec3(.13, .15, .17), vec3(.31), t.own), s, box(o, t.wide)), vec3(0., 0., 1.), 1.); else c = lit(front(mix(vec3(.10, .13, .16), vec3(.33, .31, .28), step(.5, fract(t.own * 7.))), x ? s.y : s.x, tall, vec3(.045, .06, .08)), x ? vec3(sign(o.x), 0., 0.) : vec3(0., sign(o.y), 0.), 1.); }
  } else c *= uFill + uLight * uSun.z * shade * 1.35;
  // The photo, on its paper.
  vec2 o = p - uBy, on = o / uWide + .5, lies = vec2(o.x, o.y - uSheet.z) / uSheet.xy + .5; vec4 paper = texture(uPaper, vec2(lies.x, 1. - lies.y)) * over(box(lies - .5, vec2(.5)) * uSheet.x); vec3 photo = texture(uPhoto, vec2(on.x, 1. - on.y)).rgb;
  c = film(c); c = mix(c, uAir, 1. - exp(-uEye.z / 2.6e4)); c = mix(c, photo, over(box(o, uWide * .5))); c = c * (1. - paper.a) + paper.rgb;
  // Over the map that is below it.
  // Where the map shows water or woods, there are no houses.
  vec3 under = texelFetch(uUnder, ivec2(gl_FragCoord.xy), 0).rgb; float bare = max(smoothstep(.3, .55, (under.b - under.r) / max(under.b, .04)), .85 * smoothstep(.14, .34, (under.g - max(under.r, under.b)) / max(under.g, .04))); bare = max(bare, uSnow);
  vec3 real = under * mix(clamp(pow(c / vec3(.36, .36, .32), vec3(.8)), .35, 1.9), vec3(1.), bare);
  color = vec4(mix(mix(under, real, uFade), c, uOpen), 1.);
}`;

export function plans(gl) {
  let p = null,
    under = null,
    size = [0, 0];
  /** What has been drawn so far, as a picture. */
  function copied(w, h) {
    under ??= gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, under);
    if (size[0] !== w || size[1] !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, w, h, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      size = [w, h];
    }
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, w, h);
    return under;
  }
  /** `eye` is where the camera is, in meters to the east, to the north and up from the photo, and `look` which ways its right, its top and its front are, the same way. */
  return (f, { eye, look, lawn, photo, paper, sizes, by, sun, light, fill, air, open = 1, fade = 1, town = 1, snow = 0, time = 0 }) => {
    p ??= program(gl, V, F);
    const { w, h } = f.px,
      { uLens, uShift } = f.view;
    p.use({ uNoise: gl.noise, uUnder: copied(w, h), uLawn: lawn, uPhoto: photo, uPaper: paper, uSize: [w, h], uLens, uShift, uEye: eye, uLook: look, uDot: 2 / uLens[1] / h, uWide: sizes.photo, uBy: by, uSheet: [...sizes.sheet, sizes.mid], uSun: sun, uLight: light, uFill: fill, uAir: air, uOpen: open, uFade: fade, uTown: town, uSnow: snow, uTime: time });
    gl.bindVertexArray(gl.empty);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.bindVertexArray(null);
  };
}
