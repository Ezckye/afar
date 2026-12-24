// How shapes are packed into site/models/*.bin, for make-models.mjs and make-small.mjs. site/js/model.js reads them.
import { gzipSync } from 'node:zlib';
import { openness } from './openness.mjs';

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

/**
 * A shape in the units of the file, packed: { n, triangles, data }. `uv` holds two shorts for each corner, or nothing. `seen` is how much of
 * the sky each corner sees, if that is known already.
 */
export async function pack(g, middle, radius, wide, uv, seen) {
  seen ??= await openness(g, middle, radius);
  const n = g.joint.length,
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

/**
 * A file: `head` says what is in it, and `pieces` are the parts it points at, one after another. Its numbers are kept short, so they
 * have to be rounded before.
 */
export function bundle(head, pieces) {
  let text = JSON.stringify(head);
  text += ' '.repeat((4 - ((8 + Buffer.byteLength(text)) % 4)) % 4);
  const start = Buffer.alloc(8);
  start.write('AFAR', 0, 'latin1');
  start.writeUInt32LE(Buffer.byteLength(text), 4);
  return Buffer.concat([start, Buffer.from(text), ...pieces]);
}
/** Collects those pieces. Each gets its place in the file: where it starts, and how long it is. */
export function keeper() {
  const pieces = [];
  let at = 0;
  return {
    pieces,
    keep(data) {
      pieces.push(data);
      at += data.length;
      return [at - data.length, data.length];
    },
  };
}
/** Shorter numbers, also in lists of lists. */
export const round = (v, d = 4) => (typeof v === 'number' ? +v.toFixed(d) : Array.isArray(v) ? v.map(x => round(x, d)) : v);
