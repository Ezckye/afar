// What the card and the big sentence say about a birthday: its star, its light, its night, and what else there is to count.
import { state, scene } from '../state.js';
import { time, clock } from '../time.js';
import { known } from '../know.js';
import { birthplace, called, ownDay, playWord, starsOf, today, wanted } from '../born.js';
import { constellationAt } from '../webb.js';
import { starFacts } from '../spots.js';
import { describeWanderer, wanderers } from '../tonight.js';
import { birthdays, daysBetween, elsewhere, FIRST, firstTotal, moonOf, reachOf, roundNumbers, SHARED, signsOf, travelled, YEAR } from '../../born.js';
import { SHOWERS, peakOf } from '../../meteors.js';
import { BODIES, earth } from '../../astro.js';
import { yearOf } from '../../launches.js';
import { mul, toSky } from '../../math.js';
import { clockIn, distance, num, plural, stop } from '../../words.js';
import { esc, soft, story, link, button, back, rows, facts } from './parts.js';
import { bestCity } from '../eclipse.js';
import { ownLife } from '../life.js';
import { nameOfEclipse, whereEclipse } from './eclipse.js';
import { sayWay, titleOf, way } from './wake.js';

/** "27.8 light-years", "12 light-days" */
export function far(ly) {
  if (ly >= 99.5) return `${num(ly)} light-years`;
  if (ly >= 0.95) return `${ly.toFixed(1)} light-years`;
  const days = ly * 365.25;
  if (days >= 60) return `${Math.round(days / 30.44)} light-months`;
  return days >= 1.5 ? `${Math.round(days)} light-days` : plural(Math.max(1, Math.round(days * 24)), 'light-hour');
}
const UTC = clockIn('UTC'),
  noon = day => Date.parse(`${day}T12:00Z`);
/** "March 14, 1999", whatever time it is there now. */
const dated = ({ day }) => UTC.long(noon(day));
/** The year in which light that left on that day has come so far. */
const yearAt = (born, ly) => new Date(born.ms + ly * YEAR).getUTCFullYear();
/** "in 2.3 years", "in 5 months" */
const inYears = years => (years >= 9.5 ? `in ${Math.round(years)} years` : years >= 1.5 ? `in ${years.toFixed(1).replace('.0', '')} years` : years >= 0.15 ? `in ${plural(Math.max(2, Math.round(years * 12)), 'month')}` : 'in a few weeks');
const kindOf = i => {
  const { kindOfStar, measure } = known.about.stars;
  return kindOfStar(measure(starFacts(i)));
};
const inFront = mag => (mag < 2 ? 'It is one of the brightest in the sky.' : mag < 3.6 ? 'You can see it even from most towns.' : mag < 4.8 ? 'On a clear night away from the city lights you can see it.' : 'It is faint, so you need a really dark place to see it.');

/** "Find your birthday star", or a way back to it. For the pages where it starts. */
export const starButton = second => button(ownDay() ? 'Your birthday star' : 'Find your birthday star', 'born', second);

function ask() {
  const { day = '' } = ownDay() ?? {},
    [title, head, text] =
      wanted === 'way'
        ? ['Where you were born, in space', 'Where in space were you born?', 'The Earth has moved on since that day, by billions of kilometers. Say when it was, and Afar shows you the place and flies you back there.']
        : ['Your birthday star', 'Find your birthday star', 'It is the star whose light set out for us when you were born. That light gets here now, while the light that left the Earth on that day gets there.'];
  return [
    title,
    `${back()}<h2>${head}</h2>
    <p>${text}</p>
    <form data-born><h3>The day you were born</h3><div class="field"><input id="birthday" type="date" min="${FIRST}" max="${today()}" value="${day}" required aria-label="The day you were born"></div>
    <button class="act">Show me</button></form>
    <p class="soft" style="margin-top:12px">It stays in this browser and is sent nowhere.</p>
    <h3>Or a day that everyone shares</h3>${rows(Object.entries(SHARED).map(([day, [title]]) => [`born:day:${day}`, title, day.slice(0, 4)]))}`,
  ];
}

