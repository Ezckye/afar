// What the card, the big sentence and the bar over the foot of the picture say about somebody whom gravity has let go of.
import { scene, state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { shortly } from '../sunless.js';
import { stands } from '../loose.js';
import { EARTH_R } from '../../astro.js';
import { standsAt } from '../../suns.js';
import { moonAt, stepAt } from '../../walk.js';
import { DAY, PULLS, TO_MOON, WEIGHT, airAt, heightAt, highIn, holds, lapOf, lifts, looseWhat, placeAt, speedAt, windAt, yearOf } from '../../loose.js';
import { DEG, len, sub } from '../../math.js';
import { distance, num } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, soft, story, toExplore } from './parts.js';

const about = () => known.about?.loose ?? {},
  texts = () => about().LOOSE ?? { text: {}, why: [], how: {}, from: [] },
  TITLE = 'Gravity lets go of you',
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

// --- The bar -------------------------------------------------------------------------------------------------------------------------------------
/** The first moment that brings the Earth back, as "4:23 PM". */
const backAt = w => (w.returns?.list.length ? clock.time(w.returns.list[0].ms) : null);
/** What there is to do: let go, or go back down, and for whoever wants less motion, on to the next thing. */
const waysOf = w =>
  [
    w.way === 'here' && (stands(w) ? ['loose:do:go', 'Let go'] : ['loose:do:down', 'Back to the ground']),
    scene.calm && !stands(w) && !w.looking && ['loose:do:next', w.over ? 'From the start' : 'Next'],
    !scene.calm && w.way !== 'here' && !w.looking && ['loose:do:again', 'From the start'],
  ].filter(Boolean);
