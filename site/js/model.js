// Reads the spacecraft that tools/make-models.mjs packed: what is in the file, its shape, and the pictures painted on it.

/** How many bytes each corner takes on the graphics card. */
export const STRIDE = 16;

/** What is in a file: { head, piece }. `piece` cuts out one of the parts that `head` points at. */
export function openModel(buffer) {
  const start = new DataView(buffer),
    size = start.getUint32(4, true);
  if (start.getUint32(0, true) !== 0x52414641) throw new Error('Not one of our models'); // "AFAR"
  return {
    head: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size))),
    piece: ([at, length]) => new Uint8Array(buffer, 8 + size + at, length),
  };
}

/**
 * The shape of it: { corners, index }. For each corner: three shorts for its place, two bytes for the joint it hangs on and for how much of
 * the sky it sees, two for the way it faces, and two shorts for its spot on the picture.
 */
export async function shapeOf({ head: { n, triangles, mesh }, piece }) {
  const stream = new Blob([piece(mesh)]).stream().pipeThrough(new DecompressionStream('gzip')),
    plain = new Uint8Array(await new Response(stream).arrayBuffer()),
    corners = new ArrayBuffer(n * STRIDE),
    shorts = new Int16Array(corners),
    bytes = new Int8Array(corners);
  let at = 0;
  // Every number is kept as its difference from the one before, small ones first whichever way they go: 0, -1, 1, -2, 2…
  const readShorts = slot => {
      for (let i = 0, last = 0; i < n; i++) {
        const z = plain[at + i] | (plain[at + n + i] << 8);
        last = ((last + ((z >>> 1) ^ -(z & 1))) << 16) >> 16;
        shorts[i * (STRIDE / 2) + slot] = last;
      }
      at += 2 * n;
    },
    readBytes = slot => {
      for (let i = 0, last = 0; i < n; i++) {
        const z = plain[at + i];
        last = ((last + ((z >>> 1) ^ -(z & 1))) << 24) >> 24;
        bytes[i * STRIDE + slot] = last;
      }
      at += n;
    };
  [0, 1, 2].forEach(readShorts);
  [8, 9, 7, 6].forEach(readBytes);
  [6, 7].forEach(readShorts);
  // Corners of triangles are counted back from the newest one so far.
  const index = new Uint32Array(triangles * 3);
  for (let i = 0, next = 0; i < index.length; i++) {
    let byte = plain[at++],
      back = byte & 127;
    for (let shift = 7; byte > 127; shift += 7) {
      byte = plain[at++];
      back |= (byte & 127) << shift;
    }
    index[i] = next - back;
    if (!back) next++;
  }
  return { corners, index };
}
