// Simple shapes, for what a model lacks: in meters, in the craft's own axes. Each comes with the way it faces and its spot on the picture.
const sub = (a, b) => a.map((x, i) => x - b[i]),
  add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(x => x / l);
  };

const shape = () => ({ pos: [], nor: [], uv: [], index: [] });
/** Four corners, counted round against the clock as seen from the front. */
function face(to, corners, normals, spots) {
  const from = to.pos.length / 3;
  corners.forEach((p, i) => {
    to.pos.push(...p);
    to.nor.push(...normals[i]);
    to.uv.push(...spots[i]);
  });
  to.index.push(from, from + 1, from + 2, from, from + 2, from + 3);
}
const done = ({ pos, nor, uv, index }) => ({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), index: Uint32Array.from(index) });

export const SHAPES = {
  /** A flat sheet around `at`. `across` and `along` reach from its middle to its edges, and it faces the way across × along does. */
  sheet({ at, across, along }) {
    const to = shape(),
      up = unit(cross(across, along)),
      corner = (i, j) => add(add(at, across, i), along, j);
    face(
      to,
      [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
      [up, up, up, up],
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
    );
    return done(to);
  },
  /** A block around `at`. */
  box({ at, size }) {
    const to = shape();
    for (const k of [0, 1, 2])
      for (const side of [-1, 1]) {
        const up = [0, 0, 0],
          a = [0, 0, 0],
          b = [0, 0, 0];
        up[k] = side;
        a[(k + 1) % 3] = size[(k + 1) % 3] / 2;
        b[(k + 2) % 3] = (side * size[(k + 2) % 3]) / 2;
        const middle = add(at, up, size[k] / 2),
          corner = (i, j) => add(add(middle, a, i), b, j);
        face(
          to,
          [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
          [up, up, up, up],
          [
            [0, 1],
            [1, 1],
            [1, 0],
            [0, 0],
          ],
        );
      }
    return done(to);
  },
  /** A tube or a cone from one point to another, `r` wide at the start and `r2` at the end, both from the middle. */
  tube({ from, to: end, r, r2 = r, sides = 12 }) {
    const to = shape(),
      way = sub(end, from),
      z = unit(way),
      x = unit(cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z)),
      y = cross(z, x),
      lean = (r - r2) / Math.sqrt(dot(way, way)),
      out = i => {
        const a = (i / sides) * 2 * Math.PI;
        return add(
          x.map(v => v * Math.cos(a)),
          y,
          Math.sin(a),
        );
      };
    for (let i = 0; i < sides; i++) {
      const [a, b] = [out(i), out(i + 1)];
      face(
        to,
        [add(from, a, r), add(from, b, r), add(end, b, r2), add(end, a, r2)],
        [a, b, b, a].map(v => unit(add(v, z, lean))),
        [
          [i / sides, 1],
          [(i + 1) / sides, 1],
          [(i + 1) / sides, 0],
          [i / sides, 0],
        ],
      );
    }
    return done(to);
  },
  /** A round plate that faces `way`, or a ring if it has a `hole`. With a `dip` its middle lies deeper than its edge, as in a mirror. */
  disc({ at, way, r, hole = 0, dip = 0, sides = 24, rings = dip ? 6 : 1 }) {
    const to = shape(),
      z = unit(way),
      x = unit(cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z)),
      y = cross(z, x),
      point = (i, j) => {
        const a = (i / sides) * 2 * Math.PI,
          far = hole + ((r - hole) * j) / rings,
          out = add(
            x.map(v => v * Math.cos(a)),
            y,
            Math.sin(a),
          );
        return { p: add(add(at, out, far), z, dip * ((far / r) ** 2 - 1)), n: unit(add(z, out, (-2 * dip * far) / (r * r))), t: [0.5 + (Math.cos(a) * far) / (2 * r), 0.5 - (Math.sin(a) * far) / (2 * r)] };
      };
    for (let i = 0; i < sides; i++)
      for (let j = 0; j < rings; j++) {
        const all = [point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)];
        face(
          to,
          all.map(c => c.p),
          all.map(c => c.n),
          all.map(c => c.t),
        );
      }
    return done(to);
  },
};
