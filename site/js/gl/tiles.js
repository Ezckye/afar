// The real sky. Astronomers share all-sky photographs as a pyramid of tiles cut along the HEALPix grid. This finds, loads and draws the ones in view,
// and pins Webb and Hubble pictures to the exact place they were taken.
import { program } from './core.js';
import { RAD, dot, sub, unit, cross, add, mul, clamp, fromSky } from '../math.js';

const RING = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4],
  SIDE = [1, 3, 5, 7, 0, 2, 4, 6, 1, 3, 5, 7];
/** A point inside one of the grid's twelve base squares (x and y from 0 to 1) to a direction on the sky. */
export function healpix(face, x, y) {
  const j = RING[face] - x - y;
  let nr = 1,
    z,
    s;
  if (j < 1) {
    nr = j;
    const t = (nr * nr) / 3;
    z = 1 - t;
    s = Math.sqrt(t * (2 - t));
  } else if (j > 3) {
    nr = 4 - j;
    const t = (nr * nr) / 3;
    z = t - 1;
    s = Math.sqrt(t * (2 - t));
  } else {
    z = ((2 - j) * 2) / 3;
    s = Math.sqrt((1 - z) * (1 + z));
  }
  let t = SIDE[face] * nr + x - y;
  if (t < 0) t += 8;
  if (t >= 8) t -= 8;
  const lon = nr < 1e-12 ? 0 : ((Math.PI / 4) * t) / nr;
  return [s * Math.cos(lon), s * Math.sin(lon), z];
}
const thin = v => {
  let x = 0;
  for (let i = 0; i < 15; i++) x |= ((v / 4 ** i) & 1) << i;
  return x;
}; // every other bit
export function tileSquare(order, pix) {
  const n = 4 ** order,
    face = Math.floor(pix / n),
    p = pix % n;
  return { face, ix: thin(p), iy: thin(Math.floor(p / 2)), side: 2 ** order };
}
export function tilePoint(t, u, v) {
  return healpix(t.face, (t.ix + u) / t.side, (t.iy + v) / t.side);
}

/** Every tile of one order that touches a circle on the sky. */
export function tilesIn(order, dir, radius, limit = 90) {
  const out = [];
  const visit = (o, pix) => {
    const t = tileSquare(o, pix),
      c = tilePoint(t, 0.5, 0.5),
      size = 0.95 / t.side; // no tile reaches farther than this from its middle, in radians
    if (Math.acos(clamp(dot(c, dir), -1, 1)) > radius + size) return;
    if (o === order) {
      if (out.length < limit) out.push({ order, pix, near: dot(c, dir) });
    } else for (let i = 0; i < 4; i++) visit(o + 1, pix * 4 + i);
  };
  for (let f = 0; f < 12; f++) visit(0, f);
  return out.sort((a, b) => b.near - a.near);
}

const V = `layout(location=0) in vec3 aRel; layout(location=1) in vec2 aUV; uniform mat3 uView; uniform vec3 uMid; uniform vec2 uLens, uShift; out vec2 vUV; void main() { vec3 c = uMid + uView * aRel; vUV = aUV; gl_Position = vec4(c.xy * uLens - uShift * c.z, 0., -c.z); }`;
const F = `in vec2 vUV; uniform sampler2D uMap; uniform float uFade, uSoft, uGain, uCalm; out vec4 color; void main() { vec4 t = texture(uMap, vUV); float a = t.a * uFade; if (uSoft > 0.) { vec2 e = min(vUV, 1. - vUV); a *= smoothstep(0., uSoft, min(e.x, e.y)); } vec3 c = t.rgb * uGain; c /= 1. + max(c.r, max(c.g, c.b)) * uCalm; color = vec4(c * a, a); }`;

/** The main server is in Strasbourg. Caltech keeps identical copies of most surveys, for when it is down. */
const STRASBOURG = 'https://alasky.cds.unistra.fr/',
  CALTECH = 'https://irsa.ipac.caltech.edu/data/hips/CDS/';
export const SURVEYS = {
  visible: {
    name: 'Visible light',
    short: 'As eyes see it',
    from: [STRASBOURG + 'DSS/DSSColor', CALTECH + 'DSS2/color'],
    ext: 'jpg',
    max: 9,
    credit: 'Digitized Sky Survey, STScI/NASA, colored by CDS',
  },
  near: {
    name: 'Near infrared',
    short: 'Through dust',
    from: [STRASBOURG + '2MASS/Color', CALTECH + '2MASS/Color'],
    ext: 'jpg',
    max: 9,
    credit: '2MASS, UMass/IPAC-Caltech/NASA/NSF',
  },
  heat: {
    name: 'Infrared',
    short: 'Warm dust',
    from: [STRASBOURG + 'AllWISE/RGB-W4-W2-W1', CALTECH + 'AllWISE/RGB-W4-W2-W1'],
    ext: 'jpg',
    max: 8,
    credit: 'WISE, NASA/JPL-Caltech/UCLA',
  },
  gamma: {
    name: 'Gamma rays',
    short: 'Violent places',
    from: [STRASBOURG + 'Fermi/Color'],
    ext: 'jpg',
    max: 3,
    credit: 'Fermi, NASA/DOE',
  },
};

