// What the card, the big sentence and the bar over the foot of the picture say about the visitor's own photo of the night sky.
import { state } from '../state.js';
import { clock } from '../time.js';
import { known } from '../know.js';
import { starName } from '../spots.js';
import { flownNow, goneBy, kept, takenOn, yearsLeft, yearsNow } from '../mine.js';
import { CRAFT, GALAXY, HOLE, LOOK, QUASAR, WORLD } from '../../gl/print.js';
import { filmOf, lookingAt } from '../../plate.js';
import { agoOf, farOf } from '../../galaxies.js';
import { DEG, angle, dot } from '../../math.js';
import { esc, num, plural, upper } from '../../words.js';
import { button, doors, facts, rows, soft, story, thumbs, toExplore } from './parts.js';

/** Far enough from the Sun that nobody would see it any more without a telescope: as bright as the faintest stars that we see from here. */
const LOST = 57;
/** No more digits than anybody knows: 2,600 instead of 2,583. */
const about = n => num(+n.toPrecision(n < 100 ? 2 : n < 1000 ? 2 : 2));
/** "Cygnus, Lyra and Aquila", "Cygnus, Lyra, Aquila and 4 more". */
function listed(names, most = 3) {
  const some = names.slice(0, most),
    more = names.length - some.length;
  if (more) return `${some.join(', ')} and ${more} more`;
  return some.length < 2 ? (some[0] ?? '') : `${some.slice(0, -1).join(', ')} and ${some.at(-1)}`;
}
/** Its constellations, as they are written on the picture: "the Swan", "Cepheus", "part of the Great Bear". */
const inEnglish = ({ c: { id, name, en }, share }) => {
  const whole = en === name || /^Berenice/.test(en) ? en : `the ${en}`;
  return share > 0.55 ? whole : id === 'UMa' && kept.dipper ? 'the Big Dipper' : `part of ${whole}`;
};
/** Whether most of its dots are stars. In a grainy photo, most are noise, and then their number says nothing. */
const clean = () => kept.stars.length > 0.6 * kept.dots;
const titleOf = () => (kept?.stars ? listed(kept.shapes.map(({ c }) => c.name), 2) || 'A piece of the sky' : 'Your own photo of the stars');
const whose = () => (kept?.painted ? 'this painted photo' : 'your photo');
const touch = matchMedia('(pointer: coarse)').matches;

// --- The bar ------------------------------------------------------------------------------------------------------------------------------
const LONGER = '100,000 y';
export function mineBar() {
  const { phase, way } = state.mine;
  if (phase === 'empty') return ['invite', `${button('Choose a photo', 'mine:choose')}${button('Paint me one', 'mine:paint', true)}`];
  if (phase === 'lost' || phase === 'broken') return ['invite', `${button('Try another photo', 'mine:choose')}${button('Paint me one', 'mine:paint', true)}`];
  const ready = phase === 'found',
    hides = ready && kept.total ? num(kept.total.reduce((a, b) => a + b, 0)) : '…',
    ways = [
      ['names', ready ? num(kept.stars.length) : '…', 'Stars'],
      ['unseen', hides, 'Unseen'],
      ['light', ready ? `${about(kept.oldest)} y` : '…', 'Its light'],
      ['later', LONGER, 'Later'],
      ['fly', '500 ly', 'Fly in'],
    ];
  return [
    'echo',
    `<div class="speak"><button data-do="mine:choose">${kept?.painted ? 'Use your own' : 'Another photo'}</button></div>
    <div class="picks calls" role="group" aria-label="Ways to look at the photo">${ways.map(([key, number, name]) => `<button data-do="mine:way:${key}" aria-pressed="${ready && key === way}"${ready ? '' : ' disabled'}><b>${number}</b>${name}</button>`).join('')}</div>`,
  ];
}

