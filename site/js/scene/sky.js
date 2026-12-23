// The sky beyond: the Milky Way, the stars and the constellations and, when you lean in, the photographs astronomers took.
import { skyTiles, photoCentre } from '../gl/tiles.js';
import { RAD, DEG, dot, clamp, lerp, smooth, mix, fromSky, angle } from '../math.js';
import { lineBatch } from './frame.js';
import { photoUrl } from '../photos.js';

/** A star's color, from blue-white to orange. */
function starColor(blueToRed) {
  const t = clamp((blueToRed + 0.3) / 1.9),
    cold = [0.72, 0.84, 1],
    white = [1, 0.97, 0.88],
    warm = [1, 0.74, 0.42];
  return t < 0.35 ? mix(cold, white, t / 0.35) : mix(white, warm, (t - 0.35) / 0.65);
}

export function skyLayer(studio) {
  const { draw } = studio,
    tiles = skyTiles(studio.gl, { changed: studio.touch });
  let field = null,
    waiting = 0;
  const layer = {
    stars: null,
    names: null,
    constellations: null,
    photos: [],
    survey: 'visible',
    lines: true,
    /** Something to point out, like where Webb is looking: { dir, text }. */
    aim: null,
    get waiting() {
      return waiting;
    },
    /** Eight bytes a star: right ascension, declination, brightness, color. */
    setStars(buffer) {
      const v = new DataView(buffer),
        n = buffer.byteLength / 8,
        data = new Float32Array(n * 7);
      layer.stars = Array.from({ length: n }, (_, i) => {
        const o = i * 8,
          ra = (v.getUint16(o, true) / 65535) * 360,
          dec = (v.getInt16(o + 2, true) / 32767) * 90,
          mag = v.getInt16(o + 4, true) / 1000,
          dir = fromSky(ra, dec);
        data.set([...dir, ...starColor(v.getInt16(o + 6, true) / 1000), mag], i * 7);
        return { ra, dec, mag, dir };
      });
      field = draw.stars(data);
      studio.touch();
    },
    setConstellations(list) {
      const pairs = l => Array.from({ length: l.length / 2 }, (_, i) => fromSky(l[i * 2], l[i * 2 + 1]));
      layer.constellations = list.map(c => ({ ...c, dir: fromSky(c.ra, c.dec), rays: c.lines.map(pairs) }));
      studio.touch();
    },
    setPhotos(list) {
      for (const p of list) if (p.ra !== undefined) p.dir = photoCentre(p);
      layer.photos = list;
      studio.touch();
    },

    /** `open` is the photo being looked at. `to` is where we are flying, if we are: { dir, fov }. */
    draw(f, open, to) {
      const { sky, fov, view } = f,
        lean = Math.max(0, Math.log2(45 / fov)), // how far we have leaned in
        photo = smooth(34, 15, fov) * sky * (1 - 0.9 * f.daylight * f.ground),
        // Darker as we lean in, to match the photographs that take over from it.
        dim = lerp(0.24, 0.95 * lerp(1, 0.4, smooth(36, 12, fov)), sky) * f.exposure ** 1.6;
      if (photo < 1 || tiles.sharp < 0.97)
        studio.backdrop.draw(f, { dim, fade: 1, sun: f.sun, zenith: [...f.zenith, f.ground] });
      let loading = 0;
      const near = open ? smooth(0.12, 0.5, open.sw / fov) : 0; // how much of the view the open photo fills
      if (photo > 0 || to)
        loading = tiles.draw(view, f, {
          fov,
          reach: f.reach,
          h: f.px.h,
          survey: layer.survey,
          gain: lerp(1.1, 0.7, near),
          calm: lerp(0.35, 3, near), // the photo should stand out from what is around it
          fade: photo,
          to,
        });
      if (open || (sky > 0 && fov < 60))
        drawPhotos(f, open, sky * (open ? smooth(60, 30, fov) : smooth(30, 20, fov)));
      if (field) {
        const px = f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3),
          fade = (1 - photo * tiles.sharp) * lerp(0.85, 1, sky) * (1 - smooth(0.55, 1, f.daylight));
        draw.drawStars(view, field, {
          uPx: px,
          uZoom: lean * 0.55 + sky * 0.3 - f.daylight * 5 - (1 - f.exposure) * 5, // the brightest come first
          uFade: fade,
          uTwinkle: f.calm ? 0 : f.ground,
          uBall: f.hide,
        });
      }
      if (sky > 0.3) nameThings(f, lean);
      waiting = loading;
    },
    /** Fetch the pictures this frame asked for. */
    fetch() {
      waiting += tiles.pump();
    },
  };

  function nameThings(f, lean) {
    const { sky, fov } = f,
      clear = (1 - smooth(0.3, 0.9, f.daylight)) * smooth(0.6, 1, f.exposure);
    if (layer.constellations && layer.lines && fov > 6 && clear > 0) {
      const strength = sky * smooth(6, 18, fov) * clear,
        lines = lineBatch(f.px.ratio),
        reach = Math.cos(Math.min(3, f.reach * RAD + 0.5));
      for (const c of layer.constellations) {
        if (dot(c.dir, f.fwd) < reach) continue;
        for (const ray of c.rays) lines.path(ray, [0.8, 0.88, 1, 0.26 * strength]);
        const at = f.screen(c.dir);
        if (at && fov < 100 && !f.behindHills(c.dir))
          f.label({
            id: 'con' + c.id,
            ...at,
            text: c.en,
            kind: 'constellation',
            rank: 1 + (4 - c.rank) * 0.1,
            fade: strength * 0.8,
          });
      }
      draw.drawLines(f, lines.list);
    }
    if (layer.names && layer.stars && fov > 3 && clear > 0)
      for (const [i, name] of layer.names) {
        const star = layer.stars[i];
        if (!star || star.mag > 1.3 + lean * 1.1 || dot(star.dir, f.fwd) < 0.3 || f.behindHills(star.dir))
          continue;
        const at = f.screen(star.dir),
          act = { sky: { ra: star.ra, dec: star.dec } };
        if (at)
          f.label({
            id: 'star' + i,
            ...at,
            text: name,
            kind: 'star',
            rank: 3 - star.mag * 0.2,
            fade: sky * clear,
            act,
          });
      }
    if (layer.aim && !f.ground) {
      const at = f.screen(layer.aim.dir);
      if (at)
        f.label({
          id: 'aim',
          ...at,
          text: layer.aim.text,
          kind: 'aim',
          rank: 15,
          fade: sky,
          act: { aim: true },
        });
    }
  }

  /** Webb and Hubble pictures, pinned where they were taken. Big ones first, so small sharp ones land on top. */
  function drawPhotos(f, open, fade) {
    const { reach } = f,
      h = f.px.h / f.px.ratio,
      seen = [];
    for (const p of layer.photos) {
      if (!p.dir) continue;
      const off = Math.acos(clamp(dot(p.dir, f.fwd), -1, 1)) * DEG;
      if (off <= reach + p.sw || p === open) seen.push({ p, off, wide: (p.sw / f.fov) * h });
    }
    /** When one is open, others of the same place and size would only get in the way. */
    const inTheWay = p =>
      open &&
      p !== open &&
      p.sw < open.sw * 2.2 &&
      p.sw > open.sw * 0.3 &&
      angle(p.dir, open.dir) * DEG < open.sw * 0.75;
    const show = seen
      .filter(s => s.p === open || (s.wide > 34 && s.wide < h * 14 && !inTheWay(s.p)))
      .sort((a, b) => (a.p === open) - (b.p === open) || b.p.sw - a.p.sw)
      .slice(-46);
    if (fade > 0 || open)
      for (const { p, wide, off } of show) {
        const draw = (size, rank) =>
          tiles.photo(f.view, f, p, photoUrl(p, size), fade * (p === open || !open ? 1 : 0.8), rank);
        // The small one is probably here already, because it was in the card. Fly toward that while the big one loads.
        if (p === open || wide <= 420) draw('thumb300y', p === open ? 10 : 4 - off / reach);
        if (p === open || wide > 420) draw('screen', p === open ? 9 : 4 - off / reach);
      }
    if (f.fov > 45 || f.ground) return;
    let n = 0;
    for (const { p, wide } of seen.sort((a, b) => b.p.sw - a.p.sw)) {
      if (n >= 60) break;
      if (wide > 90 || (f.fov > 12 && p.sw < 0.06)) continue;
      const at = f.screen(p.dir);
      if (!at) continue;
      n++;
      f.label({
        id: `photo${p.tel}${p.id}`,
        ...at,
        text: '',
        kind: p.tel === 'w' ? 'photo webb' : 'photo hubble',
        rank: 0.2 + p.sw,
        fade: f.sky * smooth(45, 25, f.fov),
        act: { photo: p },
      });
    }
  }
  return layer;
}
