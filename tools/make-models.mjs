// Makes site/models/*.bin, the spacecraft you can fly up to, out of NASA's 3D models (https://github.com/nasa/NASA-3D-Resources).
//
// The originals are far too heavy for a web page: the Space Station alone has 2.7 million triangles. This leaves out what is too small to
// see, works out how much of the sky each point can see, and packs what is left. What to do with each model is in models.mjs.
//
// It needs some packages that the site itself does without. In a folder of your own:
//   npm install @gltf-transform/core @gltf-transform/extensions draco3dgltf meshoptimizer sharp
//   node …/afar/tools/make-models.mjs "…/NASA-3D-Resources/3D Models" [name …]
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { MODELS } from './models.mjs';
import { openness } from './openness.mjs';
import { SHAPES } from './shapes.mjs';
import { fileOf } from '../site/js/model.js';

const near = createRequire(path.join(process.cwd(), 'here.js')),
  need = async name => {
    const m = await import(pathToFileURL(near.resolve(name)));
    return m.default && Object.keys(m).length < 3 ? m.default : m;
  };
const { NodeIO } = await need('@gltf-transform/core'),
  { ALL_EXTENSIONS } = await need('@gltf-transform/extensions'),
  draco = await need('draco3dgltf'),
  { MeshoptSimplifier, MeshoptEncoder } = await need('meshoptimizer'),
  sharp = await need('sharp');
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() }),
  out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../site');

const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], '-x': [-1, 0, 0], '-y': [0, -1, 0], '-z': [0, 0, -1] },
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(x => x / l);
  };

/** Give every triangle corners of its own that face the way it does, for pieces that do not say. */
function flat({ pos, uv, index, ...rest }) {
  const n = index.length,
    to = { ...rest, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), index: Uint32Array.from({ length: n }, (_, i) => i) };
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map(j => pos.slice(index[t + j] * 3, index[t + j] * 3 + 3)),
      up = unit(cross(sub(b, a), sub(c, a)));
    [a, b, c].forEach((p, j) => {
      to.pos.set(p, (t + j) * 3);
      to.nor.set(up, (t + j) * 3);
      to.uv.set(uv.slice(index[t + j] * 2, index[t + j] * 2 + 2), (t + j) * 2);
    });
  }
  return to;
}

/** Matrices of four columns: one after another, and the one that undoes another. */
const after = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (i % 4)] * b[(i & 12) + k], 0));
function undo(m) {
  const [a, b, c, d] = [0, 4, 8, 12].map(i => [m[i], m[i + 1], m[i + 2]]),
    size = dot(a, cross(b, c)),
    rows = [cross(b, c), cross(c, a), cross(a, b)].map(row => row.map(v => v / size));
  return [...[0, 1, 2].flatMap(i => [...rows.map(row => row[i]), 0]), ...rows.map(row => -dot(row, d)), 1];
}

/** How a material looks: what the file says, and what we changed about it. */
function lookOf(m, name, r) {
  const own = (r.paint ?? []).filter(([which]) => which.test(name)).reduce((all, [, look]) => ({ ...all, ...look }), {}),
    { draw, plain, even, most, quality, ...shown } = own; // those are for us, and the rest is for the page
  return {
    own,
    look: { color: (m?.getBaseColorFactor() ?? [0.6, 0.6, 0.6, 1]).slice(0, 3), rough: m?.getRoughnessFactor() ?? 0.6, metal: m?.getMetallicFactor() ?? 0, ...shown },
    pictures: !plain && !!(draw || m?.getBaseColorTexture() || m?.getNormalTexture() || (!even && m?.getMetallicRoughnessTexture())),
  };
}

