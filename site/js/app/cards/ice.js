// What the card says about icebergs: the largest of them, what their names mean, and where one has been.
import { state } from '../state.js';
import { clock, DAY } from '../time.js';
import { known } from '../know.js';
import { drift, readName } from '../../bergs.js';
import { courseOf } from '../../cyclones.js';
import { compass } from '../../astro.js';
import { angle } from '../../math.js';
import { compassWord, count, num, ordinal, upper } from '../../words.js';
import { esc, soft, story, button, back, rows, facts } from './parts.js';

const compare = b => (b.area && known.about?.icebergs ? known.about.icebergs.compare(b.area) : '');
const row = b => [`berg:${b.id}`, b.name, b.area ? `${num(b.area)} km²` : '', compare(b) && upper(compare(b))];

/** The largest, if we know how large they are. */
export const largest = () => state.nature?.ice.find(b => b.area) ?? null;
export function sayIce() {
  const b = largest();
  return b && compare(b) ? `The largest is ${b.name}, ${compare(b)}.` : '';
}
export function icebergs() {
  const { ice } = state.nature ?? {},
    { ICE, NAMES } = known.about?.icebergs ?? {};
  return [
    'Icebergs',
    `${back('Happening on Earth')}<h2>Icebergs</h2>
    ${ice ? `<p>${count(ice.length, 'giant')} ${ice.length === 1 ? 'is' : 'are'} drifting around Antarctica now. These are the largest:</p>${rows(ice.slice(0, 8).map(row))}` : soft(state.down.has('news from Earth') ? 'The list didn’t arrive. Trying again.' : 'Loading…')}
    ${ICE ? `<h3>Where they come from</h3>${story(...ICE)}<h3>What their names mean</h3>${story(...NAMES)}` : ''}
    <p class="soft" style="margin-top:12px">Their sizes and places are from the <a href="https://usicecenter.gov/Products/AntarcIcebergs" target="_blank" rel="noopener">US National Ice Center</a>, which looks for them on satellite pictures and updates its list about once a week. Where they have been comes through <a href="https://eonet.gsfc.nasa.gov/" target="_blank" rel="noopener">NASA</a>.</p>`,
  ];
}

export function sayBerg(b) {
  const { along } = drift(b.path);
  return along > 100 ? `It has drifted ${num(Math.round(along / 10) * 10)} km.` : 'It has hardly moved.';
}
export function berg({ berg: b }) {
  const { along, straight } = drift(b.path),
    { quarter, number, pieces, parent, from } = readName(b.name),
    { way, speed } = courseOf(b.path, 13 * 24),
    daily = speed * 24,
    [first] = b.path[0],
    [last, lat, lon] = b.path.at(-1),
    tracked = last - first > 20 * DAY,
    home = angle(compass(lat, lon).up, compass(state.place.lat, state.place.lon).up) * 6371;
  return [
    b.name,
    `${back('All icebergs')}<h2>${esc(b.name)}</h2>
    ${story(tale(b))}
    <p>The ${quarter} in its name says where it was first seen: ${from}. It was the ${ordinal(number)} there since 1978.${pieces ? ` The letter at the end means that it is a piece of ${esc(parent)}.` : ''}</p>
    ${facts([
      b.area && ['Size', `${num(b.area)} km²`],
      b.long && ['From end to end', `${num(b.long)} by ${num(b.wide)} km`],
      tracked && ['Has drifted', `${num(Math.round(along / 10) * 10)} km since ${clock.month(first)}`],
      tracked && along > 300 && ['From where it was then', `${num(Math.round(straight / 10) * 10)} km`],
      tracked && ['Lately', daily < 1.5 ? 'Hardly moving' : `${num(daily)} km a day, to the ${compassWord(way)}`],
      ['Last seen', clock.long(last)],
      [`From ${esc(state.place.name)}`, `${num(Math.round(home / 50) * 50)} km`],
    ])}
    ${button('Look for it in yesterday’s photo', 'nearer')}
    <p class="soft" style="margin-top:12px">Clouds hide this sea on most days. It may also have drifted on since it was last seen, by some 10 km a day.</p>`,
  ];
}
/** Its story, and how large it is. */
function tale(b) {
  const told = known.about?.icebergs.STORIES[b.name];
  return [compare(b) && `It is ${compare(b)}.`, told].filter(Boolean).join(' ');
}
