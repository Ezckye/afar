// What the card says about tropical storms: the ones out there now, and one of them up close.
import { state } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { cityNear, inCountry } from '../landmarks.js';
import { compass } from '../../astro.js';
import { angle } from '../../math.js';
import { STRENGTHS } from '../../scene/signs.js';
import { KNOT, courseOf, inWords, lengthOf, peakOf, strength, unnamed, whereAt } from '../../cyclones.js';
import { compassWord, count, num, ordinal, upper } from '../../words.js';
import { esc, soft, story, back, rows, facts, key } from './parts.js';

/** Winds in km/h, to the nearest five, which is as well as anyone knows them. */
export const windOf = knots => `${num(Math.round((knots * KNOT) / 5) * 5)} km/h`;
const roughly = km => num(km < 100 ? Math.round(km / 10) * 10 : Math.round(km / 50) * 50);
/** “1,250 km from Port Louis in Mauritius”. */
function placeWords(at) {
  const near = cityNear(at);
  if (!near) return '';
  const { name, country } = near.m;
  return `${near.far < 60 ? 'close to' : `${roughly(near.far)} km from`} ${esc(name)}${country === name ? '' : ` in ${esc(inCountry(country))}`}`;
}
const latest = c => whereAt(c.path, Date.now());
/** In a list: its name, its winds, and what and where it is. */
export const row = c => {
  const now = latest(c),
    where = placeWords(now);
  return [`cyclone:${c.id}`, esc(c.name), c.over ? `Ended ${clock.short(c.path.at(-1)[0])}` : windOf(now.knots), c.over ? `At its strongest a ${inWords(at(peakOf(c.path)))}` : `${upper(inWords(now))}${where && `, ${where}`}`];
};
const at = ([, lat, lon, knots]) => ({ lat, lon, knots });

/** The ones that are still going. */
export const stormsNow = () => state.nature?.storms.filter(c => !c.over) ?? [];
export function sayStorms() {
  if (!state.nature) return '';
  const [c] = stormsNow();
  return c ? `${c.name} has winds of ${windOf(latest(c).knots)}.` : 'No tropical storm anywhere right now.';
}
export function storms() {
  const now = stormsNow(),
    past = state.nature?.storms.filter(c => c.over) ?? [],
    { STORMS } = known.about?.cyclones ?? {};
  const list = !state.nature
    ? soft(state.down.has('news from Earth') ? 'The list didn’t arrive. Trying again.' : 'Loading…')
    : now.length
      ? `<p>${count(now.length, 'tropical storm')} ${now.length === 1 ? 'is' : 'are'} turning right now.</p>${rows(now.map(row))}`
      : '<p>There is no tropical storm anywhere right now. About 85 form every year.</p>';
  return [
    'Storms',
    `${back('Happening on Earth')}<h2>Storms</h2>${list}
    ${past.length ? `<h3>Ended lately</h3>${rows(past.map(row))}` : ''}
    ${STORMS ? `<h3>What they are</h3>${story(...STORMS)}` : ''}
    <h3>Their colors</h3>${key(STRENGTHS.map((color, i) => [color, i === 0 ? 'Not yet a storm' : i === 1 ? 'Tropical storm' : `Category ${i - 1}`]).reverse())}
    <p class="soft" style="margin-top:12px">Where they are comes from the hurricane centers of the United States, through <a href="https://eonet.gsfc.nasa.gov/" target="_blank" rel="noopener">NASA</a>. Their winds are the strongest that last for a minute.</p>`,
  ];
}

export const sayCyclone = c => `${upper(inWords(latest(c)))}.`;
export function cyclone({ cyclone: c }) {
  const now = latest(c),
    s = strength(now.knots),
    peak = peakOf(c.path),
    { way, speed } = courseOf(c.path),
    [last] = c.path.at(-1),
    where = placeWords(now),
    number = unnamed(c.name),
    { MEANS } = known.about?.cyclones ?? {},
    home = angle(compass(now.lat, now.lon).up, compass(state.place.lat, state.place.lon).up) * 6371;
  return [
    c.name,
    `${back('All storms')}<h2>${esc(c.name)}</h2>
    <p>${c.over ? `It ended ${clock.day(last)}${where && `, ${where}`}. At its strongest it was a ${inWords(at(peak))}.` : `A ${inWords(now)}${where && `, ${where}`}.`}${number ? ` It has no name yet. The number says that it is the ${ordinal(number.number)} of this season ${number.sea}.` : ''}</p>
    ${facts([
      !c.over && ['Strongest winds', windOf(now.knots)],
      (c.over || peak[3] > now.knots) && ['At its strongest', `${windOf(peak[3])}, ${clock.short(peak[0])}`],
      !c.over && ['On its way', speed < 4 ? 'Hardly moving' : `${upper(compassWord(way))} at ${num(speed)} km/h`],
      ['Has come', `${roughly(lengthOf(c.path))} km since ${clock.short(c.path[0][0])}`],
      !c.over && [`From ${esc(state.place.name)}`, `${roughly(home)} km`],
    ])}
    ${!c.over && MEANS?.[s] ? `<h3>Where a storm like this comes ashore</h3>${story(MEANS[s])}` : ''}
    <p class="soft" style="margin-top:12px">${c.over ? '' : time.borrowed ? `You see it as it was ${clock.soon(time.ms)}, when a satellite photographed these clouds. The numbers are from ${clock.soon(last)}. ` : `The numbers are from ${clock.soon(last)}. The clouds are from the day before, so they lag behind the sign. `}This is not a forecast. If you live near one, listen to your own weather service.</p>`,
  ];
}
