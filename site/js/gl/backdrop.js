// What is behind everything: the Milky Way from a map of nearly two billion stars and, for someone on the ground, the air above them.
// The map comes in two pieces: the whole sky, and a strip along the galaxy, where there is more to see.
import { program } from './core.js';
import { AIR } from './shared.js';
import { moment } from '../moment.js';

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
/** The Milky Way in a direction d, for a pixel that covers `fine` radians. Needs what `maps` gives, below. */
export const MILKY_WAY = `
uniform sampler2D uSky, uStrip; uniform float uStripped;
const float PI = 3.14159265, REACH = radians(22.5); // how far the strip goes on either side of the galaxy's middle line
/** Turns a direction in the sky into one measured from the middle of the galaxy. */
const mat3 GALAXY = transpose(mat3(-.0548755604, -.8734370902, -.4838350155, .4941094279, -.4448296300, .7469822445, -.8676661490, -.1980763734, .4559837762));
/** The maps are as seen from inside, so east is left. This one is \`tall\` radians from top to bottom, and a pixel covers \`fine\`. */
vec3 read(sampler2D map, vec3 d, float tall, float fine) {
  float texel = float(textureSize(map, 0).x) / (2. * PI) * fine;
  return textureLod(map, vec2(.5 - atan(d.y, d.x) / (2. * PI), .5 - asin(clamp(d.z, -1., 1.)) / tall), max(0., log2(max(texel, 1e-4)) - .3)).rgb;
}
vec3 milkyWay(vec3 d, float fine) {
  vec3 g = GALAXY * d; float near = uStripped * smoothstep(REACH, REACH * .8, abs(asin(clamp(g.z, -1., 1.))));
  return (near < 1. ? read(uSky, d, PI, fine) * (1. - near) : vec3(0.)) + (near > 0. ? read(uStrip, g, REACH * 2., fine) * near : vec3(0.));
}`;
const F = `
in vec2 vAt; out vec4 color;
uniform mat3 uView; uniform vec2 uLens, uShift; uniform float uDim, uFade; uniform vec4 uDark[2]; ${MILKY_WAY} ${AIR}
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 d = normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.));
  float fine = length(fwidth(d)); vec3 c = milkyWay(d, fine) * uDim;
  for (int i = 0; i < 2; i++) if (uDark[i].w > 0.) c *= clamp((acos(clamp(dot(d, uDark[i].xyz), -1., 1.)) - uDark[i].w) / fine + .5, 0., 1.); // nothing shines through a dark Sun
  if (uZenith.w > 0.) c = mix(c, c * (1. - dayness() * uBlaze.z) * (1. - .85 * duskness() * uBlaze.z) * (1. - .72 * uMoon.w) * max(0., 1. - 3.6 * uInstead.x) * .8 + air(d), uZenith.w);
  color = vec4(c + (grain(gl_FragCoord.xy) - .5) / 255., 1.) * uFade;                                 // a trace of grain hides the steps in smooth gradients
}`;

const NOTHING = new Float32Array(8);

/** `sky` is the whole sky and `strip` the galaxy, which may come later. */
export function backdrop(gl, sky, strip) {
  const p = program(gl, V, F);
  let since = -Infinity;
  /** What MILKY_WAY needs to know. */
  const maps = () => ({ uSky: sky, uStrip: strip ?? sky, uStripped: strip ? Math.min(1, (moment() - since) / 600) : 0 });
  return {
    maps,
    /** Put sharper maps in place of the ones we have. */
    sharpen(better) {
      if (better.sky) [sky, better.sky] = [better.sky, sky];
      if (better.strip) {
        if (!strip) since = moment();
        [strip, better.strip] = [better.strip, strip];
      }
      for (const old of [better.sky, better.strip]) if (old) gl.deleteTexture(old);
    },
    /** The map of the whole sky, for whatever mirrors it. */
    get sky() {
      return sky;
    },
    /** Is the strip still fading in? */
    get settling() {
      return moment() - since < 700;
    },
    /** `dark` are up to two dark balls in front of it: the way to each and its radius, four numbers each. */
    draw(f, { dim, fade, sun, zenith, air, dark = NOTHING }) {
      p.use({ ...f.view, ...maps(), uDim: dim, uFade: fade, uSun: sun, uZenith: zenith, uDark: dark, ...air });
      gl.bindVertexArray(gl.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
