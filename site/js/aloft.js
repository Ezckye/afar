// The air above a place at this hour: how the wind blows at every height, and where there are clouds. It comes from a weather forecast that goes by pressure, see feeds.winds(). Heights are in km above the
// ground of that place, and winds in km a second.
import { RAD, clamp } from './math.js';
import { ACROSS, inside, shadeAt } from './cloud.js';

/** The levels of pressure that are asked for, in hPa: from the ground up to some 24 km. */
export const LEVELS = [1000, 950, 900, 850, 800, 700, 600, 500, 400, 300, 200, 100, 50, 30];
/** Only up to here are there clouds that hide something, and those that stand higher are thin veils of ice. */
const CLOUDY = LEVELS.filter(p => p >= 400);
/** Everything that has to be in the answer. */
export const ASKED = [
  'wind_speed_10m',
  'wind_direction_10m',
  ...LEVELS.flatMap(p => [`wind_speed_${p}hPa`, `wind_direction_${p}hPa`, `geopotential_height_${p}hPa`]),
  ...CLOUDY.map(p => `cloud_cover_${p}hPa`),
];

/** From this share of the sky on, there are clouds to speak of. */
const SOME = 0.25;
/** Toward where it blows, as [east, north] in km a second, if it comes `from` so many degrees. */
const blows = (speed, from) => [-Math.sin(from * RAD), -Math.cos(from * RAD)].map(x => (x * speed) / 1e3);

/** What an answer says about this hour: { winds, cloud }, with `winds` for letGo() in loose.js, and `cloud` as { low, top, cover }, or null under a clear sky. */
export function airFrom({ elevation, hourly }) {
  const now = name => hourly?.[name]?.[0] ?? NaN,
    high = Number.isFinite(elevation) ? elevation / 1e3 : 0,
    air = [],
    cover = [];
  const near = [now('wind_speed_10m'), now('wind_direction_10m')];
  if (near.every(Number.isFinite)) air.push([0.01, ...blows(...near)]);
  for (const p of LEVELS) {
    const h = now(`geopotential_height_${p}hPa`) / 1e3 - high,
      wind = [now(`wind_speed_${p}hPa`), now(`wind_direction_${p}hPa`)];
    if (!(h > 0.05)) continue; // in the mountains the lowest ones are under the ground
    if (wind.every(Number.isFinite) && !(h <= air.at(-1)?.[0])) air.push([h, ...blows(...wind)]);
    const much = now(`cloud_cover_${p}hPa`) / 100;
    if (Number.isFinite(much)) cover.push([h, clamp(much)]);
  }
  return { winds: { air, high: Math.max(0, high) }, cloud: layerFrom(cover) };
}
/** The clouds that cover the most of the sky, if there are several floors of them: from halfway to the level below them to halfway to the one above. */
export function layerFrom(cover) {
  let best = null;
  for (let i = 0; i < cover.length; i++) {
    if (cover[i][1] < SOME || cover[i - 1]?.[1] >= SOME) continue;
    let k = i;
    while (cover[k + 1]?.[1] >= SOME) k++;
    const most = Math.max(...cover.slice(i, k + 1).map(([, much]) => much)),
      low = Math.max(0.3, i ? (cover[i - 1][0] + cover[i][0]) / 2 : 0.6 * cover[i][0]),
      top = cover[k + 1] ? (cover[k][0] + cover[k + 1][0]) / 2 : cover[k][0] + 0.4;
    if (low < 7 && !(best?.cover >= most)) best = { low, top: clamp(top, low + 0.4, low + 2.4), cover: most };
  }
  return best;
}
/** So large is one of those clouds from one edge to the other, in km: the higher they reach, the larger they are. */
export const sizeOf = ({ low, top }) => clamp(2.3 * (top - low), 1.5, 5);

/**
 * Where each cloud is, nobody can tell from a forecast. So they are laid out in a way that you begin in the sun, and then rise close by one of them, with more of them behind you. Gives how far their map is moved,
 * [east, north] in meters. `cloud` is { low, top, cover, wide } in meters, `passes` where you will be when you are among them, if they stood still, `face` the way in which the camera looks, in degrees, and
 * `sunny` how far to the side a ray of the Sun comes from for each meter up, or null at night.
 */
export function layOut(cloud, { passes, face, sunny }) {
  if (cloud.cover > 0.85) return [0, 0];
  const n = 36,
    step = (cloud.wide * ACROSS) / n, // all over their map
    ahead = [Math.sin(face * RAD), Math.cos(face * RAD)];
  let best = { cost: Infinity };
  for (let i = 0; i < n * n; i++) {
    const moved = [(i % n) * step, Math.floor(i / n) * step],
      all = { ...cloud, moved },
      at = far => inside(all, passes.map((x, k) => x + ahead[k] * far * cloud.wide)),
      cost = 2 * Math.abs(at(0) + 0.07) + Math.max(0, 0.12 - at(0.45)) + (sunny ? 2 * shadeAt(all, [0, 0], sunny) : 0);
    if (cost < best.cost) best = { cost, moved };
  }
  return best.moved;
}