/** All triangles of a model, in meters, in the craft's own axes: x forward, y to the left, z up. */
function gather(doc, r) {
  const rows = r.axes.map(a => AXIS[a]),
    k = r.metres ?? 1,
    skins = [],
    joints = [],
    chunks = [];
  /** Materials that look the same are one. */
  const skinOf = (material, name) => {
    const { look, pictures } = lookOf(material, name, r),
      key = JSON.stringify([look, pictures && name]),
      found = skins.findIndex(s => s.key === key);
    return found < 0 ? skins.push({ material, name, key }) - 1 : found;
  };
  const place = (m, p) => {
      const g = [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
      return rows.map(row => dot(row, g) * k);
    },
    jointOf = node => {
      for (let n = node; n; n = n.getParentNode()) {
        const i = joints.findIndex(j => j.node === n);
        if (i >= 0) return i + 1;
      }
      return 0;
    },
    nodes = doc.getRoot().listNodes();
  for (const [name, j] of Object.entries(r.joints ?? {})) {
    const node = j.node && nodes.find(n => n.getName() === j.node);
    if (j.node && !node) throw new Error(`No piece called ${j.node}`);
    joints.push({ name, node, cut: j.cut, at: node ? place(node.getWorldMatrix(), [0, 0, 0]).map((v, i) => j.at?.[i] ?? v) : j.at });
  }
  for (const j of joints) j.on = j.node ? jointOf(j.node.getParentNode()) : 0;
  const all = nodes.map(node => ({ node, m: node.getWorldMatrix(), joint: jointOf(node) }));
  // Something that hangs on one piece can hang on others too, in the same way. Or there can be another one `by` so much farther.
  for (const { node, like, on, by } of r.copies ?? []) {
    const [top, from, to] = [node, like, on].map(name => nodes.find(n => n.getName() === name)),
      move = by ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...by, 1] : after(to.getWorldMatrix(), undo(from.getWorldMatrix()));
    top.traverse(n => all.push({ node: n, m: after(move, n.getWorldMatrix()), joint: jointOf(to ?? n), copy: true }));
  }
  /** Some pieces of a model only differ in where they are: leave them out, or let them hang on a joint of their own. */
  const share = ({ joint, index, ...chunk }) => {
    const lists = new Map();
    for (let t = 0; t < index.length; t += 3) {
      const middle = [0, 1, 2].map(k => (chunk.pos[index[t] * 3 + k] + chunk.pos[index[t + 1] * 3 + k] + chunk.pos[index[t + 2] * 3 + k]) / 3),
        name = skins[chunk.skin].name;
      if (r.without?.(...middle, name)) continue;
      const cut = joints.findIndex(j => j.cut?.(...middle, name)),
        on = cut < 0 ? joint : cut + 1;
      (lists.get(on) ?? lists.set(on, []).get(on)).push(index[t], index[t + 1], index[t + 2]);
    }
    for (const [on, list] of lists) chunks.push({ ...chunk, joint: on, index: Uint32Array.from(list) });
  };
  for (const { node, m, joint } of all) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    let gone = false;
    for (let n = node; n; n = n.getParentNode()) gone ||= r.skip?.test(n.getName()) ?? false;
    if (gone) continue;
    const // Normals go with the inverse transpose, which is made of the cross products of the columns.
      a = [m[0], m[1], m[2]],
      b = [m[4], m[5], m[6]],
      c = [m[8], m[9], m[10]],
      side = Math.sign(dot(cross(a, b), c)) || 1,
      N = [cross(b, c), cross(c, a), cross(a, b)];
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const material = prim.getMaterial(),
        called = material?.getName() ?? '',
        name = r.named?.(node.getName(), called) ?? called;
      if (r.drop?.test(name)) continue;
      const skin = skinOf(material, name);
      const P = prim.getAttribute('POSITION'),
        Q = prim.getAttribute('NORMAL'),
        T = prim.getAttribute('TEXCOORD_0'),
        index = prim.getIndices()?.getArray() ?? Uint32Array.from({ length: P.getCount() }, (_, i) => i),
        n = P.getCount(),
        pos = new Float32Array(n * 3),
        nor = new Float32Array(n * 3),
        uv = new Float32Array(n * 2),
        v = [0, 0, 0];
      for (let i = 0; i < n; i++) {
        pos.set(place(m, P.getElement(i, v)), i * 3);
        if (Q) {
          Q.getElement(i, v);
          const g = [0, 1, 2].map(j => (N[0][j] * v[0] + N[1][j] * v[1] + N[2][j] * v[2]) * side);
          nor.set(unit(rows.map(row => dot(row, g))), i * 3);
        }
        if (T) uv.set(T.getElement(i, v).slice(0, 2), i * 2);
      }
      share(Q ? { skin, joint, pos, nor, uv, index } : flat({ skin, joint, pos, uv, index }));
    }
  }
  // What the model lacks. (See shapes.mjs.)
  for (const { shape, skin: name, joint, ...how } of r.add ?? []) {
    chunks.push({ skin: skinOf(null, name), joint: joints.findIndex(j => j.name === joint) + 1, ...SHAPES[shape](how) });
  }
  return { skins, joints, chunks };
}

