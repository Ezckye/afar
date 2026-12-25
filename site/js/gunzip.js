// Files packed with gzip, unpacked. Browsers do that by themselves, but iPhones only since iOS 16.4: the ones before get the long way round,
// after RFC 1951 and RFC 1952.

/** Unpack a file, given as a Blob or as bytes. Gives bytes. */
export async function gunzip(packed) {
  const file = new Blob([packed]);
  if (!globalThis.DecompressionStream) return inflate(new Uint8Array(await file.arrayBuffer()));
  return new Uint8Array(await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** How many codes there are of each length, and what they stand for, the short ones first. */
function codesOf(lengths) {
  const counts = new Uint16Array(16),
    starts = new Uint16Array(17),
    order = new Uint16Array(lengths.length);
  for (const n of lengths) counts[n]++;
  counts[0] = 0;
  for (let n = 0; n < 16; n++) starts[n + 1] = starts[n] + counts[n];
  lengths.forEach((n, i) => n && (order[starts[n]++] = i));
  return { counts, order };
}
// A copy of something that came before: how long it is, and how far back it begins. Each code adds this many bits of its own.
const LONG = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258],
  LONG_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0],
  BACK_BITS = Array.from({ length: 30 }, (_, i) => Math.max(0, (i >> 1) - 1)),
  BACK = BACK_BITS.reduce((all, bits, i) => [...all, all[i] + 2 ** bits], [1]),
  // The order in which a block tells the lengths of the codes that its codes are written in.
  FIRST = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15],
  FIXED = [codesOf(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), codesOf(Array(30).fill(5))];

/** The same without the browser's help. */
export function inflate(bytes) {
  if (bytes[0] !== 31 || bytes[1] !== 139 || bytes[2] !== 8) throw new Error('Not packed with gzip');
  const end = bytes.length,
    plain = new Uint8Array(new DataView(bytes.buffer, bytes.byteOffset + end - 4, 4).getUint32(0, true)),
    flags = bytes[3];
  let at = 10,
    bit = 0,
    out = 0;
  if (flags & 4) at += 2 + bytes[at] + 256 * bytes[at + 1];
  for (const name of [8, 16]) if (flags & name) while (bytes[at++]);
  if (flags & 2) at += 2;

  const read = n => {
      let value = 0;
      for (let i = 0; i < n; i++) {
        if (at >= end) throw new Error('The file ends too early');
        value |= ((bytes[at] >> bit) & 1) << i;
        if (++bit > 7) [bit, at] = [0, at + 1];
      }
      return value;
    },
    next = ({ counts, order }) => {
      for (let n = 1, code = 0, first = 0, before = 0; n < 16; n++) {
        code |= read(1);
        if (code < first + counts[n]) return order[before + code - first];
        before += counts[n];
        first = (first + counts[n]) << 1;
        code <<= 1;
      }
      throw new Error('A broken file');
    },
    told = () => {
      const [n, m, k] = [read(5) + 257, read(5) + 1, read(4) + 4],
        short = Array(19).fill(0),
        lengths = [];
      for (let i = 0; i < k; i++) short[FIRST[i]] = read(3);
      const codes = codesOf(short);
      while (lengths.length < n + m) {
        const s = next(codes);
        if (s < 16) lengths.push(s);
        else for (let i = s === 16 ? 3 + read(2) : s === 17 ? 3 + read(3) : 11 + read(7), same = s === 16 ? lengths.at(-1) : 0; i > 0; i--) lengths.push(same);
      }
      return [codesOf(lengths.slice(0, n)), codesOf(lengths.slice(n))];
    };
  for (let last = 0; !last; ) {
    last = read(1);
    const kind = read(2);
    if (kind === 3) throw new Error('A broken file');
    if (kind === 0) {
      if (bit) [bit, at] = [0, at + 1];
      const n = bytes[at] + 256 * bytes[at + 1];
      plain.set(bytes.subarray(at + 4, at + 4 + n), out);
      [at, out] = [at + 4 + n, out + n];
      continue;
    }
    const [words, ways] = kind === 1 ? FIXED : told();
    for (let s; (s = next(words)) !== 256; ) {
      if (s < 256) {
        plain[out++] = s;
        continue;
      }
      const n = LONG[s - 257] + read(LONG_BITS[s - 257]),
        way = next(ways),
        from = out - BACK[way] - read(BACK_BITS[way]);
      if (from < 0) throw new Error('A broken file');
      for (let i = 0; i < n; i++) plain[out++] = plain[from + i];
    }
  }
  if (out !== plain.length) throw new Error('The file ends too early');
  return plain;
}
