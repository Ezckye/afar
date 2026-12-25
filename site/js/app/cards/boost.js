// What the card, the big sentence and the bar over the foot of the picture say about a flight that never stops speeding up.
import { scene, state } from '../state.js';
import { clock, DAY } from '../time.js';
import { known } from '../know.js';
import { homeYear, isBare, largerNow, yearIn } from '../boost.js';
import { today } from '../born.js';
import { constellationAt } from '../webb.js';
import { pastOf } from '../voyage.js';
import { AFTERGLOW, END, GOALS, SIGHTS, STAGES, WAYS, aboard, boostWhat, crowded, homeSeen, missing, passedAt, stageAt, whenFar, whenSight } from '../../boost.js';
import { FIRST } from '../../born.js';
import { inWords } from '../../film.js';
import { DEG, clamp, toSky } from '../../math.js';
import { LY } from '../../stars.js';
import { distance, lasting, lightAway, num } from '../../words.js';
import { button, doors, esc, facts, key, link, placeForm, rows, soft, story, toExplore } from './parts.js';

const about = () => known.about?.boost ?? {},
  texts = () => about().BOOST ?? { text: [], life: [], mail: [], back: [], built: [], how: [], from: [] },
  TITLE = 'Never stop speeding up',
  LIGHT = 299792458, // m/s
  fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');

/** How far that is, as light goes. */
function wayOf(ly, digits = 3) {
  if (ly < 0.3) return ly * 365.25 < 10 ? lightAway(ly * 365.25 * 86400) : `${Math.round(ly * 365.25)} light-days`;
  return `${ly < 10 ? ly.toFixed(1) : inWords(Number(ly.toPrecision(digits)))} light-years`;
}
/** When that is for the visitor: at which age, or if we don't know that, after how many years on board. The first weeks are told in hours and days. */
function when(w, years) {
  const days = years * 365.25;
  if (days < 1) return `${(days * 24).toFixed(1)} hours`;
  if (days < 60) return `${Math.round(days)} days`;
  return w.age === null ? `${years < 10 ? years.toFixed(1) : Math.round(years)} years` : `At ${Math.floor(w.age + years)}`;
}

// --- The bar -------------------------------------------------------------------------------------------------------------------------------------
const SHORT = { up: ['Up', w => `from ${w.place.name}`], heart: ['Heart', () => 'of the Milky Way'], out: ['Out', () => 'of the Milky Way'], andromeda: ['Andromeda', () => 'the next big one'] };
/** What there is to do: for whoever wants less motion, on to the next thing, then the same flight from its other side, and through the window, to see how small all of it is. */
const waysOf = w =>
  [
    scene.calm && ['next', w.over ? 'From the start' : 'Next'],
    ['side', w.out ? 'Through the window' : 'From outside'],
    !w.out && ['bare', w.bare || isBare(w) ? 'With a telescope' : 'Without a telescope'],
  ].filter(Boolean);
