// The sky beyond: the Milky Way, the stars and the constellations and, when you lean in, the photographs astronomers took.
import { skyTiles, photoCentre, inPhoto } from '../gl/tiles.js';
import { RAD, DEG, add, mul, dot, cross, unit, clamp, lerp, smooth, fromSky, angle } from '../math.js';
import { lineBatch } from './frame.js';
import { photoUrl } from '../photos.js';
import { LY, STEP, starColor } from '../stars.js';

/** What people look for first gets its name at any zoom, the next lot once we lean in a little, and the rest closer still. */
const FIRST =
    'M31,M33,M42,M45,M44,M13,M8,M24,LMC,SMC,NGC 104,NGC 5139,NGC 3372,NGC 7000,NGC 869,Mel 111,IC 2602,C 99'.split(','),
  NEXT =
    'M1,M2,M3,M4,M5,M6,M7,M11,M15,M16,M17,M20,M22,M27,M35,M37,M41,M46,M51,M57,M63,M64,M66,M67,M74,M77,M78,M81,M82,M83,M87,M92,M94,M97,M101,M104,M106,NGC 253,NGC 281,NGC 884,NGC 891,NGC 1499,NGC 2070,NGC 2237,NGC 2244,NGC 2264,NGC 4565,NGC 4755,NGC 5128,NGC 6543,NGC 6888,NGC 6960,NGC 6992,NGC 7293,NGC 7331,NGC 7635,IC 434,IC 1396,IC 1805,IC 1848,IC 5070,B 33,B 78,Mel 20,Mel 25'.split(
      ',',
    ),
  CLOSER = [Infinity, 40, 20, 9]; // the widest view, in degrees, in which each lot is named
const STILL = [0, 0, 0],
  NOTHING = new Float32Array(8);
const levelOf = ([, code, , , , size, mag]) =>
  FIRST.includes(code) ? 0 : NEXT.includes(code) ? 1 : size > 25 || (mag && mag < 7.5) ? 2 : 3;

/**
 * Two stars that circle each other are listed at slightly different distances, which would put them light-weeks apart. This gives them the
 * same one, and moves the fainter one aside if the list has them in the very same place.
 */
function pairUp(stars) {
  const near = stars.filter(s => s.ly && s.ly < 100).sort((a, b) => a.dec - b.dec),
    tight = Math.cos(0.2 * RAD);
  near.forEach((a, n) => {
    for (let m = n + 1; m < near.length && near[m].dec - a.dec < 0.2; m++) {
      const b = near[m];
      if (dot(a.dir, b.dir) < tight || Math.abs(a.ly / b.ly - 1) > 0.05) continue;
      const [first, second] = a.mag <= b.mag ? [a, b] : [b, a],
        step = 15 / 63241 / first.ly; // fifteen times as far as the Earth is from the Sun
      second.ly = first.ly;
      if (angle(first.dir, second.dir) < step / 4) second.dir = unit(add(first.dir, mul(unit(cross(first.dir, [0.3, 0.5, 0.8])), step)));
    }
  });
}