// --- The sentence --------------------------------------------------------------------------------------------------------------------------
/** What is to the right of the line, in words, the most telling first. */
function uncovered([worlds, holes, galaxies, looks]) {
  const parts = [worlds && plural(worlds, 'sun with planets', 'suns with planets'), holes && plural(holes, 'black hole'), galaxies && plural(galaxies, 'galaxy', 'galaxies')].filter(Boolean);
  if (parts.length) return `${listed(parts)}.`;
  return looks ? `${plural(looks, 'photo')} by Hubble and Webb.` : '';
}
const IN_PHOTO = {
  names() {
    const { stars, dots } = kept,
      names = kept.shapes.map(inEnglish);
    return [
      names.length ? `${upper(listed(names))}.` : 'Afar knows where this is.',
      clean() ? `${num(stars.length)} of the ${num(dots)} dots in ${whose()} are stars that Afar knows.` : `Afar recognized ${num(stars.length)} stars in ${whose()}.`,
    ];
  },
  unseen() {
    const { counts, sweep } = state.mine,
      all = uncovered(kept.total ?? []),
      now = counts && uncovered(counts);
    if (now) return [now, sweep ? `All of that is in ${whose()}, too faint to see.` : 'Rings are suns with planets, blue dots galaxies, pink dots quasars.'];
    return [all ? 'Pull the line across the photo.' : 'Looking up what it doesn’t show.', all && 'It takes the photo off what is really there.'];
  },
  light() {
    const { s, over } = state.mine,
      { stars, oldest, notes } = kept,
      { open } = notes ?? {},
      years = yearsLeft(s);
    if (over) return [`It took ${about(oldest)} years to take this photo.`, open >= 0.5 ? `And then ${plural(Math.round(open), 'second')} with the shutter open.` : 'And then a few seconds with the shutter open.'];
    if (!years) return ['Now the shutter opens.', 'All of that light arrives in the same few seconds.'];
    const gone = stars.filter(star => star.ly && star.ly >= years).length;
    return [`${about(years)} years before ${kept.painted ? 'this photo was painted' : 'you took this photo'}.`, gone ? `${num(gone)} of its ${num(stars.length)} stars ${gone > 1 ? 'have sent off their' : 'has sent off its'} light.` : 'No light in this photo is on its way yet.'];
  },
  later() {
    const years = Math.round(yearsNow() / 1000) * 1000,
      { fastest } = kept;
    if (!years) return ['Every star goes its own way.', 'It only takes too long for anybody to see it.'];
    return [`${kept.painted ? 'This photo' : 'Your photo'} in ${num(years)} years.`, fastest ? `By then, ${starName(fastest.i)} will have moved ${goneBy(fastest, years).toFixed(1)} degrees.` : ''];
  },
  fly() {
    const far = flownNow(),
      { stars, pose } = kept,
      past = stars.filter(({ ly, dir }) => ly && ly * -dot(dir, pose.turn[2]) < far).length;
    if (far < 1) return [`Into ${whose()}.`, 'Its stars are not next to each other, but behind each other.'];
    return [`${num(far)} light-years into ${whose()}.`, `${past ? `${num(past)} of its ${num(stars.length)} stars are behind you.` : ''}${far > LOST ? ' You can’t see the Sun any more.' : ''}`.trim()];
  },
};
export function sayMine() {
  const m = state.mine;
  if (!m) return '';
  const many = kept?.dots ?? 0;
  if (m.phase === 'found') return IN_PHOTO[m.way]();
  if (m.phase === 'reading') return 'Opening your photo.';
  if (m.phase === 'painting') return [`Painting the sky over ${kept.place}.`, `As a phone would take it at ${clock.time(kept.ms)}.`];
  if (m.phase === 'looking') return [many ? `${plural(many, 'dot')}. Which stars are they?` : 'Looking for the stars.', many ? `Comparing them with the whole sky${kept.part > 0.05 ? `: ${Math.round(kept.part * 100)}%` : ''}.` : ''];
  if (m.phase === 'lost') return kept.lost.dots < 9 ? ['There are too few stars in this photo.', `Afar needs about ten, and found ${num(kept.lost.dots)}.`] : ['Afar doesn’t recognize these stars.', 'A wider photo without zoom helps, or a clearer night.'];
  if (m.phase === 'broken') return ['This file doesn’t open here.', 'JPEG and PNG work everywhere. Photos in HEIC open only in Safari.'];
  return ['Which stars are in your own photo?', touch ? 'Choose one. It stays on your phone.' : 'Choose one, or drop it on this page. It stays on your computer.'];
}

