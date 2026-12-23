// What the Sun, the planets and the moons look like: how each one is lit, its color as a star, and how small it may be drawn.
import { MOONS } from '../moons.js';

/**
 * How each world is lit. `gain` is how long we expose for, in red, green and blue: some maps are stored without their average color, and
 * this puts it back. `vivid` undoes how much stronger the differences in color are in the map. `steep` is how much measured slopes show,
 * `falloff` how a cloudy world dims toward its edge, and `haze` the color of its air seen edge on. `flat` is how much of its height its
 * spin takes off, and `long` how much longer it is toward its planet than across. `plain` is its color as a whole, for when it is too
 * small to need a map.
 */
export const LOOK = {
  mercury: { gain: [1.44, 1.34, 1.22], steep: 0.5 },
  venus: { gain: [1.06, 0.995, 0.885], falloff: [0.95, 0.95, 0.96] },
  moon: { gain: [1.79, 1.75, 1.62], vivid: 0.25, steep: 0.62 },
  mars: { gain: [3.73, 2.17, 1.05], steep: 0.42, haze: [0.05, 0.05, 0.052] },
  jupiter: { gain: [0.95, 0.95, 0.95], falloff: [0.98, 0.95, 0.88], flat: 0.0649 },
  saturn: { gain: [0.95, 0.95, 0.95], falloff: [0.97, 0.94, 0.86], flat: 0.098 },
  uranus: { gain: [0.79, 1.17, 1.295], falloff: [0.86, 0.8, 0.77], flat: 0.0229 },
  neptune: { gain: [0.71, 1.11, 1.425], falloff: [0.86, 0.8, 0.77], flat: 0.0171 },
  pluto: { gain: [1.9, 1.9, 1.9], haze: [0.01, 0.014, 0.02] },

  phobos: { gain: [0.52, 0.491, 0.461], plain: [0.179, 0.169, 0.158], long: 13 / 11.4 - 1, flat: 1 - 9.1 / 11.4 },
  deimos: { gain: [0.452, 0.414, 0.38], plain: [0.194, 0.178, 0.163], long: 7.8 / 6 - 1, flat: 1 - 5.1 / 6 },
  io: { gain: [1.215, 1.126, 0.81], vivid: 0.833, plain: [0.65, 0.602, 0.433] },
  europa: { gain: [1.133, 1.059, 0.89], vivid: 0.667, plain: [0.747, 0.698, 0.586] },
  ganymede: { gain: [1.197, 1.107, 0.973], vivid: 0.333, plain: [0.472, 0.436, 0.383] },
  callisto: { gain: [1.102, 0.996, 0.839], vivid: 0.4, plain: [0.339, 0.307, 0.258] },
  mimas: { gain: [1.086, 1.081, 1.071], vivid: 0.25, plain: [0.603, 0.6, 0.594] },
  enceladus: { gain: [1.206, 1.199, 1.181], vivid: 0.25, plain: [0.825, 0.82, 0.807] },
  tethys: { gain: [1.118, 1.111, 1.07], vivid: 0.25, plain: [0.726, 0.721, 0.695] },
  dione: { gain: [1.086, 1.08, 1.044], vivid: 0.25, plain: [0.604, 0.601, 0.581] },
  rhea: { gain: [1.145, 1.123, 1.018], vivid: 0.25, plain: [0.573, 0.561, 0.509] },
  // Titan's haze hides the ground from our eyes. It thins as we come closer, to show the ground as infrared cameras see it.
  titan: { gain: [0.539, 0.409, 0.295], vivid: 0.667, plain: [0.52, 0.345, 0.125], haze: [0.03, 0.045, 0.1], veil: [0.62, 0.41, 0.145] },
  iapetus: { gain: [1.018, 0.961, 0.816], vivid: 0.333, plain: [0.317, 0.299, 0.254] },
  miranda: { gain: [1.096, 1.096, 1.096], plain: [0.46, 0.46, 0.46] },
  ariel: { gain: [0.943, 0.934, 0.915], plain: [0.555, 0.55, 0.539] },
  umbriel: { gain: [0.472, 0.468, 0.458], plain: [0.273, 0.27, 0.264] },
  titania: { gain: [0.89, 0.864, 0.838], plain: [0.41, 0.398, 0.386] },
  oberon: { gain: [0.725, 0.704, 0.675], plain: [0.37, 0.359, 0.344] },
  triton: { gain: [1.238, 1.19, 1.142], vivid: 0.667, plain: [0.641, 0.617, 0.592], haze: [0.006, 0.008, 0.011] },
  charon: { gain: [1.062, 1.041, 1.01], vivid: 0.25, plain: [0.366, 0.359, 0.348] },
};

/** The light a planet throws on its moons, next to sunlight there: its color, and how much of the light it gets it sends back. */
export const SHINE = {
  earth: [0.32, 0.42, 0.55],
  mars: [0.27, 0.15, 0.07],
  jupiter: [0.6, 0.54, 0.44],
  saturn: [0.58, 0.49, 0.36],
  uranus: [0.4, 0.53, 0.56],
  neptune: [0.33, 0.46, 0.55],
  pluto: [0.56, 0.5, 0.43],
};

/** The smallest each world is drawn out in space, as a radius in CSS pixels. */
export const LEAST = {
  sun: 15,
  mercury: 3.5,
  venus: 5.5,
  earth: 7,
  mars: 5,
  jupiter: 11,
  saturn: 9,
  uranus: 6.5,
  neptune: 6.5,
  pluto: 3,
  moon: 3,
};
for (const [key, { r }] of Object.entries(MOONS)) LEAST[key] = r > 1000 ? 3.2 : r > 100 ? 2.6 : 2.2;

/** Seen from Earth, planets are points of light until you lean in. These are their colors as stars. */
export const AS_STAR = {
  mercury: [0.95, 0.88, 0.8],
  venus: [1, 0.96, 0.84],
  earth: [0.75, 0.87, 1],
  mars: [1, 0.62, 0.38],
  jupiter: [1, 0.92, 0.76],
  saturn: [1, 0.86, 0.6],
  uranus: [0.7, 0.95, 1],
  neptune: [0.55, 0.72, 1],
  pluto: [0.9, 0.85, 0.8],
  io: [1, 0.93, 0.7],
  titan: [1, 0.82, 0.5],
};
/** How bright each world would be, on the scale used for stars, if it were as far from the Sun and from us as we are from the Sun. */
export const AS_BRIGHT = {
  mercury: -0.6,
  venus: -4.5,
  earth: -4,
  moon: 0.2,
  mars: -1.5,
  jupiter: -9.4,
  saturn: -9,
  uranus: -7.2,
  neptune: -6.9,
  pluto: -1,
  phobos: 11.8,
  deimos: 12.9,
  io: -1.7,
  europa: -1.4,
  ganymede: -2.1,
  callisto: -1,
  mimas: 3.3,
  enceladus: 2.1,
  tethys: 0.6,
  dione: 0.8,
  rhea: 0.1,
  titan: -1.3,
  iapetus: 1.5,
  miranda: 3.6,
  ariel: 1.4,
  umbriel: 2.1,
  titania: 1,
  oberon: 1.2,
  triton: -1.2,
  charon: 1,
};
