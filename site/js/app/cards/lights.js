// What the card, the big sentence and the bar over the foot of the picture say about an aurora over the visitor's city, and about the nights on which there really was one.
import { state, scene } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { goesBack, lightFor, twinOf } from '../lights.js';
import { inCountry } from '../landmarks.js';
import { FARTHEST, FIELD, MOONLIGHT, NEVER, SINCE, STORMS, TOPS, YEARS, lightsWhat, luxUnder, neededFor, oftenOver, roughly, upTo } from '../../lights.js';
import { sunHeight } from '../../place.js';
import { clockIn, num } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, rows, soft, story, toExplore } from './parts.js';
import { streetDoor } from './street.js';
import { lux } from './rings.js';

const about = () => known.about?.lights?.LIGHTS ?? { text: [], more: [], how: [], from: [] },
  toldOf = key => known.about?.lights?.TOLD[key] ?? { text: [], saw: [], from: [] };
/** "October 11, 2024", from "2024-10-11" */
const dayOf = day => new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(Date.parse(day));
/** Toward the magnetic pole, and away from it. */
const ways = ({ lat }) => (lat < 0 ? ['south', 'north'] : ['north', 'south']);
/** From how high on it counts as overhead. */
const OVERHEAD = 75;
/** "22° high" */
function shortly(light) {
  const up = upTo(light);
  return up < 3 ? 'Out of sight' : up < OVERHEAD ? `${Math.round(up)}° high` : 'Overhead';
}
/** "22 degrees high in the north" */
function highIn({ el, inside }, field) {
  const [there, back] = ways(field);
  if (inside && el > 180 - OVERHEAD) return `${Math.round(180 - el)} degrees high in the ${back}`;
  return el < OVERHEAD ? `${Math.round(el)} degrees high in the ${there}` : el < 180 - OVERHEAD ? 'right overhead' : `overhead and far into the ${back}`;
}
const newton = nt => `${num(roughly(nt))} nanoteslas`;

