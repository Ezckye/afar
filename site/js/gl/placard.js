// A photograph that hangs in space, where the thing in it is. A bright line goes over it and uncovers it.
import { program } from './core.js';
import { LENS } from './shared.js';

const V = `${LENS} uniform vec3 uAt[4]; uniform float uAround; out vec2 vAt; void main() { vAt = mix(vec2(-uAround), vec2(1. + uAround), vec2(gl_VertexID & 1, gl_VertexID >> 1)); gl_Position = lens(uAt[gl_VertexID]); }`;
/** Its edges are soft, so that nobody sees a frame. Around it, it is dark for a while: what is behind the photo must not look out at its sides. */
const F = `in vec2 vAt; uniform sampler2D uPhoto; uniform float uFade, uLine, uSoft, uAround; out vec4 color;
void main() {
  vec2 far = min(vAt, 1. - vAt), e = smoothstep(vec2(0.), vec2(uSoft), far), o = smoothstep(vec2(-uAround), vec2(-uAround * .4), far);
  float past = (1. - smoothstep(uLine - .004, uLine + .004, vAt.x)) * o.x * o.y, line = exp(-pow((vAt.x - uLine) / .0035, 2.)) * smoothstep(0., .02, uLine) * (1. - smoothstep(1., 1.02, uLine)) * e.y;
  color = vec4(texture(uPhoto, vAt).rgb * past * e.x * e.y + line * .7, max(past, line * .7)) * uFade;
}`;

export function placards(gl) {
  let p = null;
  /**
   * `corner(u, v)` tells where a point of the photo is, seen from the eye, with u from 0 at the left to 1 at the right, and v from 0 at the top to 1 at the
   * bottom. `line` is how far it has been uncovered, from 0 to 1, and `around` how far it is dark around it.
   */
  return (f, map, corner, { fade = 1, line = 1.1, soft = 0.07, around = 0.4 } = {}) => {
    p ??= program(gl, V, F);
    gl.activeTexture(gl.TEXTURE0);
    p.use({ ...f.view, uPhoto: map, uAt: [-around, 1 + around].flatMap(v => [...corner(-around, v), ...corner(1 + around, v)]), uFade: fade, uLine: line, uSoft: soft, uAround: around });
    gl.bindVertexArray(gl.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  };
}
