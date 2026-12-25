// Whether a place lies on land or in the water: the map of the seas that the picture is painted with, read point by point. One point of it is some 20 km wide.
import { picture } from '../gl/core.js';

let sea = null, // { w, h, wet }: one number for each point, from 0 on land to 255 in the water
  asking = null;
/** Fetches the map. Afterwards isWater() knows. Resolves in any case. */
export const readShores = () =>
  (asking ??= picture('art/sea-2k.webp').then(
    image => {
      const { width: w, height: h } = image,
        ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      image.close();
      const { data } = ctx.getImageData(0, 0, w, h);
      sea = { w, h, wet: Uint8Array.from({ length: w * h }, (_, i) => data[i * 4]) };
    },
    e => {
      console.warn('afar: shores:', e.message);
      asking = null;
    },
  ));
/** Null as long as nobody knows. Lakes count as water. */
export function isWater(lat, lon) {
  if (!sea) return null;
  const { w, h, wet } = sea,
    x = Math.floor((((lon + 180) / 360) * w + w) % w),
    y = Math.min(h - 1, Math.floor(((90 - lat) / 180) * h));
  return wet[y * w + x] > 127;
}