export function boostBar() {
  const w = state.boost;
  return [
    'echo',
    `<div class="speak">${waysOf(w)
      .slice(0, 2)
      .map(([what, name]) => `<button data-do="boost:do:${what}">${name}</button>`)
      .join('')}</div>
    <div class="picks calls" role="group" aria-label="Where to">${Object.entries(SHORT)
      .map(([to, [name, more]]) => `<button data-do="boost:${boostWhat({ to, out: w.out })}" aria-pressed="${to === w.to}"><b>${name}</b>${esc(more(w))}</button>`)
      .join('')}</div>`,
  ];
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------------
/** How wide the half of the sky is that was ahead at the start, next to the Moon. */
function besideMoon(push) {
  const moons = (2 * crowded(Math.PI / 2, push) * DEG) / 0.52;
  return moons > 1.4 ? `only ${num(moons)} full Moons wide` : moons > 0.8 ? 'as small as the full Moon' : 'smaller than the full Moon';
}
/** From outside: how far that is by now, and for whom. */
function sayOut(w) {
  const { PAST = {} } = about(),
    { key } = passedAt(w.years),
    { line, why } = PAST[`${key}/${w.to}`] ?? PAST[key] ?? { line: `${TITLE}.` },
    { far, gone, grown } = aboard(w.years),
    round = n => (n < 10 ? n.toFixed(1) : inWords(Number(n.toPrecision(w.runs ? 2 : 3)))),
    way = far < 0.02 ? distance(far * LY) : wayOf(far, w.runs ? 2 : 3),
    days = w.years * 365.25,
    where = days < 0.01 ? '' : w.age === null && why?.includes('{years}') ? `You are ${way} away.` : days < 60 || w.age === null ? `After ${days < 60 ? lasting(days * 86400) : `${w.years.toFixed(1)} years`} on board, you are ${way} away.` : `You are ${Math.floor(w.age + w.years)}, and ${way} away.`;
  return [line, [fill(why, { gone: round(gone), years: w.years.toFixed(1), grown: Math.round((grown - 1) * 100) }), where].filter(Boolean).join(' ')];
}
export function sayBoost() {
  const w = state.boost;
  if (!w) return [`${TITLE}.`, ''];
  if (w.out) return sayOut(w);
  const { push, far } = aboard(w.years),
    { key } = stageAt(w.years),
    { SAY = {} } = about(),
    { line, why } = (isBare(w) ? SAY.small : (SAY[`${key}/${w.to}`] ?? SAY[key])) ?? { line: `${TITLE}.` },
    way = wayOf(far, w.runs ? 2 : 3),
    where = w.years < 0.05 ? '' : w.age === null ? `After ${w.years.toFixed(1)} years on board, you are ${way} away.` : `You are ${Math.floor(w.age + w.years)}, and ${way} away.`,
    hot = AFTERGLOW * Math.exp(push) - 273.15;
  return [line, [fill(why, { hot: num(Number(hot.toPrecision(2))), slower: num(missing(push) * LIGHT * 100), wide: besideMoon(push) }), where].filter(Boolean).join(' ')];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------------
const WIDE = 328,
  HIGH = 190,
  FOOT = 20,
  LEAST = -4, // the logarithms of the faintest and of the brightest light in the chart, in lux
  MOST = 5.4,
  KINDS = [
    ['stars', 'Stars of the Milky Way', [0.88, 0.44, 0.6]],
    ['dust', 'Its dust', [1, 0.71, 0.18]],
    ['bang', 'The Big Bang', [1, 1, 1]],
    ['galaxies', 'All other galaxies', [0.435, 0.61, 0.92]],
  ],
  LEVELS = [
    [0.25, 'Full Moon'],
    [300, 'A lit room'],
    [1e5, 'Sunlight'],
  ];
/** How much light there is ahead, year by year, on a scale where ten times as much is always equally far. */
function chart(w) {
  const list = scene.boost.curve();
  if (!list) return '';
  const x = years => (years / END) * WIDE,
    y = lux => (HIGH - FOOT) * (1 - clamp((Math.log10(Math.max(lux, 1e-30)) - LEAST) / (MOST - LEAST))),
    line = kind => {
      const from = Math.max(0, list.findIndex(p => p[kind] > 10 ** LEAST) - 1);
      return list
        .slice(from)
        .map(p => `${x(p.years).toFixed(1)} ${y(p[kind]).toFixed(1)}`)
        .join('L');
    },
    now = scene.boost.light();
  return `<svg class="curve" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="How much light falls on the bow in ten years, by where it comes from. At first most of it is from the stars of the Milky Way, from the third year on from its dust, and after the seventh from the Big Bang.">
    ${LEVELS.map(([lux, name]) => `<path class="level" d="M0 ${y(lux).toFixed(1)}H${WIDE}"/><text x="0" y="${(y(lux) - 5).toFixed(1)}">${name}</text>`).join('')}
    ${KINDS.map(([kind, , rgb]) => `<path class="light" style="stroke:rgb(${rgb.map(v => Math.round(v * 255))})" d="M${line(kind)}"/>`).join('')}
    ${[2, 4, 6, 8].map(n => `<text x="${x(n).toFixed(1)}" y="${HIGH - 4}" text-anchor="middle">${n} years</text>`).join('')}
    ${now?.all > 10 ** LEAST ? `<circle class="now" cx="${x(w.years).toFixed(1)}" cy="${y(now.all).toFixed(1)}" r="5.5"/>` : ''}</svg>${key(KINDS.map(([, name, rgb]) => [rgb, name]))}`;
}
/** So much slower than light, as they see it at home. */
function slower(push) {
  const by = missing(push) * LIGHT;
  return by > 1e6 ? `${num(by / 1e3 - ((by / 1e3) % 100))} km/s` : by > 1e3 ? `${num(by / 1e3)} km/s` : by > 10 ? `${num(by)} m/s` : `${by.toFixed(1)} m/s`;
}
/** Where the ship goes: "Straight up from Shanghai, toward Taurus". */
function whereTo(w) {
  if (w.to !== 'up') return `${about().WHERE?.[w.to]?.[0] ?? ''}, from ${w.place.name}`.replace(/^, f/, 'F');
  return `Straight up from ${w.place.name}, toward ${constellationAt(toSky(w.dir)).latin}`;
}
/** What there is to see, and when. The one that is on the picture now has a dot. */
function stages(w) {
  const now = stageAt(w.years).key;
  return `<ul class="rows marked">${STAGES.filter(s => s.best)
    .map(({ key: stage, from, best }) => {
      const [name = '', text = ''] = about().SEE?.[stage] ?? [];
      return `<li><button data-do="boost:${boostWhat({ to: w.to, at: best })}"${stage === now ? ' aria-current="true"' : ''}><b>${name}</b><em>${when(w, from)}</em><span>${esc(text).replaceAll(' °C', '&nbsp;°C')}</span></button></li>`;
    })
    .join('')}</ul>`;
}
const goals = w =>
  `<ul class="rows marked">${Object.keys(WAYS)
    .map(to => {
      const [name = '', text = ''] = about().WHERE?.[to] ?? [];
      return `<li><button data-do="boost:${boostWhat({ to, out: w.out })}"${to === w.to ? ' aria-current="true"' : ''}><b>${name}</b><em></em><span>${esc(fill(text, { city: w.place.name, years: GOALS[to] ? whenFar(GOALS[to]).toFixed(1).replace('.0', '') : '' }))}</span></button></li>`;
    })
    .join('')}</ul>`;
/** How far one gets, and when. A tap shows it from outside, at just that moment. */
function sights(w) {
  const { LIFE = {} } = about(),
    list = SIGHTS.map(sight => ({ ...sight, at: whenSight(sight) })),
    now = w.out && list.findLast(({ at }) => at <= w.years + 1e-9)?.key;
  return `<ul class="rows marked">${list
    .map(({ key: sight, at }) => `<li><button data-do="boost:${boostWhat({ to: w.to, out: true, at })}"${sight === now ? ' aria-current="true"' : ''}><b>${LIFE[sight] ?? ''}</b><em>${when(w, at)}</em></button></li>`)
    .join('')}</ul>`;
}
/** The stars and galaxies with a name that one comes close to on this way. */
function passing(w) {
  const list = pastOf(w);
  return list.length
    ? `<h3>What you pass on this way</h3>${soft(esc(about().OUTSIDE?.past ?? ''))}${rows(list.map(({ text, act, along, off }) => [Object.entries(act)[0].join(':'), esc(text), when(w, whenFar(along)), `${wayOf(along)} away, ${wayOf(off, 2)} beside your way`]))}`
    : '';
}
/** To say when one was born, which is all that is missing for birthdays on the way. */
const ask = w =>
  w.age !== null
    ? ''
    : `<form data-born><h3>The day you were born</h3><p class="soft">${esc(texts().ask ?? '')}</p><div class="field"><input id="birthday" type="date" min="${FIRST}" max="${today()}" required aria-label="The day you were born"></div>
    <button class="act second">Show my birthdays</button></form><p class="soft" style="margin-top:12px">It stays in this browser and is sent nowhere.</p>`;

export function boost() {
  const w = state.boost,
    t = texts(),
    { push, far } = aboard(w.years),
    larger = largerNow();
  if (w.out) return outside(w, t);
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>${soft(esc(whereTo(w)))}
    ${story(...t.text)}
    ${waysOf(w).map(([what, name], i) => button(name, `boost:do:${what}`, i > 0)).join('')}
    ${ask(w)}
    <h3>On board</h3>
    ${facts([
      w.age !== null && ['Your age', String(Math.floor(w.age + w.years))],
      ['On the way for', `${w.years.toFixed(1)} years`],
      ['From home', wayOf(far)],
      ['Year at home', yearIn(homeYear(w))],
      w.years > 0.2 && ['Slower than light by', slower(push)],
      larger > 1.5 && ['Enlarged', `${num(Number(larger.toPrecision(2)))} times`],
    ])}
    <h3>What you see</h3>${story(t.view)}${stages(w)}${story(t.small, t.circles)}
    <h3>How bright it is ahead</h3>${chart(w)}${story(t.bright)}
    <h3>Where to?</h3>${goals(w)}<p style="margin-top:12px">${link('From another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    <h3>How far you get in your life</h3>${sights(w)}${story(...t.life)}
    <h3>Mail from home</h3>${story(...t.mail.map(text => fill(text, { day: clock.long(w.ms + 353 * DAY), two: num(homeSeen(2) * 365.25), five: num(homeSeen(5) * 365.25) })))}
    <h3>There and back</h3>${story(...t.back)}
    <h3>Could somebody build it?</h3>${story(...t.built)}
    <h3>How right is this?</h3>${story(...t.how)}
    ${t.from.length ? `<h3>Where this comes from</h3>${doors(t.from)}` : ''}`,
  ];
}
/** The card of the same flight from outside. */
function outside(w, t) {
  const { OUTSIDE = { text: [] } } = about(),
    { push, far } = aboard(w.years),
    speed = Math.tanh(push) * LIGHT;
  return [
    TITLE,
    `${toExplore}<h2>${TITLE}</h2>${soft(esc(whereTo(w)))}
    ${story(...OUTSIDE.text)}
    ${waysOf(w).map(([what, name], i) => button(name, `boost:do:${what}`, i > 0)).join('')}
    ${ask(w)}
    <h3>On board</h3>
    ${facts([
      w.age !== null && ['Your age', String(Math.floor(w.age + w.years))],
      ['On the way for', w.years < 0.2 ? lasting(w.years * 365.25 * 86400) : `${w.years.toFixed(1)} years`],
      ['From home', far < 0.02 ? distance(far * LY) : wayOf(far)],
      ['Year at home', yearIn(homeYear(w))],
      w.years < 0.2 ? ['Speed', `${num(speed / 1e3)} km/s`] : missing(push) * LIGHT > 0.1 && ['Slower than light by', slower(push)],
    ])}
    <h3>How far you get in your life</h3>${sights(w)}${story(OUTSIDE.reach, ...t.life)}
    ${passing(w)}
    <h3>Where to?</h3>${goals(w)}<p style="margin-top:12px">${link('From another city', 'place')}</p>${state.editingPlace ? placeForm() : ''}
    <h3>There and back</h3>${story(...t.back)}
    <h3>Could somebody build it?</h3>${story(...t.built)}
    <h3>How right is this?</h3>${story(OUTSIDE.map, t.how[0], OUTSIDE.before)}
    ${OUTSIDE.from ? `<h3>Where this comes from</h3>${doors(OUTSIDE.from)}` : ''}`,
  ];
}
