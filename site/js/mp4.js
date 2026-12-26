// Puts the pictures of a clip into a file that every phone and every site can play. The browser has squeezed them already, each into a
// chunk of bytes. An MP4 is those chunks, one after the other, and in front of them a table that says where each one is and when it is shown.
//
// A file is made of boxes: how long it is, four letters that say what it is, and what is in it, often more boxes. ISO/IEC 14496-12 has the boxes,
// 14496-15 what H.264 puts there, and https://www.webmproject.org/vp9/mp4/ what VP9 does. Knows nothing about the page, so that it can be tested.

const text = s => Uint8Array.from(s, c => c.charCodeAt(0)),
  bytes = (n, size) => Uint8Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** (size - 1 - i)) % 256),
  u8 = n => bytes(n, 1),
  u16 = n => bytes(n, 2),
  u32 = n => bytes(n, 4),
  none = n => new Uint8Array(n);
/** Several pieces in one. */
function join(...parts) {
  const all = parts.flat(3),
    out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
/** The same bytes as a list of numbers, whatever the browser has put them in. */
export const listOf = data => (ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data));
const box = (name, ...parts) => {
  const inside = join(...parts);
  return join(u32(inside.length + 8), text(name), inside);
};
/** One that says which version of it this is, and has switches. */
const full = (name, version, flags, ...parts) => box(name, u8(version), bytes(flags, 3), ...parts);

/** No turning, no stretching. */
const AS_IT_IS = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32);
/** How colors were turned into numbers, in the numbers of ITU-T H.273. Without this, some players show them a little too dark or too green. */
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 },
  TRANSFER = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 },
  MATRIX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
const colorsOf = c => [PRIMARIES[c?.primaries] ?? 1, TRANSFER[c?.transfer] ?? 1, MATRIX[c?.matrix] ?? 1, c?.fullRange ? 1 : 0];

/** What a player has to know before the first picture. */
function howToRead(codec, description, color) {
  if (codec.startsWith('avc1')) {
    if (!description?.byteLength) throw new Error('the browser hasn’t said how its pictures are to be read');
    return ['avc1', box('avcC', listOf(description))];
  }
  // "vp09.00.40.08": which profile, how demanding it is, and how many bits a color has.
  const [, profile, level, depth] = codec.split('.').map(Number),
    [primaries, transfer, matrix, whole] = colorsOf(color);
  return ['vp09', full('vpcC', 1, 0, [profile, level, (depth << 4) | (1 << 1) | whole, primaries, transfer, matrix].map(u8), u16(0))];
}

/** How many of the same come after each other: [[how many, what], …]. */
function runs(list) {
  const out = [];
  for (const v of list) out.at(-1)?.[1] === v ? out.at(-1)[0]++ : out.push([1, v]);
  return out;
}

const TICKS = 1000; // to a picture

/**
 * The whole file, as pieces for a Blob. `pictures` are { data: Uint8Array, key: whether it can be read without those before it, n: the how manieth picture
 * of the clip it is }, in the order in which they have to be read. Some browsers put a later picture first, because the ones between are easier to
 * describe from both sides. `description` and `color` are what the browser's encoder says about them.
 */
export function mp4({ codec, description, color, wide, high, fps, pictures }) {
  const count = pictures.length,
    scale = fps * TICKS, // ticks a second
    long = count * TICKS,
    // Pictures are read at an even pace. One that is shown later than it is read says by how much, and then everything has to wait until no other is shown too early.
    late = pictures.map((p, i) => p.n - i),
    wait = -Math.min(0, ...late.slice(0, 64)),
    [name, reading] = howToRead(codec, description, color),
    keys = pictures.flatMap((p, i) => (p.key ? [i + 1] : [])),
    each = fps, // pictures in a group, which is a second of them
    groups = Math.ceil(count / each),
    sizes = pictures.map(p => p.data.length);
  /** Everything but the pictures. `start` is where the first of them stands in the file. */
  const head = start => {
    const places = [];
    for (let at = start, i = 0; i < count; at += sizes[i++]) if (i % each === 0) places.push(at);
    const rest = count - (groups - 1) * each,
      table = box(
        'stbl',
        full(
          'stsd',
          0,
          0,
          u32(1),
          box(
            name,
            none(6),
            u16(1),
            none(16),
            u16(wide),
            u16(high),
            u32(0x480000), // 72 dots an inch, as everybody writes
            u32(0x480000),
            none(4),
            u16(1),
            none(32),
            u16(24),
            u16(0xffff),
            reading,
            box('colr', text('nclx'), colorsOf(color).slice(0, 3).map(u16), u8(colorsOf(color)[3] << 7)),
          ),
        ),
        full('stts', 0, 0, u32(1), u32(count), u32(TICKS)),
        late.some(Boolean) ? full('ctts', 0, 0, u32(runs(late).length), runs(late).map(([n, l]) => [u32(n), u32((l + wait) * TICKS)])) : [],
        keys.length < count ? full('stss', 0, 0, u32(keys.length), keys.map(u32)) : [],
        full('stsc', 0, 0, groups > 1 && rest !== each ? [u32(2), [1, each, 1].map(u32), [groups, rest, 1].map(u32)] : [u32(1), [1, Math.min(each, count), 1].map(u32)]),
        full('stsz', 0, 0, u32(0), u32(count), sizes.map(u32)),
        full('stco', 0, 0, u32(groups), places.map(u32)),
      );
    return join(
      box('ftyp', text('isom'), u32(512), text('isom'), text('iso2'), name === 'avc1' ? text('avc1') : [], text('mp41')),
      box(
        'moov',
        full('mvhd', 0, 0, none(8), u32(scale), u32(long), u32(0x10000), u16(0x100), none(10), AS_IT_IS, none(24), u32(2)),
        box(
          'trak',
          full('tkhd', 0, 3, none(8), u32(1), none(4), u32(long), none(8), none(8), AS_IT_IS, u32(wide * 65536), u32(high * 65536)),
          wait ? box('edts', full('elst', 0, 0, u32(1), u32(long), u32(wait * TICKS), u32(0x10000))) : [],
          box(
            'mdia',
            full('mdhd', 0, 0, none(8), u32(scale), u32(long), u16(0x55c4), none(2)), // in no language
            full('hdlr', 0, 0, none(4), text('vide'), none(12), text('Afar\0')),
            box('minf', full('vmhd', 0, 1, none(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), table),
          ),
        ),
      ),
    );
  };
  // The table is as long as it is, wherever the pictures begin. So make it once to see how long, and once more with their real places.
  const start = head(0).length + 8;
  return [head(start), u32(sizes.reduce((a, b) => a + b, 8)), text('mdat'), ...pictures.map(p => p.data)];
}
