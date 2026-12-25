// What the card, the big sentence and the bar over the foot of the picture say about the constellation of somebody's days.
import { state, scene } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { called, ownDay } from '../born.js';
import { birthStar, forEyes, nightOf, ownLife, seenAt } from '../life.js';
import { LONGEST, MANY, acrossOf, layOf, seenWith } from '../../life.js';
import { YEAR } from '../../born.js';
import { lookToward } from '../../astro.js';
import { clockIn, compassWord, count, plural, upper } from '../../words.js';
import { back, button, doors, esc, facts, link, soft, story, toExplore } from './parts.js';
import { far } from './born.js';

const UTC = clockIn('UTC'),
  MONTHS = Array.from({ length: 12 }, (_, m) => UTC.month(Date.UTC(2001, m, 10)).replace(/ \d+$/, ''));
/** "August 21, 1991", "September 1997" or "2003", as exactly as somebody has told us. */
const dated = when => (when.length === 10 ? UTC.long(Date.parse(`${when}T12:00Z`)) : when.length === 7 ? `${MONTHS[+when.slice(5) - 1]} ${when.slice(0, 4)}` : when);
const about = () => known.about?.life;
/** What a constellation is called. */
const titleOf = l => l.name || (l.example ? 'The space age' : l.own ? 'The constellation of your life' : 'A constellation of days');
/** Those of its days that have a star. None as long as we are still looking for them. */
const cornersOf = l => (l.lay ? l.days.filter(d => d.i !== null) : []);

