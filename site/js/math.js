// Small vector helpers. Vectors are plain arrays; matrices are arrays of three rows.
export const RAD = Math.PI / 180,
  DEG = 180 / Math.PI,
  TAU = Math.PI * 2;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const apply = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const transpose = m => [0, 1, 2].map(i => [m[0][i], m[1][i], m[2][i]]);
export const times = (a, b) => {
  const c = transpose(b);
  return a.map(r => [dot(r, c[0]), dot(r, c[1]), dot(r, c[2])]);
};
export const rotX = a => [
  [1, 0, 0],
  [0, Math.cos(a), -Math.sin(a)],
  [0, Math.sin(a), Math.cos(a)],
];
export const rotY = a => [
  [Math.cos(a), 0, Math.sin(a)],
  [0, 1, 0],
  [-Math.sin(a), 0, Math.cos(a)],
];
export const rotZ = a => [
  [Math.cos(a), -Math.sin(a), 0],
  [Math.sin(a), Math.cos(a), 0],
  [0, 0, 1],
];
/** Turn v around the unit axis k by angle a. */
export const spin = (v, k, a) => {
  const c = Math.cos(a),
    s = Math.sin(a),
    d = dot(k, v) * (1 - c),
    x = cross(k, v);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d];
};
/** Right ascension and declination in degrees to a direction, and back. */
export const fromSky = (ra, dec) => {
  const c = Math.cos(dec * RAD);
  return [c * Math.cos(ra * RAD), c * Math.sin(ra * RAD), Math.sin(dec * RAD)];
};
export const toSky = v => {
  const u = unit(v);
  return { ra: (Math.atan2(u[1], u[0]) * DEG + 360) % 360, dec: Math.asin(clamp(u[2], -1, 1)) * DEG };
};
export const angle = (a, b) => Math.atan2(len(cross(a, b)), dot(a, b));
/** Blend two directions along the great circle between them. */
export const slerp = (a, b, t) => {
  const w = angle(a, b);
  if (w < 1e-7) return unit(mix(a, b, t));
  if (Math.PI - w < 1e-4) return slerp(a, unit(add(b, [1e-3, 2e-3, 3e-3])), t);
  const s = Math.sin(w);
  return unit(add(mul(a, Math.sin((1 - t) * w) / s), mul(b, Math.sin(t * w) / s)));
};