const down = new Map(); // servers that aren't answering, and when to try them again
/** Fetch a picture from the first address that has it. */
async function load(addresses) {
  const host = a => new URL(a).host,
    answering = addresses.filter(a => !(down.get(host(a)) > performance.now()));
  let trouble;
  for (const address of answering.length ? answering : addresses)
    try {
      const r = await fetch(address, { signal: AbortSignal.timeout(9e3) });
      if (r.ok) return await createImageBitmap(await r.blob());
      trouble = new Error(r.status);
      if (r.status >= 500) down.set(host(address), performance.now() + 60e3);
    } catch (e) {
      trouble = e;
      down.set(host(address), performance.now() + 60e3);
    }
  throw trouble;
}

export function skyTiles(gl, { changed = () => {} } = {}) {
  const prog = program(gl, V, F),
    cache = new Map(),
    most = matchMedia('(pointer: coarse)').matches ? 130 : 280; // each takes about 1.4 MB of graphics memory
  let busy = 0,
    clock = 0;
  const queue = new Map();
  const mesh = (points, uvs, k) => {
    const mid = unit(points[Math.floor(points.length / 2)]),
      d = new Float32Array(points.length * 5),
      idx = [];
    points.forEach((p, i) => {
      d.set(sub(p, mid), i * 5);
      d.set(uvs[i], i * 5 + 3);
    });
    for (let j = 0; j < k; j++)
      for (let i = 0; i < k; i++) {
        const a = j * (k + 1) + i;
        idx.push(a, a + 1, a + k + 1, a + 1, a + k + 2, a + k + 1);
      }
    const vao = gl.createVertexArray(),
      b = gl.createBuffer(),
      e = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { mid, vao, b, e, n: idx.length };
  };
  const tex = image => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    image.close?.();
    return t;
  };
  const drop = o => {
    if (o.map) gl.deleteTexture(o.map);
    if (o.mesh) {
      gl.deleteVertexArray(o.mesh.vao);
      gl.deleteBuffer(o.mesh.b);
      gl.deleteBuffer(o.mesh.e);
    }
  };
  const pump = () => {
    while (busy < 12 && queue.size) {
      const [key, job] = [...queue].sort((a, b) => b[1].rank - a[1].rank)[0];
      queue.delete(key);
      busy++;
      const o = cache.get(key);
      if (!o) {
        busy--;
        continue;
      }
      load(job.addresses)
        .then(i => {
          o.map = tex(i);
          o.born = performance.now();
          o.state = 'ready';
          changed();
        })
        .catch(() => {
          o.state = 'missing';
          o.retry = performance.now() + 30000;
        })
        .finally(() => {
          busy--;
          pump();
        });
    }
  };
  const want = (key, addresses, rank, make) => {
    let o = cache.get(key);
    if (!o || (o.state === 'missing' && performance.now() > o.retry)) {
      o = o ?? { mesh: make() };
      o.state = 'waiting';
      cache.set(key, o);
      queue.set(key, { addresses, rank });
    } else if (o.state === 'waiting' && queue.has(key)) queue.get(key).rank = rank;
    o.used = clock;
    return o;
  };
  const tileMesh = t => {
    const k = t.side <= 8 ? 8 : t.side <= 32 ? 4 : 2,
      p = [],
      uv = [];
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= k; i++) {
        p.push(tilePoint(t, i / k, j / k));
        uv.push([j / k, i / k]);
      }
    return mesh(p, uv, k);
  };
  /** `soft` blurs the edges. `calm` holds back what is bright: old survey plates are burnt out around the big nebulae. */
  const put = (view, eye, o, fade, { soft = 0, gain = 1, calm = 0 } = {}) => {
    if (o?.state !== 'ready') return false;
    const age = clamp((performance.now() - o.born) / 450);
    if (age < 1) changed();
    const m = o.mesh.mid;
    prog.use({
      uView: view.uView,
      uLens: view.uLens,
      uShift: view.uShift,
      uMid: [dot(eye.right, m), dot(eye.up, m), -dot(eye.fwd, m)],
      uMap: o.map,
      uFade: fade * age,
      uSoft: soft,
      uGain: gain,
      uCalm: calm,
    });
    gl.bindVertexArray(o.mesh.vao);
    gl.drawElements(gl.TRIANGLES, o.mesh.n, gl.UNSIGNED_SHORT, 0);
    return age >= 1;
  };
  /** The level of detail that suits a view: 3 covers the sky in 768 tiles, and each one after has four times as many. */
  const levelFor = (fov, h, survey) =>
    clamp(Math.ceil(Math.log2(58.6 / ((512 * fov) / h)) - 0.35), 3, SURVEYS[survey].max);
  const nameOf = (survey, t) => `${survey}/${t.order}/${t.pix}`;
  const ask = (survey, t, rank) => {
    const { from, ext } = SURVEYS[survey],
      path = `/Norder${t.order}/Dir${Math.floor(t.pix / 10000) * 10000}/Npix${t.pix}.${ext}`;
    return want(
      nameOf(survey, t),
      from.map(server => server + path),
      rank,
      () => tileMesh(tileSquare(t.order, t.pix)),
    );
  };
  /** About to fly to `to`: ask for every other level we will pass on the way down, so they are there when we get to them. */
  const prepare = (survey, to, reach, h) => {
    let radius = reach * RAD;
    for (let o = levelFor(to.fov, h, survey); o > 3 && radius < 0.6; o -= 2, radius *= 4)
      for (const t of tilesIn(o, to.dir, radius, 40)) ask(survey, t, 1.9 - o * 0.1 + t.near * 0.05);
  };
  let sharp = 0; // 1 once the tiles in view are as sharp as they get
  return {
    get sharp() {
      return sharp;
    },
    /**
     * eye: { fwd, right, up }. fov is the height of the view and reach the distance to its farthest corner, in degrees. h is in
     * pixels. `to` is where we are flying, if we are: { dir, fov }.
     */
    draw(view, eye, { fov, reach, h, survey, fade, gain = 1, calm = 0, to }) {
      clock++;
      if (to && to.fov < fov) prepare(survey, to, (reach * to.fov) / fov, h);
      if (fade <= 0) {
        sharp = 0;
        return 0;
      }
      let order = levelFor(fov, h, survey);
      if (to) {
        // Use only the levels that were asked for in advance.
        const last = levelFor(to.fov, h, survey);
        if (last > order) order = Math.max(3, last - 2 * Math.ceil((last - order) / 2));
      }
      const orders = [...new Set([3, Math.max(3, order - 2), order])],
        lists = orders.map(o => tilesIn(o, eye.fwd, reach * RAD));
      let missing = 0;
      lists.forEach((list, i) => {
        for (const t of list)
          if (ask(survey, t, (i === 0 ? 2 : i === orders.length - 1 ? 1 : 0.5) + t.near).state === 'waiting')
            missing++;
      });
      const solid = lists.at(-1).every(t => {
        const o = cache.get(nameOf(survey, t));
        return o?.state === 'ready' && performance.now() - o.born > 450;
      });
      sharp += ((solid ? 1 : 0) - sharp) * 0.12;
      // Until the sharp ones are here, coarser ones stand in. The coarsest are only a blur by then, so hold them back.
      for (const list of solid ? [lists.at(-1)] : lists) {
        const blur = list.length > 0 && order - list[0].order > 3,
          look = blur ? { gain: gain * 0.6, calm: Math.max(calm, 3) } : { gain, calm };
        for (const t of list) put(view, eye, cache.get(nameOf(survey, t)), fade, look);
      }
      return missing;
    },
    photo(view, eye, p, url, fade, rank = 5) {
      const o = want(url, [url], rank, () => photoMesh(p));
      return put(view, eye, o, fade, { soft: 0.012 }) ? 'ready' : o.state;
    },
    pump() {
      // Forget requests that nobody is waiting for any more.
      for (const k of queue.keys())
        if (cache.get(k)?.used < clock - 20) {
          queue.delete(k);
          drop(cache.get(k));
          cache.delete(k);
        }
      pump();
      if (cache.size > most)
        for (const [k, o] of [...cache]
          .sort((a, b) => a[1].used - b[1].used)
          .slice(0, cache.size - most * 0.85))
          if (o.used < clock - 5 && o.state !== 'waiting') {
            drop(o);
            cache.delete(k);
          }
      return busy + queue.size;
    },
  };
  function photoMesh(p) {
    const k = 8,
      pts = [],
      uv = [];
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= k; i++) {
        pts.push(photoPoint(p, i / k, j / k));
        uv.push([i / k, j / k]);
      }
    return mesh(pts, uv, k);
  }
}

/** Where a spot in a telescope picture (0 to 1 from its top left) is on the sky. */
export function photoPoint(p, u, v) {
  const c = fromSky(p.ra, p.dec),
    east = unit([-c[1], c[0], 0]),
    north = cross(c, east),
    a = -p.rot * RAD; // ESA counts the turn clockwise as we see it
  const x = (u - p.rx) * p.sw * RAD,
    y = (1 - v - p.ry) * p.sh * RAD;
  const right = add(mul(east, -Math.cos(a)), mul(north, Math.sin(a))),
    up = add(mul(east, Math.sin(a)), mul(north, Math.cos(a)));
  return unit(add(c, add(mul(right, x), mul(up, y))));
}
export const photoCentre = p => photoPoint(p, 0.5, 0.5);