// --- The card ------------------------------------------------------------------------------------------------------------------------------
const helpful = () => {
  const { TIPS, HOW, SOURCES } = known.about.mine;
  return `<h3>How to take one</h3>${story(...TIPS)}<h3>How it works</h3>${story(...HOW)}${doors(SOURCES)}`;
};
const chooser = (first = 'Choose a photo') => `${button(first, 'mine:choose')}${button('Paint me one', 'mine:paint', true)}`;
/** The marks as they are on the picture, next to the words for them. */
const mark = inside => `<svg class="glyph" viewBox="0 0 16 16" aria-hidden="true">${inside}</svg>`,
  MARK = {
    [WORLD]: mark('<g stroke="#ffdb9e" stroke-width="1.3" fill="none"><circle cx="8" cy="8" r="5.6"/></g><circle cx="12.6" cy="4.8" r="2" fill="#ffdb9e"/><circle cx="3.6" cy="11.4" r="2" fill="#ffdb9e"/>'),
    [HOLE]: mark('<circle cx="8" cy="8" r="5.4" fill="#000" stroke="#ffb880" stroke-width="2"/>'),
    [GALAXY]: mark('<ellipse cx="8" cy="8" rx="6.6" ry="3.2" transform="rotate(-28 8 8)" fill="#b8d6ff"/>'),
    [LOOK]: mark('<path d="M3 3h10v10H3z" fill="none" stroke="#9edbff" stroke-width="1.6"/>'),
    [QUASAR]: mark('<circle cx="8" cy="8" r="3" fill="#ff8cbf"/>'),
    [CRAFT]: mark('<path d="M8 1.6 14.4 8 8 14.4 1.6 8z" fill="#fff"/>'),
  };
