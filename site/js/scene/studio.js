// Pictures and drawing tools that every layer shares.
import { texture, fill, picture } from '../gl/core.js';
import { backdrop } from '../gl/backdrop.js';
import { globes } from '../gl/globe.js';
import { landscape } from '../gl/land.js';
import { flows } from '../gl/flow.js';
import { marks } from '../gl/marks.js';
import { AU, earth, bodyTurn } from '../astro.js';
import { len, times } from '../math.js';
import { sunAxes } from '../storm.js';

const WRAP = { wrap: true };

export async function makeStudio(gl) {
  let stale = true;
  const load = async (url, options) => {
    const t = texture(gl, await picture(url), options);
    stale = true;
    return t;
  };
  // Phones get pictures half the size.
  const big =
      Math.max(screen.width, screen.height) * (devicePixelRatio || 1) > 2000 &&
      gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096 &&
      !matchMedia('(pointer: coarse)').matches,
    size = big ? '' : '-2k';
  const [sky, land, cities, hot, cool] = await Promise.all([
    load(`art/sky${size}.webp`, WRAP),
    load(`art/earth${size}.webp`, WRAP),
    load(`art/night${size}.webp`, WRAP),
    load('art/sun304.webp'),
    load('art/sun195.webp'),
  ]);

  const maps = {}; // the planets' pictures, loaded when first needed
  const mapOf = name => {
    maps[name] ??= { waiting: load(`art/${name}.webp`, WRAP).then(t => (maps[name] = { texture: t })) };
    return maps[name].texture;
  };
  let clouds = null,
    sunTaken = Date.now(),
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
    globe: globes(gl),
    backdrop: backdrop(gl, sky),
    land: landscape(gl),
    flow: flows(gl),
    draw: marks(gl),
    mapOf,
    earthMaps: () => ({ map: land, night: cities, clouds }),
    sunMaps: () => ({ hot, cool, look: sunLook, face: faceOfSun() }),
    touch() {
      stale = true;
    },
    get stale() {
      return stale;
    },
    fresh() {
      stale = false;
    },
    async setClouds(url) {
      const image = await picture(url);
      if (clouds) fill(gl, clouds, image, WRAP);
      else clouds = texture(gl, image, WRAP);
      stale = true;
    },
    /** Use the latest photographs of the Sun. The caption along the bottom is blacked out first. */
    async setSun(hotUrl, coolUrl, taken) {
      const images = await Promise.all([picture(hotUrl), picture(coolUrl)]);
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
