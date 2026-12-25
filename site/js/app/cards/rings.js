// What the card, the big sentence and the bar over the foot of the picture say about rings around the Earth.
import { state, scene } from '../state.js';
import { time, clock, MIN } from '../time.js';
import { known } from '../know.js';
import { lightAt, paintYear, shownAt } from '../rings.js';
import { heightOf, innerOf, lastLat, momentsOf, onYear, outerOf, sunBehind, sunOver, tintOf, whatOf, wouldHit } from '../../rings.js';
import { DAYLIGHT, likeOf } from '../../suns.js';
import { EARTH_R } from '../../astro.js';
import { RAD, TAU } from '../../math.js';
import { num } from '../../words.js';
import { button, doors, esc, facts, key, link, placeForm, rows, soft, story, toExplore } from './parts.js';
import { streetDoor } from './street.js';

const about = kind => known.about?.rings?.RINGS[kind] ?? { text: [], more: [], how: [], from: [] };
/** "939", "48", "0.26", "less than 0.01" */
export const lux = n => (n < 0.01 ? 'less than 0.01' : n < 1 ? `${+n.toPrecision(2)}` : n < 10 ? `${+n.toPrecision(2)}` : num(+n.toPrecision(3)));
const percent = share => (share < 0.005 ? '0%' : share < 0.1 ? `${+(share * 100).toPrecision(2)}%` : `${Math.round(share * 100)}%`),
  them = kind => (kind === 'rock' ? 'the ring' : 'the rings');
const PARTS = { c: 'the C ring', b: 'the B ring', gap: 'the Cassini Division', a: 'the A ring', rock: 'the ring' };

/** What there is to watch, or for whoever wants less motion, two ways to go on. */
const filmsOf = film =>
  scene.calm
    ? [['later:month', 'A month later'], ['later:hour', 'An hour later']] // prettier-ignore
    : [['film:year', film?.kind === 'year' ? 'End the film' : 'A whole year'], ['film:day', film?.kind === 'day' ? 'End the film' : 'A whole day']]; // prettier-ignore

