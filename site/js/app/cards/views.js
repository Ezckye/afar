// What the card says in each view, when nothing in particular is open.
import { state, scene } from '../state.js';
import { time, clock, HOUR, DAY } from '../time.js';
import { KINDS } from '../../about/satellites.js';
import { COLOR } from '../../scene/satellites.js';
import { C, BODIES } from '../../astro.js';
import { SITES } from '../../dsn.js';
import { family } from '../../photos.js';
import { num, count, lasting, stop, tidyTarget } from '../../words.js';
import { auroraTonight, cloudsAt, darkHours, describePass, describeWanderer, wanderers } from '../tonight.js';
import { webbAt, webbNext, spotOf, subjectOf, inStars } from '../webb.js';
import { esc, soft, link, button, rows, placeForm, thumbs, surveys } from './parts.js';
import { eclipseList } from './eclipse.js';
import { nextShower, shootingStars } from './showers.js';
import { flyUps } from './beside.js';
import { lately } from './restless.js';
import { starButton } from './born.js';
import { nextPassing } from './flybys.js';
import { nextLiftoff } from './liftoffs.js';

function passList(many) {
  const { passes } = state;
  if (!passes) return soft('Working it out…');
  if (!passes.length)
    return '<p>None in the dark hours of the next ten days. They come in runs, so check back.</p>';
  const list = passes
    .slice(0, many)
    .map((p, i) => [`pass:${i}`, p.name, clock.soon(p.start.ms), describePass(p)]);
  const clouds = cloudsAt(passes[0].start.ms);
  const sky = clouds
    ? soft(`The first one: ${clouds[0].toLowerCase()}${clouds.slice(1)}`)
    : state.askedClouds
      ? ''
      : `<p>${link('Will it be cloudy?', 'clouds')}</p>`;
  return rows(list) + sky;
}
function auroraLine() {
  const a = auroraTonight();
  return a ? `<p><b>${a.line}</b> ${a.more}</p>` : soft('Loading the forecast…');
}
/** Which kinds of satellites to show, and how many there are of each. */
export const kinds = (counts = state.kindCounts) =>
  `<h3>Show</h3><div class="checks">${KINDS.map(
    (kind, i) =>
      `<label><input type="checkbox" data-kind="${i}" ${scene.satellites.shown[i] ? 'checked' : ''}><i style="background:rgb(${COLOR[i].map(c => Math.round(c * 255))})"></i>${kind}<small>${num(counts?.[i] ?? 0)}</small></label>`,
  ).join('')}</div>`;

export function overhead() {
  const name = esc(state.place.name);
  return [
    `Over ${state.place.name}`,
    `<h2>Over ${name}</h2>
    <p>${scene.satellites.above ? `<b>${num(scene.satellites.above)}</b> satellites are above your horizon right now, day or night.` : 'Counting the satellites above you…'} ${link('Change place', 'place')}</p>
    ${state.editingPlace ? placeForm() : ''}
    ${button('Look up from the ground', 'ground')}${button('Look down from orbit', 'orbit', true)}${button('Fly up to the space station', 'beside:25544', true)}${button('Watch the sky fill up', 'years', true)}${starButton(true)}
    <h3>Next to see with your own eyes</h3>${passList(3)}
    ${nextShower()}
    <h3>${state.place.lat < 0 ? 'Southern' : 'Northern'} lights tonight?</h3>${auroraLine()}
    ${lately()}
    ${nextLiftoff()}
    ${nextPassing()}
    ${flyUps(true)}
    ${kinds()}`,
  ];
}

