// The real sky. Astronomers share all-sky photographs as a pyramid of tiles cut along the HEALPix grid. This finds, loads and draws the ones in view,
// and pins Webb and Hubble pictures to the exact place they were taken.
import { counted, program } from './core.js';
import { within } from '../arrivals.js';
import { RAD, dot, sub, unit, cross, add, mul, clamp, fromSky } from '../math.js';
import { planUrl, sizesFrom, squareUrl, squarePart } from '../photos.js';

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
const F = `in vec2 vUV; uniform sampler2D uMap; uniform vec4 uPart; uniform float uFade, uSoft, uGain, uCalm; out vec4 color; void main() { vec4 t = texture(uMap, vUV); float a = t.a * uFade; if (uSoft > 0.) { vec2 at = uPart.xy + vUV * uPart.zw, e = min(at, 1. - at); a *= smoothstep(0., uSoft, min(e.x, e.y)); } vec3 c = t.rgb * uGain; c /= 1. + max(c.r, max(c.g, c.b)) * uCalm; color = vec4(c * a, a); }`;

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

const WHOLE = [0, 0, 1, 1], // all of a photo
  SOFT = 0.012; // how much of its edge fades out

/** `store` keeps the pieces. */
export function skyTiles(gl, store) {
  const prog = program(gl, V, F);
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
    return {
      mid,
      vao,
      n: idx.length,
      free() {
        gl.deleteVertexArray(vao);
        gl.deleteBuffer(b);
        gl.deleteBuffer(e);
      },
    };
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
  const photoMesh = (p, k = 8, [left, top, wide, high] = WHOLE) => {
    const pts = [],
      uv = [];
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= k; i++) {
        pts.push(photoPoint(p, left + (wide * i) / k, top + (high * j) / k));
        uv.push([i / k, j / k]);
      }
    return mesh(pts, uv, k);
  };
  const making = shape => image => ({ ...store.keep(image), ...shape() });
  /** `soft` blurs the edges of the whole picture, and `part` says which part of it this is. `calm` holds back what is bright: old survey plates are burnt out around the big nebulae. */
  const put = (view, eye, o, fade, { soft = 0, gain = 1, calm = 0, part = WHOLE } = {}) => {
    const shown = store.shown(o);
    if (!shown) return false;
    const m = o.mid;
    prog.use({
      uView: view.uView,
      uLens: view.uLens,
      uShift: view.uShift,
      uMid: [dot(eye.right, m), dot(eye.up, m), -dot(eye.fwd, m)],
      uMap: o.map,
      uFade: fade * shown,
      uSoft: soft,
      uPart: part,
      uGain: gain,
      uCalm: calm,
    });
    gl.bindVertexArray(o.vao);
    gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, 0);
    return shown >= 1;
  };
  /** The level of detail that suits a view: 3 covers the sky in 768 tiles, and each one after has four times as many. */
  const levelFor = (fov, h, survey) =>
    clamp(Math.ceil(Math.log2(58.6 / ((512 * fov) / h)) - 0.35), 3, SURVEYS[survey].max);
  const nameOf = (survey, t) => `${survey}/${t.order}/${t.pix}`;
  const ask = (survey, t, rank) => {
    const { from, ext } = SURVEYS[survey],
      path = `/Norder${t.order}/Dir${Math.floor(t.pix / 10000) * 10000}/Npix${t.pix}.${ext}`;
    return store.want(
      nameOf(survey, t),
      from.map(server => server + path),
      rank,
      making(() => tileMesh(tileSquare(t.order, t.pix))),
    );
  };
  /** About to fly to `to`: ask for every other level we will pass on the way down, so they are there when we get to them. */
  const prepare = (survey, to, reach, h) => {
    let radius = reach * RAD;
    for (let o = levelFor(to.fov, h, survey); o > 3 && radius < 0.6; o -= 2, radius *= 4)
      for (const t of tilesIn(o, to.dir, radius, 40)) ask(survey, t, 1.9 - o * 0.1 + t.near * 0.05);
  };
  const plans = new Map(); // how each big photo is cut into squares
  function planOf(p) {
    const key = p.tel + p.id;
    if (!plans.has(key)) {
      plans.set(key, null);
      counted(async () => {
        const r = await fetch(planUrl(p), { signal: within(9e3) });
        plans.set(key, r.ok ? sizesFrom(await r.text(), p) : null); // some have none
        store.changed();
      }).catch(() => setTimeout(() => plans.delete(key), 3e4));
    }
    return plans.get(key);
  }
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
      if (to && to.fov < fov) prepare(survey, to, (reach * to.fov) / fov, h);
      if (fade <= 0) {
        sharp = 0;
        return;
      }
      let order = levelFor(fov, h, survey);
      if (to) {
        // Use only the levels that were asked for in advance.
        const last = levelFor(to.fov, h, survey);
        if (last > order) order = Math.max(3, last - 2 * Math.ceil((last - order) / 2));
      }
      const orders = [...new Set([3, Math.max(3, order - 2), order])],
        lists = orders.map(o => tilesIn(o, eye.fwd, reach * RAD));
      lists.forEach((list, i) => {
        for (const t of list) ask(survey, t, (i === 0 ? 2 : i === orders.length - 1 ? 1 : 0.5) + t.near);
      });
      const solid = lists.at(-1).every(t => store.shown(store.get(nameOf(survey, t))) >= 1);
      sharp += ((solid ? 1 : 0) - sharp) * 0.12;
      // Until the sharp ones are here, coarser ones stand in. The coarsest are only a blur by then, so hold them back.
      for (const list of solid ? [lists.at(-1)] : lists) {
        const blur = list.length > 0 && order - list[0].order > 3,
          look = blur ? { gain: gain * 0.6, calm: Math.max(calm, 3) } : { gain, calm };
        for (const t of list) put(view, eye, store.get(nameOf(survey, t)), fade, look);
      }
    },
    photo(view, eye, p, url, fade, rank = 5) {
      const o = store.want(url, [url], rank, making(() => photoMesh(p)));
      return put(view, eye, o, fade, { soft: SOFT }) ? 'ready' : o.state;
    },
    /**
     * Put the full-size photo over the one above, in squares, as sharp as the screen can show. `wide` is how wide it looks, in the
     * screen's own pixels. While we are still `flying`, use only what is here. For `until`, see squaresIn().
     */
    enlarge(view, eye, p, { wide, fade, flying, until = 1 }) {
      const sizes = planOf(p);
      if (!sizes) return;
      const enough = sizes.findIndex(s => s.w >= wide * 0.7),
        best = enough < 0 ? sizes.length - 1 : enough,
        first = sizes.findIndex(s => s.w > 1300); // the photo above is as good as the smaller ones
      if (first < 0 || best < first) return;
      const lists = [];
      for (let z = first; z <= best; z++) lists.push(squaresIn(p, sizes, z, view, eye, until));
      const ask = (list, rank) => {
        for (const s of list) store.want(s.key, [s.url], rank + s.near, making(() => photoMesh(p, 2, s.part)));
      };
      if (!flying) {
        if (lists.length > 2) ask(lists.at(-3), 3.5);
        ask(lists.at(-1), 3);
      }
      const solid = lists.at(-1).every(s => store.shown(store.get(s.key)) >= 1);
      for (const list of solid ? [lists.at(-1)] : lists)
        for (const s of list) put(view, eye, store.get(s.key), fade, { soft: SOFT, part: s.part });
    },
  };
}