/** Put the pieces together, and let corners that are the same share one entry. */
function weld({ chunks }) {
  let most = 0,
    count = 0;
  for (const c of chunks) {
    most += c.pos.length / 3;
    count += c.index.length;
  }
  const pos = new Float32Array(most * 3),
    nor = new Float32Array(most * 3),
    uv = new Float32Array(most * 2),
    skins = new Uint8Array(most),
    joints = new Uint8Array(most),
    index = new Uint32Array(count),
    size = 2 ** Math.ceil(Math.log2(most * 2)),
    table = new Int32Array(size).fill(-1);
  let n = 0,
    at = 0;
  for (const { skin, joint, pos: P, nor: Q, uv: T, index: own } of chunks) {
    if (!Q) throw new Error('A piece without normals');
    const now = new Uint32Array(P.length / 3);
    for (let i = 0; i < now.length; i++) {
      const x = P[i * 3],
        y = P[i * 3 + 1],
        z = P[i * 3 + 2],
        a = Q[i * 3],
        b = Q[i * 3 + 1],
        c = Q[i * 3 + 2],
        u = T[i * 2],
        v = T[i * 2 + 1];
      let h = 2166136261 ^ (skin * 131 + joint);
      for (const q of [x * 5e3, y * 5e3, z * 5e3, a * 40, b * 40, c * 40, u * 2048, v * 2048]) h = Math.imul(h ^ Math.round(q), 16777619) ^ (h >>> 15);
      let found = -1;
      for (h = (h >>> 0) & (size - 1); table[h] >= 0; h = (h + 1) & (size - 1)) {
        const o = table[h];
        if (
          skins[o] === skin &&
          joints[o] === joint &&
          Math.abs(pos[o * 3] - x) + Math.abs(pos[o * 3 + 1] - y) + Math.abs(pos[o * 3 + 2] - z) < 3e-4 &&
          nor[o * 3] * a + nor[o * 3 + 1] * b + nor[o * 3 + 2] * c > 0.999 &&
          Math.abs(uv[o * 2] - u) + Math.abs(uv[o * 2 + 1] - v) < 6e-4
        ) {
          found = o;
          break;
        }
      }
      if (found < 0) {
        found = table[h] = n;
        pos[n * 3] = x;
        pos[n * 3 + 1] = y;
        pos[n * 3 + 2] = z;
        nor[n * 3] = a;
        nor[n * 3 + 1] = b;
        nor[n * 3 + 2] = c;
        uv[n * 2] = u;
        uv[n * 2 + 1] = v;
        skins[n] = skin;
        joints[n++] = joint;
      }
      now[i] = found;
    }
    for (let t = 0; t < own.length; t += 3) {
      const a = now[own[t]],
        b = now[own[t + 1]],
        c = now[own[t + 2]];
      if (a === b || b === c || c === a) continue;
      index[at++] = a;
      index[at++] = b;
      index[at++] = c;
    }
  }
  return { pos: pos.slice(0, n * 3), nor: nor.slice(0, n * 3), uv: uv.slice(0, n * 2), skin: skins.slice(0, n), joint: joints.slice(0, n), index: index.slice(0, at) };
}

