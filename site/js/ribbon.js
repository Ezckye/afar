// The strip of time along the bottom. Drag it to move. What is drawn on it depends on the view.
import { DAY } from './astro.js';
import { clamp } from './math.js';

const HOUR = 36e5,
  LINE = 'rgb(255 255 255 / .5)',
  TEXT = '#b4b4b4';

/** Draws small shapes: an arc for a pass over your sky, a dot and a diamond for something that sets out and arrives. */
const SHAPES = {
  arc(x, a, y) {
    x.lineWidth = 2;
    x.beginPath();
    x.arc(a, y - 8, 6, Math.PI, 0);
    x.stroke();
  },
  trip(x, a, y, b, up) {
    const h = y - up;
    x.lineWidth = 1.2;
    x.fillRect(a - 2.5, h - 2.5, 5, 5);
    x.setLineDash([2, 3]);
    x.beginPath();
    x.moveTo(a + 5, h);
    x.lineTo(b - 5, h);
    x.stroke();
    x.setLineDash([]);
    x.beginPath();
    x.moveTo(b - 4, h - 4);
    x.lineTo(b + 3, h);
    x.lineTo(b - 4, h + 4);
    x.fill();
  },
};

/** `onMove` is told the moment under the hand, and `onRest` that it has been let go. */
export function makeRibbon(root, { onMove, onRest = () => {} }) {
  const canvas = root.querySelector('canvas'),
    input = root.querySelector('input'),
    x = canvas.getContext('2d');
  let span = [-6 * HOUR, 18 * HOUR],
    fixed = null,
    now = Date.now(),
    shown = now, // the moment under the hand
    show = { bands: [], bars: [], marks: [], light: null, clock: null },
    drawn = '';
  /** From when to when the strip reaches. */
  const reach = () => fixed ?? [now + span[0], now + span[1]];
  input.addEventListener('input', () => {
    const [from, to] = reach();
    onMove(from + ((to - from) * input.value) / 1000);
  });
  input.addEventListener('change', onRest);
  input.addEventListener('keydown', e => {
    const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!way || !show.ticks) return;
    e.preventDefault(); // from one mark to the next
    const times = show.ticks.map(([t]) => t),
      [from, to] = reach(),
      bit = (to - from) / 500,
      next = way > 0 ? times.find(t => t > shown + bit) : times.findLast(t => t < shown - bit);
    if (next === undefined) return;
    onMove(next);
    onRest();
  });
  const place = (t, width) => {
    const [from, to] = reach();
    return ((t - from) / (to - from)) * width;
  };

  function drawScale(w, y) {
    const [from, to] = reach(),
      total = to - from,
      step = total > 5 * DAY ? DAY : total > 2 * DAY ? DAY / 2 : total > 12 * HOUR ? 3 * HOUR : total > 4 * HOUR ? HOUR : HOUR / 2,
      offset = new Date(from).getTimezoneOffset() * 6e4,
      { since } = show,
      middle = place(now, w);
    let edge = -99;
    if (show.ticks) {
      const taken = [];
      // The names that matter most take their place first, and the others go where there is still room.
      for (const [t, text] of [...show.ticks].sort((a, b) => !!b[2] - !!a[2])) {
        const a = place(t, w),
          half = x.measureText(text).width / 2,
          mid = a > -1 && a < 1 ? half : a > w - 1 && a < w + 1 ? w - half : a; // at the very ends, the name stands beside its mark
        x.fillStyle = LINE;
        x.fillRect(a - 0.5, y, 1, 4);
        if (mid - half < 0 || mid + half > w || taken.some(([from, to]) => mid - half < to + 10 && mid + half > from - 10)) continue;
        x.fillStyle = TEXT;
        x.fillText(text, mid - half, y + 17);
        taken.push([mid - half, mid + half]);
      }
      return;
    }
    // Either times of day, or minutes since something happened.
    const [first, every] = since === undefined ? [Math.ceil((from - offset) / step) * step + offset, step] : [since, total > HOUR ? HOUR / 4 : HOUR / 12];
    for (let t = first; t < to; t += every) {
      const a = place(t, w),
        text = since !== undefined ? (t > since ? `${Math.round((t - since) / 6e4)} min` : '') : step >= DAY ? show.clock?.date(t + HOUR).split(',')[0] : show.clock?.time(t).replace(':00', '');
      x.fillStyle = LINE;
      x.fillRect(a, y, 1, 4);
      if (!text) continue;
      const half = x.measureText(text).width / 2;
      if (a - half < edge + 12 || a - half < 0 || a + half > w || Math.abs(a - middle) < half + 18) continue;
      x.fillStyle = TEXT;
      x.fillText(text, a - half, y + 17);
      edge = a + half;
    }
    x.fillStyle = '#fff';
    x.fillRect(middle - 0.5, y - 4, 1, 9);
    x.fillText('now', middle - x.measureText('now').width / 2, y + 17);
  }

  /**
   * The light of a star. Either a level line with a dip for each of `dips`, sorted by time: { t, wide, deep, name }, in ms and from 0 to 1. Or
   * a curve: `at(t)` says how high it is then, from 0 to 1, and with `until` it is only drawn as far as the hand has come.
   */
  function drawLight({ dips, at, until, color = '#fff' }, w, y, hand) {
    const room = Math.min(dips ? 30 : 32, y - 1), // on a phone there is less of it
      top = y - room,
      high = dips ? room / 2 : room - 5;
    x.strokeStyle = color;
    x.lineWidth = 1.4;
    x.beginPath();
    if (dips) {
      x.moveTo(0, top);
      for (const { t, wide, deep } of dips) {
        const a = place(t - wide / 2, w),
          b = Math.max(place(t + wide / 2, w), a + 1.6),
          low = top + deep * high;
        x.lineTo(a, top);
        x.lineTo(a, low);
        x.lineTo(b, low);
        x.lineTo(b, top);
      }
      x.lineTo(w, top);
    } else {
      const [from, to] = reach(),
        last = until ? hand : w;
      for (let a = 0; a <= last; a += 0.5) x.lineTo(a, top + (1 - at(from + ((to - from) * a) / w)) * high);
    }
    x.stroke();
    let edge = -9;
    x.fillStyle = TEXT;
    for (const { t, deep, name } of dips ?? []) {
      const a = place(t, w),
        half = name ? x.measureText(name).width / 2 : 0;
      if (!name || a - half < edge + 5 || a + half > w) continue;
      x.fillText(name, a - half, top + deep * high + 11);
      edge = a + half;
    }
  }

  return {
    /**
     * span: how far back and ahead of now it reaches, in ms. Or `fixed`: from when to when, with minutes counted from `since` if that is
     * given, or with a mark at each of `ticks`: [time, text, whether that one matters most]. bands, bars, marks and light: what to draw. clock: how to write times.
     */
    set(o) {
      if (o.span) span = o.span;
      fixed = o.fixed ?? null;
      show = { bands: o.bands ?? [], bars: o.bars ?? [], marks: o.marks ?? [], light: o.light ?? null, clock: o.clock, since: o.since, ticks: o.ticks };
      drawn = '';
    },
    /** `at` is the time being shown, `real` the time it really is. */
    draw(at, real) {
      now = real;
      shown = at;
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        ratio = Math.min(devicePixelRatio || 1, 2),
        y = h - 21,
        key = `${Math.round(place(at, w) * 2)}|${w}|${Math.round(real / 30e3)}`;
      if (key === drawn || !w) return;
      drawn = key;
      if (document.activeElement !== input || Math.abs(input.value - place(at, 1000)) > 2)
        input.value = clamp(place(at, 1000), 0, 1000);
      input.setAttribute('aria-valuetext', show.clock?.full(at) ?? '');
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      x.setTransform(ratio, 0, 0, ratio, 0, 0);
      x.font = '560 11px "Martian Grotesk", sans-serif';

      for (const b of show.bands) {
        const a = clamp(place(b.from, w), 0, w),
          c = clamp(place(b.to, w), 0, w),
          tall = b.h ?? 8;
        x.fillStyle = b.color;
        if (c > a) x.fillRect(a, y - tall, Math.max(1, c - a - (b.gap ?? 0)), tall);
      }
      const high = Math.min(26, y - 1);
      for (const b of show.bars) {
        const a = place(b.from, w),
          c = place(b.to, w);
        x.fillStyle = b.color;
        if (c > 0 && a < w) x.fillRect(a + 0.5, y - ((b.base ?? 0) + b.v) * high, Math.max(1, c - a - 1), b.v * high);
      }
      if (show.light) drawLight(show.light, w, y, clamp(place(at, w), 0, w));
      x.fillStyle = LINE;
      x.fillRect(0, y, w, 1);
      drawScale(w, y);
      for (const m of show.marks) {
        const a = place(m.t, w);
        if (a < -20 || a > w + 20) continue;
        x.fillStyle = x.strokeStyle = m.color;
        if (m.to) SHAPES.trip(x, a, y, place(m.to, w), m.up ?? 13);
        else SHAPES.arc(x, a, y);
      }
      const p = clamp(place(at, w), 1, w - 1);
      x.fillStyle = '#fff';
      x.fillRect(p - 1, 2, 2, y - 2);
      x.fillRect(p - 5, 0, 10, 6);
    },
    /** The last moment on it. */
    get end() {
      return reach()[1];
    },
    /** Whether it has a beginning, and doesn't go along with the present. */
    get begins() {
      return !!fixed;
    },
    /** As if somebody had pulled the hand all the way back. */
    toStart: () => onMove(reach()[0]),
  };
}