/** What the card offers beyond that: another moment to let go. */
const otherOf = w => (w.way !== 'year' || w.looking ? [] : !w.now ? [['loose:year/now', 'Let go right now instead']] : backAt(w) ? [['loose:year', `Let go at ${backAt(w)}`]] : []);
export function looseBar() {
  const w = state.loose,
    ways = { here: ['Beside you', `up from ${w.place.name}`], outside: ['From outside', 'why you rise'], year: ['A whole year', 'and the Earth comes back'] };
  return [
    'echo',
    `<div class="speak">${waysOf(w).map(([what, name]) => `<button data-do="${what}">${esc(name)}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="How to watch">${Object.entries(ways).map(([way, [name, more]]) => `<button data-do="loose:${looseWhat({ way })}" aria-pressed="${way === w.way}"><b>${name}</b>${esc(more)}</button>`).join('')}</div>`,
  ];
}

// --- What the sentences leave a gap for ----------------------------------------------------------------------------------------------------------
const speed = kms => `${num(kms * 3600)} km/h`,
  grams = kg => `${num(kg * 1000)} g`,
  SIDES = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
/** "55 km to the east" */
function drift({ aside: [e, n] }) {
  const far = Math.hypot(e, n);
  return `${far < 1 ? highIn(far) : `${num(far)} km`} to the ${SIDES[Math.round((((Math.atan2(e, n) * DEG + 360) % 360) / 45)) % 8]}`;
}
/** "2 hours", "11 days": so long after it something begins. */
const after = s => shortly(s).replace(/ min$/, ' minutes').replace(/ h$/, ' hours').replace(/ s$/, ' seconds'); // prettier-ignore
const cold = high => `${Math.round(airAt(high).warm - 273.15)} °C`.replace('-', '−');
/** What is lower than that. */
const HIGHER = [
  [TO_MOON / 2, ' That is more than halfway to the Moon.'],
  [35786, ' That is higher than the satellites that TV comes from.'],
  [20200, ' That is higher than the satellites of GPS.'],
  [2000, ' That is higher than most satellites.'],
  [424, ' That is higher than the Space Station.'],
];
function valuesOf(w) {
  const { path, t, place, stages, stage, air } = w,
    from = stage === 'meets' ? path.meets.t : (stages.find(([key]) => key === stage)?.[1] ?? 0),
    values = { city: place.name, after: after(from), speed: speed(len(stepAt(path, t).v)) };
  if (w.way === 'year') {
    const { meets, slip = 0, far } = path,
      year = (path.year ?? 0) / DAY,
      ahead = year < 365.25;
    return {
      ...values,
      time: `${clock.time(path.ms)}${clock.long(path.ms) === clock.long(Date.now()) ? '' : ' tomorrow'}`,
      year: Math.abs(year - 365.25) < 0.75 ? '365' : year.toFixed(1),
      away: distance(len(stepAt(path, t).p)),
      far: distance(far?.km ?? 0),
      close: distance(meets?.km ?? 0),
      fast: speed(meets?.fast ?? 0),
      left: speed(len(stepAt(path, 2 * DAY).v)),
      stay: after(meets?.stay ?? 0),
      slip: distance(Math.hypot((meets?.km ?? 0) + EARTH_R, 60 * slip)),
      second: distance(Math.round(slip / 100) * 100),
      inside: ahead ? 'closer to the Sun' : 'farther from the Sun',
      behind: ahead ? 'behind' : 'ahead of',
      lap: num(lapOf(yearOf(path)) / (365.256 * DAY)),
    };
  }
  const high = heightAt(path, t),
    at = placeAt(path, t),
    kg = holds(place, path.winds.high);
  return {
    ...values,
    first: highIn(heightAt(path, 1)),
    holds: grams(kg),
    wind: speed(Math.hypot(...windAt(path.winds, high))),
    gale: speed(Math.hypot(...windAt(path.winds, 10.7 - path.winds.high))),
    fast: speed(speedAt(path, t).up),
    away: drift(at),
    low: air?.cloud ? highIn(air.cloud.low) : '',
    cold: cold(high + path.winds.high),
    high: highIn(high),
    higher: HIGHER.find(([h]) => high > h)?.[1] ?? '',
    moon: distance(len(sub(moonAt(w.off + t * 1000), stepAt(path, t).p))),
  };
}
/** Which words belong to a stage, by the wind, the clouds, the hour and the place. */
function wordsFor(w, stage) {
  const windy = w.path.winds.air.length > 0;
  if (w.way === 'here') {
    if (stage === 'steady' && !windy) return 'still';
    if (stage === 'everest' && !windy) return 'climb';
    if (stage === 'planes' && !windy) return 'cruise';
    if (stage === 'cloud' && w.air?.cloud?.cover > 0.85) return 'inside';
    if (stage === 'above' && standsAt(w.place, w.off).el < 0) return 'clear';
    if (stage === 'straight' && Math.abs(w.place.lat) > 80) return 'push';
  }
  if (w.way === 'year' && stage === 'start' && !w.path.meets) return 'now';
  if (stage === 'meets') return w.path.meets.stay ? 'caught' : 60 * w.path.slip < 0.3 * w.path.meets.km ? 'wide' : 'meets';
  return stage;
}
export function sayLoose() {
  const w = state.loose,
    say = about().SAY?.[w?.way];
  if (!say) return [`${TITLE}.`, ''];
  const key = w.looking ? 'looking' : stands(w) ? 'ready' : wordsFor(w, w.stage === 'ready' ? 'go' : w.stage),
    { line, why } = say[key],
    values = valuesOf(w);
  return [fill(line, values), fill(why, values)];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------------
const WIDE = 328,
  HIGH = 190,
  FOOT = 20,
  TOP = 24; // km
/** How the wind blows at every height, with the clouds and with where you are. */
function windChart(w) {
  const { winds } = w.path,
    fast = h => Math.hypot(...windAt(winds, h)) * 3600,
    most = Math.max(60, ...winds.air.map(([h]) => fast(h))) * 1.12,
    x = v => (v / most) * WIDE,
    y = h => (1 - h / TOP) * (HIGH - FOOT),
    line = Array.from({ length: 97 }, (_, i) => (i / 96) ** 1.6 * TOP).map(h => `${x(fast(h)).toFixed(1)} ${y(h).toFixed(1)}`),
    step = most > 260 ? 100 : 50,
    cloud = w.air?.cloud,
    high = heightAt(w.path, w.t);
  return `<svg class="curve" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="How fast the wind blows at every height up to 24 km. It is the strongest, with ${num(most / 1.12)} km/h, about ${num(winds.air.reduce((a, b) => (Math.hypot(b[1], b[2]) > Math.hypot(a[1], a[2]) ? b : a))[0])} km up.">
    ${cloud ? `<rect class="band" x="0" y="${y(cloud.top).toFixed(1)}" width="${WIDE}" height="${(y(cloud.low) - y(cloud.top)).toFixed(1)}"/><text x="${WIDE}" y="${(y(cloud.top) - 4).toFixed(1)}" text-anchor="end">Clouds</text>` : ''}
    ${[5, 10, 15, 20].map(h => `<path class="level" d="M0 ${y(h).toFixed(1)}H${WIDE}"/><text x="0" y="${(y(h) - 4).toFixed(1)}">${h} km</text>`).join('')}
    <path class="light" d="M${line.join('L')}"/>
    ${Array.from({ length: Math.floor(most / step) }, (_, i) => (i + 1) * step).map(v => `<text x="${x(v).toFixed(1)}" y="${HIGH - 4}" text-anchor="${x(v) > WIDE - 34 ? 'end' : 'middle'}">${v} km/h</text>`).join('')}
    ${high < TOP ? `<circle class="now" cx="${x(fast(high)).toFixed(1)}" cy="${y(high).toFixed(1)}" r="5.5"/>` : ''}</svg>`;
}
/** What there is to see, and when. The one that is on the picture now has a dot. */
function stages(w) {
  const see = about().SEE?.[w.way] ?? {};
  return `<ul class="rows marked">${w.stages
    .filter(([key]) => see[key])
    .map(([key, from, best]) => {
      const [name, text = ''] = see[key === 'meets' && w.path.meets.stay ? 'caught' : key];
      return `<li><button data-do="loose:${looseWhat({ way: w.way, now: w.now, at: best })}"${key === w.stage && !stands(w) ? ' aria-current="true"' : ''}><b>${name}</b><em>${shortly(key === 'meets' ? w.path.meets.t : from)}</em>${text ? `<span>${esc(text)}</span>` : ''}</button></li>`;
    })
    .join('')}</ul>`;
}
/** Where you are at this moment. */
function hereNow(w) {
  const { path, t } = w,
    high = heightAt(path, t),
    { up } = speedAt(path, t),
    air = airAt(high + path.winds.high);
  return facts([
    ['Height', highIn(high)],
    ['You rise at', up < 1 ? speed(up) : `${up.toFixed(1)} km/s`],
    t > 60 && high < 2000 && ['Carried away', drift(placeAt(path, t))],
    high < 80 && ['Temperature', cold(high + path.winds.high)],
    high < 80 && ['Air left above', `${(air.push / 1013.25).toPrecision(2)} %`.replace(/^1\.0e\+2|^100/, '100')],
  ].filter(Boolean));
}
/** Why you rise: what the turning of the Earth adds to it, and what the air does. */
function whyUp(w, t) {
  const { place, path } = w,
    { turns, floats } = lifts(place, path.winds.high),
    weigh = a => grams((WEIGHT * a) / PULLS);
  return `<h3>Why you rise at all</h3>${story(...t.why.map(text => fill(text, { city: place.name, holds: weigh(turns + floats) })))}
    ${facts([['The Earth turns', weigh(turns)], ['The air carries you', weigh(floats)], ['Both together', weigh(turns + floats)]])}${story(Math.abs(place.lat) > 66 && t.pole)}`;
}
/** The moments at which one can let go, and what becomes of it. */
function moments(w) {
  const list = w.returns?.list ?? [],
    day = ms => (clock.long(ms) === clock.long(Date.now()) ? '' : ' tomorrow');
  const all = [
    ['loose:year/now', 'Right now', 'Your year is another one than ours, and you lose the Earth for a long time.', w.now],
    ...list.map((way, i) => [
      `loose:do:when:${i}`,
      `${clock.time(way.ms)}${day(way.ms)}`,
      `The Earth comes back after ${after(way.meets.t)}, and ${way.meets.stay ? 'you end up in its air again' : `passes at ${distance(way.meets.km)}`}.`,
      way === w.path,
    ]),
  ];
  return `<ul class="rows marked">${all.map(([what, name, text, on]) => `<li><button data-do="${what}"${on ? ' aria-current="true"' : ''}><b>${esc(name)}</b><span>${esc(text)}</span></button></li>`).join('')}</ul>`;
}
export function loose() {
  const w = state.loose,
    t = texts(),
    { place, path } = w,
    values = valuesOf(w),
    from = t.from.filter(([, , , needed = w.way]) => needed.includes(w.way)),
    end = `<h3>How right is this?</h3>${story(...(t.how[w.way] ?? []).filter(text => path.slip || !text.includes('{second}')).map(text => fill(text, values)), t.before)}${from.length ? `<h3>Where this comes from</h3>${doors(from)}` : ''}`,
    head = `${toExplore}<h2>${TITLE}</h2>${soft(esc(w.way === 'outside' ? 'Seen from outside' : w.way === 'year' ? (w.looking ? 'Looking for the right moment' : `Over a whole year, from ${clock.time(path.ms)} on`) : `In ${place.name}, today at ${clock.time(w.off)}`))}
    ${story(...(t.text[w.way] ?? []).map(text => fill(text, values)))}
    ${[...waysOf(w), ...otherOf(w)].map(([what, name], i) => button(esc(name), what, i > 0)).join('')}`;
  if (w.way === 'year')
    return [
      TITLE,
      `${head}
      <h3>When to let go</h3>${story(fill(t.moments, { ...values, speed: speed(len(path.steps[0].v)) }))}${moments(w)}${w.returns && !w.returns.search && !w.returns.list.length ? story(fill(t.none, values)) : ''}
      ${w.looking ? '' : `<h3>What happens when</h3>${stages(w)}`}
      ${end}`,
    ];
  const windy = path.winds.air.length > 0,
    wind = `<h3>The wind of this hour</h3>${windy ? `${windChart(w)}${story(fill(t.wind, values))}` : w.air === undefined ? '' : story(w.late ? t.lateWind : t.noWind)}`;
  if (w.way === 'outside') return [TITLE, `${head}<h3>What happens when</h3>${stages(w)}${whyUp(w, t)}${story(t.station)}${end}`];
  return [
    TITLE,
    `${head}
    ${stands(w) ? '' : `<h3>Where you are now</h3>${hereNow(w)}`}
    <h3>What you pass, and when</h3>${stages(w)}<p style="margin-top:12px">${link('From another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    ${whyUp(w, t)}
    ${wind}
    ${story(t.station)}
    <p>${link('What if the Sun let go, too?', 'sunless:gone')}</p>
    ${end}`,
  ];
}
