// Pictures and drawing tools that every layer shares.
import { texture, fill, picture } from '../gl/core.js';
import { backdrop } from '../gl/backdrop.js';
import { globes } from '../gl/globe.js';
import { landscape } from '../gl/land.js';
import { flows } from '../gl/flow.js';
import { marks } from '../gl/marks.js';
import { pins } from '../gl/pins.js';
import { seams } from '../gl/seams.js';
import { embers } from '../gl/embers.js';
import { pieceStore } from '../gl/pieces.js';
import { closeUps, BARE } from '../gl/closeup.js';
import { AU, earth, bodyTurn } from '../astro.js';
import { len, times } from '../math.js';
import { sunAxes } from '../storm.js';
import { roomy } from '../opening.js';

const WRAP = { wrap: true },
  GRAY = { wrap: true, gray: true };
/** Worlds without a large map of our own, and those we have measured heights for. The sharpest pictures of these moons are blurry as it is. */
const SMALL = new Set(['venus', 'saturn', 'uranus', 'neptune', 'umbriel', 'titania', 'oberon']),
  RELIEF = new Set(['moon', 'mars', 'mercury']);
/** How many maps to keep at once: large ones take 40 MB each on the graphics card, and the rest 10. */
const KEEP = { large: 6, small: 16 };

export async function makeStudio(gl) {
  let stale = true;
  const load = async (url, options) => {
    const t = texture(gl, await picture(url), options);
    stale = true;
    return t;
  };
  const big = roomy && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096,
    size = big ? '' : '-2k',
    ours = big ? 4096 : 2048, // how many pixels our own maps have all the way around
    pieces = pieceStore(gl, () => (stale = true)),
    closer = closeUps(gl, pieces);
  let earthMaps = null,
    hot,
    cool;
  const earthReady = Promise.all([
      load(`art/earth${size}.webp`, WRAP),
      load(`art/night${size}.webp`, WRAP),
      load(`art/sea${size}.webp`, GRAY),
      load(`art/earth-relief${size}.webp`, GRAY),
    ]).then(([map, night, sea, relief]) => (earthMaps = { map, night, sea, relief })),
    sunReady = Promise.all([load('art/sun304.webp'), load('art/sun195.webp')]).then(two => ([hot, cool] = two));
  for (const p of [earthReady, sunReady]) p.catch(() => {}); // the opening reports it
  // Enough to begin with. The rest of the Milky Way can wait until the page is open.
  const [sky, strip] = await Promise.all([
      load('art/sky-2k.webp', WRAP),
      big ? load('art/galaxy-4k.webp', WRAP).catch(() => null) : null,
    ]),
    galaxy = backdrop(gl, sky, strip);
  async function sharpenSky() {
    if (navigator.connection?.saveData) return;
    const add = async (part, name) => galaxy.sharpen({ [part]: await load(`art/${name}.webp`, WRAP) });
    if (!big) return add('strip', 'galaxy-4k');
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192) await add('strip', 'galaxy');
    await add('sky', 'sky');
  }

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
    const near = big && pixels > 240,
      large = near && !SMALL.has(name) && mapOf(name + '-4k'),
      map = large || mapOf(name);
    if (!map) return null;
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
    const lay = (name, more) => closer.lay(name, f, ball, { ours, ...more });
    if (key === 'earth') {
      const { now, next, share } = skies();
      near[key] = { land: lay('land'), clouds: now ? lay('clouds', { photo: now.photo, next: next?.photo, share }) : null, night: lay('night') };
    }
    else if (BARE.includes(key) && slopesOf(key)) near[key] = lay(key, { slopes: slopesOf(key) });
  }
  /** Clouds come from photographs of the whole Earth, one for each day: { photo, map }. See days.js. */
  let latest = null, // the last whole day, for whenever we look at the Earth of today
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
    big,
    pieces,
    globe: globes(gl),
    backdrop: galaxy,
    sharpenSky,
    land: landscape(gl),
    flow: flows(gl),
    draw: marks(gl),
    pins: pins(gl),
    seams: seams(gl),
    embers: embers(gl),
    /** One white dot, for things that are all one color. */
    white: texture(gl, { data: new Uint8Array(4).fill(255), width: 1, height: 1 }, { mip: false, format: [gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE] }),
    mapOf,
    wear,
    /** Get finer ground ready for a ball that we are close to. Do this first: it can't be done while a frame is being drawn. */
    lean,
    near: key => near[key],
    fresh() {
      stale = galaxy.settling;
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
      latest.photo = photo;
      stale = true;
    },
    /** The clouds of some other day, to be shown with `showDays` and let go with `dropDay`. */
    async dayOf(photo, url) {
      const image = await picture(url);
      return { photo, map: texture(gl, image, WRAP) };
    },
    dropDay: day => gl.deleteTexture(day.map),
    /** Show the clouds of other days: { now, next, share }, with `share` going from 0 to 1 while the next one takes over. Null for today's. */
    showDays(days) {
      passing = days;
      stale = true;
    },
    /** Is all of a day here that we can see from where we are? Only for the one that was last shown as the next. */
    wholeDay: day => closer.whole(day.photo),
    /** Use the latest photographs of the Sun. The caption along the bottom is blacked out first. */
    async setSun(hotUrl, coolUrl, taken) {
      const [images] = await Promise.all([Promise.all([picture(hotUrl), picture(coolUrl)]), sunReady]);
      images.forEach((image, i) => {
        const w = Math.min(image.width, 1280),
          c = new OffscreenCanvas(w, w),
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
