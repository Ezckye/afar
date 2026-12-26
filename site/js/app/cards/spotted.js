// What the card, the big sentence, the bar and the strip say about those who could have found us.
import { narrow, scene, state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { ownDay } from '../born.js';
import { magnified } from '../spotted.js';
import { inWords } from '../../film.js';
import { YEAR, crossersFrom, missing, spanOf, yearOf, SIZES } from '../../spotted.js';
import { seenWith } from '../../life.js';
import { sunFrom } from '../../stars.js';
import { DAY } from '../../astro.js';
import { num, whole } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, rows, soft, story, toExplore } from './parts.js';

const TITLE = 'Who could have found us',
  about = () => known.about?.spotted ?? {},
  texts = () => about().SPOTTED ?? { text: [], there: '', days: '', own: '' },
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? ''),
  PLANETS = { mercury: 'Mercury', venus: 'Venus', earth: 'Earth', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune' };

// --- What the sentences leave a gap for ------------------------------------------------------------------------------------------------------------------
/** "7.9", "60", "1,100" */
const farIn = ly => (ly < 20 ? ly.toFixed(1) : num(Number(ly.toPrecision(ly < 100 ? 2 : 3))));
/** A year as exactly as one can know it: "1960", "6500", "the year 900", "900 BC". */
export function roughly(year, now = 2026) {
  const step = Math.abs(year - now) < 300 || Math.abs(year) < 50 ? 10 : 100,
    y = Math.round(year / step) * step || 10;
  return y < 0 ? `${-y} BC` : y < 1000 ? `the year ${y}` : String(y);
}
/** When the light that shows the Earth in front of the Sun gets there for the first time, and for the last, as years. Null for an end that is too far off to say. */
function spanFor(star) {
  star.span ??= spanOf(star.i === undefined ? star : scene.sky.stars[star.i], yearOf(state.spotted.from)) ?? {};
  const { from = null, to = null } = star.span,
    ly = star.ly ?? 0;
  return { from: from === null ? null : from + ly, to: to === null ? null : to + ly };
}
/** The Earth takes one part in so many of the sunlight away, seen from there. */
const partOf = star => num(Number((1 / missing(Math.abs(star.crossing.by), SIZES.earth)).toPrecision(2)));
const later = star => spanFor(star).from > yearOf(Date.now());
function valuesOf(w, star = w.star) {
  const { from, to } = spanFor(star),
    n = w.stars.filter(s => s.i !== undefined).length,
    all = scene.sky.stars.length;
  return {
    city: w.place.name,
    n: num(n),
    all: num(all),
    share: num(Math.round(all / n / 10) * 10),
    star: star.name || 'This star',
    ly: star.ly ? farIn(star.ly) : '',
    date: clock.long(star.crossing.ms),
    left: star.ly ? roughly(yearOf(w.from) - star.ly) : '',
    part: partOf(star),
    much: star.ly ? inWords(Number(magnified(star).toPrecision(1))) : '',
    hours: star.crossing.hours < 9.95 ? star.crossing.hours.toFixed(1) : Math.round(star.crossing.hours),
    from: from === null ? '' : roughly(from),
    to: to === null ? '' : roughly(to),
  };
}
/** What is different about this city or this star. See SAY in about/spotted.js. */
const casesOf = (w, { star } = w) => [w.low && 'low', star.ly && sunFrom(star.ly) > 6 && 'faint', !later(star) && 'since', spanFor(star).from === null && 'always', spanFor(star).to === null && 'ever'].filter(Boolean);

// --- The bar and the strip -----------------------------------------------------------------------------------------------------------------------------------
export function spottedBar() {
  const w = state.spotted,
    { PARTS } = about();
  if (w.waiting || !PARTS) return [];
  const values = valuesOf(w);
  return [
    'echo',
    `${scene.calm ? `<div class="speak"><button data-do="spotted:next">${w.over ? 'From the start' : 'Next'}</button></div>` : ''}
    <div class="picks calls" role="group" aria-label="Where to watch from">${Object.entries({ ...PARTS, ...(w.low && { spot: PARTS.low }), low: null }).filter(([, words]) => words).map(([key, [name, more]]) => `<button data-do="spotted:part:${key}" aria-pressed="${key === w.part}"><b>${esc(fill(name, values))}</b>${esc(fill(more, values))}</button>`).join('')}</div>`,
  ];
}
/** The seconds of the film: its parts, and in between the months of the year. */
export function spottedStrip() {
  const { film, from, star } = state.spotted,
    { parts, year, long } = film,
    small = narrow(),
    first = new Date(from),
    months = Array.from({ length: 12 }, (_, i) => Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1 + i, 1, 12)).filter(ms => ms < from + YEAR);
  return {
    fixed: [0, long * (small ? 1.1 : 1.04)],
    clock: { full: u => (u < parts.year ? 'Midnight' : u < parts.disc ? clock.long(from + year.at(u - parts.year) * DAY) : u < parts.there ? 'From outside' : star.name) },
    ticks: [
      [0, 'Midnight'],
      ...months.map((ms, i) => [parts.year + year.when((ms - from) / DAY), clock.short(ms).replace(/[\s\d.]+/g, ''), i % 3 === 0]),
      [parts.disc, 'The disc', true],
      [parts.there, star.name || 'The star', true],
    ],
  };
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------------------------
export function saySpotted() {
  const w = state.spotted,
    { SAY, TOLD } = about();
  if (w?.trouble) return ['The list of the stars didn’t get here.', 'Load the page again.'];
  if (!SAY || !w || w.waiting) return [`${TITLE}.`, ''];
  if (w.stage.startsWith('at ')) {
    const star = w.stars.find(s => s.key === w.stage.slice(3));
    return [`${clock.short(star.crossing.ms)}: ${star.name}.`, fill(TOLD[star.key]?.why, valuesOf(w, star))];
  }
  const said = casesOf(w).reduce((all, key) => ({ ...all, ...all[key] }), SAY[w.stage]),
    values = valuesOf(w);
  return [whole(fill(said.line, values)), fill(w.stage === 'star' ? TOLD[w.star.key]?.here : said.why, values)];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------------------------
/** Which of them come next, from the day that is on the picture. The one that the film ends at has a dot. */
function next(w) {
  const list = w.stars.filter(s => s.name).sort((a, b) => a.day - b.day),
    day = w.part === 'year' ? Math.max(0, w.film.year.at(w.u - w.film.parts.year)) : 0,
    first = list.findIndex(s => s.day >= day - 0.6),
    shown = [...list, ...list].slice(Math.max(0, first), Math.max(0, first) + 8);
  return `<ul class="rows marked">${shown
    .map(s => `<li><button data-do="${s.ly ? 'spotted:' : 'open:star/'}${s.key}"${s === w.star ? ' aria-current="true"' : ''}><b>${esc(s.name)}</b><em>${clock.short(s.crossing.ms)}</em><span>${s.ly ? `${farIn(s.ly)} light-years away.` : 'Nobody knows how far away.'}${w.told.includes(s) ? ' It is in the film.' : ''}</span></button></li>`)
    .join('')}</ul>`;
}
const SEEN = { eyes: 'By eye', dark: 'By eye, in a dark place', binoculars: 'With binoculars', telescope: 'With a telescope' };
/** The star from which we look at the Sun. */
function starFacts(w) {
  const { star } = w,
    { from, to } = spanFor(star),
    crossers = (star.crossers ??= crossersFrom(star.dir, w.from)).filter(key => key !== 'earth').map(key => PLANETS[key]);
  return facts([
    ['Distance', star.ly ? `${farIn(star.ly)} light-years` : 'Nobody knows'],
    ['Its day', clock.long(star.crossing.ms)],
    ['It takes', `${valuesOf(w).hours} hours`],
    ['Light missing', `1 part in ${partOf(star)}`],
    [later(star) ? 'First light there' : 'Since', from === null ? 'Thousands of years' : `About ${roughly(from)}`],
    ['Until', to === null ? 'Nobody can say' : `About ${roughly(to)}`],
    ['Crosses as well', crossers.join(' and ')],
    ['Seen from here', star.i === undefined ? 'With a telescope' : SEEN[seenWith(star.mag)]],
  ]);
}
/** What comes by on the visitor's own birthday, if they have said when that is. */
function birthday(w) {
  const own = ownDay();
  if (!own) return '';
  const [, month, day] = own.day.split('-').map(Number),
    first = new Date(w.from).getUTCFullYear(),
    ms = [first, first + 1].map(y => Date.UTC(y, month - 1, day, 12)).find(t => t >= w.from) ?? w.from,
    star = w.stars.filter(s => s.name && s.ly).reduce((best, s) => (Math.abs(s.crossing.ms - ms) < Math.abs(best.crossing.ms - ms) ? s : best));
  return `<h3>On your birthday</h3>${story(fill(texts().own, { day: clock.short(ms), star: star.name }))}${button(`Look back from ${star.name}`, `spotted:${star.key}`, true)}`;
}
const part = ({ head, text } = { text: [] }, values) => (head ? `<h3>${head}</h3>${story(...text.map(line => fill(line, values)))}` : '');
export function spotted() {
  const w = state.spotted,
    t = texts(),
    head = `${toExplore}<h2>${TITLE}</h2>`;
  if (w.waiting) return [TITLE, `${head}${story(t.text[0])}${w.trouble ? soft('The list of the stars didn’t get here. Load the page again.') : ''}`];
  const v = valuesOf(w),
    { star } = w,
    more = fill(about().TOLD?.[star.key]?.more, v);
  return [
    TITLE,
    `${head}${story(...t.text.map(text => fill(text, v)))}
    <h3>The next days</h3>${story(t.days)}${next(w)}
    <h3>Seen from ${esc(v.star)}</h3>${story(more, fill(t.there, v))}${starFacts(w)}${button('Look back from there', `spotted:${star.key}`)}${star.i === undefined ? '' : button('About this star', `open:star/${star.key}`, true)}
    ${birthday(w)}
    ${part(t.light, v)}${part(t.others, v)}${part(t.life, v)}
    <h3>Where it is tonight</h3>${story(`At midnight, look ${w.south ? 'north' : 'south'}, ${w.low ? 'where it stays below the ground or just above it today' : 'and up'}.`)}<p style="margin-top:12px">${link('From another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    ${part(t.how, v)}
    <h3>More of this</h3>${rows((t.more ?? []).map(([to, name, text]) => [`open:${to}`, name, '', text]))}
    <h3>Where this comes from</h3>${doors(t.from ?? [])}`,
  ];
}