/** The birthday star, and what is so special about it. */
function theStar(born, { star }) {
  if (!star) return null;
  const { own, whole } = born,
    { i, next } = star,
    { ly, mag } = scene.sky.stars[i],
    name = esc(called(i)),
    go = `<p class="links" style="margin-top:9px">${link('Fly there', `visit:${i}`)}${link('Find it in the sky', `star:${i}`)}</p>`;
  if (next)
    return {
      title: own ? 'Your birthday star is still ahead' : 'Its star is still ahead',
      text: `<p>No star that you can see from ${esc(state.place.name)} is just ${far(whole)} away. The next bright one is ${name}, ${inYears(ly - whole)}. ${own ? `You will be ${Math.floor(ly)} then, and its light will have set out for you when you were born.` : ''}</p>${go}`,
    };
  return {
    title: own ? `${name} is your birthday star` : `${name} is the star of that day`,
    text: `<p>It is ${far(ly)} away. So what you see of it tonight is light from about ${own ? 'the time you were born' : 'that time'}, and the light that left us then gets there about now. ${inFront(mag)}</p>${go}`,
  };
}
/** How far it has come, and whom it has met. */
function theLight({ day, whole }, { count, coming }) {
  const bubble = `It is a bubble now, ${far(whole)} from here to its edge`,
    [first] = coming;
  return `<p>On ${dated({ day })}, sunlight fell on the Earth and bounced back into space. ${bubble}, and nothing can ever catch up with it.${
    count ? ` Inside it are ${count === 1 ? 'one star' : `${num(count)} stars`} that you can see with the naked eye.` : first === undefined ? '' : ` It has not come to any star yet. The first is ${esc(called(first))}, ${inYears(scene.sky.stars[first].ly - whole)}.`
  }</p>`;
}
function passed(born, { passed: list, coming }) {
  const { stars } = scene.sky,
    { own } = born,
    // The brightest nine, from near to far.
    best = [...list].sort((a, b) => stars[a].mag - stars[b].mag).slice(0, 9).sort((a, b) => stars[a].ly - stars[b].ly),
    row = (i, note) => [`visit:${i}`, esc(called(i)), note, `${kindOf(i)}, ${far(stars[i].ly)} away`];
  return `${best.length ? `<h3>Stars it has passed</h3>${rows(best.map(i => row(i, own ? `at age ${Math.floor(stars[i].ly)}` : yearAt(born, stars[i].ly))))}` : ''}
    ${coming.length ? `<h3>Where it gets next</h3>${rows(coming.map(i => row(i, `${yearAt(born, stars[i].ly)}`)))}` : ''}`;
}
/** Birthdays come at other times on other worlds. */
function onOtherWorlds({ ms, own }) {
  const list = elsewhere(ms);
  return `<h3>${own ? 'Your age on other planets' : 'How long ago, in years of other planets'}</h3>${rows(
    list.map(({ key, age, next }) => [
      `world:${key}`,
      BODIES[key].name,
      age < 10 ? age.toFixed(1) : num(Math.floor(age)),
      own ? `${age < 1 ? 'First birthday' : 'Next birthday'} on ${clock.long(next)}` : `A year there is ${num((next - ms) / 864e5 / (Math.floor(age) + 1))} of our days`,
    ]),
  )}`;
}
function numbers({ day, ms, own }) {
  const old = daysBetween(day, today()),
    { days, billions, on } = roundNumbers(old),
    after = days => UTC.long(noon(day) + days * 864e5);
  return `<h3>${own ? 'Things to celebrate' : 'Since then'}</h3>${facts([
    [own ? 'Days old' : 'Days', num(old)],
    [`${num(days)} days`, after(days)],
    [`${billions === 1 ? 'A' : billions} billion seconds`, after(on)],
    [own ? 'You have gone around the Sun' : 'The Earth went around the Sun', distance(travelled(ms))],
    ['And with the Sun around the Galaxy', distance((reachOf(ms) * YEAR) / 1000 * 248)],
  ])}`;
}
/** The shower that is at its best on that day of the year, if there is one worth a look. */
function showerOf(ms) {
  const found = Object.values(SHOWERS).filter(s => s.best >= 18 && Math.abs(peakOf(s.key, ms) - ms) < 1.6 * 864e5).sort((a, b) => b.best - a.best)[0];
  return found && [`shower:${found.key}`, found.name, '', 'Every year around that day, these shooting stars are at their best.'];
}
/** The first total eclipse of the Sun after it, and where that was to be seen. */
function totalAfter(born) {
  if (born.total) return born.total;
  const e = firstTotal(born.ms),
    city = e && !whereEclipse(e) && bestCity(e)?.row[0];
  return (born.total = e && Object.assign(e, { where: whereEclipse(e) ? stop(whereEclipse(e)) : city ? `The Moon’s shadow passed over ${esc(city)}.` : 'The Moon’s shadow stayed far from any large city.' }));
}
function thatDay({ day, ms, own }) {
  const { constellations } = scene.sky,
    signs = signsOf(ms),
    where = constellationAt(toSky(mul(earth(ms), -1))),
    truth = constellations?.[where.i]?.name ?? where.latin,
    { lit, shape } = moonOf(ms),
    year = known.about.light.thatYear(+day.slice(0, 4)),
    total = totalAfter(state.born),
    { launches } = scene.satellites,
    up = launches && launches.upBy(yearOf(ms)),
    all = state.data.satellites?.count;
  return `<h3>${own ? 'The day itself' : 'That day'}</h3>${facts([
    ['It was a', new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(noon(day))],
    ['The Moon', `${shape}, ${Math.round(lit * 100)}% lit`],
    ['The Sun stood in', esc(truth)],
    ['Horoscopes say', signs.join(' or ')],
  ])}${story(
    year && `It was the year ${year}.`,
    signs.includes(truth === 'Capricornus' ? 'Capricorn' : truth === 'Scorpius' ? 'Scorpio' : truth)
      ? ''
      : `Horoscopes still go by the sky of 2,000 years ago. ${truth === 'Ophiuchus' ? 'They leave out Ophiuchus altogether, though the Sun spends more time there than in Scorpius.' : 'The Earth’s axis has swung around since, and the Sun gets to each sign about a month later.'}`,
  )}${rows(
    [
      total && [`eclipse:${total.key}`, own ? 'The first total eclipse of your life' : 'The next total eclipse', UTC.long(total.peak), `${nameOfEclipse(total)}. ${total.where}`],
      up !== undefined && all && ['born:years', up ? `${num(up)} satellites` : 'No satellites', '', up ? `Of the ${num(all)} that work today, so many were up by then.` : 'Of all that work today, not one was up yet.'],
      showerOf(ms),
    ].filter(Boolean),
  )}`;
}

