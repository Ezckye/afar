// What the card says about yesterday's fires.
import { state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { inCountry } from '../landmarks.js';
import { compass } from '../../astro.js';
import { dot } from '../../math.js';
import { num, plural, upper } from '../../words.js';
import { esc, soft, story, back, facts } from './parts.js';

const NEAR = 300; // km
let counted = {};
/** How many burned near the visitor. The card asks again and again, so remember. */
function around(place, cells) {
  if (counted.place !== place || counted.cells !== cells) {
    const { up } = compass(place.lat, place.lon),
      least = Math.cos(NEAR / 6371);
    counted = { place, cells, count: cells.reduce((sum, c) => sum + (dot(compass(c.lat, c.lon).up, up) > least ? c.count : 0), 0) };
  }
  return counted.count;
}

export const sayFires = () => (state.fires ? `Satellites counted ${num(state.fires.count)} spots of fire in one day.` : '');
export function fires() {
  const { fires: f, place } = state,
    { FIRES } = known.about?.fires ?? {},
    near = f && around(place, f.cells);
  return [
    'Fires',
    `${back('Happening on Earth')}<h2>Fires</h2>
    ${f ? `<p>In the 24 hours up to ${clock.day(Date.parse(f.day + 'T12:00Z')).replace(/^on /, '')}, satellites counted ${num(f.count)} spots of fire. ${near ? `${plural(near, 'of them was', 'of them were')} within ${NEAR} km of ${esc(place.name)}.` : `None were within ${NEAR} km of ${esc(place.name)}.`}</p><h3>Where most of them are</h3>${facts(f.countries.slice(0, 8).map(([country, count]) => [esc(upper(inCountry(country).replace(/^the /, ''))), num(count)]))}` : soft('Loading…')}
    ${FIRES ? `<h3>What the satellites see</h3>${story(...FIRES)}` : ''}
    <p class="soft" style="margin-top:12px">Every glowing dot on the globe stands for the fires in 20 by 20 km. They are found by <a href="https://firms.modaps.eosdis.nasa.gov/" target="_blank" rel="noopener">NASA’s FIRMS</a>. For anything that matters, listen to the authorities where you are: smoke and clouds can hide a fire from a satellite, and it only passes a few times a day.</p>`,
  ];
}
