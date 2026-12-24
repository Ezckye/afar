// Building rockets out of simple forms: tubes and cones from a lathe, slabs, struts. A rocket comes apart on its way up, so it is made in pieces,
// each with a shape of its own. Everything is in meters, along the axis of the rocket (z), with 0 where it stands on the ground.
import { RAD, TAU, add, cross, len, lerp, mul, sub, unit } from './math.js';

/** What a surface is like. The last number of every color, see gl/rocket.js. */
export const PAINT = 0,
  CARBON = 1,
  STEEL = 2,
  FOAM = 3,
  TILES = 4,
  BELL = 5,
  FOIL = 6,
  GLASS = 7;
const COLORS = {
  white: [236, 236, 232, PAINT],
  gray: [158, 160, 162, PAINT],
  dark: [58, 60, 64, PAINT],
  black: [30, 31, 34, CARBON],
  carbon: [27, 28, 31, CARBON],
  steel: [196, 198, 201, STEEL],
  copper: [172, 104, 62, PAINT],
  foam: [205, 116, 52, FOAM],
  moss: [126, 132, 124, PAINT],
  orange: [196, 98, 42, PAINT],
  red: [176, 38, 30, PAINT],
  tiles: [27, 28, 31, TILES],
  bell: [104, 98, 94, BELL],
  foil: [214, 160, 74, FOIL],
  silver: [205, 208, 212, FOIL],
  panel: [24, 32, 74, GLASS],
  concrete: [150, 148, 143, PAINT],
  girder: [122, 126, 130, PAINT],
};
export const colorOf = name => COLORS[name] ?? COLORS.white;

/** Corners are 20 bytes each: where they are (three floats), which way they face (three small numbers, and one to spare), and their color. */
export const STRIDE = 20;

