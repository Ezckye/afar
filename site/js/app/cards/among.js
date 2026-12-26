// What the card says among the stars: who is near, what is worth the trip, and what it is like there.
import { state, scene } from '../state.js';
import { known } from '../know.js';
import { starFacts, starName, byLetter } from '../spots.js';
import { age, nearestAt, starCalled } from '../among.js';
import { systemOf } from '../exo.js';
import { canSeeUs } from '../spotted.js';
import { starPath } from '../share.js';
import { burstFor } from '../burst.js';
import { burstWhat } from '../../burst.js';
import { constellationAt } from '../webb.js';
import { closest, leaving, sunFrom } from '../../stars.js';
import { num, stop } from '../../words.js';
import { bornLine, starButton } from './born.js';
import { member } from './exo.js';
import { esc, soft, story, button, back, rows, facts } from './parts.js';

const away = ly => known.about.light.lightYears(ly);
/** "A red dwarf". */
const kindOf = i => known.about.stars.kindOfStar(known.about.stars.measure(starFacts(i)));
const andList = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const lower = text => text[0].toLowerCase() + text.slice(1);

/** The stars that belong together with one: within a third of a light-year or so, and at the same distance from us. */
const family = i => {
  const { sky } = scene;
  return sky
    .near(sky.at(i), 0.3)
    .map(([j]) => j)
    .filter(j => Math.abs(sky.stars[j].ly - sky.stars[i].ly) < 0.3);
};
/** The stars nearest to a place, `p`, in light-years from the Sun. Families count as one: { i, ly, mates }. */
function around(p, most, leave = []) {
  const { sky } = scene,
    seen = new Set(leave),
    out = [];
  for (const [i, ly] of sky.near(p, 16)) {
    if (seen.has(i)) continue;
    const mates = family(i).filter(j => !seen.has(j));
    mates.forEach(j => seen.add(j));
    // Of a tight pair, name the brighter one.
    const [first] = mates.filter(j => Math.abs(sky.stars[j].ly - sky.stars[i].ly) < 0.02).sort((a, b) => sky.stars[a].mag - sky.stars[b].mag);
    out.push({ i: first, ly, mates: mates.filter(j => j !== first) });
    if (out.length === most) break;
  }
  return out;
}
const asRows = list =>
  rows(
    list.map(({ i, ly, mates }) => [
      `visit:${i}`,
      esc(starName(i)),
      `${ly.toFixed(1)} ly`,
      `${kindOf(i)}${mates.length ? `, with ${esc(andList(mates.map(j => starName(j))))}` : ''}`,
    ]),
  );

/** Stars worth a trip, and why. */
const TRIPS = [
  ['Betelgeuse', 'Put it where the Sun is, and it would swallow everything out to Mars, and the asteroids too.'],
  ['Sirius B', 'A dead star. It is as heavy as the Sun, and smaller than the Earth.'],
  ['TRAPPIST-1', 'A little red star with seven planets, all about the size of ours.'],
  ['Vega', 'It spins so fast that it bulges.'],
  ['Rigel', 'Blue, and tens of thousands of times as bright as the Sun.'],
  ['Mira', 'It swells and shrinks every eleven months.'],
  ['Barnard’s Star', 'No star moves faster across our sky.'],
  ['WISE 0855-0714', 'Almost a star, and as cold as the inside of a refrigerator.'],
];
/** Constellations that fall apart nicely. */
const SHAPES = ['Ori', 'UMa', 'Cas', 'Cru', 'Sco', 'Cyg', 'Leo', 'Peg', 'Gem', 'Tau'];