/**
 * Leave out triangles until only `triangles` are left, or until something would end up more than `error` meters from its place. Loose bits
 * smaller than `crumb` go first.
 */
function simplify(g, { triangles = 60e3, error = 0.004, crumb = error * 2, care = [0.1, 0.05] }) {
  const n = g.skin.length,
    scale = MeshoptSimplifier.getScale(g.pos, 3),
    traits = new Float32Array(n * 5),
    lock = new Uint8Array(n),
    same = MeshoptSimplifier.generatePositionRemap(g.pos, 3);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) traits[i * 5 + j] = g.nor[i * 3 + j];
    for (let j = 0; j < 2; j++) traits[i * 5 + 3 + j] = g.uv[i * 2 + j];
    const o = same[i];
    if (o !== i && (g.skin[o] !== g.skin[i] || g.joint[o] !== g.joint[i])) lock[o] = lock[i] = 2; // where two materials meet, the seam has to stay
  }
  const loose = MeshoptSimplifier.simplifyPrune(g.index, g.pos, 3, crumb / scale),
    [turn, slide] = care, // how much it matters that normals and pictures stay in place
    [index, off] = MeshoptSimplifier.simplifyWithAttributes(loose, g.pos, 3, traits, 5, [turn, turn, turn, slide, slide], lock, Math.min(triangles * 3, loose.length), error / scale, ['Prune', 'Permissive']);
  return settle({ ...g, index, off: off * scale }, same);
}
/** Corners in one place that face nearly the same way, with nearly the same spot of the picture, can be one. */
function settle(g, same) {
  const groups = new Map(),
    to = new Map(),
    alike = Math.cos((35 * Math.PI) / 180);
  for (const v of g.index) {
    if (to.has(v)) continue;
    const here = groups.get(same[v]) ?? groups.set(same[v], []).get(same[v]),
      N = [g.nor[v * 3], g.nor[v * 3 + 1], g.nor[v * 3 + 2]];
    let one = here.find(o => g.skin[o.v] === g.skin[v] && g.joint[o.v] === g.joint[v] && dot(o.N, N) > alike && Math.hypot(g.uv[o.v * 2] - g.uv[v * 2], g.uv[o.v * 2 + 1] - g.uv[v * 2 + 1]) < 0.004);
    if (!one) here.push((one = { v, N, sum: [0, 0, 0] }));
    one.sum = one.sum.map((x, j) => x + N[j]);
    to.set(v, one);
  }
  const nor = g.nor.slice();
  for (const { v, sum } of to.values()) nor.set(unit(sum), v * 3);
  const index = [];
  for (let t = 0; t < g.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(j => to.get(g.index[t + j]).v);
    if (a !== b && b !== c && c !== a) index.push(a, b, c);
  }
  return { ...g, nor, index: Uint32Array.from(index) };
}

/** Put triangles of one material together and in an order that is quick to draw, and drop the corners nothing uses. */
function order(g, skins) {
  const lists = skins.map(() => []);
  for (let t = 0; t < g.index.length; t += 3) lists[g.skin[g.index[t]]].push(g.index[t], g.index[t + 1], g.index[t + 2]);
  const index = new Uint32Array(g.index.length),
    from = [],
    known = new Int32Array(g.skin.length).fill(-1),
    parts = [];
  let at = 0;
  lists.forEach((list, skin) => {
    if (!list.length) return;
    const used = [...new Set(list)],
      small = new Map(used.map((v, i) => [v, i])),
      own = Uint32Array.from(list, v => small.get(v)),
      [remap] = MeshoptEncoder.reorderMesh(own, true, false),
      base = from.length;
    used.forEach((v, i) => (from[base + remap[i]] = v));
    own.forEach((v, i) => (index[at + i] = base + v));
    parts.push({ skin, first: at, count: own.length, base, corners: used.length });
    at += own.length;
  });
  const pick = (a, k) => {
    const b = new a.constructor(from.length * k);
    from.forEach((v, i) => {
      for (let j = 0; j < k; j++) b[i * k + j] = a[v * k + j];
    });
    return b;
  };
  return { pos: pick(g.pos, 3), nor: pick(g.nor, 3), uv: pick(g.uv, 2), joint: pick(g.joint, 1), index, parts };
}

