// Thin helpers over WebGL 2.
import { fetched } from '../arrivals.js';

export function openGL(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.empty = gl.createVertexArray();
  gl.noise = noisePicture(gl);
  gl.slant = gl.getExtension('EXT_texture_filter_anisotropic'); // keeps pictures sharp where they lean away from us
  gl.mostSlant = gl.slant && Math.min(8, gl.getParameter(gl.slant.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
  return gl;
}

/** A square of random dots. Its green layer is the red one shifted, so a single look-up finds two neighboring slices of 3D noise. */
function noisePicture(gl) {
  const n = 256,
    dots = new Uint8Array(n * n * 2);
  let seed = 7;
  const red = Uint8Array.from({ length: n * n }, () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed >> 16;
  });
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      dots.set([red[y * n + x], red[((y + 17) % n) * n + ((x + 37) % n)]], (y * n + x) * 2);
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, dots);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); // it repeats, and never needs smaller copies
  return t;
}

export function program(gl, vertex, fragment, capture) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(
      s,
      '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\n' + src,
    );
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram(),
    v = make(gl.VERTEX_SHADER, vertex),
    f = make(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  if (capture) gl.transformFeedbackVaryings(p, capture, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(gl.getShaderInfoLog(v) || gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p));
  const where = {},
    kind = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const u = gl.getActiveUniform(p, i),
      name = u.name.replace('[0]', '');
    where[name] = gl.getUniformLocation(p, u.name);
    kind[name] = u;
  }
  const set = {
    [gl.FLOAT]: (l, x) => (typeof x === 'number' ? gl.uniform1f(l, x) : gl.uniform1fv(l, x)),
    [gl.INT]: (l, x) => gl.uniform1i(l, x),
    [gl.SAMPLER_2D]: (l, x) => gl.uniform1i(l, x),
    [gl.SAMPLER_2D_SHADOW]: (l, x) => gl.uniform1i(l, x),
    [gl.SAMPLER_2D_ARRAY]: (l, x) => gl.uniform1i(l, x),
    [gl.SAMPLER_3D]: (l, x) => gl.uniform1i(l, x),
    [gl.BOOL]: (l, x) => gl.uniform1i(l, x ? 1 : 0),
    [gl.FLOAT_VEC2]: (l, x) => gl.uniform2fv(l, x),
    [gl.FLOAT_VEC3]: (l, x) => gl.uniform3fv(l, x),
    [gl.FLOAT_VEC4]: (l, x) => gl.uniform4fv(l, x),
    // Our matrices are rows; GL wants columns, so ask it to transpose.
    [gl.FLOAT_MAT3]: (l, x) => gl.uniformMatrix3fv(l, true, x.flat()),
  };
  /** What kinds of pictures there are, and where each goes. */
  const slots = { [gl.SAMPLER_2D]: gl.TEXTURE_2D, [gl.SAMPLER_2D_SHADOW]: gl.TEXTURE_2D, [gl.SAMPLER_2D_ARRAY]: gl.TEXTURE_2D_ARRAY, [gl.SAMPLER_3D]: gl.TEXTURE_3D };
  return {
    p,
    use(values) {
      gl.useProgram(p);
      let unit = 0;
      for (const k in values) {
        const l = where[k];
        if (!l) continue;
        const slot = slots[kind[k].type];
        let x = values[k];
        if (slot) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(slot, x);
          x = unit++;
        }
        set[kind[k].type](l, x);
      }
    },
    at: name => gl.getAttribLocation(p, name),
  };
}

export function texture(gl, source, options) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  fill(gl, t, source, options);
  return t;
}
export function fill(gl, t, source, { wrap = false, mip = true, gray = false, format } = {}) {
  gl.bindTexture(gl.TEXTURE_2D, t);
  if (source.data) {
    const [internal, f, type] = format;
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, source.width, source.height, 0, f, type, source.data);
  } else if (gray) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, source); // a quarter of the memory
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (!mip) return;
  gl.generateMipmap(gl.TEXTURE_2D);
  if (gl.slant) gl.texParameterf(gl.TEXTURE_2D, gl.slant.TEXTURE_MAX_ANISOTROPY_EXT, gl.mostSlant);
}

/** A sheet to draw on that nobody sees. Not an OffscreenCanvas, which iPhones only have since iOS 16.4. */
export const sheetOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

let onWay = 0;
/** How many pictures are on their way right now, and lists of the parts of one. */
export const coming = () => onWay;
/** Count something the picture needs for as long as it is on its way. */
export async function counted(task) {
  onWay++;
  try {
    return await task();
  } finally {
    onWay--;
  }
}
export const picture = (url, options) =>
  counted(async () => {
    const r = await fetched(url, options);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return createImageBitmap(await r.blob());
  });
