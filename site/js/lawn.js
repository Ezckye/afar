// What lies on the ground right below you: grass, drawn blade by blade, and a print of your photo on it. Both are drawn once, as pictures that gl/plan.js can use.
import { sheetOf } from './gl/core.js';
import { TAU, clamp, lerp } from './math.js';

/** So wide is the piece of lawn that repeats, in meters, and so wide the paper around the photo, with more at its foot. */
const TILE = 0.5,
  RIM = { side: 0.0055, foot: 0.0115 },
  /** The longer side of the photo, and how far around the paper there is grass that leans over it. */
  LONG = 0.14,
  AROUND = 0.03;
/** Random numbers that are the same each time. */
function rolls(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** One blade of grass: from its foot at x, y so many pixels in a direction, a little bent. `up` says how near the top of the lawn it is, from 0 to 1. */
function blade(ctx, x, y, { long, wide, way, bend, up, tint }) {
  const [c, s] = [Math.cos(way), Math.sin(way)],
    [mx, my] = [x + c * long * 0.5 - s * bend * long, y + s * long * 0.5 + c * bend * long],
    [ex, ey] = [x + c * long, y + s * long],
    [nx, ny] = [-s * wide * 0.5, c * wide * 0.5],
    path = (dx, dy) => {
      ctx.beginPath();
      ctx.moveTo(x + nx * 0.6 + dx, y + ny * 0.6 + dy);
      ctx.quadraticCurveTo(mx + nx * 1.5 + dx, my + ny * 1.5 + dy, ex + dx, ey + dy);
      ctx.quadraticCurveTo(mx - nx * 1.5 + dx, my - ny * 1.5 + dy, x - nx * 0.6 + dx, y - ny * 0.6 + dy);
      ctx.fill();
    };
  if (up > 0.55) {
    ctx.fillStyle = 'rgba(6, 14, 3, .34)'; // its shade on those below
    path(wide * 0.45, -wide * 0.75);
  }
  const light = lerp(0.2, 1, up ** 1.3) * (0.82 + 0.36 * tint),
    dry = tint > 0.955 ? 1 : 0,
    rgb = dry ? [176, 158, 96] : [lerp(74, 118, tint), lerp(122, 156, tint), lerp(34, 52, tint)];
  ctx.fillStyle = `rgb(${rgb.map(v => Math.round(v * light)).join()})`;
  path(0, 0);
  if (up < 0.5) return;
  ctx.strokeStyle = `rgba(214, 236, 150, ${0.1 + 0.2 * up})`; // the light along its middle
  ctx.lineWidth = wide * 0.16;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(mx, my, ex, ey);
  ctx.stroke();
}
/** `n` pixels of lawn each way. What leaves the picture on one side comes in on the other. */
export function lawnOf(n = 2048) {
  const sheet = sheetOf(n, n),
    ctx = sheet.getContext('2d'),
    roll = rolls(7),
    mm = n / (TILE * 1e3),
    MANY = 9500;
  ctx.fillStyle = 'rgb(16, 26, 7)';
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < MANY; i++) {
    const [x, y] = [roll() * n, roll() * n],
      long = lerp(26, 74, roll()) * mm,
      it = { long, wide: lerp(1.7, 3.4, roll()) * mm, way: roll() * TAU, bend: (roll() - 0.5) * 0.4, up: i / MANY, tint: roll() },
      near = [-n, 0, n].filter(d => x + d > -long * 1.3 && x + d < n + long * 1.3),
      close = [-n, 0, n].filter(d => y + d > -long * 1.3 && y + d < n + long * 1.3);
    for (const dx of near) for (const dy of close) blade(ctx, x + dx, y + dy, it);
  }
  return sheet;
}
/** How large the photo and its paper are, in meters: for a photo that is `aspect` times as wide as high. */
export function paperOf(aspect) {
  const w = LONG * Math.min(1, aspect),
    h = LONG / Math.max(1, aspect);
  return { photo: [w, h], paper: [w + 2 * RIM.side, h + RIM.side + RIM.foot], sheet: [w + 2 * (RIM.side + AROUND), h + 2 * AROUND + RIM.side + RIM.foot], mid: (RIM.side - RIM.foot) / 2 };
}
/** The paper around the photo, its shade on the ground and the blades of `grass` that lean over it. Where the photo goes, there is a hole. */
export function paperSheet(aspect, text, face, { grass = true, n = 1536 } = {}) {
  const { photo, paper, sheet } = paperOf(aspect),
    k = n / Math.max(...sheet),
    canvas = sheetOf(Math.round(sheet[0] * k), Math.round(sheet[1] * k)),
    ctx = canvas.getContext('2d'),
    roll = rolls(23),
    mm = k / 1e3,
    [x, y, w, h] = [AROUND * k, AROUND * k, paper[0] * k, paper[1] * k];
  ctx.save();
  Object.assign(ctx, { shadowColor: 'rgba(4, 10, 2, .62)', shadowBlur: 7 * mm, shadowOffsetX: 1.4 * mm, shadowOffsetY: -2.6 * mm, fillStyle: '#f4f2ec' });
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.fillStyle = '#5b5850';
  ctx.font = `520 ${3.4 * mm}px ${face}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + h - 4.3 * mm, w * 0.94);
  const wrote = Math.min(ctx.measureText(text).width, w * 0.94) / 2;
  ctx.clearRect(x + RIM.side * k, y + RIM.side * k, photo[0] * k, photo[1] * k);
  for (let i = 0; i < (grass ? 150 : 0); i++) {
    // From somewhere around the paper, and most of them only as far as its rim.
    const at = roll() * 2 * (w + h),
      [fx, fy, out] = at < w ? [x + at, y, -TAU / 4] : at < w + h ? [x + w, y + at - w, 0] : at < 2 * w + h ? [x + at - w - h, y + h, TAU / 4] : [x, y + at - 2 * w - h, TAU / 2],
      gap = lerp(2, 16, roll()) * mm,
      way = out + Math.PI + (roll() - 0.5) * 1.9,
      [bx, by] = [fx + Math.cos(out) * gap, fy + Math.sin(out) * gap],
      reach = gap + lerp(1, roll() > 0.86 ? 17 : 5, roll()) * mm,
      covers = at => Math.abs(bx + Math.cos(way) * reach * at - x - w / 2) < wrote + 2 * mm && Math.abs(by + Math.sin(way) * reach * at - (y + h - 5.5 * mm)) < 2.5 * mm;
    if ([0.6, 0.7, 0.8, 0.9, 1].some(covers)) continue; // one can read what is written there
    blade(ctx, bx, by, { long: reach, wide: lerp(1.7, 3, roll()) * mm, way, bend: (roll() - 0.5) * 0.5, up: lerp(0.7, 1, roll()), tint: clamp(roll()) });
  }
  return canvas;
}
