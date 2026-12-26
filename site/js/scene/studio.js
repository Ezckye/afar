// Pictures and drawing tools that every layer shares.
import { texture, fill, picture, sheetOf } from '../gl/core.js';
import { within } from '../arrivals.js';
import { backdrop } from '../gl/backdrop.js';
import { globes } from '../gl/globe.js';
import { veils } from '../gl/veil.js';
import { landscape } from '../gl/land.js';
import { shoreline } from '../gl/shore.js';
import { flows } from '../gl/flow.js';
import { marks } from '../gl/marks.js';
import { pins } from '../gl/pins.js';
import { seams } from '../gl/seams.js';
import { embers } from '../gl/embers.js';
import { suns } from '../gl/suns.js';
import { bubble } from '../gl/bubble.js';
import { pieceStore } from '../gl/pieces.js';
import { closeUps, BARE } from '../gl/closeup.js';
import { AU, earth, bodyTurn } from '../astro.js';
import { len, times } from '../math.js';
import { sunAxes } from '../storm.js';
import { roomy, saving } from '../settings.js';

const WRAP = { wrap: true },
  GRAY = { wrap: true, gray: true };
/** Worlds without a large map of our own, and those we have measured heights for. The sharpest pictures of these moons are blurry as it is. */
const SMALL = new Set(['venus', 'saturn', 'uranus', 'neptune', 'umbriel', 'titania', 'oberon']),
  RELIEF = new Set(['moon', 'mars', 'mercury']);
