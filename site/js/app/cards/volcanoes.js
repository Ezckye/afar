// What the card says about volcanoes: which are erupting, the closest one, and what is special about one that is open.
import { state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { landmarksOn } from '../landmarks.js';
import { erupting, noteOn } from '../nature.js';
import { compass } from '../../astro.js';
import { angle, dot } from '../../math.js';
import { beginning, yearWords } from '../../volcanoes.js';
import { count, num, stop, upper } from '../../words.js';
import { esc, soft, story, back, rows, edges, toLandmark } from './parts.js';

const isBusy = m => m.now && !m.now.quiet;
/** In a list: its name, where it is, and something more about it. */
export const row = (m, more = '') => [toLandmark(m), esc(m.name), esc(upper(m.where)), more];
/** What this week's report says about it, if it is not just erupting as it did before. */
const lately = m => (m.now.fresh ? 'New this week' : m.now.quiet ? 'Restless, but not erupting' : '');
const opening = m => esc(beginning(known.about.landmarks.describe(m).text[0], 0));

export function sayVolcanoes() {
  const busy = erupting().filter(isBusy).length;
  return busy ? `${count(busy, 'volcano', 'volcanoes')} made news with an eruption this week.` : '';
}
/** The closest one to the visitor, which may be closer than they think. */
function closest() {
  const { up } = compass(state.place.lat, state.place.lon);
  const m = landmarksOn('earth').reduce((best, m) => (m.number && (!best || dot(m.up, up) > dot(best.up, up)) ? m : best), null);
  return m && { m, far: angle(m.up, up) * 6371 };
}
export function volcanoes() {
  const now = erupting(),
    near = closest(),
    { WHY, FAMOUS } = known.about?.volcanoes ?? {},
    famous = FAMOUS && near ? FAMOUS.map(number => landmarksOn('earth').find(m => m.number === number)) : [];
  return [
    'Volcanoes',
    `${back('Happening on Earth')}<h2>Volcanoes</h2>
    <p>At any time, 40 to 50 volcanoes are erupting, and most do it quietly.${now.length ? ' These made news this week:' : ''}</p>
    ${now.length ? rows(now.map(m => row(m, lately(m)))) : state.nature && near ? '' : soft('Loading…')}
    ${near ? `<h3>Closest to ${esc(state.place.name)}</h3>${rows([[toLandmark(near.m), esc(near.m.name), `${num(near.far)} km`, `${esc(upper(near.m.where))}. ${near.m.last === null ? 'Nobody knows when it last erupted' : `It last erupted ${yearWords(near.m.last)}`}`]])}` : ''}
    ${famous.length ? `<h3>Worth a visit</h3>${rows(famous.map(m => row(m, opening(m))))}` : ''}
    ${WHY ? `<h3>Why are they there?</h3>${story(...WHY)}` : ''}
    <h3>Show</h3>${edges()}
    <p class="soft" style="margin-top:12px">These are all volcanoes that have erupted since the last ice age, or may have. The glowing ones are in this week’s report by the <a href="https://volcano.si.edu/" target="_blank" rel="noopener">Smithsonian Institution</a>, the orange ones have erupted since 1800, and the pale ones have been silent for longer.</p>`,
  ];
}

export const sayVolcano = m => (isBusy(m) ? 'It is erupting.' : m.now ? 'It is restless.' : m.last === null ? '' : `It last erupted ${yearWords(m.last)}.`);
/** What the card about a place on the ground also says if it is a volcano: { facts, news, more }. */
export function volcanoNotes(m) {
  const { FORMS, SIZES } = known.about.volcanoes,
    note = noteOn(m.number),
    [shape, how] = FORMS[m.form];
  return {
    facts: [
      m.high < 0 ? ['Its top', `${num(-m.high)} m below the sea`] : ['Height', `${num(m.high)} m`],
      ['Last eruption', isBusy(m) ? 'Going on now' : m.last === null ? 'Not known' : upper(yearWords(m.last))],
    ],
    news: m.now ? `<h3>This week</h3><p>${esc(m.now.text)}</p>${soft(`From the report for the week that ended ${stop(clock.day(m.now.until))}`)}` : '',
    more: `${m.story || m.what ? `<h3>${shape}</h3>${story(how)}` : ''}<h3>Its history</h3>${note ? `<p>${esc(note)}</p>` : soft('Loading…')}${m.largest ? `<p>The largest eruption that we know of, ${yearWords(m.largestIn)}, threw out more than ${SIZES[Math.min(7, m.largest)]} of ash and rock.</p>` : ''}
      <p style="margin-top:8px"><a href="https://volcano.si.edu/volcano.cfm?vn=${m.number}" target="_blank" rel="noopener">More at the Smithsonian</a></p>`,
  };
}