// --- The bar -----------------------------------------------------------------------------------------------------------------------------
export function ringsBar() {
  const w = state.rings,
    { kind, year, film, outside } = w,
    moments = momentsOf(year),
    at = ms => Math.abs(time.ms - ms) < 20 * MIN,
    here = outside ? 'space' : film ? null : time.live ? 'now' : at(moments.night) ? 'night' : at(moments.noon) ? 'noon' : null,
    light = ms => lightAt({ ...w, film: null }, ms),
    now = light(Date.now()),
    up = heightOf(Math.abs(year.place.lat), outerOf(kind)),
    list = [
      year.seen && ['night', `${lux(light(moments.night).lux)} lux`, 'Brightest night'],
      year.seen && (year.dark === null ? ['noon', `${Math.round(up)}° high`, 'Shortest day'] : ['noon', `${percent(light(moments.noon).left)} Sun`, 'Darkest noon']),
      year.seen && ['now', now.high > 0 ? `${percent(now.left)} Sun` : `${lux(now.lux)} lux`, 'Right now'],
      ['space', `${num(Math.round(((outerOf(kind) - 1) * EARTH_R) / 100) * 100)} km`, 'From space'],
    ].filter(Boolean),
    other = kind === 'ice' ? 'rock' : 'ice',
    films = filmsOf(film);
  return [
    'echo',
    `<div class="speak">${films.map(([what, name]) => `<button data-do="rings:do:${what}">${name}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="When, and from where">${list.map(([view, value, name]) => `<button data-do="rings:${whatOf({ kind, view })}" aria-pressed="${view === here}"><b>${value}</b>${name}</button>`).join('')}
    <button data-do="rings:do:kind:${other}"><b>${other === 'rock' ? 'Rock' : 'Ice'}</b>${other === 'rock' ? 'The Earth’s own' : 'Saturn’s rings'}</button></div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
/** From when to when they hide the noon Sun: "Nov 22 to Jan 21". */
const spans = ({ behind, days }) => behind.map(([first, last]) => [...new Set([first, last].map(i => clock.short(days[i].noon)))].join(' to ')).join(' and ');
function sayOutside({ kind, place, year, film }, { dec }) {
  if (!year.seen) return [`From ${place.name}, nobody could see ${them(kind)}.`, 'The Earth is in the way.'];
  if (kind === 'rock') return ['The Earth may have had a ring like this.', 'About 466 million years ago, and for tens of millions of years.'];
  if (film) return [`A ${film.kind} with the rings of Saturn.`, 'Their shadow falls on the half that has winter.'];
  return Math.abs(dec) < 1.5 ? ['The Sun shines on the edge of the rings.', 'Twice a year they nearly go out, and their shadow is a thin line.'] : ['The rings of Saturn, around the Earth.', 'Their shadow falls on the half that has winter.'];
}
function sayDay({ kind, place, year }, { left, day, all }) {
  const behind = left < 0.97 && PARTS[sunBehind(kind, place.lat, sunOver(place, time.ms))?.key];
  if (left < 0.02) return ['The rings hide the Sun.', `${lux(all)} lux, instead of ${lux(day)}.`];
  if (behind) return [`The Sun shines through ${behind}.`, `${percent(left)} of its light gets through.`];
  if (kind === 'rock') return ['By day one would hardly see the ring.', 'The blue sky is brighter.'];
  return ['By day they stand in the blue sky, like the Moon.', year.behind.length ? `They hide the noon Sun from ${spans(year)}.` : `Over ${place.name}, they never hide the noon Sun.`];
}
function sayNight({ kind, place, year }, { lux: light, dec }) {
  const much = `${lux(light)} lux. ${likeOf(light / DAYLIGHT)}.`;
  if (kind === 'rock') return ['The Earth may have had a ring like this.', light < 0.1 ? 'Tonight the Sun shines on its other side.' : much];
  if (light >= 2) return ['The rings light up the night.', much];
  if (Math.abs(dec) < 3) return ['The rings have nearly gone out.', `The Sun shines on their edge. ${lux(light)} lux.`];
  if (heightOf(Math.abs(place.lat), outerOf(kind)) < 8) return [`Over ${place.name}, they stand low.`, `At midnight they give up to ${lux(year.best.lux)} lux.`];
  return dec * place.lat < 0 ? [Math.abs(place.lat) < 7 ? 'They are dim now.' : 'In winter they are dim.', `The Sun shines on their other side. ${lux(light)} lux get through.`] : ['The shadow of the Earth lies on them.', much];
}
export function sayRings() {
  const w = state.rings,
    light = lightAt(w),
    it = w.kind === 'rock' ? 'it' : 'them',
    { film } = w;
  if (film?.kind === 'year' && !w.outside) return [`A year under ${them(w.kind)}.`, `Always at ${clock.time(shownAt(w))}. ${light.high > 0 ? (light.left > 0.995 ? 'The Sun stands clear of them.' : `${percent(light.left)} of the sunlight gets through.`) : `${lux(light.lux)} lux from ${them(w.kind)}.`}`];
  if (film?.kind === 'day' && !w.outside) return [`A day under ${them(w.kind)}.`, light.day > 1 ? (Math.abs(light.all / light.day - 1) < 0.015 ? `${lux(light.all)} lux, as without ${it}.` : `${lux(light.all)} lux. Without ${it}, ${lux(light.day)}.`) : `${lux(light.lux)} lux from ${them(w.kind)}.`];
  if (w.outside) return sayOutside(w, light);
  return light.high > 0 || light.day > light.lux * 2 ? sayDay(w, light) : sayNight(w, light);
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
/** How the arch stands over a place, in words. */
function standing({ kind, place, year }) {
  const lat = Math.abs(place.lat),
    one = kind === 'rock';
  if (!year.seen) return `Nobody in ${place.name} would ever see ${them(kind)}. ${one ? 'It lies' : 'They lie'} over the equator, and from farther than ${Math.floor(lastLat(kind))} degrees north or south, the Earth is in the way.`;
  if (lat < 7) return `${one ? 'It lies' : 'They lie'} over the equator, and ${place.name} is so close to it that ${one ? 'it is' : 'they are'} only a line there: up from the horizon in the east, right overhead and down in the west.`;
  return `${one ? 'It lies over the equator and never moves. So over' : 'They lie over the equator and never move. So over'} ${place.name} ${one ? 'it is' : 'they are'} an arch in the ${place.lat > 0 ? 'south' : 'north'} that is always there, by day and by night.`;
}
/** What the chart says about a moment: "June 21, 8:15 PM: 939 lux from the rings". */
export function yearLine(ms) {
  const { year } = state.rings,
    on = onYear(year, ms);
  if (!on) return '';
  const at = on.day * year.rows + Math.min(year.rows - 1, Math.floor(on.y * year.rows)),
    all = year.lux[at],
    sunny = year.sunny[at],
    what = all < 0.05 ? 'Dark' : `${lux(all)} lux ${sunny > all / 2 ? 'from the Sun' : `from ${them(year.kind)}`}`;
  return `<b>${clock.short(ms)}, ${clock.time(ms)}</b> ${what}`;
}
const tint = (all, share) => tintOf(all, share).map(v => v / 255);
/** The year as a picture to press on: the days from left to right, the hours from top to bottom. */
function chart(w) {
  const { year } = w,
    { days } = year,
    now = onYear(year, shownAt(w)),
    months = days.flatMap((d, i) => (i && clock.month(d.noon) === clock.month(days[i - 1].noon) ? [] : [i])),
    letters = months.map((i, k) => [((i + (months[k + 1] ?? days.length)) / 2 / days.length) * 100, clock.month(days[i].noon)[0]]),
    says = `All year over ${esc(w.place.name)}, a column for each day. ${year.behind.length ? `The rings hide the noon Sun from ${spans(year)}.` : 'The rings never hide the noon Sun.'} At midnight they give between ${lux(year.least.lux)} and ${lux(year.best.lux)} lux.`;
  return `<div class="annual"><div class="hours" aria-hidden="true">${[0, 6, 12, 18].map(h => `<i style="top:${(h / 24) * 100}%">${clock.time(days[0].from + h * 60 * MIN).replace(':00', '')}</i>`).join('')}</div>
    <div class="whole" data-annual role="img" aria-label="${says}"><img src="${paintYear(year)}" alt="" draggable="false">${now ? `<u style="left:${(now.x * 100).toFixed(2)}%;top:${(now.y * 100).toFixed(2)}%"></u>` : ''}</div>
    <div class="months" aria-hidden="true">${letters.map(([at, letter]) => `<i style="left:${at.toFixed(1)}%">${letter}</i>`).join('')}</div></div>
    ${key([[tint(1e5, 1), 'Sunlight'], [tint(700, 0), `Light of ${them(year.kind)}`]])}
    <p class="reads">${yearLine(w.points ?? shownAt(w))}</p>`;
}
/** How many of today's satellites go through the plane of the equator right where the rings lie. */
let met = null;
function inTheWay(kind) {
  const { satellites } = state.data;
  if (!satellites?.n) return null; // they are still on their way
  if (met?.kind !== kind || met.of !== satellites) {
    const hits = satellites.n.filter((n, i) => wouldHit(kind, { a: Math.cbrt(398600.4418 / ((n * TAU) / 86400) ** 2), e: satellites.e[i], w: satellites.peri[i] * RAD })).length;
    met = { kind, of: satellites, hits };
  }
  return `${num(met.hits)} of ${num(satellites.n.length)}`;
}
export const titleOf = ({ kind, place }) => (kind === 'rock' ? `The Earth’s own ring, over ${place.name}` : `Saturn’s rings over ${place.name}`);
export function rings() {
  const w = state.rings,
    { kind, place, year, film } = w,
    { text, low: below, overhead, more, how, from } = about(kind),
    seasons = !year.seen ? [] : Math.abs(place.lat) < 7 ? overhead : year.behind.length ? text : below,
    one = kind === 'rock',
    title = titleOf(w),
    [low, high] = [innerOf, outerOf].map(f => Math.round(heightOf(Math.abs(place.lat), f(kind))));
  return [
    title,
    `${toExplore}<h2>${esc(title)}</h2>
    ${soft(`${clock.long(shownAt(w))}, ${clock.time(shownAt(w))}`)}
    ${one ? story(...text, standing(w)) : story(standing(w), ...(seasons ?? []))}
    ${filmsOf(film).map(([what, name], i) => button(name, `rings:do:${what}`, i > 0)).join('')}${streetDoor()}
    ${!year.seen ? '' : `<h3>A year over ${esc(place.name)}</h3>${chart(w)}`}
    ${facts([
      year.seen && ['How high', Math.abs(place.lat) < 7 ? 'Straight up' : low > 0 ? `${low} to ${high} degrees` : `Up to ${high} degrees`],
      year.seen && ['Brightest midnight', `${lux(year.best.lux)} lux`],
      year.seen && ['Darkest midnight', `${lux(year.least.lux)} lux`],
      year.seen && ['With a full Moon', '0.25 lux'],
      year.seen && [one ? 'Noon in its shade' : 'Noon in their shade', year.behind.length ? spans(year).replace(' and ', ',<br>') : 'Never'],
      [one ? 'Sunlight it takes' : 'Sunlight they take', `${percent(year.taken)} in a year`],
      ['Satellites in the way', inTheWay(kind)],
    ])}
    <p style="margin-top:12px">${link('Over another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    ${story(...(year.seen || one ? more : more.slice(1)))}
    <h3>What else there is</h3>
    ${rows([one ? ['rings:do:kind:ice', 'Saturn’s rings', '', 'Around the Earth, as bright as Hubble saw them.'] : ['rings:do:kind:rock', 'The Earth’s own ring', '', 'It may really have had one, 466 million years ago.'], ['world:saturn', 'Saturn', '', 'Where the bright ones belong.']])}
    ${how.length ? `<h3>How right is this?</h3>${story(...how)}` : ''}
    ${from.length ? doors(from) : ''}`,
  ];
}