function light() {
  const { born } = state,
    { own, day } = born,
    [title, text] = own ? [] : (SHARED[day] ?? []),
    head = title ?? (own ? 'Your birthday star' : dated(born)),
    found = starsOf(born);
  if (!found || !known.about) return [head, `${back()}<h2>${head}</h2>${soft('Working out how far away each star is…')}`];
  const star = theStar(born, found);
  return [
    own && star ? star.title : head,
    `${back()}<h2>${own ? (star?.title ?? 'The light of your birthday') : head}</h2>
    ${own ? (star?.text ?? '') : `${text ? `<p>${text}</p>` : ''}${theLight(born, found)}`}
    ${button('See the sky of that night', 'born:night')}${button(titleOf(born), 'born:way', true)}${button(playWord(born), 'born:again', true)}
    ${own ? `<h3>How far your light has come</h3>${theLight(born, found)}` : star ? `<h3>${star.title}</h3>${star.text}` : ''}
    ${passed(born, found)}
    ${own ? `<h3>A constellation of your own</h3>${story('Every day has such stars. Take one for each day that matters to you, join them, and you have a constellation.')}${button(ownLife() ? 'See yours' : 'Begin with this day', ownLife() ? 'life:mine' : 'life:born')}
    <h3>Every full Moon since that day</h3>${story('No two of them are the same. See each as it stood over your city, and count the ways to the thousandth.')}${button('See them all', 'open:my-moons')}` : ''}
    ${onOtherWorlds(born)}
    ${numbers(born)}
    ${thatDay(born)}
    ${ways(born)}`,
  ];
}
/** What else to do with the day. */
const ways = ({ own }) =>
  own
    ? `<h3>Your day</h3><p class="links">${link('Change it', 'born:ask')}${link('Forget it', 'born:forget')}${link('Copy a link to it', 'born:link')}</p>${soft('It stays in this browser. Only that link has it in it.')}`
    : `<h3>${ownDay() ? 'And yours' : 'What about yours?'}</h3>${starButton()}<p style="margin-top:12px">${link('Copy a link to this day', 'born:link')}</p>`;