export function stars() {
  const constellations = scene.sky.constellations ?? [];
  if (!known.moves || !known.about) return ['Among the stars', `<h2>Among the stars</h2>${soft('Working out how far away each of them is…')}`];
  const { years } = state,
    trips = TRIPS.flatMap(([name, line]) => {
      const i = starCalled(name);
      return i === undefined ? [] : [[`visit:${i}`, esc(name), `${num(+scene.sky.stars[i].ly.toPrecision(2))} ly`, line]];
    }),
    shapes = SHAPES.map(id => constellations.findIndex(c => c.id === id)).filter(i => i >= 0);
  return [
    'Among the stars',
    `<h2>${years ? `The stars ${lower(age())}` : `${num(Math.floor(scene.sky.stars.filter(s => s.ly).length / 1000) * 1000)} stars, each in its place`}</h2>
    ${
      years
        ? '<p>Every star is on a journey of its own. This is where each of them will be, or has been, if it keeps the speed that we measure today.</p>'
        : '<p>Every dot is a real star at its real distance. Come closer, turn the picture, or pick a star and fly there. The strip of time below reaches 100,000 years back and as far ahead.</p>'
    }
    ${years ? '' : starButton() + button('See which have planets', 'exo:all', true) + button('See who could have found us', 'spotted', true)}
    <h3>${years ? `Nearest to the Sun ${lower(age())}` : 'Nearest to the Sun'}</h3>${asRows(around([0, 0, 0], 7))}
    <h3>Worth the trip</h3>${rows(trips)}
    <h3>Constellations, from the side</h3><p class="links">${shapes.map(i => `<button class="link" data-do="shape:${i}">${esc(constellations[i].name)}</button>`).join('')}</p>
    <div class="checks"><label><input type="checkbox" data-shapes ${scene.among.lines ? 'checked' : ''}>Lines of the constellations</label></div>
    ${soft('Only stars that we can see from Earth, or that are very near, are on this map. The farther out you go, the more are missing.')}`,
  ];
}
export function sayStars() {
  if (!known.moves || state.pick) return '';
  if (!state.years) return 'The dot in the middle is the Sun, with all of us around it.';
  const { i } = nearestAt(state.years) ?? {};
  return i === undefined ? '' : `${age()}, the nearest star ${state.years > 0 ? 'is' : 'was'} ${starName(i)}.`;
}

/** Stars that people know, to compare others with. */
const FAMILIAR = ['Sirius', 'Canopus', 'Vega', 'Procyon', 'Betelgeuse', 'Altair', 'Pollux', 'Regulus', 'Bellatrix', 'Polaris'];
/** What the Sun looks like from there. */
function sunFromThere(i) {
  const { ra, dec, ly } = scene.sky.stars[i],
    mag = sunFrom(ly);
  if (mag > 6.5)
    return `From there, the Sun is ${mag < 9.5 ? 'too faint for the naked eye. It takes binoculars to find it' : 'lost among millions of faint stars. It takes a telescope to find it'}.`;
  // The constellations are made of stars much farther away, so from here they still look much the same.
  const { i: at, latin } = constellationAt({ ra: (ra + 180) % 360, dec: -dec }),
    like = FAMILIAR.map(name => ({ name, gap: Math.abs((scene.sky.stars[starCalled(name)]?.mag ?? 99) - mag) })).sort((a, b) => a.gap - b.gap)[0],
    looks = like?.gap < 0.3 ? `as bright as ${like.name} is from here` : mag < 2.4 ? 'one of the brighter stars' : mag < 4.5 ? 'an ordinary star' : 'a star that you can only just see';
  return `In the night sky there, the Sun is ${looks}, in the constellation ${scene.sky.constellations[at]?.name ?? latin}.`;
}
/** Where it is going, and when it passes us. Empty for those of which we can't be sure enough. */
function onTheMove(i, told) {
  const at = scene.sky.at(i, 0),
    way = scene.sky.wayOf(i),
    pass = closest(at, way);
  if (!pass || scene.sky.stars[i].ly > 60 || Math.abs(pass.years) > 4e5 || told.some(text => /nearest|closest|comes? closer|pass/i.test(text))) return '';
  const speed = Math.round(Math.abs(leaving(at, way))),
    when = `${num(+Math.abs(pass.years).toPrecision(2))} years`;
  if (Math.abs(pass.years) < 1500) return `It is passing us right now, at its nearest.`;
  return pass.years > 0
    ? `It is coming closer at ${speed} km a second. In about ${when} it will be nearest, ${away(pass.ly)} away.`
    : `It is moving away at ${speed} km a second. It was nearest about ${when} ago, at ${lower(away(pass.ly))}.`;
}
/** Years that Voyager 1, the fastest thing we have sent out of the solar system, takes for a light-year. It does 17 km a second. */
const VOYAGER = 299792 / 17;

