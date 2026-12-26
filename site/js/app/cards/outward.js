// What the card, the big sentence and the bar over the foot of the picture say about the way out from a photo in the grass.
import { scene, state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { farAway, isSnow, photo, stationFar, voyagerFar } from '../outward.js';
import { awayAt, outwardWhat } from '../../outward.js';
import { distance, num } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, rows, soft, story, toExplore } from './parts.js';

const TITLE = 'Out from a photo of you',
  about = () => known.about?.outward ?? {},
  texts = () => about().OUTWARD ?? { text: {}, honest: '', hand: '', real: [], how: [], before: '', more: [], from: [] },
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

// --- What the sentences leave a gap for ------------------------------------------------------------------------------------------------------------
/** "8 min 11 s" */
const precisely = s => `${Math.floor(Math.round(s) / 60)} min ${Math.round(s) % 60} s`;
function valuesOf(w) {
  const { sunlight, moon, star } = w.facts,
    station = stationFar(w),
    voyager = voyagerFar(w);
  return {
    place: w.place.name,
    date: clock.long(w.ms),
    station: station ? distance(station) : '',
    satellites: state.data.satellites ? num(state.data.satellites.count) : 'Thousands',
    moon: distance(moon),
    sunlight: precisely(sunlight),
    voyager: voyager ? `${Math.round(voyager / 3600)} hours` : 'about a day',
    star: clock.month(star),
  };
}
/** What is different about this photo, this place, or this day. See SAY in about/outward.js. */
const casesOf = w => [!photo.own && 'example', !w.town && 'lone', isSnow(w.place) && 'snow', w.light?.el < -0.8 && 'dark', !stationFar(w) && 'alone'].filter(Boolean);
/** Which of the ways to say where the photo lies fits. */
const liesIn = w => (isSnow(w.place) ? 'snow' : w.town ? 'park' : 'lone');
/** What a stop is called there, and what there is to see: [name, text]. */
const stopOf = (w, key) => about().WILD?.[liesIn(w)]?.[key] ?? about().STOPS[key];

// --- The bar ---------------------------------------------------------------------------------------------------------------------------------------
/** The stops that have a button, and those that only the card has as well. */
const ON_BAR = ['you', 'town', 'high', 'station', 'moon', 'planets', 'star', 'galaxy', 'andromeda', 'walls', 'edge'];
/** What stands in the address of a stage. The first one is the film from its beginning. */
const toStage = ({ key, log }) => (key === 'you' ? '' : outwardWhat({ at: log }));
/** The last of these stops that is behind us. */
function passed(w, keys) {
  if (w.stage === 'again') return 'you';
  const order = w.film.stages.map(s => s.key),
    now = w.stage === 'back' ? order.length - 1 : order.indexOf(w.stage);
  return keys.findLast(key => order.indexOf(key) <= now);
}
export function outwardBar() {
  const w = state.outward,
    { STOPS } = about();
  if (w.waiting || !STOPS) return [];
  const now = passed(w, ON_BAR),
    stops = w.film.stages.filter(s => ON_BAR.includes(s.key));
  return [
    'echo',
    `<div class="speak"><button data-do="outward:do:choose">${photo.own ? 'Another photo' : 'Take your photo'}</button>${scene.calm ? `<button data-do="outward:do:next">${w.stage === 'edge' ? 'From the start' : 'Next'}</button>` : ''}</div>
    <div class="picks calls" role="group" aria-label="How far away">${stops.map(s => `<button data-do="outward:${toStage(s)}" aria-pressed="${s.key === now}"><b>${stopOf(w, s.key)[0]}</b>${farAway(awayAt(s.log))}</button>`).join('')}</div>`,
  ];
}

// --- The sentence ----------------------------------------------------------------------------------------------------------------------------------
export function sayOutward() {
  const w = state.outward,
    { SAY } = about();
  if (w?.trouble) return ['The example photo didn’t get here.', 'Take one of your own, or load the page again.'];
  if (!SAY || !w || w.waiting) return [`${TITLE}.`, ''];
  const said = casesOf(w).reduce((all, key) => ({ ...all, ...all[key] }), SAY[w.stage]),
    values = valuesOf(w);
  return [fill(said.line, values), fill(said.why, values)];
}

// --- The card --------------------------------------------------------------------------------------------------------------------------------------
/** What there is to see on the way, and how far away one is there. The one that is on the picture has a dot. */
function stages(w) {
  const { STOPS = {} } = about(),
    list = w.film.stages.filter(s => STOPS[s.key]),
    now = passed(w, Object.keys(STOPS));
  return `<ul class="rows marked">${list.map(s => `<li><button data-do="outward:${toStage(s)}"${s.key === now ? ' aria-current="true"' : ''}><b>${esc(stopOf(w, s.key)[0])}</b><em>${farAway(awayAt(s.log))}</em><span>${esc(stopOf(w, s.key)[1])}</span></button></li>`).join('')}</ul>`;
}
export function outward() {
  const w = state.outward,
    t = texts(),
    head = `${toExplore}<h2>${TITLE}</h2>`,
    choose = button(photo?.own ? 'Take another photo' : 'Take your photo', 'outward:do:choose');
  if (w.waiting) return [TITLE, `${head}${story(fill(t.text.park, { place: state.place.name }))}${choose}${soft(t.honest)}`];
  const v = { ...valuesOf(w), made: t.made[liesIn(w)] };
  return [
    TITLE,
    `${head}${story(fill(t.text[liesIn(w)], v))}
    ${choose}${photo.own ? button('Make a clip of it', 'clip', true) : ''}${soft(t.honest)}
    <h3>What you pass, and how far away you are then</h3>${stages(w)}${story(t.hand)}
    <h3>On this day</h3>${facts([
      ['The day', v.date],
      ['The Moon', `${v.moon} away`],
      ['Sunlight', `${v.sunlight} old`],
      ['The Space Station', v.station && `${v.station} away`],
      ['Voyager 1', `${v.voyager} by radio`],
      ['The next star', `As in ${v.star}`],
    ])}<p style="margin-top:12px">${link('From another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    <h3>What is real here</h3>${story(...t.real.map(text => fill(text, v)))}
    <h3>How right is this?</h3>${story(...t.how.map(text => fill(text, v)))}
    <h3>Others who went this way</h3>${story(w.town ? `${t.before} ${t.bow}` : t.before)}
    <h3>More of this</h3>${rows(t.more.map(([to, name, text]) => [`open:${to}`, name, '', text]))}
    <h3>Where this comes from</h3>${doors(t.from)}`,
  ];
}