/** What it doesn't show, a few of each kind, with a way to go there. */
function hides() {
  const { hidden, kepler } = kept,
    { WHAT } = known.about.mine,
    all = kind => hidden.map((m, n) => ({ ...m, n })).filter(m => m.kind === kind),
    worlds = all(WORLD).sort((a, b) => (a.system.ly ?? 1e9) - (b.system.ly ?? 1e9)),
    named = all(GALAXY).filter(m => m.name).sort((a, b) => b.rank - a.rank),
    looks = all(LOOK),
    [farthest] = all(QUASAR).sort((a, b) => b.z - a.z),
    row = ({ n, name }, note, more) => [`mine:hid:${n}`, esc(name), note, more],
    part = (kind, title, list) => (list.length ? `<h3>${MARK[kind]}${title}</h3>${rows(list)}` : '');
  return `${part(HOLE, 'Black holes', all(HOLE).map(m => row(m, '', esc(m.line))))}
    ${part(CRAFT, 'Spacecraft', all(CRAFT).map(m => row(m, '', WHAT.craft)))}
    ${part(WORLD, `Suns with planets: ${num(worlds.length)}`, worlds.slice(0, 5).map(m => row({ ...m, name: m.system.name }, m.system.ly ? `${num(m.system.ly)} light-years` : '', plural(m.system.planets.length, 'planet'))))}
    ${kepler > 400 ? soft(WHAT.kepler.replace('{many}', num(kepler))) : ''}
    ${part(GALAXY, `Galaxies: ${num(all(GALAXY).length)}`, named.slice(0, 5).map(m => row(m, `${m.far < 1 ? num(m.far * 1e6) : `${num(m.far)} million`} light-years`)))}
    ${looks.length ? `<h3>${MARK[LOOK]}Hubble and Webb looked here: ${num(looks.length)}</h3>${thumbs(looks.slice(0, 9).map(m => m.photo))}` : ''}
    ${farthest ? `<h3>${MARK[QUASAR]}The farthest of ${plural(all(QUASAR).length, 'quasar')}</h3>${story(WHAT.quasar.replace('{name}', farthest.called).replace('{years}', (agoOf(farOf(farthest.z)) / 1000).toFixed(1)))}` : ''}`;
}
function found() {
  const { stars, dots, pose, notes = {}, taken, painted, place, oldest, others } = kept,
    { w, h } = pose,
    { PAINTED, WITHIN } = known.about.mine,
    across = (a, b) => Math.round(angle(lookingAt(pose, ...a), lookingAt(pose, ...b)) * DEG),
    far = [...stars].filter(s => s.ly).sort((a, b) => a.ly - b.ly),
    faintest = Math.max(...stars.map(s => s.mag)),
    seen = others.filter(([, , there]) => there).map(([, name]) => name),
    { open, camera } = notes,
    unseen = kept.hidden?.length ? `<h3>What it doesn’t show</h3>${soft(known.about.mine.HIDES)}${hides()}` : '',
    first = state.mine.way === 'unseen'; // whoever is looking at that wants to read about it
  return `${story(painted ? PAINTED.replace('{place}', place) : WITHIN.replace('{years}', about(oldest)), seen.length > 0 && `${listed(seen)} ${seen.length > 1 ? 'are' : 'is'} in it, too.`)}
    ${button(painted ? 'Use your own photo' : 'Another photo', 'mine:choose')}
    ${first ? `${unseen}<h3>The photo itself</h3>` : ''}
    ${facts([
      ['Stars recognized', clean() ? `${num(stars.length)} of ${num(dots)} dots` : num(stars.length)],
      ['It shows', `${across([0, h / 2], [w, h / 2])}° by ${across([w / 2, 0], [w / 2, h])}° of the sky`],
      !painted && taken && ['Taken', `${takenOn('long')}, ${takenOn('time')}`],
      camera && ['Camera', esc(camera)],
      ['Lens', `${Math.round(filmOf(pose.lens, w, h))} mm`],
      open && ['Shutter open for', open >= 1 ? plural(Math.round(open), 'second') : `1/${num(1 / open)} second`],
      far.length > 0 && ['Nearest star', `${esc(starName(far[0].i))}, ${num(far[0].ly)} light-years`],
      ['Oldest light', `About ${about(oldest)} years`],
      ['Faintest star', `${faintest.toFixed(1)} mag${faintest > 6.2 ? ', too faint for your eyes' : ''}`],
    ])}
    ${kept.shapes.length ? `<h3>Constellations</h3>${rows(kept.shapes.map(({ c, i, share }) => [`mine:con:${i}`, esc(c.name), `${c.en === c.name ? '' : esc(c.en)}${share > 0.55 ? '' : ', in part'}`.replace(/^, i/, 'I')]))}` : ''}
    <h3>Its brightest stars</h3>${rows(stars.filter(s => s.ly).sort((a, b) => a.mag - b.mag).slice(0, 6).map(s => [`mine:star:${s.i}`, esc(starName(s.i)), `${num(s.ly)} light-years`]))}
    ${first ? '' : unseen}`;
}
export function mine() {
  const m = state.mine,
    text = known.about?.mine,
    title = titleOf(),
    top = `${toExplore}<h2>${title}</h2>`;
  if (!text || !m) return [title, top];
  const { INTRO, PRIVATE, LOST: WHY, BROKEN, ALONE } = text;
  if (m.phase === 'found') return [title, `${top}${found()}${helpful()}`];
  if (m.phase === 'lost') return [title, `${top}${story(...WHY)}${chooser('Try another photo')}${helpful()}`];
  if (m.phase === 'broken') return [title, `${top}${story(...BROKEN)}${chooser('Try another photo')}${helpful()}`];
  if (m.phase !== 'empty') return [title, `${top}${story(...ALONE)}`];
  return [title, `${top}${story(...INTRO)}${chooser()}${soft(PRIVATE)}${helpful()}`];
}