export function skyLayer(studio) {
  const { draw } = studio,
    tiles = skyTiles(studio.gl, studio.pieces);
  let field = null,
    places = null; // six numbers a star: where it is in space, in light-years from the Sun, and how it moves in a year
  /** Put all we know of the stars on the graphics card. */
  function shine() {
    const { stars } = layer,
      data = new Float32Array(stars.length * 11);
    places = new Float64Array(stars.length * 6);
    stars.forEach((s, i) => {
      const way = s.way ?? STILL;
      data.set([...s.dir, ...s.color, s.mag, s.ly ?? 0, ...way], i * 11);
      places.set([...mul(s.dir, s.ly ?? NaN), ...way], i * 6);
    });
    field = draw.stars(data, field);
    studio.touch();
  }
  const layer = {
    stars: null,
    names: null,
    /** Letters and numbers of stars that have no name: [star, text]. */
    letters: [],
    constellations: null,
    /** Nebulae, clusters and galaxies. */
    things: null,
    photos: [],
    survey: 'visible',
    lines: true,
    /** Something to point out, like where Webb is looking: { dir, text }. */
    aim: null,
    /** How many years from now it is, as far as the stars are concerned. */
    years: 0,
    /** What goes over the stars and under their names. See mine.js. */
    over: null,
    /** The lines of a constellation, with the number of the star at each corner. See among.js. */
    cornersOf: null,
    /** Eight bytes a star: right ascension, declination, brightness, color. */
    setStars(buffer) {
      const v = new DataView(buffer);
      layer.stars = Array.from({ length: buffer.byteLength / 8 }, (_, i) => {
        const o = i * 8,
          ra = (v.getUint16(o, true) / 65535) * 360,
          dec = (v.getInt16(o + 2, true) / 32767) * 90;
        const red = v.getInt16(o + 6, true) / 1000;
        return { ra, dec, mag: v.getInt16(o + 4, true) / 1000, dir: fromSky(ra, dec), red, color: starColor(red) };
      });
      shine();
    },
    /**
     * What makes the sky deep: how far each star is (`far` says it in light-years), how it moves (starmoves.bin, or null), and the faint ones
     * that are only here because they are near us (neighbors.json). Those come after all the others.
     */
    setDepth(far, near, moves) {
      const { stars } = layer;
      stars.forEach((s, i) => (s.ly = far(i)));
      for (const [, ra, dec, ly, mag, red] of near) stars.push({ ra, dec, mag, dir: fromSky(ra, dec), red, color: starColor(red), ly });
      stars.forEach((s, i) => (s.way = moves ? [0, 1, 2].map(k => moves[i * 3 + k] * STEP) : STILL));
      pairUp(stars);
      shine();
    },
    /** Where a star is in space, in light-years from the Sun. Null if we don't know how far it is. */
    at(i, years = layer.years) {
      const o = i * 6,
        p = places && [places[o] + places[o + 3] * years, places[o + 1] + places[o + 4] * years, places[o + 2] + places[o + 5] * years];
      return p && Number.isFinite(p[0]) ? p : null;
    },
    /** How it moves, in light-years a year. */
    wayOf: i => [...places.subarray(i * 6 + 3, i * 6 + 6)],
    /** The stars no more than `most` light-years from a place, nearest first: [star, how far]. Quick enough to ask in every picture. */
    near(p, most, years = layer.years) {
      const found = [],
        n = places?.length ?? 0;
      for (let o = 0; o < n; o += 6) {
        const x = places[o] + places[o + 3] * years - p[0],
          y = places[o + 1] + places[o + 4] * years - p[1],
          z = places[o + 2] + places[o + 5] * years - p[2],
          d = x * x + y * y + z * z;
        if (d < most * most) found.push([o / 6, Math.sqrt(d)]);
      }
      return found.sort((a, b) => a[1] - b[1]);
    },
    setConstellations(list) {
      const pairs = l => Array.from({ length: l.length / 2 }, (_, i) => fromSky(l[i * 2], l[i * 2 + 1]));
      layer.constellations = list.map(c => ({ ...c, dir: fromSky(c.ra, c.dec), rays: c.lines.map(pairs) }));
      studio.touch();
    },
    /** `list` is objects.json. */
    setThings(list) {
      layer.things = list.map((row, i) => ({
        i,
        name: row[0],
        dir: fromSky(row[3], row[4]),
        size: row[5],
        mag: row[6] ?? 9,
        level: levelOf(row),
      }));
      studio.touch();
    },
    setPhotos(list) {
      for (const p of list) if (p.ra !== undefined) p.dir = photoCentre(p);
      layer.photos = list;
      studio.touch();
    },

    /** `chosen` is the photo or the spot being looked at. `to` is where we are flying, if we are: { dir, fov }. */
    /** A photo of ESA's as sharp as the screen can show it, into whatever is being drawn: see gl/tiles.js. */
    enlarge: (f, p, how) => tiles.enlarge(f.view, f, p, how),
    draw(f, chosen, to) {
      const { sky, fov, view } = f,
        open = chosen?.photo,
        lean = leanOf(f),
        [overhead, eclipsed] = f.air.uLit,
        awake = f.sunless?.glow ?? 1, // how well eyes see faint light yet, after the Sun has gone out
        photo = eclipsed || f.watch ? 0 : smooth(34, 15, fov) * sky * (1 - 0.9 * f.daylight * f.ground) * awake,
        // Darker as we lean in, to match the photographs that take over from it.
        dim = (1 - f.deep) * lerp(0.24, 0.95 * lerp(1, 0.4, smooth(36, 12, fov)), sky) * f.exposure ** 1.6 * (1 - 0.8 * f.glare) * (f.watch ? smooth(4, 18, fov) : 1) * awake * (f.sky ? lerp(1, 0.25, f.spotted?.soft ?? 0) : 1); // through a telescope at a rocket, there is only a blur of it
      if (photo < 1 || tiles.sharp < 0.97)
        studio.backdrop.draw(f, { dim, fade: 1, sun: f.sun, zenith: [...f.zenith, f.ground], air: f.air, dark: f.sunless?.balls });
      const near = open ? smooth(0.12, 0.5, open.sw / fov) : 0; // how much of the view the open photo fills
      if (photo > 0 || to)
        tiles.draw(view, f, {
          fov,
          reach: f.reach,
          h: f.px.h / f.grain,
          survey: layer.survey,
          gain: lerp(1.1, 0.7, near),
          calm: lerp(0.35, 3, near), // the photo should stand out from what is around it
          fade: photo,
          to,
        });
      if (open || (sky > 0 && fov < 60 && !f.quiet))
        drawPhotos(f, open, sky * awake * (open ? smooth(60, 30, fov) : smooth(30, 20, fov) * (1 - smooth(0.1, 0.5, f.daylight * f.ground))), !!to); // by day they would be black patches
      if (field) {
        const px = f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3),
          fade = (1 - photo * tiles.sharp) * lerp(0.85, 1, sky) * (1 - smooth(0.55, 1, f.daylight)) * (1 - 0.75 * (f.exo?.map ?? 0) * (1 - (f.next ?? 0))) * (1 - 0.6 * f.crowd) * (1 - 0.5 * f.disc * (f.spotted?.disc?.dims ?? 0)) * (1 - f.deep) * smooth(1.25, 1.05, f.glare); // on the map of planets, stars without any make way, and so do all of them among the comets. Next to a rocket that is still in the air by day, there are none
        draw.drawStars(view, field, {
          uPx: px,
          // The brightest come first. Around a dark Sun a telescope finds more of them, like the ones that proved Einstein right.
          uZoom: lean * 0.55 + sky * 0.3 - (f.sunless?.dazzled ?? 0) - f.daylight * 5 - f.moonlight * f.ground * 1.5 - f.glare * 3 - (1 - f.exposure) * 5 + (eclipsed ? 2.4 * smooth(0.25, 0.05, overhead) * smooth(20, 6, fov) : 0),
          uFade: fade,
          uTwinkle: f.calm ? 0 : f.ground,
          uBall: f.hideStars,
          uEye: mul(f.eye, 1 / LY),
          uYears: layer.years,
          ...f.starry,
        });
      }
      layer.over?.(f);
      if (sky > 0.3 && !(f.blank > 0.98)) nameThings(f, lean, chosen?.spot);
    },
    /** Only the stars, for a layer that shows the sky in its own way. */
    drawStars(f, u) {
      if (field) draw.drawStars(f.view, field, { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uTwinkle: 0, uBall: NOTHING, uEye: [0, 0, 0], uYears: 0, uFaint: [0, 0], ...u });
    },
    /** What is at this point of the picture: { star } or { thing }, or null. */
    pick(f, x, y, reach) {
      const faintest = 4 + leanOf(f) * 1.4, // a wide view has more stars than anyone could aim at
        edge = Math.cos(Math.min(3, f.reach * RAD));
      let best = null,
        least = 1;
      const consider = (found, score) => {
        if (score < least) [best, least] = [found, score];
      };
      const off = dir => {
        const at = dot(dir, f.fwd) > edge && !f.behindHills(dir) && f.screen(dir);
        return at ? Math.hypot(at.x - x, at.y - y) : Infinity;
      };
      for (const [i, star] of (layer.stars ?? []).entries()) {
        if (star.mag > faintest) break; // the brightest come first
        const d = off(star.dir);
        if (d < reach) consider({ star: i }, (d / reach) * 0.7 + clamp((star.mag - faintest + 3) / 3) * 0.25);
      }
      for (const t of layer.things ?? []) {
        const r = widthOn(f, t) / 2;
        if ((f.fov > CLOSER[t.level] && r < 12) || (f.ground && t.level) || r > f.px.h / f.px.ratio) continue;
        const d = off(t.dir);
        if (d < reach) consider({ thing: t.i }, (d / reach) * 0.7 + 0.1);
        else if (d < r) consider({ thing: t.i }, 0.6 + (d / r) * 0.3 + (r / f.px.h) * 0.1); // the smaller one, if there are two
      }
      return best;
    },
    /** Where a star or a thing is on the screen now, with its radius. Null if it can't be seen. */
    spotOf(f, { star, thing }) {
      const t = thing === undefined ? layer.stars[star] : layer.things[thing],
        at = f.screen(t.dir);
      return at && { ...at, size: thing === undefined ? 0 : widthOn(f, t) / 2 };
    },
  };
  /** How far we have leaned in, in steps of two. */
  const leanOf = f => Math.max(0, Math.log2(45 / f.fov));
  /** How wide a thing looks, in CSS pixels. */
  const widthOn = (f, t) => ((t.size / 60 / f.fov) * f.px.h) / f.px.ratio;

  /** Which way a star is by then: in other years, it has moved. */
  const wayTo = (i, dir) => {
    const p = layer.years && i >= 0 && layer.at(i);
    return p ? unit(p) : dir;
  };
  /** `spot` is what is open in the card. */
  function nameThings(f, lean, spot) {
    const { fov } = f,
      sky = f.sky * (1 - (f.blank ?? 0)),
      clear = (1 - smooth(0.3, 0.75, f.daylight)) * smooth(0.6, 1, f.exposure) * smooth(3, 0.8, f.sunless?.dazzled ?? 0);
    if (layer.constellations && layer.lines && fov > 6 && clear > 0 && !f.quiet) {
      const strength = sky * smooth(6, 18, fov) * clear * f.hush,
        lines = lineBatch(f.px.ratio),
        reach = Math.cos(Math.min(3, f.reach * RAD + 0.5));
      const chosen = layer.constellations[spot?.con]?.id;
      for (const [i, c] of layer.constellations.entries()) {
        if (dot(c.dir, f.fwd) < reach) continue;
        const on = c.id === chosen; // the Serpent is in two pieces
        for (const ray of layer.years ? layer.cornersOf(i).map(ray => ray.map(p => wayTo(p.i, p.dir))) : c.rays) lines.path(ray, [0.8, 0.88, 1, (on ? 0.8 : 0.26) * strength], { width: on ? 1.5 : 1 });
        const at = f.screen(c.dir);
        if (at && fov < 100 && !f.behindHills(c.dir) && !f.hidden(c.dir, true))
          f.label({
            id: 'con' + i,
            ...at,
            text: c.en,
            kind: on ? 'constellation chosen' : 'constellation',
            rank: on ? 12 : 1 + (4 - c.rank) * 0.1,
            fade: strength * (on ? 1 : 0.8),
            act: { con: i },
          });
      }
      draw.drawLines(f, lines.list);
    }
    const large = f.large && f.screen(f.large.dir), // names next to something large in the sky would lie across it
      clearOf = large && f.pixels(Math.sin(f.large.size), 1) + 90;
    const place = (dir, label) => {
      const at = dot(dir, f.fwd) > 0.3 && !f.behindHills(dir) && !f.hidden(dir, true) && f.screen(dir);
      if (at && !(large && Math.hypot(at.x - large.x, at.y - large.y) < clearOf)) f.label({ ...at, fade: sky * clear, ...label });
    };
    const nameStar = ([i, text], faintest, rank) => {
      const star = layer.stars[i];
      if (star?.mag < faintest && i !== spot?.star && i !== f.burst?.skip)
        place(wayTo(i, star.dir), { id: 'star' + i, text, kind: 'star', rank: rank - star.mag * 0.2, act: { star: i } });
    };
    if (layer.names && layer.stars && fov > 3 && clear > 0) {
      for (const name of layer.names) nameStar(name, f.quiet ? 1.5 : (f.named ?? 1.3) + lean * 1.1, 3);
      if (fov < 16 && !f.quiet) for (const letter of layer.letters) nameStar(letter, 2 + lean * 1.1, 2);
    }
    if (clear > 0 && !f.quiet && !layer.years)
      for (const t of layer.things ?? []) {
        const wide = widthOn(f, t);
        if (fov > CLOSER[t.level] || (f.ground && (t.level || t.mag > 4.6)) || wide > 260 || t.i === spot?.thing) continue;
        place(t.dir, {
          id: 'thing' + t.i,
          text: t.name,
          kind: 'thing',
          rank: 2.5 - t.level * 0.25 - t.mag * 0.02,
          fade: sky * clear * smooth(260, 160, wide),
          act: { thing: t.i },
        });
      }
    if (spot && !spot.key && spot.con === undefined) {
      // A ring around what is open, unless it is big enough to see for itself.
      const wide = widthOn(f, { size: spot.size ?? 0 });
      place(spot.dir, { id: 'found', text: spot.name, kind: 'found', rank: 17, fade: sky * smooth(150, 70, wide) });
    }
    if (layer.aim && !f.ground && !f.quiet) {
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
  function drawPhotos(f, open, fade, flying) {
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
      .filter(s => s.p === open || (s.wide > 34 && s.wide < Math.max(h * 14, (s.p.w * 4) / f.px.ratio) && !inTheWay(s.p)))
      .sort((a, b) => (a.p === open) - (b.p === open) || b.p.sw - a.p.sw)
      .slice(-46);
    // The ones worth showing at full size: the open one or, if none is, the top two under the middle of the view.
    const within = (p, dir) => inPhoto(p, dir)?.every(x => x > 0 && x < 1),
      close = show.filter(s => s.wide * f.px.ratio > 1100 && (open ? s.p === open : within(s.p, f.fwd))).slice(-2);
    if (fade > 0 || open)
      for (const s of show) {
        const { p, wide, off } = s;
        const draw = (size, rank) =>
          tiles.photo(f.view, f, p, photoUrl(p, size), fade * (p === open || !open ? 1 : 0.8), rank);
        // The small one is probably here already, because it was in the card. Fly toward that while the big one loads.
        if (p === open || wide <= 420) draw('thumb300y', p === open ? 10 : 4 - off / reach);
        if (p === open || wide > 420) draw('screen', p === open ? 9 : 4 - off / reach);
        if (close.includes(s)) tiles.enlarge(f.view, f, p, { wide: wide * f.px.ratio, fade, flying });
      }
    if (f.fov > 45 || f.ground) return;
    let n = 0;
    for (const { p, wide } of seen.sort((a, b) => b.p.sw - a.p.sw)) {
      if (n >= 60) break;
      if (wide > 90 || (f.fov > 12 && p.sw < 0.06) || (open && within(open, p.dir))) continue;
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
