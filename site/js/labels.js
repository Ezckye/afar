// Names on the picture. The most important are placed first. One that would cover another moves to the other side of its marker,
// or shrinks to the marker alone.
//
// Who goes where is decided a few times a second, not on every frame. A name that is already up has first claim to its spot, one
// that had to go stays away for a moment, and new ones wait until the zooming stops. In between, names follow their things and fade
// in and out. Deciding afresh on every frame made them blink whenever the view moved.
import { clamp } from './math.js';

const FONT = '600 13px "Martian Grotesk", sans-serif', // a little wider than the real thing, which leaves some air
  BELOW = new Set(['world', 'echo', 'constellation', 'constellation chosen', 'wind', 'wind small', 'feature', 'region', 'plate', 'ring', 'lump', 'lump on']), // written under their thing, not beside it
  ABOVE = new Set(['mark', 'storm', 'passing']), // written over it, clear of the line or cloud it belongs to
  SHY = new Set(['star', 'star lit', 'star corner', 'site', 'city', 'sight', 'landing', 'volcano', 'date', 'hid']); // left out when there is no room

const LARGE = { 'lump on': 1.4 }; // written larger than the rest

// Times are in milliseconds.
const PACE = 240, // between decisions
  REST = 700, // how long a name that had to go stays away, and one that changed sides stays put
  WAIT = 200, // how long a thing must have been in view before it gets its name
  GRACE = 130, // a thing that drops out for less than this, at the edge of Earth for instance, keeps its name
  AHEAD = 600, // a new name must still have room this much later, going by how things are moving
  FADE = 180;
const URGENT = 15, // names this important, like the one being looked at, don't wait for anything
  TOO_FAST = 0.35; // pixels a millisecond. Nobody can read a new name that rushes past

const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const shrink = ([a, b, c, d], by) => [a + by, b + by, c - by, d - by];
const later = ([a, b, c, d], { vx, vy }) => [a + vx * AHEAD, b + vy * AHEAD, c + vx * AHEAD, d + vy * AHEAD];
/** Where a name written under its thing begins. It slides along rather than run off the edge. */
const startOf = (x, w, width) => clamp(x - w / 2, 5, Math.max(5, width - w - 5));

/** Decides which names are up, and where. Knows nothing about the page, so that it can be tested. */
export function makePlacer(widthOf) {
  const known = new Map(); // what we remember about each name
  let decided = -Infinity,
    before = -Infinity; // the frame before this one

  /** The places a name could go: [box, side]. The side it is on comes first. */
  function places({ x, y, kind, text, room = 0 }, side, width) {
    if (!text) return [[[x - 6, y - 6, x + 6, y + 6], side]];
    const w = widthOf(text) * (LARGE[kind] ?? 1);
    if (BELOW.has(kind)) {
      const start = startOf(x, w, width);
      return [[[start - 4, y, start + w + 4, y + (LARGE[kind] ? 25 : 19)], '']];
    }
    const right = [[x - 6, y - 10, x + w + 18 + room, y + 10], ''],
      left = [[x - w - 18 - room, y - 10, x + 6, y + 10], ' flip'],
      over = [[x - w / 2 - 4, y - 29, x + w / 2 + 4, y + 5], ' over'],
      under = [[x - w / 2 - 4, y - 5, x + w / 2 + 4, y + 29], ' under'];
    return (ABOVE.has(kind) ? [over, under, right, left] : [right, left])
      .filter(([box]) => box[0] > -7 && box[2] < width + 4)
      .sort((a, b) => (b[1] === side) - (a[1] === side));
  }

  function decide(avoid, width, now, rushing) {
    decided = now;
    const taken = []; // [box, whose]
    const free = box => !avoid.some(a => overlap(box, a)) && !taken.some(([t]) => overlap(box, t));
    /** Will there still be room in a moment? Everything is assumed to carry on the way it is going. */
    const freeLater = (box, o) => {
      const b = later(box, o);
      return (
        b[2] > 0 && b[0] < width && !avoid.some(a => overlap(b, a)) && !taken.some(([t, p]) => overlap(b, later(t, p)))
      );
    };
    const isUp = o => o.up && (o.worded || !o.l.text),
      // A name that is up counts for a little more than it did, so two of a kind don't take turns. One that has only just gone up
      // counts for a lot more, so that it isn't snatched away again.
      claim = o => o.l.rank + (isUp(o) ? (now - o.put < REST ? 5 : 1.2) : 0),
      waiting = [...known.values()].filter(o => o.seen === now).sort((a, b) => claim(b) - claim(a));

    for (const o of waiting) {
      const { l } = o,
        had = isUp(o),
        urgent = l.rank >= URGENT,
        calm = !rushing && now - o.since > WAIT && Math.hypot(o.vx, o.vy) < TOO_FAST,
        ready = urgent || (calm && now - o.left > REST),
        spots = had || ready ? places(l, o.next ?? o.side, width) : [];
      let spot;
      if (had) {
        // It stays on its side. Only the edge of the screen can push it over to the other, and then not twice in a row.
        const [first] = spots,
          stays = first && (first[1] === (o.next ?? o.side) || now - o.turned > REST);
        if (stays && free(shrink(first[0], 3))) spot = first; // it may touch its neighbors a little
      } else spot = spots.find(([box]) => free(shrink(box, -4)) && (urgent || freeLater(box, o)));

      o.judged = true;
      if (spot) {
        const [box, side] = spot;
        taken.push([box, o]);
        if (side !== (o.next ?? o.side)) {
          if (o.word > 0) o.next = side; // cross over once the words have faded out
          else o.side = side;
          o.turned = now;
        }
        if (!had) o.put = now;
        o.up = o.worded = true;
        continue;
      }
      if (o.worded) o.left = now;
      o.worded = false;
      const marker = [l.x - 5, l.y - 5, l.x + 5, l.y + 5];
      o.up = !BELOW.has(l.kind) && !SHY.has(l.kind) && !!l.text && (o.up || ready || calm) && free(marker);
      if (o.up) taken.push([marker, o]);
    }
  }

  /** Remember where a thing is and how it is moving. */
  function note(l, now, dt) {
    let o = known.get(l.id);
    if (!o) known.set(l.id, (o = { side: l.left ? ' flip' : '', alpha: 0, word: 0, left: -1e9, turned: -1e9, seen: -1e9 }));
    if (!o.l || (o.seen < before && now - o.seen > GRACE))
      // New, or back after a while. On a slow computer even two frames in a row can be far apart.
      Object.assign(o, { up: false, worded: false, judged: false, vx: 0, vy: 0, since: now, left: Math.max(o.left, o.seen) });
    else if (dt > 0) {
      const part = Math.min(1, dt / 100);
      o.vx += ((l.x - o.l.x) / dt - o.vx) * part;
      o.vy += ((l.y - o.l.y) / dt - o.vy) * part;
    }
    o.l = l;
    o.seen = now;
    return o;
  }

  return {
    known,
    /**
     * One frame. `list` is everything that has a name, with `room` where a wide marker pushes the words farther out, and `left` if they
     * had better stand on the left of it. `avoid` is the boxes that names must stay out of, and `rushing` whether the view is zooming or
     * flying. Afterwards every name in `known` has `alpha`, how visible it is, `word`, how visible its text is, and `side`, where the text
     * goes.
     */
    step(list, { avoid = [], width, now, dt, rushing = false }) {
      let hurry = false;
      for (const l of list) hurry = (!note(l, now, dt).judged && l.rank >= URGENT) || hurry;
      if (hurry || now - decided >= PACE) decide(avoid, width, now, rushing);
      const most = dt / FADE,
        toward = (from, to) => from + clamp(to - from, -most, most);
      for (const [id, o] of known) {
        o.alpha = toward(o.alpha, o.up && now - o.seen <= GRACE ? 1 : 0);
        o.word = toward(o.word, o.worded && o.next === undefined ? 1 : 0);
        if (o.next !== undefined && o.word <= 0) {
          o.side = o.next;
          o.next = undefined;
        }
        if (o.alpha <= 0 && now - o.seen > 5000) known.delete(id);
      }
      before = now;
    },
  };
}