export function clay() {
  const at = [],
    faces = [],
    colors = [],
    index = [];
  let place = p => p, // where the next form goes, and which way it faces there
    aim = n => n;
  const corner = (p, n, c) => {
      const q = place(p),
        m = aim(n);
      at.push(q[0], q[1], q[2]);
      faces.push(m[0], m[1], m[2]);
      colors.push(c);
      return at.length / 3 - 1;
    },
    four = (a, b, c, d) => index.push(a, b, c, a, c, d);

  const tool = {
    /** Do something `turn` degrees around the axis, moved out there by `x` and up by `z`. */
    around(turn, x, z, work) {
      const c = Math.cos(turn * RAD),
        s = Math.sin(turn * RAD),
        [p0, a0] = [place, aim],
        spun = ([u, v, w]) => [u * c - v * s, u * s + v * c, w];
      place = ([u, v, w]) => p0(spun([u + x, v, w + z]));
      aim = n => a0(spun(n));
      work();
      place = p0;
      aim = a0;
    },
    /**
     * Turned on a lathe: `line` has [height, radius] from the bottom up. `paint` is the name of a color, or tells it by the angle and the height.
     * `soft` rounds the edges between them off. `part` is how much of the way around it goes, as two angles, and `shift` moves each height to a side.
     */
    lathe(line, paint, { sides = 56, soft = false, part = [0, TAU], shift = null } = {}) {
      const slopes = line.slice(1).map(([z, r], i) => unit([z - line[i][0], 0, line[i][1] - r])), // facing out, in the plane of the line
        facing = (i, seg) => {
          if (!soft) return slopes[seg];
          const a = slopes[Math.max(0, i - 1)],
            b = slopes[Math.min(slopes.length - 1, i)];
          return unit(add(a, b));
        },
        n = Math.max(3, Math.round((sides * (part[1] - part[0])) / TAU));
      for (let seg = 0; seg < line.length - 1; seg++) {
        const rings = [seg, seg + 1].map(i => {
          const [z, r] = line[i],
            [out, , up] = facing(i, seg),
            off = shift ? shift(z) : 0;
          return Array.from({ length: n + 1 }, (_, k) => {
            const angle = lerp(part[0], part[1], k / n),
              [c, s] = [Math.cos(angle), Math.sin(angle)],
              mid = (line[seg][0] + line[seg + 1][0]) / 2;
            return corner([c * r + off, s * r, z], [c * out, s * out, up], colorOf(typeof paint === 'function' ? paint(angle, mid) : paint));
          });
        });
        for (let k = 0; k < n; k++) four(rings[0][k], rings[0][k + 1], rings[1][k + 1], rings[1][k]);
      }
    },
    /** A flat round plate that closes a tube. */
    lid(z, r, up, paint, sides = 40) {
      const c = colorOf(paint),
        middle = corner([0, 0, z], [0, 0, up], c),
        rim = Array.from({ length: sides + 1 }, (_, k) => corner([Math.cos((k / sides) * TAU) * r, Math.sin((k / sides) * TAU) * r, z], [0, 0, up], c));
      for (let k = 0; k < sides; k++) index.push(middle, rim[k], rim[k + 1]);
    },
    /** A slab around `mid`, with half its size along each axis. Its upper end can be another size: `top` says how much of the lower one, along x and y, and how far it is moved. */
    slab(mid, [hx, hy, hz], paint, { top = [1, 1], lean = [0, 0] } = {}) {
      const c = colorOf(paint),
        spots = [-1, 1].map(z => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => add(mid, [x * hx * (z > 0 ? top[0] : 1) + (z > 0 ? lean[0] : 0), y * hy * (z > 0 ? top[1] : 1) + (z > 0 ? lean[1] : 0), z * hz]))),
        side = (a, b, d, e) => {
          const n = unit(cross(sub(b, a), sub(e, a)));
          if (!len(n)) return;
          four(...[a, b, d, e].map(p => corner(p, n, c)));
        };
      side(spots[0][3], spots[0][2], spots[0][1], spots[0][0]);
      side(...spots[1]);
      for (let i = 0; i < 4; i++) side(spots[0][i], spots[0][(i + 1) % 4], spots[1][(i + 1) % 4], spots[1][i]);
    },
    /** A flat plate with the outline that `points` give, so thick along y. For fins and wings. */
    plate(points, thick, paint) {
      const c = colorOf(paint);
      for (const y of [-1, 1]) {
        const ring = points.map(([x, z]) => corner([x, (y * thick) / 2, z], [0, y, 0], c));
        for (let i = 1; i < ring.length - 1; i++) index.push(ring[0], ring[i], ring[i + 1]);
      }
      points.forEach(([x, z], i) => {
        const [x2, z2] = points[(i + 1) % points.length],
          n = unit([z2 - z, 0, x - x2]);
        four(corner([x, -thick / 2, z], n, c), corner([x2, -thick / 2, z2], n, c), corner([x2, thick / 2, z2], n, c), corner([x, thick / 2, z], n, c));
      });
    },
    /** A strut from one point to another. */
    strut(a, b, r, paint, sides = 5) {
      const way = unit(sub(b, a)),
        x = unit(cross(way, Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
        y = cross(way, x),
        c = colorOf(paint),
        rings = [a, b].map(p =>
          Array.from({ length: sides + 1 }, (_, k) => {
            const out = add(mul(x, Math.cos((k / sides) * TAU)), mul(y, Math.sin((k / sides) * TAU)));
            return corner(add(p, mul(out, r)), out, c);
          }),
        );
      for (let k = 0; k < sides; k++) four(rings[0][k], rings[0][k + 1], rings[1][k + 1], rings[1][k]);
    },
    /** The mouth of an engine: it hangs down from `z`, is so `long`, and `r` wide at its lower end. */
    bell(z, long, r, paint = 'bell') {
      const line = Array.from({ length: 9 }, (_, i) => {
        const u = i / 8;
        return [z - long * (1 - u), r * lerp(1, 0.3, u ** 1.7)];
      });
      tool.lathe(line, paint, { sides: 28, soft: true });
      tool.lid(z - long * 0.35, r * 0.62, -1, 'dark', 20); // so that nobody looks right through it
    },
    /** All of it, ready for the graphics card. */
    done() {
      const n = at.length / 3,
        bytes = new ArrayBuffer(n * STRIDE),
        f = new Float32Array(bytes),
        b = new Int8Array(bytes),
        u = new Uint8Array(bytes);
      for (let i = 0; i < n; i++) {
        f.set(at.slice(i * 3, i * 3 + 3), i * 5);
        for (let k = 0; k < 3; k++) b[i * STRIDE + 12 + k] = Math.round(faces[i * 3 + k] * 127);
        u.set(colors[i], i * STRIDE + 16);
      }
      return { corners: bytes, index: new Uint32Array(index), count: n };
    },
  };
  return tool;
}

/* ---------- The parts of a rocket ---------- */

/** Where engines sit, as shares of how wide the stage is: for so many of them. The second number is how wide each may be. */
const ring = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU + turn) * r, Math.sin((i / n) * TAU + turn) * r]);
const NESTS = {
  1: [[[0, 0]], 0.52],
  2: [ring(2, 0.25), 0.4],
  3: [ring(3, 0.27, Math.PI / 2), 0.36],
  4: [ring(4, 0.29, Math.PI / 4), 0.34],
  5: [[[0, 0], ...ring(4, 0.33, Math.PI / 4)], 0.28],
  6: [[...ring(3, 0.15), ...ring(3, 0.36, Math.PI / 3)], 0.22],
  7: [[[0, 0], ...ring(6, 0.33)], 0.27],
  9: [[[0, 0], ...ring(8, 0.36)], 0.235],
  33: [[...ring(3, 0.085), ...ring(10, 0.245), ...ring(20, 0.425)], 0.125],
};
export function nestOf(n) {
  if (NESTS[n]) return NESTS[n];
  return [ring(n, 0.36), Math.min(0.34, 2.1 / n)];
}
/** The engines of a stage: where the mouth of each is, and how wide, in meters. */
export function enginesIn({ engines, wide, bell, tanks }) {
  if (!engines) return [];
  if (tanks) return ring(engines, wide * 0.71).map(([x, y]) => ({ x, y, r: bell / 2 }));
  const [spots, share] = nestOf(engines),
    r = Math.min(bell ?? share * wide * 0.92, engines === 1 ? wide * 0.96 : share * wide * 1.35) / 2;
  return spots.map(([x, y]) => ({ x: x * wide, y: y * wide, r }));
}
/** How far they stick out below. */
export const bellLong = list => (list.length ? Math.min(3.4, Math.max(0.3, list[0].r * 1.9)) : 0);