export function ground() {
  const night = darkHours(),
    seen = wanderers(night),
    { pass } = state;
  const dark = !night
    ? 'It doesn’t get fully dark tonight'
    : night.always
      ? 'Dark all day and all night'
      : `Dark ${night.now ? '' : `from ${clock.time(night.start)} `}until ${clock.time(night.end)}`;
  return [
    `Tonight over ${state.place.name}`,
    `<button class="back" data-do="space">From space</button><h2>Tonight over ${esc(state.place.name)}</h2>
    <p>${stop(dark)} Drag to look around.</p>
    ${pass ? `<p style="margin-top:10px"><b>${pass.name}.</b> ${describePass(pass)}</p>${button('Play it again', 'again')}` : ''}
    ${matchMedia('(pointer: coarse)').matches ? button(state.holding ? 'Stop following the phone' : 'Hold up your phone', 'phone', !!pass) : ''}
    <h3>${pass ? 'More' : 'Satellites'} to see with your own eyes</h3>${passList(4)}
    ${seen.length ? `<h3>Planets and the Moon</h3>${rows(seen.map(w => [`wanderer:${w.key}`, w.name + (w.key === 'moon' ? `, ${Math.round(w.lit * 100)}% lit` : ''), clock.time(w.best.ms), describeWanderer(w, night)]))}` : ''}
    ${shootingStars()}
    <h3>${state.place.lat < 0 ? 'Southern' : 'Northern'} lights?</h3>${auroraLine()}
    <h3>Show</h3><div class="checks">
      <label><input type="checkbox" data-faint ${scene.satellites.faint ? 'checked' : ''}>Satellites too faint to see<small>${num(scene.satellites.above)}</small></label>
      <label><input type="checkbox" data-lines ${scene.sky.lines ? 'checked' : ''}>Constellations</label></div>`,
  ];
}

/** Craft on the line right now, farthest first, with how long their signal takes. */
export function talking() {
  const seen = new Map();
  for (const l of scene.signals.linksAt(time.ms)) if (!seen.has(l.craft) || l.down) seen.set(l.craft, l);
  return [...seen]
    .map(([c, l]) => ({ c, l, seconds: (scene.signals.distance(c, time.ms) ?? 0) / C }))
    .sort((a, b) => b.seconds - a.seconds);
}
/** Eruptions that will reach Earth, or just have. */
export const coming = ms =>
  scene.weather.storms
    .filter(s => s.arrives && s.start < ms && s.arrives > ms - 6 * HOUR && ms - s.start < 7 * DAY)
    .sort((a, b) => a.arrives - b.arrives);
/** The latest solar wind reading. */
export const windNow = (ms = Date.now()) => state.live.wind?.findLast(r => r.v && r.t <= ms) ?? null;
const pace = v => (v > 600 ? 'very fast' : v > 480 ? 'fast' : v > 360 ? 'ordinary' : 'slow');

/** May 2024, while it is being replayed. Figures from NASA's own account of the storm. */
function mayStorm() {
  const { ms } = time,
    list = scene.weather.storms.filter(
      s => s.earth && s.start < ms && s.start < Date.parse('2024-05-10T12:00Z'),
    ),
    felt = s => s.arrives < ms;
  return [
    'May 2024',
    `<h2>The great storm of May 2024</h2>
    <p>One group of sunspots threw at least seven eruptions at Earth in four days. The fast ones caught up with the slow ones, and they arrived together.</p>
    ${list.length ? rows(list.map(s => [`storm:${esc(s.id)}`, `Left ${clock.full(s.start)}`, felt(s) ? 'Arrived' : 'On its way', `At ${num(s.v)} km a second`])) : ''}
    <p style="margin-top:10px">It was the strongest storm in two decades. People saw auroras as far south as Florida and northern India.</p>
    ${button('Play it again', 'replay')}${button('Back to today', 'now', true)}`,
  ];
}