function night() {
  const { born } = state,
    { own, dark } = born,
    place = birthplace(),
    name = esc(place.name),
    title = `The night of ${dated(born)}`,
    seen = wanderers(dark, place),
    when = dark.always
      ? `Over ${name} it was dark all day and all night.`
      : dark.bright
        ? `Over ${name} it never got fully dark.`
        : `Over ${name} it was dark from ${clock.time(dark.start)} until ${stop(clock.time(dark.end))}`;
  return [
    title,
    `${back('The light of that day')}<h2>${title}</h2>
    <p>${when} ${link(own ? 'Born somewhere else?' : 'See it from somewhere else', 'born:place')}</p>
    ${state.editingBirthplace ? `<div class="field"><input id="birthplace" placeholder="Type a city" autocomplete="off" aria-label="City"></div><div class="choices"></div>` : ''}
    ${born.place ? `<p style="margin-top:8px">${link(`Back to ${esc(state.place.name)}`, 'born:city')}</p>` : ''}
    ${button('Play it again', 'born:again')}
    <h3>Up that night</h3>${seen.length ? rows(seen.map(w => [`born:see:${w.key}`, w.name + (w.key === 'moon' ? `, ${Math.round(w.lit * 100)}% lit` : ''), clock.time(w.best.ms), describeWanderer(w, dark)])) : soft('No planets, and no Moon. Only stars.')}
    ${story('The stars are the same as tonight. In a lifetime they hardly move. It is the Moon and the planets that make every night a different one.')}
    ${soft('The hills are invented, and whether there were clouds we don’t know.')}
    ${ways(born)}`,
  ];
}

export function born({ born: page }) {
  if (page === 'ask' || !state.born) return ask();
  if (page === 'night') return night();
  if (page === 'light') return light();
  const [title, html] = way();
  return [title, html + ways(state.born)];
}
/** The big sentence. */
export function sayBorn(page) {
  const { born } = state;
  if (page === 'ask' || !born) return wanted === 'way' ? 'Where in space were you born?' : 'Every star shows you a different year.';
  if (page === 'way') return sayWay();
  const { own, whole, reach, dark } = born;
  if (page === 'night') {
    if (dark?.rise && time.ms > dark.rise - 15 * 6e4) return own ? 'The morning after you were born.' : 'The next morning.';
    return own ? `The night you were born, over ${birthplace().name}.` : `${birthplace().name}, on the night of ${dated(born)}.`;
  }
  if (reach >= whole) return own ? `Your light has come ${far(whole)}.` : `The light of that day has come ${far(whole)}.`;
  const last = scene.among.light?.marks.findLast(m => !m.next && m.ly <= reach),
    name = last && called(last.i);
  if (!last) return own ? 'You are born, and light leaves the Earth.' : `${dated(born)}. Light leaves the Earth.`;
  return own ? `You were ${Math.floor(last.ly)} when it got to ${name}.` : `In ${yearAt(born, last.ly)} it got to ${name}.`;
}

/** For the page of a star: what it has to do with the day you were born. Empty if we don't know that day. */
export function bornLine(ly) {
  const own = ownDay(),
    ms = own && noon(own.day);
  if (!own || !ly) return '';
  const reach = reachOf(ms),
    age = birthdays(own.day, today());
  if (Math.abs(ly - reach) < Math.max(0.45, reach * 0.012)) return 'The light that left the Earth when you were born gets there about now.';
  if (ly < reach) return `You were ${Math.min(age, Math.floor(ly))} when the light of the day you were born got there.`;
  return ly - reach < 120 ? `The light of the day you were born gets there around ${new Date(ms + ly * YEAR).getUTCFullYear()}.` : '';
}
/** And for its page in our sky: how old you were when the light that we see of it set out. */
export function bornSeen(ly) {
  const own = ownDay();
  if (!own || !ly) return '';
  const age = reachOf(noon(own.day)) - ly;
  return age > 0.6 ? `You were ${Math.floor(age)} when the light that you see of it set out.` : '';
}