/** How wide a stage is at a height above its lower end. */
export function radiusAt({ long, wide, to = wide, taper = long, waist, truss = 0 }, z) {
  const top = long - truss;
  if (waist) return (z < waist[0] ? lerp(wide, waist[1], z / waist[0]) : lerp(waist[1], to, Math.min(1, (z - waist[0]) / (top - waist[0])))) / 2;
  const from = top - Math.min(taper, top);
  return (z <= from ? wide : lerp(wide, to, Math.min(1, (z - from) / (top - from)))) / 2;
}

/** The tube of a stage, with all its bands of color, from `low` up. */
function tube(tool, s, low, paint = s.paint) {
  const top = s.long - (s.truss ?? 0),
    { bands = [], waist, to, taper = s.long } = s,
    cuts = [low, top, ...bands.flatMap(b => b.slice(0, 2)), ...(waist ? [waist[0]] : []), ...(to ? [Math.max(low, top - taper)] : [])].filter(z => z >= low && z <= top),
    line = [...new Set(cuts)].sort((a, b) => a - b),
    own = s.tiles ? angle => (Math.cos(angle) > 0.06 ? 'tiles' : paint) : null;
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]],
      band = bands.findLast(([from, till]) => a >= from - 1e-6 && b <= till + 1e-6);
    tool.lathe([[a, radiusAt(s, a)], [b, radiusAt(s, b)]], own ?? band?.[2] ?? paint);
  }
}
/** Open struts between two stages: engines start up there while the stages still hold on to each other, and their fire has to go somewhere. */
function lattice(tool, z0, z1, r) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const at = (k, z) => [Math.cos((k / n) * TAU) * r * 0.97, Math.sin((k / n) * TAU) * r * 0.97, z];
    tool.strut(at(i, z0), at(i + 0.5, z1), 0.05, 'gray', 4);
    tool.strut(at(i + 1, z0), at(i + 0.5, z1), 0.05, 'gray', 4);
  }
}
/** A fin like a waffle, folded against the wall, or held out flat. */
function waffle(tool, r, z, [wide, long], out) {
  const bars = 5;
  for (let i = 0; i <= bars; i++) {
    const u = (i / bars - 0.5) * 2;
    if (out) {
      tool.slab([r + long / 2, (u * wide) / 2, z], [long / 2, 0.07, 0.42], 'girder');
      tool.slab([r + (i / bars) * long, 0, z], [0.07, wide / 2, 0.42], 'girder');
    } else {
      tool.slab([r + 0.12, (u * wide) / 2, z], [0.1, 0.025, long / 2], 'girder');
      tool.slab([r + 0.12, 0, z + (u * long) / 2], [0.1, wide / 2, 0.025], 'girder');
    }
  }
  if (out) tool.slab([r - 0.2, 0, z], [0.6, 0.5, 0.35], 'dark');
}
/** What sticks out of a stage. */
function extras(tool, s, low) {
  const r = s.wide / 2,
    each = (n, turn, work) => {
      for (let i = 0; i < n; i++) tool.around(turn + (i * 360) / n, 0, 0, () => work(i));
    };
  if (s.legs) {
    // Folded up along the wall, until it is time to stand on them.
    const long = s.legs > 4 ? s.wide * 1.25 : s.wide * 2.75,
      half = s.legs > 4 ? s.wide * 0.2 : s.wide * 0.27;
    each(s.legs, 45, () => {
      tool.slab([r + 0.16, 0, low + 0.3 + long * 0.13], [0.24, half, long * 0.13], 'dark', { top: [1, 0.86] });
      tool.slab([r + 0.16, 0, low + 0.3 + long * 0.63], [0.24, half * 0.86, long * 0.37], s.paint === 'steel' ? 'gray' : 'white', { top: [0.5, 0.34], lean: [-0.1, 0] });
    });
  }
  if (s.fixed) each(s.fixed, 45, () => tool.slab([r + 0.35, 0, low + 2.2], [0.8, 0.45, 2.4], 'carbon', { top: [0.15, 0.6], lean: [-0.75, 0] }));
  if (s.grids) {
    const black = s.bands?.find(b => b[2] === 'black'),
      z = black ? black[0] + 1.5 : s.long - 2.4;
    if (s.grids === 3) for (const turn of [90, 180, 270]) tool.around(turn, 0, 0, () => waffle(tool, r, s.long - 6.5, [4.6, 3.6], true));
    else each(s.grids, 45, () => waffle(tool, r, z, [Math.min(1.5, s.wide * 0.36), Math.min(2, s.wide * 0.5)], false));
  }
  if (s.vents) for (let i = 0; i < 22; i++) tool.around((i * 360) / 22, 0, 0, () => tool.slab([r + 0.01, 0, s.long - s.vents / 2 - 0.1], [0.05, 0.4, s.vents * 0.36], 'dark'));
  if (s.fins) {
    const [n, high, out] = s.fins;
    each(n, 0, () => tool.plate([[r - 0.05, low], [r + out, low - 0.1], [r + out, low + high * 0.4], [r - 0.05, low + high]], 0.12, s.paint));
  }
  if (s.strakes) each(s.strakes, 90, () => tool.plate([[r - 0.05, low], [r + 2.4, low], [r + 1.7, low + 5], [r - 0.05, low + 13]], 0.35, s.paint));
  if (s.vanes) each(s.vanes, 45, () => tool.plate([[r - 0.05, s.long - 6.6], [r + 2.1, s.long - 6.6], [r + 2.1, s.long - 5.4], [r - 0.05, s.long - 4]], 0.3, s.paint));
  if (s.wings) {
    tool.around(0, 0, 0, () => tool.plate([[r * 0.2, 3.4], [s.wings / 2, 3.4], [s.wings / 2, 4.3], [r * 0.2, 7.6]], 0.16, s.paint));
    tool.around(180, 0, 0, () => tool.plate([[r * 0.2, 3.4], [s.wings / 2, 3.4], [s.wings / 2, 4.3], [r * 0.2, 7.6]], 0.16, s.paint));
    for (const turn of [0, 90, 180]) tool.around(turn, 0, 0, () => tool.plate([[r - 0.05, low], [r + 1.1, low], [r + 1.1, low + 0.5], [r - 0.05, low + 1.5]], 0.12, s.paint));
  }
  if (s.ring) {
    tool.lathe([[s.long - 1.7, r + 0.45], [s.long - 0.2, r + 0.45]], s.paint);
    each(8, 0, () => tool.slab([r + 0.22, 0, s.long - 0.95], [0.24, 0.06, 0.7], s.paint));
  }
  if (s.flaps === 'rear') for (const turn of [90, 270]) tool.around(turn, 0, 0, () => tool.slab([r + 1.5, 0, low + 5.4], [1.8, 0.42, 4.6], 'tiles', { top: [0.72, 0.9], lean: [-0.5, 0] }));
  if (s.tanks)
    each(s.tanks, 0, () => {
      const x = s.wide * 0.71,
        w = 0.8;
      tool.around(0, x, 0, () => {
        tool.lathe([[low + 0.4, w], [s.long - 3.6, w], [s.long - 2, w * 0.55]], s.paint, { sides: 32 });
        tool.lid(low + 0.4, w, -1, 'dark', 24);
      });
    });
}

