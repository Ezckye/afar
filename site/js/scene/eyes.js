// A famous photo of space next to what somebody would see there. The camera looks at the photo where it lies on our sky, and this paints both sides of a line over it. The sums are in ../eyes.js, and
// gl/eyes.js paints it.
import { facing } from '../gl/eyes.js';
import { photoAxes, photoCentre, photoPoint } from '../gl/tiles.js';
import { picture, sheetOf, texture } from '../gl/core.js';
import { fetched } from '../arrivals.js';
import { FILLS, KEEPS, SIGHTS, countsEach, faintest, inTheWay, placeOf, smaller } from '../eyes.js';
import { DEG, RAD, add, angle, clamp, dot, lerp, mul, smooth } from '../math.js';
import { moment } from '../moment.js';

const FADES = 700, // ms
  KEPT = 3, // so many of them stay on the graphics card
  LINE = 1.5, // CSS pixels
  BESIDE = 13, // the same: from the line to the names of both halves
  ROOM = 180, // the same: a half that is narrower only has the bare numbers
  /** From so many times as large as our copy of a photo on, ESA's full-size one is worth its way. */
  CLOSER = 1.15,
  DOT = 1.2, // the same: a dot of light is so large, up to twice of that
  /** How bright a star that can just be seen is drawn, in magnitudes: as faint as the faintest one on the usual sky here. */
  JUST = 6.3,
  STAR = [0.86, 0.93, 1];

