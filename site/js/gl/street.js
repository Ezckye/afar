// A picture of a real place in front of the sky: a photo, what a phone's camera sees, or one that goes all the way around. Where it shows sky, whatever is drawn there
// stays and the light of the picture's own sky lies over it, and everything else in it hides what is behind. It can be lit again, as at another hour or under another sun.
import { program } from './core.js';

/** How far a photo reaches: 1 inside of it and 0 outside. Its sky goes on above it. uWide has how much it sees, and how soft its edges are at its sides and below. For a picture that is everywhere, that is 0. */
export const WITHIN = `
uniform mat3 uTurn; uniform vec3 uWide;
vec2 slopes(vec3 p) { return p.xy / max(-p.z, 1e-4) / uWide.xy; }
float within(vec3 d) {
  if (uWide.x <= 0.) return 1.;
  vec3 p = uTurn * d; vec2 q = slopes(p);
  return p.z < 0. ? (1. - smoothstep(1. - uWide.z, 1., abs(q.x))) * smoothstep(-1., uWide.z - 1., q.y) : 0.;
}`;

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const F = `
in vec2 vAt; out vec4 color;
uniform mat3 uView; uniform vec2 uLens, uShift; ${WITHIN}
uniform vec4 uRound; // for a picture all the way around: the bearing of its left border as a share of a turn, how far down it goes, and how far down there is sky, as shares of the way from straight up to straight down
uniform mat3 uThen; // how a camera was held when its sky was found, which is a moment ago
uniform vec3 uUp, uTint; uniform float uGray, uKeep, uFade, uKnown; uniform bool uLayUnder;
uniform sampler2D uPicture, uCut, uBehind;
const float PI = 3.14159265;
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 d = normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.)), p = uTurn * d;
  float fine = length(fwidth(d)), inside = within(d), over = 1., sky; vec3 c, s;
  if (uWide.x <= 0.) {
    vec2 at = vec2(fract(atan(p.x, p.y) / (2. * PI) - uRound.x), .5 - asin(clamp(p.z, -1., 1.)) / PI);
    float level = max(0., log2(max(fine * float(textureSize(uPicture, 0).x) / (2. * PI), 1e-4)) - .3);
    c = textureLod(uPicture, vec2(at.x, at.y / uRound.y), level).rgb; s = c;
    sky = at.y < uRound.z ? textureLod(uCut, vec2(at.x, at.y / uRound.z), level).r : 0.;
  } else {
    vec2 q = slopes(p), at = clamp(vec2(.5 + .5 * q.x, .5 - .5 * q.y), 0., 1.), t = slopes(uThen * d);
    c = texture(uPicture, at).rgb; s = texture(uBehind, vec2(.5 + .5 * t.x, .75 - .25 * t.y)).rgb; // it goes on above the photo, as high as the photo is
    vec4 k = texture(uCut, vec2(.5 + .5 * t.x, .5 - .5 * t.y));
    float near = dot(k.rgb, c) + k.a;
    // Next to a roof the sky is hard to tell from it, except by its color, which is that of the sky all around.
    sky = uKnown > 0. ? max(smoothstep(.15, .85, near), smoothstep(.02, .3, near) * smoothstep(.2, .05, distance(c, s))) : 0.;
    over = inside * smoothstep(1., .96, q.y); // above the photo its sky goes on
  }
  float high = smoothstep(-.012, .004, dot(d, uUp)); sky *= high; // below the horizon there is none, whatever it looks like
  // At the edge of a roof a dot has light from both. Take apart how much. What is left of the roof where most of it is sky is too little to tell its color.
  vec3 all = pow(c, vec3(2.2)), plain = pow(s, vec3(2.2)), shine = mix(min(all, sky * plain), all, sky * sky * sky), solid = pow((all - shine) * over, vec3(1. / 2.2));
  solid = mix(solid, vec3(dot(solid, vec3(.25, .65, .10))), max(uGray, smoothstep(.1, .6, sky)));
  shine = mix(high * plain, shine, over); sky = mix(high, sky, over);
  solid = mix(solid * uTint, 1. - pow(1. - min(solid, 1.), uTint), step(1., uTint)); // too much light bleaches, as in a picture that was exposed for too long
  shine = pow(shine, vec3(1. / 2.2)) * uKeep;
  if (uLayUnder) color = vec4(mix(vec3(1.), sky * (1. - shine), uFade), 1.);
  else color = vec4((pow(pow(solid, vec3(2.2)) + pow(shine, vec3(2.2)), vec3(1. / 2.2)) + (grain(gl_FragCoord.xy) - .5) / 255.) * uFade, 0.);
}`;

export function streets(gl) {
  const p = program(gl, V, F);
  return u => {
    gl.bindVertexArray(gl.empty);
    // First take away what is hidden, and as much as the light of the sky drowns out. Then add the picture.
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    p.use({ ...u, uLayUnder: true });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.blendFunc(gl.ONE, gl.ONE);
    p.use({ uLayUnder: false });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
}