/**
 * The outline of a nose, from its lower end up: first as wide as what is below, then as wide as itself, and then round to the tip. `blunt` is how
 * round the tip is.
 */
function noseLine(long, r, below, { round = Math.min(long * 0.62, r * 3.3), blunt = 0.72, steps = 16 } = {}) {
  const neck = Math.min(long * 0.2, Math.abs(r - below) * 2.4),
    line = [[0, below]];
  if (neck > 0.02) line.push([neck, r]);
  if (long - round > neck + 0.05) line.push([long - round, r]);
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    line.push([long - round + round * u, i === steps ? 0.001 : r * Math.cos((u * Math.PI) / 2) ** blunt]);
  }
  return line;
}
/** Bend the lower corners sharply and the tip softly: two runs of the lathe. */
function turnNose(tool, line, paint, options, sharp = 2) {
  const cut = Math.max(1, line.length - 17 + (sharp > 1 ? 0 : 1));
  if (cut > 0) tool.lathe(line.slice(0, cut + 1), paint, options);
  tool.lathe(line.slice(cut), paint, { ...options, soft: true });
}

/** What was under the fairing: a satellite, folded up, or a whole stack of flat ones. */
function cargo(tool, long, wide, many) {
  const w = wide * 0.31,
    high = Math.min(long * 0.5, wide * 1.5);
  tool.lathe([[0, wide * 0.34], [0.9, wide * 0.18]], 'gray', { sides: 32 });
  if (many) {
    const n = 14;
    for (let i = 0; i < n; i++) tool.slab([0, 0, 1 + ((i + 0.5) * high) / n], [w * 1.15, w * 0.8, (high / n) * 0.36], i % 2 ? 'silver' : 'dark');
    return;
  }
  tool.slab([0, 0, 1 + high * 0.5], [w * 0.8, w * 0.8, high * 0.5], 'foil');
  for (const y of [-1, 1]) for (let i = 0; i < 3; i++) tool.slab([0, y * (w * 0.88 + i * 0.09), 1 + high * 0.5], [w * 0.72, 0.03, high * 0.46], 'panel');
  tool.around(0, w * 0.8, 1 + high * 0.72, () => tool.lathe([[-w * 0.5, 0.02], [-w * 0.42, w * 0.35], [-w * 0.2, w * 0.55]], 'white', { sides: 24, soft: true }));
}

