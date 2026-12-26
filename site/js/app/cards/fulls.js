// What the card, the big sentence, the bar and the strip say about every full Moon of a life.
import { scene, state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { today } from '../born.js';
import { deepOf } from '../fulls.js';
import { FIRST } from '../../born.js';
import { THOUSAND, ageAt, pictureAt } from '../../fulls.js';
import { wasHidden } from '../../nights.js';
import { clamp } from '../../math.js';
import { count, num, whole } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, rows, soft, story, toExplore } from './parts.js';

const TITLE = 'Your life in full Moons',
  about = () => known.about?.fulls ?? {},
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

// --- What the sentences leave a gap for ------------------------------------------------------------------------------------------------------------------------
/** "12 years old", or for the first year "5 months old" */
function ageWords(from, ms) {
  const years = Math.floor(ageAt(from, ms)),
    months = Math.floor(ageAt(from, ms) * 12);
  return years >= 2 ? `${years} years old` : months >= 2 ? `${months} months old` : 'just born';
}
/** Of how many of them we know what the weather was like, and how many of those were hidden. */
function weatherOf({ list, now, hidden }) {
  const known = hidden ? list.slice(0, now).flatMap(m => (hidden.has(m.key) ? [hidden.get(m.key)] : [])) : [];
  return { known: known.length, hid: known.filter(wasHidden).length };
}
function valuesOf(w) {
  const { list, now, film, special, place } = w,
    { known, hid } = weatherOf(w),
    [widest, narrowest] = film.ends,
    next = list[now],
    dark = special.whole.length || special.part.length;
  return {
    city: place.name,
    start: w.own ? 'the day you were born' : 'people first landed there',
    first: clock.long(list[0].full),
    last: clock.long(list[Math.max(0, now - 1)].full),
    n: num(now),
    percent: Math.round(100 * (widest.wide / narrowest.wide - 1)),
    dark: count(dark, '', '').trim(),
    hidden: num(hid),
    share: count(Math.round((10 * hid) / Math.max(1, known)), '', '').trim().toLowerCase(),
    thousandth: clock.month(list[THOUSAND - 1].full),
    next: clock.long(next.full),
    time: clock.time(next.ms),
    high: Math.round(next.el),
  };
}
/** What is different about this city or this visitor. See SAY in about/fulls.js. */
function casesOf(w) {
  const { list, now, special, own } = w,
    { known, hid } = weatherOf(w);
  return [
    !own && 'landing',
    now >= THOUSAND && 'past',
    !special.whole.length && 'partly',
    !known ? 'none' : (known < now - 1 || !hid) && 'some',
    list[now].el < 1 && 'low',
  ].filter(Boolean);
}
/** What is special about one of them, in the order in which it is said. */
function kindOf(w, m) {
  const { special: s, now, own } = w;
  if (m.n === now + 1) return 'next';
  if (m.n === THOUSAND) return 'thousandth';
  if (m.n > now) return 'ahead';
  if (m.n === 1) return 'first';
  if (s.whole.includes(m.n)) return 'dark';
  if (m.n === s.widest) return 'widest';
  if (m.n === s.narrowest) return 'narrowest';
  if (own && s.dates.includes(m.n)) return 'birthday';
  if (s.part.includes(m.n)) return 'partly';
  if (s.blue.has(m.n)) return 'blue';
  return m.el < 1 ? 'low' : 'usual';
}
function told(w, m) {
  const { ONE } = about(),
    kind = kindOf(w, m),
    values = { ...valuesOf(w), i: num(m.n), km: num(m.far), age: ageWords(w.from, m.full).replace(/ old$/, m.n > w.now ? '' : ' old'), years: Math.round(ageAt(w.from, m.full)), deep: m.gone && deepOf(m) };
  if (kind === 'next' && m.el < 1) return fill(about().SAY.next.low.why, values);
  return fill((w.own ? null : ONE.landing[kind]) ?? ONE[kind], values);
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------------------------------
export function sayFulls() {
  const w = state.fulls,
    { SAY, ONE } = about();
  if (!SAY || !w) return [`${TITLE}.`, ''];
  if (w.waiting) {
    const { wait } = SAY,
      said = w.own ? wait : { ...wait, ...wait.landing };
    return [said.line, fill(said.why, { city: w.place.name })];
  }
  if (w.one) {
    const m = w.list[w.one - 1];
    return [`${clock.long(m.full)}.`, w.under ? fill(m.n > w.now ? ONE.coming : m.gone ? ONE.shadow : ONE.under, { city: w.place.name, best: clock.time((m.gone ?? m).ms) }) : told(w, m)];
  }
  const said = casesOf(w).reduce((all, key) => ({ ...all, ...all[key] }), SAY[w.stage]),
    values = valuesOf(w);
  return [whole(fill(said.line, values)), fill(said.why, values)];
}

// --- The bar and the strip -------------------------------------------------------------------------------------------------------------------------------------------
/** Which of the buttons is pressed while the film tells about it. */
const ON_THE_WAY = { first: 'first', gather: 'all', sofar: 'all', clouds: 'all', largest: 'widest', red: 'dark', room: 'thousandth', next: 'next' };
export function fullsBar() {
  const w = state.fulls,
    { PICKS } = about();
  if (w.waiting || !PICKS) return [];
  const { special, list, now } = w,
    pressed = w.one ? Object.keys(PICKS).find(key => special[key] === w.one) : ON_THE_WAY[w.stage],
    shown = Object.entries(PICKS).filter(([key]) => (key === 'all' ? now >= 3 : special[key]));
  return [
    'echo',
    `${scene.calm ? `<div class="speak"><button data-do="fulls:next">${w.stage === 'next' ? 'From the start' : 'Next'}</button></div>` : ''}
    <div class="picks calls" role="group" aria-label="Which full Moon">${shown.map(([key, name]) => `<button data-do="fulls:go:${key}" aria-pressed="${key === pressed}"><b>${name}</b>${key === 'all' ? num(now) : key === 'thousandth' ? clock.month(list[special[key] - 1].full) : clock.date(list[special[key] - 1].full)}</button>`).join('')}</div>`,
  ];
}
/** The seconds of the film, with a mark for every ten years. */
export function fullsStrip() {
  const w = state.fulls,
    { parts, long } = w.film;
  return {
    fixed: [0, long * 1.03],
    clock: { full: u => clock.long(pictureAt(w.film, clamp(u, 0, long), w).full) },
    ticks: [
      ...(parts.first === undefined ? [] : [[parts.first, 'The first', true]]),
      ...(parts.gather === undefined ? [] : [[parts.gather + 2.6, 'All others']]),
      ...(parts.sofar === undefined ? [] : [[parts.sofar, 'Now', true]]),
      ...(parts.red === undefined ? [] : [[parts.red, 'In shadow']]),
      [parts.room, 'To come'],
      [parts.next, 'The next', true],
    ],
  };
}

// --- The card --------------------------------------------------------------------------------------------------------------------------------------------------------
const ask = value => `<form data-born><h3>The day you were born</h3><div class="field"><input id="birthday" type="date" min="${FIRST}" max="${today()}" value="${esc(value)}" required aria-label="The day you were born"></div><button class="act">Show me</button></form>`;
/** The side of the Moon of which a little more can be seen: "northeast". */
const moreOf = ({ l, b }) => (Math.hypot(l, b) < 1 ? '' : [Math.abs(b) > 0.4 * Math.abs(l) && (b > 0 ? 'north' : 'south'), Math.abs(l) > 0.4 * Math.abs(b) && (l > 0 ? 'east' : 'west')].filter(Boolean).join(''));
/** Which way its north pole leans, in whole degrees. In the south of the Earth it hangs upside down, and there we mean its south pole. */
function leanOf({ c }) {
  const off = Math.round(c > 90 ? c - 180 : c);
  return off ? `${Math.abs(off)}° to the ${off > 0 ? 'left' : 'right'}` : 'Not at all';
}
/** The one that the card is about: the one that is open, or the one that the film shows. */
function shownNow({ one, list, now, picture, stage, special }) {
  const n = one ?? (picture.live ? Math.round(picture.live) : { largest: special.widest, red: special.dark, next: now + 1 }[stage]);
  return list[(n || Math.max(1, now)) - 1];
}
/** Everything about one of them. */
function theOne(w, m) {
  const usual = w.film.usual,
    more = Math.round(100 * (m.r / usual - 1)),
    hidden = w.hidden?.get(m.key);
  return `<h3>${esc(clock.long(m.full))}</h3>${story(told(w, m))}
    ${facts([
      ['Full at', clock.time(m.full)],
      ['Highest at', m.el < 1 ? 'Below the ground' : `${clock.time(m.ms)}, ${Math.round(m.el)}° up`],
      ['Distance', `${num(m.far)} km`],
      ['Width', more ? `${Math.abs(more)}% ${more > 0 ? 'over' : 'under'} average` : 'Average'],
      ['Leans', leanOf(m)],
      ['Shows more of', moreOf(m) && `Its ${moreOf(m)}`],
      ['In shadow', m.gone && (deepOf(m) >= 100 ? `All of it, ${clock.time(m.gone.ms)}` : `${deepOf(m)}%, ${clock.time(m.gone.ms)}`)],
      ['Behind clouds', hidden === undefined ? '' : `${Math.round(hidden * 100)}% of the sky`],
    ])}
    <p style="margin-top:12px">${button('The one before', 'fulls:step:-1', true)} ${button('The one after', 'fulls:step:1', true)}</p>
    ${m.el < 1 ? '' : button(w.under ? 'Back to all of them' : 'Stand under it', 'fulls:under')}`;
}
/** Those that are special, one on each row. */
function best(w) {
  const { special: s, list } = w,
    row = (n, name, text) => n && [`fulls:${list[n - 1].key}`, name, clock.date(list[n - 1].full), text],
    dark = s.whole.slice(-6).reverse().map(n => row(n, 'All of it in shadow', `${num(list[n - 1].far)} km away.`));
  return rows([
    row(s.first, 'The first', w.own ? `You were ${ageWords(w.from, list[0].full).replace('just born', 'not even two months old')}.` : 'After the first landing.'),
    row(s.widest, 'The widest', s.widest && `${num(list[s.widest - 1].far)} km away.`),
    row(s.narrowest, 'The narrowest', s.narrowest && `${num(list[s.narrowest - 1].far)} km away.`),
    ...dark,
    ...s.dates.slice(0, 5).map(n => row(n, 'On your birthday', n > w.now ? `You will turn ${Math.round(ageAt(w.from, list[n - 1].full))}.` : `You turned ${Math.round(ageAt(w.from, list[n - 1].full))}.`)),
    row(s.thousandth, 'The 1,000th', w.own ? `At ${ageWords(w.from, list[THOUSAND - 1].full).replace(/ old$/, '')}.` : 'Since the first landing.'),
  ].filter(Boolean));
}
const part = ({ head, text } = { text: [] }, values) => (head ? `<h3>${head}</h3>${story(...text.map(line => fill(line, values)))}` : '');
export function fulls() {
  const w = state.fulls,
    t = about().FULLS ?? { text: [] },
    head = `${toExplore}<h2>${TITLE}</h2>`;
  if (w.waiting || !t.moves) return [TITLE, `${head}${story('Working out all of them.')}`];
  const v = valuesOf(w),
    { known } = weatherOf(w),
    asks = !w.own || w.asks;
  return [
    TITLE,
    `${head}${story(...t.text.map(text => fill(text, v)))}
    ${asks ? `${ask(w.own ?? '')}${soft(t.ask)}` : `<p style="margin-top:12px">${link('Another birthday', 'fulls:ask')}</p>`}
    ${theOne(w, shownNow(w))}
    <h3>Special ones</h3>${best(w)}
    ${part(t.moves, v)}
    ${part(t.weather, v)}${known ? '' : soft(w.silent ? 'The archive isn’t answering right now.' : 'Asking the archive.')}
    <p style="margin-top:12px">${link('From another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    ${part(t.many, v)}
    ${part(t.how, v)}
    <h3>More of this</h3>${rows((t.more ?? []).map(([to, name, text]) => [`open:${to}`, name, '', text]))}
    <h3>Where this comes from</h3>${doors(t.from ?? [])}`,
  ];
}