/** Which way a telescope picture faces: the spot its place in the sky is measured from, and its own right and up. */
export function photoAxes(p) {
  const c = fromSky(p.ra, p.dec),
    east = unit([-c[1], c[0], 0]),
    north = cross(c, east),
    a = -p.rot * RAD; // ESA counts the turn clockwise as we see it
  return {
    c,
    right: add(mul(east, -Math.cos(a)), mul(north, Math.sin(a))),
    up: add(mul(east, Math.sin(a)), mul(north, Math.cos(a))),
  };
}
/** Where a spot in a telescope picture (0 to 1 from its top left) is on the sky. */
export function photoPoint(p, u, v) {
  const { c, right, up } = photoAxes(p);
  return unit(add(c, add(mul(right, (u - p.rx) * p.sw * RAD), mul(up, (1 - v - p.ry) * p.sh * RAD))));
}
/** The other way round: which spot of the picture is in this direction. Null if it is behind us. */
export function inPhoto(p, dir) {
  const { c, right, up } = photoAxes(p),
    ahead = dot(dir, c);
  return ahead > 0 ? [dot(dir, right) / ahead / (p.sw * RAD) + p.rx, 1 - p.ry - dot(dir, up) / ahead / (p.sh * RAD)] : null;
}
export const photoCentre = p => photoPoint(p, 0.5, 0.5);
/** The squares of one of a photo's `sizes` that are on the screen. `until` is how far to the right they are needed: 1 is the edge of the screen, and -1 the other one. */
export function squaresIn(p, sizes, z, { uLens: lens, uShift: shift }, eye, until = 1) {
  const size = sizes[z],
    corners = [-1, until].flatMap(x => [-1, 1].map(y => inPhoto(p, add(eye.fwd, add(mul(eye.right, (x - shift[0]) / lens[0]), mul(eye.up, (y - shift[1]) / lens[1])))))),
    reach = i => (corners.every(Boolean) ? [Math.min(...corners.map(c => c[i])), Math.max(...corners.map(c => c[i]))] : [0, 1]),
    [left, right] = reach(0),
    [top, bottom] = reach(1),
    r = (0.71 * p.sw * RAD * 256) / size.w, // half a square's diagonal
    out = [];
  for (let y = Math.max(0, Math.floor((top * size.h) / 256)); y <= Math.min(size.down - 1, Math.floor((bottom * size.h) / 256)); y++)
    for (let x = Math.max(0, Math.floor((left * size.w) / 256)); x <= Math.min(size.across - 1, Math.floor((right * size.w) / 256)); x++) {
      const part = squarePart(size, x, y),
        c = photoPoint(p, part[0] + part[2] / 2, part[1] + part[3] / 2),
        ahead = dot(c, eye.fwd),
        at = [(dot(c, eye.right) / ahead) * lens[0] + shift[0], (dot(c, eye.up) / ahead) * lens[1] + shift[1]];
      if (at[0] > -1 - r * lens[0] && at[0] < until + r * lens[0] && Math.abs(at[1]) < 1 + r * lens[1])
        out.push({ key: `photo/${p.tel}${p.id}/${z}/${x}/${y}`, url: squareUrl(p, sizes, z, x, y), part, near: 1 - Math.hypot(...at) / 2 });
    }
  return out;
}
/** How far the view has to turn, in degrees, for the picture to be upright. */
export function photoRoll(p) {
  const fwd = photoCentre(p),
    across = unit(cross(fwd, [0, 0, 1])),
    { right } = photoAxes(p);
  return Math.atan2(-dot(right, cross(across, fwd)), dot(right, across)) / RAD;
}