/** A tower on the tip that would pull the crew away if something went wrong. */
function tower(tool, z, long, r) {
  tool.lathe([[z, r * 1.6], [z + long * 0.12, r], [z + long * 0.86, r], [z + long * 0.95, r * 1.25], [z + long, 0.01]], 'white', { sides: 20 });
  for (let i = 0; i < 4; i++) tool.around(i * 90 + 45, 0, 0, () => tool.strut([r * 0.9, 0, z + long * 0.3], [r * 2.6, 0, z + long * 0.2], r * 0.42, 'bell', 8));
}

/** The nose of a rocket, as pieces: { key, name, mesh, ...}. `low` is where it starts, and `below` how wide the stage under it is. */
function noses(nose, low, below, many) {
  const { long, wide, kind, paint } = nose,
    r = wide / 2,
    make = (key, part, work, more) => {
      const tool = clay();
      tool.around(0, 0, low, () => work(tool));
      return { key, part, mesh: tool.done(), from: low, to: low + long, r, ...more };
    };
  if (kind === 'dragon')
    return [
      make('ship', 'ship', t => {
        t.lathe([[0, below], [0.4, 1.85], [3.7, 1.85]], a => (Math.sin(a) > 0 ? 'panel' : 'white'));
        for (let i = 0; i < 4; i++) t.around(45 + i * 90, 0, 0, () => t.plate([[1.8, 0.2], [2.5, 0.2], [2.5, 1.6], [1.8, 2.6]], 0.1, 'white'));
        t.lathe([[3.7, 1.85], [3.9, 2], [4.3, 1.98]], 'dark', { soft: true });
        t.lathe([[4.3, 1.98], [6.7, 1.24], [7.1, 1.08]], 'white');
        t.lathe([[7.1, 1.08], [7.5, 0.98], [7.85, 0.7], [8.05, 0.36], [8.1, 0.01]], 'white', { soft: true });
        for (let i = 0; i < 4; i++) t.around(22 + i * 90, 0, 0, () => t.slab([1.72, 0, 5.2], [0.22, 0.42, 0.8], 'white', { top: [0.6, 0.7], lean: [-0.42, 0] }));
      }),
    ];
  if (kind === 'starliner')
    return [
      make('ship', 'ship', t => {
        t.lathe([[0, below], [0.8, r], [2.1, r]], 'white');
        t.lathe([[2.1, r], [2.2, r * 0.98], [3.2, r * 0.98]], 'gray');
        t.lathe([[3.2, r * 0.98], [5.5, r * 0.46]], 'white');
        t.lathe([[5.5, r * 0.46], [5.85, r * 0.4], [6.1, 0.01]], 'gray', { soft: true });
      }),
    ];
  if (kind === 'orion')
    return [
      make('ship', 'ship', t => {
        t.lathe([[0, below], [5.4, r]], 'white');
        t.lathe([[5.4, r], [6.6, r * 0.98], [8.2, r * 0.72], [9.6, r * 0.42], [10.4, 0.6]], 'white', { soft: true });
      }),
      make('tower', 'tower', t => tower(t, 10.4, long - 10.4, 0.46)),
    ];
  if (kind === 'crew') {
    const high = long * 0.36,
      body = long - high;
    return [
      make('shell', 'shell', t => {
        turnNose(t, noseLine(body, r, below, { round: r * 3, blunt: 0.85 }), paint);
        for (let i = 0; i < 4; i++) t.around(45 + i * 90, 0, 0, () => t.slab([r + 0.1, 0, body * 0.32], [0.12, 0.62, 0.9], 'gray'));
      }),
      make('tower', 'tower', t => tower(t, body - 0.4, high + 0.4, Math.max(0.2, r * 0.17))),
    ];
  }
  if (kind === 'capsule')
    return [
      make('ship', 'ship', t => {
        t.lathe([[0, below], [0.35, r], [1.1, r]], 'white');
        t.lathe([[1.1, r], [2.6, r * 0.8], [3.7, r * 0.5], [4.2, r * 0.26], [4.4, 0.01]], 'white', { soft: true });
        for (let i = 0; i < 6; i++) t.around(i * 60, 0, 0, () => t.slab([r * 0.86, 0, 2.05], [0.05, 0.36, 0.52], 'panel', { top: [1, 0.8], lean: [-0.2, 0] }));
      }),
    ];
  if (kind === 'ship')
    return [
      make('ship', 'ship', t => {
        turnNose(t, noseLine(long, r, below, { round: 13.4, blunt: 0.8 }), a => (Math.cos(a) > 0.06 ? 'tiles' : paint));
        for (const turn of [68, 292]) t.around(turn, 0, 0, () => t.slab([r - 0.1, 0, 8.6], [1.9, 0.36, 3], 'tiles', { top: [0.5, 0.8], lean: [-2.1, 0] }));
      }),
    ];
  if (kind === 'jaws')
    return [
      make('jaws', 'jaws', t => turnNose(t, noseLine(long, r, below, { round: long * 0.9, blunt: 0.6 }), paint)),
    ];
  const line = noseLine(long, r, below);
  return [
    ...[0, 1].map(i => make('shell' + i, 'nose', t => turnNose(t, line, paint, { part: [i * Math.PI, (i + 1) * Math.PI] }), { half: i })),
    make('cargo', 'cargo', t => cargo(t, long, wide, many), { hidden: true }),
  ];
}

