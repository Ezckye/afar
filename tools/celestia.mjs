// Reads two kinds of files of Celestia (https://github.com/CelestiaProject/CelestiaContent): shapes (.cmod) and catalogs (.ssc).
import { readFileSync } from 'node:fs';

/** A shape: { at, spot, index }, all pieces in one. `at` holds three numbers for each corner, and `spot` its place on the map, two of them. */
export function readShape(file) {
  const b = readFileSync(file);
  if (b.toString('latin1', 0, 16) !== '#celmodel_binary') throw new Error(`${file} is not a binary shape`);
  let p = 16;
  const short = () => (p += 2) && b.readInt16LE(p - 2),
    long = () => (p += 4) && b.readUInt32LE(p - 4),
    /** Something of a material. We only have to get past it. */
    value = () => {
      const kind = short();
      if (kind >= 1 && kind <= 4) p += 4 * kind;
      else if (kind === 5) p += short();
      else if (kind === 6) p += 4;
      else if (kind === 7) p += 12;
      else throw new Error(`${file}: a value of kind ${kind} at ${p}`);
    },
    SIZES = [4, 8, 12, 16, 4],
    at = [],
    spot = [],
    index = [];
  while (p < b.length) {
    const what = short();
    if (what === 1001) {
      for (let k; (k = short()) !== 1002; ) {
        if (k === 1015) short(); // how it mixes with what is behind it
        else {
          if (k === 1007) short(); // which kind of picture
          value();
        }
      }
    } else if (what === 1009) {
      short();
      const has = {};
      let wide = 0;
      for (let k; (k = short()) !== 1012; ) {
        const kind = short();
        has[k] = wide;
        wide += SIZES[kind];
      }
      short();
      const n = long(),
        base = at.length / 3;
      for (let i = 0; i < n; i++, p += wide) {
        for (let k = 0; k < 3; k++) at.push(b.readFloatLE(p + has[0] + 4 * k));
        for (let k = 0; k < 2; k++) spot.push(5 in has ? b.readFloatLE(p + has[5] + 4 * k) : 0);
      }
      for (let kind; (kind = short()) !== 1010; ) {
        long(); // the material
        const list = Array.from({ length: long() }, long);
        for (let i = 0; i + 2 < list.length; i += kind ? 1 : 3) {
          const [a, c, d] = kind === 2 ? [0, i + 1, i + 2] : kind === 1 && i % 2 ? [i + 1, i, i + 2] : [i, i + 1, i + 2];
          if (kind < 3) index.push(base + list[a], base + list[c], base + list[d]);
        }
      }
    } else throw new Error(`${file}: ${what} at ${p}`);
  }
  return { at: Float64Array.from(at), spot: Float64Array.from(spot), index: Uint32Array.from(index) };
}

const WORD = /\s+|#[^\n]*|"([^"]*)"|([{}[\]])|([-+]?[\d.]+(?:[eE][-+]?\d+)?)|<([^>]+)>|([A-Za-z_]\w*)/y;
/** A catalog: what it says about each body, by its parent and its first name: "Sol/433 Eros". */
export function readCatalog(file) {
  const text = readFileSync(file, 'utf8'),
    words = [];
  for (WORD.lastIndex = 0; WORD.lastIndex < text.length; ) {
    const from = WORD.lastIndex,
      m = WORD.exec(text);
    if (!m) throw new Error(`${file}: ${text.slice(from, from + 60)}`);
    if (m[1] !== undefined) words.push(['text', m[1]]);
    else if (m[2]) words.push([m[2]]);
    else if (m[3]) words.push(['number', +m[3]]);
    else if (m[4]) words.push(['unit', m[4]]);
    else if (m[5]) words.push(['word', m[5]]);
  }
  let i = 0;
  const value = () => {
      const [kind, x] = words[i++];
      if (kind === '{') return block();
      if (kind === '[') {
        const list = [];
        while (words[i][0] !== ']') list.push(value());
        i++;
        return list;
      }
      return kind === 'word' ? x === 'true' : x;
    },
    /** A unit goes with the name in front of it, as in "Period<d>". */
    block = () => {
      const all = {};
      while (words[i][0] !== '}') {
        const [, name] = words[i++];
        if (words[i][0] === 'unit') all[`${name}<>`] = words[i++][1];
        all[name] = value();
      }
      i++;
      return all;
    },
    bodies = new Map();
  while (i < words.length) {
    while (words[i][0] === 'word') i++; // Modify, Location and so on
    const names = words[i++][1],
      of = words[i++][1],
      [first] = names.split(':');
    bodies.set(`${of}/${first}`, { names: names.split(':'), of, ...value() });
  }
  return bodies;
}