export function out() {
  if (state.replay) return mayStorm();
  const live = Math.abs(time.ms - Date.now()) < 2 * HOUR,
    talk = talking(),
    storms = coming(time.ms),
    wind = windNow(),
    now = state.live.scales?.now;
  const trouble =
    now &&
    [
      now.r && `radio blackouts (R${now.r})`,
      now.s && `a radiation storm (S${now.s})`,
      now.g && `a magnetic storm (G${now.g})`,
    ].filter(Boolean);
  const calls = talk.length
    ? rows(
        talk.map(({ c, l, seconds }) => [
          `craft:${c.key}`,
          esc(c.name),
          seconds ? lasting(seconds) : '',
          SITES[l.site].name + (l.down ? '' : ', sending only'),
        ]),
      ) + soft('The time is how long each signal takes to cross, at the speed of light.')
    : soft(
        state.down.has('antennas')
          ? 'NASA’s antenna feed isn’t answering. Trying again.'
          : 'No links at the moment.',
      );
  const worlds = ['sun', 'mercury', 'venus', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'],
    moons = ['io', 'europa', 'ganymede', 'callisto', 'enceladus', 'titan', 'iapetus', 'miranda', 'triton', 'charon'],
    links = keys => `<p class="links">${keys.map(key => link(BODIES[key].name.replace('The ', ''), `world:${key}`)).join('')}</p>`;
  return [
    'Out there',
    `<h2>${!live ? clock.full(time.ms) : talk.length ? `${count(talk.length, 'craft', 'craft')} talking to Earth` : 'Listening for spacecraft'}</h2>${live ? calls : soft('Who is talking to Earth is only known for right now.')}
    <h3>Storms from the Sun</h3>${
      storms.length
        ? rows(
            storms.map(s => [
              `storm:${esc(s.id)}`,
              s.glancing ? 'May brush past Earth' : 'Heading for Earth',
              clock.part(s.arrives),
              `Left the Sun ${clock.day(s.start)} at ${num(s.v)} km a second`,
            ]),
          )
        : '<p>Nothing is heading our way.</p>'
    }
    ${wind && live ? soft(`The solar wind is ${pace(wind.v)}: ${num(wind.v)} km a second.${wind.hits > Date.now() ? ` What is being measured now reaches us in ${lasting((wind.hits - Date.now()) / 1000)}.` : ''}`) : ''}
    ${trouble && live ? `<p>${trouble.length ? `<span class="warn">Now: ${trouble.join(', ')}.</span> Some GPS and long-range radio may be affected.` : 'GPS and radio are clear of space weather.'}</p>` : ''}
    ${button('Replay the great storm of May 2024', 'replay')}
    <h3>Asteroids</h3><p>More than one and a half million are known. You can see every one of them on its path around the Sun, and how they were found.</p>${button('See every known asteroid', 'rock:all')}${button('Those that pass the Earth', 'flyby:all', true)}
    <h3>Comets</h3><p>Halley’s, Hale-Bopp and thousands more, with their tails, and the three that came from other stars.</p>${button('See every known comet', 'comet:all')}
    <h3>Small worlds up close</h3><p>Asteroids, comets and little moons in their real shapes, side by side. Or put one on your city, and see how large it is.</p>${button('See them side by side', 'small:all')}
    ${eclipseList()}
    <h3>Distances</h3><div class="checks">
      <label><input type="radio" name="true" data-true="0" ${state.trueDistances ? '' : 'checked'}>Squeezed, so everything fits</label>
      <label><input type="radio" name="true" data-true="1" ${state.trueDistances ? 'checked' : ''}>True</label></div>
    ${flyUps(false)}
    <h3>Go to</h3>${links(worlds)}
    <h3>Moons worth a visit</h3>${links(moons)}
    <h3>And beyond</h3><p>Go farther out, and the Sun becomes one star among thousands.</p>${button('To the stars', 'view:stars')}`,
  ];
}

/** Newest first, with only one of each set of near-identical crops. */
export function newPhotos() {
  if (state.newPhotos) return state.newPhotos;
  const seen = new Set(),
    list = (state.data.photos?.photos ?? []).filter(p => p.dir && !seen.has(family(p)) && seen.add(family(p)));
  if (list.length) state.newPhotos = list;
  return list;
}

export { stars } from './among.js';
export function sky() {
  const visit = webbAt(time.ms),
    spot = visit && spotOf(visit),
    place = spot ? `${esc(inStars(spot))}. ` : '',
    next = webbNext(time.ms),
    photos = newPhotos(),
    hubble = state.data.telescopes?.hubble ?? [];
  const webb = visit
    ? `<h2>${visit.turning ? 'Webb just looked at' : 'Webb is looking at'} ${esc(subjectOf(visit))}</h2>
      <p>${place}${visit.turning ? 'It is turning to its next target.' : stop(`Until ${clock.time(visit.end)}`)}</p>
      ${visit.study ? soft(`For the study “${esc(visit.study)}”`) : ''}${spot ? button('Look there', 'webb') : ''}`
    : `<h2>The sky they photograph</h2>${soft('Webb’s schedule isn’t available right now.')}`;
  return [
    'Deep sky',
    `${webb}
    ${next ? `<p class="soft" style="margin-top:12px">Next, ${clock.soon(next.start)}: ${esc(subjectOf(next))}.</p>` : ''}
    ${hubble.length ? `<h3>Hubble, lately</h3>${rows(hubble.slice(0, 2).map((x, i) => [`hubble:${i}`, esc(tidyTarget(x.target)), clock.day(x.start), esc(x.study)]))}` : ''}
    ${photos.length ? `<h3>New photos</h3>${thumbs(photos.slice(0, state.photosShown))}<p style="margin-top:8px">${link('Show more', 'more')} of ${num(photos.length)}, or ${link('surprise me', 'lucky')}</p>` : ''}
    ${surveys()}`,
  ];
}
