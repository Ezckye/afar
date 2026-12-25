// What the card, the big sentence and the bar over the foot of the picture say about a star that explodes, over the visitor's city or long ago.
import { inClip, narrow, scene, state } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { ageOf, countAll, dateOf, fateHere, noteAt, notesOf } from '../burst.js';
import { BY_DAY, FAINTEST, MOON, NOTES, SEEN, SIRIUS, STARS, VENUS, YEARS, ageAt, ageFor, bestFrom, burstWhat, magAt, moonsOf, neutrinosFrom, shareOf, sunThen, topOver } from '../../burst.js';
import { fromSky } from '../../math.js';
import { num, upper } from '../../words.js';
import { button, doors, esc, facts, link, placeForm, rows, soft, story, toExplore } from './parts.js';
import { streetDoor } from './street.js';

const about = () => known.about?.burst,
  texts = () => about()?.BURST ?? { text: [], how: [], all: [], from: [], danger: [], kinds: {}, names: {} };

// --- How bright that is ------------------------------------------------------------------------------------------------------------------
const PARTS = [[2, 'half'], [3, 'a third'], [4, 'a quarter'], [5, 'a fifth'], [6, 'a sixth'], [7, 'a seventh'], [8, 'an eighth'], [9, 'a ninth'], [10, 'a tenth'], [12, 'a twelfth'], [15, 'a fifteenth'], [20, 'a twentieth'], [30, 'a thirtieth'], [40, 'a fortieth'], [50, 'a fiftieth']]; // prettier-ignore
/** "a ninth of a full Moon", "the full Moon", "20 full Moons" */
function inMoons(moons) {
  if (moons >= 1.5) return `${num(moons)} full Moons`;
  if (moons > 0.66) return 'the full Moon';
  const [, part] = PARTS.reduce((a, b) => (Math.abs(Math.log(b[0] * moons)) < Math.abs(Math.log(a[0] * moons)) ? b : a));
  return `${part} of a full Moon`;
}
/** What else in the sky is as bright as that. */
const LIKE = [[-3.5, 'Venus'], [-2, 'Jupiter'], [-1, 'Sirius'], [1.3, 'the brightest stars'], [2.6, 'the stars of the Big Dipper'], [3.6, 'many other stars'], [5, 'the faint stars'], [FAINTEST, 'the faintest stars']]; // prettier-ignore
function likeWhat(mag) {
  if (mag < -8.6) return inMoons(moonsOf(mag));
  if (mag < -5) return `${num(10 ** (0.4 * (VENUS - mag)))} times Venus`;
  return LIKE.find(([most]) => mag < most)?.[1] ?? null;
}
/** The same in a sentence: "as bright as a ninth of a full Moon", "47 times as bright as Venus". */
const asBright = mag => likeWhat(mag).replace(/^(\d+ times )?/, (_, times = '') => `${times}as bright as `);
/** The same in two words, for a button. */
const shortly = mag => {
  const moons = moonsOf(mag);
  return moons >= 1.5 ? `${num(moons)} Moons` : moons > 0.66 ? '1 Moon' : moons > 0.02 ? `1/${num(1 / moons)} Moon` : upper(likeWhat(mag) ?? '').replace('The stars of the ', '');
};
/** "six years", "20 months", "eight days" */
const SPELLED = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const spelled = (n, one) => `${SPELLED[n] ?? num(n)} ${one}${n === 1 ? '' : 's'}`;
function long(days) {
  if (days < 45) return spelled(Math.round(days), 'day');
  return days < 700 ? spelled(Math.round(days / 30.44), 'month') : spelled(Math.round(days / 365.25), 'year');
}