/** Numbers that change little from one to the next pack well as their differences, with the first bytes of all of them before the second. */
function planes(values, k, bytes) {
  const n = values.length / k,
    all = [];
  for (let j = 0; j < k; j++) {
    const low = new Uint8Array(n),
      high = new Uint8Array(n);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const v = values[i * k + j],
        d = bytes === 2 ? ((v - last) << 16) >> 16 : ((v - last) << 24) >> 24,
        z = bytes === 2 ? ((d << 1) ^ (d >> 31)) & 0xffff : ((d << 1) ^ (d >> 31)) & 0xff;
      low[i] = z & 255;
      high[i] = z >> 8;
      last = v;
    }
    all.push(low);
    if (bytes === 2) all.push(high);
  }
  return Buffer.concat(all);
}
/** Triangles, each corner counted back from the newest one so far. Small numbers take one byte. */
function corners(index) {
  const bytes = [];
  let next = 0;
  for (const i of index) {
    let back = next - i;
    if (!back) next++;
    while (back > 127) {
      bytes.push((back & 127) | 128);
      back >>= 7;
    }
    bytes.push(back);
  }
  return Buffer.from(bytes);
}
/** A direction as a point on an unfolded octahedron, in two bytes. */
function fold([x, y, z]) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z);
  let u = x / s,
    v = y / s;
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return [Math.round(u * 127), Math.round(v * 127)];
}