// --- The bar -------------------------------------------------------------------------------------------------------------------------------
export function lifeBar() {
  const l = state.life,
    { name: city } = state.place,
    ready = !!l.lay,
    at = ready && seenAt(l).at,
    many = cornersOf(l).length,
    mine = !l.own && ['Make your own', 'life:mine'],
    main =
      l.view === 'earth'
        ? ['From the side', 'life:view:side']
        : l.view === 'side'
          ? [l.playing && l.film ? 'Stop' : 'Let the light fly', 'playdays']
          : ['From the Earth', 'life:view'],
    ways = [
      ['earth', 'From the Earth', ready ? (many ? plural(many, 'star') : 'No star yet') : '…'],
      ['side', 'From the side', ready ? `${Math.round(l.far)} light-years` : '…'],
      (many || !ready || l.view === 'tonight') && ['tonight', `Over ${esc(city)}`, at ? (at - Date.now() < 864e5 ? clock.time(at) : clock.short(at)) : '…'],
    ].filter(Boolean);
  return [
    'echo',
    `<div class="speak">${[mine, main].filter(Boolean).map(([text, what]) => `<button data-do="${what}">${text}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="How to look at it">${ways.map(([key, name, more]) => `<button data-do="life:view:${key}" aria-pressed="${key === l.view}"><b>${more}</b>${name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------
/** "3.5 light-years", also for less than one. */
const travelled = ly => (ly < 0.95 ? 'less than a light-year' : `${ly.toFixed(1)} light-years`);
/** While the light is on its way: the last day that has come by then, and how far the light of the first one is. */
function onTheWay(l) {
  const at = Date.now() - l.ago * YEAR,
    days = l.days.filter(d => d.at <= at),
    [first] = days,
    last = days.at(-1);
  if (l.ago < 0) return ['The light flies on.', `By ${clock.month(at)}, other stars will be the ones for these days.`];
  if (!last) return [`${clock.month(at)}`, ''];
  const gone = (at - first.at) / YEAR;
  return [`${last.name}, ${last.when.slice(0, 4)}.`, days.length > 1 ? `The light of “${first.name}” is ${travelled(gone)} away by now.` : `Its light has set out, and is ${travelled(gone)} away by now.`];
}
export function sayLife() {
  const l = state.life;
  if (!l?.lay) return '';
  const corners = cornersOf(l),
    many = corners.length;
  if (l.view === 'tonight') return overTheCity(l);
  if (l.ago && (l.film || !l.playing)) return onTheWay(l);
  if (!many) return ['Its light has not come to any star yet.', `The first will be ${l.ahead.name}, in ${new Date(l.days[0].at + l.ahead.ly * YEAR).getUTCFullYear()}.`];
  if (l.view === 'side') return ['From the side it is a timeline.', 'The farther out a star, the longer ago its day. Today is down at the Earth.'];
  if (many === 1) return [`${called(corners[0].i)} stands for ${l.own && corners[0].name === 'Born' ? 'the day you were born' : `“${corners[0].name}”`}.`, l.own ? 'Its light left it then, and gets here now. With more days it becomes a figure.' : 'Its light left it then, and gets here now.'];
  const whose = l.example ? 'The space age' : l.name || (l.own ? 'Your days' : 'Somebody’s days');
  return [`${whose}, as a constellation.`, 'The light of each star set out on one of these days, and gets here now.'];
}
function overTheCity(l) {
  const { place } = state,
    corners = cornersOf(l),
    up = corners.filter(d => lookToward(place, d.dir, time.ms).el > 6);
  if (!up.length) return [`None of it is up over ${place.name} now.`, ''];
  const { az } = lookToward(place, layOf(up.map(d => d.dir)).out, time.ms),
    bright = up.filter(d => ['eyes', 'dark'].includes(seenWith(d.mag))).length,
    soon = time.ms - Date.now() < 864e5,
    all = up.length === corners.length;
  return [
    `${soon ? `At ${clock.time(time.ms)}` : upper(clock.day(time.ms))} it stands in the ${compassWord(az)}.`,
    `${all ? (corners.length === 1 ? 'Its star is up' : `All ${corners.length} of its stars are up`) : `${up.length} of its ${corners.length} stars are up`}, ${bright ? (bright === up.length ? 'bright enough for your eyes' : `${bright} of them bright enough for your eyes`) : 'but you need binoculars to see them'}.`,
  ];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------
/** What it takes to see a star. */
const SEEN = { eyes: 'Your eyes are enough', dark: 'You need a dark place', binoculars: 'You need binoculars', telescope: 'You need a telescope' };
/** From when its light is, if that is another year. */
const fromWhen = ({ i, gone, ly, when }) => {
  const year = new Date(Date.now() - ly * YEAR).getUTCFullYear();
  return i !== null && Math.abs(ly - gone) > 0.5 && year !== +when.slice(0, 4) ? `, light from about ${year}` : '';
};
function dayRow(l, d, k) {
  const { lat } = state.place,
    own = l.own ? `<button class="drop" data-do="life:drop:${k}" aria-label="Take out ${esc(d.name)}">×</button>` : '',
    below =
      d.i === null
        ? `Its light is on its way, and gets to ${l.ahead.name} in ${new Date(d.at + l.ahead.ly * YEAR).getUTCFullYear()}.`
        : `${esc(called(d.i))}, ${far(d.ly)} away${fromWhen(d)}. ${Math.abs(scene.sky.stars[d.i].dec - lat) > 84 ? `It never rises over ${esc(state.place.name)}` : SEEN[seenWith(d.mag)]}.`;
  return `<li><button${d.i === null ? ' disabled' : ` data-do="visit:${d.i}"`}><b>${esc(d.name)}</b><em>${l.own ? d.when.slice(0, 4) : dated(d.when)}</em><span>${below}</span></button>${own}</li>`;
}
const dayList = l => `<ul class="rows${l.own ? ' owned' : ''}">${l.days.map((d, k) => (d.gone ? dayRow(l, d, k) : `<li><button disabled><b>${esc(d.name)}</b><em>${d.when.slice(0, 4)}</em></button></li>`)).join('')}</ul>`;
/** To type in a day. The year is enough, except for the first one. */
function dayForm(first) {
  const { IDEAS = [] } = about() ?? {},
    had = new Set((ownLife()?.days ?? []).map(d => d.name)),
    ideas = IDEAS.filter(name => !had.has(name));
  return `<form data-life class="day">
    ${first ? '' : `<input name="name" maxlength="${LONGEST}" placeholder="What happened" autocomplete="off" aria-label="What happened">`}
    <span><input name="year" inputmode="numeric" maxlength="4" placeholder="Year" autocomplete="off" required aria-label="Year"><select name="month" aria-label="Month"><option value="">Month</option>${MONTHS.map((name, m) => `<option value="${m + 1}">${name}</option>`).join('')}</select><select name="day" aria-label="Day"><option value="">Day</option>${Array.from({ length: 31 }, (_, d) => `<option>${d + 1}</option>`).join('')}</select></span>
    <button class="act">${first ? 'Find its star' : 'Add this day'}</button></form>
    ${soft(first ? 'The year alone will do. It stays in this browser and is sent nowhere.' : 'The year alone will do.')}
    ${!first && ideas.length ? `<p class="links ideas">${ideas.map(name => link(esc(name), `life:idea:${esc(name)}`)).join('')}</p>` : ''}`;
}
/** When it stands best over the city. */
function whenUp(l) {
  if (!cornersOf(l).length) return '';
  const night = nightOf(l),
    { name } = state.place,
    all = cornersOf(l).length,
    many = n => (n === all ? (all === 1 ? 'its star is' : `all ${all} of its stars are`) : `${n} of its ${all} stars ${n === 1 ? 'is' : 'are'}`);
  const tonight = !night.dark ? `It doesn’t get dark over ${name} tonight.` : night.up ? `Tonight it stands best at ${clock.time(night.at)}, when ${many(night.up)} up over ${name}.` : `Tonight none of it is up over ${name} while it is dark.`;
  return story(`${tonight}${night.later ? ` Around ${clock.short(night.later.at)}, ${many(night.later.up)} up in the evening, and higher.` : ''}`, l.view === 'tonight' && 'The curve at the foot of the page shows how well it stands from hour to hour.');
}
const theFacts = l => {
  const corners = cornersOf(l);
  if (!corners.length) return '';
  return facts([
    ['For your eyes', `${forEyes(l)} of ${plural(corners.length, 'star')}`],
    ['Farthest', far(l.far)],
    corners.length > 1 && ['Across the sky', plural(Math.round(acrossOf(corners.map(d => d.dir))), 'degree')],
  ]);
};
/** The first page: ours as an example, and the question for the first day. */
function invite(l) {
  const kept = ownDay(),
    { INTRO = [] } = about() ?? {};
  return `${story(INTRO[0])}
    <h3>The day you were born</h3>
    ${kept ? `${button(`Begin with ${dated(kept.day)}`, 'life:born')}${soft('You told Afar that day on another page. It stays in this browser and is sent nowhere.')}` : dayForm(true)}
    ${story(...INTRO.slice(1))}
    <h3>In the picture: the space age</h3>${dayList(l)}${whenUp(l)}`;
}
/** The visitor's own. */
function mine(l) {
  const full = l.days.length >= MANY,
    elsewhere = birthStar(l);
  return `<label class="called"><input data-life-name maxlength="${LONGEST}" value="${esc(l.name)}" placeholder="Give it a name" autocomplete="off" aria-label="The name of your constellation"></label>
    ${dayList(l)}
    <h3>${full ? `That is ${count(MANY, 'day')}, and all that fit` : l.days.length > 1 ? 'Another day' : 'Add a second day'}</h3>
    ${full ? '' : dayForm(false)}
    ${cornersOf(l).length > 1 ? `<h3>Your figure</h3>${theFacts(l)}` : ''}
    ${whenUp(l)}
    ${elsewhere ? soft(`On the page about your birthday, its star is ${esc(elsewhere)}. That one stands too far from the others.`) : ''}
    ${cornersOf(l).length > 1 ? button('Other stars for the same days', 'life:other', true) : ''}
    ${button('Copy a link to it', 'life:link', true)}
    ${soft('Your days stay in this browser. They leave it only in that link.')}
    <p class="links">${link('See the space age instead', 'life:space')}${link('Forget all of it', 'life:forget')}</p>`;
}
const others = l => `${l.whose === 'space-age' ? story(about()?.INTRO[0]) : soft('Somebody has sent you these days as a link.')}${button(ownLife() ? 'See your own' : 'Make your own', 'life:mine')}${dayList(l)}${theFacts(l)}${whenUp(l)}`;
export function life() {
  const l = state.life,
    { HOW = [], FROM = [], TIMELINE = '' } = about() ?? {},
    title = l.example && l.whose === 'mine' ? 'The constellation of your life' : titleOf(l);
  return [
    title,
    `${l.view === 'earth' ? toExplore : back()}<h2>${esc(title)}</h2>
    ${l.own ? mine(l) : l.whose === 'mine' ? invite(l) : others(l)}
    ${l.view === 'side' || l.own ? story(TIMELINE) : ''}
    ${HOW.length ? `<h3>How right is this?</h3>${story(...HOW)}` : ''}
    ${FROM.length ? doors(FROM) : ''}`,
  ];
}
