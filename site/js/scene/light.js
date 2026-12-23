// The color of something that glows because it is hot, whether that is a star or a planet right next to one.
import { lerp, smooth } from '../math.js';

/** Red, green and blue: the wavelengths, in nanometers, that stand for each. */
export const WAVES = [612, 549, 465];
/** The light of something this hot: red, green and blue, the strongest at 1. From Planck's law, with white at 6,600 kelvin, and a little more vivid. */
export function glowOf(kelvin) {
  const light = nm => 1 / (Math.exp(1.4388e7 / nm / kelvin) - 1) / (1 / (Math.exp(1.4388e7 / nm / 6600) - 1)),
    rgb = WAVES.map(light),
    most = Math.max(...rgb);
  return rgb.map(v => (v / most) ** lerp(3.2, 1.7, smooth(3600, 5600, kelvin)));
}