export function star({ star: i }) {
  const name = starName(i);
  if (!known.about || !known.moves) return [name, `${back()}<h2>${esc(name)}</h2>${soft('Looking it up…')}`];
  const { text, facts: list } = known.about.stars.describe(starFacts(i)),
    { ly } = scene.sky.stars[i],
    letter = byLetter(i),
    mates = family(i),
    near = ly < 55 ? around(scene.sky.at(i), 4, mates) : [],
    others = mates.filter(j => j !== i),
    home = systemOf(i);
  return [
    name,
    `${back()}<h2>${esc(name)}</h2>${story(...text, onTheMove(i, text))}
    <h3>The view from there</h3>${story(sunFromThere(i), `Light from Earth that gets there now left us ${lower(stop(known.about.light.lightLeft(ly)))} ${bornLine(ly)}`, canSeeUs(i) && 'Once a year, the Earth passes in front of the Sun there. That is how somebody could find us.')}
    ${facts([letter && letter !== name && ['Also called', esc(letter)], ...list.filter(f => f && f[1] && f[0] !== 'Light left it' && !(home && f[0] === 'Known planets')).map(([what, value]) => [what, esc(value)]), ['At Voyager’s speed', `${num(+(ly * VOYAGER).toPrecision(2))} years to get there`]])}
    ${home ? `<h3>${home.planets.length === 1 ? 'Its planet' : 'Its planets, and how long a year is there'}</h3>${rows(home.planets.map(member))}${button(home.planets.length === 1 ? 'Watch it go around' : 'Watch them go around', `exo:${home.key}`)}` : ''}
    ${others.length ? `<h3>Together with</h3>${rows(others.map(j => [`visit:${j}`, esc(starName(j)), '', kindOf(j)]))}` : ''}
    ${near.length ? `<h3>Its neighbors</h3>${asRows(near)}` : ''}
    ${canSeeUs(i) ? button('Look back from there', `spotted:${starPath(i)}`, true) : ''}${button('See it from Earth', `star:${i}`, true)}${burstFor(i) ? button('See it explode', `burst:${burstWhat({ key: burstFor(i) })}`, true) : ''}
    ${soft('Its color and its size are real. What its surface looks like is our guess.')}`,
  ];
}
export const sayStar = i => (known.moves ? (sunFrom(scene.sky.stars[i].ly) < 6.5 ? 'That dot beside it is the Sun.' : 'Beside it, far too faint to see from here: the Sun.') : '');

export function shape({ shape: i }) {
  const c = scene.sky.constellations[i];
  if (!known.moves || !known.about) return [c.name, `${back()}<h2>${esc(c.name)}</h2>${soft('Working out how far away each of its stars is…')}`];
  const { stars: all } = scene.among.shapeOf(i),
    { stars: sky } = scene.sky,
    [first, last] = [all[0], all.at(-1)],
    main = [...all].sort((a, b) => sky[a].mag - sky[b].mag).slice(0, 9).sort((a, b) => sky[a].ly - sky[b].ly),
    times = sky[last].ly / sky[first].ly;
  return [
    c.name,
    `${back()}<h2>${esc(c.name)}, ${state.fromEarth ? 'through the ages' : 'from the side'}</h2>
    ${
      state.fromEarth
        ? '<p>This is how we see it from Earth. Its stars all move, each its own way, and in the end nothing is left of the picture that people have known for thousands of years.</p>'
        : `<p>From Earth its stars look like neighbors. They aren’t. ${esc(starName(first))} is ${lower(away(sky[first].ly))} away, and ${esc(starName(last))} ${times < 1.6 ? 'is not much farther' : `${times < 2.5 ? 'about twice' : `${Math.round(times)} times`} as far`}. The dashed lines are our view of them.</p>`
    }
    ${state.fromEarth ? button('See it from the side', `shape:${i}`) : button('Watch it change, from Earth', `ages:${i}`)}
    <h3>What it is</h3>${story(known.about.constellations.STORY[c.id])}
    <h3>Its stars, from near to far</h3>${rows(main.map(s => [`visit:${s}`, esc(starName(s)), `${num(+sky[s].ly.toPrecision(sky[s].ly < 100 ? 3 : 2))} ly`, kindOf(s)]))}
    ${button('Find it in the sky', `con:${i}`, true)}`,
  ];
}
export function sayShape(i) {
  const { name } = scene.sky.constellations[i];
  if (!known.moves) return '';
  return state.fromEarth ? (state.years ? `${name}, ${lower(age())}.` : `${name}, as we see it now.`) : `Seen from the side, ${name} falls apart.`;
}
