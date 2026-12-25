// What the card, the big sentence and the bar over the foot of the picture say about gravitational waves that have gone through the visitor.
import { state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { ownDay, today } from '../born.js';
import { FIRST, ageThen, besideThis, birthdayWave, files, stageOf } from '../ripples.js';
import { DIRECTIONS, PROTON, asleep, burned, calendar, kindOf, moonsOf, paired, recordsOf, stretched, yearsAgo } from '../../ripples.js';
import { FIRST as OLDEST } from '../../born.js';
import { nearest } from '../../place.js';
import { C, EARTH_R } from '../../astro.js';
import { DEG } from '../../math.js';
import { compassWord, num, ordinal, plural, upper } from '../../words.js';
import { back, button, doors, esc, facts, key, rows, soft, story, toExplore } from './parts.js';

export const TITLE = 'Waves that went through you';
/** How tall a grown-up is, in meters. The wave does it to everybody, in proportion. */
const TALL = 1.7,
  /** The full Moon covers so many square degrees of the sky. */
  MOON = 0.2;

// --- Numbers in words --------------------------------------------------------------------------------------------------------------------
/** Two digits: 0.52, 1.6, 30, 140. */
const two = n => (n < 10 ? `${+n.toPrecision(2)}` : num(+n.toPrecision(2)));
/** What part of the width of a proton something is, roughly: "a millionth", "2 millionths", "76 billionths". */
export function partOfProton(meters) {
  const share = meters / PROTON,
    [n, name] = share > 8.5e-7 ? [share * 1e6, 'millionth'] : [share * 1e9, 'billionth'],
    much = n < 9.5 ? Math.round(n) : +n.toPrecision(2);
  return much === 1 ? `a ${name}` : `${much} ${name}s`;
}
/** 1.4e20 is "140 billion billion". */
function timesOver(n) {
  const big = n / 1e18,
    thousands = two(big / 1000);
  return big < 995 ? `${two(big)} billion billion` : `${thousands === '1' ? 'a' : thousands} thousand billion billion`;
}
const suns = m => `${m < 9.5 ? +m.toFixed(1) : Math.round(m)}`;
/** "1.3 billion years" */
const long = years => (years < 1e9 ? `${two(years / 1e6)} million years` : `${two(years / 1e9)} billion years`);
/** "on your 29th birthday", "3 days after your 29th birthday" */
export function fromBirthday({ age, days }) {
  const which = age ? `your ${ordinal(age)} birthday` : 'the day you were born';
  return days ? `${plural(Math.abs(days), 'day')} ${days < 0 ? 'before' : 'after'} ${which}` : `on ${which}`;
}

// --- The ones with a story ---------------------------------------------------------------------------------------------------------------
/** For the bar: [what, a number, what it is known for]. Whoever has seen one can go on to the next. */
function chosen() {
  const { list } = files;
  if (!list) return [];
  const own = birthdayWave(),
    { heaviest, loudest, strongest } = recordsOf(list);
  return [
    ['all', '2015', 'The first'],
    ['birthday', own ? `Age ${own.age}` : 'And you?', 'Your birthday'],
    ['GW170817', '2017', 'With a flash'],
    ['GW190814', '2.6 Suns', 'The riddle'],
    [heaviest.name, `${suns(heaviest.m1 + heaviest.m2)} Suns`, 'The heaviest'],
    [loudest.name, `${Math.round(loudest.snr)}×`, 'The loudest'],
    [strongest.name, `${two(moonsOf(strongest))} Moons`, 'The strongest'],
    ['latest', clock.short(list.at(-1).ms), 'The latest'],
  ];
}
export function ripplesBar() {
  const { what, heard, waiting } = state.ripples;
  return [
    'echo',
    `<div class="speak"><button data-do="ripples:hear"${waiting ? ' disabled' : ''}>${heard ? 'Stop' : 'Hear it'}</button></div>
    <div class="picks calls" role="group" aria-label="Which wave">${chosen().map(([to, number, name]) => `<button data-do="ripples:open:${to}" aria-pressed="${to === what}"><b>${number}</b>${name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence ------------------------------------------------------------------------------------------------------------------------
/** From which side it came, for whoever stood in the visitor's city. */
const fromBelow = ({ alt }) => alt < -8,
  fromAbove = ({ alt }) => alt > 8;
/** The sentence on the picture, and a smaller one below it. */
export function sayRipples() {
  const r = state.ripples,
    { e, wave, plan, through, guess } = r,
    city = state.place.name;
  switch (stageOf(r)) {
    case 'waiting':
      return ['Looking up what has gone through you.'];
    case 'trouble':
      return ['The list of waves didn’t arrive.', 'Is there a connection? Try again in the card.'];
    case 'asks':
      return ['Which wave came closest to your birthday?', 'Say in the card when you were born. It stays in this browser.'];
    case 'heard':
      return ['This is how it sounds.', r.heard.octaves ? `${['Two', 'Three'][r.heard.octaves - 2]} octaves higher than it was. Small speakers can’t play tones that low.` : 'As high as it was. These are its last six seconds.'];
    case 'comes': {
      const age = ageThen(e.ms),
        near = r.what === 'birthday' && birthdayWave(),
        when = near ? upper(fromBirthday(near)) : `On ${clock.long(e.ms)}`,
        maybe = e.p && e.p < 0.9 ? 'probably ' : '';
      if (age !== null && age < 0) return [`${when}, this ${maybe}went through ${city}.`, `At ${clock.exact(e.ms)}. You were not born yet.`];
      return [`${when}, this ${maybe}went through you.`, near ? `On ${clock.long(e.ms)} at ${clock.exact(e.ms)}, wherever you were.` : `At ${clock.exact(e.ms)} in ${city}, wherever you were.${age === null ? '' : ` You were ${age}.`}`];
    }
    case 'here':
      if (guess) return [`Now it goes through ${city}.`, 'Its direction is only roughly known. The picture has chosen one.'];
      if (fromBelow(through)) return ['It comes up through the floor.', `It has crossed ${ground(through)}, and nothing has stopped it.`];
      return [fromAbove(through) ? 'It comes down through the ceiling.' : 'It comes in from the side.', `Out of the ${compassWord(through.az)}. No wall and no roof can stop it.`];
    case 'gone':
      return [`It needed ${Math.round((2000 * EARTH_R) / C)} thousandths of a second to cross the Earth.`, 'Nobody felt anything.'];
    case 'again':
      return e.mpc ? [`It had been on its way for ${long(yearsAgo(e.mpc))}.`, `Since ${paired(e)} became one.`] : ['Nobody has weighed yet what it was.', 'The picture shows a wave as most of them are.'];
    default:
      return [`You grew and shrank by ${partOfProton(stretched(wave.peak, TALL))} of a proton, at most.`, `The picture makes it ${timesOver((2 * plan.much) / wave.peak)} times stronger, or nothing would move.`];
  }
}

// --- The card ----------------------------------------------------------------------------------------------------------------------------
const NETS = { H: 'Hanford', L: 'Livingston', V: 'Virgo', K: 'KAGRA' };
/** "LIGO in Hanford and Livingston, and Virgo" */
function caughtBy(net) {
  const [ligo, others] = [[...net].filter(n => 'HL'.includes(n)), [...net].filter(n => 'VK'.includes(n))].map(list => list.map(n => NETS[n]));
  return [ligo.length && `LIGO in ${ligo.join(' and ')}`, ...others].filter(Boolean).join(ligo.length > 1 ? ', and ' : ' and ');
}
/** A place on the Earth by the city next to it, or by its degrees if there is none near. */
function placeName({ lat, lon }) {
  const near = nearest(state.data.places, lat, lon);
  if (near.far < 600) return `${near.far > 60 ? 'near' : 'at'} ${esc(near.name)}, ${esc(near.country)}`;
  if (lat < -72) return 'in Antarctica';
  return `at ${Math.abs(Math.round(lat))}° ${lat < 0 ? 'south' : 'north'}, ${Math.abs(Math.round(lon))}° ${lon < 0 ? 'west' : 'east'}`;
}
/** What it went through on the way to somebody who had it come up through the floor. The core of the Earth begins 2,900 km below us. */
const ground = ({ alt, rock }) => `${num(rock)} km of ${EARTH_R * Math.cos(alt / DEG) < 3480 ? 'rock and iron' : 'rock'}`;
/** How long it needs for so many km. */
function thousandths(km) {
  const n = Math.round((1000 * km) / C);
  return n ? `${plural(n, 'thousandth')} of a second` : 'Less than a thousandth of a second';
}
/** Which way it went through somebody, in a few words. */
function wayThrough({ alt, az }) {
  const from = `out of the ${compassWord(az)}`;
  if (alt < -8) return `Up through the floor, ${from}`;
  return alt > 70 ? 'Down through the ceiling, from almost overhead' : alt > 8 ? `Down through the ceiling, ${from}` : `From the side, ${from}`;
}
/** So many full Moons, and what part of one if it is less. */
const moonlight = n => (n >= 1.05 ? `As much as the light of ${two(n)} full Moons` : `${two(100 * n)} percent of the light of the full Moon`);
function toYou({ e, wave, through, guess }) {
  const age = ageThen(e.ms),
    moons = moonsOf(e),
    { rock, deep, other } = through,
    you = stretched(wave.peak, TALL);
  return facts([
    [`In ${esc(state.place.name)}`, `${clock.long(e.ms)}, ${clock.exact(e.ms)}`],
    age !== null && ['You were', age < 0 ? 'Not born yet' : age ? `${plural(age, 'year')} old` : 'A baby'],
    !guess && ['It came', wayThrough(through)],
    rock > 0 && !guess && ['It had crossed', ground(through)],
    !guess && (rock > 0 ? ['Into the ground', `${thousandths(rock)} before, ${placeName(other)}`] : ['Out of the ground', `${thousandths(deep)} later, ${placeName(other)}`]),
    ['You grew and shrank', `By up to ${partOfProton(you)} of the width of a proton`],
    ['The whole Earth', `By up to ${two(stretched(wave.peak, 2e3 * EARTH_R) / PROTON)} protons side by side`],
    moons && ['Power through you', moonlight(moons)],
  ]);
}
function whatItWas({ e }) {
  const kind = kindOf(e),
    lost = burned(e),
    { lightLeft } = known.about?.light ?? {};
  return facts([
    kind !== 'unknown' && ['What met', `${upper(paired(e))} of ${suns(e.m1)} and ${suns(e.m2)} Suns`],
    e.mf && kind !== 'stars' && ['What was left', `One black hole of ${suns(e.mf)} Suns`],
    lost && ['Turned into waves', lost > 0.95 && lost < 1.05 ? 'One Sun' : `${lost < 0.95 ? two(lost) : suns(lost)} Suns`],
    e.mpc && lightLeft && ['When', lightLeft(yearsAgo(e.mpc))],
    e.net && ['Caught by', caughtBy(e.net)],
    e.p && ['Chance that it was real', `${Math.floor(e.p * 100)} percent`],
    e.area && ['Where it came from', e.from?.seen ? 'The galaxy NGC 4993' : `Somewhere in a part of the sky as large as ${num(+(e.area / MOON).toPrecision(2))} full Moons`],
  ]);
}
const thePicture = ({ wave, plan }) =>
  facts([
    ['Slower than it was', `About ${two(plan.slow)} times`],
    ['Stronger than it was', `About ${timesOver((2 * plan.much) / wave.peak)} times`],
    ['One turn of the wave', `${num(+plan.long.toPrecision(2))} km long, where it is strongest`],
  ]);

/** What there is to say about a wave that has no story of its own. */
function plainStory(e) {
  if (e.alert) return ['The detectors have sent out an alert about this one, and nobody has weighed it yet. The picture shows a wave as most of them are, from black holes of 36 and 24 Suns.'];
  if (kindOf(e) === 'unknown') return ['The detectors have picked this one out of their noise, but it was too faint, or too likely a false alarm, to weigh what made it. The picture shows a wave as most of them are, from black holes of 36 and 24 Suns.'];
  const lost = burned(e),
    light = e.m1 + e.m2 < 25;
  return [
    `${upper(paired(e))} had circled each other for ages, closer and faster, until they became one.${lost > 0.05 ? ` What they weighed less afterward, ${lost > 0.95 && lost < 1.05 ? 'one whole Sun' : `${lost < 0.95 ? two(lost) : suns(lost)} Suns`}, went out into space as this wave.` : ''}`,
    light ? 'Light pairs like this one sound high, and their waves are short. On the picture you see many of them behind each other.' : e.m1 + e.m2 > 100 ? 'The heavier the pair, the lower its tone, and the longer its waves. So this one is over after only a few of them.' : '',
  ];
}
/** The box for the day somebody was born. */
const askDay = () =>
  `<form data-born><h3>The day you were born</h3><div class="field"><input id="birthday" type="date" min="${OLDEST}" max="${today()}" value="${ownDay()?.day ?? ''}" required aria-label="The day you were born"></div><button class="act">Show me</button></form>${soft('It stays in this browser and is sent nowhere.')}`;

/** One square for each wave, year by year. The brighter, the heavier. It is long, so it is only written anew when something about it is different. */
let wall = { key: '', html: '' };
function wallOf({ e: open }) {
  const own = birthdayWave()?.e,
    { tz } = state.place,
    key = [files.list.length, open.name, own?.name, tz].join();
  if (key === wall.key) return wall.html;
  const hour = new Intl.DateTimeFormat('en', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }),
    square = ({ e }) => {
      const kind = kindOf(e),
        weighed = kind !== 'unknown',
        bright = weighed ? Math.min(1, 0.24 + 0.76 * Math.sqrt((e.m1 + e.m2) / 150)) : 0,
        name = `${clock.long(e.ms)}, ${weighed ? `${suns(e.m1)} and ${suns(e.m2)} Suns` : 'not weighed'}`;
      return `<button data-do="ripples:open:${e.name}" data-kind="${kind}" tabindex="-1"${e === own ? ' data-own' : ''}${e === open ? ' aria-current="true"' : ''} style="--b:${bright.toFixed(2)}" title="${name}" aria-label="${name}"></button>`;
    },
    years = calendar(files.list).filter(({ waves }) => waves.length),
    html = `<div class="wall">${years.map(({ year, waves }) => `<h4>${year}<span>${waves.length}</span></h4><p>${waves.map(square).join('')}</p>`).join('')}</div>
    ${soft(`${num(asleep(files.list, ms => +hour.format(ms)))} of them came between 11 PM and 7 AM in ${esc(state.place.name)}.`)}`;
  wall = { key, html };
  return html;
}

export function ripples() {
  const r = state.ripples,
    { STORIES, INTRO, UNNOTICED, HEARD, HOW, SOURCES } = known.about?.ripples ?? {};
  if (r.waiting)
    return [
      TITLE,
      `${toExplore}<h2>${TITLE}</h2>${files.trouble ? story('The list of waves didn’t arrive. Without it, there is nothing to show here.') + button('Try again', 'ripples:retry') : story('The list of all waves that have been caught is on its way.')}`,
    ];
  const { what, e, asks } = r,
    all = what === 'all',
    { title: name, text: told } = STORIES?.[e.name] ?? {},
    near = what === 'birthday' && !asks && birthdayWave(),
    { list } = files,
    head = all || asks ? TITLE : near ? 'The wave of your birthday' : (name ?? `The wave of ${clock.long(e.ms)}`),
    below = `${name ? `${clock.long(e.ms)}. ` : ''}Its name is ${esc(e.name.replace('_', '\u200b_'))}`,
    others = Object.entries(STORIES ?? {}).filter(([n]) => n !== e.name && list.some(w => w.name === n)),
    itself = story(...(name ? told : plainStory(e))),
    beside = all && !ownDay() ? button('The one of your birthday', 'ripples:open:birthday', true) : besideThis(1) ? button('The next one', 'ripples:step:1', true) : besideThis(-1) ? button('The one before', 'ripples:step:-1', true) : '';
  return [
    TITLE,
    `${all ? toExplore : back('All waves')}<h2>${head}</h2>${all || asks ? '' : soft(near ? `It came ${fromBirthday(near)}, more closely than any other` : below)}
    ${asks ? `${story('Since 2015, detectors have caught hundreds of waves in space itself. One of them came closer to one of your birthdays than all others.')}${askDay()}` : ''}
    ${all && INTRO ? story(...INTRO(list.length)) : ''}${all || asks || near ? '' : itself}
    ${asks ? '' : button('Hear it', 'ripples:hear') + beside}
    ${all || asks || near ? `<h3>${name ?? clock.long(e.ms)}</h3>${soft(below)}${itself}` : ''}
    <h3>What it did to you</h3>${toYou(r)}
    <h3>What it was</h3>${whatItWas(r)}
    <h3>In the picture</h3>${thePicture(r)}
    <h3>All ${num(list.length)} of them</h3>${soft('One square for each. The brighter, the heavier, and the empty ones could not be weighed. Press one to see it go through you.')}
    ${key([[[1, 0.71, 0.18], 'This one'], [[0.49, 0.72, 1], 'With a neutron star']])}${wallOf(r)}
    ${UNNOTICED ? `<h3>And all the others</h3>${story(...UNNOTICED)}` : ''}
    ${others.length ? `<h3>Waves with a story</h3>${rows(others.map(([n, { title, line }]) => [`ripples:open:${n === FIRST ? 'all' : n}`, title, `${new Date(list.find(w => w.name === n).ms).getUTCFullYear()}`, line]))}` : ''}
    ${HEARD ? `<h3>Could you ever feel one?</h3>${story(...HEARD)}<h3>How true this is</h3>${story(...HOW(Object.keys(DIRECTIONS).length))}${doors(SOURCES)}` : ''}`,
  ];
}
