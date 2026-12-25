// What you could see tonight from where you are: satellites, planets, the Moon and the northern or southern lights.
import { state, scene, changed, toast } from './state.js';
import { time, clock, MIN, HOUR } from './time.js';
import { FAMOUS } from '../scene/satellites.js';
import { earth, moon, planet, lookToward } from '../astro.js';
import { sub, unit } from '../math.js';
import { MakeTime, Illumination, Body } from '../vendor/astronomy.js';
import * as places from '../place.js';
import { live } from '../feeds.js';
import { esc, plural, stop, heightWord, compassWord, placeInSky } from '../words.js';

const HUBBLE = 20580;

/** When one satellite can be seen over the next ten days. */
export async function passesOf(i) {
  const id = state.data.satellites.id[i],
    list = await scene.satellites.ask({ do: 'passes', i, place: state.place, from: Date.now(), days: 10 });
  return { list, faint: !FAMOUS.some(f => f[0] === id) };
}

/** Find every chance to see the bright ones. */
export async function planPasses() {
  const { satellites } = state.data,
    { place } = state;
  if (!satellites || !place) return;
  const found = await Promise.all(
    FAMOUS.map(async ([id, name]) => {
      const i = satellites.id.indexOf(id);
      if (i < 0) return [];
      const { list } = await passesOf(i);
      return list.filter(p => p.top.el > (id === HUBBLE ? 25 : 15)).map(p => ({ ...p, name, i }));
    }),
  );
  if (place !== state.place) return; // moved while we were working
  state.passes = found.flat().sort((a, b) => a.start.ms - b.start.ms);
  changed();
}

/** "Look west. It climbs high, in the south. Visible for 6 minutes." */
export function describePass({ start, top, end, fades }) {
  const minutes = Math.max(1, Math.round((end.ms - start.ms) / MIN)),
    height = heightWord(top.el),
    where = compassWord(top.az);
  const climb =
    height === 'low'
      ? `stays low in the ${where}`
      : height === 'almost overhead'
        ? 'passes almost overhead'
        : `climbs ${height}, in the ${where}`;
  return `Look ${compassWord(start.az)}. It ${climb}. Visible for ${plural(minutes, 'minute')}${fades ? ', then fades into Earth’s shadow' : ''}.`;
}

/** The dark part of tonight, or of the night already under way. */
export const darkHours = (from = Date.now()) => places.night(state.place, from);

const WANDERERS = {
  moon: 'The Moon',
  venus: 'Venus',
  jupiter: 'Jupiter',
  mars: 'Mars',
  saturn: 'Saturn',
  mercury: 'Mercury',
};
const toBody = (key, ms) => unit(sub(key === 'moon' ? moon(ms) : planet(key, ms), earth(ms)));
/** Planets and the Moon that get well clear of the horizon while it is dark, with when each is highest. */
export function wanderers(night, place = state.place) {
  if (!night) return [];
  const out = [];
  for (const [key, name] of Object.entries(WANDERERS)) {
    const body = Illumination(Body[key[0].toUpperCase() + key.slice(1)], MakeTime(new Date(night.start)));
    if (key === 'mercury' && body.mag > 1) continue;
    let best = null,
      first = null,
      last = null;
    for (let t = night.start; t <= night.end; t += 15 * MIN) {
      const look = lookToward(place, toBody(key, t), t);
      if (look.el < 8) continue;
      first ??= t;
      last = t;
      if (!best || look.el > best.el) best = { ...look, ms: t };
    }
    if (best) out.push({ key, name, best, first, last, lit: body.phase_fraction, mag: body.mag });
  }
  return out.sort((a, b) => a.mag - b.mag);
}
export function describeWanderer({ best, first, last }, night) {
  const where = placeInSky(best),
    early = first - night.start < 30 * MIN,
    late = night.end - last < 30 * MIN;
  const when =
    early && late
      ? 'Up all night'
      : early
        ? `Up until ${clock.time(last)}`
        : late
          ? `Rises around ${clock.time(first)}`
          : `Up from ${clock.time(first)} to ${clock.time(last)}`;
  return `${stop(when)} At its best, ${where}.`;
}

/** An aurora 450 km away, toward the pole, still stands well above the horizon. That is four degrees of latitude, or two steps of the scale. */
const LOW = 2;
/** Could you see an aurora tonight? `chance` runs from 0 (no) to 3 (good). */
export function auroraTonight() {
  const { place, live: feeds, data } = state;
  if (!place || !data.magnetic) return null;
  const name = esc(place.name),
    need = places.kpNeeded(places.magneticLatitude(data.magnetic, place.lat, place.lon)),
    night = darkHours();
  if (need > 9.3)
    return {
      chance: 0,
      line: 'Not from here.',
      more: `${name} is too far from the magnetic poles. Even the strongest storms rarely reach it.`,
    };
  if (!night) return { chance: 0, line: 'Too bright.', more: `It doesn’t get dark in ${name} tonight.` };
  if (!feeds.kp) return { chance: 0, line: 'Waiting for the forecast.', more: '' };
  const tonight = feeds.kp.filter(k => k.t + 3 * HOUR > night.start && k.t < night.end),
    top = Math.max(0, ...tonight.map(k => k.kp)),
    low = need - LOW, // enough to see it above the horizon, toward the pole
    chance = top >= need ? 3 : top >= low ? 2 : top >= low - 1 ? 1 : 0,
    overhead = feeds.aurora ? places.auroraNear(feeds.aurora, place).overhead : 0,
    scale = x => String(Math.max(0, Math.round(x * 2) / 2)),
    pole = place.lat < 0 ? 'south' : 'north';
  return {
    chance,
    line:
      night.now && overhead >= 25
        ? 'Look up now.'
        : ['No.', 'Unlikely.', `Possible, low in the ${pole}.`, 'A good chance.'][chance],
    more: `Tonight’s forecast is ${scale(top)} on the 0 to 9 scale. From ${name} it takes about ${scale(low)} to see it low in the ${pole}, and ${scale(need)} to see it overhead.`,
  };
}

/** Will clouds hide the first pass? Asked for only when wanted, because it sends a rounded location to the forecast. */
export async function askClouds() {
  state.askedClouds = true;
  changed();
  try {
    state.live.clouds = await live.clouds(state.place);
  } catch {
    toast('The cloud forecast isn’t available right now.');
  }
  changed();
}
export function cloudsAt(ms) {
  const c = state.live.clouds?.find(c => Math.abs(c.t - ms) < 31 * MIN);
  if (!c) return null;
  const words =
    c.cover > 70
      ? 'Clouds will probably hide it'
      : c.cover > 30
        ? 'Some cloud is forecast'
        : 'Skies should be clear';
  return `${words} (${c.cover}% cover).`;
}

export const isDark = (ms = time.ms, place = state.place) => places.sunHeight(place, ms) < -6;
/** Pass times for the strip along the bottom, and the dark hours behind them. */
export function nightBands(from, to, place = state.place) {
  const out = [];
  for (let t = from; t < to; t += 20 * MIN) if (isDark(t, place)) out.push({ from: t, to: t + 20 * MIN + 1e3 });
  return out;
}
