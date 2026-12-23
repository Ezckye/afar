// Reads the spacecraft that tools/make-models.mjs packed: what is in the file, its shape, and the pictures painted on it. All of it can be
// used while the rest is still on its way.

/** How many bytes each corner takes on the graphics card. */
export const STRIDE = 16;
/** Where the page finds a model. The number changes with the way they are packed, so that nobody opens an old file with new code. */
export const fileOf = name => `models/${name}-2.bin`;

const pause = ms => new Promise(done => setTimeout(done, ms));
/**
 * Download a large file. `part(from, to)` gives those bytes as soon as they are here. If the connection breaks, or nothing comes for a
 * while, it goes on from where it stopped, `patience` milliseconds later. `tell` hears how much is here, from 0 to 1.
 */
export function download(url, { tell = () => {}, patience = 1000, still = 15e3 } = {}) {
  let bytes = new Uint8Array(0),
    here = 0,
    size = 0,
    trouble = null,
    waiting = [];
  /** Tell those who wait for something that is here now, or that will never be. */
  const look = () => {
    const now = waiting;
    waiting = [];
    for (const w of now) {
      if (here >= w.to) w.done(bytes.subarray(w.from, w.to));
      else if (trouble) w.failed(trouble);
      else waiting.push(w);
    }
  };
  /** One go at it. Returns once everything is here. */
  async function go() {
    const quit = new AbortController();
    let timer;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => quit.abort(new Error('The connection went quiet')), still);
    };
    try {
      alive();
      const r = await fetch(url, { signal: quit.signal, headers: here ? { range: `bytes=${here}-` } : {} });
      if (!r.ok) throw Object.assign(new Error(`${r.status} for ${url}`), { final: r.status === 404 });
      let at = r.status === 206 ? here : 0; // or all of it again, from a server that cannot start in the middle
      if (!size && !r.headers.get('content-encoding')) size = +r.headers.get('content-length') || 0;
      for (const reader = r.body.getReader(); ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        alive();
        if (at + value.length > bytes.length) {
          const more = new Uint8Array(Math.max(size, at + value.length, bytes.length * 1.5));
          more.set(bytes);
          bytes = more;
        }
        bytes.set(value, at);
        at += value.length;
        if (at <= here) continue;
        here = at;
        tell(Math.min(1, here / (size || 6e6)));
        look();
      }
      if (size && here < size) throw new Error('The connection closed early');
      size = here;
    } finally {
      clearTimeout(timer);
    }
  }
  (async () => {
    for (let tries = 0, last = 0; ; tries++) {
      try {
        await go();
        trouble = new Error(`${url} ends too soon`); // for whoever asks for more than there is
        return look();
      } catch (e) {
        if (here > last) tries = 0; // it moved, so it is worth going on
        last = here;
        if (e.final || tries >= 4) {
          trouble = e;
          return look();
        }
        await pause(patience * 2 ** tries);
      }
    }
  })();
  return {
    part: (from, to) =>
      new Promise((done, failed) => {
        waiting.push({ from, to, done, failed });
        look();
      }),
  };
}

/** What is in a file: { head, piece }. `piece` waits for one of the parts that `head` points at, and gives its bytes. */
export async function openModel(file) {
  const start = await file.part(0, 8),
    [name, size] = [String.fromCharCode(...start.subarray(0, 4)), new DataView(start.buffer, start.byteOffset, 8).getUint32(4, true)];
  if (name !== 'AFAR') throw new Error('Not one of our models');
  return {
    head: JSON.parse(new TextDecoder().decode(await file.part(8, 8 + size))),
    piece: ([at, length]) => file.part(8 + size + at, 8 + size + at + length),
  };
}

/**
 * One of its shapes: { corners, index }. For each corner: three shorts for its place, two bytes for the joint it hangs on and for how much
 * of the sky it sees, two for the way it faces, and two shorts for its spot on the picture.
 */
export async function shapeOf({ n, triangles }, packed) {
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')),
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