const pen = globalThis.document?.createElement('canvas').getContext('2d'),
  widths = new Map();
function widthOf(text) {
  if (!widths.has(text)) {
    pen.font = FONT;
    widths.set(text, pen.measureText(text).width);
  }
  return widths.get(text);
}

export function makeLabels(root, onPick) {
  const placer = makePlacer(widthOf),
    shown = new Map(); // the button for each name
  let last = 0;
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) onPick(placer.known.get(b.dataset.id)?.l.act);
  });

  function buttonFor(id) {
    let b = shown.get(id);
    if (!b) {
      const el = document.createElement('button');
      el.tabIndex = -1;
      el.dataset.id = id;
      el.append(document.createElement('span'));
      root.append(el);
      shown.set(id, (b = { el, words: el.firstChild }));
    }
    return b;
  }
  /** Change only what is different. On most frames that is just the position. */
  function write(b, key, value, apply) {
    if (b[key] === value) return;
    b[key] = value;
    apply(value);
  }

  return {
    /** Measure again, once the typeface has loaded. */
    clear: () => widths.clear(),
    /** `avoid`, `width` and `rushing` are as in makePlacer. */
    show(list, { now, ...options }) {
      placer.step(list, { ...options, now, dt: Math.min(100, now - last) });
      last = now;
      const ratio = devicePixelRatio || 1,
        snap = v => Math.round(v * ratio) / ratio; // on whole dots, so that letters stay crisp and don't shimmer
      for (const [id, o] of placer.known) {
        const { l } = o,
          alpha = o.alpha * l.fade;
        if (alpha < 0.01 && !shown.has(id)) continue;
        const b = buttonFor(id),
          { style } = b.el,
          x = BELOW.has(l.kind) ? startOf(l.x, widthOf(l.text) * (LARGE[l.kind] ?? 1), options.width) : l.x;
        write(b, 'away', alpha < 0.01, v => (style.display = v ? 'none' : ''));
        if (b.away) continue;
        write(b, 'look', l.kind + (l.on ? ' on' : '') + o.side + (o.worded ? '' : ' bare'), v => (b.el.className = v));
        write(b, 'text', l.text, v => (b.words.textContent = v));
        write(b, 'room', Math.round(l.room ?? 0), v => style.setProperty('--room', `${v}px`));
        write(b, 'alpha', alpha.toFixed(2), v => (style.opacity = v));
        write(b, 'word', o.word.toFixed(2), v => (b.words.style.opacity = v));
        write(b, 'at', `translate(${snap(x)}px, ${snap(l.y)}px)`, v => (style.transform = v));
      }
      for (const [id, b] of shown)
        if (!placer.known.has(id)) {
          b.el.remove();
          shown.delete(id);
        }
    },
  };
}
