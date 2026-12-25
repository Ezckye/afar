// Everything else on the page is painted from back to front, without depth. What has too many parts for that, such as a spacecraft or a small
// world with hills and holes, goes on a sheet of its own, with depth, and that is laid over the rest.
import { program } from './core.js';

const LAY_V = 'out vec2 vAt; void main() { vAt = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)); gl_Position = vec4(vAt * 2. - 1., 0., 1.); }';
/** Lays the sheet over the rest of the picture. If the Sun is in view, that goes on as well: a disc behind what is on the sheet, and its glare over everything. */
const LAY_F = `
in vec2 vAt; out vec4 color;
uniform sampler2D uSheet; uniform float uFade, uSunWide, uPower, uBig, uFine, uWorld; uniform mat3 uView; uniform vec2 uLens, uShift; uniform vec3 uSun, uTint, uWorldAt, uAir;
void main() {
  color = texture(uSheet, vAt) * uFade; vec3 s = uView * uSun; if (s.z > .3) return;
  vec3 ray = normalize(vec3((vAt * 2. - 1. - uShift) / uLens, -1.)); float off = atan(length(cross(ray, s)), dot(ray, s)), disc = clamp((uSunWide - off) / uFine + .5, 0., 1.);
  if (disc > 0. && color.a < 1.) {
    vec3 through = vec3(1.);
    if (uWorld > 0.) { vec3 w = uView * uWorldAt; float along = dot(w, ray), past = sqrt(max(0., dot(w, w) - along * along)); if (along > 0.) through = past < 1. ? vec3(0.) : exp(-uAir * exp((1. - past) * 796.)); }
    color.rgb += through * disc * (1. - color.a) * uFade;
  }
  if (uPower <= 0.) return;
  // Glare is made in the lens, so its size goes by the picture. The blades of the shutter draw it out into a star.
  float e = max(0., off - uSunWide) * uLens.y, big = sqrt(uPower) * uBig; vec2 way = ray.xy + s.xy / s.z * ray.z * -1.; float a = atan(way.y, way.x);
  float star = pow(abs(cos(a * 7. + .4)), 30.) * (.55 + .45 * cos(a * 5. + 2.)) + .5 * pow(abs(cos(a * 9. + 1.3)), 60.) * (.5 + .5 * cos(a * 4.));
  float glare = 1.1 * exp(-e / (.018 * big + .002)) + .42 * exp(-e / (.07 * big + .002)) + .13 * exp(-e / .32) * big + .5 * max(star, 0.) * exp(-e / (.12 * big + .002));
  color.rgb += uTint * glare * uPower * uFade;
}`;

/** There is one sheet for all who need it, because it is as large as the screen, and only one of them is ever in the picture. */
export function sheetOf(gl) {
  if (gl.sheet) return gl.sheet;
  let lay, sheet;
  /** A picture as large as the screen, with depth. Its edges are smoothed, and `plain` holds the result. */
  function make(w, h) {
    if (sheet?.w === w && sheet.h === h) return;
    if (sheet) {
      gl.deleteTexture(sheet.plain);
      for (const b of [sheet.paint, sheet.depth]) gl.deleteRenderbuffer(b);
      for (const b of [sheet.rough, sheet.smooth]) gl.deleteFramebuffer(b);
    }
    const buffer = kind => {
        const b = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, b);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(w * h > 3.2e6 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)), kind, w, h);
        return b;
      },
      paint = buffer(gl.RGBA8),
      depth = buffer(gl.DEPTH_COMPONENT24),
      rough = gl.createFramebuffer(),
      smooth = gl.createFramebuffer(),
      flat = gl.createTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER, rough);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, paint);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindTexture(gl.TEXTURE_2D, flat);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, flat, 0);
    sheet = { w, h, paint, depth, rough, smooth, plain: flat };
  }
  return (gl.sheet = {
    /** The program takes a moment to build, so only do that once somebody needs it. */
    ready() {
      lay ??= program(gl, LAY_V, LAY_F);
    },
    /** Start a new sheet: whatever is drawn from now on goes there, and the nearest wins. */
    open(w, h) {
      make(w, h);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.rough);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    /**
     * It is done: lay it over the picture. `sun` points at the Sun. `glare` is the Sun itself: how `wide` it looks, half of it, in radians, its
     * `color` and `power`, and how `big` it shines. `world` is what may stand in front of it: { at, air }.
     */
    lay(f, { sun, glare, world, fade = 1 }) {
      const { w, h } = sheet;
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sheet.rough);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sheet.smooth);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(f.px.x ?? 0, 0, w, h); // it may only be a part of the picture
      gl.bindVertexArray(gl.empty);
      lay.use({
        ...f.view,
        uSheet: sheet.plain,
        uFade: fade,
        uSun: sun,
        uSunWide: glare.wide,
        uTint: glare.color,
        uPower: glare.power,
        uBig: glare.big ?? 1,
        uFine: (2 * Math.tan(Math.atan(1 / f.zoom))) / h,
        uWorld: world ? 1 : 0,
        uWorldAt: world?.at ?? [0, 0, 0],
        uAir: world?.air ?? [0, 0, 0],
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  });
}