/** How many maps to keep at once: large ones take 40 MB each on the graphics card, and the rest 10. */
const KEEP = { large: 6, small: 16 };
/** From far away these look the same with a map of 256 dots around, and all of those fit in one small picture. See tools/make-dots.py. */
const FAR = ['mercury', 'venus', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'],
  FAR_SIZE = [256, 128],
  FAR_PIXELS = 36; // up to this many pixels from the middle to the edge

export async function makeStudio(gl) {
  let stale = true;
  const load = async (url, options) => {
    const t = texture(gl, await picture(url), options);
    stale = true;
    return t;
  };
  const fits = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096,
    big = () => fits && roomy(),
    ours = () => (big() ? 4096 : 2048), // how many pixels our own maps have all the way around
    pieces = pieceStore(gl, () => (stale = true)),
    closer = closeUps(gl, pieces);
  let earthMaps = null,
    earthWide = 2048,
    hot,
    cool;
  const earthOf = size =>
      Promise.all([
        load(`art/earth${size}.webp`, WRAP),
        load(`art/night${size}.webp`, WRAP),
        load(`art/sea${size}.webp`, GRAY),
        load(`art/earth-relief${size}.webp`, GRAY),
      ]).then(([map, night, sea, relief]) => ({ map, night, sea, relief })),
    // Enough to begin with. The rest of the Milky Way and the finer Earth can wait until the page is open.
    earthReady = earthOf('-2k').then(maps => (earthMaps = maps)),
    sunReady = Promise.all([load('art/sun304.webp'), load('art/sun195.webp')]).then(two => ([hot, cool] = two));
  for (const p of [earthReady, sunReady]) p.catch(() => {}); // the opening reports it
  const galaxy = backdrop(gl, await load('art/sky-2k.webp', WRAP));
  const sharp = new Map(); // which of the large pictures are here, or on their way
  /** The page opened with small pictures. Put the large ones in their place, the most visible first. If that is asked for again, only what is missing. */
  async function sharpen() {
    if (saving()) return;
    const once = (name, work) => {
        if (!sharp.has(name)) sharp.set(name, work().catch(e => (sharp.delete(name), Promise.reject(e))));
        return sharp.get(name);
      },
      add = (part, name) => once(name, async () => galaxy.sharpen({ [part]: await load(`art/${name}.webp`, WRAP) }));
    await add('strip', 'galaxy-4k');
    if (!big()) return;
    await once('earth', async () => {
      const finer = await earthOf('');
      for (const t of Object.values(earthMaps ?? {})) gl.deleteTexture(t);
      earthMaps = finer;
      earthWide = 4096;
    });
    await add('sky', 'sky');
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192) await add('strip', 'galaxy');
  }
  const small = new Map(); // the worlds as they look from far away
  let smallFailed = false;
  picture('art/worlds-small.webp')
    .then(sheet => Promise.all(FAR.map((name, i) => createImageBitmap(sheet, 0, i * FAR_SIZE[1], ...FAR_SIZE).then(map => small.set(name, texture(gl, map, WRAP))))))
    .catch(() => (smallFailed = true))
    .then(() => (stale = true));

  const maps = new Map(); // the planets' pictures, loaded when first needed, most recently used last
  function mapOf(name, options = WRAP) {
    let m = maps.get(name);
    maps.delete(name);
    if (!m) {
      m = { texture: null };
      load(`art/${name}.webp`, options).then(
        t => (m.texture = t),
        () => maps.delete(name), // try again next time
      );
    }
    maps.set(name, m);
    return m.texture;
  }
  /** What a world wears when it is this many pixels from its middle to its edge: a small map at first, then a sharper one. */
  function wear(name, pixels) {
    const far = small.has(name) ? { map: small.get(name), relief: null } : null;
    if (pixels < FAR_PIXELS && FAR.includes(name) && !smallFailed) return far;
    const near = big() && pixels > 240,
      large = near && !SMALL.has(name) && mapOf(name + '-4k'),
      map = large || mapOf(name);
    if (!map) return far; // blurry for a moment, while the sharper one is on its way
    const relief =
      RELIEF.has(name) && pixels > 40
        ? (near && mapOf(name + '-relief-4k', GRAY)) || mapOf(name + '-relief', GRAY)
        : null;
    forget();
    return { map, relief };
  }
  /** Let go of the maps that were used longest ago. */
  function forget() {
    if (maps.size <= KEEP.large) return;
    const here = [...maps].filter(([, m]) => m.texture),
      large = here.filter(([name]) => name.endsWith('-4k')),
      small = here.filter(([name]) => !name.endsWith('-4k'));
    for (const [name, m] of [...large.slice(0, Math.max(0, large.length - KEEP.large)), ...small.slice(0, Math.max(0, small.length - KEEP.small))]) {
      gl.deleteTexture(m.texture);
      maps.delete(name);
    }
  }
  /** What is on the screen of a world, finer than our own maps of it. Worked out before the rest of the frame is drawn. */
  let near = {};
  const slopes = new Map(); // bare worlds' measured ground, as plain pictures
  function slopesOf(name) {
    if (!slopes.has(name)) {
      slopes.set(name, null);
      picture(`art/${name}-relief.webp`).then(
        image => slopes.set(name, image),
        () => slopes.delete(name),
      );
    }
    return slopes.get(name);
  }
  function lean(f, key, ball) {
    const lay = (name, more) => closer.lay(name, f, ball, { ours: ours(), ...more });
    if (key === 'earth') {
      const { now, next, share } = skies(),
        ours = earthWide;
      near[key] = { land: lay('land', { ours }), clouds: now ? lay('clouds', { photo: now.photo, next: next?.photo, share, ours: Math.min(ours, now.wide, next?.wide ?? ours) }) : null, night: lay('night', { ours }) };
      leaned = true;
    } else if (BARE.includes(key) && slopesOf(key)) near[key] = lay(key, { slopes: slopesOf(key) });
  }
  /** Clouds come from photographs of the whole Earth, one for each day: { photo, map, wide }, so many pixels wide. See days.js. */
  const CLEAR = { photo: null, wide: 4096, map: texture(gl, { data: new Uint8Array(4), width: 1, height: 1 }, { mip: false, format: [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE] }) };
  /** Where the satellite didn't look, or didn't work, its picture is black. This is how much of it is, from 0 to 1, for 12 degrees around a place. */
  function gapsAround({ lat, lon }, image) {
    const n = 16,
      side = image.width / 30,
      x = sheetOf(n, n).getContext('2d');
    x.drawImage(image, ((lon + 180) / 360) * image.width - side / 2, ((90 - lat) / 180) * image.height - side / 2, side, side, 0, 0, n, n);
    const { data } = x.getImageData(0, 0, n, n);
    let black = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 20) black++;
    return black / (n * n);
  }
  let leaned = false, // were we close to the Earth in the last picture?
    latest = null, // the last whole day, for whenever we look at the Earth of today
    passing = null; // the days of a storm that is being shown again: { now, next, share }
  const skies = () => passing ?? { now: latest, next: null, share: 0 };
  let sunTaken = Date.now(),
    sunLook = 0.305, // the Sun's radius, as a share of the width of its photograph
    face = null;
  /** Turns a spot on the Sun into where the camera saw it: toward Earth, to the right, up. The Sun has turned since. */
  function faceOfSun() {
    if (face) return face;
    const a = sunAxes(sunTaken);
    face = times([a.x, a.y, a.z], bodyTurn('sun', sunTaken));
    return face;
  }

  return {
    gl,
    /** Whether this device gets the large maps. */
    get big() {
      return big();
    },
    pieces,
    globe: globes(gl),
    veil: veils(gl),
    backdrop: galaxy,
    sharpen,
    land: landscape(gl),
    shore: shoreline(gl),
    flow: flows(gl),
    draw: marks(gl),
    pins: pins(gl),
    seams: seams(gl),
    embers: embers(gl),
    suns: suns(gl),
    bubble: bubble(gl),
    /** One white dot, for things that are all one color. */
    white: texture(gl, { data: new Uint8Array(4).fill(255), width: 1, height: 1 }, { mip: false, format: [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE] }),
    mapOf,
    wear,
    /** Get finer ground ready for a ball that we are close to. Do this first: it can't be done while a frame is being drawn. */
    lean,
    near: key => near[key],
    /** Have parts of a map here before they are needed. See fetch() in closeup.js. */
    fetchAhead: closer.fetch,
    fresh() {
      stale = galaxy.settling;
      leaned = false;
      near = {};
      closer.tidy();
    },
    earthReady,
    sunReady,
    /** Null until they have arrived. */
    earthMaps() {
      const { now, next, share } = skies();
      return earthMaps && { ...earthMaps, clouds: now?.map, after: next?.map, share: next ? share : 0 };
    },
    /** How many dots there are around the Earth on them. */
    earthWide: () => earthWide,
    sunMaps: () => (hot ? { hot, cool, look: sunLook, face: faceOfSun() } : null),
    touch() {
      stale = true;
    },
    get stale() {
      return stale;
    },
    /** The clouds of the last whole day, from a picture of the whole Earth. `photo` is its name in days.js. */
    async setClouds(photo, url) {
      const image = await picture(url);
      if (latest) fill(gl, latest.map, image, WRAP);
      else latest = { map: texture(gl, image, WRAP) };
      Object.assign(latest, { photo, wide: image.width });
      stale = true;
    },
    /** The clouds of some other day, to be shown with `showDays` and let go with `dropDay`. `gaps` says how much is missing around a place. */
    async dayOf(photo, url, place) {
      const image = await picture(url, { signal: within(20e3) });
      return { photo, wide: image.width, gaps: gapsAround(place, image), map: texture(gl, image, WRAP) };
    },
    dropDay(day) {
      if (day !== CLEAR && day !== latest) gl.deleteTexture(day.map);
    },
    /** A day without clouds, for when there is no photograph of one. */
    clearSky: CLEAR,
    /** The clouds that the Earth wears today, or null. */
    today: () => latest,
    /** Show the clouds of other days: { now, next, share }, with `share` going from 0 to 1 while the next one takes over. Null for today's. */
    showDays(days) {
      if (days && passing && days.now === passing.now && days.next === passing.next && days.share === passing.share) return;
      passing = days;
      stale = true;
    },
    /** Is all of a day here that we can see from where we are? Only for the one that was last shown as the next. */
    wholeDay: day => !leaned || !day.photo || closer.whole(day.photo),
    /** Use the latest photographs of the Sun. The caption along the bottom is blacked out first. */
    async setSun(hotUrl, coolUrl, taken) {
      const [images] = await Promise.all([Promise.all([picture(hotUrl), picture(coolUrl)]), sunReady]);
      images.forEach((image, i) => {
        const w = Math.min(image.width, 1280),
          c = sheetOf(w, w),
          x = c.getContext('2d');
        x.drawImage(image, 0, 0, w, w);
        x.fillRect(0, w * 0.957, w, w);
        fill(gl, i ? cool : hot, c);
      });
      sunTaken = taken;
      sunLook = 0.305 / (len(earth(taken)) / AU);
      face = null;
      stale = true;
    },
  };
}