export function eyesLayer({ gl, draw, touch }, sky) {
  let about = null, // data/eyes.json
    paint = null,
    asked = '',
    since = 0,
    was = 0,
    last = null,
    sheet = null; // { w, h, map, frame }: as large as the screen, for the full-size photo
  const kept = new Map(); // key → { photo, light, levels, stars, … }

  /** The map of how bright it is. Its gray is a logarithm: white is `most`, and black is nothing, so many powers of ten below that. */
  function mapOf(image, { most, decades }) {
    const { width: w, height: h } = image,
      pen = sheetOf(w, h).getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, w, h),
      as = Float32Array.from({ length: 256 }, (_, gray) => (gray ? most * 10 ** (decades * (gray / 255 - 1)) : 0));
    return { w, h, data: Float32Array.from({ length: w * h }, (_, i) => as[data[i * 4]]) };
  }
  async function load(key) {
    if (kept.has(key) || asked === key) return;
    asked = key;
    try {
      about ??= await fetched('data/eyes.json').then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
      const it = about[key],
        [photo, gray] = await Promise.all([picture(`art/eyes/${key}.webp`), picture(`art/eyes/${key}-light.webp`)]),
        rest = () => new Promise(done => setTimeout(done)); // so that nothing jerks meanwhile
      await rest();
      const map = mapOf(gray, it);
      await rest();
      const levels = smaller(map);
      await rest();
      paint ??= facing(gl);
      const { w, h, data } = levels.find(l => Math.max(l.w, l.h) < 90), // how bright it is behind each star, over a degree or so
        stars = Array.from({ length: it.stars.length / 3 }, (_, i) => {
          const [x, y, mag] = [it.stars[i * 3] / 1e4, it.stars[i * 3 + 1] / 1e4, it.stars[i * 3 + 2] / 10];
          return { dir: photoPoint(placeOf(key), x, y), mag, behind: data[Math.min(h - 1, Math.floor(y * h)) * w + Math.min(w - 1, Math.floor(x * w))] };
        });
      kept.set(key, { it, stars, levels: levels.length, wide: Math.max(map.w, map.h), photo: texture(gl, photo), light: paint.keep(levels), each: countsEach(key, it.mean) });
      for (const [old, { photo: a, light: b }] of kept) {
        if (kept.size <= KEPT) break;
        if (old === key || old === layer.show?.key || old === last?.key) continue;
        gl.deleteTexture(a);
        gl.deleteTexture(b);
        kept.delete(old);
      }
      asked = '';
      touch();
    } catch (e) {
      console.warn('afar: eyes:', e.message);
      setTimeout(() => asked === key && (asked = ''), 5000); // try again
    }
  }
  /** Turns a point of the screen, from -1 to 1 each way, into one of the photo, from 0 to 1. */
  function onto(f, key) {
    const it = placeOf(key),
      { c, right, up } = photoAxes(it),
      [x, y] = f.view.uShift,
      from = [mul(right, 1 / (it.sw * RAD)), mul(up, -1 / (it.sh * RAD)), c],
      rows = [add(from[0], mul(c, it.rx)), add(from[1], mul(c, 1 - it.ry)), c],
      across = mul(f.right, f.aspect / f.zoom),
      above = mul(f.up, 1 / f.zoom),
      ahead = add(f.fwd, add(mul(across, -x), mul(above, -y)));
    return rows.map(row => [dot(row, across), dot(row, above), dot(row, ahead)]);
  }

  /** Where the photo is on the page, in CSS pixels, also where it reaches out of it. */
  function spread(f, key) {
    const [a, b] = [0, 1].map(corner => {
      const dir = photoPoint(placeOf(key), corner, corner),
        z = dot(dir, f.fwd),
        [x, y] = [((dot(dir, f.right) / z) * f.zoom) / f.aspect + f.view.uShift[0], (dot(dir, f.up) / z) * f.zoom + f.view.uShift[1]];
      return z > 0 ? [((x + 1) * f.px.w) / 2 / f.px.ratio, ((1 - y) * f.px.h) / 2 / f.px.ratio] : null;
    });
    return a && b && { left: a[0], top: a[1], right: b[0], bottom: b[1] };
  }

  function dropSheet() {
    if (!sheet) return;
    gl.deleteTexture(sheet.map);
    gl.deleteFramebuffer(sheet.frame);
    sheet = null;
  }
  function sheetFor(w, h) {
    if (sheet?.w === w && sheet.h === h) return sheet;
    dropSheet();
    sheet = { w, h, map: gl.createTexture(), frame: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, sheet.map);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const what of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, what, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet.map, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return sheet;
  }
  /** The full-size photo, as far as it is here, up to the line. `wide` is how wide the photo looks, in the screen's own dots. Null if our copy is as good. */
  function fullSize(f, key, wide, line) {
    if (wide < CLOSER * SIGHTS[key].w || line <= 0) {
      dropSheet();
      return null;
    }
    const { map, frame } = sheetFor(f.px.w, f.px.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    sky.enlarge(f, { ...placeOf(key), tel: 'h', id: SIGHTS[key].photo }, { wide, fade: 1, flying: false, until: (2 * line) / f.px.w - 1 });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return map;
  }

  const layer = {
    /**
     * What to look at, for how many seconds both have looked, and whether one comes from the light: { key, seconds, light, cut, field, names }. `cut` is how far the line is from the left of what can be
     * seen of the photo, from 0 to 1, and `field` how high the picture is, in degrees, when one stands so close that the photo fills the view. `names` has what is written on both sides, each time
     * with what can be left out, and how much of the page is covered at its `top`. `once` is for a clip, where nothing fades in. Null if there is nothing to look at.
     */
    show: null,
    load,
    ready: key => kept.has(key),
    /** What is known about one of them: see tools/make-eyes.py. Null until that is here. */
    about: key => about?.[key] ?? null,
    get busy() {
      return was > 0 && was < 1;
    },
    /** The part of the photo that is on the page and not under the card, in CSS pixels, and where the line is in it: { left, right, top, bottom, line }. Null if there is none. */
    box(f = last?.f) {
      const all = f && last ? spread(f, last.key) : null;
      if (!all) return null;
      const [left, right] = [Math.max(0, all.left), Math.min((f.px.w / f.px.ratio) * (1 - f.cover.right), all.right)];
      return right > left ? { ...all, left, right, line: lerp(left, right, last.cut) } : null;
    },
    prepare(f, flying) {
      const { show } = layer,
        now = moment(),
        same = last?.key === show?.key,
        open = !!show && kept.has(show.key) && (same || was === 0) && (!flying || (same && was > 0)); // on the way here one sees the usual sky
      was = f.calm || show?.once ? +open : clamp(was + ((open ? 1 : -1) * Math.min(100, now - since)) / FADES);
      since = now;
      f.eyes = was;
      if (!was) dropSheet();
      if (was && (open || !last)) last = { ...show };
      if (!last) return;
      last.f = f;
      const it = placeOf(last.key);
      if (angle(f.fwd, photoCentre(it)) * DEG > f.reach + Math.hypot(it.sw, it.sh)) f.eyes = was = 0; // the camera has turned away from it
    },
    draw(f) {
      const { key, seconds, light, field, names } = last,
        { it, stars, levels, wide, photo, light: map, each } = kept.get(key),
        { ratio } = f.px,
        { day, hue } = SIGHTS[key],
        all = spread(f, key),
        across = all.right - all.left,
        // Whoever comes closer sees all of it larger, but not brighter.
        closer = Math.tan((field * RAD) / 2) / Math.tan((f.fov * RAD) / 2),
        n = 2 ** Math.max(3, Math.floor(Math.log2(across / DOT))),
        count = (each * seconds) / ((n * n * it.h) / it.w) / it.shown,
        veil = inTheWay(seconds, light),
        falls = Math.min(1, seconds / KEEPS),
        box = layer.box(f),
        line = (box?.line ?? 0) * ratio,
        big = fullSize(f, key, across * ratio, line);
      paint.draw({
        uOnto: onto(f, key),
        uPhoto: photo,
        uBig: big ?? photo,
        uCloser: big ? 1 : 0,
        uLight: map,
        uLevels: levels,
        uLine: line,
        uEdge: names === null ? 0 : LINE * ratio,
        uFade: was,
        uSpan: (FILLS * closer) / wide,
        uFalls: falls,
        uVeil: veil,
        uDay: day,
        uHue: hue,
        uSharp: Math.max(0, Math.log2(it.w / (across * ratio))),
        uCells: [n, (n * it.h) / it.w, 2 * n, (2 * n * it.h) / it.w],
        uCount: [count, count / 4],
        uFiner: smooth(1.7, 2.4, across / n),
      });
      // Its stars, each as far above what can just be seen there as it is above the faintest ones on the usual sky here.
      const points = stars
        .map(({ dir, mag, behind }) => ({ dir, mag: JUST + mag - 2.5 * Math.log10(falls) - 5 * Math.log10(closer) - Math.max(faintest(behind * day + veil[0]), faintest(behind + veil[1])) }))
        .filter(({ mag }) => mag < JUST + 0.4);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.ceil(line), 0, Math.max(0, f.px.w - Math.ceil(line)), f.px.h);
      const how = { uPx: ratio * clamp(f.px.h / ratio / 900, 0.7, 1.3), uZoom: 0, uFade: was, uTwinkle: 0, uBall: f.hide };
      for (let i = 0; i < points.length; i += 160) draw.drawMoving(f.view, points.slice(i, i + 160).flatMap(({ dir, mag }) => [...dir, ...STAR, mag]), how);
      gl.disable(gl.SCISSOR_TEST);
      if (names && box) {
        const y = Math.max(box.top, names.top) + 30,
          text = (name, [long, more], wide) => `${name}\n${long}${wide > ROOM ? more : ''}`;
        f.label({ id: 'half:hubble', x: box.line - BESIDE, y, text: text('Hubble', names.hubble, box.line - box.left), kind: 'half', rank: 40, fade: was, sides: [' flip'], sure: true });
        f.label({ id: 'half:eyes', x: box.line + BESIDE, y, text: text('Your eyes', names.eyes, box.right - box.line), kind: 'half', rank: 40, fade: was, sides: [''], sure: true });
      }
    },
  };
  return layer;
}