const STAGES = ['first', 'second', 'third', 'fourth'];
/**
 * The whole rocket in pieces, from the ground up. Each has a `key`, the `part` that it is (what the card calls it), its `mesh`, and where it is
 * along the rocket: `from` and `to`, with radius `r`. Those with engines have `engines`: { x, y, r }, at the height `mouth`, and their `fuel`.
 * Pieces at the sides have a `spot` of their own, [x, y], and a `turn` around it, in degrees. `many` says that it carries a stack of satellites.
 */
export function piecesOf(shape, { many = false } = {}) {
  const pieces = [];
  let low = 0,
    below = 0;
  shape.stages.forEach((s, i) => {
    const under = low;
    if (s.inside) low += shape.nose.long * 0.8 - s.long;
    const tool = clay(),
      engines = enginesIn(s),
      drop = bellLong(engines),
      floor = i ? 0 : drop; // the first stage stands on the ends of its engines, the others hang theirs into the stage below
    tool.around(0, 0, low, () => {
      tube(tool, s, floor);
      tool.lid(floor + 0.02, radiusAt(s, floor) * 0.995, -1, 'dark');
      const top = s.long - (s.truss ?? 0);
      tool.lid(top - (s.truss ? 0.05 : Math.min(1.2, s.wide * 0.3)), radiusAt(s, top) * 0.985, 1, 'gray');
      if (s.truss) lattice(tool, top, s.long, radiusAt(s, top));
      extras(tool, s, floor);
      for (const e of engines) tool.around(0, 0, 0, () => tool.around((Math.atan2(e.y, e.x) * 180) / Math.PI, Math.hypot(e.x, e.y), 0, () => tool.bell(floor + (s.tanks ? 0.4 : 0.02), drop * (i ? 1.15 : 1) + (s.tanks ? 0.4 : 0), e.r)));
    });
    pieces.push({ key: 'stage' + i, part: STAGES[i], stage: i, mesh: tool.done(), from: low, to: low + s.long, r: s.wide / 2, engines, mouth: low + floor - drop * (i ? 1.15 : 1), fuel: s.fuel, hidden: s.inside });
    low = s.inside ? under : low + s.long;
    if (!s.inside) below = radiusAt(s, s.long - (s.truss ?? 0));
  });
  pieces.push(...noses(shape.nose, low, below, many));
  if (shape.sides) pieces.push(...sidesOf(shape));
  return pieces;
}