/** The picture of a material, no sharper than it can ever be seen: `fine` pixels to a meter. */
async function paint(skin, g, part, r) {
  const { material: m } = skin,
    { own, look: shown } = lookOf(m, skin.name, r),
    look = { name: skin.name, ...shown },
    pictures = {};
  let area = 0,
    drawn = 0,
    low = [Infinity, Infinity],
    high = [-Infinity, -Infinity];
  for (let t = part.first; t < part.first + part.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map(j => g.index[t + j]),
      P = [a, b, c].map(i => [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]),
      T = [a, b, c].map(i => [g.uv[i * 2], g.uv[i * 2 + 1]]);
    area += Math.hypot(...cross(sub(P[1], P[0]), sub(P[2], P[0]))) / 2;
    drawn += Math.abs((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (T[1][1] - T[0][1])) / 2;
    for (const w of T) for (const j of [0, 1]) [low[j], high[j]] = [Math.min(low[j], w[j]), Math.max(high[j], w[j])];
  }
  const shrink = async (bytes, most, quality, change) => {
    const image = bytes && !own.plain && (await sharp(bytes).metadata());
    if (!image) return null;
    const sharpness = Math.sqrt((drawn * image.width * image.height) / area); // pixels to a meter
    let size = Math.max(image.width, image.height);
    while (size > 64 && (size > most || (size * sharpness) / Math.max(image.width, image.height) > (r.fine ?? 90) * 1.5)) size /= 2;
    let s = sharp(bytes).resize({ width: Math.round((image.width * size) / Math.max(image.width, image.height)), kernel: 'lanczos3' });
    if (change) s = change(s);
    return s.webp({ quality, smartSubsample: true, effort: 5 }).toBuffer();
  };
  const most = own.most ?? r.most ?? 1024;
  pictures.paint = await shrink(own.draw ? Buffer.from(own.draw) : m?.getBaseColorTexture()?.getImage(), most, own.quality ?? 80);
  pictures.bumps = await shrink(m?.getNormalTexture()?.getImage(), most, 82, s => s.removeAlpha());
  if (!own.even) pictures.gloss = await shrink(m?.getMetallicRoughnessTexture()?.getImage(), most / 2, 75, s => s.removeAlpha());
  if (pictures.paint) {
    const { isOpaque } = await sharp(pictures.paint).stats();
    if (!isOpaque) look.cut = true;
  }
  if (Object.values(pictures).some(Boolean)) look.uv = [...low, ...high.map((h, j) => Math.max(h - low[j], 1e-6))].map(x => +x.toPrecision(7));
  look.before = await onAverage(look, pictures);
  return { look, pictures, low, high, area };
}
/** What a material looks like on average: its color, and how rough and how metallic it is. The page uses that until the pictures arrive. */
async function onAverage({ color, rough, metal }, { paint, gloss }) {
  const mean = async (picture, bend) => {
      const { data } = await sharp(picture).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
        sum = [0, 0, 0, 1e-6];
      for (let i = 0; i < data.length; i += 4) {
        for (const j of [0, 1, 2]) sum[j] += bend(data[i + j] / 255) * data[i + 3];
        sum[3] += data[i + 3];
      }
      return sum.slice(0, 3).map(v => v / sum[3]);
    },
    dye = paint ? await mean(paint, v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) : [1, 1, 1],
    [, g, b] = gloss ? await mean(gloss, v => v) : [1, 1, 1];
  return paint || gloss ? [...color.map((c, i) => c * dye[i]), rough * g, metal * b] : undefined;
}

/** A shape in the units of the file, packed: { n, triangles, data }. `uv` holds two shorts for each corner, or nothing. */
async function pack(g, middle, radius, wide, uv) {
  const n = g.joint.length,
    seen = await openness(g, middle, radius),
    pos = new Int16Array(n * 3),
    nor = new Int8Array(n * 2),
    open = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = Math.round(((g.pos[i * 3 + k] - middle[k]) / wide) * 32767);
    nor.set(fold([g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]]), i * 2);
    open[i] = Math.round(seen[i] * 255);
  }
  const all = [planes(pos, 3, 2), planes(nor, 2, 1), planes(open, 1, 1), planes(g.joint, 1, 1), planes(uv ?? new Int16Array(n * 2), 2, 2), corners(g.index)];
  return { n, triangles: g.index.length / 3, data: gzipSync(Buffer.concat(all), { level: 9 }) };
}

