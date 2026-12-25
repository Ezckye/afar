// The galaxies around us, each of them where it is, and our own one from outside. Lengths in here are in millions of light-years, along the axes of
// astro.js, and measured from the Sun.
import { UPS } from '../camera.js';
import { earth } from '../astro.js';
import { LY } from '../stars.js';
import { EDGE, lying } from '../galaxies.js';
import { add, clamp, cross, dot, fromSky, len, lerp, mul, smooth, spin, sub, unit } from '../math.js';
import { num } from '../words.js';
import { OUT, goOn, portraitOf } from '../portraits.js';
import { photoUrl } from '../photos.js';
import { picture, sheetOf, texture } from '../gl/core.js';
import { crowd } from '../gl/crowd.js';
import { REACH, milkyway } from '../gl/milkyway.js';
import { portraits } from '../gl/portrait.js';
import { spirals } from '../gl/spirals.js';
import { lineBatch, stepsAt } from './frame.js';
import { moment } from '../moment.js';

/** A million light-years, in km. */
export const MLY = 1e6 * LY;
/** A kiloparsec, which is what our own Galaxy is measured in. */
const KPC = 3261.5638e-6,
  /** Toward the middle of our Galaxy, toward where we are going around it, and to its north. The Sun is so many kiloparsecs from the middle. */
  INWARD = [-0.0548755604162154, -0.873437090234885, -0.4838350155487132],
  ONWARD = [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
  SUN = 8.15,
  /** From how many light-years away from the Sun we begin to see it from outside, and from where on we see nothing else. */
  LEAVING = [2500, 22000].map(Math.log);
export const NORTH = [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669],
  MIDDLE = mul(INWARD, SUN * KPC);
/** Rings around us to tell how far things are. */
const RINGS = [];
for (let r = 0.05; r < 3e4; r *= 10) for (const n of [1, 2, 4]) RINGS.push(r * n);
const short = x => num(x) === '0' || x >= 9.95 ? num(x) : String(Number(x.toPrecision(2)));
export const farAway = mly => (mly < 0.9995 ? `${num(Number((mly * 1e6).toPrecision(3)))} light-years` : mly < 999.5 ? `${short(mly)} million light-years` : `${short(mly / 1000)} billion light-years`);
/** From blue to red, as in gl/crowd.js. */
const hueOf = x => (x < 0.5 ? [0, 1, 2].map(i => lerp([0.3, 0.66, 1][i], [0.92, 0.95, 0.98][i], x * 2)) : [0, 1, 2].map(i => lerp([0.92, 0.95, 0.98][i], [1, 0.68, 0.3][i], x * 2 - 1)));
const PALE = [0.8, 0.88, 1],
  EMBER = [1, 0.62, 0.36];

/** How blue or red each kind of galaxy is, from 0 to 255. In the order of KINDS in galaxies.js. */
const HUES = [165, 238, 222, 178, 128, 88, 62, 48, 118, 214, 70, 238],
  /** Which of the drawings each of them gets. Below 0: none, but a ball, and -2 a faint one. See tools/make-spirals.py */
  DRAWN = [0, -1, 0, 1, 2, 3, 6, 7, 6, -2, 7, -1],
  BARRED = 4,
  /** How much of a ball there is in the middle of it, next to its disk. */
  BULGE = [0.4, 0, 0.6, 0.5, 0.3, 0.16, 0.08, 0.02, 0.1, 0, 0.02, 0],
  /** How much dust and how many young stars. */
  YOUNG = [0.4, 0, 0.35, 0.8, 1, 1, 1, 1, 1, 1, 1, 0],
  GLOBULAR = 11;
/** Those of which it is known which side of them is nearer to us, by their first name. Andromeda leans toward us with its northwestern side. */
const TIPPED = { Andromeda: true },
  /** Those that get their names even when we rush past. */
  FIRST = new Set(['Andromeda', 'Triangulum']),
  /** How large one has to be before its photo takes the place of the drawing, in pixels from its middle to its rim, and how many can be there at once. */
  ENOUGH = 42,
  AT_ONCE = 4;

/**
 * How far the middle of the picture has moved on from one thing to a farther one around which it goes, from 0 to 1. `x` is how far away we look from, next
 * to how far those two are apart. On the way neither of them leaves the picture.
 */
export const onward = x => 1 - Math.exp(-((x / 3) ** 1.6));

/** Whether one on the map would stand in the way of the two that are drawn instead: next to them, or at the same place in our sky. */
const covered = ({ at, size, here }, to) => len(sub(to, at)) < size || (!here && len(cross(to, at)) < (size / len(at)) * dot(to, at));

export function galaxyLayer(studio) {
  const { gl, draw, bubble } = studio;
  let paint = null, // the painters, made when they are first needed
    maps = null, // the pictures of our own Galaxy, and the drawings of others
    loading = null, // a promise, once somebody has asked for them
    near = null, // see openNear in galaxies.js
    own = null, // the dots of those
    was = 0,
    settled = true,
    rushing = false,
    cut = 0, // how much of everything outside the slice has gone, from 0 to 1
    lit = 0, // how much the place that is open stands out
    spots = [], // the disks in the last picture: { i, x, y, size, away }
    faces = [], // those of them that have a photo: { i, o, to, px }, with `o` from the store in gl/pieces.js
    shown = null; // what the last picture was made with
  const sloan = [],
    lies = new Map(), // how those that we have been close to lie in space
    standing = new Map(); // and the axes that the camera goes around them with

  /** The pictures are only fetched by those who come out here. Whoever waits for them goes on when they are here, or can't be had. */
  const load = () => (loading ??= fetchThem());
  async function fetchThem() {
    const get = async (name, options) => texture(gl, await picture(`art/${name}.webp`), options);
    try {
      const [young, old, dust, sheet] = await Promise.all([get('milkyway-young'), get('milkyway-old', { gray: true }), get('milkyway-dust', { gray: true }), get('galaxies')]);
      maps = { young, old, dust, sheet };
      studio.touch();
    } catch {
      setTimeout(() => (loading = null), 5000);
    }
  }
  const painters = () => (paint ??= { way: milkyway(gl), dots: crowd(gl), disks: spirals(gl), faces: portraits(gl) });

  const layer = {
    /** The places with a name, as in about/galaxies.js, each with where it `at` is. */
    places: [],
    /** Names of galaxies: [number, text], the brightest first. */
    names: [],
    /** Only a slice of it all: { up, at, half }. `up` is what it is flat against, `at` how far along that it is, and `half` half of its thickness. */
    slice: null,
    /** What is open and stands out: a place, or one galaxy, { i, at, name, look, mag }. `i` is for the near ones, `look` the color of the others, from 0 to 255. */
    chosen: null,
    /** Whether rings and names are drawn. */
    plain: false,
    /** While the film runs, everything rushes past, and only what we wait for gets its name. */
    film: false,
    /** Which of the near ones have a photo that shows them well: see bestPhotos in portraits.js. */
    photos: new Map(),
    /**
     * Two that meet are drawn by scene/collide.js instead: { at, aim, size, axes, here }. Nothing else is drawn within `size` of that place, or behind and in front of
     * it as we see it, because the map may have the same two at a slightly other distance. If it is `here`, our own Galaxy is left out too. The camera knows it as "deep:pair".
     */
    guest: null,
    /** The number of one that we will go to soon, so that its photo is here by then. */
    ahead: null,
    /** How large one of them is in its photo, next to what the catalogs say, or null if we haven't read it yet. */
    sizeOf: i => lies.get(i)?.size ?? null,
    /** Whether the photo of one is on the screen, and not only the drawing. */
    pictured: i => faces.some(s => s.i === i && s.o.made),

    get near() {
      return near;
    },
    /** The parts of the great map that are here. */
    sloan,
    liesHow,
    /**
     * Take the disk of one of them for a floor, to go around over it: its axes, with the one that points up on our side of it. The camera knows them as
     * "deep:g12". They stay as they are until they are asked for again, or the view would jump when its photo has been read.
     */
    stand(i) {
      const { up, long } = liesHow(i),
        { ra, dec } = near.of(i),
        z = dot(up, fromSky(ra, dec)) > 0 ? mul(up, -1) : up,
        axes = { x: long, y: cross(z, long), z };
      standing.set(`deep:g${i}`, axes);
      return axes;
    },
    axes: name => (name === 'deep:pair' ? (layer.guest?.axes ?? null) : (standing.get(name) ?? null)),
    /** Get the pictures early, for somebody who is on the way out. */
    wake: load,
    openNear(list) {
      near = list;
      const look = new Uint8Array(4 * list.n);
      for (let i = 0; i < list.n; i++) {
        if (list.kind[i] === GLOBULAR) continue; // they are drawn by themselves, close by
        look[4 * i] = HUES[list.kind[i]];
        look[4 * i + 1] = clamp(Math.log(list.light[i] / 0.01) / Math.log(1600)) * 255;
        look[4 * i + 2] = list.crowd[i];
        look[4 * i + 3] = Math.max(1, clamp(Math.log(list.wide[i] / 1e-5) / Math.log(2e5)) * 255);
      }
      own = painters().dots.keep(list.place, look);
      studio.touch();
    },
    /** One more part of the great map. All of them show the whole of it. */
    addSloan(part) {
      sloan.push({ ...part, dots: painters().dots.keep(part.place, part.look) });
      studio.touch();
    },
    quasars: null,
    openQuasars(list) {
      layer.quasars = { ...list, dots: painters().dots.keep(list.place, list.look) };
      studio.touch();
    },
    /** Where something is: "g12" is a galaxy of ours, "s1/12" one of the great map, "q12" a quasar, and anything else a place. Null if it isn't here yet. */
    placeOf(key) {
      if (key === 'pair') return layer.guest?.aim ?? null;
      const [, kind, a, b] = key.match(/^([gsq])(\d+)(?:\/(\d+))?$/) ?? [];
      if (!kind) return layer.places.find(p => p.key === key)?.at ?? null;
      const list = kind === 'g' ? near : kind === 'q' ? layer.quasars : sloan[a],
        i = +(b ?? a);
      return list && i < list.n ? [list.place[3 * i], list.place[3 * i + 1], list.place[3 * i + 2]] : null;
    },
    /** For the camera: "deep:" and any of these, or "deep:home", which is whatever we are at home in, seen from so far away: the Earth, the Sun or our Galaxy. */
    where(key, ms, dist) {
      if (key === 'deep:slice') return mul(layer.slice?.up ?? [0, 0, 1], (layer.slice?.at ?? 0) * MLY);
      if (key === 'deep:home') {
        const here = earth(ms);
        return add(mul(here, 1 - onward(dist / len(here))), mul(MIDDLE, MLY * onward(dist / MLY / len(MIDDLE))));
      }
      const place = layer.placeOf(key.slice(5));
      return place && mul(place, MLY);
    },
    /** What stands in the middle then, as far as the solar system is concerned. */
    standIn: dist => (dist < 2e6 ? 'earth' : 'sun'),

    /** How much of all this is in the picture. Before anything is drawn. `flying` says that we are on the way to somewhere. */
    prepare(f, flying) {
      const dt = clamp(f.seconds - was, 0, 0.1),
        toward = (from, to, pace = 3) => (f.calm || Math.abs(to - from) < 0.003 ? to : ((settled = false), from + (to - from) * (1 - Math.exp(-dt * pace))));
      was = f.seconds;
      settled = true;
      f.deep = f.among ? f.among * smooth(...LEAVING, Math.log(Math.max(1, len(f.eye) / LY))) : 0;
      if (!f.deep) {
        spots = [];
        faces = [];
        shown = null;
        cut = 0;
        return;
      }
      load();
      rushing = flying;
      readOn();
      cut = toward(cut, layer.slice ? 1 : 0, 2.2);
      lit = toward(lit, layer.chosen?.size ? 1 : 0, 2.5);
      if (layer.slice) shown = { ...shown, slab: layer.slice };
    },
    /** Whether the camera is on its way around one of them. */
    around: false,
    get busy() {
      return !settled || layer.around;
    },
    draw(f) {
      const eye = mul(f.eye, 1 / MLY),
        wide = f.dist / MLY,
        fade = f.deep * f.exposure,
        lines = lineBatch(f.px.ratio),
        slab = shown?.slab;
      shown = { eye, wide, slab };
      if (layer.slice ? cut < 1 : cut > 0) studio.touch();
      drawDots(f, eye, wide, fade, slab);
      if (near && maps) drawDisks(f, eye, wide, fade * (1 - cut));
      if (!layer.guest?.here) {
        if (maps) drawOurs(f, eye, fade);
        drawSun(f, eye, fade);
      }
      if (!layer.plain) {
        drawRings(f, lines, eye, wide, fade * (1 - cut));
        namePlaces(f, eye, wide, fade);
        nameGalaxies(f, eye, wide, fade * (1 - cut));
        nameChosen(f, eye, fade * (1 - cut));
      }
      if (layer.chosen?.look != null) spark(f, sub(layer.chosen.at, eye), hueOf(layer.chosen.look / 255), layer.chosen.mag, fade * (1 - cut));
      drawEdge(f, eye, wide, fade);
      draw.drawLines(f, lines.list);
    },
    /** What is under a point of the picture: { galaxy: "g12" }, a place, or our own Galaxy. */
    pick(f, x, y, reach) {
      if (!shown) return null;
      const { eye, wide } = shown;
      let best = null,
        least = 1;
      const consider = (key, off, more = 0) => {
        const score = off * 0.8 + more;
        if (off < 1 && score < least) [best, least] = [key, score];
      };
      const ours = ourSpot(f, eye);
      if (ours) consider('milky-way', Math.max(0, Math.hypot(ours.x - x, ours.y - y) - ours.size * 0.8) / reach, ours.size > 8 ? 0.15 : -0.2);
      for (const s of spots) consider(`g${s.i}`, Math.max(0, Math.hypot(s.x - x, s.y - y) - s.size * 0.7) / reach, 0.02 + clamp(s.size / 900, 0, 0.12));
      // The dots, straight from their lists. This is the way in which the painter puts them on the screen.
      const { right, up, fwd, zoom, aspect, px } = f,
        [sx, sy] = f.view.uShift,
        half = [px.w / 2 / px.ratio, px.h / 2 / px.ratio],
        aim = [((x / half[0] - 1 - sx) * aspect) / zoom, (1 - y / half[1] - sy) / zoom],
        far = reach / half[1] / zoom,
        gain = gainFor(wide),
        floor = floorFor(wide),
        slab = layer.slice;
      const search = (list, name, lightAt, usual) => {
        const { place, n } = list;
        for (let i = 0; i < n; i++) {
          const a = place[3 * i] - eye[0],
            b = place[3 * i + 1] - eye[1],
            c = place[3 * i + 2] - eye[2],
            z = a * fwd[0] + b * fwd[1] + c * fwd[2];
          if (z <= 0) continue;
          const u = (a * right[0] + b * right[1] + c * right[2]) / z - aim[0];
          if (u > far || u < -far) continue;
          const v = (a * up[0] + b * up[1] + c * up[2]) / z - aim[1];
          if (v > far || v < -far) continue;
          if (slab && Math.abs(place[3 * i] * slab.up[0] + place[3 * i + 1] * slab.up[1] + place[3 * i + 2] * slab.up[2] - slab.at) > slab.half) continue;
          const seen = Math.sqrt(clamp(lightAt(i), floor, 4)) * Math.min((wide * wide) / (a * a + b * b + c * c), 7) * gain * usual;
          if (seen > 0.004) consider(name + i, Math.hypot(u, v) / far, clamp(0.3 - 0.09 * Math.log2(1 + seen * 40), 0.02, 0.3));
        }
      };
      if (near) search(near, 'g', i => (near.kind[i] === GLOBULAR ? 0 : near.light[i]), 1);
      if (wide > 40) sloan.forEach((part, k) => search(part, `s${k}/`, i => 0.01 * 1600 ** (part.look[4 * i + 1] / 255), 1));
      if (layer.quasars && wide > 1500 && !slab) search(layer.quasars, 'q', () => 1, 1);
      return best && { galaxy: best };
    },
    /** Where that is on the screen now, with its size. */
    spotOf(f, { galaxy }) {
      if (!shown) return null;
      if (galaxy === 'milky-way') return ourSpot(f, shown.eye);
      const disk = spots.find(s => `g${s.i}` === galaxy);
      if (disk) return { x: disk.x, y: disk.y, size: disk.size };
      const place = layer.placeOf(galaxy),
        on = place && f.screen(sub(place, shown.eye));
      return on ? { ...on, size: 0 } : null;
    },
  };

  /** How long to expose, for somebody who looks at so many millions of light-years at once. The more of them are in the picture, the shorter. */
  const gainFor = wide => Math.min(3.2, 190 / Math.max(wide, 1)) * Math.min(1, 4200 / wide) ** 0.75;

  /** From far away even the faintest get some light, because there are so many of them. Next to the large ones close by they stay faint. */
  const floorFor = wide => lerp(0.0015, 0.03, smooth(6, 70, wide));

  function drawDots(f, eye, wide, fade, slab) {
    const sets = [],
      far = eye.map(Math.fround), // a graphics card can't count finely that far out, so it gets a round number and the rest
      gain = gainFor(wide) * lerp(1, 3.4, cut); // there is much less in a slice
    if (own) sets.push([own, {}]);
    const many = sloan.length;
    if (many && wide > 12) for (const { dots } of sloan) sets.push([dots, { uGain: gain * (3 / many) ** 0.7 * smooth(12, 60, wide), uLeast: 0 }]);
    if (layer.quasars && wide > 900) sets.push([layer.quasars.dots, { uGain: 0.5 * smooth(900, 5000, wide), uBold: 0, uLeast: 1 }]);
    if (!sets.length) return;
    const { chosen } = layer,
      place = chosen?.size && !/void|far/.test(chosen.kind) ? chosen : null;
    painters().dots.draw(
      f,
      sets,
      {
        uFar: far,
        uNear: sub(eye, far),
        uWide: wide,
        uGain: gain,
        uLeast: 0.0028 * smooth(120, 20, wide),
        uFloor: floorFor(wide),
        uPx: f.px.ratio,
        uLong: (f.zoom * f.px.h) / 2,
        uBold: 1,
        uHue: 1.7,
        uSlab: slab ? [...slab.up, slab.at] : [0, 0, 1, 0],
        uInside: slab && cut > 0 ? [slab.half, 1 - cut] : [0, 1],
        uPick: place ? [...place.at, place.size] : [0, 0, 0, 1],
        uFlat: place?.shape ?? [0, 0, 1, 1],
        uLit: place ? lit : 0,
        uGone: layer.guest ? [...layer.guest.at, layer.guest.size] : [0, 0, 0, 0],
        uLine: layer.guest && !layer.guest.here ? [...layer.guest.at, layer.guest.size / len(layer.guest.at)] : [0, 0, 0, 0],
      },
      fade,
    );
  }

  /** How one of the near ones lies in space. */
  function liesHow(i) {
    if (!lies.has(i)) {
      const g = near.of(i),
        name = layer.names[i]?.[1],
        flip = TIPPED[name] ?? (i * 7) % 2 === 1;
      lies.set(i, { ...lying(g, flip), tile: g.bar === 'strong' && near.kind[i] > 2 && near.kind[i] < 7 ? BARRED : DRAWN[near.kind[i]], ratio: g.ratio });
    }
    return lies.get(i);
  }
  /** The photo of one of the near ones: asked for, on its way, being read, or ready to be drawn. */
  function faceOf(i, rank) {
    const { p } = layer.photos.get(i);
    return studio.pieces.want(`face/${p.id}/${i}`, [photoUrl(p, 'screen')], rank, image => {
      const [w, h] = [image.width, image.height],
        // A small copy is enough to read what is in it.
        less = 360 / Math.max(w, h),
        small = sheetOf(Math.round(w * less), Math.round(h * less)),
        x = small.getContext('2d', { willReadFrequently: true });
      x.drawImage(image, 0, 0, small.width, small.height);
      const { data } = x.getImageData(0, 0, small.width, small.height),
        work = portraitOf(near, i, p, data, small.width, small.height);
      return {
        ...{ w, h, work, made: null, photo: texture(gl, image, { mip: false }), bytes: w * h * 5.4 },
        free() {
          gl.deleteTexture(this.photo);
          this.made?.free();
        },
      };
    });
  }
  /** Read the photos that have come, a few milliseconds in every frame, so that the picture never stops. */
  function readOn() {
    const s = faces.find(({ o }) => o.state === 'ready' && !o.made);
    if (!s) return;
    const { i, o } = s,
      found = goOn(o.work, 5);
    if (found) {
      const { read, up, long, ratio } = found;
      lies.set(i, { ...liesHow(i), up, long, ratio, size: read.size });
      Object.assign(o, { read, work: null, made: painters().faces.make(o.photo, o.w, o.h, read, read.frame, 0.5), born: moment() });
      gl.deleteTexture(o.photo);
    }
    studio.touch();
  }
  /** Those that are large enough to have a shape. */
  function drawDisks(f, eye, wide, fade) {
    spots = [];
    faces = [];
    if (fade <= 0 || wide > 900) return;
    const { place, wide: size, kind, light, n } = near,
      per = 2 / f.zoom / f.px.h, // how wide a pixel is, at a distance of 1
      { fwd } = f,
      { guest } = layer,
      least = 1.3 * f.px.ratio,
      found = [];
    for (let i = 0; i < n; i++) {
      const a = place[3 * i] - eye[0],
        b = place[3 * i + 1] - eye[1],
        c = place[3 * i + 2] - eye[2],
        s = size[i] * 0.5,
        limit = s / per / least,
        d2 = a * a + b * b + c * c;
      if (d2 > limit * limit || a * fwd[0] + b * fwd[1] + c * fwd[2] < -s) continue;
      if (guest && covered(guest, [place[3 * i], place[3 * i + 1], place[3 * i + 2]])) continue;
      found.push([Math.sqrt(d2), i, a, b, c]);
    }
    found.sort((a, b) => b[0] - a[0]);
    const list = [],
      sizeOf = ([away, i]) => (size[i] * 0.5) / away / per / f.px.ratio;
    // The largest ones look as they do in their photos. On the way to somewhere, only what we go to, or the list would be full of what we rush past.
    for (const s of found.filter(s => sizeOf(s) > ENOUGH && layer.photos.has(s[1]) && (!rushing || s[1] === layer.chosen?.i || s[1] === layer.ahead)).sort((a, b) => sizeOf(b) - sizeOf(a)).slice(0, AT_ONCE)) {
      const [away, i, ...to] = s;
      faces.push({ i, to, away, o: faceOf(i, 20 + Math.min(60, sizeOf(s) / 10)) });
    }
    if (layer.ahead !== null && layer.photos.has(layer.ahead) && !faces.some(s => s.i === layer.ahead)) faces.push({ i: layer.ahead, o: faceOf(layer.ahead, 10) });
    for (const [away, i, a, b, c] of found.slice(-700)) {
      const { up, long, tile, ratio } = liesHow(i),
        k = kind[i],
        px = sizeOf([away, i]),
        face = faces.find(s => s.i === i && s.to),
        there = face?.o.made ? studio.pieces.shown(face.o) : 0,
        // Small ones would be lost among the dots, so they shine brighter.
        shine = (1 - there) * lerp(1, 3.4, smooth(26, 3, px)) * clamp(0.75 + 0.18 * Math.log10(Math.max(light[i], 1e-5) / 0.3), 0.3, 1.15);
      if (there) face.there = there;
      if (there < 1) list.push(a, b, c, size[i] / 2, ...up, tile < 0 ? Math.max(0.3, ratio) : BULGE[k], ...long, tile, shine, tile < 0 ? (tile === -2 ? 1 : 0) : YOUNG[k], (0.2 + ((i * 2.399) % 6.2)) * (i % 3 ? 1 : -1), smooth(1.3, 2.8, px));
      const on = px > 1.6 && f.screen([a, b, c]);
      if (on) spots.push({ i, ...on, size: px, away });
    }
    painters().disks.draw(f, list, { uSheet: maps.sheet, uPixel: per, uGain: 1.15 * fade });
    for (const s of faces.filter(s => s.there).sort((a, b) => b.away - a.away)) drawFace(f, s, per, fade);
  }
  /** One of them as in its photo. */
  function drawFace(f, { i, o, to, there }, per, fade) {
    const { up, long } = lies.get(i),
      r = (near.wide[i] / 2) * o.read.size,
      box = boxAround(f, to, OUT * r);
    if (!box) return;
    const axes = [long, cross(up, long), up],
      from = axes.map(v => -dot(v, to) / r),
      slant = Math.abs(from[2]) / len(from),
      lean = Math.abs(o.read.frame.home[2]);
    painters().faces.draw(f.view, box, o.made, {
      uAxes: axes,
      uFrom: from,
      uPixel: per,
      uSteps: stepsAt(f, 20, 28, 40, 64),
      // As bright as in the photo from our side. Whoever looks along the disk sees more of it at once.
      uGain: ((slant + 0.15) / (lean + 0.15)) ** 0.6,
      uThick: near.of(i).kind === 'irregular' ? 2.4 : 1,
      uFade: fade * there,
    });
  }
  /** Which part of the picture a ball covers that is there, from corner to corner, each from -1 to 1. Null if it isn't in the picture. */
  function boxAround(f, to, radius) {
    const away = len(to);
    if (away < radius * 1.5) return [-1, -1, 1, 1];
    const z = dot(to, f.fwd);
    if (z <= 0) return null;
    const mid = [((dot(to, f.right) / z) * f.zoom) / f.aspect + f.view.uShift[0], (dot(to, f.up) / z) * f.zoom + f.view.uShift[1]],
      r = (radius / Math.sqrt(away * away - radius * radius)) * f.zoom * 1.25,
      box = [mid[0] - r / f.aspect, mid[1] - r, mid[0] + r / f.aspect, mid[1] + r].map(v => clamp(v, -1, 1));
    return box[0] < box[2] && box[1] < box[3] ? box : null;
  }

  /** Our own Galaxy: where its middle is on the screen, and how large it looks. */
  function ourSpot(f, eye) {
    const to = sub(MIDDLE, eye),
      on = f.screen(to);
    return on && { ...on, size: f.pixels(16.2 * KPC, len(to)) };
  }
  function drawOurs(f, eye, fade) {
    const p = mul(eye, 1 / KPC),
      from = [dot(p, ONWARD), dot(p, INWARD) - SUN, dot(p, NORTH)],
      away = len(from),
      per = 2 / f.zoom / f.px.h,
      px = REACH / away / per;
    if (px > 0.8 * f.px.ratio) {
      const box = boxAround(f, sub(MIDDLE, eye), REACH * KPC);
      if (!box) return;
      // From the side we look through all of it at once, so there is more light. And when it is small, it has to stand out from the others.
      const slant = Math.abs(from[2]) / away,
        gain = 0.72 + 1.4 * (1 - Math.exp(-slant / 0.2));
      painters().way.draw(f.view, box, { uAxes: [ONWARD, INWARD, NORTH], uFrom: from, uYoung: maps.young, uOld: maps.old, uDust: maps.dust, uPixel: per, uSteps: stepsAt(f, 22, 30, 40, 64), uGain: gain * lerp(1, 2, smooth(30, 4, px / f.px.ratio)), uFade: fade });
    }
    if (px < 5 * f.px.ratio) spark(f, sub(MIDDLE, eye), [1, 0.95, 0.86], 0.4, fade * smooth(5, 1.5, px / f.px.ratio));
    const on = ourSpot(f, eye),
      out = away * KPC;
    // First the Sun is what we know in there, and then all of it
    if (on && !layer.plain) f.label({ id: 'ours', x: on.x, y: on.y, text: 'The Milky Way', kind: 'here', rank: 21, fade: fade * smooth(0.16, 0.34, out), act: { galaxy: 'milky-way' } });
  }
  const spark = (f, to, hue, mag, fade) => draw.drawMoving(f.view, [...unit(to), ...hue, mag], { uPx: f.px.ratio * clamp(f.px.h / f.px.ratio / 900, 0.7, 1.3), uZoom: 0, uFade: fade, uTwinkle: 0, uBall: f.hide });
  function drawSun(f, eye, fade) {
    const strong = fade * smooth(0.36, 0.17, len(eye));
    if (strong < 0.02) return;
    const to = mul(eye, -1);
    spark(f, to, [1, 0.96, 0.86], 0.6, strong);
    const on = f.screen(to);
    if (on && !layer.plain) f.label({ id: 'home', ...on, text: 'The Sun', kind: 'here', rank: 21, fade: strong, act: { world: 'sun' } });
  }

  // --- Rings and names -----------------------------------------------------------------------------------------------------

  const AXES = [unit(cross(UPS.galaxy, [0, 0, 1]))];
  AXES.push(cross(UPS.galaxy, AXES[0]));
  /** Circles around us in the plane of our Galaxy, brighter on our side of it. Close to another one, they would only be lines that lead nowhere. */
  function drawRings(f, lines, eye, wide, fade) {
    const away = len(eye);
    for (const r of RINGS) {
      const strong = fade * smooth(0.11, 0.22, r / away) * smooth(1.5, 0.8, r / away) * smooth(0.03, 0.12, away) * smooth(0.01, 0.08, wide / away);
      if (strong < 0.02) continue;
      const flat = sub(eye, mul(UPS.galaxy, dot(eye, UPS.galaxy))),
        toward = spin(unit(len(flat) > 1e-9 ? flat : AXES[0]), UPS.galaxy, 0.5),
        n = 180;
      let last = null;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 2 * Math.PI,
          p = mul(add(mul(AXES[0], Math.cos(a)), mul(AXES[1], Math.sin(a))), r),
          to = mul(sub(p, eye), 1 / wide);
        if (last) lines.add(last, to, [...PALE, strong * lerp(0.08, 0.34, smooth(-0.9, 0.9, dot(p, toward) / r))], { width: 1 });
        last = to;
      }
      const on = f.screen(sub(mul(toward, r), eye));
      if (on) f.label({ id: `ring${r}`, ...on, text: farAway(r), kind: 'ring', rank: 8, fade: strong });
    }
  }
  /** Clusters, walls and voids. Each has its name when we see enough of space to see it whole, but not so much that it is lost in there. */
  function namePlaces(f, eye, wide, fade) {
    for (const p of layer.places) {
      const on = layer.chosen === p,
        to = sub(p.at, eye),
        away = len(to);
      if (!p.at || (p.quiet && !on)) continue;
      if (layer.slice && Math.abs(dot(p.at, layer.slice.up) - layer.slice.at) > layer.slice.half + p.size * 0.4) continue;
      const [from, until] = p.range,
        strong = on ? 1 : smooth(from * 0.6, from, wide) * smooth(until * 1.5, until, wide) * smooth(until * 2.4, until * 1.2, away);
      if (p.kind === 'void' && (on || layer.voids)) bubble(f, { eye: mul(to, -1 / p.size), color: on ? [0.5, 0.75, 1] : [0.3, 0.45, 0.6], fade: fade * (on ? 0.8 : 0.3), rim: 1.4 * f.px.ratio, glow: 0.05 });
      if (strong < 0.05) continue;
      if (p.z) spark(f, to, EMBER, 0.6, fade * strong);
      const spot = f.screen(to);
      if (spot) f.label({ id: `place-${p.key}`, ...spot, text: p.short ?? p.name, kind: on ? 'lump on' : 'lump', rank: on ? 20 : 9 + (p.rank ?? 0) + Math.min(3, Math.log10(1 + p.size)) + (layer.film && p.rank > 1 ? 6 : 0), fade: fade * strong, act: { galaxy: p.key } });
    }
  }
  /** Names for the galaxies that we are among. */
  function nameGalaxies(f, eye, wide, fade) {
    if (!near || !layer.names.length || wide > 105 || fade < 0.05) return;
    const { place, light, n } = near,
      { fwd } = f,
      middle = add(eye, mul(fwd, wide)),
      strong = smooth(122, 70, wide),
      found = [];
    for (const [i, text, more = 0] of layer.names) {
      if (i >= n) continue;
      const a = place[3 * i] - eye[0],
        b = place[3 * i + 1] - eye[1],
        c = place[3 * i + 2] - eye[2];
      if (a * fwd[0] + b * fwd[1] + c * fwd[2] <= 0) continue;
      const d2 = a * a + b * b + c * c,
        off = Math.hypot(place[3 * i] - middle[0], place[3 * i + 1] - middle[1], place[3 * i + 2] - middle[2]) / wide;
      if (off > 1.5) continue;
      const score = Math.log10((light[i] * wide * wide) / d2 + 1e-9) + more * 0.7 + 1.1 * (1 - off) + 3.2 - Math.log10(1 + wide / 6);
      if (score > 1.4) found.push([score, i, text, [a, b, c]]);
    }
    found.sort((a, b) => b[0] - a[0]);
    const mine = layer.chosen?.i;
    for (const [score, i, text, to] of found.slice(0, 40)) {
      if (i === mine) continue;
      const on = f.screen(to);
      if (on) f.label({ id: `g${i}`, ...on, text, kind: 'star', rank: 3 + score + (layer.film && FIRST.has(text) ? 9 : 0), fade: fade * strong * lerp(0.6, 1, clamp(score - 2)), act: { galaxy: `g${i}` } });
    }
  }
  /** Which of the dots is the one that is open. A disk that fills the picture needs no name. */
  function nameChosen(f, eye, fade) {
    const { chosen } = layer;
    if (!chosen?.name || chosen.key) return;
    const disk = spots.find(s => s.i === chosen.i),
      on = disk ?? f.screen(sub(chosen.at, eye));
    if (on) f.label({ id: 'chosen', x: on.x, y: on.y + 9, text: chosen.name, kind: 'lump on', rank: 20, fade: fade * smooth(60, 24, disk?.size ?? 0) });
  }
  /** The farthest that anybody can see, all around us. */
  function drawEdge(f, eye, wide, fade) {
    const strong = fade * smooth(9000, 32000, wide) * (1 - cut);
    if (strong < 0.01) return;
    bubble(f, { eye: mul(eye, 1 / EDGE), color: EMBER, fade: strong, rim: 1.6 * f.px.ratio, glow: 0.05 });
  }
  return layer;
}
