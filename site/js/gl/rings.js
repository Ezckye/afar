// Rings around the Earth, from the ground or from space. For each dot of the picture: where our line of sight crosses the plane of the equator, how much of the rings
// is in the way there, and how much sunlight they pass on to us. The sums are those of ../rings.js. What is behind them shows through as far as they let it.
import { program } from './core.js';
import { AIR, FILM } from './shared.js';
import { EVENLY, KINDS, MAP, TOWARD } from '../rings.js';

const f1 = x => x.toFixed(4),
  ice = KINDS.ice,
  [rock] = KINDS.rock,
  list = (type, all) => `${type}[${all.length}](${all.map(v => `${type}(${v.map(f1).join(',')})`).join(', ')})`;

/** How much of them is in the way so far out, for the picture of them and for their shadow on the Earth (see earth.js). `soft` is how much of the way outward one dot covers. */
export const THICKNESS = `
uniform sampler2D uRingMap; uniform float uRock; // 0 for rings like Saturn's, 1 for one of rock
const vec4 PARTS[${ice.length}] = ${list('vec4', ice.map(p => [p.from, p.to, p.gain, p.power]))};
const vec3 WHITE[${ice.length}] = ${list('vec3', ice.map(p => p.white))};
float ringThick(float r, float soft, out vec3 white) {
  white = vec3(${rock.white.map(f1).join(', ')});
  if (uRock > .5) return ${f1(rock.thick)} * smoothstep(${f1(rock.from)} - soft, ${f1(rock.from + 0.06)} + soft, r) * (1. - smoothstep(${f1(rock.to - 0.12)} - soft, ${f1(rock.to)} + soft, r));
  float hidden = textureLod(uRingMap, vec2((r - ${f1(MAP[0])}) / ${f1(MAP[1] - MAP[0])}, .5), log2(max(soft / ${f1(MAP[1] - MAP[0])} * float(textureSize(uRingMap, 0).x), 1.))).a, all = -log(1. - min(hidden, .992));
  int i = 0; while (i < ${ice.length - 1} && r > PARTS[i].y) i++;
  white = WHITE[i]; float thick = PARTS[i].z * pow(all, PARTS[i].w);
  // Where one part ends, a dot may lie on both. Then it gets a share of each, or the edge would have steps.
  int j = r - PARTS[i].x < PARTS[i].y - r ? i - 1 : i + 1; float share = .5 * clamp(1. - min(r - PARTS[i].x, PARTS[i].y - r) / max(soft, 1e-6), 0., 1.);
  if (j >= 0 && j < ${ice.length} && share > 0.) { white = mix(white, WHITE[j], share); thick = mix(thick, PARTS[j].z * pow(all, PARTS[j].w), share); }
  return thick * smoothstep(${f1(ice[0].from)} - soft, ${f1(ice[0].from)} + soft, r) * (1. - smoothstep(${f1(ice.at(-1).to)} - soft, ${f1(ice.at(-1).to)} + soft, r));
}`;

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const PLANE = `
in vec2 vAt; out vec4 color; uniform mat3 uView; uniform vec2 uLens, uShift;
uniform vec3 uEye, uPole, uSunny; // from the middle of the Earth to us in its radii, and the ways to its north pole and to the Sun
vec3 sight() { return normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)); }
${THICKNESS}`;