async function make(root, name) {
  const r = MODELS[name],
    began = Date.now(),
    step = (what, x) => {
      if (process.env.LIST) console.log(`  ${((Date.now() - began) / 1000).toFixed(0)} s, ${what}`);
      return x;
    },
    doc = await io.read(path.join(root, r.file)),
    pieces = step('read', gather(doc, r)),
    whole = step('put together', weld(pieces)),
    fewer = step('made lighter', simplify(whole, r)),
    g = step('put in order', order(fewer, pieces.skins)),
    n = g.joint.length;
  step(`${whole.index.length / 3} triangles became ${g.index.length / 3}, with ${n} corners`);
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i++) {
    low[i % 3] = Math.min(low[i % 3], g.pos[i]);
    high[i % 3] = Math.max(high[i % 3], g.pos[i]);
  }
  const middle = r.middle ?? low.map((v, i) => (v + high[i]) / 2),
    wide = Math.max(...low.map((v, i) => Math.max(high[i] - middle[i], middle[i] - v)));
  let radius = 0;
  for (let i = 0; i < n; i++) radius = Math.max(radius, Math.hypot(...[0, 1, 2].map(k => g.pos[i * 3 + k] - middle[k])));
  // A rough shape goes first, so that there is something to see at once.
  const crude = step('made crude', order(simplify(fewer, { triangles: 24e3, error: radius * 0.006, crumb: radius * 0.02, care: [0.03, 0], ...r.first }), pieces.skins)),
    uv = new Int16Array(n * 2),
    files = [],
    parts = [];
  let at = 0;
  const keep = data => {
    files.push(data);
    at += data.length;
    return [at - data.length, data.length];
  };
  const painted = step('painted', await Promise.all(g.parts.map(part => paint(pieces.skins[part.skin], g, part, r))));
  g.parts.forEach((part, i) => {
    const { low, high } = painted[i];
    for (let v = part.base; v < part.base + part.corners; v++)
      for (const j of [0, 1]) uv[v * 2 + j] = painted[i].look.uv ? Math.round(((g.uv[v * 2 + j] - low[j]) / Math.max(high[j] - low[j], 1e-6)) * 65534 - 32767) : 0;
  });
  const [rough, fine] = step('looked at from all sides', [await pack(crude, middle, radius, wide), await pack(g, middle, radius, wide, uv)]),
    shapes = [rough, fine].map(({ n, triangles, data }) => ({ n, triangles, at: keep(data) }));
  // What covers most of the craft gets its pictures first.
  const biggest = g.parts.map((_, i) => i).sort((a, b) => painted[b].area - painted[a].area);
  for (const i of biggest) {
    const { look, pictures } = painted[i],
      rough = crude.parts.find(p => p.skin === g.parts[i].skin),
      p = { ...look, spans: [rough ? [rough.first, rough.count] : [0, 0], [g.parts[i].first, g.parts[i].count]] };
    for (const [kind, data] of Object.entries(pictures)) if (data) p[kind] = keep(data);
    parts.push(p);
  }
  const round = (v, d = 4) => (typeof v === 'number' ? +v.toFixed(d) : Array.isArray(v) ? v.map(x => round(x, d)) : v),
    head = {
      shapes,
      radius: round(radius),
      wide: round(wide, 6),
      low: round(low.map((v, i) => v - middle[i])),
      high: round(high.map((v, i) => v - middle[i])),
      joints: pieces.joints.map(j => ({ name: j.name, on: j.on, at: round(j.at.map((v, i) => v - middle[i])) })),
      parts: parts.map(p => ({ ...p, color: round(p.color), rough: round(p.rough), metal: round(p.metal), before: p.before && round(p.before, 3) })),
    };
  let text = JSON.stringify(head);
  text += ' '.repeat((4 - ((8 + Buffer.byteLength(text)) % 4)) % 4);
  const start = Buffer.alloc(8);
  start.write('AFAR', 0, 'latin1');
  start.writeUInt32LE(Buffer.byteLength(text), 4);
  await mkdir(path.join(out, 'models'), { recursive: true });
  const all = Buffer.concat([start, Buffer.from(text), ...files]);
  await writeFile(path.join(out, fileOf(name)), all);
  console.log(
    `${name}: ${whole.index.length / 3} to ${fine.triangles} triangles (off by ${(fewer.off * 1000).toFixed(1)} mm), ${n} corners, ${parts.length} parts, ` +
      `${(fine.data.length / 1024) | 0} KB of shape and ${((all.length - fine.data.length - rough.data.length) / 1024) | 0} KB of pictures, first ${rough.triangles} triangles in ${(rough.data.length / 1024) | 0} KB, ` +
      `${high.map((v, i) => (v - low[i]).toFixed(2)).join(' x ')} m, middle ${round(middle, 2)}, ${((Date.now() - began) / 1000).toFixed(0)} s`,
  );
  if (process.env.LIST) for (const p of head.parts) console.log(`  ${p.name.padEnd(26)} ${String(p.spans[1][1] / 3).padStart(7)}  ${p.color.map(c => c.toFixed(2)).join(' ')}  rough ${p.rough} metal ${p.metal}  ${['paint', 'bumps', 'gloss'].map(k => (p[k] ? `${k} ${(p[k][1] / 1024) | 0}K` : '')).join(' ')}${p.cut ? ' cut' : ''}`);
}

const [root, ...names] = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(MODELS)) await make(root, name);
