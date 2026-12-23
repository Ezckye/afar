// Names on the picture. The most important are placed first. One that would cover another moves to the other side of its marker,
// or shrinks to the marker alone.
import { clamp } from './math.js';

const FONT = '600 13px "Martian Grotesk", sans-serif', // a little wider than the real thing, which leaves some air
  BELOW = new Set(['world', 'constellation', 'wind', 'wind small']), // written under their thing, not beside it
  ABOVE = new Set(['mark', 'storm', 'passing']), // written over it, clear of the line or cloud it belongs to
  SHY = new Set(['star', 'site']); // left out when there is no room
const pen = document.createElement('canvas').getContext('2d'),
  widths = new Map();

function widthOf(text) {
  if (!widths.has(text)) {
    pen.font = FONT;
    widths.set(text, pen.measureText(text).width);
  }
  return widths.get(text);
}
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export function makeLabels(root, onPick) {
  const pool = new Map(); // the button for each name, kept between frames
  let tick = 0;
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) onPick(pool.get(b.dataset.id)?.act);
  });

  function buttonFor(id) {
    let o = pool.get(id);
    if (!o) {
      const el = document.createElement('button');
      el.tabIndex = -1;
      el.dataset.id = id;
      el.append(document.createElement('span'));
      root.append(el);
      o = { el, side: '' };
      pool.set(id, o);
    }
    return o;
  }
  /** The places a name could go, best first: [box, side, x]. It stays on the side it was on, so names don't jump about. */
  function places({ x, y, kind, text }, side, width) {
    if (!text) return [[[x - 6, y - 6, x + 6, y + 6], '', x]];
    const w = widthOf(text);
    if (BELOW.has(kind)) {
      const start = clamp(x - w / 2, 5, width - w - 5); // slide along rather than run off the edge
      return [[[start - 4, y, start + w + 4, y + 19], '', start]];
    }
    const right = [[x - 6, y - 10, x + w + 18, y + 10], '', x],
      left = [[x - w - 18, y - 10, x + 6, y + 10], ' flip', x],
      over = [[x - w / 2 - 4, y - 29, x + w / 2 + 4, y + 5], ' over', x],
      under = [[x - w / 2 - 4, y - 5, x + w / 2 + 4, y + 29], ' under', x],
      order = ABOVE.has(kind) ? [over, under, right, left] : side === ' flip' ? [left, right] : [right, left];
    return order.filter(([box]) => box[0] > -7 && box[2] < width + 4);
  }
  function put(l, o, side, x, bare) {
    const look = l.kind + (l.on ? ' on' : '') + (bare || !l.text ? ' bare' : side),
      fade = l.fade.toFixed(2);
    if (o.look !== look) o.el.className = o.look = look;
    if (o.text !== l.text) o.el.firstChild.textContent = o.text = l.text;
    if (o.fade !== fade) o.el.style.opacity = o.fade = fade;
    if (o.hidden) o.el.style.display = '';
    o.el.style.transform = `translate(${x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
    Object.assign(o, { side, act: l.act, tick, hidden: false });
  }

  return {
    /** Measure again, once the typeface has loaded. */
    clear: () => widths.clear(),
    /** `avoid` lists boxes that names must stay out of. */
    show(list, avoid, width) {
      tick++;
      const taken = [];
      for (const l of [...list].sort((a, b) => b.rank - a.rank)) {
        const o = buttonFor(l.id),
          free = places(l, o.side, width).find(
            ([box]) => !avoid.some(a => overlap(box, a)) && !taken.some(t => overlap(box, t)),
          );
        if (free) {
          taken.push(free[0]);
          put(l, o, free[1], free[2], false);
          continue;
        }
        const marker = [l.x - 5, l.y - 5, l.x + 5, l.y + 5];
        if (BELOW.has(l.kind) || SHY.has(l.kind) || !l.text) continue;
        if (avoid.some(a => overlap(marker, a)) || taken.some(t => overlap(marker, t))) continue;
        taken.push(marker);
        put(l, o, o.side, l.x, true);
      }
      for (const [id, o] of pool) {
        if (o.tick === tick) continue;
        if (tick - (o.tick ?? 0) > 600) {
          o.el.remove();
          pool.delete(id);
        } else if (!o.hidden) {
          o.el.style.display = 'none';
          o.hidden = true;
        }
      }
    },
  };
}