// --- The bar -----------------------------------------------------------------------------------------------------------------------------
/** What there is to watch, or for whoever wants less motion, how to go on. */
const filmOf = ({ film }) => (scene.calm ? ['later', 'An hour later'] : ['film', film ? 'End the film' : 'A whole night']);
export function lightsBar() {
  const w = state.lights,
    { key, view, camera } = w,
    home = state.place,
    to = (key, view) => `lights:${lightsWhat({ key, view, camera })}`,
    need = lightFor(home, 'enough'),
    speak = [
      view === 'there' ? [to(key, 'sky'), `Tonight over ${esc(home.name)}`] : filmOf(w).map((v, i) => (i ? v : `lights:do:${v}`)),
      view !== 'space' && ['lights:do:camera', camera ? 'Like your eyes' : 'Like a camera'],
    ].filter(Boolean),
    picks = [
      ['enough', 'sky', need.kind === 'enough' ? `${num(roughly(need.nt))} nT` : need.kind === 'never' ? 'Not yet' : 'Any night', need.kind === 'enough' ? 'What it takes' : need.inside ? shortly(need) : 'Overhead'],
      ...[...YEARS].reverse().map(year => [year, 'sky', shortly(lightFor(home, year)), `In ${year}`]),
      key !== 'enough' && [key, 'there', esc(STORMS[key].there.name), 'That very night'],
      [key, 'space', 'Both ends', 'From space'],
    ].filter(Boolean);
  return [
    'echo',
    `<div class="speak">${speak.map(([what, name]) => `<button data-do="${what}">${name}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="Which storm, and from where">${picks.map(([k, v, value, name]) => `<button data-do="${to(k, v)}" aria-pressed="${k === key && v === view}"><b>${value}</b>${name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
/** In the film: where the light stands by now, and how much of it there is. */
function sayNight(w) {
  const { field, place } = w,
    back = goesBack(w, time.ms);
  const { el, inside, lux: light } = scene.lights.seen ?? { el: 0, lux: 0 },
    [there, away] = ways(field),
    much = light < 0.005 ? '' : ` ${lux(light)} lux.`;
  if (inside && el > 177) return ['The light has gone too far.', `Seen from ${place.name}, it is below the horizon in the ${away}.`];
  if (inside && el > 180 - OVERHEAD) return [`The ring of light stands in the ${away}.`, `${Math.round(180 - el)}° high.${much}`];
  if (el < 3) return [back ? 'The light is gone again.' : 'A night with a great storm.', back ? 'It has gone back toward the pole.' : `Over ${place.name}, there is nothing to see yet.`];
  if (el < 25) return [back ? 'Only a glow is left.' : `A glow, low in the ${there}.`, `${Math.round(el)}° high.${much}`];
  if (el < OVERHEAD) return [back ? 'The light draws back.' : 'The light climbs up the sky.', `${Math.round(el)}° high in the ${there}.${much}`];
  return ['It stands right over you.', much ? `${lux(light)} lux. A full Moon gives ${MOONLIGHT}.` : 'Faint by now.'];
}
function sayThere({ key, there }) {
  const { line } = toldOf(key),
    at = `${there.name}, ${clock.time(time.ms)} on ${clock.long(time.ms)}.`;
  return [line ?? `The storm of ${key}.`, at];
}
function sayOutside(w) {
  const twin = twinOf(w);
  if (!twin) return [`The line over ${w.place.name} goes far out.`, 'So far that it never comes back down on the other side.'];
  return ['Every aurora has a twin.', `The line over ${w.place.name} comes down again ${whereIs(twin)}.`];
}
/** "near Broome, in Australia", "in the sea, 640 km from Cape Town, in South Africa" */
function whereIs({ name, country, far, water }) {
  const from = `${name}, in ${inCountry(country)}`,
    km = `${num(far < 100 ? Math.round(far / 10) * 10 : Math.round(far / 50) * 50)} km from`;
  return far < 40 && !water ? `next to ${from}` : `${water ? 'in the sea, ' : ''}${km} ${from}`;
}
export function sayLights() {
  const w = state.lights,
    { key, view, place, light, field, film } = w,
    high = sunHeight(place, time.ms);
  if (view === 'space') return sayOutside(w);
  if (high > -7) return [high > -0.8 ? 'By day, nobody would notice it.' : 'It isn’t dark enough yet.', 'The sky is brighter than the light up there.'];
  if (film) return sayNight(w);
  if (view === 'there') return sayThere(w);
  if (light.kind === 'enough') return [`An aurora right over ${place.name}.`, `It takes a storm of about ${newton(light.nt)}. That of May 2024 had ${STORMS[2024].nt}.`];
  if (light.kind === 'ordinary')
    return light.inside
      ? [`The ring of auroras, from ${place.name}.`, `It stands ${highIn(light, field)}. An ordinary night will do.`]
      : [`An aurora right over ${place.name}.`, 'So close to the magnetic pole, an ordinary night will do.'];
  const would = upTo(light) < 3 ? 'its light would have stayed below the horizon' : `its light would have stood ${highIn(light, field)}`;
  if (light.kind === 'never') return [`No aurora in the books has stood over ${place.name}.`, `That of ${FARTHEST} came closest: ${would}.`];
  return [`The aurora of ${key}, over ${place.name}.`, `${would[0].toUpperCase()}${would.slice(1)}.`];
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
/** Why it is so hard, or so easy, to get one over this city. */
function whyOf({ place, field, light }) {
  const by = Math.round(Math.abs(place.lat)),
    of = Math.round(Math.abs(field.lat)),
    { ordinary, inside } = about();
  if (light.kind === 'ordinary') return (light.inside ? inside : ordinary)?.replace('{place}', place.name);
  const far = `What counts for a city is how far it is from the magnetic equator, not from the one on the map. ${place.name} is ${by} degrees from the equator, ${of === by ? 'and just as far from' : of < by ? 'but only' : 'but'} ${of === by ? '' : `${of} from `}the magnetic one.`;
  if (light.kind === 'never') return `${far} No aurora in the books has stood overhead closer to it than ${Math.round(NEVER)} degrees. That of ${FARTHEST} came closest, so this is how that one would look from here.`;
  return `${far} For the light to stand right over it, a storm would have to weaken the Earth’s field at the equator by about ${newton(light.nt)}. That is ${num(Math.max(1, Math.round((100 * light.nt) / FIELD)))} percent of it.`;
}
/** How often that happens. */
function oftenOf(nt) {
  const { times, last, yearly } = oftenOver(nt);
  if (yearly) return `Storms like that come ${yearly > 1.6 ? `about ${num(Math.round(yearly))} times a year` : yearly > 0.8 ? 'about once a year' : 'every year or two'}.`;
  if (!times) return `Since ${SINCE}, when people began to keep count, no storm has been that strong.`;
  return times === 1 ? `Since ${SINCE}, when people began to keep count, only one storm was that strong. It came on ${dayOf(last)}.` : `Since ${SINCE}, when people began to keep count, ${num(times)} storms were that strong. The last one came on ${dayOf(last)}.`;
}
const strength = nt => (nt ? `${num(nt)} nT` : 'Not measured');
/** The great storms, by how high their light would have stood over the visitor's city. */
const storms = ({ key, camera }) =>
  rows(
    [...YEARS]
      .reverse()
      .filter(year => year !== key)
      .map(year => [`lights:${lightsWhat({ key: year, camera })}`, STORMS[year].date, shortly(lightFor(state.place, year)), `${strength(STORMS[year].nt)}. Seen from ${STORMS[year].there.name}.`]),
  );
const buttonsOf = w => {
  const [what, name] = filmOf(w);
  return button(name, `lights:do:${what}`) + button(w.camera ? 'As your eyes see it' : 'As a camera sees it', 'lights:do:camera', true);
};
const otherCity = () => `<p style="margin-top:12px">${link('Over another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}`;
const howRight = from => {
  const { how } = about();
  return `${how.length ? `<h3>How right is this?</h3>${story(...how)}` : ''}${from.length ? doors(from) : ''}`;
};
/** The other end of the line over the city. */
function twinPart(w) {
  const twin = twinOf(w),
    { twin: text, both } = about();
  if (!twin) return story(`The line over ${w.place.name} goes out so far that the wind of the Sun carries its end away. It never comes back down on the other half of the Earth.`);
  return story(text && `The line of the field that runs up from ${w.place.name} is ${num(Math.round(w.field.top / 50) * 50)} km high over the equator. It comes down again ${whereIs(twin)}.`, text, both);
}

export const titleOf = ({ key, view, place, there }) =>
  view === 'space' ? `Both ends of the line over ${place.name}` : view === 'there' ? `${there.name}, ${clockIn(there.tz).long(there.ms)}` : key === 'enough' ? `An aurora over ${place.name}` : `The aurora of ${key}, over ${place.name}`;
export function lights() {
  const w = state.lights,
    { key, view, place, light, field, there } = w,
    title = titleOf(w),
    { text, more, from } = about(),
    told = key === 'enough' ? null : toldOf(key),
    top = `<h2>${esc(title)}</h2>${soft(`${clock.long(time.ms)}, ${clock.time(time.ms)}`)}`,
    list = `<h3>The great ones, over ${esc(state.place.name)}</h3>${storms(w)}`;
  if (view === 'space')
    return [
      title,
      `${toExplore}${top}${twinPart(w)}${scene.calm ? '' : button(filmOf(w)[1], 'lights:do:film')}${button(`From the ground in ${esc(place.name)}`, `lights:${lightsWhat({ key, camera: w.camera })}`, true)}
      ${facts([
        twinOf(w) && ['Length of the line', `${num(Math.round(lengthOf(field) / 100) * 100)} km`],
        twinOf(w) && ['Highest point', `${num(Math.round(field.top / 50) * 50)} km`],
        ['Storm', key === 'enough' ? (light.nt ? `${num(roughly(light.nt))} nT` : 'An ordinary night') : STORMS[key].date],
      ])}
      ${otherCity()}${list}${howRight(from)}`,
    ];
  if (view === 'there')
    return [
      title,
      `${toExplore}${top}${story(...told.saw)}
      ${button(`The same storm, tonight over ${esc(state.place.name)}`, `lights:${lightsWhat({ key, camera: w.camera })}`)}${button(w.camera ? 'As your eyes see it' : 'As a camera sees it', 'lights:do:camera', true)}
      ${facts([['Its light', shortly(light)], ['Strength of the storm', strength(light.nt)], ['From the magnetic equator', `${Math.round(Math.abs(field.lat))} degrees`]])}
      ${story(...told.text)}${list}${howRight(told.from)}`,
    ];
  const { least, most } = neededFor(field.lat),
    { power, inside } = light,
    el = upTo(light),
    [, back] = ways(field);
  return [
    title,
    `${toExplore}${top}
    ${told ? story(`${upTo(light) < 3 ? `Over ${place.name}, its light would have stayed below the horizon` : `Over ${place.name}, its light would have stood ${highIn(light, field)}`}.`, ...told.text) : story(whyOf(w), light.kind === 'enough' && oftenOf(light.nt), ...text)}
    ${told ? button(`${there ? '' : 'From '}${esc(STORMS[key].there.name)}, that very night`, `lights:${lightsWhat({ key, view: 'there', camera: w.camera })}`) : ''}${buttonsOf(w)}${there ? '' : streetDoor()}
    ${facts([
      told ? ['Strength of the storm', strength(light.nt)] : light.kind === 'enough' && ['Storm it takes', `${num(Math.round(least / 10) * 10)} to ${num(Math.round(most / 10) * 10)} nT`],
      told && lightFor(place, 'enough').nt && ['Right overhead takes', `${num(roughly(lightFor(place, 'enough').nt))} nT`],
      ['Up to', `${TOPS} km high`],
      ['Light at its best', el < 3 ? 'None' : `${lux(luxUnder({ power }, el))} lux`],
      ['A full Moon gives', `${MOONLIGHT} lux`],
      el > 100 && !inside && ['Where the rays meet', `${Math.round(Math.abs(field.dip))}° high, ${back}`],
    ])}
    ${otherCity()}
    ${list}
    ${told ? '' : story(...more)}
    <h3>The other end of the line</h3>${twinPart(w)}${twinOf(w) ? `<p>${link('See both ends from space', `lights:${lightsWhat({ key, view: 'space', camera: w.camera })}`)}</p>` : ''}
    ${howRight(told ? told.from : from)}`,
  ];
}
/** How long a line is, from the ground to the ground, in km. */
function lengthOf({ path }) {
  let sum = 0;
  for (let i = 1; i < path.length; i++) sum += Math.hypot(...path[i].map((v, k) => v - path[i - 1][k]));
  return sum;
}