// --- The bar -----------------------------------------------------------------------------------------------------------------------------
/** What there is to watch, or for whoever wants less motion, how to go on. */
function filmOf(w) {
  const { film, seen, b } = w,
    end = seen ? noteAt(w) === notesOf(w).length - 1 : ageOf(w) >= b.last - 1;
  if (scene.calm) return ['later', seen ? (end ? 'From the beginning' : 'What came next') : end ? 'Back to its best' : 'Some time later'];
  return ['film', film?.runs ? 'Stop' : film?.over || end ? 'Once more' : seen ? 'What came next' : 'The years after that'];
}
/** By day, if there is something to see then, and back. */
function dayOf(w) {
  if (w.seen) {
    const noon = notesOf(w).find(note => note.noon);
    return noon && ['day', noon.ms === w.base ? 'Back to that night' : 'By day'];
  }
  return w.day && ['day', Math.abs(ageOf(w) - w.day) < 1 ? 'By night' : 'By day'];
}
export function burstBar() {
  const w = state.burst;
  if (w.waiting) return ['echo', '<div class="speak"></div>'];
  const speak = w.all ? [['burst:', 'One of them, tonight']] : [filmOf(w), dayOf(w)].filter(Boolean).map(([what, name]) => [`burst:do:${what}`, name]),
    picks = [
      ...Object.entries(STARS).map(([key, star]) => [key, star.kind === 'nova' ? 'Survives it' : shortly(bestFrom(star.kind, star.ly)), key === 't-crb' ? 'The Blaze Star' : star.name]),
      ['all', 'All of them', 'Over you now'],
      ...[...YEARS].reverse().map(year => [year, `In ${year}`, SEEN[year].there.name]),
    ];
  return [
    'echo',
    `<div class="speak">${speak.map(([what, name]) => `<button data-do="${what}">${name}</button>`).join('')}</div>
    <div class="picks calls" role="group" aria-label="Which star">${picks.map(([key, value, name]) => `<button data-do="burst:${burstWhat({ key })}" aria-pressed="${key === w.key}"><b>${value}</b>${esc(name)}</button>`).join('')}</div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
const lost = w => about()?.STAR[w.key]?.end ?? `${w.b.name} is gone.`;
function sayFuture(w) {
  const { b, place, film } = w,
    age = ageOf(w),
    mag = magAt(b, age),
    sun = sunThen(place, w.base, time.ms),
    best = Math.abs(age - b.rest) < 1 && !film?.runs,
    where = w.never ? ` From ${state.place.name}, nobody ever sees it, so this is ${place.name}.` : '';
  if (age < 0.6 && b.kind !== 'nova') return [`${b.name} explodes.`, `Its light was on the way for ${num(Math.round(b.ly / 10) * 10)} years.${where}`];
  if (best && b.kind === 'nova') return [`${b.name} flares up.`, `For a night or two, it is as bright as the North Star.${where}`];
  if (best) return [`As bright as ${inMoons(moonsOf(b.best))}.`, `And all of it comes from a single point.${where}`];
  if (sun > -4) {
    if (mag < BY_DAY + 0.4) return ['By day, it is up there, too.', `A white point in the blue sky, for ${long(ageAt(b, BY_DAY))}.`];
    return ['By day, it is gone now.', mag < FAINTEST ? `At night, it is ${asBright(mag)}.` : 'And at night as well.'];
  }
  if (mag > FAINTEST) return [lost(w), `After ${long(ageAt(b, FAINTEST))}, it is too faint for the eye.`];
  if (age < b.rest) return [age < 2 ? 'It gets brighter by the hour.' : 'It still gets brighter.', `${upper(asBright(mag))} by now.`];
  if (mag < -5) return ['The land lies in its light.', `${upper(asBright(mag))}, on day ${num(age)}.`];
  if (Math.abs(mag - b.before) < 0.35 && b.before < 2) return ['As if nothing had happened.', `On day ${num(age)}, it is as bright as it always was.`];
  if (mag < SIRIUS) return ['Still brighter than any other star.', `About like ${likeWhat(mag)}, on day ${num(age)}.`];
  return [mag < 2.6 ? 'One bright star among others.' : 'It gets hard to find.', `About like ${likeWhat(mag)}, after ${long(age)}.`];
}
function sayThen(w) {
  const { b, place } = w,
    note = notesOf(w)[noteAt(w)],
    mag = magAt(b, ageOf(w));
  if (note) return [note.line, narrow() && !scene.calm && !inClip() ? `${dateOf(w)}. ${note.small}` : note.small]; // next to a Play button, a phone has no room for the date
  return [dateOf(w), mag < FAINTEST ? `Over ${place.name}, it is about ${asBright(mag)}.` : 'It is too faint for the eye.'];
}
function sayAll(w) {
  if (!w.marks.length) return ['Which stars will explode?', ''];
  const { up, all } = countAll(w);
  return [`${num(up)} stars over ${w.place.name} will explode.`, `Of about ${num(Math.round(all / 50) * 50)} that are up now and that eyes can see. None of them is known to be about to.`];
}
export function sayBurst() {
  const w = state.burst;
  return w.waiting ? ['Which star is that?', ''] : w.all ? sayAll(w) : w.seen ? sayThen(w) : sayFuture(w);
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
/** How bright it is by which day, with lines for what everybody knows. White dots are what people wrote down. */
const WIDE = 328,
  HIGH = 158,
  LEFT = 0,
  FOOT = 20;
function chart(w) {
  const { b, key } = w,
    top = Math.min(MOON - 1, b.best - 1),
    x = age => LEFT + shareOf(b, age) * (WIDE - LEFT),
    y = mag => ((mag - top) / (FAINTEST + 0.6 - top)) * (HIGH - FOOT),
    curve = Array.from({ length: 121 }, (_, i) => ageFor(b, i / 120)).map(age => [x(age), y(Math.min(magAt(b, Math.max(age, 0.02)), FAINTEST + 0.6))]),
    // The name of the lowest line stands on it wherever the curve leaves it enough room, or else below it.
    ends = [0.62, 0.5, 0.75, 0.4, 1].find(at => curve.every(([px, py]) => Math.abs(px - WIDE * at + 47) > 54 || py < y(FAINTEST) - 20)),
    lines = [[MOON, 'Full Moon'], [VENUS, 'Venus'], [SIRIUS, 'Sirius'], [FAINTEST, 'The faintest star', ends, ends ? -5 : 14]],
    days = [[30, 'A month'], [365.25, 'A year'], [730.5, '2 years'], [1826, '5 years']].filter(([d]) => d < b.last * 0.96 && d > b.last / 60),
    age = Math.min(Math.max(ageOf(w), 0), b.last),
    now = magAt(b, age),
    says = `The light of ${esc(b.name)} by its age. At its best it is as bright as ${likeWhat(b.best)}, and after ${long(ageAt(b, FAINTEST))} it is too faint for the eye.`;
  return `<svg class="curve" viewBox="0 0 ${WIDE} ${HIGH}" role="img" aria-label="${says}">
    ${lines.map(([mag, name, at = 1, off = -5]) => `<path class="level" d="M0 ${y(mag).toFixed(1)}H${WIDE}"/><text x="${(WIDE * at).toFixed(0)}" y="${(y(mag) + off).toFixed(1)}" text-anchor="end">${name}</text>`).join('')}
    ${days.map(([d, name]) => `<text x="${x(d).toFixed(1)}" y="${HIGH - 4}" text-anchor="middle">${name}</text>`).join('')}
    <path class="light" d="M${curve.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}"/>
    ${(NOTES[key] ?? []).map(([ms, mag]) => `<circle class="dot" cx="${x((ms - b.zero) / 864e5).toFixed(1)}" cy="${y(mag).toFixed(1)}" r="3"/>`).join('')}
    ${now < FAINTEST + 0.6 ? `<circle class="now" cx="${x(age).toFixed(1)}" cy="${y(now).toFixed(1)}" r="5.5"/>` : ''}</svg>`;
}
const round = (n, by) => Math.round(n / by) * by;
/** "10 billion billion" */
function huge(n) {
  const by = Math.floor(Math.log10(n) / 9);
  return `${num(n / 10 ** (9 * by) >= 100 ? round(n / 10 ** (9 * by), 100) : round(n / 10 ** (9 * by), 10) || Math.round(n / 10 ** (9 * by)))}${' billion'.repeat(by)}`;
}
/** How high its place in the sky gets over the visitor's city. */
function overHere(dir) {
  const top = topOver(state.place, dir);
  return top < 1 ? 'Never up' : `Up to ${Math.round(top)}° high`;
}
const olds = key =>
  rows([...YEARS].reverse().filter(year => year !== key).map(year => [`burst:${year}`, `In ${year}`, likeShort(SEEN[year].best), `Seen from ${SEEN[year].there.name}. ${overHere(fromSky(SEEN[year].ra, SEEN[year].dec))} over ${esc(state.place.name)} today.`])); // prettier-ignore
const likeShort = mag => (mag < -5 ? `${num(10 ** (0.4 * (VENUS - mag)))} times Venus` : `Like ${{ 'the brightest stars': 'Vega', 'many other stars': 'any star' }[likeWhat(mag)] ?? likeWhat(mag)}`);
const others = key =>
  rows(Object.entries(STARS).filter(([k]) => k !== key).map(([k, star]) => [`burst:${burstWhat({ key: k })}`, star.name, star.kind === 'nova' ? 'Survives it' : shortly(bestFrom(star.kind, star.ly)), `${num(star.ly)} light-years away.`])); // prettier-ignore
const otherCity = () => `<details><summary>Over another city</summary>${placeForm()}</details>`;
const howRight = (more, from) => `<h3>How right is this?</h3>${story(more, ...texts().how)}${from.length ? `<h3>Where this comes from</h3>${doors(from)}` : ''}`;
const buttonsOf = w => [filmOf(w), dayOf(w)].filter(Boolean).map(([what, name], i) => button(name, `burst:do:${what}`, i > 0)).join('');
export const titleOf = w => (w.all ? `All that will explode, over ${w.place.name}` : w.waiting ? 'A star explodes' : w.seen ? `The new star of ${w.key}` : w.b.kind === 'nova' ? `${w.b.name} flares up` : `${w.b.name} explodes`);

/** One that will do it one day. */
function future(w) {
  const { b, key, place } = w,
    { kinds, names, yes, perhaps, way = '', neutrinos = '', sharp, danger, from } = texts(),
    own = about()?.STAR[key],
    kind = b.kind === 'dwarf' ? kinds.dwarf : b.kind === 'nova' ? null : kinds.giant,
    gone = ageAt(b, FAINTEST),
    core = !['dwarf', 'nova'].includes(b.kind),
    through = neutrinosFrom(b.ly) * 0.7, // of somebody who stands there, as seen from the side of the star
    year = new Date(w.when.ms).getUTCFullYear() - b.ly,
    fate = w.star !== undefined && fateHere(w.star),
    title = titleOf(w);
  return [
    title,
    `${toExplore}<h2>${esc(title)}</h2>${soft(`Over ${esc(place.name)}, ${clock.long(w.when.ms)}, ${clock.time(w.when.ms)}`)}
    ${w.never ? story(`From ${state.place.name} this star is never to be seen. So here it is over ${place.name}.`) : ''}
    ${own ? story(...own.text) : fate ? story((fate.fate === 'yes' ? yes : perhaps)?.replaceAll('{name}', b.name).replace('{power}', num(round(fate.power, fate.power > 1e4 ? 1000 : 100)))) : ''}
    ${buttonsOf(w)}${streetDoor()}
    <h3>How bright, for how long</h3>${chart(w)}
    ${facts([
      ['At its best', upper(likeWhat(b.best) ?? '')],
      ['By day', b.best < BY_DAY ? upper(long(ageAt(b, BY_DAY))) : 'Never'],
      ['By night', upper(long(gone))],
      ['From here', `${num(b.ly)} light-years`],
      ['What happens', names[b.kind]],
    ])}
    ${story(kind, way.replace('{ly}', num(round(b.ly, 10))).replace('{year}', year > 0 ? `the year ${num(round(year, 10)).replace(',', '')}` : `${num(round(1 - year, 10))} BC`), moonsOf(b.best) > 0.02 && sharp)}
    ${core ? `<h3>Hours before the light</h3>${story(neutrinos.replace('{n}', huge(through)))}<p>${link('What goes through you right now', 'open:through')}</p>` : ''}
    <h3>Would that be dangerous?</h3>${story(...danger)}
    ${otherCity()}
    <h3>Other stars that will</h3>${others(key)}<p>${link(`All of them, over ${esc(state.place.name)}`, 'burst:all')}</p>
    <h3>It has happened before</h3>${olds()}
    ${howRight(own?.how, [own?.from, ...from].filter(Boolean))}`,
  ];
}
/** One that people saw. */
function then(w) {
  const { b, key, place } = w,
    told = about()?.TOLD[key] ?? { text: [], left: '', from: [] },
    title = titleOf(w),
    crab = key === '1054' ? (scene.sky.things ?? []).findIndex(thing => thing.code === 'M1') : -1;
  return [
    title,
    `${toExplore}<h2>${esc(title)}</h2>${soft(`${esc(place.name)}, ${dateOf(w)}, ${clock.time(time.ms)}`)}
    ${story(...told.text)}
    ${buttonsOf(w)}
    <h3>How bright, for how long</h3>${chart(w)}
    ${NOTES[key] ? story(`The dots are what people wrote down. The line is a star of 2011 that telescopes followed for years, moved to where it fits best.`) : ''}
    ${facts([
      ['At its best', upper(likeWhat(b.best) ?? '')],
      ['For the eye', upper(long(ageAt(b, FAINTEST) - b.first))],
      [`Over ${esc(state.place.name)}`, overHere(b.dir)],
      ['What happened', texts().names[b.kind === 'guest' ? 'giant' : b.kind === 'weak' ? 'dwarf' : b.kind]],
    ])}
    <h3>What is left of it</h3>${story(told.left)}${crab >= 0 ? `<p>${link('See the Crab Nebula', `thing:${crab}`)}</p>` : ''}
    <h3>The others that people saw</h3>${olds(key)}
    <h3>And one day, over ${esc(state.place.name)}</h3>${others()}
    <p>${link('All stars that will explode', 'burst:all')}</p>
    ${told.from.length ? `<h3>Where this comes from</h3>${doors(told.from)}` : ''}`,
  ];
}
/** All of them at once. */
function every(w) {
  const { all, from } = texts(),
    title = titleOf(w),
    named = w.marks.filter(m => m.key && m.mag < 3.2 && !/^\d/.test(m.name ?? '')).slice(0, 14);
  return [
    title,
    `${toExplore}<h2>${esc(title)}</h2>${soft(`${clock.long(time.ms)}, ${clock.time(time.ms)}`)}
    ${story(...all)}
    ${otherCity()}
    <h3>The brightest of them</h3>${rows(named.map(m => {
      const it = fateHere(m.i),
        { kind, ly } = STARS[m.key] ?? { kind: it.blast, ly: it.ly };
      return [`burst:${burstWhat({ key: m.key })}`, esc(m.name), shortly(bestFrom(kind, ly)), `${num(ly)} light-years away.`];
    }))}
    <h3>The ones that people saw</h3>${olds()}
    ${from.length ? `<h3>Where this comes from</h3>${doors(from)}` : ''}`,
  ];
}
export function burst() {
  const w = state.burst;
  if (w.waiting) return [titleOf(w), `${toExplore}<h2>${titleOf(w)}</h2><p>Looking it up.</p>`];
  return w.all ? every(w) : w.seen ? then(w) : future(w);
}
