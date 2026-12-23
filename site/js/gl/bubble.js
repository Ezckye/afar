// Light that left one place at one moment: a shell, thin as a day, around where it came from. Drawn for every point of the picture, so that it
// also works from the inside.
import { program } from './core.js';

const V = `out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const F = `
in vec2 vAt; out vec4 color;
uniform mat3 uView; uniform vec2 uLens, uShift; uniform vec3 uEye, uColor; uniform float uFade, uRim, uGlow;
void main() {
  // The shell has a radius of 1 and its middle at 0. How near does this line of sight come to the middle, and is that ahead of us?
  vec3 d = normalize(transpose(uView) * vec3((vAt - uShift) / uLens, -1.));
  float ahead = -dot(uEye, d), near = length(uEye + d * ahead), fine = fwidth(near), outside = smoothstep(1., 1.0001, dot(uEye, uEye));
  float light;
  if (ahead < 0. && outside > .5) light = 0.;
  else if (near < 1.) light = .045 + .34 * pow(near, 5.) * sqrt(uGlow / (1. - near + uGlow));   // more of it where the line only grazes the shell
  else light = .36 * exp(-(near - 1.) / uGlow * 2.4);
  light = mix(.045, light, outside) + outside * step(0., ahead) * .5 * (1. - smoothstep(uRim * .5, uRim * .5 + 1.2, abs(near - 1.) / max(fine, 1e-9)));   // and its edge, as a line
  color = vec4(uColor * light * uFade, 0.);
}`;

export function bubble(gl) {
  const p = program(gl, V, F);
  /** `eye` is where we are, measured from its middle, in radii. `rim` is how many dots wide its edge is, and `glow` how far that shines, in radii. */
  return (f, { eye, color, fade, rim, glow }) => {
    p.use({ ...f.view, uEye: eye, uColor: color, uFade: fade, uRim: rim, uGlow: glow });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