const RINGS = `${PLANE}${AIR}${FILM}
uniform vec2 uSides; // how steeply the Sun shines on the side that we see, and on the other one
uniform vec4 uGrown; // a way in their plane and one across it, for how far around the Earth they go already: from -1 to 1
uniform float uGrowth, uGain, uFade;
/** How much light the pieces throw back for each angle between the Sun and us, and how much of what is over one side of the rings is the Earth. */
float phase(float turned) { return pow(max(3.14159265 - turned, 0.), ${f1(TOWARD)}) / ${f1(EVENLY)} / 4.; }
float earthOver(float r) { float w = sqrt(max(r * r - 1., .02)); return (atan(1. / w) - w / (r * r)) / 3.14159265; }
void main() {
  vec3 d = sight(); float down = dot(d, uPole), t = -dot(uEye, uPole) / down; vec3 p = uEye + d * t; float r = length(p), soft = fwidth(r), ahead = -dot(uEye, d), miss = length(uEye + d * ahead), rim = fwidth(miss);
  if (!(t > 0.) || r > 4. || r < 1.) discard;
  if (uZenith.w > 0. && dot(d, uZenith.xyz) < -.1) discard; // that is below the hills
  float there = uZenith.w > 0. || t < ahead ? 1. : clamp((miss - 1.) / max(rim, 1e-6) + .5, 0., 1.); if (there <= 0.) discard; // behind the Earth
  vec3 white; float thick = ringThick(r, soft, white), seen = max(abs(down), 1e-3), clear = exp(-thick / seen); if (thick <= 0.) discard;
  float along = dot(p, uSunny), turned = acos(clamp(-dot(d, uSunny), -1., 1.)), high = dot(uSunny, uPole) * sign(dot(uEye, uPole));
  float light = uSides.x > 0. ? uSides.x / (uSides.x + seen) * (1. - exp(-thick * (1. / uSides.x + 1. / seen))) : 0., gap = uSides.y - seen;
  if (uSides.y > 0.) light += abs(gap) < 2e-3 ? thick / seen * exp(-thick / seen) : uSides.y / gap * (exp(-thick / uSides.y) - exp(-thick / seen));
  // The Earth's shadow. The last light at its edge has come through our air, so it is red.
  vec3 day = along >= 0. ? vec3(1.) : smoothstep(vec3(.982, .988, .992), vec3(1.008, 1.013, 1.018), vec3(sqrt(max(0., r * r - along * along))));
  float shine = (1. - exp(-thick * (1. / seen + 2.5))) * .3 * clamp((.8 * along / r + .45 * high + .15) / 1.15, 0., 1.) * earthOver(r); // light from the Earth itself
  vec3 c = white * (phase(turned) * light * day + shine) * uGain;
  if (uGrowth < 1.) { float a = atan(dot(p, uGrown.xyz), dot(p, cross(uPole, uGrown.xyz))) / 3.14159265, s = smoothstep(uGrowth * 1.16 - .16, uGrowth * 1.16, abs(a)); c = mix(c * (1. + 3. * s * (1. - s)), vec3(0.), s); clear = mix(clear, 1., s); }
  if (uZenith.w <= 0.) { color = vec4(film(c) * step(1e-6, thick), 1. - clear) * there * uFade; return; }
  // The air lies in front of them. It is as bright there as next to them, and near the horizon it takes the blue out of their light.
  float up = degrees(asin(clamp(dot(d, uZenith.xyz), -1., 1.))), much = 1. / max(.03, sin(radians(max(up, 0.) + 1.5))); vec3 sky = min(air(d), 1.);
  color = vec4(sky * (1. - clear) + (1. - sky) * film(c * exp(-vec3(.012, .045, .11) * (much - 1.))), 1. - clear) * uFade;
}`;

/** The Sun from the ground. It is so bright that it blinds even through rings that let less than a thousandth of it past. */
const SUN = `${PLANE}
uniform vec3 uTint; uniform float uWide, uTrue, uLeft, uStop, uFade; // how wide it is drawn, whether that is how wide it is, how much of it is left, and how far the lens has been stopped down
void main() {
  vec3 d = sight(); float q = length(cross(d, uSunny)) / uWide, fine = max(fwidth(q), 1e-5), t = -dot(uEye, uPole) / dot(d, uPole); vec3 p = uEye + d * t, white; float r = length(p), soft = fwidth(r); if (dot(d, uSunny) < 0. || q > 20.) discard;
  float left = uTrue > .5 ? (t > 0. && r > 1. && r < 4. ? exp(-ringThick(r, soft, white) / max(abs(dot(d, uPole)), 1e-3)) : 1.) : uLeft;
  float open = exp(mix(11., log(min(4e4, 1.7 / max(uLeft, 1e-6))), uStop)), deep = sqrt(max(0., 1. - q * q)), away = max(0., q - 1.), power = pow(uLeft, .3) * (1. - .8 * uStop);
  vec3 face = mix(vec3(1.), vec3(1., .90, .70) * mix(vec3(.62, .50, .34), vec3(1.), pow(deep, .8)), uStop), c = face * (1. - exp(-left * open)) * clamp((1. - q) / fine + .5, 0., 1.);
  c += power * (.3 * exp(-away * 5.) + .26 * exp(-away * 2.) + .10 * exp(-away * .5)) * smoothstep(20., 9., q);
  color = vec4(min(c, vec3(1.)) * uTint * uFade, 0.);
}`;

export function hoops(gl) {
  const rings = program(gl, V, RINGS),
    sun = program(gl, V, SUN),
    all = () => {
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  return {
    draw(f, u) {
      rings.use({ ...f.view, ...f.air, uSun: f.sun, ...u });
      all();
    },
    sun(f, u) {
      sun.use({ ...f.view, ...u });
      all();
    },
  };
}