/** The rockets at the sides. They are all alike, so they share one shape. */
function sidesOf({ stages: [first], sides: s }) {
  const tool = clay(),
    engines = enginesIn(s),
    drop = bellLong(engines),
    r = s.wide / 2,
    gap = Math.max(0.12, s.wide * 0.07),
    round = s.cone,
    inward = s.slant ? z => -r * 0.86 * Math.max(0, (z - (s.long - round)) / round) ** 1.4 : null;
  if (s.drop) {
    // A long cone, with its tip against the body in the middle.
    const line = [[drop, r * 0.98], [3.2, r], [s.long * 0.78, r * 0.42], [s.long - 0.4, r * 0.2], [s.long, 0.02]],
      lean = z => -(r - 0.02) * Math.max(0, (z - 3.2) / (s.long - 3.2)) * 0.62;
    tool.lathe([line[0], [2.4, r * 0.995]], 'orange', { sides: 40 });
    tool.lathe([[2.4, r * 0.995], ...line.slice(1)], s.paint, { sides: 40, shift: lean });
  } else {
    tube(tool, { ...s, long: s.long - round }, drop);
    tool.lathe(
      Array.from({ length: 13 }, (_, i) => {
        const u = i / 12;
        return [s.long - round + round * u, Math.max(0.01, r * (s.slant ? 1 - u ** 1.7 : Math.cos((u * Math.PI) / 2) ** 0.95))];
      }),
      s.paint,
      { sides: 40, soft: true, shift: inward },
    );
  }
  tool.lid(drop + 0.02, r * 0.97, -1, 'dark', 32);
  extras(tool, { ...s, long: s.long - round }, drop);
  for (const e of engines) tool.around((Math.atan2(e.y, e.x) * 180) / Math.PI, Math.hypot(e.x, e.y), 0, () => tool.bell(drop + 0.02, drop, e.r));
  for (const z of [drop + s.long * 0.06, (s.long - round) * 0.93]) if (!s.drop) for (const y of [-0.4, 0.4]) tool.strut([-r * 0.8, y * r, z], [-r - gap - 0.1, y * r * 0.7, z], 0.09, 'gray');
  const mesh = tool.done(),
    away = radiusAt(first, Math.min(first.long, s.long * 0.5)) + (first.tanks ? 1.6 : 0) + r + gap;
  return Array.from({ length: s.n }, (_, i) => {
    const turn = s.turn + (i * 360) / s.n;
    return {
      key: 'side' + i,
      part: 'sides',
      side: i,
      mesh,
      from: s.up,
      to: s.up + s.long,
      r,
      engines,
      mouth: s.up,
      fuel: s.fuel,
      spot: [Math.cos(turn * RAD) * away, Math.sin(turn * RAD) * away],
      turn,
    };
  });
}
